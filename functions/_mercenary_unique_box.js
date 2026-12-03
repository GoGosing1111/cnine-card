import {MERCENARY_EQUIPMENT_BOXES, MERCENARY_UNIQUE_TIER1_BOX} from '../shared/mercenary-unique-box-v1.mjs';
import {grantCnineGiftBox} from './_cnine_streamer_box.js';
import {jointError} from './_joint_request.js';
import {jointInventoryChange, runJointOperation} from './_joint_transactions.js';
import {mercenaryRandomInt} from './_mercenary_draw_accounting.js';
import {ensureRuntimeFoundation} from './_runtime_foundation.js';

const catalogKey = 'mercenary_equipment_boxes_genesis_choice_v1';

export function ensureMercenaryEquipmentBoxCatalog(env) {
  return ensureRuntimeFoundation(env, catalogKey, [catalogKey], () => env.DB.batch([
    ...MERCENARY_EQUIPMENT_BOXES.map(box => env.DB.prepare(`INSERT INTO inventory_items(code,name,subtitle,description,category,rarity,image_url,sort_order,is_active)
      VALUES(?,?,?,?,'SUPPLY_BOX',?,?,?,1) ON CONFLICT(code) DO NOTHING`)
      .bind(box.code, box.name, box.family, box.description, box.rarity, box.image, box.sortOrder)),
    env.DB.prepare("INSERT INTO app_meta(key,value,updated_at) VALUES(?,'1',CURRENT_TIMESTAMP) ON CONFLICT(key) DO NOTHING").bind(catalogKey)
  ]));
}

export function grantMercenaryEquipmentBox(env, admin, body, box = MERCENARY_UNIQUE_TIER1_BOX) {
  return grantCnineGiftBox(env, admin, body, box, ensureMercenaryEquipmentBoxCatalog);
}

export async function openMercenaryEquipmentBox(env, user, {requestId, count = 1}, {box = MERCENARY_UNIQUE_TIER1_BOX, randomInt = mercenaryRandomInt} = {}) {
  if (box.requiresChoice) throw jointError('ITEM_CHOICE_REQUIRED', '인벤토리에서 받을 장비를 선택하세요.', 400);
  if (count !== 1) throw jointError('MERCENARY_BOX_COUNT', '장비 상자는 한 번에 1개씩 열 수 있습니다.');
  await ensureMercenaryEquipmentBoxCatalog(env);
  const db = env.DB;
  const requireStock = async () => {
    const owned = await db.prepare(`SELECT u.quantity FROM cnine_user_inventory u JOIN inventory_items i ON i.code=u.item_code
      WHERE u.user_id=? AND u.item_code=? AND i.is_active=1`).bind(user.id, box.code).first();
    if (!(Number(owned?.quantity) >= 1)) {
      throw Object.assign(jointError('MERCENARY_BOX_EMPTY', '사용할 수 있는 장비 상자가 없습니다.', 409), {terminal:true});
    }
  };
  let preparedHere = false;
  const {plan, replayed} = await runJointOperation(env, user, {
    requestId, kind: box.code + '_OPEN', input: {itemCode: box.code, count},
    prepare: async () => {
      await requireStock();

      // A missing catalog entry must not increase the other pieces' published odds.
      const codes = box.equipment.map(piece => piece.code);
      const {results} = await db.prepare(`SELECT code,slot FROM character_equipment_items
        WHERE is_active=1 AND is_public=1 AND code IN (${codes.map(() => '?').join(',')})`).bind(...codes).all();
      if (!box.equipment.every(piece => results.some(row => row.code === piece.code && row.slot === piece.slot))) {
        throw jointError('MERCENARY_BOX_CATALOG', `${box.family} 장비의 등록 상태를 확인한 뒤 다시 열어 주세요.`, 503);
      }
      const {code, name, slot, tier, image} = box.equipment[randomInt(box.equipment.length)];
      preparedHere = true;
      return {reward: {code, name, slot, tier, image, level: 0, quantity: 1}};
    },
    statements: async ({reward}) => {
      if (!preparedHere) await requireStock();
      const statements = jointInventoryChange(db, user.id, box.code, -1, box.name + ' 개봉', requestId);
      if (db.dialect === 'postgres') {
        statements.unshift(db.prepare('SELECT quantity FROM cnine_user_inventory WHERE user_id=? AND item_code=? FOR UPDATE').bind(user.id, box.code));
      }
      // equipment_id is NOT NULL. A withdrawn piece rolls back the debit in the same batch.
      statements.push(db.prepare(`INSERT INTO user_equipment_instances(user_id,equipment_id,source_type,source_id,request_id)
        VALUES(?,(SELECT id FROM character_equipment_items WHERE code=? AND slot=? AND is_active=1 AND is_public=1),'SUPPLY_BOX',?,?)`)
        .bind(user.id, reward.code, reward.slot, box.code, requestId));
      return statements;
    }
  });
  return {ok: true, requestId, replayed, itemCode: box.code, count, reward: plan.reward};
}

export {ensureMercenaryEquipmentBoxCatalog as ensureMercenaryUniqueBoxCatalog, grantMercenaryEquipmentBox as grantMercenaryUniqueBox, openMercenaryEquipmentBox as openMercenaryUniqueBox};
