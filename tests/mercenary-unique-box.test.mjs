import test from 'node:test';
import assert from 'node:assert/strict';
import {MERCENARY_UNIQUE_TIER1_BOX as box, MERCENARY_GENESIS_TIER10_BOX as genesis} from '../shared/mercenary-unique-box-v1.mjs';
import {UNIQUE_MERCENARY_EQUIPMENT} from '../shared/mercenary-unique-equipment-v1.mjs';
import {ASCENDANT_EQUIPMENT} from '../shared/mercenary-ascendant-equipment-v1.mjs';
import {ensureMercenaryUniqueBoxCatalog, grantMercenaryUniqueBox, openMercenaryUniqueBox, grantMercenaryEquipmentBox, openMercenaryEquipmentBox} from '../functions/_mercenary_unique_box.js';
import {cnineStreamerBoxFixture} from './helpers/cnine-streamer-box-fixture.mjs';
import {auctionLiveFixture} from './helpers/auction-live-fixture-20261103.mjs';
import {auctionAssetDebit} from '../functions/_auction_user_assets.js';
import {cacheRuntimeData} from '../functions/_runtime_data_cache.js';

async function fixture(t) {
  const f = await cnineStreamerBoxFixture(t);
  await f.pg.exec(`CREATE TABLE character_equipment_items(id SERIAL PRIMARY KEY,code TEXT UNIQUE,slot TEXT,is_active INTEGER DEFAULT 1,is_public INTEGER DEFAULT 1);
    CREATE TABLE user_equipment_instances(id SERIAL PRIMARY KEY,user_id BIGINT NOT NULL,equipment_id INTEGER NOT NULL,source_type TEXT,source_id TEXT,request_id TEXT);`);
  for (const {code, slot} of [...UNIQUE_MERCENARY_EQUIPMENT, ...ASCENDANT_EQUIPMENT]) {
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

test('Genesis has a separate inventory balance and receipt, and awards only one of the five tier-ten set pieces', async t => {
  const f = await fixture(t), user = {id:1}, admin = {id:9};
  const grant = (amount, requestId) => grantMercenaryEquipmentBox(f.env, admin, {userId:1, amount, requestId}, genesis);
  const open = (requestId, randomInt) => openMercenaryEquipmentBox(f.env, user, {requestId}, {box:genesis, randomInt});
  await f.grant(1);
  const grantId = crypto.randomUUID();
  await grant(5, grantId);
  assert.equal((await grant(5, grantId)).replayed, true);
  const catalog = await f.one('SELECT name,subtitle,rarity,image_url FROM inventory_items WHERE code=$1', [genesis.code]);
  assert.deepEqual(catalog, {name:genesis.name, subtitle:'창세의 왕관', rarity:'MYTHIC', image_url:genesis.image});
  assert.deepEqual(genesis.equipment.map(g => g.slot), ['WEAPON','TOP','BOTTOM','SHOES','ACCESSORY']);
  assert.ok(genesis.equipment.every(g => g.kind === 'SET' && g.tier === 10 && g.setId === 'MERC_ASC_10'));

  const [weapon] = genesis.equipment, firstId = crypto.randomUUID();
  await f.pg.query('UPDATE character_equipment_items SET is_public=0 WHERE code=$1', [weapon.code]);
  await assert.rejects(open(firstId, () => assert.fail('incomplete pool')), {code:'MERCENARY_BOX_CATALOG'});
  assert.equal(await f.quantity(genesis.code), 5);
  await f.pg.query('UPDATE character_equipment_items SET is_public=1 WHERE code=$1', [weapon.code]);
  for (const [index,piece] of genesis.equipment.entries()) {
    const id = index === 0 ? firstId : crypto.randomUUID();
    const result = await open(id, n => { assert.equal(n,5); return index; });
    assert.deepEqual(result.reward,{code:piece.code,name:piece.name,slot:piece.slot,tier:10,image:piece.image,quantity:1,level:0});
    const replay = await open(id, () => assert.fail('replayed draw'));
    assert.equal(replay.replayed, true);
    assert.deepEqual(replay.reward, result.reward);
    const instance = await f.one('SELECT id,source_type,source_id FROM user_equipment_instances WHERE request_id=$1', [id]);
    assert.equal(instance.source_type,'SUPPLY_BOX');
    assert.equal(instance.source_id,genesis.code);
    await assert.rejects(auctionAssetDebit(f.env,1,{kind:'EQUIPMENT',ref:String(instance.id),tradeable:true},1,id),{status:409});
  }
  await assert.rejects(open(crypto.randomUUID()), {code:'MERCENARY_BOX_EMPTY'});
  await assert.rejects(f.open(firstId), {code:'JOINT_REQUEST_CONFLICT'});
  assert.equal(await f.quantity(box.code), 1);
  assert.equal(await f.quantity(genesis.code), 0);
  assert.deepEqual(await f.awarded(), genesis.equipment.map(g => g.code));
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

test('PostgreSQL rejects auction escrow for an actual box reward regardless of the submitted provenance', async t => {
  const f = await fixture(t);
  await f.grant(1);
  const {requestId} = await f.open(crypto.randomUUID(), () => 0);
  const instance = await f.one('SELECT id,source_type,source_id FROM user_equipment_instances WHERE user_id=1');
  assert.equal(instance.source_id, box.code);
  const listing = {kind:'EQUIPMENT', ref:String(instance.id), tradeable:true, provenance:{source_type:'ADMIN'}};
  await assert.rejects(auctionAssetDebit(f.env, 1, listing, 1, requestId), {status:409});
  assert.equal((await f.one('SELECT COUNT(*) n FROM user_equipment_instances WHERE user_id=1')).n, 1);
});

test('auction catalog and registration use the origin of each copy, including older eligible duplicates', async t => {
  const f = await auctionLiveFixture(t), seller = 2, piece = box.equipment[0];
  delete f.deps.catalog;
  delete f.deps.hostGuards;
  cacheRuntimeData(f.env, 'auction-companion-catalog-v1', {mercenaries:[], pets:[]});
  f.sql.exec(`CREATE TABLE character_equipment_items(id INTEGER PRIMARY KEY,code TEXT,name TEXT,rarity TEXT,image_url TEXT,is_active INTEGER,is_public INTEGER);
    CREATE TABLE cards_effective_v1210(id TEXT,title TEXT,rarity TEXT,image_url TEXT,is_active INTEGER,card_status TEXT);
    CREATE TABLE character_garage_items(id INTEGER,code TEXT,name TEXT,rarity TEXT,image_url TEXT,is_active INTEGER,is_public INTEGER);
    ALTER TABLE inventory_items ADD COLUMN image_url TEXT;
    ALTER TABLE inventory_items ADD COLUMN sort_order INTEGER;`);
  f.sql.prepare('INSERT INTO character_equipment_items VALUES(40,?,?,?,?,1,1)').run(piece.code,piece.name,'UNIQUE',piece.image);
  const insert = f.sql.prepare('INSERT INTO user_equipment_instances(id,user_id,equipment_id,source_type,source_id) VALUES(?,2,40,?,?)');
  insert.run(2001, 'ADMIN', null);
  insert.run(2002, 'SUPPLY_BOX', box.code);
  const visible = async () => {
    const result = await f.route(seller,'catalog');
    assert.equal(result.status,200);
    return result.body.assets.filter(a => a.kind === 'EQUIPMENT').map(a => a.ref);
  };
  const host = id => f.route(seller,'host',{kind:'EQUIPMENT',ref:String(id),quantity:1,startPrice:1,requestId:f.requestId()});
  const tickets = () => f.row("SELECT quantity FROM cnine_user_inventory WHERE user_id=2 AND item_code='AUCTION_HOST_TICKET'").quantity;
  assert.deepEqual(await visible(), ['2001']);
  assert.equal((await host(2002)).status, 409);
  assert.equal(tickets(),10);
  assert.equal((await host(2001)).status, 200);
  assert.equal(tickets(),9);
  assert.deepEqual(await visible(), []);
  assert.equal(f.row('SELECT COUNT(*) n FROM user_equipment_instances WHERE id=2002').n,1);
  insert.run(2003,'SUPPLY_BOX','OTHER_BOX');
  assert.deepEqual(await visible(), ['2003']);
  const debit=await auctionAssetDebit(f.env,seller,{kind:'EQUIPMENT',ref:'2003',tradeable:true},1,f.requestId());
  f.sql.prepare('UPDATE user_equipment_instances SET source_id=? WHERE id=2003').run(box.code);
  await assert.rejects(f.env.DB.batch(debit.statements));
  assert.equal(f.row('SELECT COUNT(*) n FROM user_equipment_instances WHERE id=2003').n,1);
  assert.deepEqual(await visible(), []);
});

for (const equipmentBox of [box,genesis]) test(`the mercenary equipment room can equip +0 rewards from ${equipmentBox.code}`, async t => {
  const {ascendantEquipmentFixture} = await import('./helpers/ascendant-equipment-db.mjs');
  const {mercenaryEquipmentState, saveMercenaryEquipment} = await import('../functions/_mercenary_equipment.js');
  const f = await ascendantEquipmentFixture(t);
  await grantMercenaryEquipmentBox(f.env, f.user, {userId:f.user.id, amount:1, requestId:crypto.randomUUID()}, equipmentBox);
  const {reward, requestId} = await openMercenaryEquipmentBox(f.env, f.user, {requestId:crypto.randomUUID()}, {box:equipmentBox, randomInt:() => 1});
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
