import {ASCENDANT_EQUIPMENT, ASCENDANT_EQUIPMENT_SLOTS, ascendantEquipment} from '../shared/mercenary-ascendant-equipment-v1.mjs';
import {EQUIPMENT_SHARD, MAX_DISMANTLE_ITEMS, RECYCLING_TIERS, SHARDS_PER_FUSION} from '../shared/mercenary-equipment-recycling-v1.mjs';
import {MERCENARY_DEPLOYMENT_RELEASE_ENABLED} from '../shared/mercenary-public-release-v2097.mjs';
import {decodePolishState, polishStateKey} from './_equipment_growth.js';
import {jointGuard, jointGuardEnd} from './_joint_atomic.js';
import {jointError, jointResponseError, readJointBody} from './_joint_request.js';
import {jointHash, jointInventoryChange, runJointOperation} from './_joint_transactions.js';
import {mercenaryRandomInt} from './_mercenary_draw_accounting.js';
import {equipmentInstanceId, equipmentWearer} from './_mercenary_equipment_model.js';
import {mercenaryEquipmentInventoryPage, mercenaryEquipmentRecordGuards, readMercenaryEquipmentRecords} from './_mercenary_equipment.js';

export const RECYCLING_PATH = 'mercenaries/v3/equipment/recycling';
const marks = values => values.map(() => '?').join(',');
const legacyYields = new Map(RECYCLING_TIERS.map(tier => [tier.setId + '_SHARD', tier.shardYield]));
const shardCodes = [EQUIPMENT_SHARD.code, ...legacyYields.keys()];

function tierFor(value) {
  const tier = RECYCLING_TIERS.find(entry => entry.tier === value);
  if (!tier) throw jointError('MERCENARY_RECYCLE_TIER', '1~10단계 중 하나를 선택하세요.');
  return tier;
}

function changed(message) {
  return Object.assign(jointError('MERCENARY_RECYCLE_CHANGED', message, 409), {terminal: true});
}

function requireShards(balance, cost) {
  if (balance < cost) throw changed(`장비 조각이 ${cost - balance}개 더 필요합니다.`);
}

async function shardWallet(db, userId) {
  const {results} = await db.prepare('SELECT item_code,quantity FROM cnine_user_inventory WHERE user_id=? AND quantity>0 AND item_code IN (' + marks(shardCodes) + ')')
    .bind(userId, ...shardCodes).all();
  const legacy = results.filter(row => legacyYields.has(row.item_code));
  const converted = legacy.reduce((sum, row) => sum + Number(row.quantity) * legacyYields.get(row.item_code), 0);
  const common = results.find(row => row.item_code === EQUIPMENT_SHARD.code);
  return {balance: Number(common?.quantity ?? 0) + converted, legacy, converted};
}

// A previous workshop stored one piece per dismantled item under its set code.
// Move any such holdings to the common material inside the player's next trade.
function commonShardStatements(db, userId, wallet, requestId) {
  const register = db.prepare("INSERT INTO inventory_items(code,name,subtitle,description,category,rarity,image_url,sort_order,is_active) VALUES(?,?,?,?,'MATERIAL','MYTHIC',?,?,1) ON CONFLICT(code) DO NOTHING")
    .bind(EQUIPMENT_SHARD.code, EQUIPMENT_SHARD.name, '용병 장비 공방',
      '1~10단계 장비를 분해하면 얻는 공용 재료입니다. ' + SHARDS_PER_FUSION + '개를 모아 무작위 장비 1개로 재융합할 수 있습니다.', EQUIPMENT_SHARD.image, 611290);
  const statements = [register];
  for (const row of wallet.legacy) {
    statements.push(...jointInventoryChange(db, userId, row.item_code, -Number(row.quantity), 'EQUIPMENT_SHARD_CONVERSION', requestId, {allowRetiredDebit: true}));
  }
  if (wallet.converted) statements.push(...jointInventoryChange(db, userId, EQUIPMENT_SHARD.code, wallet.converted, 'EQUIPMENT_SHARD_CONVERSION', requestId));
  return statements;
}

async function activeEquipment(db, definitions) {
  const {results} = await db.prepare('SELECT id,code,name,slot,is_active,is_public FROM character_equipment_items WHERE is_active=1 AND is_public=1 AND code IN (' + marks(definitions) + ')')
    .bind(...definitions.map(item => item.code)).all();
  return results.filter(row => ascendantEquipment(row.code)?.slot === row.slot);
}

