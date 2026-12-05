import {SEORYEONG_CODE,SEORYEONG_COMBAT,SEORYEONG_MECHANIC,isSeoryeong,seoryeongActionCredit,seoryeongDeploymentSnapshot} from '../shared/mercenary-seoryeong-v1.mjs';
import {AWAKENED_PRIME_CODE,AWAKENED_PRIME_ART,AWAKENED_PRIME_COMBAT,awakenedPrimeSkillsForMode,AWAKENED_PRIME_MECHANIC,isAwakenedPrime,primeFamilyActionCredit} from '../shared/mercenary-awakened-prime-v1.mjs';
import {JOKSIN_CODE,JOKSIN_ART,joksinSkillsForMode,JOKSIN_COMBAT,JOKSIN_MECHANIC,isJoksin,joksinActionCredit} from '../shared/mercenary-joksin-v1.mjs';
import {ODIN_ART,ODIN_CODE,ODIN_SKILLS,ODIN_COMBAT,ODIN_MECHANIC,isOdin,odinActionCredit} from '../shared/mercenary-odin-v1.mjs';
import {SERKA_ART,SERKA_CODE,SERKA_SKILLS,SERKA_COMBAT,SERKA_MECHANIC,isSerka,serkaActionCredit} from '../shared/mercenary-serka-v1.mjs';
import {SAINT_ART,SAINT_CODE,SAINT_SKILLS,SAINT_COMBAT,SAINT_MECHANIC,isLightningSaint,saintActionCredit} from '../shared/mercenary-lightning-saint-v1.mjs';
import {RYUJIN_CODE,RYUJIN_COMBAT,RYUJIN_AREA_SKILLS,RYUJIN_AREA_MECHANIC,isRyujin,ryujinActionCredit} from '../shared/mercenary-ryujin-v1.mjs';
import {resolveLightningSaint,resolveSerka,resolveOdin,resolveJoksin,resolveSeoryeong,resolveAwakenedPrime} from './_mercenary_lightning_saint.js';
import {resolveRyujinArea} from './_mercenary_ryujin.js';
import {ASTRA_CODE,ASTRA_COMBAT,ASTRA_SKILLS,ASTRA_MECHANIC,isAstra,astraActionCredit} from '../shared/mercenary-astra-v1.mjs';
import {JIN_JOKRO_CODE,JIN_JOKRO_COMBAT,JIN_JOKRO_AREA_SKILLS,JIN_JOKRO_AREA_MECHANIC,isJinJokro,jinJokroActionCredit} from '../shared/mercenary-jin-jokro-v1.mjs';
import {HELIOS_KING_CODE,HELIOS_KING_COMBAT,HELIOS_KING_AREA_SKILLS,HELIOS_KING_AREA_MECHANIC,isHeliosKing,heliosKingActionCredit} from '../shared/mercenary-helios-king-v1.mjs';
import {resolveJinJokroArea} from './_mercenary_jin_jokro.js';
import {resolveHeliosKingArea} from './_mercenary_helios_king.js';
import {resolveHakuyaArea} from './_mercenary_hakuya.js';
import {HAKUYA_CODE,HAKUYA_COMBAT,HAKUYA_AREA_SKILL,HAKUYA_AREA_MECHANIC,isHakuya,hakuyaActionCredit} from '../shared/mercenary-hakuya-v1.mjs';
import {HEUKMU_CODE,HEUKMU_COMBAT,HEUKMU_AREA_SKILLS,HEUKMU_AREA_MECHANIC,isHeukmu,heukmuActionCredit} from '../shared/mercenary-heukmu-v1.mjs';
import {resolveHeukmuArea} from './_mercenary_heukmu.js';
import {KAMISHIRO_CODE,KAMISHIRO_COMBAT,KAMISHIRO_AREA_SKILLS,KAMISHIRO_AREA_MECHANIC,isKamishiro,kamishiroActionCredit} from '../shared/mercenary-kamishiro-v1.mjs';
import {resolveKamishiroArea} from './_mercenary_kamishiro.js';
import {CARDGU_CODE,CARDGU_COMBAT,CARDGU_AREA_SKILLS,CARDGU_AREA_MECHANIC,isCardgu,cardguActionCredit} from '../shared/mercenary-cardgu-v1.mjs';
import {resolveCardguArea} from './_mercenary_cardgu.js';
import {REVAN_CODE,REVAN_COMBAT,REVAN_AREA_SKILL,REVAN_AREA_MECHANIC,isRevan,revanActionCredit} from '../shared/mercenary-revan-v1.mjs';
import {resolveRevanArea} from './_mercenary_revan.js';
import {BLACKCROWN_MECHANIC,isBlackcrown} from '../shared/mercenary-blackcrown-combat-v1.mjs';
import {blackcrownTargets,resolveBlackcrownCast} from './_mercenary_blackcrown.js';
import {AWAKENED_OMEGA_CODE,AWAKENED_OMEGA_COMBAT,AWAKENED_OMEGA_SKILLS,AWAKENED_OMEGA_MECHANIC,isAwakenedOmega,awakenedOmegaActionCredit} from '../shared/mercenary-awakened-omega-v1.mjs';
import {awakenedOmegaTargets,resolveAwakenedOmegaCast} from './_mercenary_awakened_omega.js';
import {BLUE_GEAR_MECHANIC,blueGearProfile,blueGearSkills} from '../shared/mercenary-blue-gear-v1.mjs';
import {RAZAK_CODE,RAZAK_COMBAT,razakActionCredit,RAZAK_SKILLS,RAZAK_MECHANIC,isRazak} from '../shared/mercenary-razak-v1.mjs';
import {razakTargets,resolveRazakCast} from './_mercenary_razak.js';
import {mercenaryModeAllowed} from '../shared/mercenary-eunseol-v1.mjs';
import {NAMSUDAENG_MECHANIC,isBloodmoonNamsudaeng} from '../shared/mercenary-bloodmoon-namsudaeng-v1.mjs';
import {namsudaengTargets,resolveNamsudaengCast} from './_mercenary_bloodmoon_namsudaeng.js';
import {EUNSEOL_CODE,EUNSEOL_COMBAT,EUNSEOL_AREA_SKILL,EUNSEOL_AREA_MECHANIC,isEunseol,eunseolActionCredit} from '../shared/mercenary-eunseol-v1.mjs';
import {resolveEunseolArea} from './_mercenary_eunseol.js';
import {GENERAL_JOK_CODE,GENERAL_JOK_COMBAT,GENERAL_JOK_AREA_SKILLS,GENERAL_JOK_AREA_MECHANIC,isGeneralJok,generalJokActionCredit} from '../shared/mercenary-general-jok-v1.mjs';
import {resolveGeneralJokArea} from './_mercenary_general_jok.js';
import {PRIME_CODE,PRIME_COMBAT,PRIME_PVE_BALANCE,PRIME_AREA_SKILLS,PRIME_AREA_MECHANIC,isPrime} from '../shared/mercenary-prime-requiem-v1.mjs';
import {resolvePrimeArea} from './_mercenary_prime_requiem.js';
import {ZERO_CODE,ZERO_COMBAT,ZERO_PVE_BALANCE,ZERO_AREA_SKILLS,ZERO_AREA_MECHANIC,isZero,zeroActionCredit} from '../shared/mercenary-zero-v1.mjs';
import {resolveZeroArea} from './_mercenary_zero.js';
import {LEONEL_CODE,LEONEL_COMBAT,LEONEL_AREA_SKILL,LEONEL_AREA_MECHANIC,isLeonel,leonelActionCredit} from '../shared/mercenary-leonel-v1.mjs';
import {resolveLeonelArea} from './_mercenary_leonel.js';
import {IMPERIAL_ARCHER_COMBAT,isImperialArcher,imperialArcherCredit,imperialArcherBasicScale,imperialArcherCap,imperialArcherTargets,resolveImperialArcherCast,ARCHER_VOLLEY,ARCHER_RAIN} from '../shared/mercenary-kangyun-v1.mjs';
import {JOKRO_CODE,JOKRO_COMBAT,JOKRO_AREA_SKILL,JOKRO_AREA_MECHANIC,isJokro,jokroActionCredit} from '../shared/mercenary-jokro-v1.mjs';
import {resolveJokroArea} from './_mercenary_jokro.js';
import {mercenaryGrowthActionCredit} from '../shared/mercenary-growth-review-v2.mjs';
import {pvpPowerDamageMultiplier} from '../shared/pvp-power-balance-v1.mjs';
import {SHIRANUI_CODE,SHIRANUI_COMBAT,SHIRANUI_AREA_SKILL,SHIRANUI_AREA_MECHANIC,isShiranui,shiranuiActionCredit} from '../shared/mercenary-shiranui-v1.mjs';
import {resolveShiranuiArea} from './_mercenary_shiranui.js';
import {BERKAN_CODE,BERKAN_SKILL_ID,BERKAN_CAP_SCALE,BERKAN_MECHANIC,BERKAN_AREA_MECHANIC,isBerkanAreaSkill,BERKAN_TEMPO,berkanActionCredit,berkanPvpBasicDamageScale,berkanStarfallCapScale,berkanVolleyTargets} from '../shared/mercenary-berkan-v1.mjs';
import {resolveBerkanStarfall,resolveBerkanArrowRain} from './_mercenary_berkan.js';
import {iconHealingAmount} from '../shared/icon-roles-v1.mjs';
import {SNIPER_ORIKKUNG_SKILL_ID,SNIPER_ORIKKUNG_CAP_SCALE} from '../shared/mercenary-sniper-orikkung-v1.mjs';
import {resolveCryvernCrown} from './_mercenary_cryvern.js';
import {CRYVERN_SKILL_ID,CRYVERN_CAP_SCALE,cryvernPvpBasicDamageScale,cryvernCrownCapScale} from '../shared/mercenary-cryvern-v1.mjs';
import {resolveHeukwolCombo} from './_mercenary_heukwol.js';
import {apocalypseSealed,apocalypseHealing,clearApocalypseStatus} from './_apocalypse_legion.js';
import {validateMercenaryCombat} from '../shared/mercenary-combat-policy-v1.mjs';
import {mercenaryEquipmentPower,mercenaryPvpEquipmentEffects,mercenaryEquipmentPolishEffects} from '../shared/mercenary-equipment-v1.mjs';
import {individualMercenaryBonuses} from '../shared/mercenary-unique-equipment-v1.mjs';
import {applyPveEquipmentGrowth,applyPvpMercenaryEquipmentGrowth} from '../shared/equipment-combat-growth-v1.mjs';
import {MERCENARY_POWER_STANDARD} from '../shared/equipment-mercenary-power-v1.mjs';
import {MERCENARY_COMBAT_LINK,mercenaryEffectiveAttack,mercenaryPvpTierOffense} from '../shared/mercenary-combat-link-v2103.mjs';
import {mercenaryAttackStyle} from '../shared/mercenary-attack-style-v1.mjs';
import {isRangedMercenarySkill,rangedMercenaryProfile,rangedMercenaryPvpScale,cheongaHigherTierPvpScale} from '../shared/mercenary-ranged-balance-v1.mjs';
import {isMercenaryGuardSkill,MERCENARY_GUARD_BASIC_SCALE,mercenaryWardPercent} from '../shared/mercenary-guard-balance-v1.mjs';
import {isMercenaryMoonDrawSkill} from '../shared/mercenary-moon-draw-v1.mjs';
import {resolveMangisaVolley} from './_mercenary_mangisa.js';
import {resolveRagnielJudgment} from './_mercenary_ragniel.js';
import {VALTER_CODE,VALTER_COMBAT,VALTER_AREA_SKILL,VALTER_AREA_MECHANIC,isValter,valterActionCredit} from '../shared/mercenary-valter-v1.mjs';
import {resolveValterArea} from './_mercenary_valter.js';
import {HELIOS_CODE,HELIOS_COMBAT,HELIOS_AREA_SKILL,HELIOS_AREA_MECHANIC,isHelios,heliosActionCredit,normalizeHeliosCredit,heliosCreditLimit} from '../shared/mercenary-helios-v1.mjs';
import {JINMU_CODE,JINMU_COMBAT,JINMU_AREA_SKILL,JINMU_AREA_MECHANIC,isJinmu,jinmuActionCredit} from '../shared/mercenary-jinmu-v1.mjs';
import {resolveJinmuArea} from './_mercenary_jinmu.js';
import {KAIRON_CODE,KAIRON_COMBAT,KAIRON_AREA_SKILL,KAIRON_AREA_MECHANIC,isKairon,kaironActionCredit} from '../shared/mercenary-kairon-v1.mjs';
import {resolveKaironArea} from './_mercenary_kairon.js';
import {resolveHeliosArea} from './_mercenary_helios.js';
import {AZANT_CODE,AZANT_VOLLEY_SKILL,AZANT_VOLLEY_MECHANIC,AZANT_AREA_MECHANIC,AZANT_COMBAT,azantActionCredit,azantPvpBasicDamageScale,azantVolleyCapScale} from '../shared/mercenary-azant-v1.mjs';
import {resolveAzantCast} from './_mercenary_azant.js';
import {SS_LIMITED_COMBAT,SS_LIMITED_BALANCE_VERSION,SS_LIMITED_TEMPO,ssLimitedActionCredit,ssLimitedProfile} from '../shared/mercenary-ss-limited-v1.mjs';
import {halloweenBarrierScale} from '../shared/mercenary-halloween-combat-v1.mjs';
import {ssRearPveInterval,ssRearPveHealing} from '../shared/mercenary-ss-rear-pve-v1.mjs';
const living=x=>x?.alive!==false&&x?.hp>0&&!x?.untargetable&&!x?.isBattleSuit;
const sovereign=a=>isSeoryeong(a)||isAwakenedPrime(a)||isJoksin(a)||isOdin(a)||isSerka(a)||isLightningSaint(a)||isRyujin(a)||isJinJokro(a)||isHeliosKing(a)||isHakuya(a)||isRevan(a)||isAwakenedOmega(a)||isEunseol(a)||isGeneralJok(a)||isPrime(a)||isZero(a)||isLeonel(a)||isJokro(a)||isValter(a)||isHelios(a)||isJinmu(a)||isKairon(a)||isShiranui(a);
const ordered=team=>team.filter(living).sort((a,b)=>a.slot-b.slot||String(a.id).localeCompare(String(b.id)));
const front=team=>{const all=ordered(team),rows=all.filter(x=>x.row==='FRONT');return rows.length?rows:all.slice(0,1);};
const weakest=team=>ordered(team).sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp||a.slot-b.slot)[0];
// Rank power is fixed while ordinary cards include unbounded equipment power.
// The mercenary remains targetable, but its reserved action is additional:
// released fighters use their captured cadence without replacing a card,
// advancing its gauge, or consuming the five-card battle's action budget.
// Natural mercenary turns clear the debt; suit shots and enemy turns cannot.
export const mercenaryBaseActionCredit=actors=>Math.max(imperialArcherCredit(actors),azantActionCredit(actors),berkanActionCredit(actors),valterActionCredit(actors),heliosActionCredit(actors),awakenedOmegaActionCredit(actors),jinmuActionCredit(actors),kaironActionCredit(actors),shiranuiActionCredit(actors),hakuyaActionCredit(actors),revanActionCredit(actors),eunseolActionCredit(actors),cardguActionCredit(actors),kamishiroActionCredit(actors),jinJokroActionCredit(actors),serkaActionCredit(actors),joksinActionCredit(actors),odinActionCredit(actors),seoryeongActionCredit(actors),saintActionCredit(actors),ryujinActionCredit(actors),heliosKingActionCredit(actors),heukmuActionCredit(actors),generalJokActionCredit(actors),primeFamilyActionCredit(actors),zeroActionCredit(actors),leonelActionCredit(actors),jokroActionCredit(actors),ssLimitedActionCredit(actors),astraActionCredit(actors),razakActionCredit(actors));
export function mercenaryTurnCadence(teams){
 if([...teams.A,...teams.B].some(actor=>actor.ownerId))return duoMercenaryTurnCadence(teams);
 const debt={A:0,B:0};
 const interval=side=>mercenaryActionInterval(teams[side]||[]);
 const credit=side=>Math.max(imperialArcherCredit(teams[side]||[]),azantActionCredit(teams[side]||[]),berkanActionCredit(teams[side]||[]),valterActionCredit(teams[side]||[]),heliosActionCredit(teams[side]||[]),awakenedOmegaActionCredit(teams[side]||[]),jinmuActionCredit(teams[side]||[]),kaironActionCredit(teams[side]||[]),shiranuiActionCredit(teams[side]||[]),hakuyaActionCredit(teams[side]||[]),revanActionCredit(teams[side]||[]),eunseolActionCredit(teams[side]||[]),cardguActionCredit(teams[side]||[]),kamishiroActionCredit(teams[side]||[]),jinJokroActionCredit(teams[side]||[]),serkaActionCredit(teams[side]||[]),joksinActionCredit(teams[side]||[]),odinActionCredit(teams[side]||[]),seoryeongActionCredit(teams[side]||[]),saintActionCredit(teams[side]||[]),ryujinActionCredit(teams[side]||[]),heliosKingActionCredit(teams[side]||[]),heukmuActionCredit(teams[side]||[]),generalJokActionCredit(teams[side]||[]),primeFamilyActionCredit(teams[side]||[]),zeroActionCredit(teams[side]||[]),leonelActionCredit(teams[side]||[]),jokroActionCredit(teams[side]||[]),ssLimitedActionCredit(teams[side]||[]),astraActionCredit(teams[side]||[]),razakActionCredit(teams[side]||[]))+mercenaryGrowthActionCredit(teams[side]||[]);
 const accrue=side=>{const growth=mercenaryGrowthActionCredit(teams[side]||[]),next=Math.min(growth?interval(side)+credit(side):heliosCreditLimit(interval(side),credit(side)),debt[side]+credit(side));debt[side]=growth?Math.round(next*10000)/10000:normalizeHeliosCredit(next,credit(side));};
 const regular=actor=>living(actor)&&!actor.isMonster&&!actor.isMercenary&&actor.actorKind!=='BATTLE_SUIT';
 return {
  pending(eligible=()=>true){
   return ['A','B'].flatMap(side=>debt[side]>=interval(side)?teams[side]?.filter(a=>a.isMercenary&&living(a)&&eligible(a))||[]:[])[0]||null;
  },
  select(actor){
   if(!regular(actor)||debt[actor.side]<interval(actor.side))return actor;
   return teams[actor.side]?.find(a=>a.isMercenary&&living(a))||actor;
  },
  acted(actor){
   // Fractional progress funds five Berkan/Azant turns per four card actions or
   // three Valter turns per card, 78 Helios turns per 25 cards, or two SS
   // limited turns per card action.
   // Mercenary/suit actions create no new credit.
   if(actor.isMercenary)debt[actor.side]=credit(actor.side)>1?Math.max(0,debt[actor.side]-interval(actor.side)):0;
   else if(regular(actor)){
    accrue(actor.side);
    // Once its five allies fall, a PVP mercenary must still get its reserved
    // response. Fixed base speed cannot compete with equipment-scaled cards.
    // Use the surviving regular-card clock; never recurse from mercenary/suit
    // actions or change the normal/PVE cadence while allied cards are alive.
    const other=actor.side==='A'?'B':'A',team=teams[other]||[];
    if(!team.some(regular)&&team.some(m=>m.isMercenary&&m.statMode==='RANK_FIXED'&&m.battleMode==='PVP'&&living(m)))accrue(other);
   }
  }
 };
}
function mercenaryActionInterval(actors){
 const actor=actors.find(a=>a.isMercenary&&a.statMode==='RANK_FIXED');
 return actor?ssRearPveInterval(actor,MERCENARY_COMBAT_LINK.regularActionsPerTurn):5;
}
// Each companion earns its own current cadence, including growth and special
// mercenary credits. A consumed turn never clears the other companion's debt.
export function independentMercenaryTurnCadence(teams){
 let serial=0;
 const states=['A','B'].flatMap(side=>teams[side].filter(a=>a.isMercenary).map(actor=>({actor,side,debt:0,last:-1})));
 const regular=a=>living(a)&&!a.isMercenary&&!a.isMonster&&a.actorKind!=='BATTLE_SUIT';
 const owner=(a,b)=>(a.ownerId??null)===(b.ownerId??null);
 const interval=s=>mercenaryActionInterval([s.actor]);
 const credit=s=>mercenaryBaseActionCredit([s.actor])+mercenaryGrowthActionCredit([s.actor]);
 const accrue=s=>{const growth=mercenaryGrowthActionCredit([s.actor]),c=credit(s),next=Math.min(growth?interval(s)+c:heliosCreditLimit(interval(s),c),s.debt+c);s.debt=growth?Math.round(next*10000)/10000:normalizeHeliosCredit(next,c);};
 const pending=(eligible,filter=()=>true)=>states.filter(s=>living(s.actor)&&s.debt>=interval(s)&&eligible(s.actor)&&filter(s)).sort((a,b)=>a.last-b.last||a.actor.slot-b.actor.slot)[0]?.actor||null;
 return {
  pending(eligible=()=>true){return pending(eligible);},
  select(actor){return regular(actor)?pending(()=>true,s=>s.side===actor.side&&owner(actor,s.actor))||actor:actor;},
  acted(actor){
   if(actor.isMercenary){const s=states.find(s=>s.actor===actor);if(s){s.debt=credit(s)>1?Math.max(0,s.debt-interval(s)):0;s.last=serial++;}}
   else if(regular(actor))for(const s of states){
    if(!living(s.actor))continue;
    if(s.side===actor.side&&owner(actor,s.actor)||s.side!==actor.side&&s.actor.battleMode==='PVP'&&s.actor.statMode==='RANK_FIXED'&&!teams[s.side].some(a=>regular(a)&&owner(a,s.actor)))accrue(s);
   }
  }
 };
}
// A teammate's card action cannot grant both mercenaries an extra turn. Each
// owner's five cards drive their own mercenary, including last-stand responses.
function duoMercenaryTurnCadence(teams){
 const groups=['A','B'].flatMap(side=>[...new Set(teams[side].map(a=>a.ownerId))].map(ownerId=>({side,ownerId,actors:teams[side].filter(a=>a.ownerId===ownerId),debt:0})));
 const regular=a=>living(a)&&!a.isMercenary&&!a.isMonster&&!a.isBattleSuit;
 const interval=g=>mercenaryActionInterval(g.actors);
 const credit=g=>Math.max(imperialArcherCredit(g.actors),azantActionCredit(g.actors),berkanActionCredit(g.actors),valterActionCredit(g.actors),heliosActionCredit(g.actors),awakenedOmegaActionCredit(g.actors),jinmuActionCredit(g.actors),kaironActionCredit(g.actors),shiranuiActionCredit(g.actors),hakuyaActionCredit(g.actors),revanActionCredit(g.actors),eunseolActionCredit(g.actors),cardguActionCredit(g.actors),kamishiroActionCredit(g.actors),jinJokroActionCredit(g.actors),serkaActionCredit(g.actors),joksinActionCredit(g.actors),odinActionCredit(g.actors),seoryeongActionCredit(g.actors),saintActionCredit(g.actors),ryujinActionCredit(g.actors),heliosKingActionCredit(g.actors),heukmuActionCredit(g.actors),generalJokActionCredit(g.actors),primeFamilyActionCredit(g.actors),zeroActionCredit(g.actors),leonelActionCredit(g.actors),jokroActionCredit(g.actors),ssLimitedActionCredit(g.actors),astraActionCredit(g.actors),razakActionCredit(g.actors))+mercenaryGrowthActionCredit(g.actors);
 const accrue=g=>{const growth=mercenaryGrowthActionCredit(g.actors),next=Math.min(growth?interval(g)+credit(g):heliosCreditLimit(interval(g),credit(g)),g.debt+credit(g));g.debt=growth?Math.round(next*10000)/10000:normalizeHeliosCredit(next,credit(g));};
 const pending=(g,eligible)=>g.debt>=interval(g)?g.actors.find(a=>a.isMercenary&&living(a)&&eligible(a)):null;
 return {
  pending(eligible=()=>true){return groups.map(g=>pending(g,eligible)).find(Boolean)||null;},
  select(actor){const g=groups.find(g=>g.side===actor.side&&g.ownerId===actor.ownerId);return g&&regular(actor)?pending(g,()=>true)||actor:actor;},
  acted(actor){
   const own=groups.find(g=>g.side===actor.side&&g.ownerId===actor.ownerId);if(!own)return;
   if(actor.isMercenary)own.debt=credit(own)>1?Math.max(0,own.debt-interval(own)):0;
   else if(regular(actor)){
    accrue(own);
    for(const g of groups)if(g.side!==actor.side&&!g.actors.some(regular)&&g.actors.some(m=>m.isMercenary&&m.statMode==='RANK_FIXED'&&living(m)))accrue(g);
   }
  }
 };
}
// v2119 · 용병 스킬 피해 상한 예산
// PVP 피해 상한은 한 타격당 대상 최대 HP 의 60% 다. 지금까지는 시전이 몇 행동을 쓰든
// 타격마다 상한 하나를 통째로 썼다. 그래서 한 행동에 네 번 때리는 스킬만 압도적으로 세고,
// 준비 행동을 쓰는 스킬은 "2행동에 상한 1개"가 되어 평타보다 손해였다(18명 중 16명).
// 시전이 실제로 소모하는 행동 수만큼 상한 예산을 주고, 한 대상 안에서 나눠 때리면
// 그 몫만큼만 쓰게 한다. 스킬별 조정치는 MERCENARY_SKILL_CAP_SCALE 하나로 모은다.
// PVE 는 상한 자체가 거의 걸리지 않아 이 값의 영향을 받지 않는다.
const MERCENARY_SKILL_RESOLVE_ACTIONS=Object.freeze({RIFT_MARK_DETONATION:2,TWO_BEAT_FOLLOWUP:2,SAME_TARGET_CALIBRATION:3,DANCING_TARGET_VOLLEY:3,PLATINUM_FOCUS_LOCK:3,DISTRIBUTED_CORAL_VOLLEY:3,ABYSS_SHIELD_ECHO:2,CLEANSE_THEN_MEND:2});
export const MERCENARY_SKILL_CAP_SCALE=Object.freeze({
 ...Object.fromEntries(AWAKENED_OMEGA_SKILLS.map(s=>[s.id,AWAKENED_OMEGA_COMBAT.basicCapScale])),
 [AZANT_VOLLEY_SKILL]:AZANT_COMBAT.pvpSkillCapScale,
 [BERKAN_SKILL_ID]:BERKAN_CAP_SCALE,
 [SNIPER_ORIKKUNG_SKILL_ID]:SNIPER_ORIKKUNG_CAP_SCALE,
 [CRYVERN_SKILL_ID]:CRYVERN_CAP_SCALE,
 'MS-021':.82,'MS-046':1.04,'MS-043':1.6,'MS-010':.7,'MS-045':1.6,'MS-036':1.8,'MS-032':1.8,'MS-009':1.6,
 'MS-004':1.5,'MS-040':1.6,'MS-037':1.6,'MS-008':1.1,'MS-022':1.35,'MS-001':.8,'MS-005':3.4,'MS-042':1.45,'MS-044':1.2,'MS-047':1.2,
});
export function mercenarySkillCapActions(actor,skill,ranged,sequentialCount){
 const actions=ranged?Math.max(1,sequentialCount||1):(MERCENARY_SKILL_RESOLVE_ACTIONS[skill?.mechanic]??1);
 const scale=isAstra(actor)&&skill?.mechanic===ASTRA_MECHANIC&&actor.battleMode==='PVP'?ASTRA_COMBAT.pvpSkillCapScale:isRazak(actor)&&skill?.mechanic===RAZAK_MECHANIC&&actor.battleMode==='PVP'?RAZAK_COMBAT.pvpSkillCapScale:isImperialArcher(actor)&&[ARCHER_VOLLEY,ARCHER_RAIN].includes(skill?.mechanic)?imperialArcherCap(actor,skill):skill?.id===AZANT_VOLLEY_SKILL?azantVolleyCapScale(actor):skill?.id===BERKAN_SKILL_ID?berkanStarfallCapScale(actor):skill?.id===CRYVERN_SKILL_ID?cryvernCrownCapScale(actor):(MERCENARY_SKILL_CAP_SCALE[skill?.id]??1);
 return actions*scale*mercenaryPvpTierOffense(actor)*(actor?.battleMode==='PVP'?(ssLimitedProfile(actor)?.pvpSkillCapScale??1):1);
}
// 피해가 없는 보조 스킬은 행동을 잡아먹지 않는다. 용병이 스킬을 쓰느라 공격을 거르면
// 그 행동이 통째로 손해가 되어, 스킬을 쓸수록 약해지는 역전이 생긴다.
const MERCENARY_SUPPORT_MECHANICS=new Set(['INTERCEPT_ONE_HIT','FRONT_STAND_FAST','MELEE_PARRY_RIPOSTE','NEXT_BASIC_ORDER','FRONT_SHARED_BARRIER','FRONT_OFFENSE_VEIL','CLEANSE_THEN_MEND','WHITE_OATH_GROUP_HEAL']);
export const isMercenarySupportSkill=skill=>MERCENARY_SUPPORT_MECHANICS.has(skill?.mechanic);
export function buildMercenaryFighter(snapshot,side,mode,buildCardFighter){
 if(!snapshot||!mercenaryModeAllowed(snapshot.code||snapshot.cardId,mode))return null;
 snapshot={...snapshot};delete snapshot.pvpPowerBalance;delete snapshot.pvpBalanceVersion;
 // Limited account/release gates remain outside this canonical fighter builder.
 // Trusted prepared limited snapshots always use their server-owned policy.
 const awakenedOmega=snapshot.code===AWAKENED_OMEGA_CODE;
 if(awakenedOmega)snapshot={...snapshot,rank:'SSS',edition:'LIMITED',statMode:'RANK_FIXED',position:'FRONT',role:'VANGUARD',attackStyle:'MELEE',skills:structuredClone(AWAKENED_OMEGA_SKILLS.filter(s=>!s.pveOnly||mode==='PVE')),counterImmune:true,controlImmune:true,poisonImmune:true,awakenedOmegaPolicyVersion:AWAKENED_OMEGA_COMBAT.version};
 const astra=snapshot.code===ASTRA_CODE;
 if(astra)snapshot={...snapshot,rank:'SSS',edition:'STANDARD',statMode:'RANK_FIXED',position:'MIDDLE',role:'SNIPER',attackStyle:'RANGED',skills:structuredClone(ASTRA_SKILLS.filter(s=>!s.pveOnly||mode==='PVE')),basicTarget:'LOW_HP_ENEMY',counterImmune:false,controlImmune:false,poisonImmune:false,astraPolicyVersion:ASTRA_COMBAT.version};
 const razak=snapshot.code===RAZAK_CODE;
 if(razak)snapshot={...snapshot,rank:'SSS',statMode:'RANK_FIXED',position:'MIDDLE',role:'ASSASSIN',attackStyle:'MELEE',skills:structuredClone(RAZAK_SKILLS.filter(s=>!s.pveOnly||mode==='PVE')),counterImmune:false,controlImmune:false,poisonImmune:false,razakPolicyVersion:RAZAK_COMBAT.version};
 const valter=snapshot.code===VALTER_CODE;
 if(valter)snapshot={...snapshot,rank:'SSS',statMode:'RANK_FIXED',position:'FRONT',role:'VANGUARD',attackStyle:'MELEE',skills:mode==='PVE'?[structuredClone(VALTER_AREA_SKILL)]:[],counterImmune:true,controlImmune:true,poisonImmune:true,valterPolicyVersion:VALTER_COMBAT.version};
 const helios=snapshot.code===HELIOS_CODE;
 if(helios)snapshot={...snapshot,rank:'SSS',statMode:'RANK_FIXED',position:'FRONT',role:'VANGUARD',attackStyle:'MELEE',skills:mode==='PVE'?[structuredClone(HELIOS_AREA_SKILL)]:[],counterImmune:true,controlImmune:true,poisonImmune:true,heliosPolicyVersion:HELIOS_COMBAT.version};
 const jinmu=snapshot.code===JINMU_CODE;
 if(jinmu)snapshot={...snapshot,rank:'SSS',statMode:'RANK_FIXED',position:'FRONT',role:'VANGUARD',attackStyle:'MELEE',skills:mode==='PVE'?[structuredClone(JINMU_AREA_SKILL)]:[],counterImmune:true,controlImmune:true,poisonImmune:true,jinmuPolicyVersion:JINMU_COMBAT.version};
 const kairon=snapshot.code===KAIRON_CODE;
 if(kairon)snapshot={...snapshot,rank:'SSS',statMode:'RANK_FIXED',position:'FRONT',role:'VANGUARD',attackStyle:'RANGED',skills:mode==='PVE'?[structuredClone(KAIRON_AREA_SKILL)]:[],counterImmune:true,controlImmune:true,poisonImmune:true,kaironPolicyVersion:KAIRON_COMBAT.version};
 const hakuya=snapshot.code===HAKUYA_CODE;
 if(hakuya)snapshot={...snapshot,rank:'SSS',statMode:'RANK_FIXED',position:'FRONT',role:'VANGUARD',attackStyle:'MELEE',skills:mode==='PVE'?[structuredClone(HAKUYA_AREA_SKILL)]:[],counterImmune:true,controlImmune:true,poisonImmune:true,hakuyaPolicyVersion:HAKUYA_COMBAT.version};
 const revan=snapshot.code===REVAN_CODE;
 if(revan)snapshot={...snapshot,rank:'SSS',statMode:'RANK_FIXED',position:'FRONT',role:'VANGUARD',attackStyle:'MELEE',skills:mode==='PVE'?[structuredClone(REVAN_AREA_SKILL)]:[],counterImmune:true,controlImmune:true,poisonImmune:true,revanPolicyVersion:REVAN_COMBAT.version};
 const eunseol=snapshot.code===EUNSEOL_CODE;
 if(eunseol)snapshot={...snapshot,rank:'SSS',statMode:'RANK_FIXED',position:'FRONT',role:'VANGUARD',attackStyle:'MELEE',skills:mode==='PVE'?[structuredClone(EUNSEOL_AREA_SKILL)]:[],counterImmune:true,controlImmune:true,poisonImmune:true,eunseolPolicyVersion:1};
 const cardgu=snapshot.code===CARDGU_CODE;
 if(cardgu)snapshot={...snapshot,rank:'SSS',statMode:'RANK_FIXED',position:'FRONT',role:'VANGUARD',attackStyle:'CAST',skills:mode==='PVE'?structuredClone(CARDGU_AREA_SKILLS):[],counterImmune:true,controlImmune:true,poisonImmune:true,cardguPolicyVersion:CARDGU_COMBAT.version};
 const kamishiro=snapshot.code===KAMISHIRO_CODE;
 if(kamishiro)snapshot={...snapshot,rank:'SSS',statMode:'RANK_FIXED',position:'FRONT',role:'VANGUARD',attackStyle:'MELEE',skills:mode==='PVE'?structuredClone(KAMISHIRO_AREA_SKILLS):[],counterImmune:true,controlImmune:true,poisonImmune:true,kamishiroPolicyVersion:KAMISHIRO_COMBAT.version};
 const jinJokro=snapshot.code===JIN_JOKRO_CODE;
 const seoryeong=snapshot.code===SEORYEONG_CODE;
 if(seoryeong)snapshot={...snapshot,...seoryeongDeploymentSnapshot(),level:snapshot.level};
 const awakenedPrime=snapshot.code===AWAKENED_PRIME_CODE;
 if(awakenedPrime)snapshot={...snapshot,name:AWAKENED_PRIME_ART.name,title:'',rank:AWAKENED_PRIME_ART.rank,edition:AWAKENED_PRIME_ART.edition,
  basePower:AWAKENED_PRIME_COMBAT.basePower,statMode:'RANK_FIXED',position:'FRONT',role:'VANGUARD',attackStyle:'MELEE',
  controlImmune:true,counterImmune:true,poisonImmune:true,skills:awakenedPrimeSkillsForMode(mode)};
 const joksin=snapshot.code===JOKSIN_CODE;
 if(joksin)snapshot={...snapshot,name:JOKSIN_ART.name,title:'',rank:JOKSIN_ART.rank,edition:JOKSIN_ART.edition,
  basePower:JOKSIN_COMBAT.basePower,statMode:'RANK_FIXED',position:JOKSIN_ART.position,role:JOKSIN_ART.role,
  attackStyle:'MELEE',controlImmune:true,counterImmune:true,poisonImmune:true,skills:joksinSkillsForMode(mode)};
 const odin=snapshot.code===ODIN_CODE;
 if(odin)snapshot={...snapshot,name:ODIN_ART.name,title:'',rank:ODIN_ART.rank,edition:ODIN_ART.edition,basePower:ODIN_COMBAT.basePower,
  statMode:'RANK_FIXED',position:ODIN_ART.position,role:ODIN_ART.role,attackStyle:'RANGED',controlImmune:true,counterImmune:true,poisonImmune:true,skills:structuredClone(ODIN_SKILLS)};
 const serka=snapshot.code===SERKA_CODE;
 if(serka)snapshot={...snapshot,name:SERKA_ART.name,title:'',rank:'SSS',edition:'LIMITED',basePower:SERKA_COMBAT.basePower,statMode:'RANK_FIXED',
  position:'REAR',role:'MARKSMAN',attackStyle:'RANGED',skills:structuredClone(SERKA_SKILLS)};
 const saint=snapshot.code===SAINT_CODE;
 if(saint)snapshot={...snapshot,name:SAINT_ART.name,rank:'SSS',edition:'LIMITED',statMode:'RANK_FIXED',position:'FRONT',role:'VANGUARD',
  attackStyle:'MELEE',controlImmune:true,counterImmune:true,poisonImmune:true,skills:structuredClone(SAINT_SKILLS)};
 const ryujin=snapshot.code===RYUJIN_CODE;
 if(ryujin)snapshot={...snapshot,rank:'SSS',statMode:'RANK_FIXED',position:'FRONT',role:'VANGUARD',attackStyle:'MELEE',skills:mode==='PVE'?structuredClone(RYUJIN_AREA_SKILLS):[],counterImmune:true,controlImmune:true,poisonImmune:true,ryujinPolicyVersion:RYUJIN_COMBAT.version};
 const heliosKing=snapshot.code===HELIOS_KING_CODE;
 if(jinJokro)snapshot={...snapshot,rank:'SSS',statMode:'RANK_FIXED',position:'FRONT',role:'VANGUARD',attackStyle:'MELEE',skills:mode==='PVE'?structuredClone(JIN_JOKRO_AREA_SKILLS):[],counterImmune:true,controlImmune:true,poisonImmune:true,jinJokroPolicyVersion:JIN_JOKRO_COMBAT.version};
 if(heliosKing)snapshot={...snapshot,rank:'SSS',statMode:'RANK_FIXED',position:'FRONT',role:'VANGUARD',attackStyle:'MELEE',skills:mode==='PVE'?structuredClone(HELIOS_KING_AREA_SKILLS):[],counterImmune:true,controlImmune:true,poisonImmune:true,heliosKingPolicyVersion:HELIOS_KING_COMBAT.version};
 const heukmu=snapshot.code===HEUKMU_CODE;
 if(heukmu)snapshot={...snapshot,rank:'SSS',statMode:'RANK_FIXED',position:'FRONT',role:'VANGUARD',attackStyle:'MELEE',skills:mode==='PVE'?structuredClone(HEUKMU_AREA_SKILLS):[],counterImmune:true,controlImmune:true,poisonImmune:true,heukmuPolicyVersion:HEUKMU_COMBAT.version};
 const generalJok=snapshot.code===GENERAL_JOK_CODE;
 if(generalJok)snapshot={...snapshot,rank:'SSS',statMode:'RANK_FIXED',position:'FRONT',role:'VANGUARD',attackStyle:'RANGED',skills:mode==='PVE'?structuredClone(GENERAL_JOK_AREA_SKILLS):[],counterImmune:true,controlImmune:true,poisonImmune:true,generalJokPolicyVersion:GENERAL_JOK_COMBAT.version};
 const prime=snapshot.code===PRIME_CODE;
 if(prime)snapshot={...snapshot,rank:'SSS',statMode:'RANK_FIXED',position:'FRONT',role:'VANGUARD',attackStyle:'MELEE',skills:mode==='PVE'?structuredClone(PRIME_AREA_SKILLS):[],counterImmune:true,controlImmune:true,poisonImmune:true,primePolicyVersion:PRIME_COMBAT.version,primePvePolicyVersion:PRIME_PVE_BALANCE.version};
 const zero=snapshot.code===ZERO_CODE;
 if(zero)snapshot={...snapshot,rank:'SSS',statMode:'RANK_FIXED',position:'FRONT',role:'VANGUARD',attackStyle:'MELEE',skills:mode==='PVE'?structuredClone(ZERO_AREA_SKILLS):[],counterImmune:true,controlImmune:true,poisonImmune:true,zeroPolicyVersion:ZERO_COMBAT.version,zeroPvePolicyVersion:ZERO_PVE_BALANCE.version};
 const leonel=snapshot.code===LEONEL_CODE;
 if(leonel)snapshot={...snapshot,rank:'SSS',statMode:'RANK_FIXED',position:'FRONT',role:'VANGUARD',attackStyle:'MELEE',skills:mode==='PVE'?[structuredClone(LEONEL_AREA_SKILL)]:[],counterImmune:true,controlImmune:true,poisonImmune:true,leonelPolicyVersion:LEONEL_COMBAT.version};
 const jokro=snapshot.code===JOKRO_CODE;
 if(jokro)snapshot={...snapshot,rank:'SSS',statMode:'RANK_FIXED',position:'FRONT',role:'VANGUARD',attackStyle:'MELEE',skills:mode==='PVE'?[structuredClone(JOKRO_AREA_SKILL)]:[],counterImmune:true,controlImmune:true,poisonImmune:true,jokroPolicyVersion:JOKRO_COMBAT.version};
 const shiranui=snapshot.code===SHIRANUI_CODE;
 if(shiranui)snapshot={...snapshot,rank:'SSS',statMode:'RANK_FIXED',position:'FRONT',role:'VANGUARD',attackStyle:'RANGED',skills:mode==='PVE'?[structuredClone(SHIRANUI_AREA_SKILL)]:[],counterImmune:true,controlImmune:true,poisonImmune:true,shiranuiPolicyVersion:SHIRANUI_COMBAT.version};
 const supreme=seoryeong?SEORYEONG_COMBAT:awakenedPrime?AWAKENED_PRIME_COMBAT:joksin?JOKSIN_COMBAT:odin?ODIN_COMBAT:serka?SERKA_COMBAT:saint?SAINT_COMBAT:astra?ASTRA_COMBAT:hakuya?HAKUYA_COMBAT:revan?REVAN_COMBAT:awakenedOmega?AWAKENED_OMEGA_COMBAT:eunseol?EUNSEOL_COMBAT:cardgu?CARDGU_COMBAT:kamishiro?KAMISHIRO_COMBAT:jinJokro?JIN_JOKRO_COMBAT:ryujin?RYUJIN_COMBAT:heliosKing?HELIOS_KING_COMBAT:heukmu?HEUKMU_COMBAT:generalJok?GENERAL_JOK_COMBAT:prime?PRIME_COMBAT:zero?ZERO_COMBAT:leonel?LEONEL_COMBAT:jokro?JOKRO_COMBAT:valter?VALTER_COMBAT:helios?HELIOS_COMBAT:jinmu?JINMU_COMBAT:kairon?KAIRON_COMBAT:shiranui?SHIRANUI_COMBAT:null;
 const blueGear=blueGearProfile(snapshot.code);
 const limited=blueGear||ssLimitedProfile({...snapshot,isMercenary:true,battleMode:mode});
 if(limited)snapshot={...snapshot,rank:'SS',statMode:'RANK_FIXED',position:limited.position,role:limited.role,attackStyle:limited.attackStyle,skills:structuredClone(blueGear?blueGearSkills(blueGear,mode):limited.skills||[limited.skill]),ssLimitedPolicyVersion:SS_LIMITED_BALANCE_VERSION};
 if(blueGear)snapshot={...snapshot,edition:blueGear.edition,variantId:blueGear.variantId,name:blueGear.name,
  basicTarget:'LOW_HP_ENEMY',counterImmune:false,controlImmune:false,poisonImmune:false,blueGearPolicyVersion:1};
 if(snapshot.statMode==='RANK_FIXED'){
  const rankPower=razak?RAZAK_COMBAT.basePower:isImperialArcher(snapshot)?IMPERIAL_ARCHER_COMBAT.basePower:supreme?supreme.basePower:limited?limited.basePower:MERCENARY_POWER_STANDARD.basePowerByRank[snapshot.rank];
  const equipmentPower=mercenaryEquipmentPower(snapshot,mode);
  const power=rankPower?rankPower+equipmentPower:0;
  if(!power||typeof buildCardFighter!=='function')throw Error('INVALID_MERCENARY_RANK_POWER');
  const statsReference=supreme?.statsReferencePower??rankPower;
  const base=buildCardFighter({id:snapshot.code,power:statsReference+equipmentPower,type:'NONE'},5,side,null,mode);
  const speedBase=supreme?buildCardFighter({id:snapshot.code,power:supreme.speedReferencePower+equipmentPower,type:'NONE'},5,side,null,mode):base;
  snapshot={...snapshot,basePower:power,level:1,stats:{hp:base.maxHp,attack:base.attack,defense:base.defense,speed:Math.round(speedBase.speed*(razak?RAZAK_COMBAT.speedScale:isImperialArcher(snapshot)?IMPERIAL_ARCHER_COMBAT.speedScale:supreme?supreme.speedScale:snapshot.code===AZANT_CODE?AZANT_COMBAT.speedScale:snapshot.code===BERKAN_CODE?BERKAN_TEMPO.speedScale:limited?(limited.speedScale??SS_LIMITED_TEMPO.speedScale):1))}};
  if(supreme)for(const key of ['hp','attack','defense'])snapshot.stats[key]=Math.max(1,Math.round(snapshot.stats[key]*supreme.statScale));
  if(razak)for(const key of ['hp','attack','defense'])snapshot.stats[key]=Math.max(1,Math.round(snapshot.stats[key]*RAZAK_COMBAT.statScale));
  if(limited)for(const key of ['hp','attack','defense'])snapshot.stats[key]=Math.max(1,Math.round(snapshot.stats[key]*limited.scale));
  if(isImperialArcher(snapshot))for(const key of ['hp','attack','defense'])snapshot.stats[key]=Math.max(1,Math.round(snapshot.stats[key]*IMPERIAL_ARCHER_COMBAT.statScale));
  const unarmed=equipmentPower?buildCardFighter({id:snapshot.code,power:statsReference,type:'NONE'},5,side,null,mode):base;
  if(valter){
   const innateDefense=Math.round(unarmed.defense*VALTER_COMBAT.statScale);
   snapshot.stats.defense+=Math.round(innateDefense*VALTER_COMBAT.innateDefensePercent/100);
  }
  if(equipmentPower){
   const scale=razak?RAZAK_COMBAT.statScale:isImperialArcher(snapshot)?IMPERIAL_ARCHER_COMBAT.statScale:supreme?.statScale??limited?.scale??1;
   snapshot.equipmentStats={version:1,attack:Math.max(0,snapshot.stats.attack-Math.max(1,Math.round(unarmed.attack*scale))),hp:Math.max(0,snapshot.stats.hp-Math.max(1,Math.round(unarmed.maxHp*scale)))};
  }
 }
 if(!/^V-\d{3}$/.test(snapshot.code)||!['A','B'].includes(side)||Object.values(snapshot.stats||{}).length!==4||Object.values(snapshot.stats).some(n=>!Number.isSafeInteger(n)||n<=0))throw Error('INVALID_MERCENARY_SNAPSHOT');
 for(const s of snapshot.skills||[]){const b=s.balance;if(!b||!Number.isFinite(b.damageRatio)||b.damageRatio<0||b.damageRatio>10000||!Number.isSafeInteger(Math.floor(snapshot.stats.attack*b.damageRatio))||!Number.isInteger(b.cost)||b.cost<0||!Number.isInteger(b.cooldownTurns)||b.cooldownTurns<0)throw Error('INVALID_MERCENARY_SKILL_BALANCE');}
 const config=validateMercenaryCombat(snapshot.combat),power=Math.round(snapshot.basePower*(1+config.powerGrowthPercentPerLevel*(snapshot.level-1)/100));
 const fighter={...snapshot,id:`${side}:MERCENARY:${snapshot.code}`,cardId:snapshot.code,slot:5,side,battleMode:mode,row:snapshot.position==='FRONT'?'FRONT':'BACK',type:'MERCENARY',typeLabel:snapshot.role,actorKind:'MERCENARY',isMercenary:true,
  image:snapshot.sourceArt,name:snapshot.name,title:snapshot.name,grade:snapshot.rank,power,basePower:snapshot.basePower,equipmentShare:0,combat:config,skills:structuredClone(snapshot.skills||[]),
  attackStyle:mercenaryAttackStyle(snapshot),
  maxHp:snapshot.stats.hp,hp:Math.round(snapshot.stats.hp*Math.max(0,Math.min(100,snapshot.startingHpPercent??100))/100),attack:snapshot.stats.attack,defense:snapshot.stats.defense,speed:snapshot.stats.speed,shield:0,maxShield:0,gauge:0,alive:(snapshot.startingHpPercent??100)>0,actions:0,damageDealt:0,healingDone:0,uniqueAbility:null};
 // Growth is derived for this entry from its equipped slots and mode.
 delete fighter.equipmentIndividualEffects;
 delete fighter.equipmentStandardEffects;
 delete fighter.equipmentPolishEffects;
 delete fighter.equipmentUnscaledPolish;
 if(snapshot.equipment?.schemaVersion===1&&snapshot.equipment.mode===mode){
  const individual=individualMercenaryBonuses(snapshot.equipment.items)?.effects;
  if(mode==='PVE')applyPveEquipmentGrowth([fighter],{effects:snapshot.equipment.effects||{},polishEffects:snapshot.equipment.polishEffects},individual);
  if(mode==='PVP'){
   const effects=mercenaryPvpEquipmentEffects(snapshot.equipment);
   if(individual||Object.keys(effects).length){applyPvpMercenaryEquipmentGrowth(fighter,effects,individual,mercenaryEquipmentPolishEffects(snapshot.equipment));fighter.equipmentEffectsMode='PVP_ASCENDANT';}
  }
 }
 return fighter;
}
// Uses the canonical battle's RNG, damage caps, knockout/revive handler and
// event clock. Sniper and sequential ranged fixes have separate action costs.
// Other prepared actions retain their normal actor turns. No recursive
// cast/proc chain is generated by counter, poison, support or follow-up hits.
export function mercenaryCombat({teams,citadelHealing=false,hit,damage,knockout,emit,clock,season2=null,techniques=()=>null}){
 const all=()=>[...teams.A,...teams.B],states=new Map();
 // Freeze the opposing mercenary tier at entry. A KO/retarget cannot restore
 // Cheonga's output halfway through a paid volley or change the battle rule.
 const tierScales=new Map(all().filter(a=>a.isMercenary).map(a=>[a.id,cheongaHigherTierPvpScale(a,teams[a.side==='A'?'B':'A'])]));
 const tierScale=a=>tierScales.get(a.id)??1;
 const state=a=>{if(!states.has(a.id))states.set(a.id,{energy:a.combat?.energyMax||0,cooldown:new Map(),pending:null,used:new Set(),hits:0,basicCount:0,nextIndex:0});return states.get(a.id);};
 const buffs=new Map(),debuffs=new Map();
 const table=(map,a)=>{if(!map.has(a.id))map.set(a.id,{});return map.get(a.id);};
 const friendly=a=>ordered(teams[a.side]),enemies=a=>ordered(teams[a.side==='A'?'B':'A']);
 const send=(a,s,phase,t,data={})=>emit(`MERCENARY_${phase}`,{actorId:a.id,actorKind:'MERCENARY',skillId:s.id,skillName:s.name,mechanic:s.mechanic,skillPhaseIndex:['DOT','RIPOSTE'].includes(phase)?1:state(a).pending?.step||0,targetId:t?.id,...data,label:s.name});
 function targets(a,s){const en=enemies(a),fr=front(en),friends=friendly(a);
  if(s.mechanic===AWAKENED_OMEGA_MECHANIC)return awakenedOmegaTargets(a,s,en);
  if(s.mechanic===ASTRA_MECHANIC||s.mechanic===RAZAK_MECHANIC||s.mechanic===BLUE_GEAR_MECHANIC)return razakTargets(a,s,en);
  if(s.mechanic===BLACKCROWN_MECHANIC)return blackcrownTargets(a,s,en);
  if(s.mechanic===NAMSUDAENG_MECHANIC)return namsudaengTargets(a,s,en);
  if([ARCHER_VOLLEY,ARCHER_RAIN].includes(s.mechanic))return imperialArcherTargets(a,s,en);
  if(s.mechanic===VALTER_AREA_MECHANIC)return isValter(a)&&a.battleMode==='PVE'?en:[];
  if(s.mechanic===HAKUYA_AREA_MECHANIC)return isHakuya(a)&&a.battleMode==='PVE'?en:[];
  if(s.mechanic===REVAN_AREA_MECHANIC)return isRevan(a)&&a.battleMode==='PVE'?en:[];
  if(s.mechanic===EUNSEOL_AREA_MECHANIC)return isEunseol(a)&&a.battleMode==='PVE'?en:[];
  if(s.mechanic===CARDGU_AREA_MECHANIC)return isCardgu(a)&&a.battleMode==='PVE'?en:[];
  if(s.mechanic===KAMISHIRO_AREA_MECHANIC)return isKamishiro(a)&&a.battleMode==='PVE'?en:[];
  if(s.mechanic===JIN_JOKRO_AREA_MECHANIC)return isJinJokro(a)&&a.battleMode==='PVE'?en:[];
  if(s.mechanic===SERKA_MECHANIC)return isSerka(a)?(s.targetRule==='all'?en:fr.slice(0,1)):[];
  if(s.mechanic===SEORYEONG_MECHANIC||s.mechanic===SAINT_MECHANIC||s.mechanic===ODIN_MECHANIC||s.mechanic===JOKSIN_MECHANIC||s.mechanic===AWAKENED_PRIME_MECHANIC){
   if(s.mechanic===SEORYEONG_MECHANIC?!isSeoryeong(a):s.mechanic===AWAKENED_PRIME_MECHANIC?!isAwakenedPrime(a):s.mechanic===JOKSIN_MECHANIC?!isJoksin(a):s.mechanic===ODIN_MECHANIC?!isOdin(a):!isLightningSaint(a))return [];
   if(s.targetRule==='all')return en;
   if(a.battleMode==='PVE'&&en[0]?.legionRegion==='CITADEL'){
    const nextSlot=state(a).saintNextCitadelSlot??0;
    return [en.find(t=>t.slot>=nextSlot)??en[0]];
   }
   return fr.slice(0,1);
  }
  if(s.mechanic===RYUJIN_AREA_MECHANIC)return isRyujin(a)&&a.battleMode==='PVE'?en:[];
  if(s.mechanic===HELIOS_KING_AREA_MECHANIC)return isHeliosKing(a)&&a.battleMode==='PVE'?en:[];
  if(s.mechanic===HEUKMU_AREA_MECHANIC)return isHeukmu(a)&&a.battleMode==='PVE'?en:[];
  if(s.mechanic===GENERAL_JOK_AREA_MECHANIC)return isGeneralJok(a)&&a.battleMode==='PVE'?en:[];
  if(s.mechanic===PRIME_AREA_MECHANIC)return isPrime(a)&&a.battleMode==='PVE'?en:[];
  if(s.mechanic===ZERO_AREA_MECHANIC)return isZero(a)&&a.battleMode==='PVE'?en:[];
  if(s.mechanic===LEONEL_AREA_MECHANIC)return isLeonel(a)&&a.battleMode==='PVE'?en:[];
  if(s.mechanic===JOKRO_AREA_MECHANIC)return isJokro(a)&&a.battleMode==='PVE'?en:[];
  if(s.mechanic===SHIRANUI_AREA_MECHANIC)return isShiranui(a)&&a.battleMode==='PVE'?en:[];
  if(s.mechanic===KAIRON_AREA_MECHANIC)return isKairon(a)&&a.battleMode==='PVE'?en:[];
  if(s.mechanic===JINMU_AREA_MECHANIC)return isJinmu(a)&&a.battleMode==='PVE'?en:[];
  if(s.mechanic===HELIOS_AREA_MECHANIC)return isHelios(a)&&a.battleMode==='PVE'?en:[];
  if(s.mechanic===AZANT_AREA_MECHANIC)return a.code===AZANT_CODE&&a.battleMode==='PVE'?en:[];
  if(s.mechanic===AZANT_VOLLEY_MECHANIC)return a.code===AZANT_CODE&&['PVE','PVP'].includes(a.battleMode)?berkanVolleyTargets(en):[];
  if(isBerkanAreaSkill(s))return a.battleMode==='PVE'?en:[];
  if(s.mechanic===BERKAN_MECHANIC)return berkanVolleyTargets(en);
  if(s.mechanic==='PLATINUM_SANCTUARY'||s.mechanic==='CRYSTAL_CROWN')return fr.slice(0,2);
  if(s.mechanic==='GOLDEN_ORCHID_VOLLEY'){const primary=fr[0];return primary?[primary,...en.filter(t=>t!==primary).slice(0,2)]:[];}
  if(isMercenaryGuardSkill(s))return [weakest(friends.filter(t=>t.id!==a.id&&!activeIntercept(t)))].filter(Boolean);
  if(s.mechanic==='CLEANSE_THEN_MEND')return [weakest(friends)].filter(Boolean);
  if(s.mechanic==='WHITE_OATH_GROUP_HEAL'){
   const allies=friends.filter(t=>!t.isMonster&&t.actorKind!=='BATTLE_SUIT'&&t.id!=='ESCORT_OBJECTIVE'&&!t.isEscortObjective);
   return allies.some(t=>t.hp<t.maxHp)?allies:[];
  }
  if(s.mechanic==='MELEE_PARRY_RIPOSTE')return [a];
  if(['FRONT_SHARED_BARRIER','FRONT_STAND_FAST'].includes(s.mechanic))return front(friends);
  if(s.mechanic==='NEXT_BASIC_ORDER')return friends.filter(t=>!t.isMonster);
  if(['EMERALD_ANTIMATERIEL','LOCKED_THREAT_SHOT','INFILTRATE_DELAYED_VENOM','UNDISTURBED_FIRST_SHOT','ABYSS_SHIELD_ECHO'].includes(s.mechanic)){const back=en.filter(t=>t.row==='BACK');return [...(back.length?back:fr)].sort((a,b)=>(b.openingAttack??b.attack)-(a.openingAttack??a.attack)||a.slot-b.slot).slice(0,1);}
  if(['FINISHER_WITH_RELOAD','WOUNDED_MOON_DRAW','DANCING_TARGET_VOLLEY'].includes(s.mechanic))return [weakest(en)].filter(Boolean);
  if(s.mechanic==='DISTRIBUTED_CORAL_VOLLEY')return [...en].sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp||a.slot-b.slot).slice(0,3);
  return fr.slice(0,['RIFT_MARK_DETONATION','ADVANCE_SUPPRESSION','FRONT_OFFENSE_VEIL'].includes(s.mechanic)?2:1);
 }
 function effect(a,s,t,amount,phase='HIT',dodge=false){
  if(!living(t))return {hit:false};const st=damage(t,Math.max(0,amount),{actor:a,direct:phase==='HIT'});a.damageDealt+=st.hpDamage+st.absorbed;
  send(a,s,phase,t,{damage:st.hpDamage,absorbed:st.absorbed,targetHpAfter:t.hp,targetMaxHp:t.maxHp,targetShieldAfter:t.shield,dodge});knockout(t);return {hit:!dodge,damage:st.hpDamage+st.absorbed,absorbed:st.absorbed};
 }
 function activeIntercept(t){
  const buff=table(buffs,t),ward=buff.intercept;
  if(ward&&(!living(t)||!living(ward.actor)||t.actions>=ward.expires)){delete buff.intercept;return null;}
  return ward||null;
 }
 function interceptDamage(a,t,amount){
  const ward=activeIntercept(t);if(!ward||amount<=0||ward.actor.id===t.id||ward.actor.stunned||ward.actor.silenced)return amount;
  delete table(buffs,t).intercept;
  const protector=ward.actor,share=Math.floor(amount*ward.percent/100),result=damage(protector,share,{actor:a}),transferred=result.hpDamage+result.absorbed;
  a.damageDealt+=transferred;
  send(protector,ward.skill,'INTERCEPT',protector,{sourceAttackerId:a.id,protectedTargetId:t.id,damage:result.hpDamage,absorbed:result.absorbed,targetHpAfter:protector.hp,targetMaxHp:protector.maxHp,targetShieldAfter:protector.shield});
  // Return the unused share in pre-bonus units; the normal damage path scales it once.
  knockout(protector);return Math.max(0,amount-transferred/pvpPowerDamageMultiplier(a));
 }
 function offensiveSkillScale(a,s,followup=false){
  const p=state(a).pending;
  // A PVP suppression is one offensive cast, including its remaining impacts.
  // Basic/support actions and unrelated ripostes cannot spend the debuff.
  if(a.battleMode==='PVP'&&p?.skill===s&&Number.isFinite(p.offensiveScale))return p.offensiveScale;
  const veil=table(debuffs,a).veil;if(!veil||followup)return 1;
  delete table(debuffs,a).veil;const scale=Math.max(0,1-veil.percent/100);
  if(a.battleMode==='PVP'&&p?.skill===s)p.offensiveScale=scale;
  return scale;
 }
 function strike(a,s,t,multiplier=1,phase='HIT',opts={}){
  if(!living(t))return {hit:false};const pvpScale=rangedMercenaryPvpScale(a,s,tierScale(a)),offensiveScale=offensiveSkillScale(a,s,opts.followup),capWeaken=a.battleMode==='PVP'?offensiveScale:1;
  const scale=Number(s.balance.damageRatio)*multiplier*pvpScale*offensiveScale;
  if(scale<=0)return effect(a,s,t,0,phase);
  // Only opted-in PVE profiles use the ranged minimum-damage budget.
  // Bathory no longer opts in after the approved 2026-10-21 PVE reduction.
  const ranged=isRangedMercenarySkill(a,s)||(a.battleMode==='PVE'&&ssLimitedProfile(a)?.pveSkillMinimumDamage===true);
  const h=hit(a,t,scale,{rangedSkill:ranged,castShare:(opts.castShare??1)*pvpScale,capScale:mercenarySkillCapActions(a,s,ranged,opts.capCount)*(opts.capShare??1)*pvpScale*capWeaken});if(h.dodge){send(a,s,phase,t,{dodge:true,damage:0,targetHpAfter:t.hp,targetShieldAfter:t.shield});return {hit:false};}
  // Only direct single-target skill impacts can consume the link. Area skills,
  // poison, counters and fixed boss effects retain their own damage paths.
  const single=phase==='HIT'&&!['RIFT_MARK_DETONATION','ADVANCE_SUPPRESSION','DISTRIBUTED_CORAL_VOLLEY'].includes(s.mechanic);
  return effect(a,s,t,single?interceptDamage(a,t,h.damage):h.damage,phase);
 }
 // v2119: 시전 뒤 재장전 게이지 지연을 없앤다. 용병의 다음 행동이 늦어지면 안 된다.
 function finish(a,s){const st=state(a);st.pending=null;send(a,s,'END');}
 function cancel(a,reason){const st=state(a),p=st.pending;if(!p)return;st.pending=null;st.cancelled=true;send(a,p.skill,'CANCEL',null,{reason});}
 function cleanse(target,onlyDot=false){if(!onlyDot&&season2?.cleanse?.(target))return 'magic_s2';if(!onlyDot&&Object.keys(target.apocalypseStatus||{}).length){clearApocalypseStatus(target);emit('APOCALYPSE_STATUS',{targetId:target.id,statuses:{},label:'정화'});return 'apocalypse';}const d=table(debuffs,target);for(const key of onlyDot?['poison','rift']:['poison','rift','thorn','oath','armor','veil','restraint','offender'])if(d[key]){if(key==='armor')target.defense=d[key].original;delete d[key];return key;}return null;}
 // Snipers fire within one action. Slow volleys start immediately but keep
 // one projectile per actor action, so they cannot burst three full hit caps.
 function resolveRanged(a,p){
  const s=p.skill,c=a.combat,mechanic=s.mechanic,sequential=rangedMercenaryProfile(a,s)==='SEQUENTIAL';
  const count=['SAME_TARGET_CALIBRATION','DANCING_TARGET_VOLLEY','PLATINUM_FOCUS_LOCK'].includes(mechanic)?3:
   ['ABYSS_SHIELD_ECHO','TWO_BEAT_FOLLOWUP'].includes(mechanic)?2:mechanic==='DISTRIBUTED_CORAL_VOLLEY'?p.targets.length:1;
  const totalScale=mechanic==='ABYSS_SHIELD_ECHO'?1+c.focusBonusPercent/100:
   mechanic==='OBSERVED_SHIELD_BREAK'?1+c.armorReductionPercent/100:mechanic==='FINISHER_WITH_RELOAD'?1+c.finisherBonusPercent/100:1;
  const start=p.step||0,end=sequential?start+1:count;
  for(let index=start;index<end&&living(a);index++){
   let t=all().find(t=>t.id===(p.currentTarget||p.targets[0]));
   if(mechanic==='DANCING_TARGET_VOLLEY')t=weakest(enemies(a).filter(t=>t.id!==p.previousTarget))||weakest(enemies(a));
   if(mechanic==='DISTRIBUTED_CORAL_VOLLEY')t=all().find(t=>t.id===p.targets[index]);
   if(!living(t))t=targets(a,s)[0];
   if(!t){finish(a,s);return;}
   p.step=index;
   if(index>0&&t.id!==(p.currentTarget||p.targets[0]))send(a,s,'WINDUP',t,{targetIds:[t.id],continuation:true});
   p.currentTarget=t.id;p.previousTarget=t.id;
   let scale=1/count;
   if(mechanic==='SAME_TARGET_CALIBRATION'&&index===2)scale=1.4/count;
   if(mechanic==='ABYSS_SHIELD_ECHO'&&index===1)scale+=c.focusBonusPercent/100;
   if(mechanic==='OBSERVED_SHIELD_BREAK')scale=1+c.armorReductionPercent/100;
   if(mechanic==='FINISHER_WITH_RELOAD')scale=1+c.finisherBonusPercent/100;
   // 순차 사격은 한 행동에 한 발이라 발마다 상한 1개, 동시 사격은 한 행동 예산을 발끼리 나눈다.
   const h=strike(a,s,t,scale,'HIT',{followup:index>0,castShare:sequential?1:scale/totalScale,capShare:sequential?1/count:scale/totalScale,capCount:sequential?count:1});
   if(h.hit&&living(t)&&!sovereign(t)&&mechanic==='PLATINUM_FOCUS_LOCK'&&!(p.weakened?.has(t.id))){(p.weakened||=new Set()).add(t.id);table(debuffs,t).veil={percent:c.veilPercent};send(a,s,'DEBUFF',t,{effect:'OFFENSIVE_SKILL_ONLY'});}
  }
  if(sequential&&end<count&&enemies(a).length){p.step=end;p.due=a.actions+1;return;}
  finish(a,s);
 }
 function resolve(a,p){const s=p.skill,c=a.combat,st=state(a),ts=p.targets.map(id=>all().find(a=>a.id===id)).filter(living),b=table(buffs,a);
  // A weakest-target draw frequently loses its target to an allied attack
  // during preparation. Spend the already-paid strike on the next legal enemy
  // within this action, without another windup turn, cost or cooldown reset.
  if(!ts.length&&(isMercenaryMoonDrawSkill(s)||s.mechanic==='RIFT_MARK_DETONATION'&&p.step)){
   const replacement=targets(a,s)[0];
   if(replacement){p.targets=[replacement.id];ts.push(replacement);send(a,s,'WINDUP',replacement,{targetIds:p.targets,continuation:true,retargeted:true});}
  }
  if(!ts.length){cancel(a,'TARGET_LOST');return;}
  const once=(fn)=>{for(const t of ts)fn(t);finish(a,s);};
  switch(s.mechanic){
   case AWAKENED_OMEGA_MECHANIC:{
    const damageScale=offensiveSkillScale(a,s);
    resolveAwakenedOmegaCast({actor:a,skill:s,targets:ts,hit,damage:(t,n)=>damage(t,s.pveOnly?n:interceptDamage(a,t,n),{actor:a,direct:true}),knockout,emit,damageScale,capActions:mercenarySkillCapActions(a,s,false)*(a.battleMode==='PVP'?damageScale:1)});
    finish(a,s);break;}
   case ASTRA_MECHANIC:case BLUE_GEAR_MECHANIC:case RAZAK_MECHANIC:{
    const damageScale=offensiveSkillScale(a,s);
    resolveRazakCast({actor:a,skill:s,targets:ts,hit,damage:(t,n)=>damage(t,s.pveOnly||s.targetRule==='all'?n:interceptDamage(a,t,n),{actor:a,direct:true}),knockout,emit,damageScale,capActions:mercenarySkillCapActions(a,s,false)*(a.battleMode==='PVP'?damageScale:1)});
    finish(a,s);break;}
   case BLACKCROWN_MECHANIC:{
    const damageScale=offensiveSkillScale(a,s);
    resolveBlackcrownCast({actor:a,skill:s,targets:ts,hit,damage:(t,n)=>damage(t,s.targetCount===1?interceptDamage(a,t,n):n,{actor:a,direct:true}),knockout,emit,damageScale,capActions:mercenarySkillCapActions(a,s,false)*(a.battleMode==='PVP'?damageScale:1)});
    finish(a,s);break;}
   case NAMSUDAENG_MECHANIC:{
    resolveNamsudaengCast({actor:a,skill:s,targets:ts,hit,damage:(t,n)=>damage(t,n,{actor:a,direct:true}),knockout,emit,damageScale:offensiveSkillScale(a,s),capActions:mercenarySkillCapActions(a,s,false)});
    finish(a,s);break;}
   case ARCHER_VOLLEY:case ARCHER_RAIN:{
    const damageScale=offensiveSkillScale(a,s);
    resolveImperialArcherCast({actor:a,skill:s,targets:ts,hit,
     damage:(t,n)=>damage(t,s.mechanic===ARCHER_VOLLEY?interceptDamage(a,t,n):n,{actor:a,direct:true}),knockout,emit,damageScale,
     capActions:mercenarySkillCapActions(a,s,false)*(a.battleMode==='PVP'?damageScale:1)});
    finish(a,s);break;}
   case VALTER_AREA_MECHANIC:{
    resolveValterArea({actor:a,skill:s,targets:ts,hit,damage:(t,n)=>damage(t,n,{actor:a,direct:true}),knockout,emit,damageScale:offensiveSkillScale(a,s)});
    finish(a,s);break;}
   case HAKUYA_AREA_MECHANIC:{
    resolveHakuyaArea({actor:a,skill:s,targets:ts,hit,damage:(t,n)=>damage(t,n,{actor:a,direct:true}),knockout,emit,damageScale:offensiveSkillScale(a,s)});
    finish(a,s);break;}
   case REVAN_AREA_MECHANIC:{
    resolveRevanArea({actor:a,skill:s,targets:ts,hit,damage:(t,n)=>damage(t,n,{actor:a,direct:true}),knockout,emit,damageScale:offensiveSkillScale(a,s)});
    finish(a,s);break;}
   case EUNSEOL_AREA_MECHANIC:{
    resolveEunseolArea({actor:a,skill:s,targets:ts,hit,damage:(t,n)=>damage(t,n,{actor:a,direct:true}),knockout,emit,damageScale:offensiveSkillScale(a,s)});
    finish(a,s);break;}
   case CARDGU_AREA_MECHANIC:{
    resolveCardguArea({actor:a,skill:s,targets:ts,hit,damage:(t,n)=>damage(t,n,{actor:a,direct:true}),knockout,emit,damageScale:offensiveSkillScale(a,s)});
    finish(a,s);break;}
   case KAMISHIRO_AREA_MECHANIC:{
    resolveKamishiroArea({actor:a,skill:s,targets:ts,hit,damage:(t,n)=>damage(t,n,{actor:a,direct:true}),knockout,emit,damageScale:offensiveSkillScale(a,s)});
    finish(a,s);break;}
   case JIN_JOKRO_AREA_MECHANIC:{
    resolveJinJokroArea({actor:a,skill:s,targets:ts,hit,damage:(t,n)=>damage(t,n,{actor:a,direct:true}),knockout,emit,damageScale:offensiveSkillScale(a,s)});
    finish(a,s);break;
   }
   case SERKA_MECHANIC:{
    resolveSerka({actor:a,skill:s,targets:ts,hit,damage:(target,amount)=>damage(target,amount,{actor:a,direct:true}),
     intercept:interceptDamage,knockout,emit,damageScale:offensiveSkillScale(a,s)});
    finish(a,s);break;
   }
   case SEORYEONG_MECHANIC:
   case AWAKENED_PRIME_MECHANIC:
   case JOKSIN_MECHANIC:
   case ODIN_MECHANIC:
   case SAINT_MECHANIC:{
    const resolveVolley=s.mechanic===SEORYEONG_MECHANIC?resolveSeoryeong:s.mechanic===AWAKENED_PRIME_MECHANIC?resolveAwakenedPrime:s.mechanic===JOKSIN_MECHANIC?resolveJoksin:s.mechanic===ODIN_MECHANIC?resolveOdin:resolveLightningSaint;
    const beats=resolveVolley({actor:a,skill:s,targets:ts,hit,damage:(target,amount)=>damage(target,amount,{actor:a,direct:true}),
     intercept:interceptDamage,knockout,emit,damageScale:offensiveSkillScale(a,s)});
    if(beats.length&&s.targetRule==='single'&&a.battleMode==='PVE'&&ts[0].legionRegion==='CITADEL'){
     // The Citadel has four monster slots per row. Advance after resolving the whole cast.
     st.saintNextCitadelSlot=(Math.floor(ts[0].slot/4)+1)*4;
    }
    finish(a,s);break;
   }
   case RYUJIN_AREA_MECHANIC:{
    resolveRyujinArea({actor:a,skill:s,targets:ts,hit,damage:(t,n)=>damage(t,n,{actor:a,direct:true}),knockout,emit,damageScale:offensiveSkillScale(a,s)});
    finish(a,s);break;
   }
   case HELIOS_KING_AREA_MECHANIC:{
    resolveHeliosKingArea({actor:a,skill:s,targets:ts,hit,damage:(t,n)=>damage(t,n,{actor:a,direct:true}),knockout,emit,damageScale:offensiveSkillScale(a,s)});
    finish(a,s);break;
   }
   case HEUKMU_AREA_MECHANIC:{
    resolveHeukmuArea({actor:a,skill:s,targets:ts,hit,damage:(t,n)=>damage(t,n,{actor:a,direct:true}),knockout,emit,damageScale:offensiveSkillScale(a,s)});
    finish(a,s);break;}
   case GENERAL_JOK_AREA_MECHANIC:{
    resolveGeneralJokArea({actor:a,skill:s,targets:ts,hit,damage:(t,n)=>damage(t,n,{actor:a,direct:true}),knockout,emit,damageScale:offensiveSkillScale(a,s)});
    finish(a,s);break;}
   case PRIME_AREA_MECHANIC:{
    resolvePrimeArea({actor:a,skill:s,targets:ts,hit,damage:(t,n)=>damage(t,n,{actor:a,direct:true}),knockout,emit,damageScale:offensiveSkillScale(a,s)});
    finish(a,s);break;}
   case ZERO_AREA_MECHANIC:{
    resolveZeroArea({actor:a,skill:s,targets:ts,hit,damage:(t,n)=>damage(t,n,{actor:a,direct:true}),knockout,emit,damageScale:offensiveSkillScale(a,s)});
    finish(a,s);break;}
   case LEONEL_AREA_MECHANIC:{
    resolveLeonelArea({actor:a,skill:s,targets:ts,hit,damage:(t,n)=>damage(t,n,{actor:a,direct:true}),knockout,emit,damageScale:offensiveSkillScale(a,s)});
    finish(a,s);break;}
   case JOKRO_AREA_MECHANIC:{
    resolveJokroArea({actor:a,skill:s,targets:ts,hit,damage:(t,n)=>damage(t,n,{actor:a,direct:true}),knockout,emit,damageScale:offensiveSkillScale(a,s)});
    finish(a,s);break;}
   case SHIRANUI_AREA_MECHANIC:{
    resolveShiranuiArea({actor:a,skill:s,targets:ts,hit,damage:(t,n)=>damage(t,n,{actor:a,direct:true}),knockout,emit,damageScale:offensiveSkillScale(a,s)});
    finish(a,s);break;}
   case KAIRON_AREA_MECHANIC:{
    resolveKaironArea({actor:a,skill:s,targets:ts,hit,damage:(t,n)=>damage(t,n,{actor:a,direct:true}),knockout,emit,damageScale:offensiveSkillScale(a,s)});
    finish(a,s);break;}
   case JINMU_AREA_MECHANIC:{
    resolveJinmuArea({actor:a,skill:s,targets:ts,hit,damage:(t,n)=>damage(t,n,{actor:a,direct:true}),knockout,emit,damageScale:offensiveSkillScale(a,s)});
    finish(a,s);break;}
   case HELIOS_AREA_MECHANIC:{
    resolveHeliosArea({actor:a,skill:s,targets:ts,hit,damage:(t,n)=>damage(t,n,{actor:a,direct:true}),knockout,emit,damageScale:offensiveSkillScale(a,s)});
    finish(a,s);break;}
   case AZANT_VOLLEY_MECHANIC:case AZANT_AREA_MECHANIC:{
    const damageScale=offensiveSkillScale(a,s);
    resolveAzantCast({actor:a,skill:s,targets:ts,hit,damage:(t,n)=>damage(t,n,{actor:a,direct:true}),knockout,emit,damageScale,capActions:mercenarySkillCapActions(a,s,false)*(a.battleMode==='PVP'?damageScale:1)});
    finish(a,s);break;}
   case 'WHITE_OATH_GROUP_HEAL':{
    // Divide one cast among its original targets. The Citadel converts each share
    // to the recipient's HP scale; unused and overheal shares are discarded.
    const healingPolicy=ssRearPveHealing(a),budget=Math.floor(mercenaryEffectiveAttack(a)*s.balance.damageRatio*(healingPolicy?healingPolicy.nurseBudgetPercent/100:1)),share=Math.floor(budget/p.targets.length);
    const heals=ts.map(t=>{
     const reduction=Math.max(0,Math.min(100,Number(t.healingReductionPercent)||0));
     const skillCap=s.nurseHealing?.version===1?s.nurseHealing.maxTargetHpPercent:null;
     const capPercent=healingPolicy&&!citadelHealing?Math.min(healingPolicy.nurseMaxTargetHpPercent,skillCap??100):skillCap;
     const targetShare=citadelHealing?Math.floor(share*Math.max(1,t.maxHp/a.maxHp)):share;
     const cappedShare=capPercent===null?targetShare:Math.min(targetShare,Math.floor(t.maxHp*capPercent/100));
     const requested=apocalypseHealing(t,Math.floor(cappedShare*(1-reduction/100))),converted=season2?.heal?.(t,requested),amount=converted??Math.max(0,Math.min(t.maxHp-t.hp,iconHealingAmount(t,requested)));
     if(converted==null)t.hp+=amount;a.healingDone+=amount;
     return {targetId:t.id,amount,targetHpAfter:t.hp,targetMaxHp:t.maxHp};
    });
    send(a,s,'GROUP_HEAL',null,{targetIds:heals.map(h=>h.targetId),heals,budget,amount:heals.reduce((n,h)=>n+h.amount,0)});
    finish(a,s);break;}
   case 'BLACK_MOON_TRIPLE_SEVER':{
    const damageScale=offensiveSkillScale(a,s);
    resolveHeukwolCombo({actor:a,skill:s,target:ts[0],hit,damage:(t,n)=>damage(t,interceptDamage(a,t,n),{actor:a,direct:true}),knockout,emit,damageScale,capActions:mercenarySkillCapActions(a,s,false)*(a.battleMode==='PVP'?damageScale:1)});
    finish(a,s);break;}
   case BERKAN_MECHANIC:{
    const damageScale=offensiveSkillScale(a,s);
    resolveBerkanStarfall({actor:a,skill:s,targets:ts,hit,damage:(t,n,o)=>damage(t,n,{...o,actor:a,direct:true}),knockout,emit,damageScale,capActions:mercenarySkillCapActions(a,s,false)*(a.battleMode==='PVP'?damageScale:1)});
    finish(a,s);break;}
   case BERKAN_AREA_MECHANIC:{
    resolveBerkanArrowRain({actor:a,skill:s,targets:ts,hit,damage:(t,n,o)=>damage(t,n,{...o,actor:a,direct:true}),knockout,emit,damageScale:offensiveSkillScale(a,s)});
    finish(a,s);break;}
   case 'CRYSTAL_CROWN':{
    const damageScale=offensiveSkillScale(a,s);
    resolveCryvernCrown({actor:a,skill:s,targets:p.targets.map(id=>all().find(t=>t.id===id)),hit,damage:(t,n,o)=>damage(t,n,{...o,actor:a,direct:true}),knockout,emit,damageScale,capActions:mercenarySkillCapActions(a,s,false)*(a.battleMode==='PVP'?damageScale:1)});
    finish(a,s);break;}
   case 'PLATINUM_SANCTUARY':{
    const damageScale=offensiveSkillScale(a,s);
    resolveRagnielJudgment({actor:a,skill:s,targets:p.targets.map(id=>all().find(t=>t.id===id)),hit,damage:(t,n,o)=>damage(t,n,{...o,actor:a,direct:true}),knockout,emit,damageScale,capActions:mercenarySkillCapActions(a,s,false)*(a.battleMode==='PVP'?damageScale:1)});
    finish(a,s);break;}
   case 'GOLDEN_ORCHID_VOLLEY':{
    const primary=all().find(t=>t.id===p.targets[0]);if(!living(primary)){cancel(a,'TARGET_LOST');break;}
    const damageScale=offensiveSkillScale(a,s);
    resolveMangisaVolley({actor:a,skill:s,targets:[primary,...ts.filter(t=>t!==primary)],hit,damage:(t,n,o)=>damage(t,n,{...o,actor:a,direct:true}),knockout,emit,damageScale,capActions:mercenarySkillCapActions(a,s,false)*(a.battleMode==='PVP'?damageScale:1)});
    finish(a,s);break;}
   // Authored barrage tracers share one canonical hit, never one damage roll per visual shot.
   case 'LAVENDER_RICOCHET':case 'TIDAL_BARRAGE':once(t=>strike(a,s,t));break;
   case 'DUEL_OATH':once(t=>{if(strike(a,s,t).hit&&living(t)&&!sovereign(t)){table(debuffs,t).oath={actorId:a.id,percent:c.parryPercent,expires:t.actions+c.statusTurns};send(a,s,'DEBUFF',t,{effect:'DUEL_OATH'});}});break;
   case 'OBSERVED_SHIELD_BREAK':once(t=>{const h=strike(a,s,t);if(h.hit&&living(t)&&t.shield>0){const budget=Math.min(t.shield,Math.floor(mercenaryEffectiveAttack(a)*s.balance.damageRatio*c.armorReductionPercent/100)),result=damage(t,budget,{actor:a,shieldOnly:true});a.damageDealt+=result.absorbed;send(a,s,'DEBUFF',t,{effect:'SHIELD_ONLY_BREAK',amount:result.absorbed,targetShieldAfter:t.shield});}});break;
   case 'WOUNDED_MOON_DRAW':once(t=>strike(a,s,t,1+(1-t.hp/t.maxHp)*c.finisherBonusPercent/100));break;
   case 'FRONT_STAND_FAST':once(t=>{table(buffs,t).standfast={actor:a,skill:s,percent:mercenaryWardPercent(c.interceptPercent),budget:Math.floor(mercenaryEffectiveAttack(a)*s.balance.damageRatio/p.targets.length),expires:a.actions+c.statusTurns};send(a,s,'BUFF',t,{effect:'FRONT_STAND_FAST'});});break;
   case 'THORN_RECOIL_SEAL':once(t=>{const h=strike(a,s,t,1-c.poisonPercent/100,'HIT',{capShare:1-c.poisonPercent/100});if(h.hit&&living(t)&&!sovereign(t)){table(debuffs,t).thorn={actor:a,skill:s,damage:Math.floor(mercenaryEffectiveAttack(a)*s.balance.damageRatio*c.poisonPercent/100),expires:t.actions+c.statusTurns};send(a,s,'DEBUFF',t,{effect:'THORN_RECOIL_SEAL'});}});break;
   case 'ABYSS_SHIELD_ECHO':{
    const t=ts[0];if(!p.step){const h=strike(a,s,t,.5);if(!h.hit||!living(t)){finish(a,s);break;}p.absorbed=Math.min(h.absorbed||0,Math.floor(mercenaryEffectiveAttack(a)*s.balance.damageRatio*c.focusBonusPercent/100));p.step=1;p.due=a.actions+1;}
    else{const base=mercenaryEffectiveAttack(a)*s.balance.damageRatio;strike(a,s,t,.5+(base>0?p.absorbed/base:0),'HIT',{followup:true});finish(a,s);}break;}
   case 'DANCING_TARGET_VOLLEY':{
    const t=ts[0],index=p.step||0;strike(a,s,t,1/3,'HIT',{followup:index>0});if(index>=2){finish(a,s);break;}
    const next=weakest(enemies(a).filter(e=>e.id!==t.id))||weakest(enemies(a));if(!next){finish(a,s);break;}
    p.step=index+1;p.targets=[next.id];p.due=a.actions+1;send(a,s,'WINDUP',next,{targetIds:[next.id],continuation:true});break;}
   case 'PLATINUM_FOCUS_LOCK':{
    const t=ts[0],index=p.step||0,h=strike(a,s,t,1/3,'HIT',{followup:index>0});p.allHit=(p.allHit!==false)&&h.hit;
    if(!living(t)||index>=2){if(living(t)&&p.allHit&&!sovereign(t)){table(debuffs,t).veil={percent:c.veilPercent};send(a,s,'DEBUFF',t,{effect:'OFFENSIVE_SKILL_ONLY'});}finish(a,s);}else{p.step=index+1;p.due=a.actions+1;}break;}
   case 'DISTRIBUTED_CORAL_VOLLEY':{
    const index=p.step||0,t=all().find(t=>t.id===p.targets[index]);if(living(t))strike(a,s,t,1/p.targets.length,'HIT',{followup:index>0});
    if(index+1>=p.targets.length)finish(a,s);else{p.step=index+1;p.due=a.actions+1;}break;}
   case 'INTERCEPT_ONE_HIT':once(t=>{table(buffs,t).intercept={actor:a,skill:s,percent:mercenaryWardPercent(c.interceptPercent),expires:t.actions+c.statusTurns};send(a,s,'BUFF',t,{effect:'INTERCEPT_ONE_HIT'});});break;
   case 'MELEE_PARRY_RIPOSTE':once(t=>{b.parry={skill:s,percent:c.parryPercent,expires:a.actions+c.statusTurns};send(a,s,'BUFF',t,{effect:'MELEE_PARRY_RIPOSTE'});});break;
   case 'NEXT_BASIC_ORDER':once(t=>{table(buffs,t).order={percent:c.orderPercent,source:a.id};send(a,s,'BUFF',t,{effect:'NEXT_BASIC_ORDER'});});break;
   case 'FRONT_SHARED_BARRIER':once(t=>{const buff=table(buffs,t),old=buff.mercBarrier||0,budget=Math.floor(mercenaryEffectiveAttack(a)*s.balance.damageRatio*halloweenBarrierScale(a)/p.targets.length),remaining=Math.min(old,t.shield);t.shield=Math.max(0,t.shield-remaining)+budget;t.maxShield=Math.max(t.maxShield,t.shield);buff.mercBarrier=budget;send(a,s,'BUFF',t,{effect:'SHIELD',amount:budget,targetShieldAfter:t.shield});});break;
   case 'FRONT_OFFENSE_VEIL':once(t=>{if(sovereign(t))return;table(debuffs,t).veil={percent:c.veilPercent};send(a,s,'DEBUFF',t,{effect:'OFFENSIVE_SKILL_ONLY'});});break;
   case 'CLEANSE_THEN_MEND':
    if(!p.step){const removed=cleanse(ts[0],true);send(a,s,'CLEANSE',ts[0],{removed});p.step=1;p.due=a.actions+1;break;}
    once(t=>{const requested=Math.floor(mercenaryEffectiveAttack(a)*s.balance.damageRatio*(1-Math.min(100,Number(t.healingReductionPercent||0))/100)),converted=season2?.heal?.(t,apocalypseHealing(t,requested)),amount=converted??apocalypseHealing(t,Math.min(t.maxHp-t.hp,iconHealingAmount(t,requested)));if(converted==null)t.hp+=amount;a.healingDone+=amount;send(a,s,'HEAL',t,{amount,targetHpAfter:t.hp,targetMaxHp:t.maxHp});});break;
   case 'BREAK_ARMOR_WINDOW':once(t=>{const hadShield=t.shield>0;strike(a,s,t);if(hadShield&&living(t)&&!sovereign(t)){const d=table(debuffs,t),original=d.armor?.original??t.defense;d.armor={original,expires:t.actions+c.statusTurns};t.defense=original*(1-c.armorReductionPercent/100);send(a,s,'DEBUFF',t,{effect:'ARMOR_WINDOW',defenseAfter:t.defense});}});break;
   case 'ADVANCE_SUPPRESSION':once(t=>{strike(a,s,t,1/p.targets.length);if(living(t)&&!t.controlImmune&&!t.isBoss&&t.row==='FRONT'&&t.attackStyle==='MELEE'){t.gauge=Math.max(0,t.gauge-c.suppressGauge);send(a,s,'DEBUFF',t,{effect:'APPROACH_DELAY',targetGaugeAfter:t.gauge});}});break;
   case 'EMERALD_ANTIMATERIEL':case 'LOCKED_THREAT_SHOT':once(t=>strike(a,s,t));break;
   case 'UNDISTURBED_FIRST_SHOT':once(t=>{const focused=state(a).hits===p.hits;send(a,s,'FOCUS',t,{focused});strike(a,s,t,focused?1+c.focusBonusPercent/100:1);});break;
   case 'FINISHER_WITH_RELOAD':once(t=>{strike(a,s,t,t.hp/t.maxHp<=c.finisherHpPercent/100?1+c.finisherBonusPercent/100:1);});break;
   case 'INTERRUPT_WINDUP':once(t=>{const h=strike(a,s,t);if(h.hit&&!t.controlImmune&&!t.isBoss&&state(t).pending)cancel(t,'INTERRUPTED');});break;
   // v2119: 제압이 기본 공격 한 번만 약화하고 끝나 제어형의 값어치가 거의 없었다.
   // 표식이 찼으면 지속 시간 동안 그 적의 기본 공격을 계속 약화하고,
   // 아직 안 찼으면 이번 사격으로 표식을 하나 쌓아 다음 시전이 헛돌지 않게 한다.
   case 'REPEAT_OFFENDER_RESTRAINT':once(t=>{const d=table(debuffs,t),marked=d.offender?.[a.id]||0,h=strike(a,s,t);if(!h.hit||!living(t)||sovereign(t))return;
    // Bloodmoon Joeun restrains on the first hit; repeat marks also weaken one
    // offensive cast. Other restraint users retain their existing threshold.
    if(a.code==='V-961'&&s.id==='MS-961'){
     d.restraint={percent:c.restraintPercent,expires:t.actions+c.statusTurns};send(a,s,'DEBUFF',t,{effect:'BASIC_WEAKENED'});
     if(marked>=c.restraintHits){d.veil={percent:c.veilPercent};if(d.offender)delete d.offender[a.id];send(a,s,'DEBUFF',t,{effect:'OFFENSIVE_SKILL_ONLY'});}
     else{(d.offender||={})[a.id]=marked+1;send(a,s,'DEBUFF',t,{effect:'OFFENDER_MARK'});}
     return;
    }
    if(marked>=c.restraintHits){d.restraint={percent:c.restraintPercent,expires:t.actions+c.statusTurns};if(d.offender)delete d.offender[a.id];send(a,s,'DEBUFF',t,{effect:'BASIC_WEAKENED'});}
    else{(d.offender||={})[a.id]=marked+1;send(a,s,'DEBUFF',t,{effect:'OFFENDER_MARK'});}});break;
   case 'INFILTRATE_DELAYED_VENOM':once(t=>{const h=strike(a,s,t,1-c.poisonPercent/100,'HIT',{capShare:1-c.poisonPercent/100});if(h.hit&&living(t)&&!t.poisonImmune){table(debuffs,t).poison={actor:a,skill:s,damage:Math.floor(mercenaryEffectiveAttack(a)*s.balance.damageRatio*c.poisonPercent/100),due:t.actions+1};send(a,s,'DEBUFF',t,{effect:'POISON'});}});break;
   case 'RIFT_MARK_DETONATION':
    if(!p.step){for(const t of ts){const h=strike(a,s,t,.5/p.targets.length,'HIT',{capShare:.5});if(h.hit&&living(t)&&!sovereign(t))table(debuffs,t).rift={actorId:a.id};}p.step=1;p.due=a.actions+1;}
    else{const share=.5/p.targets.length,used=new Set(),ours=x=>table(debuffs,x).rift?.actorId===a.id;
     // v2119: 표식을 정화당한 대상의 몫은 그대로 사라진다(정화는 유효한 대응이다).
     // 표식을 단 채 먼저 쓰러진 대상의 몫만 남은 전열 적에게 옮겨 터뜨린다.
     for(const id of p.targets){let t=all().find(x=>x.id===id);
      if(living(t)){if(!ours(t))continue;delete table(debuffs,t).rift;}
      else{const rest=targets(a,s).filter(x=>living(x)&&!used.has(x.id));t=rest.find(ours)||rest[0];}
      if(!living(t)||used.has(t.id))continue;used.add(t.id);if(ours(t))delete table(debuffs,t).rift;
      strike(a,s,t,share,'HIT',{followup:true,capShare:.5});}
     finish(a,s);}break;
   case 'TWO_BEAT_FOLLOWUP':case 'SAME_TARGET_CALIBRATION':{
    const total=s.mechanic==='SAME_TARGET_CALIBRATION'?3:2,index=p.step||0,t=ts[0];const h=strike(a,s,t,(total===3&&index===2?1.4:1)/total,'HIT',{followup:index>0});
    if(!h.hit||!living(t)||index+1>=total)finish(a,s);else{p.step=index+1;p.due=a.actions+1;}break;}
   default:throw Error(`UNSUPPORTED_MERCENARY_MECHANIC:${s.mechanic}`);
  }
 }
 for(const a of all()){a.openingAttack=mercenaryEffectiveAttack(a);if(a.isMercenary)state(a);}
 return {
  beforeAction(a,{healingAllowed=true}={}){
   for(const actor of all())if(!living(actor)&&state(actor).pending)cancel(actor,'CASTER_LOST');
   const d=table(debuffs,a),st=state(a),b=table(buffs,a);
   for(const key of ['thorn','oath'])if(d[key]&&a.actions>=d[key].expires)delete d[key];
   if(d.armor&&a.actions>=d.armor.expires){a.defense=d.armor.original;delete d.armor;}
   if(d.poison&&a.actions>=d.poison.due){const p=d.poison;delete d.poison;effect(p.actor,p.skill,a,p.damage,'DOT');if(!living(a))return true;}
   if(b.parry&&a.actions>=b.parry.expires)delete b.parry;
   if(!a.isMercenary)return false;
   if(!living(a))return true;
   const limited=isAstra(a)?ASTRA_COMBAT:isRazak(a)?RAZAK_COMBAT:isImperialArcher(a)?IMPERIAL_ARCHER_COMBAT:ssLimitedProfile(a);
   if(limited&&a.statMode==='RANK_FIXED'&&Number.isSafeInteger(a.actions)&&a.actions>0&&st.lastEnergyAction!==a.actions){
    st.lastEnergyAction=a.actions;st.energy=Math.min(a.combat.energyMax,st.energy+limited.actionEnergy);
   }
   if(season2?.skillBlocked(a)){if(st.pending)cancel(a,'MAGIC_S2_COMMAND_SEVERANCE');return false;}
   if(apocalypseSealed(a)){if(st.pending)cancel(a,'APOCALYPSE_SEALED');return false;}
   if(a.stunned||a.silenced){if(st.pending)cancel(a,'CONTROLLED');return Boolean(a.stunned);}
   if(st.pending){if(a.silenced||a.stunned){cancel(a,'CONTROLLED');return true;}st.cancelled=false;if(a.actions>=st.pending.due){if(isRangedMercenarySkill(a,st.pending.skill))resolveRanged(a,st.pending);else resolve(a,st.pending);}return !st.cancelled;}
   const skills=a.skills||[];for(let i=0;i<skills.length;i++){const index=(st.nextIndex+i)%skills.length,s=skills[index],ranged=isRangedMercenarySkill(a,s);if(st.cooldown.get(s.id)>a.actions||st.energy<s.balance.cost||s.mechanic==='UNDISTURBED_FIRST_SHOT'&&st.used.has(s.id))continue;
    if(s.mechanic==='WHITE_OATH_GROUP_HEAL'&&!healingAllowed)continue;
    if(isMercenaryGuardSkill(s)&&friendly(a).some(t=>activeIntercept(t)?.actor.id===a.id))continue;
    let selected=targets(a,s);if(!selected.length)continue;
    if(selected.length===1&&selected[0].side!==a.side&&s.targetRule!=='all'&&!(s.mechanic===BLACKCROWN_MECHANIC&&s.targetCount>1)&&!['PLATINUM_SANCTUARY','CRYSTAL_CROWN','GOLDEN_ORCHID_VOLLEY','DISTRIBUTED_CORAL_VOLLEY','DANCING_TARGET_VOLLEY','RIFT_MARK_DETONATION','ADVANCE_SUPPRESSION','FRONT_OFFENSE_VEIL',NAMSUDAENG_MECHANIC,VALTER_AREA_MECHANIC,HAKUYA_AREA_MECHANIC,REVAN_AREA_MECHANIC,EUNSEOL_AREA_MECHANIC,CARDGU_AREA_MECHANIC,KAMISHIRO_AREA_MECHANIC,JIN_JOKRO_AREA_MECHANIC,RYUJIN_AREA_MECHANIC,HELIOS_KING_AREA_MECHANIC,HEUKMU_AREA_MECHANIC,GENERAL_JOK_AREA_MECHANIC,PRIME_AREA_MECHANIC,ZERO_AREA_MECHANIC,LEONEL_AREA_MECHANIC,JOKRO_AREA_MECHANIC,SHIRANUI_AREA_MECHANIC,KAIRON_AREA_MECHANIC,JINMU_AREA_MECHANIC,HELIOS_AREA_MECHANIC,AZANT_AREA_MECHANIC,AZANT_VOLLEY_MECHANIC,BERKAN_MECHANIC,ARCHER_RAIN].includes(s.mechanic)&&!isBerkanAreaSkill(s)&&techniques()){selected=techniques().filterTargets(a,selected,enemies(a)).slice(0,1);if(!selected.length)continue;techniques().singleTarget(a,selected[0]);}
    st.energy-=s.balance.cost;if(isBlackcrown(a)&&s.mechanic===BLACKCROWN_MECHANIC)for(const other of skills.filter(k=>k.mechanic===BLACKCROWN_MECHANIC))st.cooldown.set(other.id,a.actions+Math.max(1,s.balance.cooldownTurns));if(isAwakenedOmega(a)&&s.mechanic===AWAKENED_OMEGA_MECHANIC)for(const other of skills.filter(k=>k.mechanic===AWAKENED_OMEGA_MECHANIC))st.cooldown.set(other.id,a.actions+Math.max(1,s.balance.cooldownTurns));if((isSeoryeong(a)&&s.mechanic===SEORYEONG_MECHANIC)||(isAwakenedPrime(a)&&s.mechanic===AWAKENED_PRIME_MECHANIC)||(isSerka(a)&&s.mechanic===SERKA_MECHANIC)||(isJoksin(a)&&s.mechanic===JOKSIN_MECHANIC)||(isOdin(a)&&s.mechanic===ODIN_MECHANIC)||(isLightningSaint(a)&&s.mechanic===SAINT_MECHANIC)||(isAstra(a)&&s.mechanic===ASTRA_MECHANIC)||(isRazak(a)&&s.mechanic===RAZAK_MECHANIC)||s.mechanic===BLUE_GEAR_MECHANIC)for(const other of skills.filter(k=>k.mechanic===s.mechanic))st.cooldown.set(other.id,a.actions+Math.max(1,s.balance.cooldownTurns));if(isBloodmoonNamsudaeng(a)&&s.mechanic===NAMSUDAENG_MECHANIC)for(const other of skills.filter(k=>k.mechanic===NAMSUDAENG_MECHANIC))st.cooldown.set(other.id,a.actions+Math.max(1,s.balance.cooldownTurns));st.cooldown.set(s.id,a.actions+Math.max(1,s.balance.cooldownTurns));if(isCardgu(a)&&s.mechanic===CARDGU_AREA_MECHANIC)for(const other of skills.filter(k=>k.mechanic===CARDGU_AREA_MECHANIC))st.cooldown.set(other.id,a.actions+Math.max(1,s.balance.cooldownTurns));if(isKamishiro(a)&&s.mechanic===KAMISHIRO_AREA_MECHANIC)for(const other of skills.filter(k=>k.mechanic===KAMISHIRO_AREA_MECHANIC))st.cooldown.set(other.id,a.actions+Math.max(1,s.balance.cooldownTurns));if(isJinJokro(a)&&s.mechanic===JIN_JOKRO_AREA_MECHANIC)for(const other of skills.filter(k=>k.mechanic===JIN_JOKRO_AREA_MECHANIC))st.cooldown.set(other.id,a.actions+Math.max(1,s.balance.cooldownTurns));if(isRyujin(a)&&s.mechanic===RYUJIN_AREA_MECHANIC)for(const other of skills.filter(k=>k.mechanic===RYUJIN_AREA_MECHANIC))st.cooldown.set(other.id,a.actions+Math.max(1,s.balance.cooldownTurns));if(isHeliosKing(a)&&s.mechanic===HELIOS_KING_AREA_MECHANIC)for(const other of skills.filter(k=>k.mechanic===HELIOS_KING_AREA_MECHANIC))st.cooldown.set(other.id,a.actions+Math.max(1,s.balance.cooldownTurns));if(isHeukmu(a)&&s.mechanic===HEUKMU_AREA_MECHANIC)for(const other of skills.filter(k=>k.mechanic===HEUKMU_AREA_MECHANIC))st.cooldown.set(other.id,a.actions+Math.max(1,s.balance.cooldownTurns));if(isGeneralJok(a)&&s.mechanic===GENERAL_JOK_AREA_MECHANIC)for(const other of skills.filter(k=>k.mechanic===GENERAL_JOK_AREA_MECHANIC))st.cooldown.set(other.id,a.actions+Math.max(1,s.balance.cooldownTurns));if(isPrime(a)&&s.mechanic===PRIME_AREA_MECHANIC)for(const other of skills.filter(k=>k.mechanic===PRIME_AREA_MECHANIC))st.cooldown.set(other.id,a.actions+Math.max(1,s.balance.cooldownTurns));if(isZero(a)&&s.mechanic===ZERO_AREA_MECHANIC)for(const other of skills.filter(k=>k.mechanic===ZERO_AREA_MECHANIC))st.cooldown.set(other.id,a.actions+Math.max(1,s.balance.cooldownTurns));st.used.add(s.id);st.nextIndex=(index+1)%skills.length;st.pending={skill:s,targets:selected.map(t=>t.id),due:a.actions+a.combat.windupTurns,hits:st.hits,step:0};
    // v2119: 모든 용병 스킬은 시전한 그 행동에서 해결한다(준비만 하는 행동 없음).
    st.cancelled=false;send(a,s,'WINDUP',selected[0],{targetIds:st.pending.targets,energyAfter:st.energy});
    if(ranged)resolveRanged(a,st.pending);
    else if(isMercenarySupportSkill(s)){resolve(a,st.pending);st.guardBasicAction=a.actions;return false;}
    else resolve(a,st.pending);
    return !st.cancelled;
   }return false;
  },
  basicMultiplier(a){const b=table(buffs,a),d=table(debuffs,a);let factor=state(a).guardBasicAction===a.actions?MERCENARY_GUARD_BASIC_SCALE:1;if(b.order){factor*=1+b.order.percent/100;delete b.order;}if(d.restraint){if(a.actions<d.restraint.expires)factor*=1-d.restraint.percent/100;else delete d.restraint;}return factor*tierScale(a);},
  basicDamageCapScale(a){return tierScale(a)*mercenaryPvpTierOffense(a)*(isAstra(a)?ASTRA_COMBAT.basicCapScale:isRazak(a)?RAZAK_COMBAT.basicCapScale:isImperialArcher(a)?IMPERIAL_ARCHER_COMBAT.basicCapScale:isAwakenedOmega(a)?AWAKENED_OMEGA_COMBAT.basicCapScale:isHakuya(a)?HAKUYA_COMBAT.basicCapScale:isRevan(a)?REVAN_COMBAT.basicCapScale:isEunseol(a)?EUNSEOL_COMBAT.basicCapScale:isCardgu(a)?CARDGU_COMBAT.basicCapScale:isKamishiro(a)?KAMISHIRO_COMBAT.basicCapScale:isJinJokro(a)?JIN_JOKRO_COMBAT.basicCapScale:isSerka(a)?SERKA_COMBAT.basicCapScale:isJoksin(a)?JOKSIN_COMBAT.basicCapScale:isOdin(a)?ODIN_COMBAT.basicCapScale:isLightningSaint(a)?SAINT_COMBAT.basicCapScale:isRyujin(a)?RYUJIN_COMBAT.basicCapScale:isHeliosKing(a)?HELIOS_KING_COMBAT.basicCapScale:isHeukmu(a)?HEUKMU_COMBAT.basicCapScale:isGeneralJok(a)?GENERAL_JOK_COMBAT.basicCapScale:isSeoryeong(a)?SEORYEONG_COMBAT.basicCapScale:isAwakenedPrime(a)?AWAKENED_PRIME_COMBAT.basicCapScale:isPrime(a)?PRIME_COMBAT.basicCapScale:isZero(a)?ZERO_COMBAT.basicCapScale:isLeonel(a)?LEONEL_COMBAT.basicCapScale:isJokro(a)?JOKRO_COMBAT.basicCapScale:isValter(a)?VALTER_COMBAT.basicCapScale:isHelios(a)?HELIOS_COMBAT.basicCapScale:isShiranui(a)?SHIRANUI_COMBAT.basicCapScale:isKairon(a)?KAIRON_COMBAT.basicCapScale:isJinmu(a)?JINMU_COMBAT.basicCapScale:ssLimitedProfile(a)?.basicCapScale??1);},
  beforeBasicDamage(a,t,amount){const buff=table(buffs,t),d=table(debuffs,a);
   // These named basic forms receive one stronger packet, including capped hits.
   // Keep the bonus outside the intrinsic cap clamp, before target protections.
   const formScale=isCardgu(a)?CARDGU_COMBAT.basicDamageScale:isHakuya(a)?HAKUYA_COMBAT.basicDamageScale:isRevan(a)?REVAN_COMBAT.basicDamageScale:isKamishiro(a)?KAMISHIRO_COMBAT.basicDamageScale:isJinJokro(a)?JIN_JOKRO_COMBAT.basicDamageScale:isSerka(a)?SERKA_COMBAT.basicDamageScale:isJoksin(a)?JOKSIN_COMBAT.basicDamageScale*(a.battleMode==='PVE'?JOKSIN_COMBAT.pveDamageScale:1):isOdin(a)?ODIN_COMBAT.basicDamageScale:isLightningSaint(a)?SAINT_COMBAT.basicDamageScale:isRyujin(a)?RYUJIN_COMBAT.basicDamageScale:isHeliosKing(a)?HELIOS_KING_COMBAT.basicDamageScale:isHeukmu(a)?HEUKMU_COMBAT.basicDamageScale:isGeneralJok(a)?GENERAL_JOK_COMBAT.basicDamageScale:isShiranui(a)?SHIRANUI_COMBAT.basicDamageScale:isSeoryeong(a)?SEORYEONG_COMBAT.basicDamageScale:isAwakenedPrime(a)?AWAKENED_PRIME_COMBAT.basicDamageScale:isPrime(a)?PRIME_COMBAT.basicDamageScale:isZero(a)?ZERO_COMBAT.basicDamageScale:1;
   if(formScale!==1)amount=Math.floor(amount*formScale);
   const basicScale=imperialArcherBasicScale(a)*azantPvpBasicDamageScale(a)*berkanPvpBasicDamageScale(a)*cryvernPvpBasicDamageScale(a);if(basicScale!==1)amount=Math.floor(amount*basicScale);
   if(d.oath){const oath=d.oath;delete d.oath;if(oath.actorId===t.id&&a.actions<oath.expires)amount=Math.floor(amount*(1-oath.percent/100));}
   if(buff.standfast){const ward=buff.standfast;delete buff.standfast;if(living(ward.actor)&&ward.actor.actions<ward.expires){const saved=Math.min(ward.budget,Math.floor(amount*ward.percent/100));amount-=saved;send(ward.actor,ward.skill,'BUFF',t,{effect:'STAND_FAST_CONSUMED',amount:saved});}}

   amount=interceptDamage(a,t,amount);
   if(buff.parry&&a.row==='FRONT'&&a.attackStyle==='MELEE'&&!a.counterImmune){const parry=buff.parry;delete buff.parry;amount=Math.floor(amount*(1-parry.percent/100));state(t).riposte={skill:parry.skill,target:a};}
   return amount;
  },
  onDamage(t,result){if(result.hpDamage+result.absorbed>0)state(t).hits++;const b=table(buffs,t);if(b.mercBarrier)b.mercBarrier=Math.max(0,b.mercBarrier-result.absorbed);},
  afterBasic(a,t,hit,{additional=false}={}){if(hit&&!additional){if(a.isMercenary&&state(a).guardBasicAction!==a.actions)state(a).energy=Math.min(a.combat.energyMax,state(a).energy+a.combat.energyPerBasic);if(!sovereign(a)){const d=table(debuffs,a);d.offender||={};for(const enemy of enemies(a).filter(e=>e.isMercenary&&e.skills?.some(s=>s.mechanic==='REPEAT_OFFENDER_RESTRAINT')))d.offender[enemy.id]=Math.min(10,(d.offender[enemy.id]||0)+1);}}
   if(hit&&!additional){const d=table(debuffs,a),thorn=d.thorn;if(thorn){delete d.thorn;if(living(thorn.actor)&&living(a)&&a.actions<thorn.expires)effect(thorn.actor,thorn.skill,a,thorn.damage,'DOT');}}
   const r=state(t).riposte;delete state(t).riposte;if(r&&living(t)&&living(r.target))strike(t,r.skill,r.target,1,'RIPOSTE',{followup:true});
  },cleanseOne(target){
    const d=debuffs.get(target.id);
    if(!d)return null;
    for(const key of ['poison','rift','thorn','oath','armor','veil','restraint']){
      if(!d[key])continue;
      if(key==='armor')target.defense=d[key].original;
      delete d[key];return key;
    }
    return null;
  },cleanse,cancel,state,buffs,debuffs,
 };
}
