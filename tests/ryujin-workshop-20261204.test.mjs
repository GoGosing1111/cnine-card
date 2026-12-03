import test from 'node:test';
import assert from 'node:assert/strict';
import {equipmentFixture} from './helpers/workshop-equipment-fixture.mjs';
import {handleWorkshop} from '../functions/_workshop.js';
import {saveMercenaryCraft} from '../functions/_mercenary_craft.js';
import {mercenaryCraftDefinition,mercenaryCraftDraft,validateMercenaryCraft} from '../shared/mercenary-craft-v1.mjs';
import {RYUJIN_CRAFT as craft,RYUJIN_CODE} from '../shared/mercenary-ryujin-v1.mjs';
import {registerRyujinWorkshop,verifyRyujinWorkshop} from '../scripts/ops/ryujin-workshop-20261204.mjs';

const definition=mercenaryCraftDefinition(craft.recipeCode);
const prices=[['RYUJIN_MASK',1],['RYUJIN_NECKLACE',1],['RYUJIN_BOOTS',1],['ARDEN_ENERGY',50],['MASTER_STAR',20_000_000_000]];
const coinPrice=5_000_000_000_000_000;
const draft=()=>({...mercenaryCraftDraft(definition),isActive:true,isPublic:true});
async function addItems(f){
  for(const [code] of prices.slice(0,4))await f.p("INSERT INTO inventory_items(code,name,category) VALUES(?,?,'MATERIAL')",code,code).run();
}

test('the exact Ryujin costs and independent roll cannot be overridden by a workshop edit',()=>{
  const config=validateMercenaryCraft(draft(),definition);
  assert.equal(config.coinCost,coinPrice);assert.equal(config.masterStarCost,20_000_000_000);
  assert.equal(config.successRate,10);assert.equal(definition.limit,null);assert.equal(config.pityAfter,undefined);
  assert.deepEqual(config.materials.map(m=>[m.itemCode,m.quantity]),prices.slice(0,4));
  for(const change of [{successRate:11},{pityAfter:10},{coinCost:coinPrice-1},{masterStarCost:1},{materials:config.materials.slice(1)}])
    assert.throws(()=>validateMercenaryCraft({...config,...change},definition));
});

