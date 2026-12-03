import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import {PGlite} from '@electric-sql/pglite';
import {JointSQLiteDB} from './helpers/joint-db.mjs';
import {__postgresCompatTest} from '../functions/_postgres_d1_compat.js';
import {raidCombatSnapshotV1293, raidRewardPlanV1293} from '../functions/_raid_overhaul.js';
import {measure, sampleUrl, tuneRoom} from '../scripts/measure-world-raid-ten-20261204.mjs';

const sample = JSON.parse(readFileSync(sampleUrl,'utf8'));
const source = readFileSync(new URL('../functions/api/[[path]].js',import.meta.url),'utf8');
const lifecycle = source.slice(source.indexOf('async function cancelRaidForInsufficientPlayers('),
  source.indexOf('async function ensureRaidFinalizedV1293('));
const start = '2026-12-04T03:00:00Z';
const clock = class extends Date { static now() { return Date.parse(start)+1000; } };
const schema = `
  CREATE TABLE users(id INTEGER PRIMARY KEY,role TEXT,coin INTEGER);
  CREATE TABLE raid_instances(id INTEGER PRIMARY KEY,status TEXT,current_hp INTEGER,participant_count INTEGER,
    starts_at TEXT,ends_at TEXT,created_at TEXT,updated_at TEXT);
  CREATE TABLE raid_instance_v1293(instance_id INTEGER PRIMARY KEY,settings_json TEXT);
  CREATE TABLE raid_participants(id INTEGER PRIMARY KEY AUTOINCREMENT,instance_id INTEGER,user_id INTEGER,
    total_power INTEGER,total_damage INTEGER DEFAULT 0,is_active INTEGER,updated_at TEXT,UNIQUE(instance_id,user_id));
  CREATE TABLE raid_open_requests(instance_id INTEGER,user_id INTEGER,cost INTEGER,status TEXT,created_at TEXT);
  CREATE TABLE raid_daily_entry_restores(user_id INTEGER,entry_date TEXT,instance_id INTEGER,reason TEXT,
    UNIQUE(user_id,entry_date,instance_id));
  CREATE TABLE raid_room_cancellations(instance_id INTEGER PRIMARY KEY,reason TEXT,status TEXT,refund_user_id INTEGER,refund_coin INTEGER,restored_entries INTEGER);
  CREATE TABLE coin_logs(user_id INTEGER,change_amount INTEGER,balance_after INTEGER,reason TEXT);`;

async function fixture(t, postgres) {
  let DB, pg, failure='';
  if (postgres) {
    pg = new PGlite();
    await pg.exec(schema.replaceAll('INTEGER PRIMARY KEY AUTOINCREMENT','BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY').replaceAll('INTEGER','BIGINT'));
    await pg.exec("CREATE FUNCTION sqlite_now() RETURNS text LANGUAGE SQL STABLE AS $$ SELECT to_char(timezone('UTC',CURRENT_TIMESTAMP),'YYYY-MM-DD HH24:MI:SS') $$");
    DB = new __postgresCompatTest.PostgresD1Database({async query(input) {
      const sql = typeof input==='string' ? input : input.text;
      if (failure && sql.includes(failure)) throw Error('INJECTED_FAILURE');
      const r = await pg.query(sql,input.values??[]);
      return {...r,rowCount:r.affectedRows??r.rows.length};
    }});
  } else {
    DB = new JointSQLiteDB();
    DB.sql.exec(schema);
  }
  t.after(()=>pg ? pg.close() : DB.sql.close());
  const p = (sql,...values) => DB.prepare(sql).bind(...values);
  const refresh = vm.runInNewContext(lifecycle+';refreshRaidForOwner',{
    Date:clock, kstDateKey:()=> '2026-12-04', raidCombatSnapshotV1293,
    raidInstanceSettingsV1293:async(_,id)=>{
      const row = await p('SELECT settings_json FROM raid_instance_v1293 WHERE instance_id=?',id).first();
      return JSON.parse(row.settings_json);
    }
  });
  for (let id=1; id<=22; id++) await p('INSERT INTO users VALUES(?,?,1000)',id,id===1?'OWNER':'USER').run();
  const room = async (id,size,{owner=false,testMode=false,min=10}={}) => {
    const cfg = {...sample.bosses.NAGATO,ownerOnlyTest:testMode,minParticipants:min};
    const first = owner ? 1 : 2;
    await p("INSERT INTO raid_instances VALUES(?,'LOBBY',?,99,?,?,?,NULL)",id,cfg.bossProfile.maxHp,start,'2026-12-04T03:12:00Z',start).run();
    await p('INSERT INTO raid_instance_v1293 VALUES(?,?)',id,JSON.stringify(cfg)).run();
    await p("INSERT INTO raid_open_requests VALUES(?,?,50,'COMPLETED',?)",id,first,start).run();
    for (let i=0; i<=size; i++) await p('INSERT INTO raid_participants(instance_id,user_id,total_power,is_active) VALUES(?,?,?,?)',
      id,first+i,195_903_732,i<size?1:0).run();
    return p('SELECT * FROM raid_instances WHERE id=?',id).first();
  };
  const poll = r => refresh({DB},{...r},{minParticipants:1});
  return {room,p,poll,inject:text=>{failure=text;DB.failAt=text;}};
}

