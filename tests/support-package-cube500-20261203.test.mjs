import assert from 'node:assert/strict';
import test from 'node:test';
import {packageFixture} from './helpers/support-package-fixture.mjs';
import {readPackageCoinAccounting} from '../functions/_package_coin_accounting.js';
import {
  SUPPORT_PACKAGE_CUBE_500 as cubePack, SUPPORT_PACKAGE_CURRENCY as currency,
  supportPackageOffersAt, supportPackageOrderProduct, supportPackageWithBonus,
  supportPackageBonusKey, supportPackageBonusState, supportPackageAdvanceBonus, supportPackageBonus
} from '../shared/support-package-v1.mjs';

const launch=Date.parse('2026-12-03T00:00:00+09:00');
const itemCounts=product=>product.items.map(({code,quantity})=>[code,quantity]);
const cubeCode='SSS_MIRACLE_CUBE';
function application(product,quantity){
  return {productCode:product.code,eventCode:product.eventCode,quantity,requestId:crypto.randomUUID(),quotedPriceWon:product.priceWon*quantity};
}

test('the fixed cube pack scales with paid units, while milestone items appear once per item code',()=>{
  assert.ok(!supportPackageOffersAt(launch-1).includes(cubePack));
  assert.ok(supportPackageOffersAt(launch).includes(cubePack));
  assert.deepEqual(itemCounts(cubePack),[[cubeCode,500]]);
  assert.equal(cubePack.eventLabel,'1+1 미적용');
  assert.equal(cubePack.packageQuantity,1);
  assert.equal(cubePack.priceWon,49_800);
  assert.equal(cubePack.coins,0);
  const bulk=supportPackageOrderProduct({product:cubePack,quantity:100});
  assert.equal(bulk.priceWon,4_980_000);
  assert.equal(bulk.packageQuantity,100);
  assert.deepEqual(itemCounts(bulk),[[cubeCode,50_000]]);
  assert.deepEqual(itemCounts(supportPackageWithBonus(bulk,0)),[[cubeCode,51_900],['MASTER_STAR',2_550_000_000_000]]);
  assert.deepEqual(itemCounts(supportPackageWithBonus(cubePack,5)),[[cubeCode,500]]);
});

for(const postgres of [false,true]){
  test((postgres?'PostgreSQL':'SQLite')+' grants base cubes and shared milestones once across mixed purchases',async()=>{
    const f=await packageFixture({postgres});
    try{
      f.clock.now=launch+1;
      await f.activate();
      const apply=body=>f.call('server-support/package/apply',{user:2,body});
      const inventory=async()=>Object.fromEntries((await f.all('SELECT item_code,quantity FROM cnine_user_inventory WHERE user_id=2')).map(row=>[row.item_code,Number(row.quantity)]));
      const progress=async()=>(await f.call('server-support/package',{user:2})).body.bonusProgress.paidPurchases;
      const first=application(cubePack,1);
      for(const quotedPriceWon of [undefined,99_600]){
        assert.equal((await apply({...first,quotedPriceWon})).body.code,'SUPPORT_PACKAGE_OFFER_CHANGED');
      }
      const issued=await apply(first);
      assert.equal(issued.status,200,JSON.stringify(issued.body));
      const {order}=issued.body;
      const bank=await f.one('SELECT body FROM user_messages WHERE campaign_key=?',issued.body.campaignKey);
      for(const label of ['49,800원','1+1 미적용','기본 500개','큐브 총 505개'])assert.ok(bank.body.includes(label),label);
      assert.equal((await apply(first)).body.replayed,true);
      const quote=(await f.call('admin/server-support/package')).body.pending[0].quotedFulfillment;
      assert.deepEqual(itemCounts(quote),[[cubeCode,505],['MASTER_STAR',5_000_000_000]]);
      f.fail('INSERT INTO admin_logs');
      assert.equal((await f.process(order)).status,503);
      f.fail(null);
      assert.equal(await progress(),0);
      assert.equal((await inventory())[cubeCode],undefined);
      const receipt=crypto.randomUUID();
      const paid=await f.process(order,'FULFILL',receipt);
      assert.deepEqual(paid.body.order.fulfillment,quote);
      assert.equal((await f.process(order,'FULFILL',receipt)).body.replayed,true);
      assert.equal((await f.process(order)).status,409);
      assert.equal((await inventory())[cubeCode],505);
      assert.equal(Number((await f.one('SELECT COUNT(*) AS n FROM inventory_logs WHERE user_id=2 AND reference_id=? AND item_code=?',order.id,cubeCode)).n),1);
      const mixed=await apply(application(currency,4));
      assert.equal((await f.process(mixed.body.order)).body.order.fulfillment.packageQuantity,8);
      assert.equal(await progress(),5);
      const sixth=await apply(application(cubePack,1));
      const sixthPaid=await f.process(sixth.body.order);
      assert.deepEqual(itemCounts(sixthPaid.body.order.fulfillment),[[cubeCode,500]]);
      const last=await apply(application(cubePack,4));
      const lastPaid=(await f.process(last.body.order)).body.order.fulfillment;
      assert.equal(lastPaid.priceWon,199_200);
      assert.equal(lastPaid.packageQuantity,4);
      assert.deepEqual(itemCounts(lastPaid),[[cubeCode,2_100],['MASTER_STAR',100_000_000_000]]);
      assert.equal((await inventory())[cubeCode],3_190);
      assert.equal(await progress(),10);
    }finally{await f.close();}
  });
}

test('a cube-only receipt at a non-milestone does not create a coin movement or require a legacy coin log',async()=>{
  const f=await packageFixture({postgres:true});
  try{
    f.clock.now=launch+1;
    await f.activate();
    const state=supportPackageAdvanceBonus(supportPackageBonusState(),supportPackageBonus(0,5),{orderId:'previous',now:launch});
    await f.run('INSERT INTO app_meta(key,value) VALUES(?,?)',supportPackageBonusKey(2),JSON.stringify(state));
    const apply=()=>f.call('server-support/package/apply',{user:2,body:application(cubePack,1)});
    const before=await readPackageCoinAccounting(f.env,2);
    const rejected=await apply();
    assert.equal((await f.process(rejected.body.order,'REJECT')).body.order.status,'REJECTED');
    const issued=await apply();
    const paid=(await f.process(issued.body.order)).body.order.fulfillment;
    assert.equal(paid.purchaseBonus.paidPurchasesAfter,6);
    assert.deepEqual(itemCounts(paid),[[cubeCode,500]]);
    assert.deepEqual(await readPackageCoinAccounting(f.env,2),before);
    assert.equal(Number((await f.one('SELECT COUNT(*) AS n FROM coin_logs WHERE user_id=2')).n),0);
  }finally{await f.close();}
});
