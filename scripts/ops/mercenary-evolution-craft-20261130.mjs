import assert from 'node:assert/strict';
import {EVOLUTION_CRAFT as C,EVOLUTION_RECIPES,evolutionCraftDraft} from '../../shared/mercenary-evolution-craft-v1.mjs';
import {mercenaryCraftDefinition,validateMercenaryCraft} from '../../shared/mercenary-craft-v1.mjs';

const key='ops:mercenary-evolution-craft:20261130:v1';
const rows=async(client,sql,args=[]) => (await client.query(sql,args)).rows;
const recipes=EVOLUTION_RECIPES.map(r=>mercenaryCraftDefinition(r.recipeCode));
const policy=r=>validateMercenaryCraft({...evolutionCraftDraft(),revision:1,isActive:true,isPublic:true},r);

export async function verifyEvolutionRecipes(client){
  const result=[];
  for(const r of recipes){
    const [row]=await rows(client,`SELECT r.id,r.output_ref,r.coin_cost,r.master_star_cost,r.success_rate,r.category,r.output_type,r.output_quantity,
      r.payment_mode,r.is_active,r.is_public,r.owner_test_only,m.value FROM workshop_recipes_v1668 r JOIN app_meta m ON m.key=$1 WHERE r.code=$2`,[r.key,r.recipeCode]);
    assert(row&&row.output_ref===r.code&&row.category==='MERCENARY_CRAFT'&&row.output_type==='MERCENARY'&&row.payment_mode==='BOTH');
    assert.deepEqual([row.output_quantity,row.is_active,row.is_public,row.owner_test_only,row.coin_cost,row.master_star_cost,row.success_rate].map(Number),[1,1,1,0,C.coinCost,C.masterStarCost,C.successRate]);
    assert.deepEqual(JSON.parse(row.value),policy(r));
    const materials=await rows(client,'SELECT item_code,quantity FROM workshop_recipe_materials_v1668 WHERE recipe_id=$1',[row.id]);
    assert.deepEqual(materials.map(m=>[m.item_code,Number(m.quantity)]),[[C.energyCode,C.energyQuantity]]);
    result.push({id:Number(row.id),name:r.name,input:r.inputCode,output:r.code});
  }
  return result;
}

// Run once after the dedicated workshop handler is live. No account or global issuance is modified.
export async function registerEvolutionRecipes(client,{releaseCommit,commit=false}={}){
  assert.match(releaseCommit,/^[a-f0-9]{40}$/);
  await client.query('BEGIN');
  try{
    await client.query("SET LOCAL lock_timeout='4s'");
    await client.query("SET LOCAL statement_timeout='15s'");
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[key]);
    const [saved]=await rows(client,'SELECT value FROM app_meta WHERE key=$1',[key]);
    if(saved){await client.query('ROLLBACK');return {replayed:true,...JSON.parse(saved.value)};}
    const items=await rows(client,"SELECT code FROM inventory_items WHERE is_active=1 AND code IN ($1,'MASTER_STAR')",[C.energyCode]);
    assert.equal(items.length,2,'Required inventory items must be active');
    for(const r of recipes){
      const [row]=await rows(client,`INSERT INTO workshop_recipes_v1668(code,category,name,description,output_type,output_ref,output_quantity,payment_mode,coin_cost,master_star_cost,success_rate,is_featured,is_active,is_public,owner_test_only,sort_order)
        VALUES($1,'MERCENARY_CRAFT',$2,$3,'MERCENARY',$4,1,'BOTH',$5,$6,$7,1,1,1,0,$8) RETURNING id`,
        [r.recipeCode,r.name,r.description,r.code,C.coinCost,C.masterStarCost,C.successRate,r.sort]);
      await client.query('INSERT INTO workshop_recipe_materials_v1668(recipe_id,item_code,quantity,sort_order) VALUES($1,$2,$3,0)',[row.id,C.energyCode,C.energyQuantity]);
      await client.query('INSERT INTO app_meta(key,value) VALUES($1,$2)',[r.key,JSON.stringify(policy(r))]);
    }
    const result={releaseCommit,opensAt:new Date(C.opensAt).toISOString(),recipes:await verifyEvolutionRecipes(client)};
    const [owner]=await rows(client,"SELECT id FROM users WHERE role='OWNER' AND status='ACTIVE' ORDER BY id LIMIT 1");
    assert(owner);
    const [audit]=await rows(client,`INSERT INTO admin_logs(admin_id,action_type,target_type,target_id,before_data,after_data)
      VALUES($1,'MERCENARY_EVOLUTION_CRAFT_OPEN','WORKSHOP_RECIPE',$2,'[]',$3) RETURNING id`,[owner.id,key,JSON.stringify(result)]);
    result.auditId=String(audit.id);
    await client.query('INSERT INTO app_meta(key,value) VALUES($1,$2)',[key,JSON.stringify(result)]);
    await client.query(commit?'COMMIT':'ROLLBACK');
    return {committed:commit,...result};
  }catch(error){await client.query('ROLLBACK');throw error;}
}
