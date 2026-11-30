import test from 'node:test';import assert from 'node:assert/strict';import {forgeFixture} from './helpers/forge-db.mjs';
import {forgeQuote,executeForge,forgeReceipt,forgeEquipmentBonus,forgeEquipmentBonuses,forgeAccountState,saveForgeRuntime} from './helpers/forge-held-runtime.mjs';
import {forgePower,FORGE_RUNTIME_KEY,validateForgePolicy} from '../shared/equipment-forge-policy-v1.mjs';
import {handleForgeRuntime,handleForgeRuntimeReady} from './helpers/forge-held-runtime.mjs';
import {ensureMercenaryRuntimeSchema} from '../functions/_mercenary_account.js';
import {equipmentSlots} from '../functions/_mercenary_equipment_model.js';
const rid=()=>crypto.randomUUID(),quote=async(f,extra={})=>forgeQuote(f.env,f.user,{requestId:rid(),kind:'ENHANCE',instanceId:f.instanceId,...extra});

test('10경+1 forge enhancement and restoration retain exact coin with rollback and replay',async t=>{
 const f=await forgeFixture(t,{postgres:true});await f.p('UPDATE users SET coin=CAST(? AS BIGINT) WHERE id=7','100000000000000001').run();
 const exact=async()=> (await f.p('SELECT CAST(coin AS TEXT) coin FROM users WHERE id=7').first()).coin;
 const q=await quote(f),body={requestId:rid(),quoteId:q.quoteId};f.fail('INSERT INTO coin_logs');await assert.rejects(executeForge(f.env,f.user,body,'ENHANCE',{randomInt:()=>999999}));f.fail('');assert.equal(await exact(),'100000000000000001');
 const d=await executeForge(f.env,f.user,body,'ENHANCE',{randomInt:()=>999999});assert.equal(d.outcome,'DESTROY');assert.equal(await exact(),'99999999999999901');
 await executeForge(f.env,f.user,body,'ENHANCE');assert.equal(await exact(),'99999999999999901');
 const rq=await forgeQuote(f.env,f.user,{requestId:rid(),kind:'RESTORE',recordId:d.recordId}),restore={requestId:rid(),quoteId:rq.quoteId};
 await executeForge(f.env,f.user,restore,'RESTORE');await executeForge(f.env,f.user,restore,'RESTORE');assert.equal(await exact(),'99999999999999401');
 const logs=(await f.p('SELECT CAST(balance_after AS TEXT) balance FROM coin_logs ORDER BY balance_after DESC').all()).results;assert.deepEqual(logs.map(r=>r.balance),['99999999999999901','99999999999999401']);
});
test('approved +10 power and 10% minimum cannot drift',()=>{assert.deepEqual(forgePower(580000,10),{total:1276000,pve:1148400,pvp:127600});});
test('destroying a legacy mercenary weapon persists empty PvE and PvP slots in the current format',async t=>{
 const f=await forgeFixture(t);
 await ensureMercenaryRuntimeSchema(f.env);
 await f.p("UPDATE character_equipment_items SET code='HUNT_THEATRE_WEAPON',subtype='MERCENARY' WHERE id=1").run();
 await f.p("INSERT INTO user_mercenary_loadout_v1 VALUES(7,'V-979',3,'2026-11-30')").run();
 const legacy={schemaVersion:1,revision:2,slots:{...equipmentSlots(),WEAPON:f.instanceId}};
 await f.setting('mercenary_equipment_v1:7:PVE',legacy);
 await f.setting('mercenary_equipment_v1:7:PVP',legacy);
 const q=await quote(f);
 const result=await executeForge(f.env,f.user,{requestId:rid(),quoteId:q.quoteId},'ENHANCE',{randomInt:()=>999999});
 assert.equal(result.outcome,'DESTROY');
 const canonical=JSON.parse((await f.p("SELECT value FROM app_meta WHERE key='mercenary_equipment_v2:7'").first()).value);
 assert.deepEqual(canonical.loadouts['V-979'],{PVE:equipmentSlots(),PVP:equipmentSlots()});
});
test('joint hold falls through to the existing read-only forge without DB access',async()=>{assert.equal(await handleForgeRuntime({path:'character/equipment/forge/enhance',request:new Request('https://game.test'),env:new Proxy({},{get(){throw Error('DB touched');}}),deps:{}}),null);});
for(const postgres of [false,true]){const label=postgres?'PostgreSQL':'SQLite';
 test(`${label}: destroying a worn mercenary weapon clears both modes atomically and restoration uses a new instance`,async t=>{
  const f=await forgeFixture(t,{postgres});
  await ensureMercenaryRuntimeSchema(f.env);
  await f.p("UPDATE character_equipment_items SET code='HUNT_THEATRE_WEAPON',subtype='MERCENARY' WHERE id=1").run();
  await f.p("INSERT INTO user_equipment_instances(id,user_id,equipment_id,request_id) VALUES(75,7,1,'second-weapon')").run();
  const modes=id=>({PVE:{...equipmentSlots(),WEAPON:id},PVP:{...equipmentSlots(),WEAPON:id}});
  const key='mercenary_equipment_v2:7';
  const before={schemaVersion:2,revision:8,loadouts:{'V-979':modes(f.instanceId),'V-999':modes('75')}};
  const equipment=async()=>JSON.parse((await f.p('SELECT value FROM app_meta WHERE key=?',key).first()).value);
  await f.setting(key,before);
  const q=await quote(f),body={requestId:rid(),quoteId:q.quoteId};
  f.fail('DELETE FROM user_equipment_instances');
  await assert.rejects(executeForge(f.env,f.user,body,'ENHANCE',{randomInt:()=>999999}));
  assert.deepEqual(await equipment(),before);
  f.fail('');
  const result=await executeForge(f.env,f.user,body,'ENHANCE');
  assert.equal(result.outcome,'DESTROY');
  const after={...before,revision:9,loadouts:{...before.loadouts,'V-979':modes(null)}};
  assert.deepEqual(await equipment(),after);
  const restore=await forgeQuote(f.env,f.user,{requestId:rid(),kind:'RESTORE',recordId:result.recordId});
  const restored=await executeForge(f.env,f.user,{requestId:rid(),quoteId:restore.quoteId},'RESTORE');
  assert.notEqual(String(restored.instanceId),f.instanceId);
  assert.deepEqual(await equipment(),after);
  const reequipped={...after,revision:10,loadouts:{...after.loadouts,'V-979':modes(String(restored.instanceId))}};
  await f.setting(key,reequipped);
  assert.equal((await executeForge(f.env,f.user,body,'ENHANCE')).replayed,true);
  assert.deepEqual(await equipment(),reequipped);
 });
 test(`${label}: lost commit acknowledgement and concurrent authenticated requests charge only once`,async t=>{
  const f=await forgeFixture(t,{postgres}),q=await quote(f),body={requestId:rid(),quoteId:q.quoteId},batch=f.DB.batch.bind(f.DB);let lost=true;
  f.DB.batch=async list=>{const result=await batch(list);if(lost){lost=false;throw Error('LOST_ACK');}return result;};
  await executeForge(f.env,f.user,body,'ENHANCE',{randomInt:()=>0});await executeForge(f.env,f.user,body,'ENHANCE',{randomInt:()=>{throw Error('reroll');}});assert.equal(await f.coin(),9999900);
  assert.deepEqual((await forgeEquipmentBonuses(f.env,[7,8])).get(7),await forgeEquipmentBonus(f.env,7));
  const next=await quote(f),path='character/equipment/forge/enhance';f.deps.forgeRandomInt=()=>0;
  const call=()=>handleForgeRuntimeReady({path,env:f.env,deps:f.deps,request:new Request(`https://game.test/api/${path}`,{method:'POST',headers:{authorization:'Bearer local-account-7',origin:'https://game.test','content-type':'application/json'},body:JSON.stringify({requestId:rid(),quoteId:next.quoteId})})});
  assert.deepEqual((await Promise.all([call(),call()])).map(r=>r.status).sort(),[200,409]);assert.equal(await f.coin(),9999800);
 });
 test(`${label}: superseded pending operations terminate, and draft policy writes include an atomic audit`,async t=>{
  const f=await forgeFixture(t,{postgres}),q=await quote(f),body={requestId:rid(),quoteId:q.quoteId};f.fail('INSERT INTO equipment_forge_states_v1');await assert.rejects(()=>executeForge(f.env,f.user,body,'ENHANCE',{randomInt:()=>0}));f.fail('');
  const other=await quote(f);await executeForge(f.env,f.user,{requestId:rid(),quoteId:other.quoteId},'ENHANCE',{randomInt:()=>0});
  await assert.rejects(()=>executeForge(f.env,f.user,body,'ENHANCE'),{code:'FORGE_STALE'});assert.equal((await f.p('SELECT status FROM joint_operations_v1 WHERE request_id=?',body.requestId).first()).status,'CANCELLED');assert.equal(await f.coin(),9999900);
  const changed=structuredClone(f.policy);changed.quoteSeconds=180;await saveForgeRuntime(f.env,f.user,changed);assert.equal(Number((await f.p("SELECT COUNT(*) n FROM admin_logs WHERE action_type='V3_JOINT_POLICY_DRAFT'").first()).n),1);
 });
 test(`${label}: success/maintain receipts are atomic, replayable and invalidate stale quotes`,async t=>{
  const f=await forgeFixture(t,{postgres}),q=await quote(f),stale=await quote(f),body={requestId:rid(),quoteId:q.quoteId};
  const r=await executeForge(f.env,f.user,body,'ENHANCE',{randomInt:()=>0});assert.equal(r.outcome,'SUCCESS');assert.equal(r.level,1);assert.equal(await f.coin(),9999900);assert.equal(await f.qty('MASTER_STAR'),98);assert.deepEqual(await forgeEquipmentBonus(f.env,7),{pve:540,pvp:60});
  const retry=await executeForge(f.env,f.user,body,'ENHANCE',{randomInt(){throw Error('reroll');}});assert.equal(retry.replayed,true);assert.equal(await f.coin(),9999900);
  await assert.rejects(()=>executeForge(f.env,f.user,{requestId:rid(),quoteId:stale.quoteId},'ENHANCE'),{code:'FORGE_STALE'});
  const m=await quote(f);assert.equal((await executeForge(f.env,f.user,{requestId:rid(),quoteId:m.quoteId},'ENHANCE',{randomInt:()=>600000})).outcome,'MAINTAIN');assert.equal((await forgeAccountState(f.env,f.user)).items[0].enhancement.level,1);
 });
 test(`${label}: destruction removes the exact equipped instance; restore creates one owned instance once`,async t=>{
  const f=await forgeFixture(t,{postgres}),q=await quote(f),body={requestId:rid(),quoteId:q.quoteId};
  const d=await executeForge(f.env,f.user,body,'ENHANCE',{randomInt:()=>999999});assert.equal(d.outcome,'DESTROY');assert.equal((await f.p('SELECT * FROM user_equipment_instances WHERE user_id=7').all()).results.length,0);assert.equal((await f.p('SELECT * FROM user_equipment_loadout WHERE user_id=7').all()).results.length,0);
  assert.equal((await forgeAccountState(f.env,f.user)).records.length,1);const restore=await forgeQuote(f.env,f.user,{requestId:rid(),kind:'RESTORE',recordId:d.recordId}),rb={requestId:rid(),quoteId:restore.quoteId};
  const r=await executeForge(f.env,f.user,rb,'RESTORE');assert.equal(r.outcome,'RESTORED');assert.equal((await forgeAccountState(f.env,f.user)).items.length,1);assert.equal(await f.coin(),9999400);
  await executeForge(f.env,f.user,rb,'RESTORE');assert.equal((await forgeAccountState(f.env,f.user)).items.length,1);assert.equal(await f.coin(),9999400);
  await assert.rejects(()=>forgeReceipt(f.env,{id:8},body.requestId,'ENHANCE'),{code:'JOINT_NOT_FOUND'});
 });
 test(`${label}: protection only consumes under configured policy and preserves level and loadout`,async t=>{
  const f=await forgeFixture(t,{postgres}),q=await quote(f,{useProtection:true});const result=await executeForge(f.env,f.user,{requestId:rid(),quoteId:q.quoteId},'ENHANCE',{randomInt:()=>999999});assert.equal(result.outcome,'PROTECTED');assert.equal(result.rolled,'DESTROY');assert.equal(await f.qty('FORGE_TEST_PROTECTION'),99);assert.equal((await forgeAccountState(f.env,f.user)).items[0].equipped,true);assert.equal((await forgeAccountState(f.env,f.user)).records.length,0);
  const success=await quote(f,{useProtection:true});await executeForge(f.env,f.user,{requestId:rid(),quoteId:success.quoteId},'ENHANCE',{randomInt:()=>0});assert.equal(await f.qty('FORGE_TEST_PROTECTION'),99);
 });
 test(`${label}: failed destruction rolls all payment/state back and retries the original roll after CMS changes`,async t=>{
  const f=await forgeFixture(t,{postgres}),q=await quote(f),body={requestId:rid(),quoteId:q.quoteId};f.fail('DELETE FROM user_equipment_instances');await assert.rejects(()=>executeForge(f.env,f.user,body,'ENHANCE',{randomInt:()=>999999}));assert.equal(await f.coin(),10000000);assert.equal(await f.qty('MASTER_STAR'),100);assert.equal((await forgeAccountState(f.env,f.user)).records.length,0);
  const changed=structuredClone(f.policy);changed.steps[0].coinCost=9000;await f.setting(FORGE_RUNTIME_KEY,changed);f.fail('');const r=await executeForge(f.env,f.user,body,'ENHANCE',{randomInt(){throw Error('reroll');}});assert.equal(r.outcome,'DESTROY');assert.equal(await f.coin(),9999900);
 });
 test(`${label}: expiry, missing ownership, unconfigured and invalid policies fail without spending`,async t=>{
  const f=await forgeFixture(t,{postgres}),q=await quote(f);await assert.rejects(()=>executeForge(f.env,f.user,{requestId:rid(),quoteId:q.quoteId},'ENHANCE',{now:Date.parse(q.expiresAt)+1}),{code:'FORGE_QUOTE_EXPIRED'});
  await assert.rejects(()=>forgeQuote(f.env,{id:8,role:'OWNER'},{requestId:rid(),kind:'ENHANCE',instanceId:f.instanceId}),{code:'FORGE_NOT_OWNED'});
  await assert.rejects(()=>saveForgeRuntime(f.env,f.user,{...f.policy,mode:'ON'}),{code:'FORGE_POLICY'});const invalid=structuredClone(f.policy);invalid.steps[0].successPpm=99999;assert.throws(()=>validateForgePolicy(invalid),{code:'FORGE_POLICY'});
  const path='character/equipment/forge/enhance',response=await handleForgeRuntimeReady({path,request:new Request(`https://game.test/api/${path}`,{method:'POST',headers:{authorization:'Bearer local-account-7',origin:'https://game.test','content-type':'application/json'},body:JSON.stringify({requestId:rid(),quoteId:q.quoteId,outcome:'SUCCESS',userId:8})}),env:f.env,deps:f.deps});assert.equal(response.status,400);assert.equal(await f.coin(),10000000);
 });
}
