import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {readCommittedAsset} from './helpers/committed-asset-read.mjs';
import {bluegearBulkDocument, bluegearBulkFixture} from './helpers/bluegear-large-bulk-fixture.mjs';
import {BLUE_GEAR_DRAW_POLICY, BLUE_GEAR_PACK_KEY, BLUE_GEAR_STOCK_PREFIX, addBlueGearLegendSettings, blueGearState} from '../shared/mercenary-blue-gear-pack-v1.mjs';
import {pickBlackcrownBatch} from '../shared/mercenary-blackcrown-pack-v1.mjs';
import {pickBlackcrownBulk} from '../shared/mercenary-blackcrown-bulk-v1.mjs';
import {MERCENARY_CMS_SEED} from '../functions/_mercenary_cms_seed.js';
import {mercenaryCodexDocument} from '../functions/_mercenary_codex.js';
import {validateCatalog} from '../mercenary-codex/model.mjs';
import {operation, registerBlueGearLegends} from '../scripts/ops/bluegear-hatsu-serka-20261203.mjs';

const legends = [
  {code:'V-957', name:'하츠', reference:'V-976', limit:3, ticket:7535625},
  {code:'V-956', name:'세르카', reference:'V-967', limit:5, ticket:7545625}
];
const updated = {...bluegearBulkDocument, settings:addBlueGearLegendSettings(bluegearBulkDocument.settings)};
const stock = Object.entries(updated.settings.stockLimits).map(([code, stock_limit]) => ({code:BLUE_GEAR_STOCK_PREFIX + code, stock_limit, issued:0}));
const normals = Object.keys(updated.settings.normalRankRatesPpm).map(rank => ({code:'QA-' + rank, name:'일반', rank, weight:1}));
const state = doc => blueGearState(doc, stock, normals, doc.openingAt);

test('copies each reference independently and funds both ticket intervals from ordinary SSS', () => {
  const old = state(bluegearBulkDocument), active = state(updated);
  assert.ok(old.userOpeningEnabled && active.userOpeningEnabled);
  assert.equal(old.previewCards.length, 8);
  assert.equal(active.previewCards.length, 10);
  assert.equal(old.settings.normalSssRatePpm - active.settings.normalSssRatePpm, 2);
  const different = structuredClone(bluegearBulkDocument.settings);
  different.cardRatesPpm['V-976'] += 0.0025;
  different.normalSssRatePpm -= 0.0025;
  const paired = addBlueGearLegendSettings(different);
  for (const {code, reference, limit, name} of legends) {
    assert.equal(old.effectiveCardPercents[code], '0');
    assert.equal(active.effectiveCardPercents[code], old.effectiveCardPercents[reference]);
    assert.equal(active.effectiveCardPercents[code], '0.00000008');
    assert.equal(paired.cardRatesPpm[code], different.cardRatesPpm[reference]);
    const preview = active.previewCards.find(c => c.code === code);
    assert.deepEqual([preview.name, preview.limit, preview.remaining], [name, limit, limit]);
  }
  const expected = [[7535624,'V-059'], [7535625,'V-957'], [7545624,'V-957'], [7545625,'V-956'], [7555624,'V-956'], [7555625,'QA-SSS']];
  for (const [ticket, code] of expected) {
    let samples = [1992000000, ticket, 0];
    assert.equal(pickBlackcrownBatch(active, 1, () => samples.shift(), BLUE_GEAR_DRAW_POLICY)[0].mercenaryCode, code);
    samples = [1992000000, ticket, 0];
    const bulk = pickBlackcrownBulk(active, 1, () => samples.shift(), BLUE_GEAR_DRAW_POLICY);
    assert.equal((bulk.draws[0] ?? bulk.normalDraws[0]).mercenaryCode, code);
  }
});

test('each Blue Gear limited legend uses a full-height 2:3 card in the shop and opening room', async () => {
  const previewCards = state(updated).previewCards;
  const roomLegends = BLUE_GEAR_DRAW_POLICY.pool.filter(c => c.group === 'SSS_LIMITED');
  assert.deepEqual(roomLegends.map(c => c.code), ['V-976', 'V-967', 'V-957', 'V-956']);
  for (const card of roomLegends) {
    const preview = previewCards.find(c => c.code === card.code);
    assert.equal(preview.thumbnailArt, card.thumbnailArt);
    const bytes = await readCommittedAsset(new URL('../' + card.thumbnailArt, import.meta.url));
    const {width, height} = await sharp(bytes).metadata();
    assert.deepEqual([width, height], [320, 480], card.name);
  }
});

