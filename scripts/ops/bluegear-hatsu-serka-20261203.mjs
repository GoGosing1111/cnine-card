import assert from 'node:assert/strict';
import {BLUE_GEAR_LEGEND_REFERENCES} from '../../shared/mercenary-blue-gear-catalog-v1.mjs';
import {BLUE_GEAR_PACK_KEY, BLUE_GEAR_STOCK_PREFIX, addBlueGearLegendSettings} from '../../shared/mercenary-blue-gear-pack-v1.mjs';
import {limitedRateUnits, LIMITED_RATE_TOTAL} from '../../shared/mercenary-limited-rates-v1.mjs';

export const operation = 'ops:bluegear:hatsu3-serka5:20261203:v1';
const action = 'BLUE_GEAR_LEGENDS_REGISTER';

export async function registerBlueGearLegends(db) {
  await db.query('BEGIN');
  try {
    await db.query("SET LOCAL lock_timeout='5s'");
    const {rows: [pack]} = await db.query('SELECT value FROM app_meta WHERE key=$1 FOR UPDATE', [BLUE_GEAR_PACK_KEY]);
    assert.ok(pack, 'Missing Blue Gear pack');
    const {rows: [previous]} = await db.query('SELECT value FROM app_meta WHERE key=$1', [operation]);
    if (previous) {
      await db.query('COMMIT');
      return JSON.parse(previous.value);
    }
    const before = JSON.parse(pack.value);
    assert.ok(Number.isSafeInteger(before.revision) && Number.isSafeInteger(before.revision + 1));
    const settings = addBlueGearLegendSettings(before.settings);
    const total = [settings.normalSssRatePpm, ...Object.values(settings.cardRatesPpm)].reduce((sum, rate) => {
      const units = limitedRateUnits(rate);
      assert.notEqual(units, null);
      return sum + units;
    }, 0);
    assert.equal(total, LIMITED_RATE_TOTAL, 'Invalid Blue Gear SSS ticket total');
    const after = {...before, revision: before.revision + 1, settings};
    const cards = Object.entries(BLUE_GEAR_LEGEND_REFERENCES).map(([code, reference]) => ({
      code, reference, stockCode: BLUE_GEAR_STOCK_PREFIX + code, ratePpm: settings.cardRatesPpm[code], limit: settings.stockLimits[code]
    }));
    const stockCodes = cards.map(card => card.stockCode);
    const {rows: issues} = await db.query('SELECT 1 FROM mercenary_limited_issues_v1 WHERE code=ANY($1::text[]) LIMIT 1', [stockCodes]);
    assert.equal(issues.length, 0, 'Existing Blue Gear serials for new legends');
    await db.query(`INSERT INTO mercenary_limited_stock_v1(code,stock_limit,last_token)
      SELECT code,cap,$3 FROM unnest($1::text[],$2::bigint[]) AS added(code,cap)`,
      [stockCodes, cards.map(card => card.limit), operation]);
    const {rows: updated} = await db.query(`UPDATE app_meta SET value=$2, updated_at=CURRENT_TIMESTAMP
      WHERE key=$1 AND value=$3 RETURNING key`, [BLUE_GEAR_PACK_KEY, JSON.stringify(after), pack.value]);
    assert.equal(updated.length, 1);
    const {rows: [audit]} = await db.query(`INSERT INTO admin_logs(admin_id,action_type,target_type,target_id,before_data,after_data)
      VALUES(1,$1,'SETTING',$2,$3,$4) RETURNING id::text AS id`, [action, operation, pack.value, JSON.stringify(after)]);
    const receipt = {operation, revisionBefore: before.revision, revisionAfter: after.revision, cards, auditId: audit.id};
    await db.query('INSERT INTO app_meta(key,value) VALUES($1,$2)', [operation, JSON.stringify(receipt)]);
    await db.query('COMMIT');
    return receipt;
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  }
}
