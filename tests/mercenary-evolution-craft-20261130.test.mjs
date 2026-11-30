import test from 'node:test';
import {evolutionFixture as fixture,user,raw} from './helpers/mercenary-evolution-craft-fixture.mjs';
import assert from 'node:assert/strict';
import {saveMercenaryCraft,decorateMercenaryCraft} from '../functions/_mercenary_craft.js';
import {EVOLUTION_CRAFT as C,EVOLUTION_RECIPES} from '../shared/mercenary-evolution-craft-v1.mjs';
import {mercenaryCraftDefinition,validateMercenaryCraft} from '../shared/mercenary-craft-v1.mjs';
import {__workshopCraftTest,handleWorkshop} from '../functions/_workshop.js';
import {executeEvolutionCraft} from '../functions/_workshop_evolution.js';
import {auctionAssetBlocked} from '../functions/_auction_user_policy.js';
import {auctionAssetDebit,mercenaryRemovalGuards,readMercenaryRemovalState} from '../functions/_auction_user_assets.js';
import {equipmentSlots} from '../functions/_mercenary_equipment_model.js';
import {registerEvolutionRecipes,updateEvolutionRetryDescriptions,updateEvolutionStarCost,verifyEvolutionRecipes} from '../scripts/ops/mercenary-evolution-craft-20261130.mjs';
import {userAuctionFixture} from './helpers/auction-user-fixture-20261103.mjs';
import {createUserAuctionService} from '../functions/_auction_user_service.js';
import {handleMercenaryCodex,mercenaryCodexDocument} from '../functions/_mercenary_codex.js';
import {MERCENARY_CMS_SEED} from '../functions/_mercenary_cms_seed.js';
import {validateCatalog} from '../mercenary-codex/model.mjs';

const [heukmu,king,jokro]=EVOLUTION_RECIPES;

test('public codex validates the scheduled and open craft-only cards with packs disabled',()=>{
  const row={payload_json:JSON.stringify(MERCENARY_CMS_SEED.document),revision:1,updated_at:'2026-11-29'};
  for(const i of EVOLUTION_RECIPES.keys())row['evolution_'+i]=JSON.stringify({isPublic:true,isActive:true});
  for(const instant of [C.opensAt-1,C.opensAt]){
    const doc=validateCatalog(mercenaryCodexDocument(row,instant));
    for(const r of EVOLUTION_RECIPES){
      const card=doc.cards.find(c=>c.code===r.code);
      assert.equal(card.acquisition,'CRAFT_ONLY');assert.equal(card.craftAcquisitionEnabled,instant>=C.opensAt);
      assert.equal(card.packAcquisitionEnabled,false);assert.match(card.acquisitionDescription,/경매장 등록 불가/);
      assert.match(card.acquisitionDescription,/마스터의 별 100억 개/);
    }
  }
});

test('public endpoint serves cached codex clients and opts updated clients into craft-only acquisition',async()=>{
  const row={payload_json:JSON.stringify(MERCENARY_CMS_SEED.document),revision:1,updated_at:'2026-11-29'};
  for(const i of EVOLUTION_RECIPES.keys())row['evolution_'+i]=JSON.stringify({isPublic:true,isActive:true});
  const env={DB:{prepare:()=>({first:async()=>row})}},deps={json:body=>body};
  for(const query of ['','?evolutionCraft=1']){
    const request=new Request('https://example.test/api/mercenary-codex'+query);
    const doc=validateCatalog(await handleMercenaryCodex({path:'mercenary-codex',request,env,deps}));
    for(const recipe of EVOLUTION_RECIPES){
      const card=doc.cards.find(c=>c.code===recipe.code);
      assert.equal(card.workshopRecipe,recipe.recipeCode);
      assert.equal(card.acquisition,query?'CRAFT_ONLY':'LOCKED');
      assert.equal(card.releaseStatus,query?'CRAFT_ONLY_RELEASED':'BATTLE_RELEASED_ACQUISITION_LOCKED');
      assert.equal(card.packAcquisitionEnabled,false);
      if(!query){assert.equal(card.acquisitionEnabled,false);assert.equal(card.craftAcquisitionEnabled,false);}
    }
  }
});

