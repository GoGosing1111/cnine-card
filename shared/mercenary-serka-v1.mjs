import {RYUJIN_COMBAT} from './mercenary-ryujin-v1.mjs';
import {PRIME_ZERO_PVP} from './mercenary-zero-v1.mjs';

export const SERKA_CODE='V-956';
export const SERKA_EVENT='MERCENARY_SERKA_VOLLEY';
export const SERKA_IMPACT_EVENT='serka-impact';
export const SERKA_MECHANIC='SERKA_DUAL_REVOLVER';
const basePower=3_250_000;
const scale=basePower/RYUJIN_COMBAT.basePower;
export const SERKA_COMBAT=Object.freeze({
  basePower,statsReferencePower:RYUJIN_COMBAT.statsReferencePower,statScale:basePower/RYUJIN_COMBAT.statsReferencePower,
  speedReferencePower:RYUJIN_COMBAT.speedReferencePower,speedScale:RYUJIN_COMBAT.speedScale*scale,actionCredit:RYUJIN_COMBAT.actionCredit*scale,
  link:Object.freeze({attackPercent:RYUJIN_COMBAT.link.attackPercent*scale,hpPercent:RYUJIN_COMBAT.link.hpPercent*scale,
    shieldPercent:(RYUJIN_COMBAT.link.shieldPercent+60)*scale-60}),
  basicDamageScale:RYUJIN_COMBAT.basicDamageScale,basicCapScale:RYUJIN_COMBAT.basicCapScale*scale,
  damageTakenScale:.20,pvp:PRIME_ZERO_PVP,pveFullDamageTargets:2
});
export const isSerka=actor=>actor?.isMercenary===true&&(actor.code||actor.cardId)===SERKA_CODE;
export const serkaActionCredit=actors=>actors.some(a=>isSerka(a)&&a.alive!==false&&a.hp>0)?SERKA_COMBAT.actionCredit:1;
export const SERKA_PVP_RATIO=.08;
// Contact times are the approved muzzle-to-impact timeline, in real milliseconds.
export const SERKA_SKILLS=Object.freeze([
  ['MS-1391','basic','퀵 드로우','ENEMY',40,1001,[256,433,611]],
  ['MS-1392','cross','더블 탭','ENEMY',48,1531,[328,393,549,622,710,847,921,1035,1141]],
  ['MS-1393','slide','슬라이딩 파이어','ALL_ENEMIES',51,1584,[445,549,669,802,969]],
  ['MS-1394','wheel','턴오버 난사','ALL_ENEMIES',54,1720,[429,573,725,881,1024,1120,1245]],
  ['MS-1395','rain','에어리얼 발리','ALL_ENEMIES',56,1952,[493,577,665,834,981,1141,1253]],
  ['MS-1396','gate','데드 스트레이트','ENEMY',65,1760,[812,978]],
  ['MS-1397','eclipse','리버스 패스','ALL_ENEMIES',59,2080,[581,653,754,821,1061,1149,1293,1501]],
  ['MS-1398','finale','낙일의 탄막','ALL_ENEMIES',76,3240,[469,549,802,999,1181,1341,1429,1557,1737,1885,2077,2157,2369,2559,2603]],
  ['MS-1399','pressure','스텝 제압사격','ENEMY',60,1772,[282,354,425,508,578,648,737,884,965,1124,1190,1382]],
  ['MS-1400','hold','브레이크 더블 탭','ENEMY',58,992,[392,469]],
  ['MS-1401','bank','리바운드 샷','ENEMY',57,1456,[451,527,708,912]],
  ['MS-1402','return','리턴 호크','ENEMY',62,2266,[542,706,958,1382,1570,1816]],
  ['MS-1403','smoke','스모크 트리거','ALL_ENEMIES',65,2032,[433,509,659,736,868,956,1169,1244,1461]],
  ['MS-1404','lastlight','황야의 종언','ALL_ENEMIES',84,4384,[600,761,826,955,1076,1216,1366,1450,1584,1794,1876,2062,2319,2408,3076,3672]]
].map(([id,key,name,target,damageRatio,durationMs,contactsMs])=>Object.freeze({
  id,key,name,target,mechanic:SERKA_MECHANIC,role:'MARKSMAN',ready:true,durationMs,contactsMs:Object.freeze(contactsMs),
  targetRule:target==='ALL_ENEMIES'?'all':'single',balance:Object.freeze({damageRatio,cooldownTurns:2,cost:10})
})));
const areaTargets=SERKA_COMBAT.pveFullDamageTargets;
const areaDescription=`PvE 광역 사격은 적 ${areaTargets}명까지 각각 전체 피해를 주며, 더 많으면 ${areaTargets}명분을 나눕니다. PvP 광역 사격은 1명분을 나눕니다.`;
const root='assets/ui/project-v/mercenaries/serka-20261129/';
export const SERKA_ART=Object.freeze({
  code:SERKA_CODE,name:'세르카',title:'',titleStatus:'DEFERRED_BY_USER',rank:'SSS',edition:'LIMITED',role:'MARKSMAN',position:'REAR',
  sourceArt:root+'illustration.webp',thumbnailArt:root+'portrait.webp',battleSprite:root+'guard.webp',
  frame:'assets/ui/project-v/mercenaries/limited-20261002/frame-valter-slim-v3.png',
  artWindow:{left:5.957,top:5.794,width:88.086,height:88.086},accent:'#ffd394',basePower,artOnly:false,
  releaseStatus:'BATTLE_RELEASED_ACQUISITION_LOCKED',acquisition:'LOCKED',acquisitionEnabled:false,packAcquisitionEnabled:false,
  craftAcquisitionEnabled:false,deploymentEnabled:true,skills:SERKA_SKILLS,
  combatLinkDescription:`쌍리볼버로 단일 사격 7종과 광역 사격 7종을 순환합니다. 기본 피격 피해를 ${Math.round((1-SERKA_COMBAT.damageTakenScale)*100)}% 줄입니다. PvP에서는 공격력이 ${SERKA_COMBAT.pvp.attackScale}배, 최대 체력과 시작 방벽이 ${SERKA_COMBAT.pvp.durabilityScale}배입니다. ${areaDescription}`
});
export function serkaDeploymentSnapshot(){
  return {...SERKA_ART,actorKind:'MERCENARY',level:1,statMode:'RANK_FIXED',attackStyle:'RANGED',
    skills:structuredClone(SERKA_SKILLS),pendingSkillIds:[],deploymentVersion:'serka-20261205-v2'};
}
export const serkaCodexSkills=()=>SERKA_SKILLS.map(s=>({...s,target:s.targetRule==='all'?'적 전체':'적 1명',
  effect:`총 ${s.contactsMs.length}타. PvE 계수 ${s.balance.damageRatio*100}%, PvP 계수 ${Math.round(s.balance.damageRatio*SERKA_PVP_RATIO*100)}%.${s.targetRule==='all'?' '+areaDescription:''}`,
  trigger:'에너지 10 · 스킬 공통 재사용 2행동',bossRule:'보스 포함',counterplay:'방어·회피·보호막 적용',procRule:'탄착 시점마다 피해를 한 번씩 적용합니다.'
}));
