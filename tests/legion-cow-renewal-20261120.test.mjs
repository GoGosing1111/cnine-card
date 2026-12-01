import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {jointFixture} from './helpers/joint-db.mjs';
import {accountRankAward,settleRankedHunt} from '../functions/_account_rank.js';
import {prepareApocalypseRewards} from '../functions/_apocalypse_rewards.js';
import {legionFixture} from './helpers/legion-hunt-fixture.mjs';
import {citadelFixture,veteranCitadelSquads} from './helpers/legion-citadel-fixture.mjs';
import {seedRegionalCatalog} from './helpers/legion-regions-fixture.mjs';
import {legionRegionDefaults,LEGION_REGIONS_KEY} from '../shared/legion-regions-v1.mjs';
import {COW_AREA,COW_REGION,COW_SOLO_CAP,COW_PARTY_CAP,COW_TICKETS,COW_TICKET_ONE_IN_PER_KIND} from '../shared/legion-cow-room.mjs';
import {cowTicketAward,cowTicketOutcome,cowTicketCount,COW_DRAW_KEY} from '../functions/_legion_cow_tickets.js';
import {createHuntSession} from '../preview/sustained-hunt-v2/session.mjs';
import {emptyHideout,HIDEOUT_KEY} from '../shared/personal-hideout-v1.mjs';

