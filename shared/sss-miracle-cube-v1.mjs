export const SSS_CUBE=Object.freeze({code:'SSS_MIRACLE_CUBE',name:'SSS 미라클큐브',description:'큐브 1개로 SSS 일반 또는 SSS 리미티드 용병 1장을 획득합니다. 리미티드 용병은 발행 수량 제한이 없습니다.',image:'/assets/ui/sss-miracle-cube-20261021/cube-768.webp',counts:[1,10,100,1000],version:'20261021-v1',path:'/sss-miracle-cube/'});
export const SSS_CUBE_TOTAL=10_000_000_000;
export const emptySssCubePolicy=()=>({mode:'OFF',cards:{},stockLimits:{},notes:''});
export function sssCubePercent(units){
 if(units===null||units===undefined)return '';
 return String(Math.floor(units/100_000_000))+(units%100_000_000?'.'+String(units%100_000_000).padStart(8,'0').replace(/0+$/,''):'');
}
export function parseSssCubePercent(value){
 const text=String(value).trim();if(!text)return null;
 if(!/^(?:0|[1-9]\d*)(?:\.\d{1,8})?$/.test(text))throw Error('확률은 0~100%, 소수점 8자리까지 입력하세요.');
 const [whole,fraction='']=text.split('.'),units=Number(whole)*100_000_000+Number(fraction.padEnd(8,'0'));
 if(!Number.isSafeInteger(units)||units>SSS_CUBE_TOTAL)throw Error('확률은 0~100%로 입력하세요.');return units;
}
export function validateSssCubePolicy(raw,catalog){
 if(!raw||!['cards,mode,notes','cards,mode,notes,stockLimits'].includes(Object.keys(raw).sort().join(','))||!['OFF','ON'].includes(raw.mode))throw Error('개봉 상태와 확률 설정을 확인하세요.');
 if(!raw.cards||typeof raw.cards!=='object'||Array.isArray(raw.cards)||Object.keys(raw.cards).length>300)throw Error('용병별 확률을 확인하세요.');
 const cards={};
 for(const [code,units] of Object.entries(raw.cards)){
  if(!catalog.some(c=>c.code===code&&c.rank==='SSS'))throw Error('SSS 일반·SSS 리미티드 용병만 선택할 수 있습니다.');
  if(units!==null&&(!Number.isSafeInteger(units)||units<0||units>SSS_CUBE_TOTAL))throw Error('용병 확률 입력값을 확인하세요.');
  cards[code]=units;
 }
 if(typeof raw.notes!=='string'||raw.notes.length>1000)throw Error('운영 메모는 1,000자 이내로 입력하세요.');
 // Older settings and open CMS tabs include stockLimits. Only the configured odds apply.
 return {mode:raw.mode,cards,stockLimits:{},notes:raw.notes};
}
export function sssCubeReadiness(policy,catalog){
 const total=Object.values(policy.cards).reduce((sum,n)=>sum+(n??0),0),blockers=[];
 let availableTotal=0;
 if(total!==SSS_CUBE_TOTAL)blockers.push(`개별 용병 확률 합계를 100%로 맞추세요. 현재 ${sssCubePercent(total)}%입니다.`);
 for(const [code,units] of Object.entries(policy.cards))if(units>0){
  const card=catalog.find(c=>c.code===code);
  if(!card?.available||card.rank!=='SSS')blockers.push(`${card?.name||code}: ${card?.lockReason||'획득할 수 없는 용병입니다.'}`);
  else availableTotal+=units;
 }
 return {ready:!blockers.length,total,availableTotal,excludedCodes:[],blockers};
}
export function pickSssCubeBatch(policy,catalog,count,random){
 if(!SSS_CUBE.counts.includes(count)||!sssCubeReadiness(policy,catalog).ready)throw Error('SSS 미라클큐브 구성과 개봉 횟수를 확인하세요.');
 const candidates=catalog.filter(c=>policy.cards[c.code]>0&&c.available),draws=[];
 for(let i=0;i<count;i++){
  let ticket=random(SSS_CUBE_TOTAL);if(!Number.isSafeInteger(ticket)||ticket<0||ticket>=SSS_CUBE_TOTAL)throw Error('Invalid SSS cube random value');
  const card=candidates.find(c=>{ticket-=policy.cards[c.code];return ticket<0;});if(!card)throw Error('Incomplete SSS cube distribution');
  draws.push({mercenaryCode:card.code,name:card.name,rank:'SSS',limited:card.limited,edition:card.limited?'SSS_LIMITED':'STANDARD',sourceArt:card.sourceArt,quantity:1,...(card.limited?{stockLimit:null,stockCode:card.stockCode,stockScope:card.stockScope}:{})});
 }
 return draws;
}
