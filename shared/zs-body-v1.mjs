import {SX_AREA_SKILL, SX_SUIT_CODE} from './sx-suit-v1.mjs';

export const ZS_BODY = Object.freeze({
  code:'BATTLE_SUIT_ZS_BODY', name:'ZS-BODY', predecessor:SX_SUIT_CODE,
  pvePower:130_000_000, relativeShotDamage:1.25,
  image:'/assets/ui/project-v/account-battle-suits/zs-v1/portrait.webp',
  description:'홍련성기사. SX의 상위 배틀슈트. 오른팔 랜스로 적 진형을 관통하고 성채의 맹세로 아군 전체를 보호합니다.'
});
export const ZS_AREA_SKILL = Object.freeze({
  code:'BATTLE_SUIT_ZS_LANCE_VOLLEY',name:'홍련 성창진',effectKey:'zs-lance-volley',
  damageMultiplier:SX_AREA_SKILL.damageMultiplier*1.2,intervalMs:SX_AREA_SKILL.intervalMs,
  openingDelayMs:1700,damageReference:SX_AREA_SKILL.code,targeting:'ALL_LIVING_ENEMIES',
  intrinsic:true,silent:true,impactOffsetsMs:Object.freeze([683]),effectDurationMs:1250,sortOrder:140
});
export const ZS_AEGIS = Object.freeze({
  code:'BATTLE_SUIT_ZS_AEGIS',name:'성채의 맹세',openingDelayMs:250,intervalMs:20_000,maximumHpShare:1
});
export function zsVolleyImpactMs(index,count){
  if(count===1)return 417;
  if(index===count-1)return 683;
  return Math.round((22+(count>2?7*index/(count-2):0))*1000/60);
}
export const isZsSuit=code=>String(code||'').trim().toUpperCase()===ZS_BODY.code;
export const isZsActor=actor=>actor?.isBattleSuit===true&&actor.cardId==='BATTLE_SUIT:'+ZS_BODY.code;
