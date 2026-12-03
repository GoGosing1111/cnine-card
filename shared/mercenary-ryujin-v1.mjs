const freeze=v=>{if(v&&typeof v==='object'){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};
export const RYUJIN_CODE='V-958';
export const RYUJIN_CRAFT=freeze({
 key:'mercenary_ryujin_craft_v1',recipeCode:'WORKSHOP_RYUJIN',
 coinCost:5_000_000_000_000_000,masterStarCost:20_000_000_000,successRate:10,
 materials:[{itemCode:'RYUJIN_MASK',quantity:1},{itemCode:'RYUJIN_NECKLACE',quantity:1},
  {itemCode:'RYUJIN_BOOTS',quantity:1},{itemCode:'ARDEN_ENERGY',quantity:50}],
 description:'류진의 가면·목걸이·신발 각 1개, 아르덴 에너지 50개, 코인 5,000조, 마스터의 별 200억 개로 제작합니다. 매회 성공률 10% · 천장 없음. 실패 시에도 재료와 비용을 모두 소모합니다.'
});
export const RYUJIN_AREA_EVENT='MERCENARY_RYUJIN_AREA';
export const RYUJIN_AREA_MECHANIC='RYUJIN_CRIMSON_DOMAIN';
const basePower=4_000_000,statsReferencePower=1_123_200;
export const RYUJIN_COMBAT=freeze({
 version:2,basePower,statsReferencePower,statScale:basePower*1.10/statsReferencePower,
 speedReferencePower:1_080_000,speedScale:5.5,actionCredit:5.5,motionPlaybackRate:1,effectPlaybackRate:1,
 link:{attackPercent:6518.517175110388,hpPercent:4148.147293252065,shieldPercent:2384.4439406663955},
 basicCapScale:7.122505654622364,damageTakenScale:.14,basicDamageScale:2.2,areaDamageCapScale:2,pveFullDamageTargets:4
});
export const RYUJIN_PVP=freeze({version:'20261203-ryujin-v2',attackScale:1.36,durabilityScale:6.1});
export const RYUJIN_GENERAL_JOK_PRIORITY=freeze({"version":1,"tierGuard":16,"attackFloorScale":4.666666666666667,"durabilityFloorScale":18.666666666666668,"speedFloorScale":2});
export const RYUJIN_BASIC_FORMS=freeze([{"key":"basic-slash","name":"횡베기","visualMode":"attack_basic","target":"ENEMY","basicForm":true,"balance":{"damageRatio":2.2,"cooldownTurns":0,"cost":0},"id":"MS-1106","mechanic":"RYUJIN_BASIC_FORM"},{"key":"basic-double","name":"이단 연격","visualMode":"skill_double_cut","target":"ENEMY","basicForm":true,"balance":{"damageRatio":2.2,"cooldownTurns":0,"cost":0},"id":"MS-1107","mechanic":"RYUJIN_BASIC_FORM"},{"key":"basic-thrust","name":"혼령 찌르기","visualMode":"skill_thrust","target":"ENEMY","basicForm":true,"balance":{"damageRatio":2.2,"cooldownTurns":0,"cost":0},"id":"MS-1108","mechanic":"RYUJIN_BASIC_FORM"}]);
export const RYUJIN_AREA_SKILLS=freeze([{"key":"pressure","name":"검붉은 검압","visualMode":"skill_crescent","damageCapScale":3.6,"presentationVariants":["skill_dash","skill_launch","skill_return","skill_wave","skill_vortex","skill_helix","skill_air_slam","skill_crescent","skill_return_chase"],"target":"ALL_ENEMIES","pveOnly":true,"balance":{"damageRatio":60,"cooldownTurns":2,"cost":10},"id":"MS-1109","mechanic":"RYUJIN_CRIMSON_DOMAIN"},{"key":"twin-moon","name":"쌍월 검무","visualMode":"skill_twin","damageCapScale":4.3,"presentationVariants":["skill_orbit","skill_twin","skill_cross"],"target":"ALL_ENEMIES","pveOnly":true,"balance":{"damageRatio":72,"cooldownTurns":2,"cost":10},"id":"MS-1110","mechanic":"RYUJIN_CRIMSON_DOMAIN"},{"key":"finisher","name":"종결","visualMode":"skill_finisher","damageCapScale":5,"presentationVariants":["skill_finisher"],"target":"ALL_ENEMIES","pveOnly":true,"balance":{"damageRatio":84,"cooldownTurns":2,"cost":10},"id":"MS-1111","mechanic":"RYUJIN_CRIMSON_DOMAIN"}]);
const areaLimit=RYUJIN_COMBAT.pveFullDamageTargets;
const areaDescription=`일반 적은 ${areaLimit}명까지 각각 기술 계수를 전부 적용합니다. 대상이 더 많으면 ${areaLimit}명분을 나누며, 보스는 항상 전체 계수로 한 번 타격합니다.`;
const combatDescription=`기본 전투력 4,000,000. 일반 공격 피해 220%, 기본 피격 피해 ${Math.round((1-RYUJIN_COMBAT.damageTakenScale)*100)}% 경감. 행동 계수 5.5, 제어·반격·중독 면역. PvE 광역기는 검붉은 검압 6,000%, 쌍월 검무 7,200%, 종결 8,400%이며 에너지 10과 공통 재사용 2행동을 사용합니다. ${areaDescription} PvP 공격력은 ${RYUJIN_PVP.attackScale}배, 최대 체력과 방벽은 ${RYUJIN_PVP.durabilityScale}배입니다.`;
export const RYUJIN_ART=freeze({...{"code":"V-958","name":"류진","title":"","titleStatus":"DEFERRED_BY_USER","rank":"SSS","edition":"LIMITED","role":"VANGUARD","position":"FRONT","artOnly":false,"releaseStatus":"BATTLE_RELEASED_ACQUISITION_LOCKED","acquisition":"LOCKED","sourceArt":"assets/ui/project-v/mercenaries/ryujin-20261119/source-art-approved.png","thumbnailArt":"assets/ui/project-v/mercenaries/ryujin-20261119/source-art-approved.png","battleSprite":"assets/ui/project-v/mercenaries/ryujin-20261119/guard.png","frame":"assets/ui/project-v/mercenaries/limited-20261002/frame-valter-slim-v3.png","artWindow":{"left":5.957,"top":5.794,"width":88.086,"height":88.086},"accent":"#ff203a","basePower":4000000,"acquisitionEnabled":false,"packAcquisitionEnabled":false,"craftAcquisitionEnabled":false,"deploymentEnabled":true,"combatLinkDescription":combatDescription},skills:[...RYUJIN_BASIC_FORMS,...RYUJIN_AREA_SKILLS]});
export const isRyujin=a=>a?.isMercenary===true&&(a.code||a.cardId)===RYUJIN_CODE;
export const ryujinActionCredit=actors=>actors.some(a=>isRyujin(a)&&a.alive!==false&&a.hp>0)?RYUJIN_COMBAT.actionCredit:1;
export const ryujinIncomingDamage=(target,incoming)=>isRyujin(target)?Math.floor(Math.max(0,Number(incoming)||0)*RYUJIN_COMBAT.damageTakenScale):incoming;
export function ryujinDeploymentSnapshot(){return {...RYUJIN_ART,actorKind:'MERCENARY',level:1,statMode:'RANK_FIXED',attackStyle:'MELEE',skills:structuredClone(RYUJIN_AREA_SKILLS),pendingSkillIds:[],ryujinPolicyVersion:RYUJIN_COMBAT.version,deploymentVersion:RYUJIN_PVP.version};}
export const ryujinCodexSkills=()=>RYUJIN_ART.skills.map(s=>({...s,ready:true,target:s.basicForm?'적 1명':'적 전체',effect:s.basicForm?'검격으로 일반 공격 220%를 대상 하나에 한 번 적용합니다.':'PvE 계수 '+(s.balance.damageRatio*100).toLocaleString('ko-KR')+'%. '+areaDescription,trigger:s.basicForm?'일반 공격 · 횡베기 → 이단 연격 → 혼령 찌르기':'PVE · 에너지 10 · 광역기 공통 재사용 2행동',counterplay:'방어·보호막에 대응됩니다.',bossRule:'서버 전투 규칙 적용',procRule:'대상당 한 번 · 분신과 잔상은 피해를 추가하지 않습니다.'}));