async function fusionOffer(db) {
  const active = new Set((await activeEquipment(db, ASCENDANT_EQUIPMENT)).map(row => row.code));
  const groups = RECYCLING_TIERS.map(({tier, fusionWeight: weight}) => ({
    tier, weight, codes: ASCENDANT_EQUIPMENT.filter(item => item.tier === tier && active.has(item.code)).map(item => item.code),
  })).filter(group => group.codes.length);
  const totalWeight = groups.reduce((sum, group) => sum + group.weight, 0);
  return {groups, totalWeight, id: await jointHash({cost: SHARDS_PER_FUSION, groups})};
}

export function drawFusionEquipment(offer, randomInt = mercenaryRandomInt) {
  let ticket = randomInt(offer.totalWeight);
  for (const group of offer.groups) {
    if (ticket < group.weight) return group.codes[randomInt(group.codes.length)];
    ticket -= group.weight;
  }
  throw Error('Invalid equipment fusion draw');
}

async function recyclingState(env, user, params) {
  const mode = params.get('mode') || 'dismantle';
  const slot = params.get('slot') || '';
  if (!['dismantle', 'fuse'].includes(mode) || (slot && !ASCENDANT_EQUIPMENT_SLOTS.includes(slot))) {
    throw jointError('MERCENARY_RECYCLE_FILTER', '공방의 작업과 장비 부위를 확인하세요.');
  }
  const common = {accountId: Number(user.id), fusionCost: SHARDS_PER_FUSION, selectionLimit: MAX_DISMANTLE_ITEMS};
  if (mode === 'fuse') {
    const [wallet, offer] = await Promise.all([shardWallet(env.DB, user.id), fusionOffer(env.DB)]);
    return {...common, balance: wallet.balance, offer};
  }
  const filter = params.get('tier');
  const tier = filter ? tierFor(Number(filter)).tier : null;
  const definitions = tier ? ASCENDANT_EQUIPMENT.filter(item => item.tier === tier) : ASCENDANT_EQUIPMENT;
  const [active, wallet, records] = await Promise.all([
    activeEquipment(env.DB, definitions), shardWallet(env.DB, user.id), readMercenaryEquipmentRecords(env, [user.id]),
  ]);
  const page = await mercenaryEquipmentInventoryPage(env, user.id, active, records.get(Number(user.id)),
    {slot, owner: 'free', cursor: params.get('cursor') || ''}, {limit: 24, recycling: true});
  const items = page.rows.map(row => {
    const polish = decodePolishState(row.value, row.instance_id, user.id);
    return {instanceId: String(row.instance_id), code: row.code, level: Number(row.level),
      shardYield: tierFor(ascendantEquipment(row.code).tier).shardYield,
      polishAttempts: polish.attempts, polishRolls: polish.rolls ?? polish.attempts};
  });
  return {...common, balance: wallet.balance, items, nextCursor: page.nextCursor};
}

function dismantleSelection(items) {
  if (!Array.isArray(items) || !items.length || items.length > MAX_DISMANTLE_ITEMS ||
      items.some(item => !item || !equipmentInstanceId(item.instanceId) || !ascendantEquipment(item.code) || !Number.isSafeInteger(item.level) ||
        item.level < 0 || !Number.isSafeInteger(item.polishRolls) || item.polishRolls < 0) ||
      new Set(items.map(item => item.instanceId)).size !== items.length) {
    throw jointError('MERCENARY_RECYCLE_SELECTION', `분해할 장비를 1~${MAX_DISMANTLE_ITEMS}개 선택하세요.`);
  }
  return items.map(({instanceId, code, level, polishRolls}) => ({instanceId, code, level, polishRolls}))
    .sort((left, right) => left.instanceId.localeCompare(right.instanceId));
}