function fixtureBucket(user,source,id,seed){
  const bytes=createHmac('sha256',seed).update(JSON.stringify([user,source,id])).digest();
  const value=bytes.readUInt32BE();
  if(value>=4294967200||bytes[4]===255)return -1;
  return value%400+400*(bytes[4]%5);
}
function winningId(user,source,kind,seed){
  for(let i=0;;i++){
    const id='qa-cow-'+i;
    if(fixtureBucket(user,source,id,seed)===kind)return id;
  }
}
const ok=r=>{assert.equal(r.status,200,JSON.stringify(r.body));return r.body;};
const exec=(f,s,...args)=>f.DB.prepare(s).bind(...args).run();
const saved=async(f,key)=>JSON.parse((await f.DB.prepare('SELECT value FROM app_meta WHERE key=?').bind(key).first()).value);
const setItem=(f,uid,kind,qty)=>exec(f,'INSERT INTO cnine_user_inventory(user_id,item_code,quantity,unseen_quantity) VALUES(?,?,?,?) ON CONFLICT(user_id,item_code) DO UPDATE SET quantity=excluded.quantity,unseen_quantity=excluded.unseen_quantity',uid,COW_TICKETS[kind].code,qty,qty);
async function regions(f){
  const policy=legionRegionDefaults();policy.mode='ON';
  await exec(f,'INSERT INTO app_meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',LEGION_REGIONS_KEY,JSON.stringify(policy));
  await seedRegionalCatalog(f);
}
test('one solo and one party win in 2,000 equally likely outcomes, with unbiased tail rejection',async t=>{
  const f=await legionFixture();t.after(f.close);
  await exec(f,'INSERT INTO app_meta(key,value) VALUES(?,?)',COW_DRAW_KEY,'odds-fixture');
  const bytes=new ArrayBuffer(32),words=new DataView(bytes);
  const sign=t.mock.method(crypto.subtle,'sign',async()=>bytes);
  const roll=()=>cowTicketOutcome(f.env,2,'PVE_HUNT','test-battle',Date.UTC(2026,10,29));
  const counts={solo:0,party:0,miss:0};
  for(let first=0;first<400;first++){
    for(let second=0;second<5;second++){
      words.setUint32(0,first);words.setUint8(4,second);
      const ticket=await roll();
      if(ticket===COW_TICKETS.solo)counts.solo++;
      else if(ticket===COW_TICKETS.party)counts.party++;
      else{assert.equal(ticket,null);counts.miss++;}
    }
  }
  assert.equal(COW_TICKET_ONE_IN_PER_KIND,2_000);
  assert.deepEqual(counts,{solo:1,party:1,miss:1998});
  words.setUint32(0,4294967200);words.setUint32(4,4294966801);words.setUint8(8,255);words.setUint8(9,250);
  assert.equal(await roll(),COW_TICKETS.party);
  words.setUint8(9,254);assert.equal(await roll(),null);
  const tail=new Uint8Array(32).fill(255);tail.fill(0,0,4);
  sign.mock.mockImplementationOnce(async()=>tail.buffer);words.setUint8(0,0);
  assert.equal(await roll(),COW_TICKETS.solo);
});
test('2.5x ticket event has exact equal odds at both KST boundaries',async t=>{
  const f=await legionFixture();t.after(f.close);
  await exec(f,'INSERT INTO app_meta(key,value) VALUES(?,?)',COW_DRAW_KEY,'event-odds');
  const bytes=new ArrayBuffer(32),words=new DataView(bytes);
  t.mock.method(crypto.subtle,'sign',async()=>bytes);
  const opens=Date.UTC(2026,10,30,15),closes=Date.UTC(2026,11,3,15);
  for(const [at,wins] of [[opens-1,2],[opens,5],[closes-1,5],[closes,2]]){
    const counts={solo:0,party:0,miss:0};
    for(let word=0;word<800;word++){
      words.setUint32(0,word);
      for(let gate=0;gate<5;gate++){
        words.setUint8(4,gate);
        const ticket=await cowTicketOutcome(f.env,2,'LEGION_SOLO','settled-battle',at);
        if(ticket===COW_TICKETS.solo)counts.solo++;
        else if(ticket===COW_TICKETS.party)counts.party++;
        else{assert.equal(ticket,null);counts.miss++;}
      }
    }
    assert.deepEqual(counts,{solo:wins,party:wins,miss:4000-2*wins});
  }
});
test('event-only solo and party awards replay after expiry without a second grant',async t=>{
  const f=await jointFixture(t,{postgres:true});
  await exec(f,'INSERT INTO app_meta(key,value) VALUES(?,?)',COW_DRAW_KEY,'event-replay');
  const bytes=new ArrayBuffer(32),words=new DataView(bytes);
  t.mock.method(crypto.subtle,'sign',async()=>bytes);
  const closes=Date.parse('2026-12-04T00:00:00+09:00');
  words.setUint8(4,2);
  for(const [kind,bucket] of [['solo',0],['party',1]]){
    words.setUint32(0,bucket);
    const id='event-'+kind;
    const award=at=>cowTicketAward(f.env,7,'PVE_SWEEP',id,{at});
    const first=await award(closes-1);
    assert.equal(first.ticket.code,COW_TICKETS[kind].code);
    await f.DB.batch(first.statements);
    await f.DB.batch((await award(closes-1)).statements);
    assert.deepEqual(await award(closes),{ticket:first.ticket,statements:[]});
    assert.equal(await cowTicketCount(f.DB,7,kind),1);
    assert.equal((await cowTicketAward(f.env,7,'PVE_SWEEP','later-'+kind,{at:closes})).ticket,null);
  }
});
test('a pre-change winning settlement replays its original receipt after its bucket becomes a miss',async t=>{
  t.mock.method(Date,'now',()=>Date.UTC(2026,10,29));
  const f=await jointFixture(t,{postgres:true}),seed='historical-ticket-fixture';
  await exec(f,'INSERT INTO app_meta(key,value) VALUES(?,?)',COW_DRAW_KEY,seed);
  const source='PVE_SWEEP',id=winningId(7,source,401,seed);
  const settle=async()=>(await settleRankedHunt(f.env,7,'HUNT',id,100,'historical sweep',{sweep:true})).cowTicket;
  assert.equal(await cowTicketOutcome(f.env,7,source,id),null);
  const miss=await cowTicketAward(f.env,7,source,id);assert.deepEqual(miss,{ticket:null,statements:[]});
  // Settle the original party win, then restore the digest that the new policy rejects.
  const oldDraw=new DataView(new ArrayBuffer(32));oldDraw.setUint32(0,1);
  const sign=t.mock.method(crypto.subtle,'sign',async()=>oldDraw.buffer);
  const awarded=await settle();assert.equal(awarded.code,COW_TICKETS.party.code);
  sign.mock.restore();
  const recovered=await cowTicketAward(f.env,7,source,id);assert.deepEqual(recovered,{ticket:awarded,statements:[]});
  assert.deepEqual(await settle(),awarded);assert.equal(await cowTicketCount(f.DB,7,'party'),1);
  const ledger=await f.DB.prepare("SELECT count(*) n FROM inventory_logs WHERE reference_type='LEGION_COW_DROP'").first();
  assert.equal(Number(ledger.n),1);
});
for(const postgres of [false,true]){
 const backend=postgres?'Postgres':'SQLite';
 test(backend+' · equal solo/party ticket buckets, cached misses, atomic grant, duplicate and failed receipt',async t=>{
  const f=await legionFixture({postgres});t.after(f.close);
  const seed='local-frozen-seed',source='PVE_HUNT',ids=new Map();await exec(f,'INSERT INTO app_meta(key,value) VALUES(?,?)',COW_DRAW_KEY,seed);
  for(let i=0;ids.size<3;i++){
    const id='battle-'+i,bucket=fixtureBucket(2,source,id,seed);
    if(bucket>=0&&bucket<=2)ids.set(bucket,id);
  }
  f.resetQueries();assert.equal(await cowTicketOutcome(f.env,2,source,ids.get(2)),null);
  assert.equal((await cowTicketAward(f.env,2,source,ids.get(2))).statements.length,0);assert.equal(f.queries.length,1);
  for(const [n,kind] of ['solo','party'].entries()){
   const award=()=>cowTicketAward(f.env,2,source,ids.get(n));
   const first=await award();assert.equal(first.ticket.code,COW_TICKETS[kind].code);assert(first.ticket.acquisitionId);
   f.fail('INSERT INTO inventory_logs');await assert.rejects(()=>f.DB.batch(first.statements));f.fail('');
   assert.equal(await cowTicketCount(f.DB,2,kind),0);
   await f.DB.batch((await award()).statements);await f.DB.batch((await award()).statements);
   assert.equal(await cowTicketCount(f.DB,2,kind),1);
  }
  assert.equal(Number((await f.DB.prepare("SELECT count(*) n FROM inventory_logs WHERE reference_type='LEGION_COW_DROP'").first()).n),2);
 });
 test(backend+' · solo highest-difficulty formation, 5조 cap, no energy charge and retry-safe entry',async t=>{
  const f=await legionFixture({postgres,regions:true,inventoryBigInt:true});t.after(f.close);await regions(f);
  const base=await f.configure();base.mode='ON';ok(await f.call('admin/legion-hunt',{policy:base},{method:'PATCH'}));f.setUser(f.player);
  const opts={regionId:COW_AREA,difficulty:'calamity',version:5},key='legion_hunt_owner_session_v1:2';
  const menu=ok(await f.call('legion-hunt/bootstrap'));assert(menu.regionExpansion.regions.some(r=>r.id===COW_AREA));assert.equal(menu.cowTickets,0);
  assert.equal((await f.call('legion-hunt/start',opts)).status,409);await setItem(f,2,'solo',1);
  let snapshot;
  const create=f.deps.createSession;f.deps.createSession=args=>{snapshot=args.snapshot;return create(args);};
  const started=ok(await f.call('legion-hunt/start',opts)),{id}=started;
  const run=await saved(f,key);assert.equal(run.coins.cap,COW_SOLO_CAP);assert.equal(run.coins.cap,5e12);
  const source=run.state.policy.sourceRegionId,difficulty=legionRegionDefaults().difficulties.find(d=>d.id==='calamity');
  assert(source);assert.equal(run.state.policy.regionLoot.eliteSetPercent,Math.min(100,difficulty.loot.eliteSetPercent*1.5));
  const spawns=(regionId,dropPolicy)=>createHuntSession({snapshot,regionId,difficulty:'calamity',regionDifficulty:difficulty,dropPolicy,seed:1731}).payload;
  const cow=spawns(COW_AREA,{sourceRegionId:source}),normal=spawns(source,{});
  const placement=payload=>payload.continuousEncounter.instances.map(({slot,boss,elite,maxHp})=>[slot,boss,elite,maxHp]);
  assert.deepEqual(placement(cow),placement(normal));assert.equal(cow.battlefieldBackground,COW_REGION.background);
  const regional=await saved(f,LEGION_REGIONS_KEY);
  await exec(f,'UPDATE app_meta SET value=? WHERE key=?',JSON.stringify({...regional,mode:'OFF'}),LEGION_REGIONS_KEY);
  assert.equal((await f.call('legion-hunt/begin',{id})).status,423);assert.equal(await cowTicketCount(f.DB,2,'solo'),1);
  await exec(f,'UPDATE app_meta SET value=? WHERE key=?',JSON.stringify(regional),LEGION_REGIONS_KEY);
  assert.equal(await cowTicketCount(f.DB,2,'solo'),1);f.fail('INSERT INTO inventory_logs');
  assert((await f.call('legion-hunt/begin',{id})).status>=400);f.fail('');assert.equal(await cowTicketCount(f.DB,2,'solo'),1);
  ok(await f.call('legion-hunt/begin',{id}));ok(await f.call('legion-hunt/begin',{id}));assert.equal(await cowTicketCount(f.DB,2,'solo'),0);
  assert.equal((await saved(f,key)).energy.current,run.energy.current);
 });
}
test('hunt, sweep and Apocalypse results present only tickets the account actually received',async t=>{
 const f=await jointFixture(t,{postgres:true}),seed='server-only-fixture';
 await exec(f,'INSERT INTO app_meta(key,value) VALUES(?,?)',COW_DRAW_KEY,seed);
 f.env.PERSONAL_HIDEOUT_ENABLED='1';
 const hunt=winningId(7,'PVE_HUNT',0,seed),sweep=winningId(7,'PVE_SWEEP',1,seed);
 await f.DB.batch(await accountRankAward(f.env,7,'HUNT',hunt));
 assert.deepEqual(await settleRankedHunt(f.env,7,'HUNT',hunt,100,'old result'),{cowTicket:null,hideoutReward:null});
 assert.equal(await cowTicketCount(f.DB,7,'solo'),0);
 const roll=()=>settleRankedHunt(f.env,7,'HUNT',sweep,100,'sweep',{sweep:true});
 const first=await roll();assert.equal(first.cowTicket.code,COW_TICKETS.party.code);assert.equal(first.hideoutReward,null);assert.deepEqual(await roll(),first);
 assert.equal(await cowTicketCount(f.DB,7,'party'),1);
 const state={requestId:hunt,won:false,plan:{bonuses:{}},monsterId:1};
 const apo=await prepareApocalypseRewards(f.env,f.user,state);await f.DB.batch(apo.statements);
 assert.equal(apo.patch.cowTicket.code,COW_TICKETS.solo.code);assert.equal(await cowTicketCount(f.DB,7,'solo'),1);
});
for(const withHideout of [false,true])test((withHideout?'with a personal hideout: ':'')+'party highest-tier formation, 10조 per player; one host ticket only once after both load',async t=>{
 const f=await citadelFixture({postgres:true,squads:veteranCitadelSquads()});t.after(f.close);await regions(f);
 const call=async(u,path,body)=>ok(await f.action(u,path,body)),opts={area:COW_AREA,tier:'throne',requestId:'party-cow-20261120'};
 if(withHideout){
  f.env.PERSONAL_HIDEOUT_ENABLED='1';
  for(const uid of [1,2])await exec(f,'INSERT INTO app_meta(key,value) VALUES(?,?)',HIDEOUT_KEY(uid),JSON.stringify({...emptyHideout(),level:1,revision:1,rooms:['main']}));
  assert.equal((await call(1,'lobby')).partyEnergy.current,2);
 }
 assert.equal((await f.action(1,'create',opts)).status,409);await setItem(f,1,'party',1);
 const {state:{id}}=await call(1,'create',opts);assert((await call(2,'lobby')).cowRooms.some(r=>r.id===id));
 await call(2,'join',{id});for(const u of [1,2])await call(u,'ready',{id,...f.selection(u-1)});
 const loading=(await call(1,'start',{id})).state;assert.equal(loading.status,'LOADING');const battle=await call(2,'battle?id='+id);assert(battle.chunk.frames.length);
 const room=await saved(f,'legion_citadel_v1:room:'+id);for(const member of room.members){assert.equal(member.coins.cap,COW_PARTY_CAP);assert.equal(member.coins.cap*member.coins.partyMultiplier,1e13);}
 await call(1,'loaded',{id});assert.equal(await cowTicketCount(f.DB,1,'party'),1);
 f.fail('INSERT INTO inventory_logs');assert((await f.action(2,'loaded',{id})).status>=400);f.fail('');assert.equal(await cowTicketCount(f.DB,1,'party'),1);
 assert.equal((await call(2,'loaded',{id})).state.status,'ACTIVE');await call(1,'loaded',{id});await call(2,'loaded',{id});
 assert.equal(await cowTicketCount(f.DB,1,'party'),0);assert.equal(await cowTicketCount(f.DB,2,'party'),0);
 assert.equal(Number((await f.DB.prepare("SELECT count(*) n FROM inventory_logs WHERE reference_type='LEGION_COW_ENTRY'").first()).n),1);
 if(withHideout){
  for(const uid of [1,2])assert.equal((await call(uid,'lobby')).partyEnergy.current,2);
  const active=(await call(1,'state?id='+id)).state;
  f.clock.now=active.startsAt+active.duration+1;
  for(const uid of [1,2]){
   const final=(await call(uid,'state?id='+id)).state;await call(uid,'state?id='+id);
   const home=await saved(f,HIDEOUT_KEY(uid));
   assert(['VICTORY','DEFEAT'].includes(final.status));
   const win=final.status==='VICTORY';
   assert.equal(home.parts.STEEL,win?8:0);assert.equal(home.parts.WIRE,win?5:0);assert.equal(home.parts.DRIVE,win?2:1);
   assert.equal(home.parts.HOUSING_PLAN,win?1:0);assert.equal(home.parts.STRUCTURE,win?1:0);assert((win?[0,1]:[0]).includes(home.parts.CORE));
  }
 }
});
