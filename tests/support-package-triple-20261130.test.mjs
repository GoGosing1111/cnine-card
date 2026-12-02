import test from 'node:test';
import assert from 'node:assert/strict';
import {packageFixture} from './helpers/support-package-fixture.mjs';
import {
  SUPPORT_PACKAGE_OFFERS, SUPPORT_PACKAGE_TRIPLE_EVENT, supportPackageEventDeadline,
  supportPackageOffersAt, supportPackageOrderProduct, supportPackageBonusKey
} from '../shared/support-package-v1.mjs';

const start=Date.parse(SUPPORT_PACKAGE_TRIPLE_EVENT.startsAt),end=Date.parse(SUPPORT_PACKAGE_TRIPLE_EVENT.endsAt);
const [bundle,currency]=supportPackageOffersAt(start);
const quantities=product=>Object.fromEntries(product.items.map(item=>[item.code,item.quantity]));

test('each paid unit receives the approved third copy at both KST boundaries',()=>{
  assert.deepEqual(supportPackageOffersAt(start-1),SUPPORT_PACKAGE_OFFERS.slice(0,2));
  assert.deepEqual(supportPackageOffersAt(end-1),[bundle,currency]);
  assert.deepEqual(supportPackageOffersAt(end),SUPPORT_PACKAGE_OFFERS);
  assert.deepEqual([bundle.coins,currency.coins],[750_000_000_000_000,2_250_000_000_000_000]);
  assert.deepEqual(quantities(bundle),{MASTER_STAR:1_500_000_000,ARDEN_ENERGY:75,WEAPON_ENHANCEMENT_SCROLL:15,
    ARMOR_ENHANCEMENT_SCROLL:15,MERCENARY_SSS_LIMITED_SHARD:38,PET_SEAL_ORB:75,PET_ESSENCE:750});
  assert.deepEqual(quantities(currency),{MASTER_STAR:37_500_000_000,WEAPON_ENHANCEMENT_SCROLL:8,
    ARMOR_ENHANCEMENT_SCROLL:30,MERCENARY_SSS_LIMITED_SHARD:15});
  for(const [i,product] of [bundle,currency].entries()){
    const original=SUPPORT_PACKAGE_OFFERS[i];
    assert.equal(product.priceWon,49800);
    assert.equal(product.bonusPolicy,original.bonusPolicy);
    assert.equal(supportPackageEventDeadline(product),SUPPORT_PACKAGE_TRIPLE_EVENT);
    assert.equal(supportPackageOrderProduct({product:original,status:'PENDING',createdAt:start}),product);
    assert.equal(supportPackageOrderProduct({product:original,status:'FULFILLED',createdAt:start}),original);
    assert.equal(supportPackageOrderProduct({product:original,status:'PENDING',createdAt:start-1}),original);
    const bulk=supportPackageOrderProduct({product,quantity:100});
    assert.equal(bulk.priceWon,4980000);assert.equal(bulk.packageQuantity,300);
    assert.equal(BigInt(bulk.coins),BigInt(product.coins)*100n);
  }
});

test('last-minute quote, payment after midnight, lost reply and expired offer use the correct terms',async()=>{
  const f=await packageFixture({postgres:true});
  try{
    f.clock.now=end-1;await f.activate();
    const read=()=>f.call('server-support/package',{user:2});
    assert.deepEqual((await read()).body.products,[bundle,currency]);
    const body={requestId:crypto.randomUUID(),productCode:currency.code,eventCode:currency.eventCode,quantity:2};
    const apply=body=>f.call('server-support/package/apply',{user:2,body});
    const result=await apply(body);assert.equal(result.status,200,JSON.stringify(result.body));
    const order=result.body.order;
    const bank=await f.one('SELECT body FROM user_messages WHERE campaign_key=?',result.body.campaignKey);
    assert.match(bank.body,/1\+2 이벤트 · 패키지 총 6개/);assert.match(bank.body,/12월 2일 23:59/);
    f.clock.now=end+1000;
    const info=(await read()).body;assert.deepEqual(info.products,SUPPORT_PACKAGE_OFFERS);assert.deepEqual(info.product,currency);
    assert.equal((await apply(body)).body.replayed,true);
    const confirmed=await f.process(order,'FULFILL',crypto.randomUUID());
    assert.equal(confirmed.status,200,JSON.stringify(confirmed.body));
    const paid=confirmed.body.order.fulfillment;
    assert.equal(paid.priceWon,99600);assert.equal(paid.baseCoins,4_500_000_000_000_000);
    assert.equal(paid.purchaseBonus.paidPurchasesAfter,2);
    assert.equal(quantities(paid).WEAPON_ENHANCEMENT_SCROLL,16);
    const nonpromotional=await apply({...body,requestId:crypto.randomUUID()});
    assert.equal(nonpromotional.status,409);assert.equal(nonpromotional.body.code,'SUPPORT_PACKAGE_OFFER_CHANGED');
    const standard=await apply({requestId:crypto.randomUUID(),productCode:currency.code,quantity:1});
    assert.equal(standard.status,200);assert.equal(standard.body.order.product.packageQuantity,2);
    const progress=await f.one('SELECT value FROM app_meta WHERE key=?',supportPackageBonusKey(2));
    assert.equal(JSON.parse(progress.value).paidPurchases,2);
  }finally{await f.close();}
});

