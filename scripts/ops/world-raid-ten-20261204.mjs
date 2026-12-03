import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {cleanRaidSettingsV1293} from '../../functions/_raid_overhaul.js';
import {__postgresCompatTest} from '../../functions/_postgres_d1_compat.js';
import {readWeeklyRaidCms} from '../../functions/_raid_weekly_cms_v2141.js';
import {weeklyRaidBossSettings, WEEKLY_RAID_SETTINGS_KEY} from '../../functions/_raid_weekly_bosses_v1.js';
import {defense, digest, minimum, sampleUrl, tuneRoom} from '../measure-world-raid-ten-20261204.mjs';

export const operation = 'ops:world-raid-ten:20261204:v2';
const commonKey = 'raid_settings_v1';
const sampleFile = await readFile(sampleUrl,'utf8');
const sample = JSON.parse(sampleFile);
const expected = Object.fromEntries(Object.entries(sample.bosses).map(([code,base])=>[code,tuneRoom(base)]));

async function verifySettings(db) {
  const {rows:[row]} = await db.query('SELECT value FROM app_meta WHERE key=$1',[commonKey]);
  const common = cleanRaidSettingsV1293(JSON.parse(row.value));
  const weekly = await readWeeklyRaidCms({DB:new __postgresCompatTest.PostgresD1Database(db)});
  for (const boss of weekly.bosses) {
    const settings = cleanRaidSettingsV1293(weeklyRaidBossSettings(common,boss));
    assert.deepEqual(settings,expected[boss.code],'New-room settings mismatch for '+boss.code);
  }
  return {minParticipants:common.minParticipants, maxParticipants:common.maxParticipants,
    battleSeconds:common.battleSeconds, defense:Object.fromEntries(weekly.bosses.map(b=>[b.code,b.defenseRate])),
    attack:Object.fromEntries(weekly.bosses.map(b=>[b.code,b.bossAttackPower])),
    recommendedPower:Object.fromEntries(weekly.bosses.map(b=>[b.code,b.powerRating]))};
}

export async function apply(db,{releaseCommit,tuningCommit,dryRun=false}) {
  assert.match(releaseCommit,/^[0-9a-f]{40}$/);
  assert.match(tuningCommit,/^[0-9a-f]{40}$/);
  await db.query('BEGIN ISOLATION LEVEL SERIALIZABLE');
  try {
    await db.query("SET LOCAL lock_timeout='5s'");
    await db.query("SET LOCAL statement_timeout='15s'");
    await db.query('SELECT pg_advisory_xact_lock(hashtext($1))',[operation]);
    const {rows:[prior]} = await db.query('SELECT value FROM app_meta WHERE key=$1',[operation]);
    if (prior) {
      await db.query('ROLLBACK');
      return {replayed:true,receipt:JSON.parse(prior.value)};
    }
    const {rows:meta} = await db.query(
      'SELECT key,value FROM app_meta WHERE key=ANY($1::text[]) ORDER BY key FOR UPDATE',
      [[commonKey,WEEKLY_RAID_SETTINGS_KEY]]
    );
    assert.equal(meta.length,2);
    for (const row of meta) assert.equal(digest(row.value),sample.cmsHashes[row.key],row.key+' changed since measurement');
    const previousCommon = JSON.parse(meta.find(r=>r.key===commonKey).value);
    const weekly = JSON.parse(meta.find(r=>r.key===WEEKLY_RAID_SETTINGS_KEY).value);
    const names = Object.values(sample.bosses).map(b=>b.bossProfile.name);
    const {rows:bossRows} = await db.query(
      'SELECT id,name,max_hp,defense_rate,is_active FROM raid_bosses WHERE name=ANY($1::text[]) ORDER BY id FOR UPDATE',[names]
    );
    assert.equal(bossRows.length,Object.keys(defense).length);
    const before = {minParticipants:previousCommon.minParticipants, defense:{}, attack:{}, recommendedPower:{}};
    for (const [code, old] of Object.entries(sample.bosses)) {
      const boss = bossRows.find(row=>row.name===old.bossProfile.name);
      assert(boss && Number(boss.is_active)===1);
      assert.equal(Number(boss.max_hp),old.bossProfile.maxHp);
      assert.equal(Number(boss.defense_rate),old.bossProfile.defenseRate);
      before.defense[code] = old.bossProfile.defenseRate;
      before.attack[code] = weekly.bosses[code].bossAttackPower;
      before.recommendedPower[code] = weekly.bosses[code].powerRating;
      weekly.bosses[code].bossAttackPower = expected[code].bossAttackPower;
      weekly.bosses[code].powerRating = expected[code].bossProfile.powerRating;
      await db.query('UPDATE raid_bosses SET defense_rate=$1,updated_at=CURRENT_TIMESTAMP::text WHERE id=$2',[defense[code],boss.id]);
    }
    await db.query('UPDATE app_meta SET value=$1,updated_at=CURRENT_TIMESTAMP::text WHERE key=$2',
      [JSON.stringify({...previousCommon,minParticipants:minimum}),commonKey]);
    weekly.revision = randomUUID();
    await db.query('UPDATE app_meta SET value=$1,updated_at=CURRENT_TIMESTAMP::text WHERE key=$2',
      [JSON.stringify(weekly),WEEKLY_RAID_SETTINGS_KEY]);
    const after = await verifySettings(db);
    const {rows:[actor]} = await db.query("SELECT id FROM users WHERE role='OWNER' AND status='ACTIVE' ORDER BY id LIMIT 1");
    assert(actor);
    const receipt = {operation,releaseCommit,tuningCommit,completedAt:new Date().toISOString(),before,after,
      sampleSha256:digest(sampleFile.replace(/\r\n/g,'\n')), measuredAccounts:sample.players.length};
    const {rows:[audit]} = await db.query(`INSERT INTO admin_logs(admin_id,action_type,target_type,target_id,before_data,after_data)
      VALUES($1,'WORLD_RAID_TEN_PLAYER_BALANCE','SETTINGS',$2,$3,$4) RETURNING id`,
      [actor.id,operation,JSON.stringify(before),JSON.stringify(receipt)]);
    receipt.auditId = String(audit.id);
    await db.query('INSERT INTO app_meta(key,value,updated_at) VALUES($1,$2,CURRENT_TIMESTAMP::text)',[operation,JSON.stringify(receipt)]);
    await db.query(dryRun?'ROLLBACK':'COMMIT');
    return {dryRun,replayed:false,receipt};
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  }
}

export async function verify(db) {
  await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  try {
    const {rows:[row]} = await db.query('SELECT value FROM app_meta WHERE key=$1',[operation]);
    assert(row,'Missing operation receipt');
    const receipt = JSON.parse(row.value);
    const actual = await verifySettings(db);
    assert.deepEqual(actual,receipt.after);
    const {rows:[audit]} = await db.query('SELECT target_id FROM admin_logs WHERE id=$1',[receipt.auditId]);
    assert.equal(audit?.target_id,operation);
    return {receipt,actual};
  } finally {
    await db.query('ROLLBACK');
  }
}
