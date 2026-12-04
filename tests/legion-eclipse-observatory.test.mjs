import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {legionFixture} from './helpers/legion-hunt-fixture.mjs';
import {citadelFixture,veteranCitadelSquads} from './helpers/legion-citadel-fixture.mjs';
import {addTuningCatalogColumns,seedRegionalCatalog} from './helpers/legion-regions-fixture.mjs';
import {legionRegionDefaults,LEGION_REGIONS_KEY,RUIN_DIFFICULTY} from '../shared/legion-regions-v1.mjs';
import {COW_TICKETS} from '../shared/legion-cow-room.mjs';
import {ECLIPSE_AREA,ECLIPSE_REGION,ECLIPSE_TICKETS} from '../shared/legion-ticket-expeditions.mjs';
import {entryTicketCount,rollEclipseTicket} from '../functions/_legion_entry_tickets.js';
import {citadelEnemies} from '../functions/_legion_citadel_battle.js';
import {citadelLoot} from '../functions/_legion_citadel_loot.js';
import {drawBlueprintDrop} from '../functions/_blueprint_drop.js';
import {legionTuningDropTiers} from '../functions/_garage_tuning.js';

const migration=await readFile(new URL('../database/migrations/20261204-legion-eclipse-tickets.sql',import.meta.url),'utf8');
const runKey='legion_hunt_owner_session_v1:2';
const sql=(f,query,...values)=>f.DB.prepare(query).bind(...values);
const saved=async(f,key)=>JSON.parse((await sql(f,'SELECT value FROM app_meta WHERE key=?',key).first()).value);
const ok=result=>{assert.equal(result.status,200,JSON.stringify(result.body));return result.body;};
const count=(f,uid,ticket)=>entryTicketCount(f.DB,uid,ticket);
const stock=(f,uid,ticket,n)=>sql(f,'INSERT INTO cnine_user_inventory(user_id,item_code,quantity,unseen_quantity) VALUES(?,?,?,?) ON CONFLICT(user_id,item_code) DO UPDATE SET quantity=excluded.quantity,unseen_quantity=excluded.unseen_quantity',uid,ticket.code,n,n).run();
async function tickets(f){
  await addTuningCatalogColumns(f.DB);
  await sql(f,migration).run();await sql(f,migration).run();
}
async function enableRegions(f,withRuin=false){
  await seedRegionalCatalog(f);
  const p=legionRegionDefaults();p.mode='ON';
  if(withRuin){
    const {id,power,bossPower,attack,shield,forced,loot}=RUIN_DIFFICULTY;
    p.difficulties.push({id,power,bossPower,attack,shield,forced,loot});
  }
  await sql(f,'INSERT INTO app_meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',LEGION_REGIONS_KEY,JSON.stringify(p)).run();
}
async function enableSolo(f){
  const base=await f.configure();base.mode='ON';
  ok(await f.call('admin/legion-hunt',{policy:base},{method:'PATCH'}));f.setUser(f.player);
}
function forceTicket(t,rank){
  const original=crypto.getRandomValues.bind(crypto);
  return t.mock.method(crypto,'getRandomValues',array=>array instanceof Uint32Array&&array.length===1?array.fill(1000+rank):original(array));
}

test('registered tickets split 1,000 outcomes into one personal, one party and 998 misses',async t=>{
  const f=await legionFixture();t.after(f.close);await tickets(f);
  const catalog=(await sql(f,"SELECT code,name,image_url,category FROM inventory_items WHERE code LIKE 'LEGION_ECLIPSE_%'").all()).results;
  assert.equal(catalog.length,2);
  for(const ticket of Object.values(ECLIPSE_TICKETS)){
    const item=catalog.find(i=>i.code===ticket.code);assert.equal(item.category,'ENTRY_TICKET');assert.equal(item.name,ticket.name);assert.equal(item.image_url,ticket.image);
  }
  const wins=[];
  for(let rank=0;rank<1000;rank++){
    const item=await rollEclipseTicket(f.DB,n=>{assert.equal(n,1000);return rank;});if(item)wins.push(item.code);
  }
  assert.deepEqual(wins,[ECLIPSE_TICKETS.solo.code,ECLIPSE_TICKETS.party.code]);
  await sql(f,'UPDATE inventory_items SET is_active=0 WHERE code=?',ECLIPSE_TICKETS.solo.code).run();
  assert.equal(await rollEclipseTicket(f.DB,()=>0),null);
  assert(drawBlueprintDrop('LEGION_ECLIPSE',n=>n===20000?24:0));assert.equal(drawBlueprintDrop('LEGION_ECLIPSE',()=>25),null);
  assert.deepEqual(legionTuningDropTiers([[1],[2],[3]],80,2.5).map(d=>d.percent),[100,100,50]);
});