for(const postgres of [false,true]){
  test((postgres?'Postgres':'SQLite')+' settles 30 bundle and 50 currency purchases once across eight reward cycles',async()=>{
    const f=await packageFixture({postgres});
    try{
      f.clock.now=start+1;
      await f.activate();
      const progress=async()=>(await f.call('server-support/package',{user:2})).body.bonusProgress;
      const owned=async code=>Number((await f.one('SELECT quantity FROM cnine_user_inventory WHERE user_id=2 AND item_code=?',code)).quantity);
      const cases=[
        {offer:bundle,quantity:30,before:0,price:1_494_000,bonusTrillions:84_000,stars:765_000_000_000,cubes:570},
        {offer:currency,quantity:50,before:30,price:2_490_000,bonusTrillions:140_000,stars:1_275_000_000_000,cubes:950}
      ];
      let expectedBalance=1234n,expectedStars=0,expectedCubes=0;
      for(const {offer,quantity,before,price,bonusTrillions,stars,cubes} of cases){
        const body={requestId:crypto.randomUUID(),productCode:offer.code,eventCode:offer.eventCode,quantity};
        const applied=await f.call('server-support/package/apply',{user:2,body});
        assert.equal(applied.status,200,JSON.stringify(applied.body));
        assert.equal((await progress()).paidPurchases,before);
        const {order}=applied.body;
        const bank=await f.one('SELECT body FROM user_messages WHERE campaign_key=?',applied.body.campaignKey);
        assert.ok(bank.body.includes(price.toLocaleString('ko-KR')+'원'));
        assert.ok(bank.body.includes('신청 횟수: '+quantity+'회'));
        const requestId=crypto.randomUUID();
        const confirmed=await f.process(order,'FULFILL',requestId);
        assert.equal(confirmed.status,200,JSON.stringify(confirmed.body));
        const {fulfillment}=confirmed.body.order,bonus=fulfillment.purchaseBonus;
        assert.equal(fulfillment.priceWon,price);
        assert.equal(fulfillment.packageQuantity,quantity*3);
        assert.deepEqual([bonus.paidPurchasesBefore,bonus.paidPurchasesAfter],[before,before+quantity]);
        assert.equal(bonus.milestones.length,quantity/10*6);
        assert.equal(BigInt(bonus.coins),BigInt(bonusTrillions)*1_000_000_000_000n);
        assert.equal(bonus.masterStars,stars);
        assert.equal(bonus.cubes,cubes);
        assert.equal((await f.process(order,'FULFILL',requestId)).body.replayed,true);
        assert.equal((await f.process(order)).status,409);
        expectedBalance+=BigInt(offer.coins)*BigInt(quantity)+BigInt(bonus.coins);
        expectedStars+=quantities(offer).MASTER_STAR*quantity+stars;
        expectedCubes+=cubes;
        assert.equal((await progress()).paidPurchases,before+quantity);
        assert.equal((await f.one('SELECT CAST(coin AS TEXT) amount FROM users WHERE id=2')).amount,expectedBalance.toString());
        assert.equal(await owned('MASTER_STAR'),expectedStars);
        assert.equal(await owned('SSS_MIRACLE_CUBE'),expectedCubes);
        assert.equal(Number((await f.one('SELECT COUNT(*) AS n FROM coin_logs WHERE user_id=2 AND reason=?','시즌패스 패키지 구매 '+order.id)).n),1);
      }
      assert.equal((await progress()).totalBonusCoins,'224000000000000000');
      assert.equal(Number((await f.one("SELECT COUNT(*) AS n FROM admin_logs WHERE action_type='SUPPORT_PACKAGE_FULFILL'")).n),2);
    }finally{await f.close();}
  });
}
