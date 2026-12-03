import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {cleanRaidSettingsV1293} from '../functions/_raid_overhaul.js';
import {__postgresCompatTest} from '../functions/_postgres_d1_compat.js';
import {readWeeklyRaidCms} from '../functions/_raid_weekly_cms_v2141.js';
import {weeklyRaidBossSettings} from '../functions/_raid_weekly_bosses_v1.js';
import {simulate, summarize} from './measure-world-raid-balance-20261021.mjs';

const firstDay = '2026-11-27';
const endDay = '2026-12-04'; // Seven complete Asia/Seoul calendar days, upper bound exclusive.
export const sampleUrl = new URL('../docs/qa/world-raid-ten-20261204/sample.json', import.meta.url);
export const digest = value => createHash('sha256').update(value).digest('hex');
export const minimum = 10;
export const defense = Object.freeze({NAGATO: 97.47, YORIICHI: 97.23, ICHIGO: 96.96});
export const attack = Object.freeze({NAGATO: 20_000_000, YORIICHI: 22_000_000, ICHIGO: 24_000_000});

function equalDecks(size,power) {
  return Array.from({length:size}, (_,i) => ({totalPower:power, userId:Math.round(30*i/(size-1))}));
}

export function tuneRoom(base) {
  const cfg = cleanRaidSettingsV1293({...base, minParticipants:minimum, bossAttackPower:attack[base.bossProfile.code],
    bossProfile:{...base.bossProfile, defenseRate:defense[base.bossProfile.code]}});
  // Lobby guidance is per player in a ten-person group, with 5% of the timer in reserve.
  let low=1, high=2000;
  while (low<high) {
    const millions = Math.floor((low+high)/2);
    const result = simulate(cfg,equalDecks(minimum,millions*1_000_000));
    if (result.clear && result.seconds<cfg.battleSeconds*.95) high=millions;
    else low=millions+1;
  }
  cfg.bossProfile.powerRating = low*1_000_000;
  return cfg;
}

export async function capture(db) {
  await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  try {
    await db.query("SET LOCAL TIME ZONE 'UTC'");
    await db.query("SET LOCAL statement_timeout='15s'");
    const {rows: [clock]} = await db.query('SELECT transaction_timestamp() AS at');
    const {rows: meta} = await db.query(
      'SELECT key,value FROM app_meta WHERE key=ANY($1::text[])',
      [['raid_settings_v1', 'raid_weekly_boss_settings_v2141']]
    );
    assert.equal(meta.length, 2);
    const raw = Object.fromEntries(meta.map(row => [row.key, row.value]));
    const common = cleanRaidSettingsV1293(JSON.parse(raw.raid_settings_v1));
    const weekly = await readWeeklyRaidCms({DB: new __postgresCompatTest.PostgresD1Database(db)});
    assert(weekly.bosses.every(b => b.isActive));
    const bosses = Object.fromEntries(weekly.bosses.map(boss => [
      boss.code, cleanRaidSettingsV1293(weeklyRaidBossSettings(common, boss))
    ]));
    const codesById = new Map(weekly.bosses.map(b => [Number(b.id), b.code]));
    const {rows} = await db.query(`
      SELECT r.id AS room,r.boss_id,r.current_hp=0 AS cleared,p.user_id,p.total_power,
             u.role='USER' AND u.status='ACTIVE' AS ordinary, p.total_damage>0 AS fought
      FROM raid_instances r
      JOIN raid_instance_v1293 s ON s.instance_id=r.id
      JOIN raid_participants p ON p.instance_id=r.id AND COALESCE(p.is_active,1)=1
      JOIN users u ON u.id=p.user_id
      WHERE r.status='ENDED' AND r.boss_id=ANY($1::bigint[])
        AND r.created_at>=to_char(($2::date::timestamp AT TIME ZONE 'Asia/Seoul') AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS')
        AND r.created_at<to_char(($3::date::timestamp AT TIME ZONE 'Asia/Seoul') AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS')
        AND s.settings_json::jsonb->>'enabled'='true' AND s.settings_json::jsonb->>'ownerOnlyTest'='false'
        AND NOT EXISTS (SELECT 1 FROM raid_room_cancellations c WHERE c.instance_id=r.id)
      ORDER BY p.joined_at::timestamptz,p.id
    `, [[...codesById.keys()], firstDay, endDay]);

    // Exclude the whole party if a staff account participated. Never count a withdrawn slot.
    const excluded = new Set(rows.filter(r => !r.ordinary || !r.fought || Number(r.total_power)<=0).map(r => r.room));
    const accounts = new Map(), rooms = new Map();
    for (const row of rows) {
      if (excluded.has(row.room)) continue;
      const power = Number(row.total_power);
      assert(Number.isSafeInteger(power) && power>0);
      // The server uses only user ID modulo 31 for incoming damage variance.
      accounts.set(row.user_id, {userId: Number(row.user_id)%31, totalPower: power});
      const room = rooms.get(row.room) ?? {boss: codesById.get(Number(row.boss_id)), size: 0, cleared: row.cleared};
      room.size++;
      rooms.set(row.room, room);
    }
    const observed = {};
    for (const {boss, size, cleared} of rooms.values()) {
      const sizes = observed[boss] ??= {};
      const count = sizes[size] ??= {rooms: 0, clears: 0};
      count.rooms++;
      if (cleared) count.clears++;
    }
    const players = [...accounts.values()].sort((a,b) => a.totalPower-b.totalPower || a.userId-b.userId);
    assert(players.length>=common.maxParticipants);
    return {
      capturedAt: clock.at.toISOString(), firstDay, endDay, timezone: 'Asia/Seoul',
      source: 'Latest recorded raid entry per active USER in ordinary, completed public world raids; users deduplicated before anonymization. userId is the incoming-damage residue only.',
      includedRooms: rooms.size, excludedMixedOrInvalidRooms: excluded.size,
      observed, players, bosses, cmsHashes: Object.fromEntries(meta.map(row => [row.key, digest(row.value)]))
    };
  } finally {
    await db.query('ROLLBACK');
  }
}

