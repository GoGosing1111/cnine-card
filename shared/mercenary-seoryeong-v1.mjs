export const SEORYEONG_CODE='V-946';
export const SEORYEONG_EVENT='MERCENARY_SEORYEONG_STRIKE';
export const SEORYEONG_MECHANIC='SEORYEONG_GAUNTLET';
export const SEORYEONG_ROOT='assets/ui/project-v/mercenaries/seoryeong-20261205/';
const basePower=4_500_000;
const statsReferencePower=1_123_200;
export const SEORYEONG_COMBAT=Object.freeze({
  basePower,statsReferencePower,statScale:basePower*1.23/statsReferencePower,
  speedReferencePower:1_080_000,speedScale:6.0,actionCredit:6.2,
  link:Object.freeze({attackPercent:8370,hpPercent:5400,shieldPercent:3090}),
  basicDamageScale:3.1,basicCapScale:10.4,damageTakenScale:.11,
  pvp:Object.freeze({version:'seoryeong-20261205',attackScale:1.50,durabilityScale:6.4}),
  pvpSkillRatio:.095,pvpSkillCap:3.0,pveFullDamageTargets:8
});
export const isSeoryeong=actor=>actor?.isMercenary===true&&(actor.code||actor.cardId)===SEORYEONG_CODE;
export const seoryeongActionCredit=actors=>actors.some(a=>isSeoryeong(a)&&a.alive!==false&&a.hp>0)?SEORYEONG_COMBAT.actionCredit:1;

// The 15 casts and their 110 contacts use the approved 30000/1001 fps battle resources.
const casts=[
  ['MS-1463','entry','접근 · 회전 연타','all',88,210,298,[244,249,255,262,271,283,294]],
  ['MS-1464','inside','밀착 연격','single',84,298,365,[301,308,315,324,330,338,347,352,361]],
  ['MS-1465','slip','회피 · 역습','single',82,365,426,[373,390,400,415]],
  ['MS-1466','wheel','허리 회전 · 올려치기','all',96,426,487,[438,447,452,458,463,468,474,479]],
  ['MS-1467','chase','전진 추격','single',90,487,556,[491,503,512,521,529,545,552]],
  ['MS-1468','pivot','반회전 · 재진입','single',93,556,617,[561,575,586,591,596,601,607]],
  ['MS-1469','lattice','공중 교차 연격','all',108,617,756,[626,641,648,656,668,677,683,690,698,706,713,727,749]],
  ['MS-1470','echo','착지 · 잔류 연타','single',87,756,800,[764,772,781,791]],
  ['MS-1471','quake','횡이동 · 지면 파쇄','all',108,800,947,[823,831,846,875,890,908,918,937]],
  ['MS-1472','redline','적색 궤도 난타','all',112,947,1109,[952,960,972,978,998,1015,1025,1034,1042,1049,1061,1071,1085]],
  ['MS-1473','relay','이탈 · 재추격','single',92,1109,1178,[1113,1121,1133,1140,1147,1165,1171]],
  ['MS-1474','breaker','적색 관통 · 분쇄','all',110,1178,1255,[1187,1197,1218,1236]],
  ['MS-1475','counter','축적 · 반격 충격파','all',109,1255,1320,[1258,1289,1297]],
  ['MS-1476','chain','근거리 선회 · 회수','all',97,1320,1397,[1326,1332,1345,1351,1357,1363,1372,1379,1393]],
  ['MS-1477','awakening','각성 · 문장 개방과 종결타','all',122,1397,1609,[1420,1441,1513,1531,1559,1570,1583]]
];
const ms=frames=>frames*1001/30;
export const SEORYEONG_SKILLS=Object.freeze(casts.map(([id,key,name,targetRule,damageRatio,startFrame,endFrame,contacts])=>Object.freeze({
  id,key,name,targetRule,target:targetRule==='all'?'ALL_ENEMIES':'ENEMY',role:'VANGUARD',ready:true,
  mechanic:SEORYEONG_MECHANIC,startFrame,endFrame,durationMs:ms(endFrame-startFrame),
  contactsMs:Object.freeze(contacts.map(f=>Math.round(ms(f-startFrame)))),
  balance:Object.freeze({damageRatio,cooldownTurns:2,cost:10})
})));
export const SEORYEONG_ART=Object.freeze({
  code:SEORYEONG_CODE,name:'서령',title:'',titleStatus:'DEFERRED_BY_USER',rank:'SSS',edition:'LIMITED',
  role:'VANGUARD',position:'FRONT',basePower,accent:'#cba76a',
  sourceArt:SEORYEONG_ROOT+'illustration.webp',thumbnailArt:SEORYEONG_ROOT+'portrait.webp',
  battleSprite:SEORYEONG_ROOT+'guard.webp',frame:'assets/ui/project-v/mercenaries/limited-20261002/frame-valter-slim-v3.png',
  artWindow:Object.freeze({left:5.957,top:5.794,width:88.086,height:88.086}),
  artOnly:false,releaseStatus:'BATTLE_RELEASED_ACQUISITION_LOCKED',acquisition:'LOCKED',
  acquisitionEnabled:false,packAcquisitionEnabled:false,craftAcquisitionEnabled:false,deploymentEnabled:true,
  skills:SEORYEONG_SKILLS,combatLinkDescription:'기본 전투력 4,500,000. 건틀릿으로 단일기 6종과 광역기 9종을 사용합니다. 기본 행동 계수 6.2, 평타 피해 310%, 받는 피해 89% 경감. PvE 광역기는 적 8명까지 각 대상에게 전체 기술 피해를 줍니다.'
});
export function seoryeongDeploymentSnapshot(){
  return {...SEORYEONG_ART,actorKind:'MERCENARY',level:1,statMode:'RANK_FIXED',attackStyle:'MELEE',
    controlImmune:true,counterImmune:true,poisonImmune:true,skills:structuredClone(SEORYEONG_SKILLS),
    pendingSkillIds:[],deploymentVersion:'seoryeong-20261205'};
}
export const seoryeongCodexSkills=()=>SEORYEONG_SKILLS.map(skill=>({...skill,
  target:skill.targetRule==='all'?'적 전체':'적 1명',
  effect:`총 ${skill.contactsMs.length}타. PvE 계수 ${skill.balance.damageRatio*100}%, PvP 계수 ${Math.round(skill.balance.damageRatio*SEORYEONG_COMBAT.pvpSkillRatio*100)}%. ${skill.targetRule==='all'?'PvE는 8명분까지, PvP는 1명분의 피해를 분배합니다.':'선택한 적을 집중 타격합니다.'}`,
  trigger:'에너지 10 · 공통 재사용 2행동',bossRule:'보스 포함',counterplay:'방어·회피·보호막 적용',procRule:'각 주먹의 접촉 프레임에 피해를 한 번 적용합니다.'
}));