for(const postgres of [false,true])test((postgres?'PostgreSQL':'SQLite')+' solo Observatory requires its own ticket, snapshots Ruin × 2.5, and charges once',async t=>{
  const f=await legionFixture({postgres,regions:true,inventoryBigInt:true});t.after(f.close);
  await enableRegions(f,postgres);await tickets(f);await enableSolo(f);
  const opts={version:5,regionId:ECLIPSE_AREA,difficulty:'ruin'};
  const lobby=ok(await f.call('legion-hunt/bootstrap'));
  assert.equal(lobby.regionExpansion.regions.find(r=>r.id===ECLIPSE_AREA).entryDifficulty.id,'ruin');
  assert.equal(lobby.eclipseTickets,0);
  for(const ticket of [COW_TICKETS.solo,ECLIPSE_TICKETS.party])await stock(f,2,ticket,1);
  assert.equal((await f.call('legion-hunt/start',opts)).body.code,'HUNT_ECLIPSE_TICKET');
  assert.equal((await f.call('legion-hunt/start',{...opts,difficulty:'normal'})).status,400);
  await stock(f,2,ECLIPSE_TICKETS.solo,1);
  const {id,payload}=ok(await f.call('legion-hunt/start',opts));
  const before=await saved(f,runKey),policy=before.state.policy;
  assert.equal(policy.power,RUIN_DIFFICULTY.power*1.25);assert.equal(policy.bossPower,RUIN_DIFFICULTY.bossPower*1.25);
  assert.equal(policy.regionLoot.eliteSetPercent,RUIN_DIFFICULTY.loot.eliteSetPercent*2.5);
  assert.equal(policy.regionLoot.eliteStonePercent,100);assert.equal(policy.regionLoot.bossStones,RUIN_DIFFICULTY.loot.bossStones);
  assert.equal(payload.battlefieldBackground,ECLIPSE_REGION.background);
  for(const m of ECLIPSE_REGION.monsters)assert(payload.continuousEncounter.instances.some(i=>i.battleSprite===m.sprite),m.name);
  assert.equal(await count(f,2,ECLIPSE_TICKETS.solo),1);
  f.fail('INSERT INTO inventory_logs');assert.equal((await f.call('legion-hunt/begin',{id})).status,409);f.fail('');
  assert.equal(await count(f,2,ECLIPSE_TICKETS.solo),1);
  const force=forceTicket(t,0);
  ok(await f.call('legion-hunt/begin',{id}));ok(await f.call('legion-hunt/begin',{id}));force.mock.restore();
  const active=await saved(f,runKey);assert.equal(active.energy.current,before.energy.current);assert.equal(active.entry.eclipseTicket,undefined);
  assert.equal(await count(f,2,ECLIPSE_TICKETS.solo),0);assert.equal(await count(f,2,ECLIPSE_TICKETS.party),1);assert.equal(await count(f,2,COW_TICKETS.solo),1);
});

test('an ordinary personal expedition awards the saved ticket once after a lost finish response',async t=>{
  const f=await legionFixture({postgres:true,inventoryBigInt:true});t.after(f.close);await tickets(f);await enableSolo(f);
  const {id}=ok(await f.call('legion-hunt/start',{difficulty:'normal'}));
  const force=forceTicket(t,1);ok(await f.call('legion-hunt/begin',{id}));force.mock.restore();
  const run=await saved(f,runKey);assert.equal(run.entry.eclipseTicket.code,ECLIPSE_TICKETS.party.code);
  assert.equal(await count(f,2,ECLIPSE_TICKETS.party),0);
  f.clock.now+=run.state.timeLimit+100;
  const finish=()=>f.call('legion-hunt/finish',{id,seq:run.state.eventTimes.length});
  f.loseReply();await finish();const receipt=ok(await finish());
  assert(receipt.inventory.some(r=>r.ref===ECLIPSE_TICKETS.party.code&&r.quantity===1));
  assert.equal(await count(f,2,ECLIPSE_TICKETS.party),1);
});

