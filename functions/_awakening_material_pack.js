import {AWAKENING_MATERIAL_PACK as pack} from '../shared/awakening-material-pack-v1.mjs';
import {ensureRuntimeFoundation} from './_runtime_foundation.js';
import {grantCnineGiftBox} from './_cnine_streamer_box.js';
import {fixedMercenaryAcquisitionStatements} from './_mercenary_draw_accounting.js';
import {jointGuard, jointGuardEnd} from './_joint_atomic.js';

const catalogKey = 'awakening_material_pack_catalog_v1';

export function ensureAwakeningMaterialPackCatalog(env) {
  return ensureRuntimeFoundation(env, catalogKey, [catalogKey], () => env.DB.batch([
    env.DB.prepare(`INSERT INTO inventory_items(code,name,subtitle,description,category,rarity,image_url,sort_order,is_active)
      VALUES(?,?,?,?,?,?,?,60,1) ON CONFLICT(code) DO NOTHING`)
      .bind(pack.code, pack.name, pack.subtitle, pack.description, pack.category, pack.rarity, pack.image),
    env.DB.prepare("INSERT INTO app_meta(key,value,updated_at) VALUES(?,'1',CURRENT_TIMESTAMP) ON CONFLICT(key) DO NOTHING").bind(catalogKey)
  ]));
}

export function grantAwakeningMaterialPack(env, admin, body) {
  return grantCnineGiftBox(env, admin, body, pack, ensureAwakeningMaterialPackCatalog);
}

export function awakeningRewardStatements(db, userId, requestId, mercenaryCode) {
  const acquisitionId = pack.code + ':' + requestId;
  const guard = crypto.randomUUID();
  return [
    jointGuard(db, guard, 'NOT EXISTS(SELECT 1 FROM mercenary_card_acquisitions_v1 WHERE acquisition_id=?)', [acquisitionId]),
    ...fixedMercenaryAcquisitionStatements(db, {userId, mercenaryCode, acquisitionId}),
    jointGuardEnd(db, guard)
  ];
}
