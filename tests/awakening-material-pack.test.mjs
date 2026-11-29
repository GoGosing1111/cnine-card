import test from 'node:test';
import assert from 'node:assert/strict';
import {choiceFixture} from './helpers/inventory-choice-fixture.mjs';
import {AWAKENING_MATERIAL_PACK as pack} from '../shared/awakening-material-pack-v1.mjs';
import {EVOLUTION_RECIPES} from '../shared/mercenary-evolution-craft-v1.mjs';
import {ensureAwakeningMaterialPackCatalog,grantAwakeningMaterialPack} from '../functions/_awakening_material_pack.js';
import {ensureLimitedPackSchema} from '../functions/_mercenary_limited_pack.js';
import {readJokroPackOwners} from '../functions/_mercenary_jokro_access.js';
import {readJinmuPackOwners} from '../functions/_mercenary_jinmu_access.js';
import {mercenaryFormationOptions} from '../functions/_mercenary_account.js';
import {evolutionCraftAccountState} from '../functions/_workshop_evolution.js';

const codes=['V-979','V-989','V-999'];
const use=targetCode=>({requestId:crypto.randomUUID(),targetCode});
for(const postgres of [false,true]){
  test('각성 재료 팩 선택·중복 카드·실패 복구 · '+(postgres?'PostgreSQL':'SQLite'),async t=>{
    const f=await choiceFixture(t,postgres);
    await ensureLimitedPackSchema(f.env);
    const options=()=>f.call(pack,'options');
    const open=body=>f.call(pack,'use',body);
    const copies=async code=>{
      const row=await f.p('SELECT total_copies,duplicate_count FROM user_mercenary_cards_v1 WHERE user_id=7 AND mercenary_code=?',code).first();
      return [Number(row?.total_copies||0),Number(row?.duplicate_count||0)];
    };
    const first=await options();
    assert.equal(first.status,200);
    assert.equal(first.body.item.name,'각성 재료 팩');
    assert.equal(first.body.quantity,0);
    assert.deepEqual(first.body.choices.map(c=>c.code),codes);
    assert.deepEqual(new Set(codes),new Set(EVOLUTION_RECIPES.map(r=>r.inputCode)));
    assert.equal((await open(use(codes[0]))).status,409);
    const grant={userId:7,amount:4,requestId:crypto.randomUUID()};
    assert.equal((await grantAwakeningMaterialPack(f.env,{id:8},grant)).replayed,false);
    assert.equal((await grantAwakeningMaterialPack(f.env,{id:8},grant)).replayed,true);
    await options(); // Viewing and closing the choice dialog cannot debit a pack.
    for(const body of [use(undefined),use('V-959'),use('V-968'),use('V-966'),{...use(codes[0]),count:3}]){
      assert.equal((await open(body)).status,400);
    }
    assert.equal(await f.qty(pack),4);

    const jokro=use(codes[0]);
    f.fail('INSERT INTO mercenary_card_acquisitions_v1');
    assert.equal((await open(jokro)).status,503);
    f.fail('');
    assert.equal(await f.qty(pack),4);
    assert.deepEqual(await copies(codes[0]),[0,0]);
    assert.equal((await options()).body.pendingRequestId,jokro.requestId);
    assert.equal((await open(use(codes[1]))).status,409);
    const results=await Promise.all([open(jokro),open(jokro)]);
    for(const r of results){assert.equal(r.status,200,JSON.stringify(r));assert.equal(r.body.consumed,1);assert.equal(r.body.reward.quantity,1);}
    assert.deepEqual(results.map(r=>r.body.replayed),[false,true]);
    assert.equal((await open({...jokro,targetCode:codes[1]})).status,409);
    assert.equal((await f.call(pack,'receipt',null,{userId:8,receiptId:jokro.requestId})).status,404);
    assert.equal((await f.call(pack,'receipt',null,{receiptId:jokro.requestId})).body.reward.code,codes[0]);
    assert.deepEqual(await copies(codes[0]),[1,0]);
    assert.deepEqual(await copies(codes[1]),[0,0]);
    assert.deepEqual(await copies(codes[2]),[2,1]);
    assert.deepEqual([...await readJokroPackOwners(f.env,[7,8])],[7]);
    assert.deepEqual([...await readJinmuPackOwners(f.env,[7,8])],[]);
    const growth=()=>f.p('SELECT level,experience,breakthrough_mask,revision FROM user_mercenary_levels_v1 WHERE user_id=7 AND mercenary_code=?',codes[2]).first();
    const before=await growth();
    const jinmu=use(codes[1]);
    assert.equal((await open(jinmu)).body.reward.code,codes[1]);
    assert.equal((await open(use(codes[2]))).body.reward.code,codes[2]);
    assert.deepEqual(await copies(codes[1]),[1,0]);
    assert.deepEqual(await copies(codes[2]),[3,2]);
    assert.deepEqual(await growth(),before);
    assert.deepEqual([...await readJinmuPackOwners(f.env,[7,8])],[7]);
    const formation=await mercenaryFormationOptions(f.env,{id:7});
    assert(codes.every(code=>formation.some(card=>card.id===code)));
    const recipes=EVOLUTION_RECIPES.map(r=>({code:r.recipeCode,is_active:1,is_public:1}));
    const state=await evolutionCraftAccountState(f.env,{id:7},recipes);
    assert.equal(state.inputs[codes[2]].duplicates,2);
    assert.equal(state.inputs[codes[2]].level,21);
    assert.equal(state.inputs[codes[2]].blockedReason,'');
    assert.equal(await f.qty(pack),1);
    const race=await Promise.all([open(use(codes[0])),open(use(codes[1]))]);
    assert.deepEqual(race.map(r=>r.status),[200,409]);
    assert.equal(await f.qty(pack),0);
    assert.deepEqual(await copies(codes[0]),[2,1]);
    assert.deepEqual(await copies(codes[1]),[1,0]);
    const count=async(sql,...args)=>Number((await f.p(sql,...args).first()).n);
    assert.equal(await count('SELECT COUNT(*) AS n FROM mercenary_card_acquisitions_v1 WHERE user_id=7'),4);
    assert.equal(await count('SELECT COUNT(*) AS n FROM inventory_logs WHERE item_code=? AND change_amount=-1',pack.code),4);
    assert.equal(await count('SELECT COUNT(*) AS n FROM mercenary_limited_issues_v1'),0);
    await f.p("UPDATE joint_operations_v1 SET status='CANCELLED' WHERE request_id=?",jinmu.requestId).run();
    assert.deepEqual([...await readJinmuPackOwners(f.env,[7])],[]);
    await f.p('UPDATE inventory_items SET is_active=0 WHERE code=?',pack.code).run();
    await ensureAwakeningMaterialPackCatalog(f.env);
    assert.equal((await options()).body.enabled,false);
  });
}
