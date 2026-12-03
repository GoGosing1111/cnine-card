import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {__postgresCompatTest} from '../../functions/_postgres_d1_compat.js';
import {cleanRaidSettingsV1293} from '../../functions/_raid_overhaul.js';
import {readWeeklyRaidCms} from '../../functions/_raid_weekly_cms_v2141.js';
import {WEEKLY_RAID_BOSSES_V1,WEEKLY_RAID_CLEAR_AMOUNTS,WEEKLY_RAID_SETTINGS_KEY,weeklyRaidBossSettings} from '../../functions/_raid_weekly_bosses_v1.js';

export const operation='ops:world-raid-clear-rewards:20261204';
const previous={COIN:100_000_000_000,MASTER_STAR:100_000};
const codes=WEEKLY_RAID_BOSSES_V1.map(boss=>boss.code);

export function updatedConfig(config){
  const next=structuredClone(config);
  for(const code of codes){
    const entries=next.bosses[code].rewards.clear;
    for(const [type,amount] of Object.entries(WEEKLY_RAID_CLEAR_AMOUNTS)){
      const rows=entries.filter(item=>item.type===type);
      assert.equal(rows.length,1,code+' '+type+' needs one clear reward');
      assert.equal(rows[0].amount,previous[type],code+' '+type+' changed since preflight');
      rows[0].amount=amount;
    }
  }
  next.revision=randomUUID();
  return next;
}

async function readRooms(db){
  const {rows:[row]}=await db.query("SELECT value FROM app_meta WHERE key='raid_settings_v1'");
  const common=cleanRaidSettingsV1293(JSON.parse(row.value));
  const {bosses}=await readWeeklyRaidCms({DB:new __postgresCompatTest.PostgresD1Database(db)});
  return Object.fromEntries(bosses.map(boss=>{
    const cfg=cleanRaidSettingsV1293(weeklyRaidBossSettings(common,boss));
    return [boss.code,{clear:cfg.rewards.clear,clearCoin:cfg.clearCoin,clearMysticEnergy:cfg.clearMysticEnergy,
      minParticipants:cfg.minParticipants,maxParticipants:cfg.maxParticipants,battleSeconds:cfg.battleSeconds,
      recommendedPower:cfg.bossProfile.powerRating}];
  }));
}

export async function apply(db,{releaseCommit,dryRun=false}){
  assert.match(releaseCommit,/^[0-9a-f]{40}$/);
  await db.query('BEGIN ISOLATION LEVEL SERIALIZABLE');
  try{
    await db.query("SET LOCAL lock_timeout='5s'");
    await db.query("SET LOCAL statement_timeout='20s'");
    await db.query('SELECT pg_advisory_xact_lock(hashtext($1))',[operation]);
    const {rows:[prior]}=await db.query('SELECT value FROM app_meta WHERE key=$1',[operation]);
    if(prior){
      await db.query('ROLLBACK');
      return {replayed:true,receipt:JSON.parse(prior.value)};
    }
    const {rows:[row]}=await db.query('SELECT value FROM app_meta WHERE key=$1 FOR UPDATE',[WEEKLY_RAID_SETTINGS_KEY]);
    const next=updatedConfig(JSON.parse(row.value)),before=await readRooms(db);
    const result=await db.query('UPDATE app_meta SET value=$1,updated_at=CURRENT_TIMESTAMP::text WHERE key=$2 AND value=$3',
      [JSON.stringify(next),WEEKLY_RAID_SETTINGS_KEY,row.value]);
    assert.equal(result.rowCount,1);
    const after=await readRooms(db);
    for(const code of codes){
      assert.deepEqual(after[code],{...before[code],clear:next.bosses[code].rewards.clear,clearCoin:WEEKLY_RAID_CLEAR_AMOUNTS.COIN});
    }
    const receipt={operation,releaseCommit,completedAt:new Date().toISOString(),revision:next.revision,before,after};
    if(dryRun){
      await db.query('ROLLBACK');
      return {dryRun:true,receipt};
    }
    const {rows:[owner]}=await db.query("SELECT id FROM users WHERE role='OWNER' AND status='ACTIVE' ORDER BY id LIMIT 1");
    const {rows:[audit]}=await db.query(`INSERT INTO admin_logs(admin_id,action_type,target_type,target_id,before_data,after_data)
      VALUES($1,'WORLD_RAID_CLEAR_REWARDS','SETTINGS',$2,$3,$4) RETURNING id`,
      [owner.id,operation,JSON.stringify(before),JSON.stringify(receipt)]);
    receipt.auditId=String(audit.id);
    await db.query('INSERT INTO app_meta(key,value,updated_at) VALUES($1,$2,CURRENT_TIMESTAMP::text)',[operation,JSON.stringify(receipt)]);
    await db.query('COMMIT');
    return {replayed:false,receipt};
  }catch(error){await db.query('ROLLBACK');throw error;}
}

export async function verify(db){
  await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  try{
    const {rows:[row]}=await db.query('SELECT value FROM app_meta WHERE key=$1',[operation]);
    assert(row,'Missing clear reward operation');
    const receipt=JSON.parse(row.value),rooms=await readRooms(db);
    assert.deepEqual(rooms,receipt.after);
    const {rows:audits}=await db.query('SELECT id FROM admin_logs WHERE action_type=$1 AND target_id=$2',['WORLD_RAID_CLEAR_REWARDS',operation]);
    assert.deepEqual(audits.map(audit=>String(audit.id)),[receipt.auditId]);
    return {completedAt:receipt.completedAt,auditId:receipt.auditId,releaseCommit:receipt.releaseCommit,rooms};
  }finally{await db.query('ROLLBACK');}
}
