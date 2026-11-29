import assert from 'node:assert/strict';
import {EVOLUTION_CRAFT as C,EVOLUTION_RECIPES,evolutionCraftDraft,previousEvolutionStarCost} from '../../shared/mercenary-evolution-craft-v1.mjs';
import {mercenaryCraftDefinition,validateMercenaryCraft} from '../../shared/mercenary-craft-v1.mjs';

const key='ops:mercenary-evolution-craft:20261130:v1';
const starCostKey='ops:mercenary-evolution-craft:100eok:20261130:v1';
const retryKey='ops:mercenary-evolution-craft:same-recipe-retry:20261130:v1';
const rows=async(client,sql,args=[]) => (await client.query(sql,args)).rows;
const recipes=EVOLUTION_RECIPES.map(r=>mercenaryCraftDefinition(r.recipeCode));
const policy=r=>validateMercenaryCraft({...evolutionCraftDraft(),revision:1,isActive:true,isPublic:true},r);

export async function verifyEvolutionRecipes(client){
  const result=[];
  for(const r of recipes){
    const [row]=await rows(client,`SELECT r.id,r.description,r.output_ref,r.coin_cost,r.master_star_cost,r.success_rate,r.category,r.output_type,r.output_quantity,
      r.payment_mode,r.is_active,r.is_public,r.owner_test_only,m.value FROM workshop_recipes_v1668 r JOIN app_meta m ON m.key=$1 WHERE r.code=$2`,[r.key,r.recipeCode]);
    assert(row&&row.output_ref===r.code&&row.category==='MERCENARY_CRAFT'&&row.output_type==='MERCENARY'&&row.payment_mode==='BOTH');
    assert.deepEqual([row.output_quantity,row.is_active,row.is_public,row.owner_test_only,row.coin_cost,row.master_star_cost,row.success_rate].map(Number),[1,1,1,0,C.coinCost,C.masterStarCost,C.successRate]);
    assert.equal(row.description,r.description);
    const saved=JSON.parse(row.value);
    assert(Number.isSafeInteger(saved.revision)&&saved.revision>=1);
    assert.deepEqual(saved,{...policy(r),revision:saved.revision});
    const materials=await rows(client,'SELECT item_code,quantity FROM workshop_recipe_materials_v1668 WHERE recipe_id=$1',[row.id]);
    assert.deepEqual(materials.map(m=>[m.item_code,Number(m.quantity)]),[[C.energyCode,C.energyQuantity]]);
    result.push({id:Number(row.id),name:r.name,input:r.inputCode,output:r.code});
  }
  return result;
}

async function recipeOperation(client,{releaseCommit,commit=false},operationKey,action,apply){
  assert.match(releaseCommit,/^[a-f0-9]{40}$/);
  await client.query('BEGIN');
  try{
    await client.query("SET LOCAL lock_timeout='4s'");
    await client.query("SET LOCAL statement_timeout='15s'");
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[key]);
    const [saved]=await rows(client,'SELECT value FROM app_meta WHERE key=$1',[operationKey]);
    if(saved){await client.query('ROLLBACK');return {replayed:true,...JSON.parse(saved.value)};}
    const {before,...details}=await apply();
    const result={releaseCommit,...details,recipes:await verifyEvolutionRecipes(client)};
    const [owner]=await rows(client,"SELECT id FROM users WHERE role='OWNER' AND status='ACTIVE' ORDER BY id LIMIT 1");
    assert(owner);
    const [audit]=await rows(client,`INSERT INTO admin_logs(admin_id,action_type,target_type,target_id,before_data,after_data)
      VALUES($1,$2,'WORKSHOP_RECIPE',$3,$4,$5) RETURNING id`,[owner.id,action,operationKey,JSON.stringify(before),JSON.stringify(result)]);
    result.auditId=String(audit.id);
    await client.query('INSERT INTO app_meta(key,value) VALUES($1,$2)',[operationKey,JSON.stringify(result)]);
    await client.query(commit?'COMMIT':'ROLLBACK');
    return {committed:commit,...result};
  }catch(error){await client.query('ROLLBACK');throw error;}
}

