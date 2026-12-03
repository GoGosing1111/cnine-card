import test from 'node:test';
import assert from 'node:assert/strict';
import {choiceFixture} from './helpers/inventory-choice-fixture.mjs';
import {lootFixture} from './helpers/loot-shop-db.mjs';
import {MERCENARY_GENESIS_TIER10_CHOICE_BOX as box, MERCENARY_GENESIS_TIER10_BOX as randomBox} from '../shared/mercenary-unique-box-v1.mjs';
import {grantMercenaryEquipmentBox, openMercenaryEquipmentBox} from '../functions/_mercenary_unique_box.js';
import {auctionAssetDebit} from '../functions/_auction_user_assets.js';
import {handleInventoryChoice} from '../functions/_inventory_choice.js';
import {ascendantEquipmentFixture} from './helpers/ascendant-equipment-db.mjs';
import {mercenaryEquipmentState,saveMercenaryEquipment} from '../functions/_mercenary_equipment.js';
import {createLootProductDraft} from '../shared/loot-shop-policy-v1.mjs';
import * as loot from '../functions/_loot_shop.js';
import * as ranked from '../functions/_ranked_shop.js';

for (const postgres of [false,true]) {
  test('Genesis picks exactly the selected slot and resumes one purchase · '+(postgres?'PostgreSQL':'SQLite'), async t => {
    const f=await choiceFixture(t,postgres);
    const optionList=()=>f.call(box,'options');
    const use=body=>f.call(box,'use',body);
    const request=targetCode=>({requestId:crypto.randomUUID(),targetCode});
    await f.p("INSERT INTO app_meta(key,value) VALUES('mercenary_equipment_boxes_genesis_v1','1')").run();
    for (const [i,g] of box.equipment.entries()) {
      await f.p('INSERT INTO character_equipment_items(id,code,name,slot,rarity) VALUES(?,?,?,?,?)',
        1043+i,g.code,g.name,g.slot,g.rarity).run();
    }
    const {body:list,status}=await optionList();
    assert.equal(status,200);assert.equal(list.quantity,0);
    assert.equal(list.item.rarity,'UNIQUE');
    assert.deepEqual(list.choices.map(p=>p.slot),['WEAPON','TOP','BOTTOM','SHOES','ACCESSORY']);
    assert.ok(list.choices.every(p=>p.code==='MERC_ASC_10_'+p.slot&&p.tier===10&&p.level===0&&p.image&&!p.equipmentId));
    assert.equal((await use(request(list.choices[0].code))).status,409);
    const grantId=crypto.randomUUID();
    const grant=()=>grantMercenaryEquipmentBox(f.env,{id:8},{userId:7,amount:5,requestId:grantId},box);
    await grant();assert.equal((await grant()).replayed,true);
    await grantMercenaryEquipmentBox(f.env,{id:8},{userId:7,amount:1,requestId:crypto.randomUUID()},randomBox);
    await assert.rejects(openMercenaryEquipmentBox(f.env,{id:7},{requestId:crypto.randomUUID()},{box}),{code:'ITEM_CHOICE_REQUIRED'});
    const [weapon,top,bottom,shoes,accessory]=list.choices;
    for(const body of [request(),request('MERC_ASC_09_WEAPON'),request('MERC_UQ_13_WEAPON'),{...request(top.code),level:15}])
      assert.equal((await use(body)).status,400);
    await f.p('UPDATE character_equipment_items SET is_public=0 WHERE code=?',accessory.code).run();
    assert.equal((await optionList()).body.choices.length,4);
    assert.equal((await use(request(accessory.code))).status,409);
    await f.p('UPDATE character_equipment_items SET is_public=1 WHERE code=?',accessory.code).run();
    const first=request(top.code);
    f.fail('INSERT INTO user_equipment_instances');
    assert.equal((await use(first)).status,503);
    f.fail('');
    assert.equal(await f.qty(box),5);
    assert.equal((await optionList()).body.pendingRequestId,first.requestId);
    assert.equal((await f.call(box,'receipt',null,{receiptId:first.requestId})).body.input.targetCode,top.code);
    const result=await use(first);
    assert.equal(result.status,200);assert.deepEqual(result.body.reward,top);
    assert.equal((await use(first)).body.replayed,true);
    assert.equal((await use({...first,targetCode:weapon.code})).status,409);
    assert.equal((await f.call(box,'receipt',null,{receiptId:first.requestId,userId:8})).status,404);
    const firstInstance=await f.p('SELECT id FROM user_equipment_instances WHERE user_id=7 AND request_id=?',first.requestId).first();
    await assert.rejects(auctionAssetDebit(f.env,7,{kind:'EQUIPMENT',ref:String(firstInstance.id),tradeable:true},1,crypto.randomUUID()),{status:409});
    for(const piece of [weapon,bottom,shoes])assert.deepEqual((await use(request(piece.code))).body.reward,piece);
    const final=await Promise.all([use(request(accessory.code)),use(request(weapon.code))]);
    assert.deepEqual(final.map(r=>r.status),[200,409]);
    assert.equal(await f.qty(box),0);assert.equal(await f.qty(randomBox),1);
    const {results:pieces}=await f.p(`SELECT i.code,x.source_type,x.source_id,COALESCE(s.level,0) AS level
      FROM user_equipment_instances x JOIN character_equipment_items i ON i.id=x.equipment_id
      LEFT JOIN equipment_forge_states_v1 s ON s.instance_id=x.id WHERE x.user_id=7 ORDER BY x.id`).all();
    assert.deepEqual(pieces.map(p=>p.code),[top,weapon,bottom,shoes,accessory].map(p=>p.code));
    assert.ok(pieces.every(p=>p.source_type==='SUPPLY_BOX'&&p.source_id===box.code&&Number(p.level)===0));
    assert.equal(Number((await f.p('SELECT COUNT(*) n FROM inventory_logs WHERE user_id=7 AND item_code=? AND change_amount=-1',box.code).first()).n),5);
  });
}

