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
  assert.deepEqual(supportPackageOffersAt(start-1),SUPPORT_PACKAGE_OFFERS);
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