for (const postgres of [false,true]) {
  test((postgres?'Postgres':'SQLite')+' public minimum uses active accounts and the saved room policy',async t=>{
    const f = await fixture(t,postgres);
    for (const [id,size,options,status] of [
      [1,9,{},'ENDED'],[2,9,{owner:true},'ENDED'],[3,10,{},'BATTLE'],
      [4,10,{owner:true},'BATTLE'],[5,1,{owner:true,testMode:true},'BATTLE'],
      [6,1,{min:1},'BATTLE'],[7,20,{},'BATTLE']
    ]) {
      const room = await f.room(id,size,options);
      assert.equal((await f.poll(room)).status,status);
      assert.equal((await f.p('SELECT status FROM raid_instances WHERE id=?',id).first()).status,status);
      const cancelled = await f.p('SELECT * FROM raid_room_cancellations WHERE instance_id=?',id).first();
      if (status==='ENDED') assert.equal(Number(cancelled.restored_entries),size);
      else {
        assert.equal(cancelled,null);
        assert.equal(Number((await f.p('SELECT COUNT(*) n FROM raid_participants WHERE instance_id=? AND total_damage>0',id).first()).n),size);
      }
    }
  });
  test((postgres?'Postgres':'SQLite')+' cancellation failure rolls back, two stale polls refund once',async t=>{
    const f = await fixture(t,postgres);
    const room = await f.room(1,9,{owner:true});
    f.inject('INSERT INTO raid_room_cancellations');
    await assert.rejects(()=>f.poll(room),/INJECTED_FAILURE/);
    const balance = async()=>Number((await f.p('SELECT coin FROM users WHERE id=1').first()).coin);
    assert.equal(await balance(),1000);
    assert.equal((await f.p('SELECT status FROM raid_instances WHERE id=1').first()).status,'LOBBY');
    assert.equal(Number((await f.p('SELECT COUNT(*) n FROM raid_daily_entry_restores').first()).n),0);
    f.inject('');
    const results = await Promise.all([f.poll(room),f.poll(room)]);
    assert(results.every(r=>r.status==='ENDED'));
    assert.equal(await balance(),1050);
    assert.equal(Number((await f.p("SELECT COUNT(*) n FROM coin_logs WHERE reason='RAID_OPEN_REFUND'").first()).n),1);
    assert.equal(Number((await f.p('SELECT COUNT(*) n FROM raid_daily_entry_restores').first()).n),9);
    assert.equal(await f.p('SELECT user_id FROM raid_daily_entry_restores WHERE user_id=10').first(),null);
    assert.equal((await f.p('SELECT status FROM raid_room_cancellations WHERE instance_id=1').first()).status,'COMPLETED');
  });
}

test('all three measured encounters exceed nine average decks and fit ten within twelve minutes',()=>{
  const report=measure(sample,256);
  assert.equal(report.players,92);
  for (const {before,after} of Object.values(report.bosses)) {
    assert.equal(after.recommendedPower,98_000_000);
    assert(after.attack>=before.attack*2.8);
    assert.equal(after.parties[9].officialStarts,0);
    assert.equal(after.parties[9].averagePowerCombat.clear,false);
    assert.equal(after.parties[10].averagePowerCombat.clear,true);
    assert(after.parties[10].averagePowerCombat.seconds>=705 && after.parties[10].averagePowerCombat.seconds<720);
    assert(after.parties[10].averagePowerCombat.partyHpLeftPercent<25);
    assert(after.parties[10].averagePowerCombat.seconds>before.parties[10].averagePowerCombat.seconds);
    assert(after.parties[10].officialClearPercent>35 && after.parties[10].officialClearPercent<65);
    assert(after.parties[12].officialClearPercent>75);
    assert(after.parties[20].officialClearPercent>=99);
  }
});

test('documented clear rewards match the room snapshot and both pre/post tuning reward plans',()=>{
  const proof=JSON.parse(readFileSync(new URL('./reward-sources.json',sampleUrl),'utf8'));
  for (const [code,base] of Object.entries(sample.bosses)) {
    const record=proof.examples[code];
    const args={instanceId:record.room,userId:31,totalDamage:30_000_000,finalRank:1,cleared:true,minionsDefeated:2};
    const plan=raidRewardPlanV1293({...args,cfg:base});
    assert.deepEqual(raidRewardPlanV1293({...args,cfg:tuneRoom(base)}),plan);
    assert.equal(plan.coin,record.baseCoinWithTwoGuards);
    assert.deepEqual(plan.entries.filter(e=>e.source==='처치').map(({type,amount})=>({type,amount})),record.baseClear);
    assert.deepEqual(tuneRoom(base).rewards,base.rewards);
  }
});