test('seller host rejects every bound output even if offered through an older catalog',async t=>{
  const f=await userAuctionFixture(t);
  const catalog=async()=>EVOLUTION_RECIPES.map(r=>({kind:'MERCENARY',ref:r.code,quantity:2,tradeable:true}));
  const service=createUserAuctionService(f.env,{catalog,now:f.now});
  for(const r of EVOLUTION_RECIPES)await assert.rejects(service.host(f.user(1),{kind:'MERCENARY',ref:r.code,quantity:1,startPrice:1,requestId:f.requestId()}),/등록할 수 없는/);
  assert.equal(f.row('SELECT COUNT(*) n FROM auction_user_lots_v1').n,0);
  assert.equal(f.row("SELECT quantity FROM cnine_user_inventory WHERE user_id=1 AND item_code='AUCTION_HOST_TICKET'").quantity,10);
});

for(const postgres of [false,true])test(`${postgres?'PostgreSQL':'SQLite'} midnight, shared cooldown, ten losses across recipes, guaranteed eleventh and exact costs`,async t=>{
  const f=await fixture(t,postgres);
  const recipes=await decorateMercenaryCraft(f.env,[]);
  assert.deepEqual(recipes.filter(r=>r.craftScope==='EVOLUTION').map(r=>[r.output_ref,r.evolutionInput.code]),EVOLUTION_RECIPES.map(r=>[r.code,r.inputCode]));
  f.time(C.opensAt-1);
  await assert.rejects(f.craft(heukmu,'early'),/11월 30일/);
  assert.equal(await f.coin(2),C.coinCost+17);
  for(let i=0;i<10;i++){
    const r=EVOLUTION_RECIPES[i%3],at=C.opensAt+i*C.cooldownMs;
    await f.fund();await f.p('UPDATE user_mercenary_cards_v1 SET total_copies=3,duplicate_count=2 WHERE user_id=2 AND mercenary_code=?',r.inputCode).run();
    f.time(at);
    const receipt=await f.craft(r,'loss-'+i,()=>1000);
    assert.equal(receipt.success,false);assert.equal(receipt.input.preserved,true);
    assert.equal(receipt.masterStarSpent,10_000_000_000);
    assert.equal(receipt.pity.failures,i+1);assert.equal(receipt.nextAvailableAt,at+C.cooldownMs);
    assert.equal(await f.cards(r.inputCode),2);assert.equal(Number((await f.growth(r.inputCode)).revision),22);
    assert.equal(await f.coin(2),17);
    const remaining=(await f.p("SELECT quantity,unseen_quantity FROM cnine_user_inventory WHERE user_id=2 AND item_code IN ('MASTER_STAR','ARDEN_ENERGY')").all()).results;
    assert(remaining.every(item=>Number(item.quantity)===3&&Number(item.unseen_quantity)===3));
    assert.equal((await f.craft(r,'loss-'+i,()=>{throw Error('reroll');})).replayed,true);
    const next=EVOLUTION_RECIPES[(i+1)%3];
    f.time(at+C.cooldownMs-1);await assert.rejects(f.craft(next,'wait-'+i),/4주/);
  }
  assert.equal((await f.account()).failures,10);assert.equal((await f.account(8)).failures,0);
  const beforeRemainder=await f.cards(king.inputCode);
  await f.fund();f.time(C.opensAt+10*C.cooldownMs);
  const guaranteed=await f.craft(king,'eleventh',()=>{throw Error('guaranteed rolls are forbidden');});
  assert.equal(guaranteed.guaranteed,true);assert.equal(guaranteed.success,true);assert.equal(guaranteed.pity.failures,0);
  assert.equal(guaranteed.masterStarSpent,10_000_000_000);
  assert.equal(guaranteed.output.ref,king.code);assert.equal(await f.cards(king.code),1);assert.equal(await f.cards(king.inputCode),beforeRemainder-2);
  assert.equal(Number((await f.growth(king.inputCode)).level),1);assert.equal(Number((await f.growth(king.inputCode)).revision),23);
  assert.equal((await f.craft(king,'eleventh')).replayed,true);
  await assert.rejects(f.craft(heukmu,'after-success'),/4주/);
  assert.equal((await f.craft(king,'other-account',()=>999,8)).success,true);
  const log=await f.p('SELECT COUNT(*) n,SUM(success) successes FROM workshop_craft_logs_v1668 WHERE user_id=2').first();
  assert.deepEqual([Number(log.n),Number(log.successes)],[11,1]);
});

