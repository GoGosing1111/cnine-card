import test from 'node:test';import assert from 'node:assert/strict';
import {LEGION_RECOVERY_EVENT as EVENT,legionRechargeAt,legionRechargeWork,legionRechargeMs} from '../shared/legion-hunt-energy-v1.mjs';
import {legionHuntEnergyView,legionHuntEnergyBalance,legionHuntEnergyText} from '../shared/legion-hunt-energy-v1.mjs';
import {contentEnergyView} from '../shared/content-energy-v1.mjs';
import {legionHuntEnergy,restoreExtremeLegionEnergy} from '../functions/_legion_hunt.js';
import {citadelFixture} from './helpers/legion-citadel-fixture.mjs';
import {emptyHideout,HIDEOUT_KEY} from '../shared/personal-hideout-v1.mjs';
const H=3600000,S=EVENT.startsAt,E=EVENT.endsAt,record=(at,current=0)=>({version:1,current,maximum:10,updatedAt:at});

test('December 4 at 18:00 KST ends half-time recovery for both legion modes',()=>{
 assert.equal(S,Date.parse('2026-12-02T13:10:00+09:00'));
 assert.equal(new Date(E).toISOString(),'2026-12-04T09:00:00.000Z');
 for(const [at,rate] of [[S-1,1],[S,2],[Date.parse('2026-12-03T00:00:00+09:00'),2],[E-1,2],[E,1]]){
  assert.equal(legionRechargeMs(3*H,at),3*H/rate);assert.equal(legionRechargeMs(6*H,at),6*H/rate);
 }
 assert.equal(contentEnergyView(record(S),{at:S+1.5*H,maximum:3}).current,0,'cooperative battleground remains three hours');
 assert.match(legionHuntEnergyText(record(S),S),/1시간 30분마다 1회.*12월 4일 오후 6시까지/);
 assert.match(legionHuntEnergyText(record(E),E),/3시간마다 1회/);assert.doesNotMatch(legionHuntEnergyText(record(E),E),/50%/);
});

test('offline progress retains both November events and ordinary credit between runs',()=>{
 const previousStart=Date.parse('2026-11-16T11:16:00+09:00');
 const previousEnd=Date.parse('2026-11-26T00:00:00+09:00');
 const novemberRestart=Date.parse('2026-11-27T18:20:00+09:00');
 const novemberEnd=Date.parse('2026-11-30T00:00:00+09:00');
 assert.equal(legionRechargeMs(3*H,previousStart-1),3*H);
 assert.equal(legionHuntEnergyView(record(previousStart),{at:previousStart,maximum:10}).recoveryEvent.endsAt,previousEnd);
 assert.match(legionHuntEnergyText(record(previousEnd-1),previousEnd-1),/11월 25일 23:59까지/);
 assert.equal(legionHuntEnergyView(record(previousEnd),{at:previousEnd,maximum:10}).recoveryEvent,null);
 assert.equal(legionHuntEnergyView(record(S),{at:S,maximum:10}).recoveryEvent,EVENT);
 assert.equal(legionRechargeWork(previousEnd,novemberRestart),novemberRestart-previousEnd);
 assert.equal(legionRechargeWork(novemberRestart,novemberEnd),2*(novemberEnd-novemberRestart));
 assert.match(legionHuntEnergyText(record(novemberEnd-1),novemberEnd-1),/11월 29일 23:59까지/);
 assert.equal(legionRechargeWork(novemberEnd,S),S-novemberEnd);
 const from=previousEnd-H,to=S+H;
 const work=(S-previousEnd)+(novemberEnd-novemberRestart)+4*H;
 assert.equal(legionRechargeWork(from,to),work);
 assert.equal(legionRechargeAt(from,work),to);
 assert.equal(legionRechargeAt(from,6*H),previousEnd+4*H);
 assert.equal(legionRechargeAt(S-H,6*H),S+2.5*H);
});

test('solo retains pre-event progress, charges at 90 minutes, and restores three hours after expiry',()=>{
 const before=record(S-H),original=structuredClone(before);
 assert.equal(legionHuntEnergyView(before,{at:S,maximum:10}).nextRechargeAt,S+H);
 assert.equal(legionHuntEnergyView(before,{at:S+H-1,maximum:10}).current,0);
 assert.equal(legionHuntEnergyView(before,{at:S+H,maximum:10}).current,1);assert.deepEqual(before,original);
 const during=record(S);assert.equal(legionHuntEnergyView(during,{at:S+1.5*H-1,maximum:10}).current,0);assert.equal(legionHuntEnergyView(during,{at:S+1.5*H,maximum:10}).current,1);
 const after=record(E);assert.equal(legionHuntEnergyView(after,{at:E+1.5*H,maximum:10}).current,0);assert.equal(legionHuntEnergyView(after,{at:E+3*H,maximum:10}).current,1);
});

