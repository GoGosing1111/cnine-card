import {SAINT_ART,SAINT_COMBAT,SAINT_SKILLS,SAINT_PVP_RATIO} from './mercenary-lightning-saint-v1.mjs';

export const ODIN_CODE='V-949';
export const ODIN_EVENT='MERCENARY_ODIN_SPEAR';
export const ODIN_IMPACT_EVENT='odin-impact';
export const ODIN_MECHANIC='GOLDEN_SPEAR';
export const ODIN_COMBAT=SAINT_COMBAT;
export const ODIN_PVP_RATIO=SAINT_PVP_RATIO;
export const isOdin=a=>a?.isMercenary===true&&(a.code||a.cardId)===ODIN_CODE;
export const odinActionCredit=actors=>actors.some(a=>isOdin(a)&&a.alive!==false&&a.hp>0)?ODIN_COMBAT.actionCredit:1;

// All times use the baked 1.25× combat clock, including airborne and floor contacts.
const score=[
  ["MS-1420","dawn","일륜 관통",0.0,2429.09333,[300,883,1100,1175,1233,1283,1683,2008]],
  ["MS-1421","pursuit","추광 연격",2429.09333,1868.53333,[188,563,829,913,1204,1688]],
  ["MS-1422","fault","황금 지맥",4297.62667,1468.13333,[269,752,1044]],
  ["MS-1423","helix","나선비창",5765.76,2402.4,[134,218,243,801,1151,1234,1309,1393,1926,2034]],
  ["MS-1424","meridian","천정 낙창",8168.16,2936.26667,[249,749,1182,1499,1524,1957,2165,2457]],
  ["MS-1425","caldera","광맥 분출",11104.42667,2535.86667,[4,54,221,271,696,754,1229,1629,2062,2246]],
  ["MS-1426","solstice","섬광 파열",13640.29333,1254.58667,[110,485]],
  ["MS-1427","vault","비상 창무",14894.88,2295.62667,[113,138,188,780,1122,1205,1288,1313,1897,2063]],
  ["MS-1428","confluence","교차 광창",17190.50667,2322.32,[109,376,801,1068,1101,1501,1659,2084]],
  ["MS-1429","palisade","황금 창림",19512.82667,907.57333,[271,296,321,354,379,404,429,454,487,512]],
  ["MS-1430","terminus","낙일의 심판",20420.4,1895.22667,[221,1071,1180]]
];
export const ODIN_SKILLS=Object.freeze(score.map(([id,key,name,startMs,durationMs,contactsMs],index)=>{
  const {target,targetRule,balance}=SAINT_SKILLS[index];
  return Object.freeze({id,key,name,target,targetRule,balance,mechanic:ODIN_MECHANIC,role:'VANGUARD',
    ready:true,startMs,durationMs,contactsMs:Object.freeze(contactsMs)});
}));
const artRoot='assets/ui/project-v/mercenaries/odin-20261130/';
export const ODIN_ART=Object.freeze({
  code:ODIN_CODE,name:'오딘',title:'',titleStatus:SAINT_ART.titleStatus,rank:SAINT_ART.rank,edition:SAINT_ART.edition,role:'VANGUARD',position:'FRONT',
  sourceArt:artRoot+'illustration.webp',thumbnailArt:artRoot+'portrait.webp',battleSprite:artRoot+'guard.webp',
  frame:SAINT_ART.frame,artWindow:SAINT_ART.artWindow,accent:'#f8bf50',basePower:ODIN_COMBAT.basePower,artOnly:false,
  releaseStatus:'BATTLE_RELEASED_ACQUISITION_LOCKED',acquisition:'LOCKED',acquisitionEnabled:false,
  packAcquisitionEnabled:false,craftAcquisitionEnabled:false,deploymentEnabled:true,
  combatLinkDescription:'기본 전투력 4,500,000. 단일기 3종과 광역기 8종을 순환합니다. 광역기는 생존한 적 전체에 총피해를 분배하며, 적중할 때마다 방어·회피·보호막이 적용됩니다.',
  skills:ODIN_SKILLS
});
export function odinDeploymentSnapshot(){
  return {...ODIN_ART,actorKind:'MERCENARY',level:1,statMode:'RANK_FIXED',attackStyle:'RANGED',
    skills:structuredClone(ODIN_SKILLS),pendingSkillIds:[],deploymentVersion:'odin-20261130-v1'};
}
export const odinCodexSkills=()=>ODIN_SKILLS.map(s=>({...s,target:s.targetRule==='all'?'적 전체':'적 1명',
  effect:`총 ${s.contactsMs.length}회 적중. PvE 계수 ${s.balance.damageRatio*100}%, PvP 계수 ${Math.round(s.balance.damageRatio*ODIN_PVP_RATIO*100)}%. ${s.targetRule==='all'?'생존한 적 전체에 피해를 나눕니다.':'선택한 적 한 명에게 집중합니다.'}`,
  trigger:'에너지 10 · 스킬 공통 재사용 2행동',bossRule:'보스 포함',counterplay:'방어·회피·보호막 적용',procRule:'서버가 기록한 적중 시점에 피해를 적용합니다.'
}));
