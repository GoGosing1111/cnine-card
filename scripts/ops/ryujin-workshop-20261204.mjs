import assert from 'node:assert/strict';
import {RYUJIN_CRAFT as craft,RYUJIN_CODE} from '../../shared/mercenary-ryujin-v1.mjs';
import {mercenaryCraftDefinition,mercenaryCraftDraft,validateMercenaryCraft} from '../../shared/mercenary-craft-v1.mjs';

const operationKey='ops:ryujin-workshop:20261204:v1';
const definition=mercenaryCraftDefinition(craft.recipeCode);
const policy=validateMercenaryCraft({...mercenaryCraftDraft(definition),revision:1,isPublic:true,isActive:true},definition);
const rows=async(client,sql,args=[]) => (await client.query(sql,args)).rows;

export async function verifyRyujinWorkshop(client){
  const [row]=await rows(client,`SELECT r.id,r.name,r.description,r.output_ref,r.category,r.output_type,r.output_quantity,
    r.payment_mode,r.coin_cost,r.master_star_cost,r.success_rate,r.is_public,r.is_active,r.owner_test_only,m.value
    FROM workshop_recipes_v1668 r JOIN app_meta m ON m.key=$1 WHERE r.code=$2`,[definition.key,craft.recipeCode]);
  assert(row,'Ryujin workshop recipe and policy must exist');
  assert.deepEqual([row.name,row.description,row.output_ref,row.category,row.output_type,row.payment_mode],
    [definition.name,craft.description,RYUJIN_CODE,'MERCENARY_CRAFT','MERCENARY','BOTH']);
  assert.deepEqual([row.output_quantity,row.coin_cost,row.master_star_cost,row.success_rate,row.is_public,row.is_active,row.owner_test_only].map(Number),
    [1,craft.coinCost,craft.masterStarCost,craft.successRate,1,1,0]);
  const saved=JSON.parse(row.value);
  assert(Number.isSafeInteger(saved.revision)&&saved.revision>=1);
  assert.deepEqual(saved,{...policy,revision:saved.revision});
  const materials=await rows(client,'SELECT item_code,quantity FROM workshop_recipe_materials_v1668 WHERE recipe_id=$1 ORDER BY sort_order',[row.id]);
  assert.deepEqual(materials.map(m=>[m.item_code,Number(m.quantity)]),craft.materials.map(m=>[m.itemCode,m.quantity]));
  return {recipeId:Number(row.id),code:craft.recipeCode,output:RYUJIN_CODE,coinCost:craft.coinCost,masterStarCost:craft.masterStarCost,materials:craft.materials,successRate:craft.successRate,pityAfter:null};
}

export async function registerRyujinWorkshop(client,{releaseCommit,commit=false}={}){
  assert.match(releaseCommit,/^[a-f0-9]{40}$/);
  await client.query('BEGIN');
  try{
    await client.query("SET LOCAL lock_timeout='4s'");
    await client.query("SET LOCAL statement_timeout='15s'");
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[operationKey]);
    const [prior]=await rows(client,'SELECT value FROM app_meta WHERE key=$1',[operationKey]);
    if(prior){await client.query('ROLLBACK');return {replayed:true,...JSON.parse(prior.value)};}
    const required=[...craft.materials.map(m=>m.itemCode),'MASTER_STAR'];
    const available=await rows(client,'SELECT code FROM inventory_items WHERE is_active=1 AND code=ANY($1::text[]) FOR SHARE',[required]);
    assert.deepEqual(available.map(item=>item.code).sort(),required.sort(),'Required items must be active');
    const existing=await rows(client,"SELECT id FROM workshop_recipes_v1668 WHERE code=$1 OR (output_type='MERCENARY' AND output_ref=$2)",[craft.recipeCode,RYUJIN_CODE]);
    assert.equal(existing.length,0,'Unexpected pre-existing Ryujin recipe');
    const [recipe]=await rows(client,`INSERT INTO workshop_recipes_v1668(code,category,name,description,output_type,output_ref,output_quantity,payment_mode,
      coin_cost,master_star_cost,success_rate,is_featured,is_active,is_public,owner_test_only,sort_order)
      VALUES($1,'MERCENARY_CRAFT',$2,$3,'MERCENARY',$4,1,'BOTH',$5,$6,$7,1,1,1,0,$8) RETURNING id`,
      [craft.recipeCode,definition.name,craft.description,RYUJIN_CODE,craft.coinCost,craft.masterStarCost,craft.successRate,definition.sort]);
    for(const [index,m] of craft.materials.entries()){
      await client.query('INSERT INTO workshop_recipe_materials_v1668(recipe_id,item_code,quantity,sort_order) VALUES($1,$2,$3,$4)',[recipe.id,m.itemCode,m.quantity,index*10]);
    }
    await client.query('INSERT INTO app_meta(key,value) VALUES($1,$2)',[definition.key,JSON.stringify(policy)]);
    const result={releaseCommit,...await verifyRyujinWorkshop(client)};
    const [owner]=await rows(client,"SELECT id FROM users WHERE role='OWNER' AND status='ACTIVE' ORDER BY id LIMIT 1");
    assert(owner,'Active owner is required for the audit');
    const [audit]=await rows(client,`INSERT INTO admin_logs(admin_id,action_type,target_type,target_id,before_data,after_data)
      VALUES($1,'RYUJIN_WORKSHOP_OPEN','WORKSHOP_RECIPE',$2,'null',$3) RETURNING id`,[owner.id,craft.recipeCode,JSON.stringify(result)]);
    result.auditId=String(audit.id);
    await client.query('INSERT INTO app_meta(key,value) VALUES($1,$2)',[operationKey,JSON.stringify(result)]);
    await client.query(commit?'COMMIT':'ROLLBACK');
    return {committed:commit,...result};
  }catch(error){await client.query('ROLLBACK');throw error;}
}
