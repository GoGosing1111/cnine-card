// Presentation only. The server still validates and atomically debits resources.
export const FORGE_REPAIR_COUPON='PINGDU_REPAIR_COUPON';
export function forgeResourceShortage(name,required,owned,unit='개'){
 if(required===null||required===undefined||owned===null||owned===undefined)return '';
 const need=Number(required),have=Number(owned);
 if(!Number.isFinite(need)||!Number.isFinite(have)||need<=have)return '';
 const amount=value=>value.toLocaleString('ko-KR')+unit;
 return `${name} 부족: ${amount(need)} 필요 / 보유 ${amount(have)} / ${amount(need-have)} 부족`;
}
export function forgeQuoteShortages(quote,wallet){
 if(!quote||!wallet)return [];
 const cost=quote.cost;
 if(quote.kind==='RESTORE')return [
  forgeResourceShortage('코인',cost.coinCost,wallet.coins,'코인'),
  cost.itemCode===FORGE_REPAIR_COUPON?forgeResourceShortage('핑두 리페어 쿠폰',cost.itemQuantity,wallet.repairCoupons,'장'):''
 ].filter(Boolean);
 if(quote.kind!=='ENHANCE')return [];
 return [
  forgeResourceShortage('코인',cost.coinCost,wallet.coins,'코인'),
  cost.itemCode==='MASTER_STAR'?forgeResourceShortage('마스터의 별',cost.itemQuantity,wallet.masterStars):'',
  cost.scroll?forgeResourceShortage(cost.scroll.name,cost.scroll.quantity,wallet.scrolls?.[cost.scroll.code]??0,'장'):'',
  cost.guaranteedScroll?forgeResourceShortage(cost.guaranteedScroll.name,1,wallet.scrolls?.[cost.guaranteedScroll.code]??0,'장'):'',
  quote.protectedAttempt?forgeResourceShortage('장비 보호권',cost.protectionQuantity,wallet.protection,'장'):''
 ].filter(Boolean);
}