test('capacity, daily refill, debit/refund anchors and Extreme Burning pulses remain consistent',()=>{
 const supporter={active:true,startsAt:S-H,endsAt:E+H},full=legionHuntEnergy({energy:record(S-48*H)},S,supporter);
 assert.equal(full.current,13);assert.equal(full.updatedAt,S);
 const spent=legionHuntEnergyBalance({...full,current:12},{at:S,maximum:13});assert.equal(legionHuntEnergyView(spent,{at:S+1.5*H-1,maximum:13}).current,12);
 assert.equal(legionHuntEnergyView(spent,{at:S+1.5*H,maximum:13}).current,13);
 const midnight=Date.parse('2026-12-03T00:00:00+09:00');
 assert.equal(legionHuntEnergyView(record(midnight-1),{at:midnight,maximum:10}).current,10,'daily midnight refill remains full');
 const closing=legionHuntEnergyView(record(E-H),{at:E,maximum:10});
 assert.equal(closing.current,0);
 assert.equal(closing.nextRechargeAt,E+H,'the 18:00 close preserves two hours of earned recovery');
 const run={energy:record(S)},pulses=[{generation:1,at:S+H}];
 const restored=restoreExtremeLegionEnergy(run,pulses,S+H,null,{role:'USER'});assert.equal(restored.energy.current,1);
 assert.deepEqual(restoreExtremeLegionEnergy(restored,pulses,S+H,null,{role:'USER'}),restored);
 assert.equal(legionHuntEnergy(restored,S+1.5*H).current,2,'pulse does not discard the already accrued hour');
});

test('party deadlines retain recovery earned before either boundary, including expiry while offline',()=>{
 assert.equal(legionRechargeAt(S-2*H,6*H),S+2*H);
 assert.equal(legionRechargeAt(S,6*H),S+3*H);
 assert.equal(legionRechargeAt(E-H,6*H),E+4*H);
 assert.equal(legionRechargeAt(E,6*H),E+6*H);
 for(const from of [S-6*H,S-H,S,S+H,E-4*H,E-H,E,E+H])for(const work of [0,3*H,6*H]){
  const deadline=legionRechargeAt(from,work);assert(legionRechargeWork(from,deadline)>=work);
  if(work)assert(legionRechargeWork(from,deadline-1)<work,'never recharge a millisecond early');
 }
});