for(const postgres of [false,true])test(`${postgres?'PostgreSQL':'SQLite'} same-recipe retries reach pity immediately, including accounts with an old failure`,async t=>{
  const f=await fixture(t,postgres);
  let start=C.opensAt;
  for(const r of EVOLUTION_RECIPES){
    const other=EVOLUTION_RECIPES.find(other=>other!==r);
    await f.p('UPDATE user_mercenary_cards_v1 SET total_copies=12,duplicate_count=11 WHERE user_id=2 AND mercenary_code=?',r.inputCode).run();
    for(let i=1;i<=10;i++){
      const id=r.code+'-retry-'+i;
      f.time(start+i);await f.fund();
      const result=await f.craft(r,id,()=>9999);
      assert.equal(result.success,false);assert.equal(result.pity.failures,i);
      assert.equal(result.nextAvailableAt,start+1+C.cooldownMs);
      if(i===1){
        // The launch version saved the counter and deadline without the chosen recipe.
        await f.p('UPDATE app_meta SET value=? WHERE key=?',JSON.stringify({failures:i,nextAvailableAt:result.nextAvailableAt}),'workshop_mercenary_evolution_v1:2').run();
      }
      const progress=await f.account();
      assert.equal(progress.retryRecipeCode,r.recipeCode);assert.equal(progress.failures,i);
      assert.equal((await f.craft(r,id,()=>{throw Error('duplicate roll');})).replayed,true);
      await assert.rejects(f.craft(other,id+'-switch'),/4주/);
      assert.equal(await f.cards(r.inputCode),12-i);
      assert.equal(await f.coin(2),17);
    }
    assert.equal((await f.account()).guaranteed,true);
    f.time(start+11);await f.fund();
    const win=await f.craft(r,r.code+'-pity',()=>{throw Error('pity rerolled');});
    assert.equal(win.guaranteed,true);assert.equal(win.output.ref,r.code);assert.equal(win.pity.failures,0);
    assert.equal(win.nextAvailableAt,start+11+C.cooldownMs);
    assert.equal((await f.account()).retryRecipeCode,null);
    assert.equal(await f.cards(r.code),1);
    f.time(win.nextAvailableAt-1);
    for(const choice of EVOLUTION_RECIPES)await assert.rejects(f.craft(choice,r.code+'-blocked-'+choice.code),/4주/);
    start=win.nextAvailableAt;
  }
});

