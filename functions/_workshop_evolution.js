import {EVOLUTION_CRAFT as C,EVOLUTION_RECIPES,evolutionCostText,evolutionRecipe} from '../shared/mercenary-evolution-craft-v1.mjs';
import {mercenaryCraftDefinition} from '../shared/mercenary-craft-v1.mjs';
import {mercenaryLevelStateFromStorage} from '../shared/mercenary-level-v1.mjs';
import {mercenaryTransferState} from '../shared/mercenary-experience-transfer-v1.mjs';
import {jinmuAccountAllowed,JINMU_CODE} from '../shared/mercenary-jinmu-v1.mjs';
import {jokroAccountAllowed,JOKRO_CODE,JOKRO_LOAN} from '../shared/mercenary-jokro-v1.mjs';
import {readJinmuPackOwners} from './_mercenary_jinmu_access.js';
import {readJokroPackOwners} from './_mercenary_jokro_access.js';
import {readMercenaryRemovalState,mercenaryRemovalBlock,mercenaryRemovalGuards} from './_auction_user_assets.js';
import {readExperienceTransfer,transferRecordGuard} from './_mercenary_experience_transfer.js';
import {mercenaryCraftGrantStatements,readMercenaryCraft} from './_mercenary_craft.js';
import {mercenaryRandomInt} from './_mercenary_draw_accounting.js';
import {jointGuard,jointGuardEnd} from './_joint_atomic.js';
import {jointError} from './_joint_request.js';
import {runJointOperation} from './_joint_transactions.js';

const KIND='WORKSHOP_MERCENARY_EVOLUTION';
const progressKey=uid=>'workshop_mercenary_evolution_v1:'+uid;
const fail=(message,terminal=false)=>Object.assign(jointError(KIND,message,409),{terminal});
const p=(db,sql,...args)=>db.prepare(sql).bind(...args);
const guard=(db,sql,args)=>{const token=crypto.randomUUID();return [jointGuard(db,token,sql,args),jointGuardEnd(db,token)];};

async function readProgress(db,uid){
  const key=progressKey(uid),raw=(await p(db,'SELECT value FROM app_meta WHERE key=?',key).first())?.value??null;
  const value=raw===null?{failures:0,nextAvailableAt:C.opensAt}:JSON.parse(raw);
  if(!Number.isInteger(value.failures)||value.failures<0||value.failures>C.pityAfter||
    !Number.isSafeInteger(value.nextAvailableAt)||value.nextAvailableAt<C.opensAt)throw fail('용병 제작 기록을 확인할 수 없습니다.');
  let retryRecipeCode=value.retryRecipeCode??null;
  if(value.failures>0&&value.retryRecipeCode===undefined){
    // Earlier progress stored the shared counter and date, but the craft log identifies the recipe.
    const last=await p(db,`SELECT r.code,l.success FROM workshop_craft_logs_v1668 l
      JOIN workshop_recipes_v1668 r ON r.id=l.recipe_id AND r.output_ref=l.output_ref
      WHERE l.user_id=? AND r.code IN (?,?,?) AND l.output_type='MERCENARY'
      ORDER BY l.created_at DESC,l.id DESC LIMIT 1`,uid,...EVOLUTION_RECIPES.map(r=>r.recipeCode)).first();
    if(last&&Number(last.success)===0)retryRecipeCode=last.code;
  }
  if(retryRecipeCode!==null&&(!value.failures||!evolutionRecipe(retryRecipeCode)))throw fail('용병 제작 기록을 확인할 수 없습니다.');
  return {key,raw,failures:value.failures,nextAvailableAt:value.nextAvailableAt,retryRecipeCode};
}

function requireAvailable(progress,recipeCode,at){
  if(at<C.opensAt)throw fail('11월 30일 0시(한국시간)부터 제작할 수 있습니다.');
  if(at<progress.nextAvailableAt&&recipeCode!==progress.retryRecipeCode){
    throw fail(progress.retryRecipeCode?'4주 선택 기간에는 실패한 용병만 다시 제작할 수 있습니다.':'세 용병은 제작 성공 후 4주 뒤에 다시 도전할 수 있습니다.');
  }
}