const states=async(f,uid,cmd,body)=>{const r=await f.action(uid,cmd,body);assert.equal(r.status,200,JSON.stringify(r.body));return r.body;};
test('wall clock levels shorten only their active part of a charge, with a 50% ceiling during events',()=>{
 const start=Date.parse('2026-12-06T01:00:00+09:00');
 for(let level=0;level<=5;level++){
  const clockUpgrades=Array(level).fill(start),options={at:start,maximum:10,clockUpgrades};
  const solo=legionHuntEnergyView(record(start),options);
  assert.equal(solo.rechargeMs,(180-18*level)*60000);
  assert.equal(legionRechargeMs(6*H,start,clockUpgrades),(360-36*level)*60000);
  assert.equal(legionHuntEnergyView(solo,{at:solo.nextRechargeAt-1,maximum:10}).current,0);
  assert.equal(legionHuntEnergyView(solo,{at:solo.nextRechargeAt,maximum:10}).current,1);
  assert.equal(legionRechargeMs(3*H,E-1,Array(level).fill(S-1)),1.5*H);
 }
 const bought=Array(5).fill(start+H);
 assert.equal(legionRechargeAt(start,3*H,bought),start+2*H);
 assert.equal(legionRechargeAt(start,6*H,bought),start+3.5*H);
 const upgrades=[E-120000,E-90000,E+30000,E+75000,E+130000];
 for(const work of [0,1,3333,119999,360001,3*H,6*H]){
  const from=E-60000,end=legionRechargeAt(from,work,upgrades);
  assert.ok(legionRechargeWork(from,end,upgrades)>=work);
  if(work)assert.ok(legionRechargeWork(from,end-1,upgrades)<work);
 }
 assert.equal(legionRechargeAt(E-H,3*H,[E-H,E]),E+48*60000);
});
for(const postgres of [false,true]){
 test(`${postgres?'PostgreSQL':'SQLite'}: the solo and party entry APIs enforce each owner's wall clock deadline`,async t=>{
  const f=await citadelFixture({postgres});t.after(()=>f.close());f.env.PERSONAL_HIDEOUT_ENABLED='1';
  const start=Date.parse('2026-12-06T01:00:00+09:00'),home={...emptyHideout(),level:4,rooms:['main']};
  home.facilities['wall-clock']=3;home.clockUpgrades=Array(3).fill(start);
  await f.exec('INSERT INTO app_meta(key,value) VALUES(?,?)',HIDEOUT_KEY(2),JSON.stringify(home));
  await f.exec('INSERT INTO app_meta(key,value) VALUES(?,?)','legion_hunt_owner_session_v1:2',JSON.stringify({energy:record(start)}));
  for(const uid of [1,2])await f.exec('INSERT INTO app_meta(key,value) VALUES(?,?)','legion_citadel_v1:next-entry:'+uid,String(start+6*H));
  f.setUser(f.player);f.clock.now=start;
  const bootstrap=async()=>{const r=await f.call('legion-hunt/bootstrap');assert.equal(r.status,200,JSON.stringify(r.body));return r.body.entries;};
  assert.equal((await bootstrap()).nextRechargeAt,start+126*60000);
  assert.equal((await states(f,2,'lobby')).partyRechargeHours,4.2);
  assert.equal((await states(f,1,'lobby')).nextEntryAt,start+6*H);
  f.clock.now=start+126*60000-1;assert.equal((await f.call('legion-hunt/start',{difficulty:'normal'})).body.code,'HUNT_ENERGY_EMPTY');
  f.clock.now++;assert.equal((await bootstrap()).current,1);
  f.clock.now=start+252*60000-1;assert.equal((await f.action(2,'create',{requestId:'wall-clock-party-cooldown'})).body.code,'CITADEL_COOLDOWN');
  f.clock.now++;assert.equal((await f.action(2,'create',{requestId:'wall-clock-party-cooldown'})).status,200);
  assert.equal((await f.action(1,'create',{requestId:'no-clock-party-cooldown'})).body.code,'CITADEL_COOLDOWN');
 });
 test(`${postgres?'PostgreSQL':'SQLite'}: existing party cooldown, reopening, expiry and entry guards share the same scheduled deadline`,async t=>{
  const f=await citadelFixture({postgres});t.after(()=>f.close());const key='legion_citadel_v1:next-entry:1',nominal=String(S+4*H);
  const previousEnd=Date.parse('2026-11-26T00:00:00+09:00');
  await f.exec('INSERT INTO app_meta(key,value) VALUES(?,?)',key,String(previousEnd+5*H));
  f.clock.now=previousEnd;
  const gap=await states(f,1,'lobby');
  assert.equal(gap.nextEntryAt,previousEnd+4*H);assert.equal(gap.partyRechargeHours,6);assert.equal(gap.recoveryEvent,null);
  await f.exec('UPDATE app_meta SET value=? WHERE key=?',nominal,key);f.clock.now=S+2*H-1;
  const reopened=await states(f,1,'lobby');
  assert.equal(reopened.nextEntryAt,S+2*H);assert.equal(reopened.partyRechargeHours,3);assert.deepEqual(reopened.recoveryEvent,EVENT);
  assert.equal((await f.action(1,'create',{requestId:'event-existing-party-cooldown'})).body.code,'CITADEL_COOLDOWN');
  assert.equal((await f.db.prepare('SELECT value FROM app_meta WHERE key=?').bind(key).first()).value,nominal,'read-only deadline projection preserves the saved anchor');
  f.clock.now=S+2*H;assert.equal((await states(f,1,'lobby')).nextEntryAt,null);
  await f.exec('UPDATE app_meta SET value=? WHERE key=?',String(E+5*H),key);
  f.clock.now=E-1;assert.equal((await states(f,1,'lobby')).nextEntryAt,E+4*H);
  f.clock.now=E;const restored=await states(f,1,'lobby');assert.equal(restored.partyRechargeHours,6);assert.equal(restored.nextEntryAt,E+4*H);assert.equal(restored.recoveryEvent,null);
  f.clock.now=E+4*H;assert.equal((await f.action(1,'create',{requestId:'event-expiry-party-cooldown'})).status,200);
 });
 test(`${postgres?'PostgreSQL':'SQLite'}: two loading acknowledgments debit once and publish a three-hour party deadline`,async t=>{
  const f=await citadelFixture({postgres});t.after(()=>f.close());f.clock.now=S+H;
  const {state:{id}}=await states(f,1,'create',{requestId:'event-party-two-loading-acks'});await states(f,2,'join',{id});
  for(const u of [1,2])await states(f,u,'ready',{id,...f.selection(u-1)});await states(f,1,'start',{id});
  await states(f,1,'loaded',{id});assert.equal((await states(f,2,'lobby')).nextEntryAt,null);
  const active=(await states(f,2,'loaded',{id})).state;assert.equal(active.nextEntryAt,active.startsAt+3*H);
  await states(f,2,'loaded',{id});for(const uid of [1,2]){
   assert.equal((await states(f,uid,'lobby')).nextEntryAt,active.startsAt+3*H);
   assert.equal((await f.db.prepare('SELECT value FROM app_meta WHERE key=?').bind('legion_citadel_v1:next-entry:'+uid).first()).value,String(active.startsAt+6*H));
  }
 });
}