for(const postgres of [false,true])test(`${postgres?'PostgreSQL':'SQLite'}: the last evolution copies check actual equipment in both modes`,async t=>{
  const f=await fixture(t,postgres),code=jokro.inputCode;
  await f.p('UPDATE user_mercenary_cards_v1 SET total_copies=2,duplicate_count=1 WHERE user_id=2 AND mercenary_code=?',code).run();
  const oldId='3410493654',replacement='3410493655',key='mercenary_equipment_v2:2';
  const loadout=(pve,pvp)=>({schemaVersion:2,revision:7,loadouts:{[code]:{PVE:{...equipmentSlots(),WEAPON:pve},PVP:{...equipmentSlots(),WEAPON:pvp}}}});
  const block=async()=>(await f.account()).inputs[code].blockedReason;
  await f.p("INSERT INTO user_equipment_instances(id,user_id,equipment_id,source_type) VALUES(?,2,101,'QA')",replacement).run();
  for(const [pve,pvp] of [[oldId,replacement],[replacement,oldId]]){
    await f.setting(key,loadout(pve,pvp));
    assert.match(await block(),/장비/);
    await assert.rejects(f.craft(jokro,'wearing-'+pve,()=>{throw Error('unexpected roll');}),/장비/);
  }
  await f.setting(key,loadout(oldId,oldId));
  assert.equal(await block(),'');
  const snapshot=await readMercenaryRemovalState(f.DB,2,[code]);
  await f.p("INSERT INTO user_equipment_instances(id,user_id,equipment_id,source_type) VALUES(?,2,101,'QA')",oldId).run();
  await assert.rejects(f.DB.batch(mercenaryRemovalGuards(f.DB,2,snapshot)));
  await f.p('UPDATE user_equipment_instances SET user_id=8 WHERE id=?',oldId).run();
  assert.equal(await block(),'');
  const win=await f.craft(jokro,'old-weapon',()=>0);
  assert.equal(win.output.ref,jokro.code);
  assert.equal((await f.craft(jokro,'old-weapon')).replayed,true);
});

test('level, matching duplicate, individual costs, active config, single attempt and normal workshop routing',async t=>{
  const f=await fixture(t);
  await f.p('UPDATE user_mercenary_levels_v1 SET breakthrough_mask=7 WHERE user_id=2 AND mercenary_code=?',king.inputCode).run();
  await assert.rejects(f.craft(king,'level20'),/21레벨/);
  await f.p('UPDATE user_mercenary_levels_v1 SET breakthrough_mask=15 WHERE user_id=2 AND mercenary_code=?',king.inputCode).run();
  await f.p('UPDATE user_mercenary_cards_v1 SET total_copies=1,duplicate_count=0 WHERE user_id=2 AND mercenary_code=?',king.inputCode).run();
  await assert.rejects(f.craft(king,'wrong-duplicate'),/중복카드/);
  await f.p('UPDATE user_mercenary_cards_v1 SET total_copies=2,duplicate_count=1 WHERE user_id=2 AND mercenary_code=?',king.inputCode).run();
  for(const [code,cost] of [['COIN',C.coinCost],['MASTER_STAR',C.masterStarCost],[C.energyCode,C.energyQuantity]]){
    await f.fund();
    if(code==='COIN')await f.p('UPDATE users SET coin=? WHERE id=2',cost-1).run();
    else await f.p('UPDATE cnine_user_inventory SET quantity=? WHERE user_id=2 AND item_code=?',cost-1,code).run();
    await assert.rejects(f.craft(king,'insufficient-'+code),/마스터의 별 100억/);
  }
  await assert.rejects(f.craft(king,'bulk',()=>0,2,{attempts:2}),/1회/);
  await assert.rejects(__workshopCraftTest.craft(f.env,user,{recipeId:f.ids[king.code],requestId:'qa-other-workshop-route'}),/전용/);
  await f.fund();await f.p('INSERT INTO user_mercenary_loadout_v1(user_id,mercenary_code) VALUES(2,?)',king.inputCode).run();
  await assert.rejects(f.craft(king,'deployed',()=>{throw Error('must check before rolling');}),/편성/);
  await f.p('DELETE FROM user_mercenary_loadout_v1 WHERE user_id=2').run();
  await saveMercenaryCraft(f.env,user,{...raw(king),craftRevision:1,isActive:false});
  await assert.rejects(f.craft(king,'disabled'),/잠겨/);
  await assert.rejects(async()=>validateMercenaryCraft({...raw(king),successRate:100},mercenaryCraftDefinition(king.recipeCode)),/고정/);
  assert.equal((await f.account()).failures,0);assert.equal(await f.coin(2),C.coinCost+17);
});

