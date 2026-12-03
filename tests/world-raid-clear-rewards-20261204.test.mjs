import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileFunction} from 'node:vm';
import {PGlite} from '@electric-sql/pglite';
import {__postgresCompatTest} from '../functions/_postgres_d1_compat.js';
import * as raid from '../functions/_raid_overhaul.js';
import {normalizeWeeklyRaidConfig} from '../functions/_raid_weekly_cms_v2141.js';
import {weeklyRaidBossSettings,WEEKLY_RAID_BOSSES_V1} from '../functions/_raid_weekly_bosses_v1.js';
import {updatedConfig} from '../scripts/ops/world-raid-clear-rewards-20261204.mjs';
import {addCoins,coinInteger} from '../shared/coin-integer-v1.mjs';

const sample=JSON.parse(readFileSync(new URL('../docs/qa/world-raid-ten-20261204/sample.json',import.meta.url)));
const api=readFileSync(new URL('../functions/api/[[path]].js',import.meta.url),'utf8');
function section(start,end){
  const a=api.indexOf(start),b=api.indexOf(end,a);
  assert(a>=0&&b>a);
  return api.slice(a,b);
}
const before=normalizeWeeklyRaidConfig();
for(const [code,room] of Object.entries(sample.bosses))before.bosses[code].rewards=structuredClone(room.rewards);
const after=updatedConfig(before);

test('changes only two clear amounts and preserves each existing boss configuration',()=>{
  const restored=structuredClone(after);
  for(const code of Object.keys(before.bosses)){
    const clear=restored.bosses[code].rewards.clear;
    for(const [type,expected] of [['COIN',15_000_000_000_000],['MASTER_STAR',1_000_000_000]]){
      assert.equal(clear.find(x=>x.type===type).amount,expected);
      clear.find(x=>x.type===type).amount=before.bosses[code].rewards.clear.find(x=>x.type===type).amount;
    }
  }
  assert.notEqual(restored.revision,before.revision);
  restored.revision=before.revision;
  assert.deepEqual(restored,before);
  assert.throws(()=>updatedConfig(after),/changed since preflight/);
  const legacy=raid.cleanRaidSettingsV1293({clearCoin:15_000_000_000_000});
  assert.equal(legacy.clearCoin,15_000_000_000_000);
  assert.equal(legacy.rewards.clear.find(x=>x.type==='COIN').amount,15_000_000_000_000);
  for(const boss of WEEKLY_RAID_BOSSES_V1){
    const cfg=weeklyRaidBossSettings(raid.defaultRaidSettingsV1293(),boss);
    const plan=raid.raidRewardPlanV1293({cfg,instanceId:1,userId:1,cleared:true,collectionBonuses:{coinPercent:5}});
    assert.equal(plan.entries.find(x=>x.source==='처치'&&x.type==='COIN').amount,15_750_000_000_000);
    assert.equal(plan.entries.find(x=>x.source==='처치'&&x.type==='MASTER_STAR').amount,1_000_000_000);
  }
});