// Run once after the dedicated workshop handler is live. No account or global issuance is modified.
export function registerEvolutionRecipes(client,options={}){
  return recipeOperation(client,options,key,'MERCENARY_EVOLUTION_CRAFT_OPEN',async()=>{
    const items=await rows(client,"SELECT code FROM inventory_items WHERE is_active=1 AND code IN ($1,'MASTER_STAR')",[C.energyCode]);
    assert.equal(items.length,2,'Required inventory items must be active');
    for(const r of recipes){
      const [row]=await rows(client,`INSERT INTO workshop_recipes_v1668(code,category,name,description,output_type,output_ref,output_quantity,payment_mode,coin_cost,master_star_cost,success_rate,is_featured,is_active,is_public,owner_test_only,sort_order)
        VALUES($1,'MERCENARY_CRAFT',$2,$3,'MERCENARY',$4,1,'BOTH',$5,$6,$7,1,1,1,0,$8) RETURNING id`,
        [r.recipeCode,r.name,r.description,r.code,C.coinCost,C.masterStarCost,C.successRate,r.sort]);
      await client.query('INSERT INTO workshop_recipe_materials_v1668(recipe_id,item_code,quantity,sort_order) VALUES($1,$2,$3,0)',[row.id,C.energyCode,C.energyQuantity]);
      await client.query('INSERT INTO app_meta(key,value) VALUES($1,$2)',[r.key,JSON.stringify(policy(r))]);
    }
    return {before:[],opensAt:new Date(C.opensAt).toISOString()};
  });
}

export function updateEvolutionRetryDescriptions(client,options={}){
  return recipeOperation(client,options,retryKey,'MERCENARY_EVOLUTION_RETRY_DESCRIPTION',async()=>{
    const before=[];
    for(const r of recipes){
      const [row]=await rows(client,'SELECT id,description FROM workshop_recipes_v1668 WHERE code=$1 AND output_ref=$2 FOR UPDATE',[r.recipeCode,r.code]);
      assert(row,r.recipeCode);
      before.push({id:Number(row.id),description:row.description});
      if(row.description===r.description)continue;
      assert(row.description.includes('세 제작식 공통 4주에 1회'),r.recipeCode);
      await client.query('UPDATE workshop_recipes_v1668 SET description=$1,updated_at=CURRENT_TIMESTAMP WHERE id=$2',[r.description,row.id]);
    }
    return {before};
  });
}

export function updateEvolutionStarCost(client,options={}){
  return recipeOperation(client,options,starCostKey,'MERCENARY_EVOLUTION_CRAFT_STAR_COST',async()=>{
    const before=[];
    for(const r of recipes){
      const [meta]=await rows(client,'SELECT value FROM app_meta WHERE key=$1 FOR UPDATE',[r.key]);
      const [row]=await rows(client,'SELECT id,output_ref,master_star_cost,description FROM workshop_recipes_v1668 WHERE code=$1 FOR UPDATE',[r.recipeCode]);
      assert(meta&&row&&row.output_ref===r.code,r.recipeCode);
      const old=JSON.parse(meta.value),price=Number(row.master_star_cost);
      assert.equal(old.masterStarCost,price);
      assert(price===previousEvolutionStarCost||price===C.masterStarCost,r.recipeCode);
      before.push({id:Number(row.id),name:r.name,masterStarCost:price,revision:old.revision});
      if(price===C.masterStarCost&&row.description===r.description)continue;
      const next=validateMercenaryCraft({...old,masterStarCost:C.masterStarCost,revision:old.revision+1},r);
      await client.query('UPDATE workshop_recipes_v1668 SET master_star_cost=$1,description=$2,updated_at=CURRENT_TIMESTAMP WHERE id=$3',[C.masterStarCost,r.description,row.id]);
      await client.query('UPDATE app_meta SET value=$1,updated_at=CURRENT_TIMESTAMP WHERE key=$2',[JSON.stringify(next),r.key]);
    }
    return {before,masterStarCost:C.masterStarCost};
  });
}