test('rolled-back grant, replay after a lost reply, racing choices and untouched unrelated growth',async t=>{
  const f=await fixture(t);
  const old=await f.growth(jokro.inputCode);
  await f.setting('mercenary_experience_transfer_v1:2',{version:'mercenary-experience-transfer-20261025-v1',revision:1,potions:[],mercenaries:{[king.inputCode]:{used:true,bankedXp:120,resetRevision:0}}});
  f.fail('INSERT INTO workshop_craft_receipts_v1668');
  await assert.rejects(f.craft(king,'recover',()=>0),/INJECTED/);
  assert.equal(await f.coin(2),C.coinCost+17);assert.equal(await f.cards(king.code),0);assert.equal(await f.cards(king.inputCode),3);
  assert.equal((await f.account()).nextAvailableAt,C.opensAt);
  f.fail('');f.time(C.opensAt+8000);f.DB.afterCommit=()=>{throw Error('ACK_LOST');};
  const receipt=await f.craft(king,'recover',()=>{throw Error('reroll');});
  f.DB.afterCommit=null;assert.equal(receipt.nextAvailableAt,C.opensAt+8000+C.cooldownMs);
  assert.equal(await f.cards(king.inputCode),1);assert.deepEqual(await f.growth(jokro.inputCode),old);
  const memory=JSON.parse((await f.p("SELECT value FROM app_meta WHERE key='mercenary_experience_transfer_v1:2'").first()).value).mercenaries[king.inputCode];
  assert.deepEqual(memory,{used:true,bankedXp:0,resetRevision:23});
  assert.equal((await f.craft(king,'recover')).replayed,true);
  await f.fund();f.time(receipt.nextAvailableAt);
  const race=await Promise.allSettled([f.craft(heukmu,'race-1',()=>0),f.craft(jokro,'race-2',()=>0)]);
  assert.equal(race.filter(r=>r.status==='fulfilled').length,1);assert.equal(await f.coin(2),17);
});

test('auction permanently excludes only the three outputs, and scheduled registration is atomic and repeatable',async t=>{
  const f=await fixture(t,true,{register:false});
  for(const r of EVOLUTION_RECIPES){
    const asset={kind:'MERCENARY',ref:r.code,tradeable:true};
    assert.equal(auctionAssetBlocked({blockedAssets:[]},asset),true);
    await assert.rejects(auctionAssetDebit(f.env,2,asset,1,'qa'),/경매/);
    assert.equal(auctionAssetBlocked({blockedAssets:[]},{...asset,ref:r.inputCode}),false);
  }
  await f.pg.exec("ALTER TABLE users ADD COLUMN status TEXT DEFAULT 'ACTIVE'");
  const releaseCommit='a'.repeat(40);
  assert.equal((await registerEvolutionRecipes(f.pg,{releaseCommit})).committed,false);
  assert.equal((await f.pg.query("SELECT id FROM workshop_recipes_v1668 WHERE code='WORKSHOP_HEUKMU'")).rows.length,0);
  assert.equal((await registerEvolutionRecipes(f.pg,{releaseCommit,commit:true})).recipes.length,3);
  assert.equal((await verifyEvolutionRecipes(f.pg)).length,3);assert.equal((await registerEvolutionRecipes(f.pg,{releaseCommit,commit:true})).replayed,true);
});

