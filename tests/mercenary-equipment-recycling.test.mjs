import test from 'node:test';
import assert from 'node:assert/strict';
import {ascendantEquipmentFixture} from './helpers/ascendant-equipment-db.mjs';
import {handleMercenaryAccount} from '../functions/_mercenary_account_routes.js';
import {drawFusionEquipment, RECYCLING_PATH} from '../functions/_mercenary_equipment_recycling.js';
import {jointHash} from '../functions/_joint_transactions.js';
import {EQUIPMENT_SHARD, RECYCLING_TIERS} from '../shared/mercenary-equipment-recycling-v1.mjs';
import {ascendantEquipment} from '../shared/mercenary-ascendant-equipment-v1.mjs';
import {equipmentSlots} from '../functions/_mercenary_equipment_model.js';
import {mercenaryEquipmentKey, mercenaryEquipmentState} from '../functions/_mercenary_equipment.js';
import {polishStateKey} from '../functions/_equipment_growth.js';

const origin = 'https://recycling.test';
async function call(f, suffix, body, account = 7) {
  const url = new URL('/api/' + RECYCLING_PATH + suffix, origin);
  const request = new Request(url, {method: body ? 'POST' : 'GET',
    headers: {authorization: 'Bearer local-account-' + account, origin, 'content-type': 'application/json'},
    ...(body ? {body: JSON.stringify(body)} : {})});
  const response = await handleMercenaryAccount({path: url.pathname.slice(5), request, env: f.env, deps: f.deps});
  return {status: response.status, data: await response.json()};
}
const dismantle = rows => ({accountId: 7, requestId: crypto.randomUUID(),
  items: rows.map(({instanceId, code, level, polishRolls}) => ({instanceId, code, level, polishRolls}))});
const fuse = offer => ({accountId: 7, requestId: crypto.randomUUID(), offerId: offer.id});
const fusionState = async f => (await call(f, '?mode=fuse')).data;
const gearPage = async (f, filter = '') => (await call(f, '?' + filter)).data;
const copies = async f => Number((await f.p("SELECT COUNT(*) n FROM user_equipment_instances WHERE user_id=7 AND source_type='EQUIPMENT_REFUSION'").first()).n);

