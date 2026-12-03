import {BLUE_GEAR_CODES,BLUE_GEAR_MERCENARIES,BLUE_GEAR_PACK_ART,BLUE_GEAR_LEGEND_LIMITS,BLUE_GEAR_LEGEND_REFERENCES} from './mercenary-blue-gear-catalog-v1.mjs';
import {SAINT_ART} from './mercenary-lightning-saint-v1.mjs';
import {SERKA_ART} from './mercenary-serka-v1.mjs';
import {limitedRateUnits,LIMITED_RATE_SCALE} from './mercenary-limited-rates-v1.mjs';
import {ZERO_ART} from './mercenary-zero-v1.mjs';
import {HAKUYA_ART} from './mercenary-hakuya-v1.mjs';
import {ASTRA_ART,ASTRA_CODE} from './mercenary-astra-v1.mjs';
import {BLACKCROWN_CODES} from './mercenary-blackcrown-catalog-v1.mjs';
import {MERCENARY_RANKS} from './mercenary-ranks-v1.mjs';
import {blackcrownPersonalOdds} from './mercenary-blackcrown-ownership-v1.mjs';

export const BLUE_GEAR_PACK_KEY='mercenary_blue_gear_pack_v1';
export const BLUE_GEAR_OPENS_AT='2026-11-19T15:00:00.000Z';
export const BLUE_GEAR_STOCK_PREFIX='BLUE_GEAR:';
const route='mercenaries/v3/blue-gear-pack/';
export const BLUE_GEAR_PACK=Object.freeze({id:'mercenary-blue-gear',name:'블루기어팩',image:BLUE_GEAR_PACK_ART+'pack-768.webp',
 featurePath:route+'feature',openPath:route+'open',receiptPath:route+'receipt',storageNamespace:'blue-gear-pack',maxBatch:10});
function packLegend(card,thumbnailArt=card.thumbnailArt){
 return Object.freeze({code:card.code,name:card.name,rank:'SSS',group:'SSS_LIMITED',stockPolicy:'PACK_ONLY',
  serverLimit:BLUE_GEAR_LEGEND_LIMITS[card.code],thumbnailArt,displayArt:card.sourceArt,sourceArt:card.sourceArt});
}
const originalLegends=[ZERO_ART,HAKUYA_ART].map(card=>packLegend(card,BLUE_GEAR_PACK_ART+card.code+'-320.webp'));
const addedLegends=[packLegend(SAINT_ART),packLegend(SERKA_ART)];
export const BLUE_GEAR_LEGENDS=Object.freeze([...originalLegends,...addedLegends]);
export const BLUE_GEAR_LIMITED_CARDS=Object.freeze([...BLUE_GEAR_MERCENARIES,...BLUE_GEAR_LEGENDS]);
export const BLUE_GEAR_BULK_LIMITS=Object.freeze({maxCost:'1000000000000000',maxCount:1000000});
const originalPool=[...BLUE_GEAR_MERCENARIES,...originalLegends,Object.freeze({...ASTRA_ART,group:'STANDARD_SSS'})];
// Append after Astra so every existing card keeps its ticket interval.
export const BLUE_GEAR_DRAW_POLICY=Object.freeze({pool:Object.freeze([...originalPool,...addedLegends]),
 ssCodes:BLUE_GEAR_CODES,ssEdition:'BLUE_GEAR_LIMITED',outcomePrefix:'BLUE_GEAR',bulkFormat:'BLUE_GEAR_BULK_V1',bulkLimits:BLUE_GEAR_BULK_LIMITS,
 isLimited:code=>BLUE_GEAR_LIMITED_CARDS.some(card=>card.code===code)});
export function addBlueGearLegendSettings(settings){
 const cardRatesPpm={...settings.cardRatesPpm},stockLimits={...settings.stockLimits};
 let ordinary=limitedRateUnits(settings.normalSssRatePpm);
 if(ordinary===null)throw Error('일반 SSS 확률을 확인하세요.');
 for(const [code,reference] of Object.entries(BLUE_GEAR_LEGEND_REFERENCES)){
  if(Object.hasOwn(cardRatesPpm,code)||Object.hasOwn(stockLimits,code))throw Error('이미 등록된 블루기어 한정 카드입니다: '+code);
  const rate=cardRatesPpm[reference],units=limitedRateUnits(rate);
  if(!units||units>ordinary)throw Error('블루기어 기준 카드 확률을 확인하세요: '+reference);
  cardRatesPpm[code]=rate;
  stockLimits[code]=BLUE_GEAR_LEGEND_LIMITS[code];
  ordinary-=units;
 }
 return {...settings,cardRatesPpm,stockLimits,normalSssRatePpm:ordinary/LIMITED_RATE_SCALE};
}
export function blueGearRegistration(blood,black){
 const rank=blood.settings.normalRankRatesPpm;
 const rates=BLACKCROWN_CODES.map(code=>black.settings.cardRatesPpm[code]);
 if(rates.length!==6||rates.some(n=>n!==5000)||blood.settings.cardRatesPpm['V-975']!==1||blood.settings.cardRatesPpm['V-058']!==400||
    blood.settings.prices.single!==1500000000||blood.settings.prices.ten!==15000000000||blood.settings.missRatePpm!==800000||
    MERCENARY_RANKS.some((r,i)=>rank[r]!==[104500,30000,30000,30000,4700,800][i]))throw Error('기준 팩의 운영 설정이 변경됐습니다.');
 const cardRatesPpm=Object.fromEntries(originalPool.map(c=>[c.code,c.rank==='SS'?rates[0]/10:c.stockPolicy==='UNLIMITED'?blood.settings.cardRatesPpm[c.code===ASTRA_CODE?'V-058':c.code]:blood.settings.cardRatesPpm['V-975']]));
 return {revision:1,openingAt:BLUE_GEAR_OPENS_AT,references:{bloodmoon:blood.revision,blackcrown:black.revision},
  settings:addBlueGearLegendSettings({prices:{single:blood.settings.prices.single*1.5,ten:blood.settings.prices.ten*1.5},missRatePpm:blood.settings.missRatePpm,
   normalRankRatesPpm:{...rank},cardRatesPpm,normalSssRatePpm:1000000-Object.values(cardRatesPpm).reduce((a,b)=>a+b,0),
   stockLimits:Object.fromEntries(originalPool.filter(c=>c.stockPolicy!=='UNLIMITED').map(c=>[c.code,c.serverLimit]))})};
}
// Keep the original live roster open until both stock and odds are registered.
const registeredCards=({settings})=>BLUE_GEAR_LIMITED_CARDS.filter(({code})=>
 !Object.hasOwn(BLUE_GEAR_LEGEND_REFERENCES,code)||Object.hasOwn(settings.stockLimits,code)||Object.hasOwn(settings.cardRatesPpm,code));
