import {COW_REGION,COW_TICKETS,COW_DROP_FACTOR} from './legion-cow-room.mjs';

export const ECLIPSE_AREA='eclipse-observatory';
const art='/assets/ui/legion-regions-v1/'+ECLIPSE_AREA+'/';
export const ECLIPSE_POWER_FACTOR=1.25;
export const ECLIPSE_ATTACK_FACTOR=1.1;
export const ECLIPSE_REGION=Object.freeze({
  id:ECLIPSE_AREA,name:'흑식 천문대',english:'ECLIPSED OBSERVATORY',accent:'#dfb970',
  description:'빛이 끊긴 천문대의 궤도를 돌파하고, 개기식이 끝나기 전에 성주 아스트리온을 처치하세요.',
  setRole:'최상위 · 개인 입장권 1장',counter:'파멸 전리품 드랍률 250%',background:art+'background-v1.webp',
  monsters:[
    ['hound','월식 추적수','ASSAULT',1,240],
    ['sentinel','궤도 파수병','ARMORED',1.15,270],
    ['ray','성흔 가오리','ASSAULT',1,245],
    ['seer','식안의 예언자','SUPPORT',1.05,255]
  ].map(([id,name,role,power,height])=>({id:'eclipse-'+id,name,role,power,height,sprite:art+id+'.webp'})),
  boss:{id:'eclipse-astrion',name:'흑식성주 아스트리온',power:1,height:410,sprite:art+'astrion.webp'}
});
// One solo ticket and one party ticket occupy separate outcomes in each completed hunt.
export const ECLIPSE_TICKET_ONE_IN_PER_KIND=1000;
export const ECLIPSE_TICKETS=Object.freeze({
  solo:{code:'LEGION_ECLIPSE_SOLO_TICKET',name:'흑식 천문대 개인 입장권',image:art.slice(1)+'solo-pass.webp'},
  party:{code:'LEGION_ECLIPSE_PARTY_TICKET',name:'흑식 천문대 파티 입장권',image:art.slice(1)+'party-pass.webp'}
});

export const COW_EXPEDITION=Object.freeze({
  region:COW_REGION,tickets:COW_TICKETS,soloDifficulty:'calamity',partyTier:'throne',dropFactor:COW_DROP_FACTOR,
  ledgerType:'LEGION_COW_ENTRY',ticketError:'HUNT_COW_TICKET'
});
export const ECLIPSE_EXPEDITION=Object.freeze({
  region:ECLIPSE_REGION,tickets:ECLIPSE_TICKETS,soloDifficulty:'ruin',partyTier:'crucible',dropFactor:2.5,
  ledgerType:'LEGION_ECLIPSE_ENTRY',ticketError:'HUNT_ECLIPSE_TICKET'
});
export function ticketExpedition(area){
  if(area===ECLIPSE_AREA)return ECLIPSE_EXPEDITION;
  if(area===COW_REGION.id)return COW_EXPEDITION;
  return null;
}