test('both shop editors can register and sell the unopened choice item', async t => {
  const f=await lootFixture(t,{postgres:true});
  await f.p("INSERT INTO cnine_user_inventory(user_id,item_code,quantity,unseen_quantity) VALUES(?,'RANKED_COIN',100,0)",f.user.id).run();
  for(const shop of [loot,ranked]) {
    const {items}=await shop.lootShopCatalog(f.env);
    assert.deepEqual(items.find(i=>i.code===box.code),{code:box.code,name:box.name,rarity:box.rarity,image:box.image,category:'SUPPLY_BOX'});
    const {policy}=await shop.readLootShopPolicy(f.env);
    assert.ok(!policy.products.some(p=>p.items?.some(i=>i.code===box.code)));
    const product={...createLootProductDraft('ITEM_BUNDLE','genesis_choice'),name:box.name,image:'/'+box.image,price:1,
      accountLimit:1,enabled:true,items:[{code:box.code,quantity:1}]};
    await shop.saveLootShopPolicy(f.env,f.user,{...policy,salesEnabled:true,products:[...policy.products,product]});
    const purchase={productId:product.id,requestId:crypto.randomUUID(),quantity:1};
    await shop.purchaseLootProduct(f.env,f.user,purchase);
    assert.equal((await shop.purchaseLootProduct(f.env,f.user,purchase)).replayed,true);
  }
  assert.equal(Number((await f.p('SELECT quantity FROM cnine_user_inventory WHERE user_id=? AND item_code=?',f.user.id,box.code).first()).quantity),2);
  assert.equal(Number((await f.p('SELECT COUNT(*) n FROM user_equipment_instances WHERE user_id=?',f.user.id).first()).n),0);
});

test('the selected Genesis copy can be equipped in the mercenary PvE and PvP loadouts', async t => {
  const f=await ascendantEquipmentFixture(t), piece=box.equipment.find(p=>p.slot==='BOTTOM');
  await grantMercenaryEquipmentBox(f.env,f.user,{userId:f.user.id,amount:1,requestId:crypto.randomUUID()},box);
  const id=crypto.randomUUID(), path='item-choice/'+box.code+'/use';
  const response=await handleInventoryChoice({path,env:f.env,
    request:new Request('https://choice.test/api/'+path,{method:'POST',headers:{origin:'https://choice.test','content-type':'application/json'},
      body:JSON.stringify({requestId:id,targetCode:piece.code})}),
    deps:{authenticate:async()=>f.user,json:(v,status,headers)=>Response.json(v,{status,headers}),withUserMutationLock:(_env,_id,_path,run)=>run()}});
  assert.equal(response.status,200);
  const instance=await f.p('SELECT id FROM user_equipment_instances WHERE user_id=? AND request_id=?',f.user.id,id).first();
  const instanceId=String(instance.id);
  for(const mode of ['PVE','PVP']) {
    const before=await mercenaryEquipmentState(f.env,f.user,{query:piece.name});
    const gear=before.items.find(item=>item.instanceId===instanceId);
    assert.equal(gear.code,piece.code);assert.equal(gear.level,0);
    await saveMercenaryEquipment(f.env,f.user,{requestId:crypto.randomUUID(),revision:before.revision,mercenaryCode:'V-001',mode,slot:piece.slot,instanceId});
  }
  const state=await mercenaryEquipmentState(f.env,f.user);
  assert.ok(state.equippedItems.some(item=>item.instanceId===instanceId));
});
