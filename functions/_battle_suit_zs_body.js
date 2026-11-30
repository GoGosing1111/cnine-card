import {ZS_BODY} from '../shared/zs-body-v1.mjs';
import {readRuntimeData,cacheRuntimeData} from './_runtime_data_cache.js';

export const ZS_UPGRADE_KEY='safe_runtime_upgrade_zs_body_20261130';

export async function publicBattleSuitCatalog(env){
  const {results}=await env.DB.prepare(`SELECT code,name,image_url,pve_power FROM character_equipment_items
    WHERE slot='BATTLE_SUIT' AND is_active=1 AND is_public=1
    ORDER BY pve_power DESC,sort_order,code`).all();
  return {suits:results.map(row=>({code:row.code,name:row.name,image:row.image_url||'',pvePower:Number(row.pve_power)||0}))};
}

export async function ensureZsBodyEquipment(env){
  if(readRuntimeData(env,ZS_UPGRADE_KEY))return true;
  const saved=await env.DB.prepare('SELECT value FROM app_meta WHERE key=?').bind(ZS_UPGRADE_KEY).first();
  if(saved?.value!=='1'){
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO character_equipment_items
        (code,name,slot,subtype,rarity,image_url,description,total_power,pve_power,pvp_power,is_active,is_public,sort_order,supply_enabled,supply_weight)
        VALUES(?,?,'BATTLE_SUIT','BATTLE_SUIT','NORMAL',?,?,?,?,0,1,1,
          COALESCE((SELECT MAX(sort_order) FROM character_equipment_items WHERE slot='BATTLE_SUIT'),90)+10,0,0)
        ON CONFLICT(code) DO NOTHING`)
        .bind(ZS_BODY.code,ZS_BODY.name,ZS_BODY.image,ZS_BODY.description,ZS_BODY.pvePower,ZS_BODY.pvePower),
      env.DB.prepare("INSERT INTO app_meta(key,value,updated_at) VALUES(?,'1',CURRENT_TIMESTAMP) ON CONFLICT(key) DO NOTHING").bind(ZS_UPGRADE_KEY)
    ]);
  }
  return cacheRuntimeData(env,ZS_UPGRADE_KEY,true,1800000);
}