test('all three saved launch prices migrate together and a replay preserves the revised policies',async t=>{
  const f=await fixture(t,true,{register:false}),releaseCommit='b'.repeat(40);
  await f.pg.exec("ALTER TABLE users ADD COLUMN status TEXT DEFAULT 'ACTIVE'");
  const initial=await registerEvolutionRecipes(f.pg,{releaseCommit,commit:true});
  const ids=initial.recipes.map(r=>r.id);
  for(const r of EVOLUTION_RECIPES){
    const d=mercenaryCraftDefinition(r.recipeCode);
    const meta=(await f.pg.query('SELECT value FROM app_meta WHERE key=$1',[d.key])).rows[0];
    const saved={...JSON.parse(meta.value),masterStarCost:15_000_000_000};
    await f.pg.query('UPDATE app_meta SET value=$1 WHERE key=$2',[JSON.stringify(saved),d.key]);
    await f.pg.query('UPDATE workshop_recipes_v1668 SET master_star_cost=$1,description=$2 WHERE code=$3',[saved.masterStarCost,d.description.replace('100억','150억'),r.recipeCode]);
  }
  const readPrices=async()=>(await f.pg.query('SELECT master_star_cost FROM workshop_recipes_v1668 WHERE id=ANY($1::bigint[]) ORDER BY id',[ids])).rows.map(r=>Number(r.master_star_cost));
  const visible=(await decorateMercenaryCraft(f.env,[])).filter(r=>r.craftScope==='EVOLUTION');
  assert.deepEqual(visible.map(r=>r.master_star_cost),Array(3).fill(10_000_000_000));
  await assert.rejects(executeEvolutionCraft(f.env,user,{recipeId:ids[0],requestId:'qa-evolution-legacy-price'},{now:()=>C.opensAt}),/잠겨/);
  assert.equal(await f.coin(user.id),C.coinCost+17);
  assert.equal((await updateEvolutionStarCost(f.pg,{releaseCommit})).committed,false);
  assert.deepEqual(await readPrices(),Array(3).fill(15_000_000_000));
  const result=await updateEvolutionStarCost(f.pg,{releaseCommit,commit:true});
  assert.deepEqual(result.recipes.map(r=>r.id),ids);
  assert.deepEqual(await readPrices(),Array(3).fill(10_000_000_000));
  assert.equal((await updateEvolutionStarCost(f.pg,{releaseCommit,commit:true})).auditId,result.auditId);
  assert.equal((await verifyEvolutionRecipes(f.pg)).length,3);
  const updated=(await decorateMercenaryCraft(f.env,[])).filter(r=>r.craftScope==='EVOLUTION');
  assert.deepEqual(updated.map(r=>r.craftRevision),[2,2,2]);
  const oldText='세 제작식 공통 4주에 1회';
  await f.pg.query('UPDATE workshop_recipes_v1668 SET description=$1 WHERE id=ANY($2::bigint[])',[oldText,ids]);
  assert.equal((await updateEvolutionRetryDescriptions(f.pg,{releaseCommit})).committed,false);
  assert.equal((await f.pg.query('SELECT description FROM workshop_recipes_v1668 WHERE id=$1',[ids[0]])).rows[0].description,oldText);
  const descriptions=await updateEvolutionRetryDescriptions(f.pg,{releaseCommit,commit:true});
  assert.equal((await updateEvolutionRetryDescriptions(f.pg,{releaseCommit,commit:true})).auditId,descriptions.auditId);
  assert.equal((await verifyEvolutionRecipes(f.pg)).length,3);
});

test('authenticated workshop route uses the shared account lock and returns refreshed state',async t=>{
  const f=await fixture(t);t.mock.method(Date,'now',()=>C.opensAt);
  const call=(authorization,deps=f.deps)=>handleWorkshop({env:f.env,deps,path:'workshop/evolution-craft',request:new Request('https://local/api/workshop/evolution-craft',{
    method:'POST',headers:{origin:'https://local','content-type':'application/json',authorization},body:JSON.stringify({recipeId:f.ids[king.code],requestId:'qa-evolution-route-result',paymentType:'BOTH',attempts:1})})});
  assert.equal((await call('')).status,401);
  assert.equal((await call('Bearer local-account-8',{...f.deps,withUserMutationLock:null})).status,503);
  const response=await call('Bearer local-account-8');const payload=await response.json();assert.equal(response.status,200,JSON.stringify(payload.error));
  assert.equal(payload.state.evolutionCraft.nextAvailableAt,C.opensAt+C.cooldownMs);assert.equal(payload.state.wallet.coin,17);
  assert.equal(payload.state.evolutionCraft.retryRecipeCode,payload.success?null:king.recipeCode);
  assert.equal((await (await call('Bearer local-account-8')).json()).replayed,true);
});