for (const postgres of [false, true]) {
  const engine = postgres ? 'PostgreSQL' : 'SQLite';
  test(engine + ' pools all ten dismantle yields and grants actual random equipment for ten common shards', async t => {
    const f = await ascendantEquipmentFixture(t, {postgres});
    const rows = [];
    for (const tier of RECYCLING_TIERS) {
      const page = await gearPage(f, 'tier=' + tier.tier);
      assert.equal(page.items.length, 5);
      assert.ok(page.items.every(item => item.shardYield === tier.tier));
      rows.push(page.items[0]);
    }
    const input = dismantle(rows);
    assert.equal((await call(f, '/dismantle', input)).data.shardDelta, 55);
    assert.equal((await call(f, '/dismantle', input)).data.replayed, true);
    const {offer, balance, fusionCost} = await fusionState(f);
    assert.equal(balance, 55);
    assert.equal(fusionCost, 10);
    assert.equal((await gearPage(f, 'tier=1')).balance, 55);
    assert.equal((await gearPage(f, 'tier=10')).balance, 55);
    const materials = (await f.p("SELECT code, image_url, category, name FROM inventory_items WHERE code LIKE 'MERC%SHARD'").all()).results;
    assert.deepEqual(materials.map(row => [row.code, row.image_url, row.category, row.name]), [[EQUIPMENT_SHARD.code, EQUIPMENT_SHARD.image, 'MATERIAL', '장비 조각']]);
    assert.deepEqual(offer.groups.map(g => g.weight), [2513, 2010, 1508, 1206, 1005, 704, 502, 301, 201, 50]);
    assert.equal(offer.totalWeight, 10_000);
    const previousWeights = [25,20,15,12,10,7,5,3,2,1];
    const previousGroups = offer.groups.map((group, i) => ({...group, weight: previousWeights[i]}));
    const oldOfferId = await jointHash({cost: fusionCost, groups: previousGroups});
    assert.equal((await call(f, '/fuse', fuse({id: oldOfferId}))).status, 409);
    assert.equal((await fusionState(f)).balance, balance);
    // Cover every tier ticket and every within-tier slot, including the rarest outcomes.
    const tally = new Map();
    for (let ticket = 0; ticket < offer.totalWeight; ticket++) for (let slot = 0; slot < 5; slot++) {
      const rolls = [ticket, slot];
      const code = drawFusionEquipment(offer, max => {const n = rolls.shift(); assert.ok(n < max); return n;});
      tally.set(code, (tally.get(code) || 0) + 1);
    }
    assert.equal(tally.size, 50);
    for (const group of offer.groups) for (const code of group.codes) assert.equal(tally.get(code), group.weight);
    for (let n = 0; n < 5; n++) {
      const receipt = fuse(offer);
      const made = await call(f, '/fuse', receipt);
      assert.equal(made.status, 200, JSON.stringify(made));
      assert.equal(made.data.shardDelta, -10);
      const output = made.data.output, expected = ascendantEquipment(output.code);
      assert.deepEqual([output.tier,output.slot], [expected.tier,expected.slot]);
      const replay = (await call(f, '/fuse', receipt)).data;
      assert.ok(replay.replayed);
      assert.equal(replay.output.code, output.code);
      const stored = await f.p("SELECT i.code,x.source_id FROM user_equipment_instances x JOIN character_equipment_items i ON i.id=x.equipment_id WHERE x.user_id=7 AND x.request_id=?", 'REFUSION:' + receipt.requestId).first();
      assert.deepEqual([stored.code, stored.source_id], [output.code, EQUIPMENT_SHARD.code]);
    }
    assert.equal((await fusionState(f)).balance, 5);
    assert.equal((await call(f, '/fuse', fuse(offer))).status, 409);
    assert.equal(await copies(f), 5);
    const equipment = await mercenaryEquipmentState(f.env, f.user);
    assert.equal(equipment.items.filter(i => i.code.startsWith('MERC_ASC_')).length, 45);
    const logs = (await f.p('SELECT change_amount,balance_after FROM inventory_logs WHERE item_code=? AND user_id=7 ORDER BY id', EQUIPMENT_SHARD.code).all()).results;
    assert.deepEqual(logs.map(r => [Number(r.change_amount), Number(r.balance_after)]), [[55,55],[-10,45],[-10,35],[-10,25],[-10,15],[-10,5]]);
  });

  test(engine + ' protects owned and worn equipment, rejects client rewards, and checks forge and polish state', async t => {
    const f = await ascendantEquipmentFixture(t, {postgres});
    const [a,b,c,d,e] = (await gearPage(f, 'tier=1')).items;
    const slot = ascendantEquipment(a.code).slot;
    await f.setting(mercenaryEquipmentKey(7, 'PVP'), {schemaVersion: 1, revision: 1, slots: {...equipmentSlots(), [slot]: a.instanceId}});
    await f.p('INSERT INTO user_equipment_loadout(user_id,slot,instance_id) VALUES(7,?,?)', 'TOP', b.instanceId).run();
    for (const worn of [a,b]) assert.equal((await call(f, '/dismantle', dismantle([worn]))).status, 409);
    const free = (await gearPage(f, 'tier=1')).items;
    assert.ok(!free.some(i => [a.instanceId,b.instanceId].includes(i.instanceId)));
    await f.equip('PVE', ascendantEquipment(c.code));
    assert.equal((await call(f, '/dismantle', dismantle([c,d]))).status, 409);
    assert.equal((await call(f, '/dismantle', dismantle([{...d,code: 'MERC_ASC_10_TOP'}]))).status, 409);
    assert.equal((await call(f, '/dismantle', dismantle([d,d]))).status, 400);
    assert.equal((await call(f, '/dismantle', {...dismantle([d]), accountId: 8}, 8)).status, 409);
    assert.equal((await call(f, '/dismantle', dismantle([d]), 8)).status, 409);
    assert.equal((await call(f, '', null, 99)).status, 401);
    await f.p('UPDATE character_equipment_items SET is_public=0 WHERE code=?', e.code).run();
    assert.equal((await call(f, '/dismantle', dismantle([e]))).status, 409);
    const polish = {schemaVersion: 1, instanceId: d.instanceId, userId: 7, attempts: 1, rolls: 2, levels: [1,0,0,0,0], values: [2,0,0,0,0]};
    await f.setting(polishStateKey(d.instanceId,7), polish);
    await f.p('INSERT INTO equipment_forge_states_v1(instance_id,user_id,level,revision) VALUES(?,7,5,1)', d.instanceId).run();
    assert.equal((await call(f, '/dismantle', dismantle([d]))).status, 409);
    const grown = (await gearPage(f,'tier=1')).items.find(i => i.instanceId === d.instanceId);
    assert.deepEqual([grown.level,grown.polishRolls], [5,2]);
    assert.equal((await call(f, '/dismantle', dismantle([grown]))).status, 200);
    assert.equal(await f.p('SELECT value FROM app_meta WHERE key=?', polishStateKey(d.instanceId,7)).first(), null);
    assert.equal(await f.p('SELECT level FROM equipment_forge_states_v1 WHERE instance_id=?',d.instanceId).first(), null);
    assert.equal((await fusionState(f)).balance, 1);
    assert.equal((await call(f, '?tier=11')).status, 400);
  });

  test(engine + ' holds the draw through a failed payout and serializes concurrent trades', async t => {
    const f = await ascendantEquipmentFixture(t,{postgres});
    const [a,b] = (await gearPage(f,'tier=10')).items, input = dismantle([a]);
    f.fail('INSERT INTO inventory_logs');
    assert.equal((await call(f,'/dismantle',input)).status, 503);
    f.fail('');
    assert.equal((await gearPage(f,'tier=10')).items.length, 5);
    assert.equal((await fusionState(f)).balance, 0);
    const first = await Promise.all([call(f,'/dismantle',input),call(f,'/dismantle',dismantle([a]))]);
    assert.deepEqual(first.map(r => r.status).sort(),[200,409]);
    const {offer} = await fusionState(f), make = fuse(offer);
    f.fail('INSERT INTO user_equipment_instances');
    assert.equal((await call(f,'/fuse',make)).status, 503);
    f.fail('');
    const plan = JSON.parse((await f.p('SELECT plan_json FROM joint_operations_v1 WHERE request_id=?',make.requestId).first()).plan_json);
    assert.ok(ascendantEquipment(plan.outputCode));
    assert.equal((await fusionState(f)).balance, 10);
    assert.equal(await copies(f),0);
    const retry = await call(f,'/fuse',make);
    assert.equal(retry.data.output.code, plan.outputCode);
    assert.equal((await call(f,'/fuse',make)).data.replayed,true);
    assert.equal(await copies(f),1);
    assert.equal((await call(f,'/dismantle',dismantle([b]))).data.shardDelta,10);
    const second = await Promise.all([call(f,'/fuse',fuse(offer)),call(f,'/fuse',fuse(offer))]);
    assert.deepEqual(second.map(r => r.status).sort(),[200,409]);
    assert.equal((await fusionState(f)).balance,0);
    assert.equal(await copies(f),2);
  });

  test(engine + ' pages all stages, refreshes changed odds, and awards only active gear without user targeting', async t => {
    const f = await ascendantEquipmentFixture(t,{postgres}), code = 'MERC_ASC_05_TOP';
    const gear = await f.p('SELECT id FROM character_equipment_items WHERE code=?',code).first();
    for (let n=0; n<26; n++) await f.p("INSERT INTO user_equipment_instances(user_id,equipment_id,source_type,request_id) VALUES(7,?,'QA',?)",gear.id,crypto.randomUUID()).run();
    const seen = [];
    let cursor = '';
    do {
      const page = await gearPage(f, 'cursor='+cursor);
      seen.push(...page.items.map(i=>i.instanceId));
      cursor = page.nextCursor;
    } while (cursor);
    assert.equal(seen.length,76);
    assert.equal(new Set(seen).size,76);
    const first = await gearPage(f,'tier=5&slot=TOP'), rest = await gearPage(f,'tier=5&slot=TOP&cursor='+first.nextCursor);
    assert.deepEqual([first.items.length,rest.items.length],[24,3]);
    assert.equal((await call(f,'/dismantle',dismantle(first.items.slice(0,21)))).status,400);
    assert.equal((await call(f,'/dismantle',dismantle(first.items.slice(0,20)))).data.shardDelta,100);
    const old = (await fusionState(f)).offer;
    for (const key of ['tier','slot','outputCode']) assert.equal((await call(f,'/fuse',{...fuse(old),[key]:code})).status,400);
    await f.p("UPDATE character_equipment_items SET is_public=0 WHERE code LIKE 'MERC_ASC_%' AND code<>?",code).run();
    assert.equal((await call(f,'/fuse',fuse(old))).status,409);
    const {offer,balance} = await fusionState(f);
    assert.deepEqual(offer.groups,[{tier:5,weight:1005,codes:[code]}]);
    assert.equal(balance,100);
    const request = fuse(offer);
    assert.equal((await call(f,'/fuse',request)).data.output.code,code);
    const instance = await f.p('SELECT CAST(id AS TEXT) id FROM user_equipment_instances WHERE request_id=?','REFUSION:'+request.requestId).first();
    const created = (await gearPage(f,'tier=5&slot=TOP')).items.find(i=>i.instanceId===instance.id);
    assert.deepEqual([created.level,created.polishAttempts],[0,0]);
    assert.equal((await call(f,'/dismantle',dismantle([created]))).data.shardDelta,5);
    await f.p('UPDATE character_equipment_items SET is_active=0 WHERE id=?',gear.id).run();
    const empty = (await fusionState(f)).offer;
    assert.equal(empty.groups.length,0);
    assert.equal((await call(f,'/fuse',fuse(empty))).status,409);
    assert.equal((await fusionState(f)).balance,95);
  });

  test(engine + ' converts legacy tier holdings once at their dismantling value and rolls back the entire conversion on failure', async t => {
    const f = await ascendantEquipmentFixture(t,{postgres});
    for (const [code,qty] of [['MERC_ASC_02_SHARD',3],['MERC_ASC_08_SHARD',1]]) {
      await f.p("INSERT INTO inventory_items(code,name,rarity,image_url) VALUES(?,?,'MYTHIC','/old.webp')",code,code).run();
      await f.p('INSERT INTO cnine_user_inventory(user_id,item_code,quantity,unseen_quantity) VALUES(7,?,?,?)',code,qty,qty).run();
    }
    await f.p("UPDATE inventory_items SET is_active=0 WHERE code='MERC_ASC_08_SHARD'").run();
    const start = await fusionState(f), receipt = fuse(start.offer);
    assert.equal(start.balance,14);
    f.fail('INSERT INTO user_equipment_instances');
    assert.equal((await call(f,'/fuse',receipt)).status,503);
    f.fail('');
    assert.equal((await fusionState(f)).balance,14);
    assert.equal((await call(f,'/fuse',receipt)).status,200);
    assert.equal((await call(f,'/fuse',receipt)).data.replayed,true);
    const holdings = (await f.p("SELECT item_code,quantity FROM cnine_user_inventory WHERE user_id=7 AND quantity>0 AND item_code LIKE 'MERC%SHARD'").all()).results;
    assert.deepEqual(holdings.map(r=>[r.item_code, Number(r.quantity)]),[[EQUIPMENT_SHARD.code,4]]);
    assert.equal((await fusionState(f)).balance,4);
  });
}
