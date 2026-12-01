import test from 'node:test';
import assert from 'node:assert/strict';
import {mercenaryFixture} from './helpers/mercenary-db.mjs';
import {ensureLimitedPackSchema} from '../functions/_mercenary_limited_pack.js';
import {SSS_CUBE_LIMITED_CODES,sssCubeStockCode,sssCubeCatalogWithLimits} from '../shared/sss-miracle-cube-stock-v1.mjs';
import {SSS_CUBE_TOTAL} from '../shared/sss-miracle-cube-v1.mjs';
import {SSS_CUBE_KEY,ensureSssCubeCatalog,sssCubeState,saveSssCubePolicy,openSssCube,sssCubeReceipt} from '../functions/_sss_miracle_cube.js';
import {readJinmuPackOwners} from '../functions/_mercenary_jinmu_access.js';
import {readJokroPackOwners} from '../functions/_mercenary_jokro_access.js';
import {mercenaryCodexDocument} from '../functions/_mercenary_codex.js';
import {applySssCubeIndependentStock,OPERATION_KEY} from '../scripts/ops/sss-cube-independent-stock-20261028.mjs';
async function setup(t,postgres=false,stockCodes=SSS_CUBE_LIMITED_CODES){
 const f=await mercenaryFixture(t,{postgres});await ensureLimitedPackSchema(f.env);await ensureSssCubeCatalog(f.env);
 await f.p("INSERT INTO cnine_user_inventory(user_id,item_code,quantity,unseen_quantity) VALUES(7,'SSS_MIRACLE_CUBE',40,40)").run();
 for(const code of stockCodes){await f.p('INSERT INTO mercenary_limited_stock_v1(code,stock_limit,issued) VALUES(?,5,0)',sssCubeStockCode(code)).run();await f.p('INSERT INTO mercenary_limited_stock_v1(code,stock_limit,issued) VALUES(?,3,3)',code).run();}
 const save=async(code,overrides={})=>{const state=await sssCubeState(f.env,f.user);return saveSssCubePolicy(f.env,f.user,{requestId:crypto.randomUUID(),revision:state.revision,policy:{...state.policy,mode:'ON',cards:{[code]:SSS_CUBE_TOTAL},...overrides}});};
 const open=async(options={})=>openSssCube(f.env,f.user,{requestId:crypto.randomUUID(),expectedRevision:(await sssCubeState(f.env,f.user)).revision,count:1,...options},{randomInt:()=>0});
 return {...f,save,open};
}
for(const postgres of [false,true])test('configured cube stocks ignore sold-out packs, retain probabilities and award actual mercenaries '+postgres,async t=>{
 const f=await setup(t,postgres),before=(await f.p("SELECT * FROM mercenary_limited_stock_v1 WHERE code NOT LIKE 'SSS_MIRACLE_CUBE:%' ORDER BY code").all()).results;
 const state=await sssCubeState(f.env,f.user);assert.deepEqual(state.catalog.filter(c=>c.limited&&c.available).map(c=>c.code).sort(),[...SSS_CUBE_LIMITED_CODES].sort());
 for(const code of SSS_CUBE_LIMITED_CODES){await f.save(code);const r=await f.open();assert.equal(r.draws[0].mercenaryCode,code);assert.equal(r.draws[0].serial,1);assert.equal(r.draws[0].stockScope,'SSS_MIRACLE_CUBE');assert.equal(Number((await f.p('SELECT total_copies FROM user_mercenary_cards_v1 WHERE user_id=7 AND mercenary_code=?',code).first()).total_copies),1);}
 assert.deepEqual((await f.p("SELECT * FROM mercenary_limited_stock_v1 WHERE code NOT LIKE 'SSS_MIRACLE_CUBE:%' ORDER BY code").all()).results,before);
 assert.equal(await f.p("SELECT quantity FROM cnine_user_inventory WHERE user_id=7 AND item_code='PRIME_REQUIEM_DRAINED_CARD'").first(),null);
 assert.equal((await readJinmuPackOwners(f.env,[7])).has(7),true);assert.equal((await readJokroPackOwners(f.env,[7])).has(7),true);
});
test('each eligible limited SSS matches its codex entry and needs no initial stock or odds',async t=>{
 const f=await setup(t,false,['V-996']);
 await f.save('V-996');
 const saved=await f.p('SELECT value FROM app_meta WHERE key=?',SSS_CUBE_KEY).first();
 const state=await sssCubeState(f.env,f.user);
 const codex=mercenaryCodexDocument({payload_json:JSON.stringify(f.document),revision:1});
 const limited=codex.cards.filter(card=>card.rank==='SSS'&&card.edition==='LIMITED');
 const rows=state.catalog.filter(card=>card.limited);
 assert.deepEqual(rows.map(c=>c.code).sort(),[...SSS_CUBE_LIMITED_CODES].sort());
 for(const row of rows){
  const card=limited.find(c=>c.code===row.code);
  assert.ok(card,row.code);
  assert.equal(row.name,card.name);
  assert.equal(row.sourceArt,'/'+card.sourceArt);
  assert.equal(row.cubeEligible,true,card.name);
  if(card.code==='V-996')continue;
  assert.equal(row.stockLimit,null);
  assert.equal(row.units,null);
  assert.equal(row.available,true);
  assert.equal(row.lockReason,'');
 }
 assert.equal(state.openingEnabled,true);
 assert.deepEqual(state.policy.cards,{'V-996':SSS_CUBE_TOTAL});
 assert.deepEqual(state.policy.stockLimits,{});
 assert.deepEqual(await f.p('SELECT value FROM app_meta WHERE key=?',SSS_CUBE_KEY).first(),saved);
 await assert.rejects(f.save('V-948'),{code:'SSS_CUBE_POLICY'}); // Joksin has no cube acquisition route.
 await f.save('V-957');
 const opened=await f.open();
 assert.equal(opened.draws[0].name,'하츠');
 assert.equal(opened.draws[0].serial,1);
 const after=await sssCubeState(f.env,f.user);
 assert.equal(after.catalog.find(c=>c.code==='V-957').soldOut,false);
 assert.equal(after.catalog.find(c=>c.code==='V-957').issued,1);
 assert.equal((await f.p("SELECT count(*) AS n FROM mercenary_limited_stock_v1 WHERE code LIKE 'SSS_MIRACLE_CUBE:%'").first()).n,2);
});
test('an older CMS can save odds and notes without restoring a ceiling, including after an audit failure',async t=>{
 const f=await setup(t,true);await f.save('V-973');await f.open();
 const before=(await f.p('SELECT * FROM mercenary_limited_stock_v1 ORDER BY code').all()).results;
 const raw=(await f.p('SELECT value FROM app_meta WHERE key=?',SSS_CUBE_KEY).first()).value;
 const legacy={stockLimits:{'V-973':0},notes:'updated by owner'};
 f.fail('INSERT INTO admin_logs');await assert.rejects(f.save('V-973',legacy));f.fail('');
 assert.equal((await f.p('SELECT value FROM app_meta WHERE key=?',SSS_CUBE_KEY).first()).value,raw);
 const saved=await f.save('V-973',legacy);
 assert.deepEqual(saved.policy.stockLimits,{});assert.equal(saved.policy.notes,legacy.notes);
 assert.equal(sssCubeCatalogWithLimits(saved.catalog,legacy.stockLimits).find(c=>c.code==='V-973').available,true);
 assert.deepEqual((await f.p('SELECT * FROM mercenary_limited_stock_v1 ORDER BY code').all()).results,before);
 assert.equal((await f.open()).draws[0].serial,2);
});
test('ten cube rewards leave the separate pack counter at its original ceiling',async t=>{
 const f=await setup(t);await f.save('V-996');
 const result=await f.open({count:10});assert.equal(result.balance,30);
 assert.deepEqual(result.draws.map(d=>d.serial),Array.from({length:10},(_,i)=>i+1));
 const pack=await f.p("SELECT stock_limit,issued FROM mercenary_limited_stock_v1 WHERE code='V-996'").first();
 assert.equal(pack.stock_limit,3);assert.equal(pack.issued,3);
});
test('legacy completed receipts stay readable; legacy pending plans cannot charge shared stock',async t=>{
 const f=await setup(t);await f.save('V-996');const paid=await f.open();
 const row=await f.p('SELECT plan_json FROM joint_operations_v1 WHERE request_id=?',paid.requestId).first(),plan=JSON.parse(row.plan_json);delete plan.draws[0].stockCode;delete plan.draws[0].stockScope;plan.draws[0].stockLimit=3;
 await f.p('UPDATE joint_operations_v1 SET plan_json=? WHERE request_id=?',JSON.stringify(plan),paid.requestId).run();await f.p("UPDATE mercenary_limited_issues_v1 SET code='V-996' WHERE request_id=?",paid.requestId).run();
 assert.equal((await sssCubeReceipt(f.env,f.user,paid.requestId)).draws[0].serial,1);
 await f.p("UPDATE joint_operations_v1 SET status='PENDING' WHERE request_id=?",paid.requestId).run();await assert.rejects(f.open({requestId:paid.requestId}),{code:'SSS_CUBE_STOCK'});assert.equal((await f.p("SELECT quantity FROM cnine_user_inventory WHERE user_id=7 AND item_code='SSS_MIRACLE_CUBE'").first()).quantity,39);
});
test('a pending scoped draw fixed under the former ceiling completes without rerolling',async t=>{
 const f=await setup(t);await f.save('V-973');
 const requestId=crypto.randomUUID();
 f.fail('INSERT INTO mercenary_card_acquisitions_v1');await assert.rejects(f.open({requestId}));f.fail('');
 const {plan_json}=await f.p('SELECT plan_json FROM joint_operations_v1 WHERE request_id=?',requestId).first();
 const plan=JSON.parse(plan_json);plan.draws[0].stockLimit=5;
 await f.p('UPDATE joint_operations_v1 SET plan_json=? WHERE request_id=?',JSON.stringify(plan),requestId).run();
 await f.p('UPDATE mercenary_limited_stock_v1 SET issued=5 WHERE code=?',sssCubeStockCode('V-973')).run();
 const request={requestId,count:1,expectedRevision:1},options={randomInt:()=>{throw Error('unexpected reroll');}};
 const opened=await openSssCube(f.env,f.user,request,options);
 assert.equal(opened.draws[0].serial,6);assert.equal(opened.balance,39);
 assert.deepEqual((await openSssCube(f.env,f.user,request,options)).draws,opened.draws);
});
test('cube serial alone never grants Jinmu/Jokro entitlement',async t=>{
 const f=await setup(t,true);
 for(const [code,check] of [['V-989',readJinmuPackOwners],['V-979',readJokroPackOwners]]){await f.save(code);const result=await f.open();assert.equal((await check(f.env,[7])).has(7),true);await f.p("UPDATE joint_operations_v1 SET kind='MERCENARY_HALLOWEEN_OPEN' WHERE request_id=?",result.requestId).run();assert.equal((await check(f.env,[7])).has(7),false);}
});
test('one-time operation is rollback-safe, preserves CMS rates/OFF and pack rows, and replays SELECT-only',async t=>{
 const f=await mercenaryFixture(t,{postgres:true});await ensureLimitedPackSchema(f.env);await ensureSssCubeCatalog(f.env);await f.pg.exec("ALTER TABLE users ADD COLUMN status TEXT DEFAULT 'ACTIVE'");
 const policy={revision:2,policy:{mode:'OFF',cards:{'V-021':8800000000,'V-973':1200000000},notes:'keep'},updatedBy:7},raw=JSON.stringify(policy);await f.pg.query('INSERT INTO app_meta(key,value) VALUES($1,$2)',[SSS_CUBE_KEY,raw]);await f.pg.query("INSERT INTO mercenary_limited_stock_v1(code,stock_limit,issued) VALUES('V-973',4,2)");
 const client={query:async(sql,args)=>sql.startsWith('SELECT pg_try_advisory_xact_lock')?{rows:[{locked:true}]}:f.pg.query(sql,args)},options={expectedPolicy:raw,releaseCommit:'a'.repeat(40)};
 await assert.rejects(applySssCubeIndependentStock(client,{...options,failAfter:3}),/INJECTED_CUBE_STOCK_FAILURE/);assert.equal((await f.pg.query("SELECT * FROM mercenary_limited_stock_v1 WHERE code LIKE 'SSS_MIRACLE_CUBE:%'")).rows.length,0);
 const dry=await applySssCubeIndependentStock(client,options);assert.equal(dry.receipt.addedCapacity,40);assert.equal((await f.pg.query('SELECT value FROM app_meta WHERE key=$1',[SSS_CUBE_KEY])).rows[0].value,raw);
 const result=await applySssCubeIndependentStock(client,{...options,dryRun:false});assert.deepEqual(result.receipt.probabilities,policy.policy.cards);assert.equal(result.receipt.mode,'OFF');assert.equal((await f.pg.query("SELECT issued FROM mercenary_limited_stock_v1 WHERE code='V-973'")).rows[0].issued,2);
 const stock=(await f.pg.query("SELECT code FROM mercenary_limited_stock_v1 WHERE code LIKE 'SSS_MIRACLE_CUBE:%' ORDER BY code")).rows;
 assert.deepEqual(stock.map(r=>r.code),['V-973','V-974','V-975','V-978','V-979','V-989','V-996','V-999'].map(sssCubeStockCode));
 const readOnly={query:(sql,args)=>{assert.match(sql,/^SELECT /);return f.pg.query(sql,args);}};assert.equal((await applySssCubeIndependentStock(readOnly,{})).replayed,true);assert.equal((await f.pg.query('SELECT value FROM app_meta WHERE key=$1',[OPERATION_KEY])).rows.length,1);
});