test('ten individual PostgreSQL claims credit wallets, inventory and receipts once, including a failed ledger retry and saved older room',async t=>{
  const pg=new PGlite();
  t.after(()=>pg.close());
  await pg.exec(`CREATE FUNCTION sqlite_now() RETURNS TEXT LANGUAGE SQL STABLE AS $$ SELECT to_char(timezone('UTC',CURRENT_TIMESTAMP),'YYYY-MM-DD HH24:MI:SS') $$;
    CREATE TABLE app_meta(key TEXT PRIMARY KEY,value TEXT,updated_at TEXT);
    INSERT INTO app_meta VALUES('safe_runtime_upgrade_v1296_raid_20260731_entry_reset','1',NULL),('raid_v1293_cleanup_last',sqlite_now(),NULL);
    CREATE TABLE users(id BIGINT PRIMARY KEY,coin BIGINT,card_shards BIGINT DEFAULT 0,magic_crystals BIGINT DEFAULT 0);
    CREATE TABLE raid_bosses(id BIGINT PRIMARY KEY,max_hp BIGINT);
    CREATE TABLE raid_instances(id BIGINT PRIMARY KEY,boss_id BIGINT,current_hp BIGINT,status TEXT,starts_at TEXT);
    CREATE TABLE raid_participants(id BIGINT PRIMARY KEY,user_id BIGINT,instance_id BIGINT,is_active BIGINT DEFAULT 1,reward_claimed BIGINT DEFAULT 0,updated_at TEXT);
    CREATE TABLE raid_room_cancellations(instance_id BIGINT,status TEXT);
    CREATE TABLE raid_reward_receipts(instance_id BIGINT,user_id BIGINT,status TEXT,response_json TEXT,reward_coin BIGINT,reward_shards BIGINT,reward_magic_crystals BIGINT,error_message TEXT,created_at TEXT,updated_at TEXT,PRIMARY KEY(instance_id,user_id));
    CREATE TABLE raid_instance_v1293(instance_id BIGINT PRIMARY KEY,slot_id TEXT,settings_json TEXT,created_at TEXT,updated_at TEXT);
    CREATE TABLE raid_participant_v1293(instance_id BIGINT,user_id BIGINT,final_damage BIGINT,final_rank BIGINT,updated_at TEXT,PRIMARY KEY(instance_id,user_id));
    CREATE TABLE raid_user_reward_v1293(instance_id BIGINT,user_id BIGINT,status TEXT,reward_json TEXT,created_at TEXT,updated_at TEXT,PRIMARY KEY(instance_id,user_id));
    CREATE TABLE raid_reward_snapshots(instance_id BIGINT PRIMARY KEY,participation_coin BIGINT,clear_coin BIGINT,reward_shards BIGINT,participation_magic_crystals BIGINT,rank_magic_rewards_json TEXT);
    CREATE TABLE cnine_user_inventory(user_id BIGINT,item_code TEXT,quantity BIGINT,unseen_quantity BIGINT,created_at TEXT,updated_at TEXT,PRIMARY KEY(user_id,item_code));
    CREATE TABLE inventory_logs(user_id BIGINT,item_code TEXT,change_amount BIGINT,balance_after BIGINT,reason TEXT,reference_type TEXT,reference_id TEXT);
    CREATE TABLE coin_logs(user_id BIGINT,change_amount BIGINT,balance_after BIGINT,reason TEXT);
    CREATE TABLE shard_logs(user_id BIGINT,change_amount BIGINT,balance_after BIGINT,reason TEXT);
    INSERT INTO raid_bosses VALUES(1,180000000);
    INSERT INTO raid_instances VALUES(1,1,0,'ENDED',sqlite_now()),(2,1,0,'ENDED',sqlite_now()),(3,1,500,'ENDED',sqlite_now());
    INSERT INTO users(id,coin) SELECT i,100000000000000001 FROM generate_series(1,10) i;
    INSERT INTO raid_participants(id,user_id,instance_id) SELECT i,i,2 FROM generate_series(1,10) i;
    INSERT INTO raid_participants(id,user_id,instance_id) VALUES(11,1,1),(12,1,3);`);
  let failLedger=false;
  const DB=new __postgresCompatTest.PostgresD1Database({async query(q){
    const text=q.text||q;
    if(failLedger&&text.includes('INSERT INTO inventory_logs'))throw Error('INJECTED_LEDGER_FAILURE');
    const result=await pg.query(text,q.values||[]);
    return {...result,rowCount:result.affectedRows??result.rows.length};
  }});
  const env={DB},base={...raid.defaultRaidSettingsV1293(),ownerOnlyTest:false},boss=WEEKLY_RAID_BOSSES_V1[0];
  const room=config=>weeklyRaidBossSettings(base,{...boss,...config.bosses.NAGATO});
  await raid.snapshotRaidInstanceV1293(env,1,'OLD',room(before));
  for(const id of [2,3])await raid.snapshotRaidInstanceV1293(env,id,'NEW',room(after));
  await pg.exec(`INSERT INTO raid_participant_v1293(instance_id,user_id,final_damage,final_rank)
    SELECT instance_id,user_id,1,user_id FROM raid_participants;`);

  // Exercise the shipped claim handler. Combat has finished and optional season/drop services are idle.
  const deps={...raid,env,addCoins,coinInteger,authenticate:request=>({id:request.userId}),readBody:request=>request,
    raidSettings:()=>base,magicSettings:()=>({}),magicRewardForRank:()=>0,
    ensureRaidFinalizedV1293:()=>({snapshot:{minionsDefeated:0}}),seasonAwardStatements:()=>[],
    grantEquipmentDrop:()=>null,rollBlackMiracleDrop:()=>null,grantHighGradeRerollDrop:()=>null,
    profile:(_env,user)=>({id:user.id}),json:(body,status=200)=>({body,status})};
  const route=section("if(path==='raid/claim'&&request.method==='POST')","if(path==='rift/status'");
  const snapshot=section('async function raidRewardSnapshot(','async function raidUserFinalRank');
  const claim=compileFunction(snapshot+"\nreturn async request=>{const path='raid/claim';"+route+"}",Object.keys(deps))(...Object.values(deps));
  const call=(userId,instanceId=2)=>claim({method:'POST',instanceId,userId});
  const query=async(sql,values=[])=> (await pg.query(sql,values)).rows;
  const startingCoins=100000000000000001n;
  const prize=15_000_000_000_000,participation=3_000_000;
  await pg.query("INSERT INTO raid_reward_receipts(instance_id,user_id,status,reward_coin,reward_shards,reward_magic_crystals) VALUES(2,1,'READY',$1,80,0)",[prize+participation]);
  failLedger=true;
  await assert.rejects(call(1),/INJECTED_LEDGER_FAILURE/);
  failLedger=false;
  assert.equal((await query('SELECT coin::text n FROM users WHERE id=1'))[0].n,String(startingCoins));
  assert.deepEqual(await query('SELECT * FROM coin_logs'),[]);
  assert.deepEqual(await query('SELECT * FROM cnine_user_inventory'),[]);
  for(let userId=1;userId<=10;userId++){
    const {status,body}=await call(userId);
    assert.equal(status,200);
    assert.equal(body.rewardCoin,prize+participation);
    assert.equal(String(body.balanceAfter),String(startingCoins+BigInt(prize+participation)));
    assert.equal(body.rewardShards,80);
    assert.equal(body.inventoryRewards.find(x=>x.itemCode==='MASTER_STAR').amount,1_000_000_000);
    assert.deepEqual((await call(userId)).body,body);
  }
  assert.deepEqual((await query("SELECT COUNT(*)::int n FROM coin_logs WHERE change_amount=$1 AND balance_after=$2",[prize+participation,String(startingCoins+BigInt(prize+participation))]))[0].n,10);
  assert.equal((await query("SELECT COUNT(*)::int n FROM cnine_user_inventory WHERE item_code='MASTER_STAR' AND quantity=1000000000 AND unseen_quantity=1000000000"))[0].n,10);
  assert.equal((await query("SELECT COUNT(*)::int n FROM raid_reward_receipts WHERE status='COMPLETED' AND reward_coin=$1",[prize+participation]))[0].n,10);
  const old=(await call(1,1)).body,failed=(await call(1,3)).body;
  assert.equal(old.rewardCoin,100_000_000_000+participation);
  assert.equal(old.inventoryRewards.find(x=>x.itemCode==='MASTER_STAR').amount,100_000);
  assert.equal(failed.rewardCoin,participation);
  assert.equal(failed.inventoryRewards.some(x=>x.itemCode==='MASTER_STAR'),false);
  assert.equal((await query('SELECT clear_coin::text n FROM raid_reward_snapshots WHERE instance_id=2'))[0].n,String(prize));
});