export function measure(sample, trials=5000) {
  const {players} = sample;
  const powers = players.map(p => p.totalPower).sort((a,b) => a-b);
  const mean = powers.reduce((a,b) => a+b,0)/powers.length;
  const middle = Math.floor(powers.length/2);
  const median = (powers[middle]+powers[Math.floor((powers.length-1)/2)])/2;
  const seed = 20261204;
  let state = seed;
  const random = () => ((state = (Math.imul(state,1664525)+1013904223)>>>0)/2**32);
  const sizes = [9,10,12,15,20];
  const groups = Array.from({length: trials}, () => {
    const pool = [...players];
    for (let i=0; i<20; i++) {
      const j = i+Math.floor(random()*(pool.length-i));
      [pool[i],pool[j]] = [pool[j],pool[i]];
    }
    return pool.slice(0,20);
  });
  const bosses = {};
  for (const [code, base] of Object.entries(sample.bosses)) {
    const tuned = tuneRoom(base);
    const versions = {};
    for (const [label,cfg] of [['before',base],['after',tuned]]) {
      const parties = {};
      for (const size of sizes) {
        const averageParty = equalDecks(size,Math.round(mean));
        const average = simulate(cfg,averageParty);
        const canStart = size>=cfg.minParticipants;
        const results = canStart ? groups.map(group => simulate(cfg,group.slice(0,size))) : [];
        const stats = summarize(results);
        parties[size] = {
          averagePowerCombat: {clear:average.clear, seconds:average.seconds, bossHpLeftPercent:average.bossHpPercent,
            survivors:average.survivors, partyHpLeftPercent:Number(average.hpLeftPercent.toFixed(2))},
          officialStarts:results.length, officialClears:stats.clears,
          officialClearPercent:100*stats.clears/trials, medianClearSeconds:stats.medianClearSeconds
        };
      }
      versions[label] = {minimum:cfg.minParticipants, attack:cfg.bossAttackPower, defenseRate:cfg.bossProfile.defenseRate,
        maxHp:cfg.bossProfile.maxHp, recommendedPower:cfg.bossProfile.powerRating, battleSeconds:cfg.battleSeconds, parties};
    }
    bosses[code] = versions;
  }
  return {capturedAt:sample.capturedAt, firstDay, endDay, seed, trialsPerSize:trials,
    players:players.length, mean, median, min:powers[0], max:powers.at(-1), observed:sample.observed, bosses};
}

if (process.argv[1]===fileURLToPath(import.meta.url)) {
  console.log(JSON.stringify(measure(JSON.parse(await readFile(sampleUrl,'utf8'))),null,2));
}