export function blueGearStock(doc,rows){
 return registeredCards(doc).map(card=>{const row=rows.find(r=>r.code===BLUE_GEAR_STOCK_PREFIX+card.code);
  const limit=doc.settings.stockLimits[card.code],issued=Number(row?.issued||0),prepared=Boolean(row&&Object.hasOwn(doc.settings.cardRatesPpm,card.code)&&Number(row.stock_limit)===limit&&issued>=0&&issued<=limit);
  return {code:card.code,limit,issued,remaining:prepared?limit-issued:0,prepared};});
}
export function blueGearAstraDocument(doc){
 if(!doc||Object.hasOwn(doc.settings.cardRatesPpm,ASTRA_CODE))return doc;
 if(!Object.hasOwn(doc.settings.cardRatesPpm,'V-058'))throw Error('블루기어팩의 아스트라 확률을 확인하세요.');
 const cardRatesPpm=Object.fromEntries(Object.entries(doc.settings.cardRatesPpm).map(([code,rate])=>[code==='V-058'?ASTRA_CODE:code,rate]));
 return {...doc,settings:{...doc.settings,cardRatesPpm}};
}
export function blueGearCatalog(doc,rows,serverNow){
 if(!doc)return null;
 const stock=blueGearStock(doc,rows),scheduled=Date.parse(serverNow)<Date.parse(doc.openingAt),drawEnabled=!scheduled&&stock.every(s=>s.prepared);
 const cards=registeredCards(doc);
 return {...BLUE_GEAR_PACK,theme:'blue-gear',range:'일반 C~SSS · SS/SSS 리미티드',description:['블루기어 SS 5종',...cards.filter(c=>c.rank==='SSS').map(c=>c.name),ASTRA_ART.name].join(' · '),
  price:doc.settings.prices.single,prices:doc.settings.prices,drawMode:'MERCENARY_BLUE_GEAR',imageUrl:BLUE_GEAR_PACK.image,allowed:[],maxDrawCount:10,
  drawEnabled,comingSoon:scheduled,openingScheduled:scheduled,openingAt:doc.openingAt,previewCards:[...cards.map(({code,name,rank,thumbnailArt},i)=>({code,name,rank,thumbnailArt,...stock[i]})),{code:ASTRA_CODE,name:ASTRA_ART.name,rank:'SSS',thumbnailArt:ASTRA_ART.thumbnailArt,stockPolicy:'UNLIMITED',limit:null,remaining:null}]};
}
export function blueGearState(doc,rows,normalCards,serverNow,ownedRows=[]){
 doc=blueGearAstraDocument(doc);
 const shop=blueGearCatalog(doc,rows,serverNow),stock=blueGearStock(doc,rows);
 const blockers=[];
 if(!stock.every(s=>s.prepared))blockers.push('리미티드 발행 한도를 확인하세요.');
 if(MERCENARY_RANKS.some(rank=>!normalCards.some(c=>c.rank===rank&&c.weight>0)))blockers.push('일반 용병 추첨 목록을 확인하세요.');
 const settings={...doc.settings,cardRatesPpm:{...Object.fromEntries(addedLegends.map(c=>[c.code,0])),...doc.settings.cardRatesPpm},mode:shop.drawEnabled?'ON':'OFF'};
 const personal=blackcrownPersonalOdds(settings,stock,ownedRows,BLUE_GEAR_CODES);
 return {...shop,pack:BLUE_GEAR_PACK,settings,serverNow,revision:doc.revision,normalCards,stock,readiness:{ready:blockers.length===0,blockers},
  userOpeningEnabled:shop.drawEnabled&&!blockers.length,...personal,ownershipRule:{...personal.ownershipRule,basis:'CURRENT_DISTINCT_BLUE_GEAR_SS',divisors:[1,1,2,4,8,16]}};
}