for(const postgres of [false,true])test(`public workshop charges both currencies and grants exactly once per successful Ryujin request (${postgres?'PostgreSQL':'SQLite'})`,async t=>{
  const f=await equipmentFixture(t,postgres);
  await addItems(f);
  await f.p('ALTER TABLE inventory_items ADD COLUMN updated_at TEXT').run();
  const recipeId=await saveMercenaryCraft(f.env,f.user,{code:craft.recipeCode,category:'MERCENARY_CRAFT',outputType:'MERCENARY',
    outputRef:RYUJIN_CODE,outputQuantity:1,paymentMode:'BOTH',craftRevision:0,...draft()});
  const call=async(requestId,extra={})=>{
    const path=requestId?'workshop/craft':'workshop';
    const request=new Request('http://fixture.test/api/'+path,requestId?{method:'POST',body:JSON.stringify({recipeId,requestId,paymentType:'BOTH',...extra})}:{});
    const response=await handleWorkshop({path,request,env:f.env,deps:{...f.deps,authenticate:async()=>({id:7,role:'USER'}),readBody:r=>r.json()}});
    return {status:response.status,body:await response.json()};
  };
  const fund=async()=>{
    await f.p('UPDATE users SET coin=? WHERE id=7',coinPrice+3).run();
    for(const [code,amount] of prices)await f.p(`INSERT INTO cnine_user_inventory(user_id,item_code,quantity,unseen_quantity) VALUES(7,?,?,?)
      ON CONFLICT(user_id,item_code) DO UPDATE SET quantity=excluded.quantity,unseen_quantity=excluded.unseen_quantity`,code,amount+3,amount+3).run();
  };
  const balances=()=>Promise.all([f.coin(),...prices.map(([code])=>f.quantity(code))]);
  const count=async(sql,...args)=>Number((await f.p(sql,...args).first()).n);
  const issued=()=>count('SELECT COUNT(*) AS n FROM mercenary_card_acquisitions_v1 WHERE user_id=7 AND mercenary_code=?',RYUJIN_CODE);
  const spent=[3,3,3,3,3,3];
  let roll=0.10;
  t.mock.method(Math,'random',()=>roll);
  const listed=(await call()).body.recipes.find(r=>r.code===craft.recipeCode);
  assert.equal(listed.id,recipeId);assert.equal(listed.is_active,1);assert.equal(listed.is_public,1);
  assert.equal(listed.craftStock.limit,null);assert.equal(listed.craftPityAfter,null);
  await fund();
  for(const [i,[code,amount]] of prices.entries()){
    await f.p('UPDATE cnine_user_inventory SET quantity=? WHERE user_id=7 AND item_code=?',amount-1,code).run();
    const before=await balances(),response=await call('missing-'+code);
    assert.equal(response.status,409);assert.match(response.body.error,/부족/);
    assert.deepEqual(await balances(),before,`missing input ${i} must not debit`);await fund();
  }
  await f.p('UPDATE users SET coin=? WHERE id=7',coinPrice-1).run();
  const before=await balances();assert.match((await call('missing-coin')).body.error,/코인이 부족/);assert.deepEqual(await balances(),before);
  await fund();
  const badPayment=await call('alternate-payment',{paymentType:'COIN'});assert.equal(badPayment.status,409);
  f.fail('INSERT INTO coin_logs');
  const failedTx=await call('abort-late');f.fail('');
  assert.equal(failedTx.status,409);assert.deepEqual(await balances(),[coinPrice+3,...prices.map(([,q])=>q+3)]);
  assert.equal(await issued(),0);
  for(let i=0;i<11;i++){
    if(i)await fund();
    const id='no-pity-'+i,result=await call(id);
    assert.equal(result.status,200,JSON.stringify(result.body.error));assert.equal(result.body.success,false);
    assert.equal(result.body.output,null);assert.equal(result.body.successRate,10);assert.equal(result.body.masterStarSpent,prices.at(-1)[1]);
    assert.equal(result.body.coinSpent,coinPrice);assert.deepEqual(await balances(),spent);
    if(i===10){roll=0;assert.equal((await call(id)).body.replayed,true);assert.deepEqual(await balances(),spent);}
  }
  assert.equal(await issued(),0);
  roll=0.09999;
  for(let i=1;i<=2;i++){
    await fund();const id='win-'+i,result=await call(id);
    assert.equal(result.status,200,JSON.stringify(result.body.error));assert.equal(result.body.success,true);
    assert.deepEqual([result.body.output.ref,result.body.output.quantity],[RYUJIN_CODE,1]);
    const replay=await call(id);assert.equal(replay.body.replayed,true);assert.equal(replay.body.success,true);assert.deepEqual(await balances(),spent);
    const owned=await f.p('SELECT total_copies,duplicate_count FROM user_mercenary_cards_v1 WHERE user_id=7 AND mercenary_code=?',RYUJIN_CODE).first();
    assert.deepEqual([Number(owned.total_copies),Number(owned.duplicate_count)],[i,i-1]);assert.equal(await issued(),i);
  }
  const logs=await count('SELECT COUNT(*) AS n FROM workshop_craft_logs_v1668 WHERE recipe_id=? AND coin_spent=? AND master_star_spent=?',recipeId,coinPrice,20_000_000_000);
  assert.equal(logs,13);
});

test('registration rehearsal rolls back and repeat publication is idempotent',async t=>{
  const f=await equipmentFixture(t,true);await addItems(f);
  await f.pg.exec("ALTER TABLE users ADD COLUMN status TEXT DEFAULT 'ACTIVE'");
  const options={releaseCommit:'a'.repeat(40)};
  const dry=await registerRyujinWorkshop(f.pg,options);assert.equal(dry.committed,false);
  assert.equal((await f.pg.query('SELECT id FROM workshop_recipes_v1668 WHERE code=$1',[craft.recipeCode])).rows.length,0);
  const live=await registerRyujinWorkshop(f.pg,{...options,commit:true});assert.equal(live.committed,true);
  assert.equal((await verifyRyujinWorkshop(f.pg)).recipeId,live.recipeId);
  const replay=await registerRyujinWorkshop(f.pg,{...options,commit:true});assert.equal(replay.replayed,true);assert.equal(replay.auditId,live.auditId);
  assert.equal((await f.pg.query("SELECT id FROM admin_logs WHERE action_type='RYUJIN_WORKSHOP_OPEN'")).rows.length,1);
});