test('codex displays the registered pack limits and handles clients loaded before registration', () => {
  const base = {payload_json:JSON.stringify(MERCENARY_CMS_SEED.document), revision:1};
  for (const [doc, capable, released] of [[bluegearBulkDocument,true,false], [updated,false,false], [updated,true,true]]) {
    const projection = mercenaryCodexDocument({...base, blue_gear_pack:JSON.stringify(doc)}, Date.now(), {blueGearLegends:capable});
    const {cards} = validateCatalog(projection, {forDisplay:true});
    for (const {code, limit} of legends) {
      const card = cards.find(c => c.code === code);
      assert.equal(card.packAcquisitionEnabled, released);
      assert.equal(card.acquisitionEnabled, false);
      assert.equal(card.craftAcquisitionEnabled, false);
      if (released) {
        assert.equal(card.acquisition, 'BLUE_GEAR_PACK');
        assert.equal(card.serverLimit, limit);
        assert.ok(card.acquisitionDescription.includes('총 ' + limit + '장'));
      }
    }
  }
});

test('atomic registration and shared serial limits survive single, ten, bulk and replay across accounts', async t => {
  let gate = 0, winningTicket = legends[0].ticket;
  const f = await bluegearBulkFixture(t, {randomInt:max => max === 1e10 ? (gate++ % 2 === 0 ? 1992000000 : winningTicket) : 0});
  await f.pg.exec('ALTER TABLE app_meta ADD COLUMN updated_at TIMESTAMPTZ');
  const config = async () => JSON.parse((await f.p('SELECT value FROM app_meta WHERE key=?', BLUE_GEAR_PACK_KEY).first()).value);
  await f.p('INSERT INTO mercenary_limited_stock_v1(code,stock_limit) VALUES(?,?)', 'BLUE_GEAR:V-956', 1).run();
  await assert.rejects(registerBlueGearLegends(f.pg));
  assert.deepEqual(await config(), bluegearBulkDocument);
  assert.equal(await f.p('SELECT code FROM mercenary_limited_stock_v1 WHERE code=?', 'BLUE_GEAR:V-957').first(), null);
  await f.p('DELETE FROM mercenary_limited_stock_v1 WHERE code=?', 'BLUE_GEAR:V-956').run();
  const receipt = await registerBlueGearLegends(f.pg);
  assert.deepEqual(await config(), {...updated, revision:bluegearBulkDocument.revision + 1});
  assert.equal(receipt.revisionAfter, bluegearBulkDocument.revision + 1);
  const request = (count, budget) => ({requestId:crypto.randomUUID(), expectedRevision:receipt.revisionAfter, count, ...(budget && {budget})});
  const one = await f.service.open(f.env, f.user, request(1));
  assert.deepEqual(one.draws.map(d => [d.mercenaryCode,d.serial,d.stockLimit]), [['V-957',1,3]]);
  const ten = await f.service.open(f.env, {...f.user,id:2}, request(10));
  assert.deepEqual(ten.draws.filter(d => d.mercenaryCode === 'V-957').map(d => d.serial), [2,3]);
  assert.ok(ten.draws.filter(d => d.mercenaryCode !== 'V-957').every(d => d.rank === 'SSS' && !d.serial));
  winningTicket = legends[1].ticket;
  const bulkRequest = request(10, '22500000000');
  const bulk = await f.service.open(f.env, f.user, bulkRequest);
  assert.deepEqual(bulk.draws.map(d => [d.mercenaryCode,d.serial,d.stockLimit]), [1,2,3,4,5].map(n => ['V-956',n,5]));
  assert.equal(bulk.normalDraws.reduce((n, card) => n + card.quantity, 0), 5);
  const balance = await f.coin();
  assert.ok((await f.service.open(f.env, f.user, bulkRequest)).replayed);
  assert.equal(await f.coin(), balance);
  assert.deepEqual(await registerBlueGearLegends(f.pg), receipt);
  const after = await f.state();
  for (const {code, reference, limit} of legends) {
    assert.equal(after.stock.find(c => c.code === code).issued, limit);
    assert.equal(after.stock.find(c => c.code === code).remaining, 0);
    assert.equal(after.effectiveCardPercents[code], '0');
    assert.equal(after.effectiveCardPercents[reference], '0.00000008');
    assert.equal(Number((await f.p('SELECT SUM(total_copies) AS n FROM user_mercenary_cards_v1 WHERE mercenary_code=?', code).first()).n), limit);
  }
  assert.equal(Number((await f.p('SELECT COUNT(*) AS n FROM admin_logs WHERE target_id=?', operation).first()).n), 1);
});
