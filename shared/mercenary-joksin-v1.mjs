export const JOKSIN_CODE = 'V-948';
export const JOKSIN_EVENT = 'MERCENARY_JOKSIN_STRIKE';
export const JOKSIN_IMPACT_EVENT = 'joksin-impact';
export const JOKSIN_MECHANIC = 'JOKSIN_THUNDER_SWORD';
export const JOKSIN_ART_ROOT = 'assets/ui/project-v/mercenaries/joksin-20261202/';
export const JOKSIN_PVP_RATIO = 0.12;
const basePower = 5_000_000;
const statsReferencePower = 1_123_200;
export const JOKSIN_COMBAT = Object.freeze({
  basePower, statsReferencePower, statScale: basePower * 1.8 / statsReferencePower,
  speedReferencePower: 1_080_000, speedScale: 6.5, actionCredit: 6.5,
  link: Object.freeze({attackPercent: 14_700, hpPercent: 9_400, shieldPercent: 5_400}),
  basicDamageScale: 4.4, basicCapScale: 16, damageTakenScale: 0.05,
  pvp: Object.freeze({version:'20261202-joksin', attackScale:1.65, durabilityScale:7.5}),
  pveDamageScale:1.25, pvpSkillCap:4
});
export const isJoksin = actor => actor?.isMercenary === true && (actor.code || actor.cardId) === JOKSIN_CODE;
export const joksinActionCredit = team =>
  team.some(actor => isJoksin(actor) && actor.alive !== false && actor.hp > 0) ? JOKSIN_COMBAT.actionCredit : 1;

// Contact frames use the approved 30 fps atlas. Charge, travel and recovery do not spend damage.
const casts = [
  ['MS-1440','descent','공중 낙섬','single',108,19,[5,11]],
  ['MS-1441','halfmoon','반월 검광','all',120,21,[2,7]],
  ['MS-1442','orbit','광역 발도술','all',160,23,[5]],
  ['MS-1443','riser','사선 상승섬','single',118,21,[11]],
  ['MS-1444','spire','솟는 뇌주','all',144,17,[5]],
  ['MS-1445','relay','청영 왕복','single',132,18,[7]],
  ['MS-1446','waves','환영검무','all',172,52,[1,5,8,13,16,20,24]],
  ['MS-1447','horizon','수평 뇌광','all',148,26,[4]],
  ['MS-1448','crossfire','교차 섬광','all',156,54,[4,7,12,15,19,22,26,30,43]],
  ['MS-1449','storm','연속 낙뢰진','all',168,84,[1,6,12,18,26,34,41,50,56,69]],
  ['MS-1450','mirage','뇌광 분신난무','all',180,188,[11,61,98,106,171,173]],
  ['MS-1451','finale','뇌광 종결','all',200,251,[13,37,52,62,70,80,85,103,138,146,152,158,172,212,224,241]]
];
export const JOKSIN_SKILLS = Object.freeze(casts.map(([id,key,name,targetRule,damageRatio,frames,contacts]) =>
  Object.freeze({id,key,name,targetRule,pveTargetRule:['riser','relay'].includes(key)?'all':targetRule,target:targetRule==='all'?'ALL_ENEMIES':'ENEMY',role:'VANGUARD',
    mechanic:JOKSIN_MECHANIC,ready:true,durationMs:frames*1000/30,
    contactsMs:Object.freeze(contacts.map(frame=>Math.round(frame*1000/30))),
    balance:Object.freeze({damageRatio,cooldownTurns:2,cost:10})
  })
));
export function joksinSkillsForMode(mode){
  const skills=structuredClone(JOKSIN_SKILLS);
  if(mode==='PVE')for(const s of skills){
    s.targetRule=s.pveTargetRule;
    s.target=s.targetRule==='all'?'ALL_ENEMIES':'ENEMY';
  }
  return skills;
}
export const JOKSIN_ART = Object.freeze({
  code:JOKSIN_CODE,name:'족신',title:'',titleStatus:'DEFERRED_BY_USER',rank:'SSS',edition:'LIMITED',
  role:'VANGUARD',position:'FRONT',sourceArt:JOKSIN_ART_ROOT+'illustration.webp',
  thumbnailArt:JOKSIN_ART_ROOT+'portrait.webp',battleSprite:JOKSIN_ART_ROOT+'guard.webp',
  frame:'assets/ui/project-v/mercenaries/limited-20261002/frame-valter-slim-v3.png',
  artWindow:Object.freeze({left:5.957,top:5.794,width:88.086,height:88.086}),accent:'#ffe373',basePower,
  artOnly:false,releaseStatus:'BATTLE_RELEASED_ACQUISITION_LOCKED',acquisition:'LOCKED',
  acquisitionEnabled:false,packAcquisitionEnabled:false,craftAcquisitionEnabled:false,deploymentEnabled:true,
  combatLinkDescription:'기본 전투력 5,000,000. 일반 공격 피해는 PvE 550%, PvP 440%이며 기본 피격 피해를 95% 경감합니다. PvE에서는 공중 낙섬이 단일 대상, 나머지 11종이 적 전체를 타격하며 각 적에게 기술 계수를 온전히 적용합니다. PvP는 단일기 3종과 총 피해를 나누는 광역기 9종을 사용합니다.',
  skills:JOKSIN_SKILLS
});
export function joksinDeploymentSnapshot(){
  return {...JOKSIN_ART,actorKind:'MERCENARY',level:1,statMode:'RANK_FIXED',attackStyle:'MELEE',
    controlImmune:true,counterImmune:true,poisonImmune:true,
    skills:structuredClone(JOKSIN_SKILLS),pendingSkillIds:[],deploymentVersion:'joksin-20261202-v1'};
}
export const joksinCodexSkills=()=>JOKSIN_SKILLS.map(skill=>({...skill,
  target:skill.targetRule===skill.pveTargetRule?(skill.targetRule==='all'?'적 전체':'적 1명'):'PvE 적 전체 · PvP 적 1명',
  effect:`총 ${skill.contactsMs.length}타. PvE는 ${skill.pveTargetRule==='all'?'생존한 적 각각에':'선택한 적 1명에게'} ${Math.round(skill.balance.damageRatio*JOKSIN_COMBAT.pveDamageScale*100)}%. PvP는 ${Math.round(skill.balance.damageRatio*JOKSIN_PVP_RATIO*100)}%의 피해를 ${skill.targetRule==='all'?'적 전체에 나눕니다.':'적 1명에게 입힙니다.'}`,
  trigger:'에너지 10 · 공통 재사용 2행동',bossRule:'보스 포함',counterplay:'방어·회피·보호막 적용',
  procRule:'각 검격과 낙뢰의 적중 시점마다 서버가 피해를 한 번 적용합니다.'
}));
