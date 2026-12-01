import {plunderWindow} from '../shared/hideout-plunder-v1.mjs';
import {jointGuard, jointGuardEnd} from './_joint_atomic.js';
import {readRuntimeData, cacheRuntimeData} from './_runtime_data_cache.js';
import {draftKeyPrefix, nextDraftSlot} from './_territory_schedule.js';

const DAY = 86400000;
const configSql = "SELECT value FROM app_meta WHERE key='territory_war_settings_v3'";
// Keep only fields that can change which days are excluded. The same snapshot
// is compared inside a raid write so a newly opened manual war wins the race.
const roundsSql = `SELECT COALESCE(json_group_array(details),'[]') FROM (
  SELECT CAST(json_object('status',r.status,'start',r.starts_at,'end',r.ends_at,
    'stop',CASE WHEN r.status='DISABLED' THEN r.updated_at ELSE r.settled_at END,
    'draft',COALESCE(d.value,s.value),'recruit',r.recruitment_ends_at) AS TEXT) AS details
  FROM territory_war_v3_rounds r
  LEFT JOIN app_meta d ON d.key='${draftKeyPrefix}'||CAST(r.id AS TEXT)
  LEFT JOIN app_meta s ON s.key='territory_scheduled_battle_v1:'||CAST(r.id AS TEXT)
  WHERE r.status IN ('RECRUITING','PREPARING','ACTIVE') OR r.ends_at>=? OR r.updated_at>=?
  ORDER BY r.id
) recent`;

function timestamp(value) {
  if (!value) return NaN;
  return Date.parse(value.includes('T') ? value : value.replace(' ', 'T') + 'Z');
}

export async function readPlunderCalendar(env, now) {
  const rawConfig = (await env.DB.prepare(configSql).first())?.value ?? '';
  let config = {};
  if (rawConfig) {
    try { config = JSON.parse(rawConfig) || {}; } catch { /* Legacy settings use the territory defaults. */ }
  }
  const calendar = {rawConfig, config, rounds: []};
  if (!rawConfig || config.mode === 'TEST') return calendar;
  // Include the previous maximum-length round for early finishes and cancellations.
  const since = new Date(now - 8 * DAY).toISOString().slice(0, 10);
  const row = await env.DB.prepare('SELECT (' + roundsSql + ') AS rounds').bind(since, since).first();
  return {...calendar, since, rawRounds: row.rounds, rounds: JSON.parse(row.rounds).map(raw => JSON.parse(raw))};
}

export function calendarWindow(now, {config, rounds}) {
  const duration = (config.roundMinutes || 180) * 60000;
  const issued = new Set(), intervals = [];
  for (const round of rounds) {
    const draft = timestamp(round.draft);
    if (Number.isFinite(draft)) issued.add(draft);
    let start = timestamp(round.start), end = timestamp(round.end);
    if (!Number.isFinite(draft) && Number.isFinite(start)) issued.add(start);
    if (round.status === 'RECRUITING') {
      if (config.mode !== 'ON') continue;
      start = Number.isFinite(draft) ? draft : timestamp(round.recruit) + (config.preparationMinutes ?? 10) * 60000;
    }
    if (!Number.isFinite(start)) continue;
    if (!Number.isFinite(end)) end = start + duration;
    const stop = timestamp(round.stop);
    if (Number.isFinite(stop)) end = Math.min(end, stop);
    if (end > start) intervals.push({start, end});
  }
  return plunderWindow(now, midnight => {
    const tomorrow = midnight + DAY;
    if (intervals.some(({start, end}) => start < tomorrow && end > midnight)) return true;
    if (config.mode !== 'ON') return false;
    // A slot ending exactly at midnight belongs only to the previous KST day.
    let slot = nextDraftSlot(config, midnight - duration + 1);
    while (slot) {
      const start = Date.parse(slot.battleAt);
      if (start >= tomorrow) break;
      // A missed slot reserves its scheduled date. Only an issued round
      // can carry over once that slot's start time has passed.
      if (!issued.has(start) && (start >= midnight || start >= now)) return true;
      slot = nextDraftSlot(config, start + 1);
    }
    return false;
  });
}

export async function lobbyPlunderWindow(env, now) {
  const key = 'hideout-plunder-territory-calendar';
  const calendar = readRuntimeData(env, key, now) ??
    cacheRuntimeData(env, key, await readPlunderCalendar(env, now), 5000, now);
  return calendarWindow(now, calendar);
}

export function plunderCalendarGuard(db, calendar) {
  const token = crypto.randomUUID();
  let predicate = `COALESCE((${configSql}),'')=?`;
  const values = [calendar.rawConfig];
  if (calendar.rawRounds !== undefined) {
    predicate += ` AND (${roundsSql})=?`;
    values.push(calendar.since, calendar.since, calendar.rawRounds);
  }
  return [jointGuard(db, token, predicate, values), jointGuardEnd(db, token)];
}
