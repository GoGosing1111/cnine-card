import test from 'node:test';
import assert from 'node:assert/strict';
import {lootFixture} from './helpers/loot-shop-db.mjs';
import * as loot from '../functions/_loot_shop.js';
import * as ranked from '../functions/_ranked_shop.js';
import {rankedCoinBalance} from '../functions/_ranked_coin.js';
import {openMercenaryEquipmentBox} from '../functions/_mercenary_unique_box.js';
import {MERCENARY_GENESIS_TIER10_BOX as box} from '../shared/mercenary-unique-box-v1.mjs';
import {createLootProductDraft} from '../shared/loot-shop-policy-v1.mjs';

for (const [label, shop] of [['전리품',loot],['랭크전',ranked]]) {
  test(`${label} CMS lists Genesis on first access, saves the item and sells an unopened box`, async t => {
    const f = await lootFixture(t, {postgres:true}), {env,user} = f;
    const inventory = async () => Number((await f.p('SELECT quantity FROM cnine_user_inventory WHERE user_id=? AND item_code=?',user.id,box.code).first())?.quantity || 0);
    await f.p("INSERT INTO cnine_user_inventory(user_id,item_code,quantity,unseen_quantity) VALUES(?,'RANKED_COIN',100,0)",user.id).run();
    assert.equal(await f.p('SELECT code FROM inventory_items WHERE code=?',box.code).first(),null);
    const catalog = await shop.lootShopCatalog(env);
    const item = catalog.items.find(row => row.code === box.code);
    assert.deepEqual(item,{code:box.code,name:box.name,category:'SUPPLY_BOX',rarity:box.rarity,image:box.image});
    const {policy} = await shop.readLootShopPolicy(env);
    assert.ok(!policy.products.some(p => p.items?.some(i => i.code === box.code)));
    const product = {...createLootProductDraft('ITEM_BUNDLE','genesis_test'),name:box.name,image:'/'+item.image,
      price:7,accountLimit:4,enabled:true,items:[{code:item.code,quantity:2}]};
    await shop.saveLootShopPolicy(env,user,{...policy,salesEnabled:true,products:[...policy.products,product]});
    const listing = (await shop.lootShopState(env,user)).products.find(p => p.id === product.id);
    assert.equal(listing.image,'/'+box.image);
    const request = {productId:product.id,requestId:crypto.randomUUID(),quantity:1};
    assert.equal((await shop.purchaseLootProduct(env,user,request)).totalPrice,7);
    assert.equal((await shop.purchaseLootProduct(env,user,request)).replayed,true);
    assert.equal(await inventory(),2);
    assert.equal(await loot.pigCoinBalance(env,user.id),shop===loot?493:500);
    assert.equal(await rankedCoinBalance(env,user.id),shop===ranked?93:100);
    assert.equal(Number((await f.p('SELECT COUNT(*) n FROM user_equipment_instances WHERE user_id=?',user.id).first()).n),0);
    for (const [i,piece] of box.equipment.entries()) {
      await f.p('INSERT INTO character_equipment_items(id,code,name,slot,rarity,image_url) VALUES(?,?,?,?,?,?)',2000+i,piece.code,piece.name,piece.slot,piece.rarity,piece.image).run();
    }
    const result = await openMercenaryEquipmentBox(env,user,{requestId:crypto.randomUUID()},{box,randomInt:()=>4});
    assert.equal(result.reward.code,'MERC_ASC_10_ACCESSORY');
    assert.equal(await inventory(),1);
    const instance = await f.p('SELECT source_type,source_id FROM user_equipment_instances WHERE request_id=?',result.requestId).first();
    assert.deepEqual(instance,{source_type:'SUPPLY_BOX',source_id:box.code});
  });
}