async function dismantleStatements(env, userId, plan, requestId) {
  const db = env.DB;
  const ids = plan.items.map(item => item.instanceId);
  const [records, wallet, owned] = await Promise.all([
    readMercenaryEquipmentRecords(env, [userId]),
    shardWallet(db, userId),
    db.prepare(`SELECT CAST(x.id AS TEXT) instance_id,i.code,i.slot,COALESCE(f.level,0) level,p.value
      FROM user_equipment_instances x JOIN character_equipment_items i ON i.id=x.equipment_id
      LEFT JOIN equipment_forge_states_v1 f ON f.instance_id=x.id AND f.user_id=x.user_id
      LEFT JOIN app_meta p ON p.key=('equipment_polish_instance_v1:' || CAST(x.user_id AS TEXT) || ':' || CAST(x.id AS TEXT))
      WHERE x.user_id=? AND x.id IN (${marks(ids)}) AND i.is_active=1 AND i.is_public=1
        AND NOT EXISTS(SELECT 1 FROM user_equipment_loadout l WHERE l.user_id=x.user_id AND l.instance_id=x.id)`)
      .bind(userId, ...ids).all(),
  ]);
  const record = records.get(Number(userId));
  const oldSlots = record.raw === null ? Object.values(record.legacy).flatMap(mode => Object.values(mode.slots)) : [];
  const expected = new Map(plan.items.map(item => [item.instanceId, item]));
  if (owned.results.length !== ids.length) throw changed('장비의 보유 또는 착용 상태가 바뀌었습니다. 다시 선택하세요.');
  for (const row of owned.results) {
    const id = row.instance_id, item = ascendantEquipment(row.code), selection = expected.get(id);
    if (!item || row.code !== selection?.code || item.slot !== row.slot || equipmentWearer(record.state, id) || oldSlots.includes(id)) {
      throw changed('미착용 상태인 1~10단계 장비만 분해할 수 있습니다. 장비를 다시 확인하세요.');
    }
    const polish = decodePolishState(row.value, id, userId);
    if (Number(row.level) !== selection.level || (polish.rolls ?? polish.attempts) !== selection.polishRolls) {
      throw changed('선택한 장비의 강화·연마 상태가 바뀌었습니다. 다시 확인하세요.');
    }
  }
  const token = crypto.randomUUID();
  const rows = owned.results;
  // Pin exactly the copies and growth the player saw, including across a retry.
  const tuples = rows.map(() => '(CAST(? AS BIGINT),CAST(? AS TEXT),CAST(? AS INTEGER),CAST(? AS TEXT))').join(',');
  const unchanged = `(WITH wanted(id,code,level,polish) AS (VALUES ${tuples})
    SELECT COUNT(*) FROM wanted w JOIN user_equipment_instances x ON x.id=w.id AND x.user_id=?
    JOIN character_equipment_items i ON i.id=x.equipment_id AND i.code=w.code AND substr(w.code,length(w.code)-length(i.slot))=('_' || i.slot) AND i.is_active=1 AND i.is_public=1
    LEFT JOIN equipment_forge_states_v1 f ON f.instance_id=x.id AND f.user_id=x.user_id
    LEFT JOIN app_meta p ON p.key=('equipment_polish_instance_v1:' || CAST(x.user_id AS TEXT) || ':' || CAST(x.id AS TEXT))
    WHERE COALESCE(f.level,0)=w.level AND COALESCE(p.value,'')=w.polish
      AND NOT EXISTS(SELECT 1 FROM user_equipment_loadout l WHERE l.user_id=x.user_id AND l.instance_id=x.id))=?`;
  return [
    ...(db.dialect === 'postgres' ? [db.prepare(`SELECT id FROM user_equipment_instances WHERE user_id=? AND id IN (${marks(ids)}) ORDER BY id FOR UPDATE`).bind(userId, ...ids)] : []),
    ...mercenaryEquipmentRecordGuards(db, userId, record),
    jointGuard(db, token, unchanged, [...rows.flatMap(r => [r.instance_id, r.code, Number(r.level), r.value ?? '']), userId, ids.length]),
    ...commonShardStatements(db, userId, wallet, requestId),
    db.prepare(`DELETE FROM equipment_forge_states_v1 WHERE user_id=? AND instance_id IN (${marks(ids)})`).bind(userId, ...ids),
    db.prepare(`DELETE FROM app_meta WHERE key IN (${marks(ids)})`).bind(...ids.map(id => polishStateKey(id, userId))),
    db.prepare(`DELETE FROM user_equipment_instances WHERE user_id=? AND id IN (${marks(ids)})`).bind(userId, ...ids),
    ...jointInventoryChange(db, userId, EQUIPMENT_SHARD.code, plan.shardDelta, 'EQUIPMENT_DISMANTLE', requestId),
    jointGuardEnd(db, token),
  ];
}

