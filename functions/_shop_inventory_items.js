import {mercenaryEquipmentBox} from '../shared/mercenary-unique-box-v1.mjs';
import {ensureMercenaryEquipmentBoxCatalog} from './_mercenary_unique_box.js';
import {jointError} from './_joint_request.js';

export async function shopInventoryCatalog(env) {
  await ensureMercenaryEquipmentBoxCatalog(env);
  return env.DB.prepare(`SELECT code,name,rarity,category,image_url AS image FROM inventory_items
    WHERE is_active=1 ORDER BY category,sort_order,name`).all();
}

export async function itemBundle(env, product) {
  if (!product.items?.length) throw jointError('JOINT_LOOT_UNAVAILABLE', '상품 아이템이 설정되지 않았습니다.', 409);
  const codes = product.items.map(item => item.code);
  if (codes.some(mercenaryEquipmentBox)) await ensureMercenaryEquipmentBoxCatalog(env);
  const {results} = await env.DB.prepare(`SELECT code,name,rarity,image_url AS image FROM inventory_items
    WHERE is_active=1 AND code IN (${codes.map(() => '?').join(',')})`).bind(...codes).all();
  if (results.length !== codes.length) throw jointError('JOINT_LOOT_UNAVAILABLE', '판매 중지되거나 없는 아이템이 포함되어 있습니다.', 409);
  return product.items.map(item => ({...results.find(row => row.code === item.code), quantity:item.quantity, kind:'ITEM'}));
}