async function permanentAccess(env,uid,code){
  if(code===JINMU_CODE&&!jinmuAccountAllowed(uid,code))return (await readJinmuPackOwners(env,[uid])).has(Number(uid));
  if(code===JOKRO_CODE&&!jokroAccountAllowed(uid,code))return (await readJokroPackOwners(env,[uid])).has(Number(uid));
  return true;
}

async function readInputs(env,uid,recipes){
  const db=env.DB,codes=recipes.map(r=>r.inputCode);
  const {results}=await p(db,`SELECT c.mercenary_code,c.total_copies,c.duplicate_count,l.level,l.experience,l.breakthrough_mask,l.revision
    FROM user_mercenary_cards_v1 c LEFT JOIN user_mercenary_levels_v1 l ON l.user_id=c.user_id AND l.mercenary_code=c.mercenary_code
    WHERE c.user_id=? AND c.mercenary_code IN (${codes.map(()=>'?').join(',')})`,uid,...codes).all();
  const inputs={};
  for(const row of results){
    const total=Number(row.total_copies),duplicates=Number(row.duplicate_count);
    if(!Number.isSafeInteger(total)||total<1||duplicates!==total-1)throw fail('용병 보유 수량을 확인할 수 없습니다.');
    const level=mercenaryLevelStateFromStorage(row.level==null?null:row);
    inputs[row.mercenary_code]={total,duplicates,level:level.level,revision:level.revision,storedLevel:Number(row.level||1),blockedReason:''};
  }
  const eligible=Object.entries(inputs).filter(([,card])=>card.level===C.level&&card.duplicates>=1);
  const removal=eligible.some(([,card])=>card.total===2)?await readMercenaryRemovalState(db,uid,codes):null;
  await Promise.all(eligible.map(async ([code,card])=>{
    if(!await permanentAccess(env,uid,code)){card.blockedReason='영구 보유한 본 용병이 필요합니다.';return;}
    if(code===JOKRO_CODE&&Number(uid)===JOKRO_LOAN.userId&&card.total===2){
      const loan=(await p(db,'SELECT key,value FROM app_meta WHERE key IN (?,?)','ops:namsudaeng-o:jokro:loan:20261019:v1','ops:namsudaeng-o:jokro:revoke:20261019:v1').all()).results;
      if(loan.some(r=>r.key.includes(':loan:')&&JSON.parse(r.value).status==='COMPLETED')&&!loan.some(r=>r.key.includes(':revoke:')&&JSON.parse(r.value).status==='COMPLETED')){
        card.blockedReason='대여 카드를 제외한 본 용병과 중복카드가 필요합니다.';return;
      }
    }
    if(card.total===2)card.blockedReason=mercenaryRemovalBlock(removal,code);
  }));
  return {inputs,removal};
}

export async function evolutionCraftAccountState(env,user,rows){
  const recipes=rows.filter(r=>Number(r.is_active)&&Number(r.is_public)).map(r=>evolutionRecipe(r.code)).filter(Boolean);
  if(!recipes.length)return null;
  const [{inputs},progress]=await Promise.all([readInputs(env,user.id,recipes),readProgress(env.DB,user.id)]);
  return {inputs,opensAt:C.opensAt,nextAvailableAt:progress.nextAvailableAt,retryRecipeCode:progress.retryRecipeCode,failures:progress.failures,pityAfter:C.pityAfter,guaranteed:progress.failures===C.pityAfter};
}

const recipePredicate=`EXISTS(SELECT 1 FROM workshop_recipes_v1668 WHERE id=? AND code=? AND category='MERCENARY_CRAFT' AND output_type='MERCENARY'
  AND output_ref=? AND output_quantity=1 AND payment_mode='BOTH' AND coin_cost=? AND master_star_cost=? AND success_rate=? AND is_active=1 AND is_public=1 AND owner_test_only=0)
  AND (SELECT COUNT(*) FROM workshop_recipe_materials_v1668 WHERE recipe_id=?)=1
  AND EXISTS(SELECT 1 FROM workshop_recipe_materials_v1668 WHERE recipe_id=? AND item_code=? AND quantity=?)`;