async function fusionStatements(env, userId, plan, requestId) {
  const db = env.DB, token = crypto.randomUUID();
  const output = ascendantEquipment(plan.outputCode);
  const [row, wallet] = await Promise.all([
    db.prepare('SELECT id FROM character_equipment_items WHERE code=? AND slot=? AND is_active=1 AND is_public=1')
      .bind(output.code, output.slot).first(),
    shardWallet(db, userId),
  ]);
  if (!row) throw changed('획득 가능한 장비가 바뀌었습니다. 최신 확률을 확인하세요.');
  requireShards(wallet.balance, -plan.shardDelta);
  return [
    ...(db.dialect === 'postgres' ? [db.prepare('SELECT quantity FROM cnine_user_inventory WHERE user_id=? AND item_code IN (' + marks(shardCodes) + ') ORDER BY item_code FOR UPDATE').bind(userId, ...shardCodes)] : []),
    jointGuard(db, token, 'EXISTS(SELECT 1 FROM character_equipment_items WHERE id=? AND code=? AND slot=? AND is_active=1 AND is_public=1)',
      [row.id, output.code, output.slot]),
    ...commonShardStatements(db, userId, wallet, requestId),
    ...jointInventoryChange(db, userId, EQUIPMENT_SHARD.code, plan.shardDelta, 'EQUIPMENT_REFUSION', requestId),
    db.prepare(`INSERT INTO user_equipment_instances(user_id,equipment_id,source_type,source_id,request_id)
      VALUES(?,?,'EQUIPMENT_REFUSION',?,?)`).bind(userId, row.id, EQUIPMENT_SHARD.code, 'REFUSION:' + requestId),
    jointGuardEnd(db, token),
  ];
}

async function recycle(env, user, action, body) {
  const dismantling = action === 'dismantle';
  if (!dismantling && (typeof body.offerId !== 'string' || !/^[0-9a-f]{64}$/.test(body.offerId))) {
    throw jointError('MERCENARY_RECYCLE_OFFER', '재융합 확률을 다시 불러오세요.');
  }
  const input = dismantling ? {items: dismantleSelection(body.items)} : {offerId: body.offerId};
  const {requestId, plan, replayed} = await runJointOperation(env, user, {
    requestId: body.requestId, kind: dismantling ? 'MERCENARY_GEAR_DISMANTLE_V2' : 'MERCENARY_GEAR_REFUSION_V2', input,
    prepare: async () => {
      if (dismantling) return {...input, shardDelta: input.items.reduce((sum, item) => sum + tierFor(ascendantEquipment(item.code).tier).shardYield, 0)};
      const [wallet, offer] = await Promise.all([shardWallet(env.DB, user.id), fusionOffer(env.DB)]);
      if (!offer.groups.length || offer.id !== input.offerId) throw changed('획득 가능한 장비가 바뀌었습니다. 최신 확률을 확인하세요.');
      requireShards(wallet.balance, SHARDS_PER_FUSION);
      return {outputCode: drawFusionEquipment(offer), shardDelta: -SHARDS_PER_FUSION};
    },
    statements: plan => dismantling ? dismantleStatements(env, user.id, plan, body.requestId) : fusionStatements(env, user.id, plan, body.requestId),
  });
  return {requestId, replayed, shardDelta: plan.shardDelta, count: plan.items?.length ?? 1,
    output: plan.outputCode ? ascendantEquipment(plan.outputCode) : null};
}

export async function handleEquipmentRecycling({path, request, env, deps}) {
  try {
    const user = await deps.authenticate(request, env);
    if (!user) throw jointError('MERCENARY_AUTH', '로그인이 필요합니다.', 401);
    if (!MERCENARY_DEPLOYMENT_RELEASE_ENABLED) throw jointError('MERCENARY_EQUIPMENT_DISABLED', '용병 장비를 준비 중입니다.', 423);
    if (path === RECYCLING_PATH && request.method === 'GET') return deps.json(await recyclingState(env, user, new URL(request.url).searchParams));
    const action = path.slice(RECYCLING_PATH.length + 1);
    if (!['dismantle', 'fuse'].includes(action) || request.method !== 'POST') throw jointError('MERCENARY_METHOD', '지원하지 않는 공방 요청입니다.', 405);
    const fields = ['requestId', 'accountId', action === 'dismantle' ? 'items' : 'offerId'];
    const body = await readJointBody(request, {fields});
    if (body.accountId !== Number(user.id)) throw jointError('MERCENARY_RECYCLE_ACCOUNT', '로그인한 계정이 바뀌었습니다. 공방을 다시 여세요.', 409);
    return deps.json(await deps.withUserMutationLock(env, user.id, path, () => recycle(env, user, action, body)));
  } catch (error) {
    return jointResponseError(error, deps.json);
  }
}
