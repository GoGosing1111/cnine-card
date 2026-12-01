import test from 'node:test';
import assert from 'node:assert/strict';
import {MERCENARY_UNIQUE_TIER1_BOX as box} from '../shared/mercenary-unique-box-v1.mjs';
import {UNIQUE_MERCENARY_EQUIPMENT} from '../shared/mercenary-unique-equipment-v1.mjs';
import {ensureMercenaryUniqueBoxCatalog, grantMercenaryUniqueBox, openMercenaryUniqueBox} from '../functions/_mercenary_unique_box.js';
import {cnineStreamerBoxFixture} from './helpers/cnine-streamer-box-fixture.mjs';

async function fixture(t) {
  const f = await cnineStreamerBoxFixture(t);
  await f.pg.exec(`CREATE TABLE character_equipment_items(id SERIAL PRIMARY KEY,code TEXT UNIQUE,slot TEXT,is_active INTEGER DEFAULT 1,is_public INTEGER DEFAULT 1);
    CREATE TABLE user_equipment_instances(id SERIAL PRIMARY KEY,user_id BIGINT NOT NULL,equipment_id INTEGER NOT NULL,source_type TEXT,source_id TEXT,request_id TEXT);`);
  for (const {code, slot} of UNIQUE_MERCENARY_EQUIPMENT) {
    await f.pg.query('INSERT INTO character_equipment_items(code,slot) VALUES($1,$2)', [code, slot]);
  }
  const grant = (amount, requestId = crypto.randomUUID()) => grantMercenaryUniqueBox(f.env, {id:9}, {userId:1, amount, requestId});
  const open = (requestId, randomInt, count = 1) => openMercenaryUniqueBox(f.env, {id:1}, {requestId, count}, {randomInt});
  const awarded = async () => (await f.pg.query(`SELECT i.code FROM user_equipment_instances x
    JOIN character_equipment_items i ON i.id=x.equipment_id WHERE x.user_id=1 ORDER BY x.id`)).rows.map(row => row.code);
  return {...f, grant, open, awarded};
}

test('all five equally likely positions award exactly one real tier-one piece per box, including repeat pieces', async t => {
  const f = await fixture(t);
  await ensureMercenaryUniqueBoxCatalog(f.env);
  const row = await f.one('SELECT name,image_url,category FROM inventory_items WHERE code=$1', [box.code]);
  assert.deepEqual(row, {name:box.name, image_url:box.image, category:'SUPPLY_BOX'});
  assert.deepEqual(box.equipment.map(item => item.name), ['별가름','오팔갑주','성운각반','혜성부츠','성좌반지']);
  assert.ok(box.equipment.every(item => item.kind === 'UNIQUE' && item.tier === 1));
  await assert.rejects(f.open(crypto.randomUUID()), {code:'MERCENARY_BOX_EMPTY'});
  const rolls = [4, 0, 3, 1, 2, 4], grantId = crypto.randomUUID();
  await f.grant(rolls.length, grantId);
  assert.equal((await f.grant(rolls.length, grantId)).replayed, true);
  await assert.rejects(f.open(crypto.randomUUID(), undefined, 2), {code:'MERCENARY_BOX_COUNT'});
  for (const index of rolls) {
    const id = crypto.randomUUID();
    const result = await f.open(id, max => { assert.equal(max, 5); return index; });
    assert.equal(result.reward.code, box.equipment[index].code);
    assert.equal(result.reward.quantity, 1);
    assert.equal(result.reward.level, 0);
    const replay = await f.open(id, () => assert.fail('second roll'));
    assert.equal(replay.replayed, true);
    assert.deepEqual(replay.reward, result.reward);
  }
  assert.equal(await f.quantity(box.code), 0);
  assert.deepEqual(await f.awarded(), rolls.map(i => box.equipment[i].code));
  assert.equal((await f.one('SELECT COUNT(*) n FROM inventory_logs WHERE change_amount=-1')).n, rolls.length);
});

test('unavailable gear never changes the odds and an interrupted grant resumes the original draw', async t => {
  const f = await fixture(t), id = crypto.randomUUID(), piece = box.equipment[2];
  await f.grant(1);
  const visible = value => f.pg.query('UPDATE character_equipment_items SET is_public=$1 WHERE code=$2', [value, piece.code]);
  await visible(0);
  await assert.rejects(f.open(id, () => assert.fail('incomplete pool')), {code:'MERCENARY_BOX_CATALOG'});
  await visible(1);
  f.fault({pattern:'INSERT INTO user_equipment_instances'});
  await assert.rejects(f.open(id, () => 2));
  await visible(0);
  await assert.rejects(f.open(id, () => assert.fail('changed draw')));
  assert.equal(await f.quantity(box.code), 1);
  assert.deepEqual(await f.awarded(), []);
  await visible(1);
  f.fault({ack:true});
  assert.equal((await f.open(id, () => assert.fail('changed draw'))).reward.code, piece.code);
  assert.equal((await f.open(id)).replayed, true);
  assert.deepEqual(await f.awarded(), [piece.code]);
  assert.equal(await f.quantity(box.code), 0);
});

test('two requests for the final box create one instance, and another account cannot replay its receipt', async t => {
  const f = await fixture(t);
  await f.grant(1);
  const attempts = await Promise.allSettled([f.open(crypto.randomUUID()), f.open(crypto.randomUUID())]);
  const successes = attempts.filter(result => result.status === 'fulfilled');
  assert.equal(successes.length, 1);
  const receipt = successes[0].value;
  await assert.rejects(openMercenaryUniqueBox(f.env, {id:2}, {requestId:receipt.requestId}), {code:'JOINT_REQUEST_CONFLICT'});
  assert.deepEqual(await f.awarded(), [receipt.reward.code]);
  assert.equal(await f.quantity(box.code), 0);
});

test('the mercenary equipment room lists the new +0 item and can equip it', async t => {
  const {ascendantEquipmentFixture} = await import('./helpers/ascendant-equipment-db.mjs');
  const {mercenaryEquipmentState, saveMercenaryEquipment} = await import('../functions/_mercenary_equipment.js');
  const f = await ascendantEquipmentFixture(t);
  await grantMercenaryUniqueBox(f.env, f.user, {userId:f.user.id, amount:1, requestId:crypto.randomUUID()});
  const {reward, requestId} = await openMercenaryUniqueBox(f.env, f.user, {requestId:crypto.randomUUID()}, {randomInt:() => 1});
  const instance = await f.p('SELECT id FROM user_equipment_instances WHERE user_id=? AND request_id=?', f.user.id, requestId).first();
  const state = await mercenaryEquipmentState(f.env, f.user, {query:reward.name});
  const piece = state.items.find(item => item.instanceId === String(instance.id));
  assert.equal(piece.code, reward.code);
  assert.equal(piece.level, 0);
  await saveMercenaryEquipment(f.env, f.user, {requestId:crypto.randomUUID(), revision:state.revision,
    mercenaryCode:'V-001', mode:'PVE', slot:piece.slot, instanceId:piece.instanceId});
  const equipped = await mercenaryEquipmentState(f.env, f.user);
  assert.ok(equipped.equippedItems.some(item => item.instanceId === piece.instanceId));
});