const recipeArgs=(id,r)=>[id,r.recipeCode,r.code,C.coinCost,C.masterStarCost,C.successRate,id,id,C.energyCode,C.energyQuantity];
const costs=[['MASTER_STAR',C.masterStarCost], [C.energyCode,C.energyQuantity]];
const fundsSql=`SELECT u.coin,
  COALESCE((SELECT i.quantity FROM cnine_user_inventory i JOIN inventory_items c ON c.code=i.item_code AND c.is_active=1 WHERE i.user_id=u.id AND i.item_code='MASTER_STAR'),0) stars,
  COALESCE((SELECT i.quantity FROM cnine_user_inventory i JOIN inventory_items c ON c.code=i.item_code AND c.is_active=1 WHERE i.user_id=u.id AND i.item_code=?),0) energy FROM users u WHERE u.id=?`;

function requireFunds(funds,terminal=false){
  if(!funds||BigInt(funds.coin)<BigInt(C.coinCost)||Number(funds.stars)<C.masterStarCost||Number(funds.energy)<C.energyQuantity)
    throw fail(`${evolutionCostText}가 필요합니다.`,terminal);
}

function paymentStatements(db,uid,requestId){
  const list=[...guard(db,'EXISTS(SELECT 1 FROM users WHERE id=? AND coin>=?)',[uid,C.coinCost]),
    p(db,'UPDATE users SET coin=coin-CAST(? AS BIGINT) WHERE id=?',C.coinCost,uid),
    p(db,'INSERT INTO coin_logs(user_id,change_amount,balance_after,reason) SELECT id,?,coin,? FROM users WHERE id=?',-C.coinCost,KIND,uid)];
  for(const [code,quantity] of costs){
    list.push(...guard(db,'EXISTS(SELECT 1 FROM cnine_user_inventory i JOIN inventory_items c ON c.code=i.item_code AND c.is_active=1 WHERE i.user_id=? AND i.item_code=? AND i.quantity>=?)',[uid,code,quantity]),
      p(db,'UPDATE cnine_user_inventory SET quantity=quantity-CAST(? AS BIGINT),unseen_quantity=MIN(unseen_quantity,quantity-CAST(? AS BIGINT)),updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND item_code=?',quantity,quantity,uid,code),
      p(db,"INSERT INTO inventory_logs(user_id,item_code,change_amount,balance_after,reason,reference_type,reference_id) SELECT user_id,item_code,?,quantity,?,'WORKSHOP',? FROM cnine_user_inventory WHERE user_id=? AND item_code=?",-quantity,KIND,requestId,uid,code));
  }
  return list;
}

async function resetConsumedGrowth(env,uid,code,revision){
  const db=env.DB,record=await readExperienceTransfer(env,uid),memory=mercenaryTransferState(record.state,code);
  const before=transferRecordGuard(record);
  record.state.revision++;
  record.state.mercenaries[code]={...memory,bankedXp:0,resetRevision:revision+1};
  return [...guard(db,before.sql,before.values),
    p(db,'UPDATE user_mercenary_levels_v1 SET level=1,experience=0,breakthrough_mask=0,revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND mercenary_code=?',uid,code),
    p(db,'INSERT INTO app_meta(key,value,updated_at) VALUES(?,?,CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at',record.key,JSON.stringify(record.state))];
}

