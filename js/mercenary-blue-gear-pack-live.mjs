import {mountContractRoom} from './mercenary-bloodmoon-pack-live.mjs';
import {BLUE_GEAR_PACK,BLUE_GEAR_DRAW_POLICY,BLUE_GEAR_LEGENDS} from '../shared/mercenary-blue-gear-pack-v1.mjs';
import {BlackcrownOpeningSession} from '../shared/mercenary-blackcrown-session-v2.mjs';
import {blackcrownReceiptResults} from '../shared/mercenary-blackcrown-pack-v1.mjs';
import {BlackcrownReceiptRecovery,blackcrownReceiptRetryable} from '../shared/mercenary-blackcrown-recovery-v1.mjs';
import {blackcrownBulkQuote} from '../shared/mercenary-blackcrown-bulk-v1.mjs';

const pack={...BLUE_GEAR_PACK,imageSmall:'assets/ui/packs/blue-gear-live-v1/pack-320.webp'};
const legendNames=BLUE_GEAR_LEGENDS.map(card=>card.name).join(' · ');
const profile={
 pack,skin:'blue-gear-skin',stockEvent:'blue-gear-pack:stock',requireAccount:true,manualPendingRecovery:true,cards:BLUE_GEAR_DRAW_POLICY.pool,
 bulk:{...BLUE_GEAR_DRAW_POLICY.bulkLimits,presets:['1000000000000','10000000000000','100000000000000','300000000000000','500000000000000','1000000000000000'],quote:(prices,budget)=>blackcrownBulkQuote(prices,budget,BLUE_GEAR_DRAW_POLICY.bulkLimits)},
 theme:{
  brand:'BLUE GEAR',edition:'블루기어',contract:'블루기어의 계약',
  roster:['블루기어 SS 리미티드 5종','SSS 리미티드 '+legendNames,'일반 SSS 아스트라 · 한도 없음'],
  rules:'SSS에 당첨되면 블루기어 SS 5종, SSS 리미티드, 별도 SSS 아스트라, 일반 SSS 중에서 한 번 더 추첨합니다.',
  legendTitle:'SSS 리미티드',legendLabel:'카드별 잔여 수량 / 총한도',showStockLimits:true,
  ownershipScale:'0~1종 기본 · 2종 ½ · 3종 ¼ · 4종 ⅛ · 5종 보유 시 SS 획득 종료',ownershipName:'블루기어',
  saleLabel:'11월 20일 00:00 판매 시작 · 한국시간',showRankRates:true
 },
 createSession:options=>new BlackcrownOpeningSession({...options,pack,drawPolicy:BLUE_GEAR_DRAW_POLICY}),
 receiptResults:receipt=>blackcrownReceiptResults(receipt,pack,BLUE_GEAR_DRAW_POLICY),
 Recovery:BlackcrownReceiptRecovery,retryable:blackcrownReceiptRetryable
};
export function openBlueGearPack(options){
 if(!document.querySelector('link[data-blue-gear-style]')){
  const sheet=document.createElement('link');sheet.rel='stylesheet';sheet.href='/css/blue-gear-pack-v1.css?v=20261120-bulk1000';
  sheet.dataset.blueGearStyle='';document.head.append(sheet);
 }
 return mountContractRoom(profile,options);
}