test('the party lobby isolates Observatory rooms and admits a guest with zero tickets and zero energy',async t=>{
  const f=await citadelFixture({postgres:true,squads:veteranCitadelSquads()});t.after(f.close);await enableRegions(f);await tickets(f);
  const call=async(u,action,body)=>ok(await f.action(u,action,body));
  const opts={area:ECLIPSE_AREA,tier:'crucible',requestId:'observatory-party-ticket-test'};
  await stock(f,1,COW_TICKETS.party,1);await stock(f,1,ECLIPSE_TICKETS.solo,1);
  assert.equal((await f.action(1,'create',opts)).body.code,'HUNT_ECLIPSE_TICKET');
  assert.equal((await f.action(1,'create',{...opts,tier:'gate'})).status,400);
  await stock(f,1,ECLIPSE_TICKETS.party,1);
  await sql(f,'INSERT INTO app_meta(key,value) VALUES(?,?)','legion_citadel_v1:next-entry:2',String(f.clock.now+21600000)).run();
  const {state:{id}}=await call(1,'create',opts),lobby=await call(2,'lobby');
  assert(lobby.eclipseRooms.some(r=>r.id===id));assert(![...lobby.rooms,...lobby.cowRooms].some(r=>r.id===id));assert.equal(lobby.eclipseTickets,0);
  await call(2,'join',{id});for(const uid of [1,2])await call(uid,'ready',{id,...f.selection(uid-1)});
  await call(1,'start',{id});await call(1,'loaded',{id});assert.equal(await count(f,1,ECLIPSE_TICKETS.party),1);
  f.fail('INSERT INTO inventory_logs');assert((await f.action(2,'loaded',{id})).status>=400);f.fail('');assert.equal(await count(f,1,ECLIPSE_TICKETS.party),1);
  const {state}=await call(2,'loaded',{id});assert.equal(state.status,'ACTIVE');await call(2,'loaded',{id});await call(1,'loaded',{id});
  assert.equal(await count(f,1,ECLIPSE_TICKETS.party),0);assert.equal(await count(f,2,ECLIPSE_TICKETS.party),0);
  assert.equal(await count(f,1,COW_TICKETS.party),1);
  assert.equal(Number((await sql(f,"SELECT COUNT(*) n FROM inventory_logs WHERE reference_type='LEGION_ECLIPSE_ENTRY'").first()).n),1);
  const {replay}=await call(2,'battle?id='+id);assert.equal(replay.payload.regionId,ECLIPSE_AREA);
  const normal=citadelEnemies('crucible'),eclipse=citadelEnemies('crucible',ECLIPSE_AREA);
  assert.equal(new Set(eclipse.forms.map(m=>m.battleSprite)).size,5);
  eclipse.forms.forEach((m,i)=>assert(m.maxHp>normal.forms[i].maxHp));
  assert.equal(eclipse.monster.name,ECLIPSE_REGION.boss.name);
  const loot=area=>citadelLoot(f.env,[{id:1},{id:2}],undefined,'crucible',area);
  const [base,boosted]=await Promise.all([loot('public'),loot(ECLIPSE_AREA)]);
  for(let i=0;i<2;i++){
    assert.equal(boosted[i].itemMultiplier,base[i].itemMultiplier*2.5);
    for(const [kind,groups] of base[i].calamity.groups.entries())for(const [g,group] of groups.entries())for(const [r,row] of group.entries()){
      assert(Math.abs(boosted[i].calamity.groups[kind][g][r].percent-Math.min(100,row.percent*2.5))<1e-8);
    }
    assert.deepEqual(boosted[i].coins,base[i].coins);
  }
});

test('both participants receive their own ticket on ordinary party settlement, including a repeated claim',async t=>{
  const f=await citadelFixture({postgres:true,squads:veteranCitadelSquads()});t.after(f.close);await tickets(f);
  const call=async(u,action,body)=>ok(await f.action(u,action,body));
  const {state:{id}}=await call(1,'create',{requestId:'ordinary-party-ticket-test',tier:'gate'});
  await call(2,'join',{id});for(const u of [1,2])await call(u,'ready',{id,...f.selection(u-1)});
  await call(1,'start',{id});await call(1,'loaded',{id});
  const forced=forceTicket(t,0);const {state}=await call(2,'loaded',{id});forced.mock.restore();
  f.clock.now=state.startsAt+state.duration+1;
  for(const u of [1,2]){
    const done=await call(u,'claim',{id});assert(done.state.drops.some(d=>d.ref===ECLIPSE_TICKETS.solo.code));
    await call(u,'claim',{id});assert.equal(await count(f,u,ECLIPSE_TICKETS.solo),1);
  }
});

test('personal waves and the final boss preserve the native left-facing Observatory art when a slot is rebound',async()=>{
  const source=await readFile(new URL('../preview/sustained-hunt-v2/source/HuntBattleEngine.js',import.meta.url),'utf8');
  const actor={view:{scale:{x:-1}},fullBodySprite:{scale:{x:1}},animationAdapter:{kill(){}},
    useFullBodySprite(){this.fullBodySprite.scale.x=.5;},
    captureNeutralAvatarPose(){this.neutralX=this.view.scale.x*this.fullBodySprite.scale.x;},
    setAnimationAdapter(){}};
  class ParentEngine{bindMonster(){return actor;}}
  const Engine=runInNewContext(source.replace(/^import .*;$/gm,'').replace('export class BattleEngine','class BattleEngine')+';BattleEngine',
    {ScrapyardEngine:ParentEngine,BattleAnimation:class {}});
  const engine=Object.create(Engine.prototype);
  engine.layoutMonsterHud=()=>{};engine.huntRegionBackground=ECLIPSE_REGION.background;engine.battleData={regionId:ECLIPSE_AREA};
  for(const row of [...ECLIPSE_REGION.monsters,{...ECLIPSE_REGION.boss,boss:true}]){
    engine.bindMonster(row);
    assert(actor.neutralX>0,row.name);
  }
  engine.battleData.regionId='coast';
  engine.huntRegionBackground='/assets/ui/legion-regions-v1/coast/background-v1.webp';
  engine.bindMonster({});assert(actor.neutralX<0);
});
