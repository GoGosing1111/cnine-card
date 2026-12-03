import {PRIME_COMBAT,PRIME_PVE_BALANCE,isPrime} from './mercenary-prime-requiem-v1.mjs';

export const AWAKENED_PRIME_CODE='V-947';
export const AWAKENED_PRIME_EVENT='MERCENARY_AWAKENED_PRIME_STRIKE';
export const AWAKENED_PRIME_MECHANIC='AWAKENED_PRIME_BLADE';
export const AWAKENED_PRIME_ROOT='assets/ui/project-v/mercenaries/awakened-prime-20261203/';
export const isAwakenedPrime=actor=>actor?.isMercenary===true&&(actor.code||actor.cardId)===AWAKENED_PRIME_CODE;
export const isPrimeFamily=actor=>isPrime(actor)||isAwakenedPrime(actor);
export const primeFamilyActionCredit=actors=>actors.some(a=>isPrimeFamily(a)&&a.alive!==false&&a.hp>0)?PRIME_COMBAT.actionCredit:1;
const millis=frames=>frames*1001/30;
// Source frame 149 is already in progress at the approved 5.000-second in-point.
const clips=[
  ['MS-1452','draw','접근 · 하단 교차베기','single',149,212,[166,176,188,193,202]],
  ['MS-1453','splinter','지면 창열 · 반월 세 번','all',212,261,[214,222,228,239,243,249]],
  ['MS-1454','fault','이중 검호 · 파쇄','all',261,301,[267,276,282,288]],
  ['MS-1455','fault-return','지열 고리 · 역베기','all',301,351,[315,327,333,344,347]],
  ['MS-1456','crossfire','섬광 · 파쇄 · 수직 분출','all',351,437,[356,361,371,377,384,402,411,422,429]],
  ['MS-1457','pursuit','공중 점화 · 추격 연참','single',437,530,[451,459,470,477,486,491,507,513,522,526]],
  ['MS-1458','orbit','회전 검륜 · 띄우기','all',530,603,[533,540,545,552,572,576,578,582,590,595]],
  ['MS-1459','furnace','지면 격발 · 지속 화주','all',603,730,[611,618,628,630,643,659,667,675,685,702,707,712,723]],
  ['MS-1460','beast','횡단 컷인 · 적색 투영체','all',730,816,[735,745,754,761,763,779,786,793,796,803]],
  ['MS-1461','gates','수직 파쇄 · 관통 연섬','single',816,872,[818,825,832,843,853,858,869]],
  ['MS-1462','descent','각성 종결기 · 붕괴','all',872,1014,[875,881,898,908,915,935,945,956,967,981,991,998]]
];
export const AWAKENED_PRIME_SKILLS=Object.freeze(clips.map(([id,key,name,targetRule,start,end,contacts])=>{
  const startMs=Math.max(5000,millis(start));
  return Object.freeze({id,key,name,targetRule,target:targetRule==='all'?'ALL_ENEMIES':'ENEMY',
    ready:true,role:'VANGUARD',mechanic:AWAKENED_PRIME_MECHANIC,startFrame:start,endFrame:end,
    durationMs:millis(end)-startMs,contactsMs:Object.freeze(contacts.map(frame=>Math.round(millis(frame)-startMs))),
    balance:PRIME_PVE_BALANCE});
}));
export const AWAKENED_PRIME_ART=Object.freeze({
  code:AWAKENED_PRIME_CODE,name:'각성 프라임',title:'',titleStatus:'DEFERRED_BY_USER',rank:'SSS',edition:'LIMITED',
  role:'VANGUARD',position:'FRONT',basePower:PRIME_COMBAT.basePower,accent:'#df1533',
  sourceArt:AWAKENED_PRIME_ROOT+'illustration.webp',thumbnailArt:AWAKENED_PRIME_ROOT+'portrait.webp',
  battleSprite:AWAKENED_PRIME_ROOT+'guard.webp',frame:'assets/ui/project-v/mercenaries/limited-20261002/frame-valter-slim-v3.png',
  artWindow:Object.freeze({left:5.957,top:5.794,width:88.086,height:88.086}),
  artOnly:false,releaseStatus:'BATTLE_RELEASED_ACQUISITION_LOCKED',acquisition:'LOCKED',
  acquisitionEnabled:false,packAcquisitionEnabled:false,craftAcquisitionEnabled:false,deploymentEnabled:true,
  skills:AWAKENED_PRIME_SKILLS,combatLinkDescription:'기본 전투력 3,000,000. 손등검의 검격과 적색 화주가 이어지며, 단일기 3종과 광역기 8종의 피해가 실제 타격마다 적용됩니다.'
});
export function awakenedPrimeDeploymentSnapshot(){
  return {...AWAKENED_PRIME_ART,actorKind:'MERCENARY',level:1,statMode:'RANK_FIXED',attackStyle:'MELEE',
    controlImmune:true,counterImmune:true,poisonImmune:true,skills:structuredClone(AWAKENED_PRIME_SKILLS),
    pendingSkillIds:[],deploymentVersion:'awakened-prime-20261203'};
}
export const awakenedPrimeCodexSkills=()=>AWAKENED_PRIME_SKILLS.map(skill=>({...skill,
  target:skill.targetRule==='all'?'적 전체':'적 1명',effect:`총 ${skill.contactsMs.length}회 타격. ${skill.targetRule==='all'?'생존한 적에게 피해를 분배합니다.':'선택한 적에게 피해를 집중합니다.'}`,
  trigger:'에너지 20 · 공통 재사용 3행동',bossRule:'보스 포함',counterplay:'방어·회피·보호막 적용',procRule:'타격 프레임마다 판정합니다.'
}));