export async function executeEvolutionCraft(env,user,body,{now=Date.now,randomInt=mercenaryRandomInt}={}){
  const db=env.DB,uid=user.id,{recipeId,requestId}=body;
  if(!Number.isSafeInteger(recipeId)||recipeId<1||(body.attempts??1)!==1||(body.paymentType??'BOTH')!=='BOTH')throw fail('진화 용병 하나를 선택해 1회 제작하세요.');
  const operation=await runJointOperation(env,user,{requestId,kind:KIND,input:{recipeId},prepare:async()=>{
    const at=now();
    if(at<C.opensAt)throw fail('11월 30일 0시(한국시간)부터 제작할 수 있습니다.');
    const row=await p(db,'SELECT code FROM workshop_recipes_v1668 WHERE id=?',recipeId).first(),recipe=evolutionRecipe(row?.code);
    if(!recipe)throw fail('진화 용병 제작식을 선택하세요.');
    const definition=mercenaryCraftDefinition(recipe.recipeCode);
    const [config,enabled,progress,{inputs},funds]=await Promise.all([
      readMercenaryCraft(env,definition),p(db,'SELECT 1 WHERE '+recipePredicate,...recipeArgs(recipeId,recipe)).first(),
      readProgress(db,uid),readInputs(env,uid,[recipe]),p(db,fundsSql,C.energyCode,uid).first()
    ]);
    if(!enabled||!config.value||!config.policy.isActive||!config.policy.isPublic)throw fail('현재 이 용병의 제작이 잠겨 있습니다.');
    requireAvailable(progress,recipe.recipeCode,at);
    const card=inputs[recipe.inputCode];
    if(card?.level!==C.level||card.duplicates<1)throw fail(`21레벨 ${recipe.inputName} 1장과 같은 용병의 1레벨 중복카드 1장이 필요합니다.`);
    if(card.blockedReason)throw fail(card.blockedReason);
    requireFunds(funds);
    const guaranteed=progress.failures===C.pityAfter,roll=guaranteed?null:randomInt(10000);
    if(!guaranteed&&(!Number.isInteger(roll)||roll<0||roll>=10000))throw fail('제작 확률을 판정할 수 없습니다.');
    return {recipeCode:recipe.recipeCode,total:card.total,revision:card.revision,storedLevel:card.storedLevel,configRaw:config.value,
      progressRaw:progress.raw,failures:progress.failures,guaranteed,success:guaranteed||roll<C.successRate*100,roll};
  },statements:async plan=>{
    const r=mercenaryCraftDefinition(plan.recipeCode),code=r.inputCode;
    const [progress,config,{inputs,removal},funds]=await Promise.all([
      readProgress(db,uid),readMercenaryCraft(env,r),readInputs(env,uid,[r]),p(db,fundsSql,C.energyCode,uid).first()
    ]);
    const card=inputs[code];
    if(progress.raw!==plan.progressRaw||config.value!==plan.configRaw||card?.total!==plan.total||card.revision!==plan.revision||card.level!==C.level||card.blockedReason)throw fail('제작 조건 또는 보유 상태가 변경되었습니다. 다시 확인하세요.',true);
    requireFunds(funds,true);
    const at=now();
    requireAvailable(progress,r.recipeCode,at);
    const {success,guaranteed}=plan,remaining=card.total-(success?2:1);
    const continuing=!success&&progress.retryRecipeCode===r.recipeCode&&at<progress.nextAvailableAt;
    const next={failures:success?0:plan.failures+1,retryRecipeCode:success?null:r.recipeCode,
      nextAvailableAt:continuing?progress.nextAvailableAt:at+C.cooldownMs};
    const result={ok:true,requestId,recipeId,recipeName:r.name,category:'MERCENARY_CRAFT',evolutionCraft:true,success,guaranteed,
      attempts:1,successCount:Number(success),failureCount:Number(!success),successRate:C.successRate,effectiveSuccessRate:guaranteed?100:C.successRate,
      input:{code,name:r.inputName,level:C.level,preserved:!success},consumed:[{code,quantity:success?2:1},{code:C.energyCode,quantity:C.energyQuantity}],
      coinSpent:C.coinCost,masterStarSpent:C.masterStarCost,pity:{failures:next.failures,pityAfter:C.pityAfter,guaranteed:next.failures===C.pityAfter},
      nextAvailableAt:next.nextAvailableAt,output:success?{type:'MERCENARY',ref:r.code,name:r.art.name,image:r.art.sourceArt,rarity:'SSS LIMITED',quantity:1}:null};
    const list=[];
    // The joint transaction already locks the account. Lock material rows as well for other inventory writers.
    if(db.dialect==='postgres')list.push(
      p(db,'SELECT key FROM app_meta WHERE key=? FOR SHARE',r.key),
      p(db,'SELECT id FROM workshop_recipes_v1668 WHERE id=? FOR SHARE',recipeId),
      p(db,'SELECT item_code FROM cnine_user_inventory WHERE user_id=? AND item_code IN (?,?) ORDER BY item_code FOR UPDATE',uid,C.energyCode,'MASTER_STAR'),
      p(db,'SELECT mercenary_code FROM user_mercenary_cards_v1 WHERE user_id=? AND mercenary_code IN (?,?) ORDER BY mercenary_code FOR UPDATE',uid,code,r.code),
      p(db,'SELECT mercenary_code FROM user_mercenary_levels_v1 WHERE user_id=? AND mercenary_code=? FOR UPDATE',uid,code));
    list.push(...guard(db,recipePredicate,recipeArgs(recipeId,r)),
      ...guard(db,'EXISTS(SELECT 1 FROM app_meta WHERE key=? AND value=?)',[r.key,plan.configRaw]),
      ...guard(db,progress.raw===null?'NOT EXISTS(SELECT 1 FROM app_meta WHERE key=?)':'EXISTS(SELECT 1 FROM app_meta WHERE key=? AND value=?)',progress.raw===null?[progress.key]:[progress.key,progress.raw]),
      ...guard(db,`EXISTS(SELECT 1 FROM user_mercenary_cards_v1 WHERE user_id=? AND mercenary_code=? AND total_copies=? AND duplicate_count=?)
        AND EXISTS(SELECT 1 FROM user_mercenary_levels_v1 WHERE user_id=? AND mercenary_code=? AND level=? AND experience=0 AND breakthrough_mask=15 AND revision=?)`,
        [uid,code,card.total,card.total-1,uid,code,plan.storedLevel,plan.revision]));
    if(removal)list.push(...mercenaryRemovalGuards(db,uid,removal));
    list.push(...paymentStatements(db,uid,requestId));
    if(remaining===0)list.push(p(db,'DELETE FROM user_mercenary_cards_v1 WHERE user_id=? AND mercenary_code=?',uid,code));
    else list.push(p(db,'UPDATE user_mercenary_cards_v1 SET total_copies=?,duplicate_count=? WHERE user_id=? AND mercenary_code=?',remaining,remaining-1,uid,code));
    if(success){
      const grant=crypto.randomUUID();
      list.push(...await resetConsumedGrowth(env,uid,code,card.revision),
        p(db,'INSERT INTO workshop_craft_guards_v1668(guard_id,user_id,recipe_id,verified) VALUES(?,?,?,1)',grant,uid,recipeId),
        ...mercenaryCraftGrantStatements(db,{userId:uid,requestId,guardId:grant},r),
        ...guard(db,'EXISTS(SELECT 1 FROM mercenary_card_acquisitions_v1 WHERE acquisition_id=? AND user_id=? AND mercenary_code=?)',[`${r.prefix}:${uid}:${requestId}`,uid,r.code]),
        p(db,'DELETE FROM workshop_craft_guards_v1668 WHERE guard_id=?',grant));
    }
    list.push(p(db,'INSERT INTO app_meta(key,value,updated_at) VALUES(?,?,CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at',progress.key,JSON.stringify(next)),
      p(db,"INSERT INTO workshop_craft_logs_v1668(request_id,user_id,recipe_id,recipe_name,category,output_type,output_ref,output_quantity,payment_type,coin_spent,master_star_spent,success) VALUES(?,?,?,?,'MERCENARY_CRAFT','MERCENARY',?,?,'BOTH',?,?,?)",requestId,uid,recipeId,r.name,r.code,Number(success),C.coinCost,C.masterStarCost,Number(success)),
      p(db,"INSERT INTO workshop_craft_receipts_v1668(request_id,user_id,recipe_id,payment_type,status,result_json) VALUES(?,?,?,'BOTH','COMPLETED',?)",requestId,uid,recipeId,JSON.stringify(result)));
    return list;
  }});
  const receipt=await p(db,"SELECT result_json FROM workshop_craft_receipts_v1668 WHERE user_id=? AND request_id=? AND recipe_id=? AND status='COMPLETED'",uid,requestId,recipeId).first();
  return {...JSON.parse(receipt.result_json),replayed:operation.replayed};
}
