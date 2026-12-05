import {SEORYEONG_COMBAT,isSeoryeong,seoryeongActionCredit} from '../shared/mercenary-seoryeong-v1.mjs';
import {AWAKENED_PRIME_COMBAT,isAwakenedPrime,primeFamilyActionCredit} from '../shared/mercenary-awakened-prime-v1.mjs';
import {isJoksin,JOKSIN_COMBAT,joksinActionCredit} from '../shared/mercenary-joksin-v1.mjs';
import {isOdin,odinActionCredit} from '../shared/mercenary-odin-v1.mjs';
import {RANKS as accountRanks} from '../shared/account-ranks-v1.mjs';
import {isSerka,SERKA_COMBAT,serkaActionCredit} from '../shared/mercenary-serka-v1.mjs';
import {HIDEOUT_DEFENSES,HIDEOUT_TURRET_COMBAT} from '../shared/hideout-defense-v1.mjs';
import {isLightningSaint,SAINT_COMBAT,saintActionCredit} from '../shared/mercenary-lightning-saint-v1.mjs';
import { mercenaryVehicleSupport } from '../shared/mercenary-vehicle-support-v1.mjs';
import {ryujinIncomingDamage,ryujinActionCredit} from '../shared/mercenary-ryujin-v1.mjs';
import {isAstra,ASTRA_COMBAT,astraActionCredit} from '../shared/mercenary-astra-v1.mjs';
import {CITADEL_ENEMY_CAPACITY} from '../shared/cooperative-battleground-v1.mjs';
import {applySeasonFighterBonus} from '../shared/season-s1-combat.mjs';
import {jinJokroIncomingDamage,jinJokroActionCredit} from '../shared/mercenary-jin-jokro-v1.mjs';
import {heliosKingIncomingDamage,heliosKingActionCredit} from '../shared/mercenary-helios-king-v1.mjs';
import {hakuyaIncomingDamage,hakuyaActionCredit} from '../shared/mercenary-hakuya-v1.mjs';
import {HEUKMU_APOCALYPSE,isHeukmu,heukmuIncomingDamage,heukmuActionCredit} from '../shared/mercenary-heukmu-v1.mjs';
import {liveExpansionIcon} from '../shared/icon-expansion-v1.mjs';
import {ICON_EXPANSION_ART} from '../shared/icon-expansion-art-v1.mjs';
import {validatedIconSupremacy} from '../shared/icon-supremacy-v1.mjs';
import {kamishiroIncomingDamage,kamishiroActionCredit} from '../shared/mercenary-kamishiro-v1.mjs';
import {companionSnapshotRows} from '../shared/companion-battle-snapshot-v1.mjs';
import {cardguIncomingDamage,cardguActionCredit} from '../shared/mercenary-cardgu-v1.mjs';
import {revanIncomingDamage,revanActionCredit} from '../shared/mercenary-revan-v1.mjs';
import {awakenedOmegaIncomingDamage} from '../shared/mercenary-awakened-omega-v1.mjs';
import {isBlueGear} from '../shared/mercenary-blue-gear-v1.mjs';
import {RAZAK_COMBAT,razakIncomingDamage,razakActionCredit} from '../shared/mercenary-razak-v1.mjs';
import {eunseolIncomingDamage,eunseolActionCredit} from '../shared/mercenary-eunseol-v1.mjs';
import {generalJokIncomingDamage,generalJokActionCredit} from '../shared/mercenary-general-jok-v1.mjs';
import {primeIncomingDamage} from '../shared/mercenary-prime-requiem-v1.mjs';
import {zeroIncomingDamage,zeroActionCredit} from '../shared/mercenary-zero-v1.mjs';
import {leonelIncomingDamage,leonelActionCredit} from '../shared/mercenary-leonel-v1.mjs';
import {jokroIncomingDamage,jokroActionCredit} from '../shared/mercenary-jokro-v1.mjs';
import {avatarPoweredCard,avatarScaledPower,avatarPowerScale} from '../shared/avatar-power-v1.mjs';
import {mercenaryGrowthIncomingDamage,applyMercenaryGrowthMatchups,mercenaryGrowthActionCredit,mercenaryGrowthBasicCapScale,mercenaryGrowthKeepsNaturalGauge} from '../shared/mercenary-growth-review-v2.mjs';
import {mercenaryRankBasicCapScale} from '../shared/mercenary-rank-growth-v1.mjs';
import {shiranuiIncomingDamage,shiranuiActionCredit} from '../shared/mercenary-shiranui-v1.mjs';
import {PVP_POWER_BALANCE,pvpPowerEnabled,PVP_POWER_BALANCE_REVIEW,applyPvpPowerBalance,pvpPowerDamageMultiplier} from '../shared/pvp-power-balance-v1.mjs';
import {Z_BODY_AREA_RELEASE_ENABLED,Z_BODY_AREA_REVIEW,isZBodyAreaActor,createBattleSuitCombatSchedule} from '../shared/z-body-area-skill.mjs';
import {X_BODY_AREA_RELEASE_ENABLED,X_BODY_AREA_REVIEW,isXBodyAreaActor} from '../shared/x-body-area-skill.mjs';
import {OVERLORD_RELEASE_ENABLED,isOverlordAreaActor} from '../shared/overlord-suit-v1.mjs';
import {ZS_BODY,ZS_AREA_SKILL,ZS_AEGIS,isZsSuit,isZsActor,zsVolleyImpactMs} from '../shared/zs-body-v1.mjs';
import {SX_RELEASE_ENABLED,SX_ATTACK_SPEED,isSxSuit,isSxAreaActor} from '../shared/sx-suit-v1.mjs';
import {battleSuitIntrinsicDamage} from '../shared/z-body-area-skill.mjs';
import {buildApocalypseLegion,blockZsAreaHit,castApocalypseAction,apocalypseSealed,apocalypseCursed,clearApocalypseStatus,finishApocalypseAction} from './_apocalypse_legion.js';
import {APOCALYPSE_KNIGHTS} from '../shared/apocalypse-knights-v1.mjs';
import {SKILL_CHIP_RUNTIME_ENABLED,SKILL_CHIP_CLOCK,normalizeSkillChipCodes,skillChipDamage,splitSkillChipDamage,skillChipCombatEventMs} from '../shared/battle-suit-skill-chips.mjs';
import {mercenaryAdvancementCombat} from './_mercenary_advancement_combat.js';
import {buildMercenaryFighter,mercenaryCombat,mercenaryTurnCadence,mercenaryBaseActionCredit,independentMercenaryTurnCadence} from './_mercenary_combat.js';
import {MAGIC_SEASON2_REVIEW} from '../shared/magic-season2-v1.mjs';
import {COMPANION_PREPARATION_REVIEW,COMPANION_RELEASE,validatePreparedMercenaries} from '../shared/companion-loadout-v2.mjs';
import {applyPetOpeningBuff} from '../shared/companion-opening-v1.mjs';
import {createMagicSeason2Runtime} from './_magic_season2.js';
import {applyMercenaryCombatLink,mercenaryEffectiveAttack,mercenaryDamageCapHp} from '../shared/mercenary-combat-link-v2103.mjs';
import {ssRearPvePriorityTargets} from '../shared/mercenary-ss-rear-pve-v1.mjs';
import {validateDuoDeck} from '../shared/ranked-duo-v1.mjs';
import {sustainedEncounterPlan} from './_sustained_encounter.js';
import {castLegionRegionAction,legionIncomingMultiplier} from './_legion_region_combat.js';
import {applyPveEquipmentGrowth,equipmentHitMultiplier,equipmentAfterBasic} from '../shared/equipment-combat-growth-v1.mjs';
import {equipmentGuardMultiplier} from '../shared/equipment-defense-v1.mjs';
import {cooperativeEffects,applyCooperativeEffect} from './_cooperative_effects.js';
import {cooperativeCombatGroupMs} from '../shared/cooperative-combat-clock-v3.mjs';
import {createCoopTraitRuntime} from './_cooperative_traits.js';
import {PVP_SPEED_REFORM,PVP_GUARD_SHIELD_CURVE,isPvpSpeedCard,speedComboPlan,speedComboSnapshots} from '../shared/pvp-speed-reform-v1.mjs';
import {validatedIconSnapshot,iconDefinition,iconHealingAmount} from '../shared/icon-roles-v1.mjs';
import {createIconCombatRuntime} from './_icon_combat.js';
import {ICON_TECHNIQUE_PREPARATION} from '../shared/icon-techniques-v1.mjs';
import {createIconTechniqueRuntime} from './_icon_technique_combat.js';
import {ICON_SUPREMACY,iconStatFloor} from '../shared/icon-supremacy-v1.mjs';
import {iconEnhancementLevel,iconEnhancementMultiplier} from '../shared/icon-enhancement-v1.mjs';
import {valterIncomingDamage,valterActionCredit} from '../shared/mercenary-valter-v1.mjs';
import {kaironIncomingDamage,kaironActionCredit} from '../shared/mercenary-kairon-v1.mjs';
import {jinmuIncomingDamage,jinmuActionCredit} from '../shared/mercenary-jinmu-v1.mjs';
import {heliosIncomingDamage,heliosActionCredit} from '../shared/mercenary-helios-v1.mjs';
import {halloweenIncomingDamage} from '../shared/mercenary-halloween-combat-v1.mjs';

// =====================================================================
// V1936: 계열 개편 (S1)
//
// 왜 이렇게 바꾸는가 — 스탯을 계열마다 **완전히 똑같이** 맞춰놓고 재봐도
//   계열별 승률이 55 / 73 / 91 / 94 로 갈렸다(균형형 5장 상대, 1장 섞기).
//   즉 격차는 스탯이 아니라 **능력의 성격**에서 나온다.
//   방어형 무료 부활, 생명형 무한 회복처럼 **총량 제한이 없는 능력**은
//   수치를 아무리 깎아도 다른 계열이 따라올 수 없었다(레버 30개 측정, 전부 3%p 미만).
//
// 그래서 수치가 아니라 **무한 자원을 유한 자원으로** 바꾼다.
//   방어형: 무료 부활 삭제 → 소모되는 팀 방벽. 반격도 방벽이 남아 있을 때만.
//   생명형: 무료 부활 삭제 → 전투당 회복 총량. 대신 1회 회복량은 상향.
//   속도형: 행동 속도 상향 + 방벽에 추가 피해(방벽을 벗기는 역할).
//   공격형: 관통·마무리 상향 + 적 부활 1회 봉인.
//   신규: 계열 종류 수에 따른 편성 보너스(몰빵보다 섞는 쪽이 유리하도록).
//
// 결과(계열 카드 2장 + 균형형 3장 덱끼리): 계열 간 격차 65%p → 20%p
//   공격 40 / 방어 49 / 속도 46 / 생명 60
// 조합 리그(5장 조합 56개): 경쟁밴드 11 → 15, 상위10 평균 계열 수 2.9 → 3.1
//
// 재현·재조정: tools/balance-harness-v1903/  (bfinal.mjs, s1FINAL.mjs, B-FINAL.json)
// =====================================================================
const S1 = {
  // 계열 능력
  guardShieldPercent: 0.40,      // 방어형: 팀 방벽 = 방어형 최대HP x 이 값 (장수 체감)
  guardShieldCurve: [1, 0.6, 0.35, 0.2, 0.12],
  counterNeedsShield: true,      // 반격은 방벽이 남아 있을 때만
  counterChance: 0.20,
  counterChanceBreached: 0.10,
  counterMultiplier: 0.60,
  counterMultiplierBreached: 0.49,
  healPoolPercent: 0.65,         // 생명형: 팀 회복 총량 = 생명형 최대HP x 이 값
  healPoolCurve: [1, 0.6, 0.35, 0.2, 0.12],
  regenPercent: 0.07,            // 지속 회복 (총량에서 차감)
  regenSuddenDeathScale: 0.5,    // 연장전에도 절반은 유지 (기존: 완전 차단)
  emergencyHealPercent: 0.30,
  speedShieldBonus: 1.00,        // 속도형: 방벽에 추가 피해 (실드 상대로만)
  speedChaseGauge: 70,           // 속도형: 처치 시 게이지 회복
  speedChaseUses: 3,
  attackSealRevive: 1,           // 공격형: 상대 팀 부활 1회 봉인
  attackChainGauge: 45,          // 공격형: 처치 시 게이지 회복
  attackChainUses: 2,
  // 편성
  varietyBonus: [0, 0, 0.04, 0.09, 0.15],   // 계열 종류 수 -> 팀 전체 공격력·최대HP 가산
  typeStackCurve: [1, 0.72, 0.45, 0.28, 0.28], // 같은 계열 k번째의 프로필 편차 감쇠
  healerDuplicatePenalty: [0, 0, 35, 55, 68, 78],
  singleHealerCurve: [0.7, 0.4, 0.25, 0.15, 0.1], // 힐러 장수별 오라 배율 (기존: 1장에서만 100%)
  // 피해 모델
  damageCapPercent: 0.60,        // 기존 0.46. 공격력 11만 이상에서만 걸리던 상한을 완화
  defenseDenomK: 0.9,            // 방어 감소 분모 = 공격자 공격력 x 이 값 (기존: 상수 600 = 사실상 고정 65%)
  defenseCapPercent: 0.65,
  speedBaseK: 0.012,             // 행동 빈도 격차 압축용 기저값
  executePvpMultiplier: 1.30,    // 기존 1.10
  attackPenetrationPvp: 0.42,    // 기존 0.30
  // PVE 보정: 부활을 없앤 만큼 PVE 생존력이 떨어진다(보스전 생존 3.0장 -> 1.2장 측정).
  //   PVP 밸런스를 건드리지 않고 PVE 에서만 방벽·회복 총량을 키워 종전 체감을 복원한다.
  pveShieldScale: 2.6,
  pveHealPoolScale: 2.4,
};
const S1_TYPE_KEYS = ['ATTACK', 'DEFENSE', 'SPEED', 'HP'];

// V1937: 전술 전직은 서버가 검증해 카드에 주입한 상태만 소비한다.
// 엔진은 수치를 하드코딩하지 않고 `modifiers` 계약을 적용하므로 서버 설정과
// 밸런스 하네스가 단일 수치 기준이 된다. 계열과 전직 코드가 어긋난 입력은 무시한다.
const UNIQUE_ADVANCEMENT_CLASS_BY_TYPE = Object.freeze({
  ATTACK: 'SHATTER',
  DEFENSE: 'RIPOSTE',
  SPEED: 'AFTERIMAGE',
  HP: 'IMMORTAL',
});

function normalizeUniqueAdvancement(card = {}, type = 'NONE') {
  const raw = card?.uniqueAdvancement || card?.unique_advancement || null;
  if (!raw || raw.active !== true) return null;
  const classCode = String(raw.classCode || raw.class_code || '').trim().toUpperCase();
  const dominantType = String(raw.dominantType || raw.dominant_type || type || '').trim().toUpperCase();
  if (!classCode || classCode !== UNIQUE_ADVANCEMENT_CLASS_BY_TYPE[type] || dominantType !== type) return null;
  const input = raw.modifiers && typeof raw.modifiers === 'object' ? raw.modifiers : {};
  const modifier = (key, min, max) => clamp(input[key] ?? 0, min, max);
  return {
    active: true,
    classCode,
    dominantType,
    configVersion: String(raw.configVersion || raw.config_version || ''),
    modifiers: {
      criticalChancePoints: modifier('criticalChancePoints', 0, 25),
      penetrationPoints: modifier('penetrationPoints', 0, 50),
      openingGaugePoints: modifier('openingGaugePoints', 0, 60),
      dodgeChancePoints: modifier('dodgeChancePoints', 0, 20),
      dodgeCapPoints: modifier('dodgeCapPoints', 0, 20),
      counterChancePoints: modifier('counterChancePoints', 0, 35),
      counterMultiplierPoints: modifier('counterMultiplierPoints', 0, 35),
      unshieldedCounterChancePoints: modifier('unshieldedCounterChancePoints', 0, 35),
      maxHpPercent: modifier('maxHpPercent', -35, 35),
      damageDealtPercent: modifier('damageDealtPercent', -35, 35),
      damageCapPoints: modifier('damageCapPoints', 0, 25),
      lastStandHealPoolPercent: modifier('lastStandHealPoolPercent', 0, 35),
      sealedLastStandHealPoolPercent: modifier('sealedLastStandHealPoolPercent', 0, 25),
      healPoolBonusPercent: modifier('healPoolBonusPercent', 0, 50),
    },
  };
}

// V1936: 계열은 균형형(NONE)에서 한 칸만 특화한다.
//   ⚠ 공격형은 `공격력↑ HP↓` 가 아니라 `공격력↑ 방어↓` 다.
//     이 엔진에서 HP 가 공격력보다 값어치가 크다(딜은 감소율·상한에 막히고 HP 는 안 막힌다).
//     HP 를 깎으면 공격형이 오히려 더 약해진다(측정 확인).
//   ⚠ 생명형 HP 특화는 +0.03 까지만. +0.07 로 주면 혼자 66% 로 튄다.
const STAT_PROFILES = {
  ATTACK:  { hp: 0.400, attack: 0.350, defense: 0.110, speed: 0.140, label: '공격형' },
  DEFENSE: { hp: 0.400, attack: 0.210, defense: 0.250, speed: 0.140, label: '방어형' },
  HP:      { hp: 0.430, attack: 0.280, defense: 0.180, speed: 0.110, label: '생명형' },
  SPEED:   { hp: 0.400, attack: 0.195, defense: 0.180, speed: 0.225, label: '속도형' },
  NONE:    { hp: 0.400, attack: 0.280, defense: 0.180, speed: 0.140, label: '균형형' }
};

const MAGIC_V2_PREVIEW_EXAMPLES = [
  { code:'V2_OPENING_ATTACK', name:'선봉의 마력검', enhancementLevel:3, imageUrl:'assets/ui/magic-cards/opening-attack-768-v1500.webp', effectType:'OPENING_ATTACK', effectValue:18, triggerChance:15, maxActivations:1 },
  { code:'V2_GUARD_BARRIER', name:'성역의 수호결계', enhancementLevel:5, imageUrl:'assets/ui/magic-cards/guard-barrier-768-v1500.webp', effectType:'GUARD_BARRIER', effectValue:20, triggerChance:25, maxActivations:1 },
  { code:'V2_LIFE_AMPLIFY', name:'생명의 근원', enhancementLevel:4, imageUrl:'assets/ui/magic-cards/life-amplify-768-v1500.webp', effectType:'LIFE_AMPLIFY', effectValue:16, triggerChance:20, maxActivations:1 },
  { code:'V2_CRISIS_HEAL', name:'긴급 치유의 빛', enhancementLevel:6, imageUrl:'assets/ui/magic-cards/crisis-heal-768-v1500.webp', effectType:'CRISIS_HEAL', effectValue:28, triggerChance:30, maxActivations:2 },
  { code:'V2_FOLLOWUP_HASTE', name:'질풍의 연계', enhancementLevel:7, imageUrl:'assets/ui/magic-cards/followup-haste-768-v1500.webp', effectType:'FOLLOWUP_HASTE', effectValue:22, triggerChance:35, maxActivations:2 },
  { code:'V2_PUNISH_TRAP', name:'응징의 마법진', enhancementLevel:3, imageUrl:'assets/ui/magic-cards/punish-trap-768-v1500.webp', effectType:'PUNISH_TRAP', effectValue:14, triggerChance:15, maxActivations:2 },
  { code:'V2_ARCANE_COUNTER', name:'비전 반격', enhancementLevel:5, imageUrl:'assets/ui/magic-cards/arcane-counter-768-v1500.webp', effectType:'ARCANE_COUNTER', effectValue:16, triggerChance:25, maxActivations:2 },
  { code:'V2_ARCANE_SEAL', name:'봉인의 칙령', enhancementLevel:6, imageUrl:'assets/ui/magic-cards/arcane-seal-768-v1665.webp', effectType:'ARCANE_SEAL', effectValue:1, triggerChance:30, maxActivations:2 },
  { code:'V2_DOOM_MARK', name:'파멸의 낙인', enhancementLevel:7, imageUrl:'assets/ui/magic-cards/doom-mark-768-v1665.webp', effectType:'DOOM_MARK', effectValue:18, triggerChance:35, maxActivations:3 },
  { code:'V2_SHIELD_SIPHON', name:'강탈의 성배', enhancementLevel:4, imageUrl:'assets/ui/magic-cards/shield-siphon-768-v1665.webp', effectType:'SHIELD_SIPHON', effectValue:15, triggerChance:20, maxActivations:2 },
  { code:'V2_TIME_DISTORTION', name:'시간의 족쇄', enhancementLevel:8, imageUrl:'assets/ui/magic-cards/time-distortion-768-v1665.webp', effectType:'TIME_DISTORTION', effectValue:30, triggerChance:40, maxActivations:2 },
  { code:'V2_PHOENIX_REVIVE', name:'불사조의 계약', enhancementLevel:9, imageUrl:'assets/ui/magic-cards/phoenix-revive-768-v1665.webp', effectType:'PHOENIX_REVIVE', effectValue:22, triggerChance:50, maxActivations:1 },
  { code:'V2_PURIFY_LIGHT', name:'정화의 성광', enhancementLevel:5, imageUrl:'assets/ui/magic-cards/purify-light-768-v1665.webp', effectType:'PURIFY_LIGHT', effectValue:12, triggerChance:25, maxActivations:2 },
  { code:'V2_CHAIN_ECHO', name:'연쇄의 잔영', enhancementLevel:7, imageUrl:'assets/ui/magic-cards/chain-echo-768-v1665.webp', effectType:'CHAIN_ECHO', effectValue:45, triggerChance:35, maxActivations:2 }
];

async function magicV2PreviewExamples(env) {
  const codes = MAGIC_V2_PREVIEW_EXAMPLES.map(card => card.code);
  const placeholders = codes.map(() => '?').join(',');
  let rows = [];
  try {
    rows = (await env.DB.prepare(`SELECT id,code,name,image_url,effect_type,effect_value,max_activations FROM magic_cards WHERE code IN (${placeholders})`).bind(...codes).all()).results || [];
  } catch (error) {
    console.warn('magic V2 preview examples unavailable', error);
  }
  const byCode = new Map(rows.map(row => [String(row.code), row]));
  return MAGIC_V2_PREVIEW_EXAMPLES.map((fallback, index) => {
    const row = byCode.get(fallback.code);
    return {
      ...fallback,
      id: Number(row?.id || -(index + 1)),
      name: String(row?.name || fallback.name),
      enhancementLevel: Number(fallback.enhancementLevel||0),
      imageUrl: String(row?.image_url || fallback.imageUrl),
      effectType: String(row?.effect_type || fallback.effectType).toUpperCase(),
      effectValue: Number(row?.effect_value ?? fallback.effectValue),
      triggerChance: Number(fallback.triggerChance),
      maxActivations: Math.max(1, Number(row?.max_activations ?? fallback.maxActivations)),
      registered: Boolean(row?.id)
    };
  });
}

function clamp(value, min, max) {
  const n = Number(value);
  return Math.max(min, Math.min(max, Number.isFinite(n) ? n : min));
}

function int(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n) : fallback;
}

function hashSeed(input = '') {
  let hash = 2166136261 >>> 0;
  for (const ch of String(input)) {
    hash ^= ch.charCodeAt(0);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash || 0x9e3779b9;
}

function seededRandom(seed) {
  let state = Number(seed) >>> 0;
  return () => {
    state += 0x6D2B79F5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalizeType(card = {}, uniqueAbility = null) {
  // 기존 고유효과 공개 스위치와 무관하게, 서버 DB가 주입한 완료 전직은
  // 저장 dominant/class 조합 자체가 타입 권위다. _magic에서 클라이언트
  // uniqueAdvancement를 먼저 제거하므로 라이브 전투에서 임의 입력은 닿지 않는다.
  const advancement = card?.uniqueAdvancement || card?.unique_advancement || null;
  const advancementType = String(advancement?.dominantType || advancement?.dominant_type || '').trim().toUpperCase();
  const advancementClass = String(advancement?.classCode || advancement?.class_code || '').trim().toUpperCase();
  if (advancement?.active === true && UNIQUE_ADVANCEMENT_CLASS_BY_TYPE[advancementType] === advancementClass) return advancementType;
  const dominant = String(uniqueAbility?.dominantType || '').trim().toUpperCase();
  if (STAT_PROFILES[dominant]) return dominant;
  const raw = String(card.power_type ?? card.powerType ?? '').trim().toUpperCase();
  if (raw === 'HEALTH' || raw === 'LIFE') return 'HP';
  return STAT_PROFILES[raw] ? raw : 'NONE';
}

function uniquePercent(effect, key) {
  return clamp(effect?.[key] ?? 0, -90, key === 'speedPercent' ? 300 : 500);
}

// V1936: 같은 계열을 쌓을수록 프로필 편차를 균형형 쪽으로 감쇠시킨다.
//   능력은 별도 총량제로 막고, 스탯은 여기서 체감시킨다.
export function applyTypeStacking(cards = []) {
  const curve = S1.typeStackCurve;
  if (!Array.isArray(curve) || !curve.length) return cards;
  const seen = Object.create(null);
  return cards.map(card => {
    const key = normalizeType(card, card?.uniqueAbility || null);
    if (!S1_TYPE_KEYS.includes(key)) return card;
    seen[key] = (seen[key] || 0) + 1;
    return { ...card, typeStackFactor: curve[Math.min(curve.length - 1, seen[key] - 1)] };
  });
}

export function distributeEquipment(cards = [], equipmentBonus = 0, wornGearPower = equipmentBonus) {
  // ICON growth must not move equipment (and thus speed) between party slots.
  const weight=card=>Math.max(0,Number(card.power||0)-(String(card.rarity??card.grade??'').toUpperCase()==='ICON'?(liveExpansionIcon(card)?.basePower||180000)*.2*iconEnhancementLevel(card.iconRole?.enhancementLevel??card.iconExpansion?.enhancementLevel??card.breakthrough_level??card.breakthroughLevel):0));
  const total = cards.reduce((sum, card) => sum + weight(card), 0);
  let assigned = 0, assignedNonGear = 0;
  const nonGear=Math.max(0,equipmentBonus-wornGearPower);
  return cards.map((card, index) => {
    const last=index===cards.length-1,cardWeight=weight(card);
    const share=last?Math.max(0,Math.round(equipmentBonus-assigned)):Math.max(0,Math.floor(Number(equipmentBonus||0)*cardWeight/Math.max(1,total)));
    const nonGearShare=last?Math.max(0,Math.round(nonGear-assignedNonGear)):Math.floor(nonGear*cardWeight/Math.max(1,total));
    assigned += share;
    assignedNonGear+=nonGearShare;
    return { ...card, ...(nonGearShare?{nonGearShare}:{}), equipmentShare: share, effectivePower: Math.max(1, Math.round(Number(card.power || 0) + share)) };
  });
}

// Account support stays fixed for each PvE slot when another card is enhanced.
export function distributePveEquipment(cards = [], equipmentBonus = 0, wornGearPower = equipmentBonus) {
  const rawBonus = Number(equipmentBonus);
  const bonus = Number.isFinite(rawBonus) ? Math.max(0, Math.round(rawBonus)) : 0;
  const share = Math.floor(bonus / Math.max(1, cards.length));
  const nonGear=Math.max(0,Math.round(bonus-wornGearPower)),nonGearPerCard=Math.floor(nonGear/Math.max(1,cards.length));
  return cards.map((card, index) => {
    const equipmentShare = index === cards.length - 1 ? bonus - share * index : share;
    const nonGearShare=index===cards.length-1?nonGear-nonGearPerCard*index:nonGearPerCard;
    return { ...card, ...(nonGearShare?{nonGearShare}:{}), equipmentShare, effectivePower: Math.max(1, Math.round(Number(card.power || 0) + equipmentShare)) };
  });
}

export function buildFighter(card, index, side, uniqueAbility = null, battleMode = 'PVP') {
  const iconRole=validatedIconSnapshot(card),iconDef=iconRole?iconDefinition(card):null;
  const expansion=String(card.rarity??card.grade??'').toUpperCase()==='ICON'?liveExpansionIcon(card):null;
  const isIcon=Boolean(iconRole||expansion),statScale=expansion?expansion.statMultiplier:1;
  if(isIcon)uniqueAbility=null;
  const type = isIcon?'NONE':normalizeType(card, uniqueAbility);
  const uniqueAdvancement = normalizeUniqueAdvancement(card, type);
  const advancementModifiers = uniqueAdvancement?.modifiers || {};
  const baseProfile = STAT_PROFILES[type];
  const stackFactor = Number(card.typeStackFactor ?? 1);
  const neutral = STAT_PROFILES.NONE;
  const profile = stackFactor >= 1 ? baseProfile : {
    hp:      neutral.hp      + (baseProfile.hp      - neutral.hp)      * stackFactor,
    attack:  neutral.attack  + (baseProfile.attack  - neutral.attack)  * stackFactor,
    defense: neutral.defense + (baseProfile.defense - neutral.defense) * stackFactor,
    speed:   neutral.speed   + (baseProfile.speed   - neutral.speed)   * stackFactor,
    label:   baseProfile.label
  };
  const superiority=iconRole?.supremacy||(expansion?validatedIconSupremacy(card.iconExpansion?.supremacy):null);
  const iconLevel=isIcon?iconEnhancementLevel(iconRole?.enhancementLevel??card.iconExpansion?.enhancementLevel??card.breakthrough_level??card.breakthroughLevel):0;
  const iconGrowth=iconEnhancementMultiplier(iconLevel);
  const power = Math.max(1, Number(card.effectivePower || card.power || 1),superiority?Math.ceil(superiority.power*ICON_SUPREMACY.margin*iconGrowth)+Number(card.equipmentShare||0):0);
  const speedPower=isIcon?Math.max(1,Number(card.effectivePower||card.power||1)-(expansion?.basePower||180000)*.2*iconLevel,superiority?Math.ceil(superiority.power*ICON_SUPREMACY.margin)+Number(card.equipmentShare||0):0):power;
  const mode = String(battleMode || 'PVP').toUpperCase();
  const attackRoleMultiplier = type === 'ATTACK' ? (mode === 'PVE' ? 1.15 : 1.05) : 1;
  const defenseRoleMultiplier = type === 'DEFENSE' ? (mode === 'PVE' ? 1.15 : 1.10) : 1;
  const attackPct = uniquePercent(uniqueAbility, 'attackPercent') * attackRoleMultiplier;
  const defensePct = uniquePercent(uniqueAbility, 'defensePercent') * defenseRoleMultiplier;
  const hpPct = uniquePercent(uniqueAbility, 'hpPercent');
  const speedPct = uniquePercent(uniqueAbility, 'speedPercent');

  // V1812: 전투가 100~270턴까지 늘어져 한 판에 최대 2분 30초가 걸렸다.
  //   HP 를 양쪽 같은 비율로 낮춰 턴 수를 줄인다 (4.25 → 2.34, ×0.55).
  // V1813-fix: HP 축소는 PVE 에서만 적용한다.
  //   PVP 는 100행동에 연장전(회복 봉쇄·피해 증폭)이 걸리는 구조다. 전투가
  //   짧아지면 연장전에 도달하지 못해 상성이 뒤집힌다. 실측: 실전형 미러의
  //   연장전 발생률 98%→1%, 생명형 vs 방어형 승률 93%→56%.
  //   랭크전·영토전은 경쟁 콘텐츠라 예고 없이 상성이 바뀌면 안 된다.
  //   PVE 만 줄이면 PVP 는 승률·턴수·연장전 발생률이 전부 그대로다(편차 0%p).
  // V1902: PVP 도 짧게 한다. 단 연장전(suddenDeathAfter) 임계값을 같은 비율로
  //   옮기지 않으면 v1813 에서 확인된 대로 상성이 통째로 뒤집힌다.
  //   HP 4.25→2.6 (×0.612) 에 맞춰 연장전 100→64, 행동상한 130→83 으로 같이 내렸다.
  //   측정 결과 연장전 발생률과 매치업 승률이 전부 그대로 유지된다.
  const hpScale = mode === 'PVE' ? 2.34 : 2.6;
  const highestRank=accountRanks.at(-1);
  const rankHp=mode==='PVE'&&side==='A'?clamp(card.accountRankBonus?.hpBp||0,0,highestRank.hpBp):0;
  const rankAttack=mode==='PVE'&&side==='A'?clamp(card.accountRankBonus?.attackBp||0,0,highestRank.attackBp):0;
  const share=Number(card.equipmentShare||0),nonGearShare=Number(card.nonGearShare||0);
  const floor=(key,included=share)=>iconStatFloor(superiority,mode,key,included,iconDef?.role,iconLevel);
  const hpAt=(power,included)=>Math.ceil(statScale*Math.max(100, Math.round(power * profile.hp * hpScale * (1 + hpPct / 100) * (1 + Number(advancementModifiers.maxHpPercent || 0) / 100) * (1 + rankHp / 10000)),Math.ceil(floor('maxHp',included)*(1+rankHp/10000))));
  const attackAt=(power,included)=>Math.ceil(statScale*Math.max(10, Math.round(power * profile.attack * 1.05 * (1 + attackPct / 100) * (1 + rankAttack / 10000)),Math.ceil(floor('attack',included)*(1+rankAttack/10000))));
  const maxHp=hpAt(power,share),attack=attackAt(power,share);
  const withoutGear=Math.max(1,power-share+nonGearShare);
  const defense = Math.ceil(statScale*Math.max(1, Math.round(power * profile.defense * 0.85 * (1 + defensePct / 100)),floor('defense')));
  // V1936: 기저값을 더해 행동 빈도 격차를 압축한다(속도형 1.6배 -> 1.2배).
  const speed = Math.ceil(statScale*Math.max(35, Math.round((70 + speedPower * S1.speedBaseK + speedPower * profile.speed * 0.10) * (1 + speedPct / 100)),floor('speed')));
  const shieldFloor = mode === 'PVE' ? 0.22 : 0.18;
  const shieldCap = mode === 'PVE' ? 0.38 : 0.32;
  // V1830 호송작전은 구간 사이 카드 체력을 계승한다. 값이 없는 기존 PVE/PVP는
  // 100%로 유지되므로 전투 밸런스와 판정에는 영향이 없다.
  const startingHpPercent = clamp(card.startingHpPercent ?? card.hpPercent ?? 100, 0, 100);
  const startingHp = startingHpPercent <= 0 ? 0 : Math.max(1, Math.round(maxHp * startingHpPercent / 100));
  const startingShield = startingHp > 0 && type === 'DEFENSE' ? Math.round(maxHp * clamp(shieldFloor + Math.max(0, defensePct) / 500, shieldFloor, shieldCap)) : 0;

  return {
    id: `${side}:${index}:${String(card.id)}`,
    cardId: String(card.id),
    side,
    slot: index,
    row: index < 2 ? 'FRONT' : 'BACK',
    ...(['MELEE','RANGED','CAST'].includes(card.attackStyle)?{attackStyle:card.attackStyle}:{}),
    ...(iconRole?{iconRole,iconRoleLabel:iconDef.label,attackStyle:iconDef.attackStyle}:{}),
    ...(expansion?{iconExpansion:{enabled:card.iconExpansion?.enabled!==false,code:expansion.code},attackStyle:'RANGED',projectVBattleArt:{scope:'BATTLE_ENGINE_ONLY',kind:'ICON_EXPANSION_SD',primaryUrl:'/'+expansion.sd,pngFallbackUrl:'/'+expansion.sd,scaleMultiplier:ICON_EXPANSION_ART[expansion.cardId].scaleMultiplier,footAnchor:ICON_EXPANSION_ART[expansion.cardId].footAnchor}}:{}),
    title: String(card.title || card.name || 'CARD'),
    memberName: String(card.name || card.member_name || ''),
    grade: String(card.rarity || card.grade || '').toUpperCase(),
    image: String(card.image || card.image_url || ''),
    focusX: clamp(card.focus_x ?? card.focusX ?? 50, 0, 100),
    focusY: clamp(card.focus_y ?? card.focusY ?? 50, 0, 100),
    breakthroughLevel: int(card.breakthrough_level ?? card.breakthroughLevel, 0),
    basePower: int(card.power, 0),
    equipmentShare: int(card.equipmentShare, 0),
    ...(share>0?{mercenaryLinkWithoutGear:{attack:attackAt(withoutGear,nonGearShare)/attack,maxHp:hpAt(withoutGear,nonGearShare)/maxHp}}:{}),
    power: int(power, 0),
    battleMode: mode,
    type,
    typeLabel: profile.label,
    uniqueAbility: uniqueAbility ? {
      effectName: String(uniqueAbility.effectName || profile.label),
      effectDescription: String(uniqueAbility.effectDescription || ''),
      attackPercent: attackPct,
      defensePercent: defensePct,
      hpPercent: hpPct,
      speedPercent: speedPct,
      dominantType: type
    } : null,
    uniqueAdvancement,
    maxHp,
    hp: startingHp,
    attack,
    defense,
    speed,
    shield: startingShield,
    maxShield: startingShield,
    // 시작 게이지 전직 보정은 경쟁전에서만 적용한다. PVE 행동 순서와 보스
    // 타임라인은 기존 게이트를 그대로 유지한다.
    gauge: Math.min(95, (type === 'SPEED' ? (mode === 'PVP' ? PVP_SPEED_REFORM.openingGauge : 30) : 0) + (mode === 'PVP' ? Number(advancementModifiers.openingGaugePoints || 0) : 0)),
    alive: startingHp > 0,
    emergencyUsed: false,
    survivalUsed: false,
    indomitableUsed: false,
    advancementLastStandUsed: false,
    huntStacks: 0,
    pvpTakedownUsed: false,
    speedUniqueSuppressed: false,
    defenseLineBreached: false,
    frontlineAnnounced: false,
    actions: 0,
    damageDealt: 0,
    healingDone: 0
  };
}

export function publicFighter(fighter) {
  const {
    emergencyUsed, survivalUsed, indomitableUsed, advancementLastStandUsed, pvpTakedownUsed, frontlineAnnounced, alive, actions, damageDealt, healingDone, mercenaryLinkWithoutGear, equipmentUnscaledPolish,
    ...card
  } = fighter;
  return card;
}

function alive(team) {
  return team.filter(card => card.alive && card.hp > 0);
}

function isBattleSuitSupport(card) {
  return card?.isBattleSuit === true || String(card?.actorKind || '').toUpperCase() === 'BATTLE_SUIT';
}

function targetableAlive(team) {
  return alive(team).filter(card => card.untargetable !== true && !isBattleSuitSupport(card));
}

function canonicalTeam(team) {
  return team.filter(card => !isBattleSuitSupport(card)&&!card.isIconSummon);
}

function targetPool(team) {
  const candidates = targetableAlive(team);
  const front = candidates.filter(card => card.row === 'FRONT');
  return front.length ? front : candidates;
}

function teamHpRatio(team) {
  const candidates = canonicalTeam(team);
  const current = candidates.reduce((sum, card) => sum + Math.max(0, card.hp) + Math.max(0, card.shield), 0);
  const maximum = candidates.reduce((sum, card) => sum + card.maxHp + card.maxShield, 0);
  return maximum > 0 ? current / maximum : 0;
}

// V1902: 전투 길이의 "천장"을 만드는 상수.
//
//   기존 피해는 전부 공격력 기반 고정값이라, 몬스터 전투력이 팀보다 높을수록
//   몬스터 HP 만 선형으로 커지고 플레이어 1타는 그대로였다. 그래서 전투 길이가
//   전투력 격차에 비례해 무한정 늘어났다(측정: 2배 보스 x 생명형 덱 = 125행동/54초).
//   HP 를 그냥 낮추면 짧은 전투까지 같이 짧아지고 보스도 같이 약해진다.
//
//   그래서 "한 대가 최소한 상대 최대체력의 N% 는 깎는다"는 비례 성분을 섞는다.
//   고정 피해가 이미 이 값보다 크면 아무 일도 일어나지 않으므로
//   빠른 전투(공격형 덱 / 약한 몬스터)는 그대로 두고 긴 전투만 잘린다.
//   1/0.016 = 62.5 → 플레이어 행동 약 63회가 전투 길이의 상한이 된다.
//
//   ⚠ 카드가 맞을 때는 적용하지 않는다(MONSTER 대상 한정).
//     PVP 와 호송작전 차량 판정은 이 하한이 걸리면 밸런스가 통째로 바뀐다.
const MONSTER_MIN_DAMAGE_PERCENT = 0.016;
// V1975: 아포칼립스 전용 — 하한 피해를 "덱 전투력 / 몬스터 기본 전투력" 에 비례시킨다.
//   측정: 하한 1.6% 가 PVE 플레이어 딜의 사실상 전부다(나이트메어 타격의 80~98%, 아포칼립스 100%).
//   그래서 아포칼립스는 덱 85만이든 800만이든 결과가 같았고(전부 0%), 승패는 연타·강제행동
//   칸에 의해서만 정해졌다. 나이트메어는 85만 덱도 전 보스 100% 승리라 "더 어렵다" 가 성립하지 않았다.
//   아포칼립스만 하한을 스케일링한다: floor = 1.6% × clamp(덱전투력/몬스터기본전투력 × gain).
//   gain 2.5 기준 전역 기본값(연타2/강제4)에서 몬스터 기본 200만 ≈ 덱 250만 필요, 잔존 HP 가
//   85만 84% → 120만 66% → 150만 50% → 200만 23% → 250만 0% 로 연속적으로 내려간다(성장 체감).
//   나이트메어·HELL·호송·공성은 isApocalypse 가 아니므로 단 1행동도 바뀌지 않는다(회귀 확인).
// V1990: 아포칼립스는 최종 난이도. 카드만으로는 필요 덱 ≈ 기본전투력 × 1.6+ 이고,
//   배틀슈트(기본전투력의 15%+ 전투력)가 있어야 ≈ ×1.0 에서 깨진다.
//   · 카드 하한 스케일 gain 2.5 → 1.7 (카드만의 문턱을 ×1.2 → ×1.6 으로).
//   · 마법카드가 아포 몬스터에 주는 효과(성배 강탈량·낙인 폭발·연쇄 메아리 등)는 1회당
//     "일반 타격 1회 하한" 을 넘지 못한다. 성배 5장으로 보호막 40% 를 통째로 벗기던 경로 차단.
//   · 배틀슈트 사격은 아포 보호막을 관통해 HP 에 직접 최대HP 비례 추가 피해를 준다.
//     "기본전투력 덱(카드 1장 = 기본/5, 균형형)의 게이지 1회전" 당 maxHp × APOCALYPSE_SUIT_PIERCE_CYCLE_PERCENT
//     × clamp(슈트전투력/기본전투력 ÷ 0.15, 0, 2) 만큼을, 독립 시계 간격에 비례해 발당으로 나눈다.
//     → 보스 티어(기본전투력)가 달라도 "덱 ≈ 기본 × 1.0 + 슈트 15%" 문턱이 같게 유지된다.
//     덱이 기본전투력보다 약하면 관통도 (덱/기본)² 로 줄여 약한 덱의 슈트 기여를 제한한다.
// V1990: 배틀슈트는 PVE 전용(랭크전·점령전·클랜전 미출전)이라 PVP 밸런스와 무관하다.
//   전용 화력 배율을 따로 둔다. 배율은 발당 피해를 몬스터 최소 피해 하한 적용 "뒤에" 곱한다.
//   앞에 곱하면 고전투력 몬스터에서 하한에 묶여 배율이 전혀 먹지 않는다(실측 확인).
// V2011: V1990 최종 산출값(일반 타격 + 아포칼립스 관통)을 각각 정수 반올림한 뒤 2배한다.
//   기존 배율을 2→4로 단순 교체하면 아포칼립스 덱 게이트 구간이 정확히 2배가 되지 않으므로,
//   이전 계산식과 신규 최종 배율을 분리해 모든 PVE 구간에서 현재 대비 정확한 2배를 보장한다.
// V2012: V2011 라이브값을 다시 2배 상향한다. V1990 산출값 기준 누적 최종 배율은 4다.
// V2063 (2026-09-07): 현재 일반 사격·스킬칩 피해를 각각 3배 상향한다.
//   스킬칩도 이 배율이 적용된 1발 피해를 사용하므로 칩 자체의 2.5/5배를 다시 올리지 않는다.
//   정수 반올림·아포칼립스 덱 게이트 이후 누적 배율만 4→12로 변경한다.
// 2026-10-05: 스킬 전용 3배 보정을 제거한다(12 -> 4).
//   일반 사격·스킬칩·X/Z 고유기는 같은 슈트 1발 기준 피해를 사용한다.
//   슈트는 몬스터 HP 비례 최소 피해를 받지 않으며 자체 전투력으로 공격한다.
const BATTLE_SUIT_PREVIOUS_PVE_FIREPOWER = 2;
const BATTLE_SUIT_DAMAGE_MULTIPLIER = 4;
const BATTLE_SUIT_SKILL_CHIP_DAMAGE_MULTIPLIER = 4;
// X-BODY and SX share the PvE firepower adjustment. Apply it once to each
// regular and shield-piercing component, before skill defense and hit splitting.
const X_AND_SX_PVE_DAMAGE_MULTIPLIER = 32;
function battleSuitOutgoingDamageScale(actor){
  if(actor?.battleMode!=='PVE')return 1;
  if(isZsActor(actor))return X_AND_SX_PVE_DAMAGE_MULTIPLIER*ZS_BODY.relativeShotDamage;
  return isXBodyAreaActor(actor)||isSxAreaActor(actor)?X_AND_SX_PVE_DAMAGE_MULTIPLIER:1;
}
const BATTLE_SUIT_PVE_FIREPOWER = BATTLE_SUIT_PREVIOUS_PVE_FIREPOWER * BATTLE_SUIT_DAMAGE_MULTIPLIER;
const BATTLE_SUIT_APOCALYPSE_GATE_EXPONENT = 3;
const APOCALYPSE_FLOOR_GAIN = 1.7;
const APOCALYPSE_FLOOR_SCALE_MIN = 0.4;
const APOCALYPSE_FLOOR_SCALE_MAX = 6;
// The legacy gauge advanced at least .001 per card. Faster/ICON queues now
// drain exact ready times: counting their actions alone accelerated the boss
// while the battle suit kept its independent clock. Preserve the old minimum
// interval for forced turns, without slowing cards or changing natural turns.
const APOCALYPSE_FORCED_ACTION_MIN_STEP = .001;
const APOCALYPSE_MAGIC_CAP_HITS = 1;
// 2026-09-11: 성배 운영 강탈률 60% → 15%와 함께 기존 아포 상한도 1/4로 낮춘다.
// 비율만 바꾸면 보스의 큰 보호막에서는 계속 기존 상한에 걸려 하향이 적용되지 않는다.
const APOCALYPSE_SHIELD_SIPHON_CAP_MULTIPLIER = 0.25;
const KNIGHT_GRAIL_MAX_HP_RATIO = 0.10;
const KNIGHT_GRAIL_MAX_ACTIVATIONS = 2;
const APOCALYPSE_SUIT_PIERCE_CYCLE_PERCENT = 0.06;
const APOCALYPSE_SUIT_PIERCE_REFERENCE_RATIO = 0.15;
const APOCALYPSE_SUIT_PIERCE_MAX_RATIO_SCALE = 2;
const APOCALYPSE_SUIT_PIERCE_DECK_GATE_EXPONENT = 2;
export const APOCALYPSE_RULES = Object.freeze({
  forcedActionMinStep: APOCALYPSE_FORCED_ACTION_MIN_STEP,
  floorGain: APOCALYPSE_FLOOR_GAIN,
  magicCapHits: APOCALYPSE_MAGIC_CAP_HITS,
  shieldSiphonCapMultiplier: APOCALYPSE_SHIELD_SIPHON_CAP_MULTIPLIER,
  suitPierceCyclePercent: APOCALYPSE_SUIT_PIERCE_CYCLE_PERCENT,
  suitPierceReferenceRatio: APOCALYPSE_SUIT_PIERCE_REFERENCE_RATIO,
  suitPierceMaxRatioScale: APOCALYPSE_SUIT_PIERCE_MAX_RATIO_SCALE,
  suitPierceDeckGateExponent: APOCALYPSE_SUIT_PIERCE_DECK_GATE_EXPONENT,
  suitFirepower: BATTLE_SUIT_PVE_FIREPOWER,
  suitDamageMultiplier: BATTLE_SUIT_DAMAGE_MULTIPLIER,
  suitFirepowerGateExponent: BATTLE_SUIT_APOCALYPSE_GATE_EXPONENT
});

function hitResult(actor, target, random, multiplier = 1, counter = false, options = {}) {
  const actorAdvancement = actor.uniqueAdvancement?.modifiers || {};
  const targetAdvancement = target.uniqueAdvancement?.modifiers || {};
  const dodgeCap = 0.24 + Math.max(0, Number(targetAdvancement.dodgeCapPoints || 0)) / 100;
  const dodgeChance = target.type === 'SPEED' && !target.speedUniqueSuppressed
    ? clamp(0.10 + Math.max(0, uniquePercent(target.uniqueAbility, 'speedPercent')) / 1000 + Math.max(0, Number(targetAdvancement.dodgeChancePoints || 0)) / 100, 0.10, dodgeCap)
    : 0.02;
  if (!counter && random() < dodgeChance && !options.s2CannotDodge) return { dodge: true, damage: 0, critical: false, penetration: 0 };

  const polish=actor.battleMode==='PVE'||actor.battleMode==='PVP'&&actor.isMercenary?actor.equipmentPolishEffects:null;
  const criticalCap=Math.min(1,(actor.equipmentEffects?.criticalChancePoints?0.50:0.35)+Math.max(0,Number(polish?.criticalChancePoints)||0)/100);
  const criticalChance = clamp(0.10 + (actor.type === 'ATTACK' ? 0.06 : 0) + (actor.type === 'SPEED' && !actor.speedUniqueSuppressed ? 0.03 : 0) + Math.max(0, Number(actorAdvancement.criticalChancePoints || 0)) / 100 + (actor.equipmentEffects?.criticalChancePoints||0)/100, 0.10, criticalCap);
  const critical = random() < criticalChance;
  const pveAttack = actor.type === 'ATTACK' && actor.battleMode === 'PVE';
  const basePenetration = actor.type === 'ATTACK'
    ? (pveAttack && target.isBoss ? 0.40 : pveAttack && target.isMonster ? 0.28 : (random() < 0.35 ? S1.attackPenetrationPvp : 0.15))
    : 0.03;
  const penetrationCap=Math.min(1,0.80+Math.max(0,Number(polish?.penetrationPoints)||0)/100);
  const penetration = clamp(basePenetration + Math.max(0, Number(actorAdvancement.penetrationPoints || 0)) / 100 + (actor.equipmentEffects?.penetrationPoints||0)/100, 0, penetrationCap);
  const effectiveDefense = Math.max(0, target.defense * (1 - penetration) * (1 - (options.s2DefenseIgnore||0)) * (1 - (options.s2DefenseReduction||0)));
  // V1936: 분모 상수 600 은 전투력 스케일에 안 맞아 1만 이상은 전원 65% 상한이었다.
  //   = 방어 스탯도 관통 수치도 실제로는 아무 일을 안 했다. 공격자 공격력 비례로 되살린다.
  // ⚠ PVP 전용이다. PVE 에 넣으면 몬스터 공격이 감소율을 뚫고 들어와
  //   승률은 100% 로 같은데 카드 생존이 보스전 3.0장 -> 1.2장으로 떨어진다(측정).
  //   PVE 는 이미 승률 100% 라 이 공식을 살릴 실익이 없고, 난이도 체감만 올라간다.
  const usePvpDamageModel = actor.battleMode !== 'PVE' && !target.isMonster && !actor.isMonster;
  const reduction = usePvpDamageModel
    ? clamp(effectiveDefense / (effectiveDefense + Math.max(1, mercenaryEffectiveAttack(actor) * S1.defenseDenomK)), 0, S1.defenseCapPercent)
    : clamp(effectiveDefense / (effectiveDefense + 600), 0, target.isMonster&&target.statCapsUnlocked?1:0.65);
  const variance = 0.95 + random() * 0.10;
  const weakTarget = actor.type === 'ATTACK' && target.hp / Math.max(1, target.maxHp) <= 0.50;
  // V1936: PVP 마무리 배율 상향. 공격형의 역할을 '뚫고 마무리' 로 명확히 한다.
  const execute = weakTarget ? (actor.battleMode === 'PVE' ? 1.25 : S1.executePvpMultiplier) : 1;
  const pvpOpeningPressure = actor.type === 'ATTACK' && actor.battleMode === 'PVP' && actor.actions === 1 ? 1.12 : 1;
  const pvpShieldBreaker = actor.type === 'ATTACK' && actor.battleMode === 'PVP' && target.shield > 0 ? 1.15 : 1;
  const advancementDamage = Math.max(0.1, 1 + Number(actorAdvancement.damageDealtPercent || 0) / 100);
  // Ordinary PVP speed cards replace the old +50%/+15% multiplier with the
  // guaranteed combo. Do not multiply both bonuses. PVE/counters are unchanged.
  const pvpSpeedDamage = actor.type === 'SPEED' && actor.battleMode === 'PVP' && !counter ? (isPvpSpeedCard(actor)?1:(target.type === 'HP' ? 1.50 : 1.15)) : 1;
  const raw = mercenaryEffectiveAttack(actor) * 1.72 * Number(multiplier || 1) * variance * execute * pvpOpeningPressure * pvpShieldBreaker * (critical ? 1.50+(actor.equipmentEffects?.criticalDamagePoints||0)/100 : 1) * advancementDamage * pvpSpeedDamage * equipmentHitMultiplier(actor,target,critical);
  // V1936: 상한 0.46 은 공격력 11만 이상에서 걸려 딜 성장을 통째로 흡수했다. PVP 만 0.60 으로 완화.
  const baseCapPct = counter ? 0.24 : (usePvpDamageModel ? S1.damageCapPercent : 0.46);
  const capPct = clamp(baseCapPct + (!counter ? Math.max(0, Number(actorAdvancement.damageCapPoints || 0)) / 100 : 0), baseCapPct, 0.90);
  // A linked ward is finite durability. Include its original size in the hit
  // cap so a tiny fixed base HP cannot make a large ward nearly unbreakable.
  // Berkan's PVP volley keeps the same already-rolled variance when capped;
  // otherwise a tiny cap edit flips every shielded rear target at once.
  // Clamp the intrinsic budget first: putting learned growth inside that clamp
  // erases upgrades again for fighters whose innate cap is already high.
  // Skills/counters retain their own budgets; this is only the basic packet.
  const growthCapScale=options.basicAttack&&!counter?mercenaryGrowthBasicCapScale(actor):1;
  const rankCapScale=options.basicAttack&&!counter?mercenaryRankBasicCapScale(actor):1;
  const hitCap=actor.isMonster&&actor.statCapsUnlocked?Infinity:mercenaryDamageCapHp(target,actor)*capPct*clamp(Number(options.damageCapScale??1),0,4)*growthCapScale*rankCapScale*(options.varyDamageCap?variance:1);
  const vehicle = options.basicAttack === true && !counter ? mercenaryVehicleSupport(actor) : null;
  const basicPower = 1 + (vehicle?.basicPowerPercent || 0) / 100;
  const capped = Math.min(raw * basicPower * (1 - reduction), hitCap);
  // V1902: 반격과 호송작전은 제외한다. 반격까지 올리면 카드가 훨씬 빨리 죽고,
  //        호송은 차량 피해가 별도 공식이라 전투가 짧아지면 난이도가 흔들린다.
  // V1975: 아포칼립스 몬스터는 덱 전투력 비례로 하한이 늘고 준다(위 APOCALYPSE_FLOOR_* 참고).
  const floorScale = target.isApocalypse && options.apocalypseFloorScale > 0 ? options.apocalypseFloorScale : 1;
  const minDamage = !counter && !isBattleSuitSupport(actor) && target.isMonster && !target.legionRegion && !target.statCapsUnlocked && options.minDamagePercent > 0
    ? target.maxHp * options.minDamagePercent * floorScale
    : 0;
  const floored=Math.max(capped,minDamage);
  const damage = Math.max(1, Math.round(options.capMinimumDamage?Math.min(floored,hitCap):floored));
  return { dodge: false, damage, critical, ...(vehicle && !vehicle.basicGuardPercent ? { vehicleSupportHit: vehicle.vehicle } : {}), penetration: Number((penetration * 100).toFixed(1)), execute: execute > 1, openingPressure:pvpOpeningPressure>1, shieldBreaker:pvpShieldBreaker>1, advancementClass: actor.uniqueAdvancement?.classCode || null,
    ...(isPvpSpeedCard(actor)&&!counter?{comboDamageCap:hitCap}:{}) };
}

function applyCanonicalDamage(target, incoming, options = {}) {
  incoming*=legionIncomingMultiplier(target)*(1-(target.equipmentEffects?.damageReductionPercent||0)/100);
  // V1936: 속도형은 방벽을 벗기는 역할. 실드가 남아 있을 때만 추가로 들어간다.
  if (options.shieldBonus > 0 && target.shield > 0) {
    incoming = incoming + Math.min(target.shield, incoming * options.shieldBonus);
  }
  const beforeMercenaryMitigation=incoming;
  incoming = isAstra(target)?Math.floor(Math.max(0,Number(incoming)||0)*ASTRA_COMBAT.damageTakenScale):isBlueGear(target)?Math.floor(Math.max(0,Number(incoming)||0)*RAZAK_COMBAT.damageTakenScale):razakIncomingDamage(target,incoming);
  incoming = halloweenIncomingDamage(target,incoming);
  incoming = valterIncomingDamage(target,incoming,options.actor);
  incoming = heliosIncomingDamage(target,incoming,options.actor);
  incoming = awakenedOmegaIncomingDamage(target,incoming);
  incoming = jinmuIncomingDamage(target,incoming,options.actor);
  incoming = kaironIncomingDamage(target,incoming,options.actor);
  incoming = hakuyaIncomingDamage(target,incoming,options.actor);
  incoming = revanIncomingDamage(target,incoming,options.actor);
  incoming = eunseolIncomingDamage(target,incoming,options.actor);
  incoming = cardguIncomingDamage(target,incoming);
  incoming = kamishiroIncomingDamage(target,incoming);
  incoming = jinJokroIncomingDamage(target,incoming);
  if(isSeoryeong(target))incoming=Math.floor(Math.max(0,incoming)*SEORYEONG_COMBAT.damageTakenScale);
  if(isAwakenedPrime(target))incoming=Math.floor(Math.max(0,incoming)*AWAKENED_PRIME_COMBAT.damageTakenScale);
  if(isJoksin(target))incoming=Math.floor(Math.max(0,incoming)*JOKSIN_COMBAT.damageTakenScale);
  if(isOdin(target)||isLightningSaint(target))incoming=Math.floor(Math.max(0,incoming)*SAINT_COMBAT.damageTakenScale);
  if(isSerka(target))incoming=Math.floor(Math.max(0,incoming)*SERKA_COMBAT.damageTakenScale);
  incoming = ryujinIncomingDamage(target,incoming);
  incoming = heliosKingIncomingDamage(target,incoming);
  incoming = heukmuIncomingDamage(target,incoming,options.apocalypseSource||options.actor);
  incoming = generalJokIncomingDamage(target,incoming);
  incoming = primeIncomingDamage(target,incoming);
  incoming = zeroIncomingDamage(target,incoming);
  incoming = leonelIncomingDamage(target,incoming);
  incoming = jokroIncomingDamage(target,incoming,options.actor);
  incoming = shiranuiIncomingDamage(target,incoming,options.actor);
  incoming = mercenaryGrowthIncomingDamage(target,beforeMercenaryMitigation,incoming,options.actor);
  // A shield-only removal may not spill its additional power budget into HP.
  if(options.shieldOnly&&options.actor?.pvpPowerBalance)incoming=Math.min(incoming,Math.max(0,target.shield));
  let remaining = Math.max(options.damageFloor || 0, Number(incoming || 0))*equipmentGuardMultiplier(target);
  if (options.aetherVeil) remaining = Math.round(remaining * (100 - options.aetherVeil) / 100);
  const shieldBefore = target.shield;
  const bypass=options.ignoreShield?remaining:Math.floor(remaining*clamp(Number(options.shieldPierce||0),0,1));
  const shieldable=remaining-bypass;
  const baseAbsorbed=Math.min(target.shield,shieldable);
  const extraShield = options.advancementBreaker ? Math.min(target.shield-baseAbsorbed,Math.round(baseAbsorbed*.50)) : 0;
  const absorbed = baseAbsorbed + extraShield;
  target.shield -= absorbed;
  remaining -= baseAbsorbed;
  const hpBefore = target.hp;
  if(options.beforeHpDamage)remaining=options.beforeHpDamage(target,remaining);
  target.hp = Math.max(0, target.hp - remaining);
  return { ...(extraShield?{advancementShieldDamage:extraShield}:{}), absorbed, hpDamage: hpBefore - target.hp, shieldBefore, shieldAfter: target.shield, hpBefore, hpAfter: target.hp };
}

function pushEvent(timeline, clock, type, data = {}) {
  timeline.push({ seq: timeline.length + 1, at: Number(clock.toFixed(3)), type, ...data });
}

function lowestRatioTarget(pool, random, shareTies=false) {
  const sorted = [...pool].sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp) || a.slot - b.slot);
  if(sorted.length<2)return sorted[0];
  const roll=random(),second=roll<0.28,pick=sorted[second?1:0];
  if(!shareTies)return pick;
  // Reuse the same draw and preserve the two HP priorities and their odds.
  const tied=sorted.filter(unit=>unit.hp/unit.maxHp===pick.hp/pick.maxHp);
  const position=second?roll/.28:(roll-.28)/.72;
  return tied[Math.min(tied.length-1,Math.floor(position*tied.length))];
}

function healerPenaltyForTeam(team = []) {
  const healerCount = team.filter(card => card.type === 'HP').length;
  // V1936: 2장부터 60% 는 사실상 '생명형은 1장만' 이라는 강제였다. 완만하게 바꾼다.
  const reductionPercent = S1.healerDuplicatePenalty[Math.min(S1.healerDuplicatePenalty.length - 1, healerCount)] || 0;
  return { healerCount, reductionPercent, multiplier: 1 - reductionPercent / 100 };
}

function normalizeSingleHealerBonus(raw = {}) {
  return {
    enabled: raw?.enabled !== false,
    teamHpPercent: clamp(raw?.teamHpPercent ?? 8, 0, 50),
    healPercent: clamp(raw?.healPercent ?? 10, 0, 50),
    crisisThresholdPercent: clamp(raw?.crisisThresholdPercent ?? 40, 1, 99),
    crisisHealPercent: clamp(raw?.crisisHealPercent ?? 16, 0, 80),
    pvpMaxActivations: Math.round(clamp(raw?.pvpMaxActivations ?? 4, 0, 20)),
    pveMaxActivations: Math.round(clamp(raw?.pveMaxActivations ?? 6, 0, 30)),
  };
}

// V1936: 회복 총량 관리. 생명형의 회복은 무제한이었고, 그게 다른 계열이 따라올 수 없는
//   유일한 이유였다. 팀 단위 회복 풀을 만들고 모든 회복이 여기서 차감되게 한다.
let __healPool = { A: 0, B: 0 };
function spendHealPool(side, amount) {
  if (!(S1.healPoolPercent > 0)) return amount;
  const left = Math.max(0, __healPool[side] || 0);
  const used = Math.min(left, Math.max(0, amount));
  __healPool[side] = left - used;
  return used;
}

function maybeEmergencyHeal(target, timeline, clock, healMultiplier = 1, season2 = null) {
  if (!target.alive || target.hp <= 0 || target.type !== 'HP' || target.emergencyUsed || apocalypseCursed(target) || apocalypseSealed(target)) return;
  if (target.hp / target.maxHp > 0.30) return;
  target.emergencyUsed = true;
  const request = (season2?(n=>n):n=>iconHealingAmount(target,n))(Math.max(1, Math.round(target.maxHp * S1.emergencyHealPercent * clamp(healMultiplier, 0, 1))));
  const amount = season2?season2.heal(target,request):spendHealPool(target.side,Math.min(target.maxHp-target.hp,request));
  if (amount <= 0) return;
  if(!season2)target.hp += amount;
  target.healingDone += amount;
  pushEvent(timeline, clock, 'EMERGENCY_HEAL', {
    targetId: target.id,
    amount,
    hpAfter: target.hp,
    maxHp: target.maxHp,
    label: '생명형 · 긴급 회복'
  });
}

function maybeFrontlineBreak(team, side, timeline, clock) {
  if (team.some(card => card.alive && card.hp > 0 && card.row === 'FRONT')) return;
  if (!team.some(card => card.alive && card.hp > 0 && !card.frontlineAnnounced)) return;
  team.forEach(card => { card.frontlineAnnounced = true; });
  pushEvent(timeline, clock, 'FRONTLINE_BREAK', { side, label: side === 'A' ? '아군 전열 붕괴' : '적군 전열 붕괴' });
}

// V1937: 부활 봉인은 "허용 횟수 99에서 차감"하는 예산이 아니라 다음 부활 시도를
// 실제로 무효화하는 봉인 스택이다. 마법 부활과 불멸자 최후 저항이 같은 스택을 쓴다.
let __reviveSeal = { A: 0, B: 0 };
function consumeReviveSeal(side) {
  const left = Math.max(0, __reviveSeal[side] || 0);
  if (left <= 0) return false;
  __reviveSeal[side] = left - 1;
  return true;
}

function resolveKnockout(target, timeline, clock, onBeforeKnockout = null) {
  if (target.hp > 0 || !target.alive) return false;
  // V1936: 방어형 불굴(무료 부활) 삭제. 방어형의 생존력은 소모되는 팀 방벽으로 옮겼다.
  if (false && target.type === 'DEFENSE' && !target.indomitableUsed) {
    target.indomitableUsed = true;
    target.hp = 1;
    const indomitableShieldRatio=target.battleMode==='PVE'?0.10:(target.defenseLineBreached?0.03:0.06);
    target.shield = Math.max(target.shield, Math.round(target.maxHp * indomitableShieldRatio));
    target.maxShield = Math.max(target.maxShield, target.shield);
    pushEvent(timeline, clock, 'INDOMITABLE', { targetId: target.id, hpAfter: target.hp, shieldAfter: target.shield, label: '방어형 · 불굴' });
    return false;
  }
  // V1936: 생명형 생존(무료 부활) 삭제. 생명형의 생존력은 회복 총량으로 옮겼다.
  if (false && target.type === 'HP' && !target.survivalUsed) {
    target.survivalUsed = true;
    target.hp = Math.max(1, Math.round(target.maxHp * 0.12));
    pushEvent(timeline, clock, 'SURVIVE', {
      targetId: target.id,
      hpAfter: target.hp,
      maxHp: target.maxHp,
      label: '생명형 · 불굴의 생존'
    });
    return false;
  }
  const lastStandPercent = Number(target.uniqueAdvancement?.modifiers?.lastStandHealPoolPercent || 0);
  if (target.uniqueAdvancement?.classCode === 'IMMORTAL' && !target.advancementLastStandUsed && lastStandPercent > 0) {
    target.advancementLastStandUsed = true;
    if (consumeReviveSeal(target.side)) {
      const sealedPercent = Number(target.uniqueAdvancement?.modifiers?.sealedLastStandHealPoolPercent || 0);
      const requested = Math.max(0, Math.round(target.maxHp * sealedPercent / 100));
      const amount = requested > 0 ? spendHealPool(target.side, requested) : 0;
      if (amount > 0) {
        target.hp = Math.min(target.maxHp, amount);
        target.alive = true;
        target.healingDone += amount;
        pushEvent(timeline, clock, 'ADVANCEMENT_SEALED', {
          targetId: target.id,
          classCode: 'IMMORTAL',
          amount,
          hpAfter: target.hp,
          maxHp: target.maxHp,
          revived: true,
          sealConsumed: true,
          label: '불멸자 · 봉인 저항',
        });
        return false;
      }
      pushEvent(timeline, clock, 'ADVANCEMENT_BLOCKED', {
        targetId: target.id,
        classCode: 'IMMORTAL',
        label: '불멸자 · 부활 봉인',
      });
    } else {
      const requested = Math.max(1, Math.round(target.maxHp * lastStandPercent / 100));
      const amount = spendHealPool(target.side, requested);
      if (amount > 0) {
        target.hp = Math.min(target.maxHp, amount);
        target.alive = true;
        target.healingDone += amount;
        pushEvent(timeline, clock, 'ADVANCEMENT', {
          targetId: target.id,
          classCode: 'IMMORTAL',
          amount,
          hpAfter: target.hp,
          maxHp: target.maxHp,
          revived: true,
          label: '불멸자 · 최후 저항',
        });
        return false;
      }
    }
  }
  if (typeof onBeforeKnockout === 'function' && onBeforeKnockout(target, clock) === true) return false;
  target.alive = false;
  target.hp = 0;
  target.gauge = 0;
  pushEvent(timeline, clock, 'KO', { targetId: target.id });
  return true;
}

export function simulateBattleV2Preview({ teamA = [], teamB = [], hideoutDefenses = [], hideoutDefenseVersion = HIDEOUT_TURRET_COMBAT.version, magicA = [], magicB = [], seed = 1, maxActions = 80, maxDuration = 0, suddenDeathAfter = 0, forcedMonsterEvery = 0, openingPlayerUltimateDamage = 0, openingBossUltimatePercent = 0, bossUltimateCapPercent = 100, healerPenalty = false, singleHealerBonus = {}, escortObjective = null, reinforcements = [], encounterCapacity = 5, maxCombatDurationMs = 0, sustainedEncounter = null, cooperative = null, pets = null, petMode = 'PVE', [Z_BODY_AREA_REVIEW]: zAreaReview = false, [X_BODY_AREA_REVIEW]: xAreaReview = false, [MAGIC_SEASON2_REVIEW]: season2Review = false, [COMPANION_PREPARATION_REVIEW]: companionReview = null, [PVP_POWER_BALANCE_REVIEW]: powerReview = false, [ICON_TECHNIQUE_PREPARATION]: techniquePreparation = null } = {}) {
  let advancement=null,mercenaryRuntime=null,season2Runtime=null,iconRuntime=null,coopRuntime=null,techniqueRuntime=null;
  const rawDamage=(target,incoming,options={})=>{const result=applyCanonicalDamage(target,incoming,options);advancement?.afterDamage(options.advancementSource||options.actor,target,result,options);mercenaryRuntime?.onDamage(target,result);iconRuntime?.onDamage(target,result,options);season2Runtime?.afterDamage(target,result,options);techniqueRuntime?.onDamage(target,result,options);return result;};
  const applyDamage=(target,incoming,options={})=>{
    if(target.isApocalypseHuntBoss&&isHeukmu(options.actor)&&options.actor.battleMode==='PVE'){
      incoming=Math.round(incoming*(1+HEUKMU_APOCALYPSE.damageBonusPercent/100));
    }
    // Scale once after the attack's hit cap, before guard redirection. A guard
    // receives an already scaled share through rawDamage, without another boost.
    if(advancement){
      const source=options.advancementSource||options.actor;
      incoming=advancement.beforeDamage(source,target,incoming,options);
      if(source?.advancementId==='breaker'&&options.direct&&!options.ignoreShield)options={...options,advancementBreaker:true};
    }
    const powerMultiplier=pvpPowerDamageMultiplier(options.actor||options.pvpPowerSource);
    if(powerMultiplier!==1){incoming=Math.round(incoming*powerMultiplier);if(Number.isFinite(options.iconDamageCap))options={...options,iconDamageCap:Math.round(options.iconDamageCap*powerMultiplier)};}
    if(target.legionRegion==='coast'&&target.isBoss)target.legionVulnerability=b.some(c=>c.legionBossSupport&&c.hp>0&&c.alive)?.72:1.1;
    const incomingCoop=coopRuntime?coopRuntime.beforeDamage(target,incoming):incoming,n=iconRuntime?iconRuntime.beforeDamage(target,incomingCoop,options):incomingCoop;
    let value=season2Runtime?season2Runtime.beforeDamage(target,n,options):n;if(Number.isFinite(options.iconDamageCap))value=Math.min(value,Math.max(0,options.iconDamageCap));
    let deferredHpDamage=0;
    const result=rawDamage(target,value,season2Runtime||techniqueRuntime?{...options,beforeHpDamage:(t,n)=>{const remaining=season2Runtime?season2Runtime.beforeHpDamage(t,n,options):n;const after=techniqueRuntime?techniqueRuntime.beforeHpDamage(t,remaining,options):remaining;deferredHpDamage=Math.max(0,remaining-after);return after;}}:options);
    if(deferredHpDamage)result.deferredHpDamage=deferredHpDamage;return result;
  };
  const cardRandom = seededRandom(seed);
  const mercenaryRandom = {A:seededRandom((Number(seed)^0x4d455243)>>>0),B:seededRandom((Number(seed)^0x534c4f54)>>>0)};
  let actionRandom = cardRandom;
  const random = () => actionRandom();
  const a = teamA.map(card => ({ ...card }));
  const shareCitadelTies=cooperative&&sustainedEncounter?.sharePartyTargetTies;
  const b = teamB.map(card => ({ ...card }));
  // Live assignments are derived exclusively from the registered card identities.
  // JSON technique/tuning fields cannot activate the four unassigned techniques.
  const liveAssignments=[...a,...b].flatMap(actor=>{
   const spec=liveExpansionIcon(actor.cardId);
   return spec&&actor.grade==='ICON'&&actor.iconExpansion?.enabled!==false&&!actor.isMercenary&&!actor.isMonster&&!actor.isBattleSuit?[{actorId:actor.id,code:spec.techniqueCode,tuning:{...spec.tuning}}]:[];
  });
  const techniqueConfig=techniquePreparation|| (liveAssignments.length?{assignments:liveAssignments}:null);
  const fallenAtEntry=new Set([...a,...b].filter(actor=>actor.hp<=0||actor.alive===false).map(actor=>actor.id));
  for(const actor of [...a,...b])delete actor.isIconSummon;
  // Prepared cooperative rooms allow a second independently owned mercenary.
  const coopMercenaryLimit=companionReview||COMPANION_RELEASE.dualMercenaries?2:1;
  const coopOwnerCount=cooperative?new Set(a.map(c=>c.ownerId)).size:0;
  if(cooperative && (coopOwnerCount<2 || coopOwnerCount>3 || a.length<coopOwnerCount*3 || a.length>coopOwnerCount*(2+coopMercenaryLimit) ||
    [...new Set(a.map(c=>c.ownerId))].some(id=>!Number.isSafeInteger(id)||id<=0||a.filter(c=>c.ownerId===id&&!c.isMercenary).length!==2||a.filter(c=>c.ownerId===id&&c.isMercenary).length<1||a.filter(c=>c.ownerId===id&&c.isMercenary).length>coopMercenaryLimit) ||
    !maxCombatDurationMs || !Array.isArray(cooperative.withdrawals) || cooperative.withdrawals.length>coopOwnerCount ||
    cooperative.withdrawals.some(w=>!a.some(c=>c.ownerId===w.ownerId)||!Number.isFinite(w.atMs)||w.atMs<0)))throw Error('INVALID_COOPERATIVE_PARTY');
  const withdrawals=cooperative?[...cooperative.withdrawals].sort((x,y)=>x.atMs-y.atMs):[];
  const coopEffects=cooperative?cooperativeEffects(cooperative,[...new Set(a.map(c=>c.ownerId))],maxCombatDurationMs):[];
  const combatStates=[];
  const sustained = sustainedEncounterPlan(sustainedEncounter, teamB, encounterCapacity);
  const independentMercenaries=Boolean(companionReview)||COMPANION_RELEASE.dualMercenaries&&[a,b].some(team=>team.filter(c=>c.isMercenary).length>1);
  const mercenaryTurns=independentMercenaries?independentMercenaryTurnCadence({A:a,B:b}):mercenaryTurnCadence({A:a,B:b});
  // Opt-in encounter lane; no live route currently supplies this field. A
  // single simulation owns HP, RNG, magic budgets and suit clocks throughout.
  // Restrict it to bounded, uniquely identified PVE monsters, never player cards.
  if (!Array.isArray(reinforcements) || reinforcements.length > 40) throw new Error('INVALID_REINFORCEMENTS');
  // Explicit bounded preview extension; existing encounters retain five slots.
  if (!Number.isInteger(encounterCapacity) || encounterCapacity < 1 || encounterCapacity > (cooperative && sustainedEncounter?.regionId === 'CITADEL' ? CITADEL_ENEMY_CAPACITY : 12) ||
      !Number.isSafeInteger(maxCombatDurationMs) || maxCombatDurationMs < 0 || maxCombatDurationMs > (sustained ? 1080000 : 180000)) throw new Error('INVALID_ENCOUNTER_LIMITS');
  const pendingMonsters = reinforcements.map(card => ({ ...card }));
  const encounterMode = pendingMonsters.length > 0 || Boolean(sustained);
  if (encounterMode) {
    const ids = new Set(a.map(card => card.id));
    for (const card of [...b, ...pendingMonsters]) {
      if (!card.isMonster || card.side !== 'B' || !card.id || ids.has(card.id) ||
          !Number.isInteger(card.slot) || card.slot < 0 || card.slot >= encounterCapacity ||
          (card.encounterWave !== undefined && (!Number.isInteger(card.encounterWave) || card.encounterWave < 0 || card.encounterWave > 8)) ||
          !Number.isFinite(card.hp) || card.hp <= 0 || !Number.isFinite(card.speed) || card.speed <= 0) {
        throw new Error('INVALID_REINFORCEMENT_MONSTER');
      }
      ids.add(card.id);
    }
    if (new Set(b.map(card => card.slot)).size !== b.length) throw new Error('DUPLICATE_ENCOUNTER_SLOT');
  }
  const timeline = [];
  const emitTimeline=(list,at,type,data={})=>{pushEvent(list,at,type,data);if(type==='MAGIC_CARD')season2Runtime?.observeMagic(list[list.length-1]);};
  const settleKnockout=(target,list,at,onBefore)=>{const down=resolveKnockout(target,list,at,target.isIconSummon?null:onBefore);if(down){techniqueRuntime?.onKnockout(target);advancement?.updateCommand();}return down;};
  let clock = 0;
  let actionCount = 0;
  let mercenaryActionCount = 0;
  const mercenaryActionsBySide={A:0,B:0};
  // Valter/Helios reserved turns must not exhaust the old two-turn safety
  // budget before the regular-card clock ends. Other teams retain their cap.
  const mercenaryActionLimits=Object.fromEntries([['A',a],['B',b]].map(([side,team])=>[side,maxActions*Math.max(2,Math.ceil(valterActionCredit(team)),Math.ceil(heliosActionCredit(team)),Math.ceil(jinmuActionCredit(team)),Math.ceil(kaironActionCredit(team)),Math.ceil(shiranuiActionCredit(team)),Math.ceil(hakuyaActionCredit(team)),Math.ceil(revanActionCredit(team)),Math.ceil(eunseolActionCredit(team)),Math.ceil(cardguActionCredit(team)),Math.ceil(kamishiroActionCredit(team)),Math.ceil(jinJokroActionCredit(team)),Math.ceil(serkaActionCredit(team)),Math.ceil(joksinActionCredit(team)),Math.ceil(odinActionCredit(team)),Math.ceil(seoryeongActionCredit(team)),Math.ceil(saintActionCredit(team)),Math.ceil(ryujinActionCredit(team)),Math.ceil(heliosKingActionCredit(team)),Math.ceil(heukmuActionCredit(team)),Math.ceil(generalJokActionCredit(team)),Math.ceil(primeFamilyActionCredit(team)),Math.ceil(zeroActionCredit(team)),Math.ceil(leonelActionCredit(team)),Math.ceil(jokroActionCredit(team)),Math.ceil(astraActionCredit(team)),Math.ceil(razakActionCredit(team)),team.some(m=>isBlueGear(m)&&m.alive!==false&&m.hp>0)?RAZAK_COMBAT.actionCredit:1)]));
  const mercenaryActorActions=new Map();
  const mercenaryActionAvailable=actor=>!actor.isMercenary||(independentMercenaries
    ?(mercenaryActorActions.get(actor.id)||0)<maxActions*Math.max(2,Math.ceil(mercenaryBaseActionCredit([actor])+mercenaryGrowthActionCredit([actor])))
    :mercenaryActionsBySide[actor.side]<mercenaryActionLimits[actor.side]);
  // V1813: 몬스터 강제 행동까지 남은 플레이어 행동 수를 센다.
  let playerStreak = 0;
  const apocalypseForcedInterval = !cooperative&&!escortObjective&&b.some(c=>c.isApocalypse)
    ? Math.max(0,Number(forcedMonsterEvery)||0)*APOCALYPSE_FORCED_ACTION_MIN_STEP : 0;
  let lastApocalypseMonsterTurnAt = 0;
  // Sahyeon must respond during long mercenary sequences even when their
  // reserved actions advance no speed-gauge time. Use completed party actions,
  // never suit shots or cosmetic hits; retain the CMS interval and attack count.
  const partyCadenceBoss = !cooperative && !escortObjective && !sustainedEncounter && forcedMonsterEvery > 0
    ? b.find(card => card.isMonster && card.apocalypseActionCadence === 'PARTY_ACTIONS') : null;
  let partyActionsSinceBoss = 0;
  // Only an explicitly accelerated monster earns a distributed action budget.
  // Seven completed card actions used to buy one boss turn; Akaza earns five
  // evenly spaced turns instead, without waiting for a whole five-hit burst.
  const monsterActionCredit = new Map();
  // APOCALYPSE monsters can own a real multi-attack sequence. The repeat is
  // resolved as additional authoritative turns so shields, counters, KO and
  // the V3 timeline all observe the same outcome.
  let repeatMonsterId = '';
  let repeatMonsterActions = 0;
  const escortMode=Boolean(escortObjective&&typeof escortObjective==='object');
  const escortTarget={
    id:String(escortObjective?.id||'ESCORT_OBJECTIVE'),
    name:String(escortObjective?.name||'장갑 수송차')
  };
  let escortStrikeCount=0;
  const pushEscortStrike=(actor,eventClock,forced=false)=>{
    if(!actor)return;
    escortStrikeCount+=1;
    emitTimeline(timeline,eventClock,'ESCORT_OBJECTIVE_ATTACK',{
      actorId:actor.id,
      actorSide:actor.side,
      targetId:escortTarget.id,
      targetSide:'OBJECTIVE',
      targetName:escortTarget.name,
      damage:0,
      strikeIndex:escortStrikeCount,
      forced:Boolean(forced),
      ignoreInitiative:Boolean(forced),
      label:forced?'호송차 선제 타격':'호송차 집중 공격'
    });
  };
  const magicByFighter=new Map();
  const knightBattle = b[0]?.isApocalypse && APOCALYPSE_KNIGHTS.some(boss => boss.code === b[0].apocalypseBossCode);
  const registerMagic=(team,cards)=>{
    for(const magic of (Array.isArray(cards)?cards:[])){
      const fighter=team[Math.max(0,Number(magic.slotNo||1)-1)];if(!fighter)continue;
      const state={...magic,activations:0},value=Math.max(0,Number(magic.effectValue||0));
      if (knightBattle && team === a && state.effectType === 'SHIELD_SIPHON') {
        state.maxActivations = Math.min(state.maxActivations ?? KNIGHT_GRAIL_MAX_ACTIVATIONS, KNIGHT_GRAIL_MAX_ACTIVATIONS);
      }
      magicByFighter.set(fighter.id,state);
      if(['OPENING_ATTACK','LIFE_AMPLIFY','GUARD_BARRIER'].includes(state.effectType)&&state.maxActivations>0&&random()*100<Number(state.triggerChance||0)){
        if(state.effectType==='OPENING_ATTACK')fighter.attack=Math.max(1,Math.round(fighter.attack*(1+value/100)));
        if(state.effectType==='LIFE_AMPLIFY'){const gain=Math.max(1,Math.round(fighter.maxHp*value/100));fighter.maxHp+=gain;fighter.hp+=gain;}
        if(state.effectType==='GUARD_BARRIER'){const gain=Math.max(1,Math.round(fighter.maxHp*value/100));fighter.shield+=gain;fighter.maxShield+=gain;}
        state.activations=1;emitTimeline(timeline,clock,'MAGIC_CARD',{actorId:fighter.id,targetId:fighter.id,magicCardId:state.id,magicCode:state.code,magicName:state.name,magicImageUrl:state.imageUrl,magicEnhancementLevel:state.enhancementLevel,effectType:state.effectType,value,activation:1,maxActivations:state.maxActivations,label:state.name});
      }
    }
  };
  registerMagic(a,magicA);registerMagic(b,magicB);
  const activateMagic=(fighter,effectType)=>{
    const state=magicByFighter.get(fighter?.id);
    if(!state||state.effectType!==effectType||state.activations>=state.maxActivations)return null;
    if(apocalypseSealed(fighter)&&effectType!=='PURIFY_LIGHT')return null;
    if(apocalypseCursed(fighter)&&effectType==='CRISIS_HEAL')return null;
    if(Number(fighter.magicSealCharges||0)>0&&effectType!=='PURIFY_LIGHT'){
      fighter.magicSealCharges=Math.max(0,Number(fighter.magicSealCharges||0)-1);
      emitTimeline(timeline,clock+0.00001,'MAGIC_SEAL_BLOCK',{actorId:fighter.magicSealSourceId||'',targetId:fighter.id,magicCardId:state.id,magicCode:state.code,magicName:state.name,effectType:state.effectType,label:'봉인의 칙령 · 발동 봉인'});
      if(fighter.magicSealCharges<=0)fighter.magicSealSourceId='';
      return null;
    }
    if(random()*100>=state.triggerChance)return null;
    state.activations+=1;
    return state;
  };
  const magicEvent=(magic,actor,target,extra={})=>({actorId:actor.id,targetId:target.id,magicCardId:magic.id,magicCode:magic.code,magicName:magic.name,magicImageUrl:magic.imageUrl,magicEnhancementLevel:magic.enhancementLevel,effectType:magic.effectType,value:magic.effectValue,activation:magic.activations,maxActivations:magic.maxActivations,label:magic.name,...extra});
  const reviveFromMagic=(target,eventClock)=>{
    const magic=activateMagic(target,'PHOENIX_REVIVE');
    if(!magic)return false;
    if(consumeReviveSeal(target.side)){
      emitTimeline(timeline,eventClock+0.000001,'REVIVE_SEALED',magicEvent(magic,target,target,{blocked:true,label:'공격형 · 부활 봉인'}));
      return false;
    }
    const amount=Math.max(1,Math.round(target.maxHp*Math.min(100,Number(magic.effectValue||0))/100));
    target.hp=Math.min(target.maxHp,amount);target.alive=true;
    emitTimeline(timeline,eventClock+0.000001,'MAGIC_CARD',magicEvent(magic,target,target,{amount,hpAfter:target.hp,maxHp:target.maxHp,revived:true}));
    return true;
  };
  const isPveBattle = [...a, ...b].some(card => card.isMonster);
  // Keep the PVE path; PVP suppression lasts only while two guards survive.
  const suppressSpeedUnique=(guardTeam,targetTeam)=>{
    if(guardTeam.filter(card=>card.type==='DEFENSE').length<2)return;
    for(const fighter of targetTeam.filter(card=>card.type==='SPEED')){
      const speedPercent=Math.max(-90,Number(fighter.uniqueAbility?.speedPercent||0));
      fighter.speed=Math.max(35,Math.round(fighter.speed/Math.max(0.1,1+speedPercent/100)));
      fighter.gauge=0;
      emitTimeline(timeline,clock,'SPEED_UNIQUE_SUPPRESSED',{targetId:fighter.id,guardSide:guardTeam[0]?.side||'',label:'방어형 연계 · 행동 속도 봉쇄'});
    }
  };
  const speedSuppression=new Map();
  if(!isPveBattle)for(const fighter of [...a,...b].filter(isPvpSpeedCard))speedSuppression.set(fighter,{factor:1});
  const refreshSpeedSuppression=()=>{
    if(!speedSuppression.size)return;
    const guards={A:a.filter(card=>card.type==='DEFENSE'&&!card.isMercenary&&card.alive&&card.hp>0).length,
      B:b.filter(card=>card.type==='DEFENSE'&&!card.isMercenary&&card.alive&&card.hp>0).length};
    for(const [fighter,state] of speedSuppression){
      const bonus=Math.max(0,uniquePercent(fighter.uniqueAbility,'speedPercent'))/100;
      const suppressed=guards[fighter.side==='A'?'B':'A']>=2;
      const factor=suppressed?(1+bonus*(1-PVP_SPEED_REFORM.guardSuppression))/(1+bonus):1;
      if(factor===state.factor)continue;
      fighter.speed=Math.max(35,Math.round(fighter.speed/state.factor*factor));state.factor=factor;
      emitTimeline(timeline,clock,suppressed?'SPEED_UNIQUE_SUPPRESSED':'SPEED_UNIQUE_RESTORED',{
        targetId:fighter.id,speedAfter:fighter.speed,gaugeAfter:fighter.gauge,
        suppressedBonusPercent:suppressed?PVP_SPEED_REFORM.guardSuppression*100:0,
        label:suppressed?'방어형 연계 · 속도 증가분 30% 억제':'속도형 · 행동 속도 복구'});
    }
  };
  if(isPveBattle){suppressSpeedUnique(a,b);suppressSpeedUnique(b,a);}else refreshSpeedSuppression();
  // V1936: 전투 시작 셋업 — 유한 자원들을 여기서 한 번에 배분한다.
  // 전직 기능이 OFF인 기존 전투는 V1936 결과를 그대로 보존한다. 실제 전직 카드가
  // 한 장이라도 있을 때만 새 부활 봉인 소비 규칙을 활성화한다.
  const advancementBattleActive = [...a, ...b].some(card => Boolean(card.uniqueAdvancement));
  __healPool = { A: 0, B: 0 };
  __reviveSeal = { A: 0, B: 0 };
  for (const [team, side] of [[a, 'A'], [b, 'B']]) {
    const members = canonicalTeam(team);
    // 회복 총량 = 생명형 최대HP x healPoolPercent (장수 체감)
    const healers = members.filter(card => card.type === 'HP');
    if (S1.healPoolPercent > 0 && healers.length) {
      let pool = 0;
      healers.forEach((h, i) => {
        pool += h.maxHp * S1.healPoolPercent * (S1.healPoolCurve[Math.min(S1.healPoolCurve.length - 1, i)] || 0);
        pool += h.maxHp * Math.max(0, Number(h.uniqueAdvancement?.modifiers?.healPoolBonusPercent || 0)) / 100;
      });
      __healPool[side] = Math.round(pool * (isPveBattle ? S1.pveHealPoolScale : 1));
    }
    // 공격형은 상대 팀 부활 예산을 미리 깎는다. 불멸자는 이 스택을 소비하면
    // 완전 부활 대신 서버 설정만큼 축소된 `ADVANCEMENT_SEALED` 생존을 시도한다.
    const attackers = members.filter(card => card.type === 'ATTACK').length;
    if (advancementBattleActive && attackers > 0 && S1.attackSealRevive > 0) {
      const foe = side === 'A' ? 'B' : 'A';
      __reviveSeal[foe] = Math.min(9, __reviveSeal[foe] + S1.attackSealRevive * attackers);
    }
  }
  // 방어형: 팀 방벽. 무료 부활 대신 소모되는 자원으로 생존력을 준다.
  if (S1.guardShieldPercent > 0) {
    for (const team of [a, b]) {
      // This finite resource belongs to the regular five-card formation.
      // Adding an optional mercenary must not reduce each card's share by 1/6.
      const members = canonicalTeam(team).filter(card=>!card.isMercenary);
      const guards = members.filter(card => card.type === 'DEFENSE');
      if (!guards.length) continue;
      let pool = 0;
      const curve = isPveBattle ? S1.guardShieldCurve : PVP_GUARD_SHIELD_CURVE;
      guards.forEach((g, i) => { pool += g.maxHp * S1.guardShieldPercent * (curve[Math.min(curve.length - 1, i)] || 0); });
      const share = Math.round(pool * (isPveBattle ? S1.pveShieldScale : 1) / Math.max(1, members.length));
      for (const card of members) { card.shield += share; card.maxShield += share; }
      emitTimeline(timeline, clock, 'GUARD_PROTECT', { side: guards[0].side, amount: share, guards: guards.length, label: '수호형 · 방벽 전개' });
    }
  }
  // 편성 다양성 보너스: 계열 종류 수에 따라 팀 전체 강화. 몰빵보다 섞는 쪽이 유리해진다.
  if (Array.isArray(S1.varietyBonus)) {
    for (const team of [a, b]) {
      const members = canonicalTeam(team);
      const kinds = new Set(members.filter(card => S1_TYPE_KEYS.includes(card.type)).map(card => card.type)).size;
      const bonus = S1.varietyBonus[Math.min(S1.varietyBonus.length - 1, kinds)] || 0;
      if (bonus <= 0) continue;
      for (const card of members) {
        card.attack = Math.round(card.attack * (1 + bonus));
        const add = Math.round(card.maxHp * bonus);
        card.maxHp += add; card.hp += add;
      }
      emitTimeline(timeline, clock, 'DEPLOY', { side: team[0]?.side, typeVariety: kinds, bonusPercent: Math.round(bonus * 100), label: `편성 다양성 ${kinds}계열 · +${Math.round(bonus * 100)}%` });
    }
  }
  const healerRules = healerPenalty ? { A: healerPenaltyForTeam(a), B: healerPenaltyForTeam(b) } : { A: { healerCount: 0, reductionPercent: 0, multiplier: 1 }, B: { healerCount: 0, reductionPercent: 0, multiplier: 1 } };
  for (const fighter of a) fighter.teamHealerCount = healerRules.A.healerCount;
  for (const fighter of b) fighter.teamHealerCount = healerRules.B.healerCount;
  const singleHealer = normalizeSingleHealerBonus(singleHealerBonus);
  if (singleHealer.enabled) {
    for (const team of [a, b]) {
      const members = canonicalTeam(team);
      const healers = members.filter((card) => card.type === 'HP');
      // V1936: 1장에서만 켜지던 절벽을 장수 비례 곡선으로 바꾼다.
      //   이 절벽이 '생명형은 정확히 1장' 이라는 편성 강제의 핵심이었다.
      const healerScale = healers.length ? (S1.singleHealerCurve[Math.min(S1.singleHealerCurve.length - 1, healers.length - 1)] || 0) : 0;
      if (!healers.length || healerScale <= 0) continue;
      const healer = healers[0];
      healer.singleHealerActive = true;
      healer.singleHealerUses = 0;
      healer.singleHealerMaxUses = healer.battleMode === 'PVE'
        ? singleHealer.pveMaxActivations
        : singleHealer.pvpMaxActivations;
      const targets = [];
      for (const target of members) {
        const amount = Math.max(0, Math.round(target.maxHp * singleHealer.teamHpPercent * healerScale / 100));
        target.maxHp += amount;
        if(target.alive!==false&&target.hp>0)target.hp += amount;
        targets.push({ targetId: target.id, amount, hpAfter: target.hp, maxHp: target.maxHp });
      }
      emitTimeline(timeline, clock, 'SINGLE_HEALER_AURA', {
        actorId: healer.id,
        side: healer.side,
        teamHpPercent: singleHealer.teamHpPercent,
        targets,
        label: '단일 힐러 · 생명 연결',
      });
    }
  }

  for (const team of [a,b]) {
    // V1936: 방어형 아군 보호는 팀 방벽으로 대체했다(공짜 이득 -> 소모 자원).
    const guards=[];
    const protectedIds=new Set();
    for (const guard of guards) {
      const target=[...team].filter(card=>card.id!==guard.id&&!protectedIds.has(card.id)).sort((x,y)=>x.maxHp-y.maxHp||x.slot-y.slot)[0];
      if(!target)continue;
      protectedIds.add(target.id);
      const ratio=guard.battleMode==='PVE'?0.12:0.08;
      const amount=Math.max(1,Math.round(target.maxHp*ratio));
      target.shield+=amount;target.maxShield+=amount;
      emitTimeline(timeline,clock,'GUARD_PROTECT',{actorId:guard.id,targetId:target.id,amount,shieldAfter:target.shield,label:'방어형 · 수호 전환'});
    }
  }
  const breachDefenseLine=(attackTeam,targetTeam)=>{
    const attackers=canonicalTeam(attackTeam),targets=canonicalTeam(targetTeam);
    if(attackers.filter(card=>card.type==='ATTACK').length<2)return;
    const defenseCount=targets.filter(card=>card.type==='DEFENSE').length;
    if(defenseCount<1)return;
    for(const fighter of targets){
      fighter.defenseLineBreached=true;
      fighter.shield=Math.max(0,Math.round(fighter.shield*0.55));
      fighter.maxShield=Math.max(fighter.shield,Math.round(fighter.maxShield*0.55));
    }
    emitTimeline(timeline,clock,'DEFENSE_LINE_BREACHED',{actorSide:attackers[0]?.side||'',targetSide:targets[0]?.side||'',defenseCount,shieldReductionPercent:45,label:'공격형 연계 · 공성 돌파'});
  };
  breachDefenseLine(a,b);breachDefenseLine(b,a);
  applyMercenaryCombatLink([a,b],{regularCardsPerOwner:cooperative?2:5});
  applyMercenaryGrowthMatchups([a,b],{baseActionCredit:mercenaryBaseActionCredit});
  // The old finite action guard remains, with room for newly earned reserved turns.
  for(const [side,team]of [['A',a],['B',b]]){const growthCredit=mercenaryGrowthActionCredit(team);if(growthCredit>0)mercenaryActionLimits[side]+=maxActions*Math.ceil(growthCredit);}
  const openingPets=companionReview?.pets||pets;
  if(openingPets)for(const [side,team]of [['A',a],['B',b]]){
    const entries=Array.isArray(openingPets[side])?openingPets[side]:[openingPets[side]];
    for(const pet of entries){
      const owned=Array.isArray(openingPets[side]),targets=owned?team.filter(actor=>actor.ownerId===pet?.ownerId):team;
      const event=applyPetOpeningBuff(targets,pet,side,companionReview?.mode||petMode);
      if(event?.petTrait?.id==='HUNTER'){event.petTrait.targetIds=(side==='A'?b:a).filter(actor=>actor.isBoss&&actor.alive&&actor.hp>0).map(actor=>actor.id);event.petTrait.active=event.petTrait.active&&event.petTrait.targetIds.length>0;}
      if(event)emitTimeline(timeline,clock,'PET_OPENING_BUFF',{...event,...(owned?{ownerId:pet.ownerId,actorId:`${side}:OWNER:${pet.ownerId}:PET:${event.petCode}`}:{})});
    }
  }
  // Only the regular PVP/duo entry points opt in at release. City combat uses
  // this raw simulator too, but retains its independent normalized rules.
  const pvpPowerBalance=powerReview===true&&!isPveBattle?applyPvpPowerBalance([a,b]):null;
  const hasOpeningPets=['A','B'].some(side=>Array.isArray(openingPets?.[side])?openingPets[side].length>0:!!openingPets?.[side]);
  // Opening HP auras may increase maximum HP, but cannot revive a persisted KO.
  for(const actor of [...a,...b])if(fallenAtEntry.has(actor.id)){actor.hp=0;actor.shield=0;actor.alive=false;}
  for (const actor of [...a, ...b]) {
    const support = mercenaryVehicleSupport(actor);
    if (!support?.attackPercent || actor.hp <= 0) continue;
    // Link, pet and ranked normalization have already resolved the owner's starting stats.
    // Native skills and linked attacks use different attack bases. Scale each once.
    const attackFactor = (100 + support.attackPercent) / 100;
    actor.attack = Math.round(actor.attack * attackFactor);
    if (actor.mercenaryLink) actor.mercenaryLink = {...actor.mercenaryLink, attackFloor:Math.round(actor.mercenaryLink.attackFloor * attackFactor)};
    actor.defense = Math.round(actor.defense * (100 + support.defensePercent) / 100);
  }
  const openingTeams=companionReview||hasOpeningPets||techniqueConfig||pvpPowerBalance?{A:a.map(f=>structuredClone(publicFighter(f))),B:b.map(f=>structuredClone(publicFighter(f)))}:null;
  const openingMercenaries={A:a.filter(f=>f.isMercenary).map(f=>structuredClone(publicFighter(f))),B:b.filter(f=>f.isMercenary).map(f=>structuredClone(publicFighter(f)))};

  for (const fighter of [...a, ...b]) {
    // Battle Suit cadence is an independent wall-clock lane. It must not roll,
    // fill, drain or consume the canonical card/monster speed gauge.
    fighter.gauge = isBattleSuitSupport(fighter)
      ? 0
      : clamp(Number(fighter.gauge || 0) + (fighter.isMercenary?mercenaryRandom[fighter.side]():random()) * 8, 0, 99);
    if (fighter.shield > 0) {
      emitTimeline(timeline, clock, 'START_EFFECT', {
        targetId: fighter.id,
        effect: 'SHIELD',
        amount: fighter.shield,
        shieldAfter: fighter.shield,
        label: fighter.mercenaryLink ? '용병 · 전력 연계 방벽' : '방어형 · 선봉 방벽'
      });
    }
  }

  if(season2Review===true){
    season2Runtime=createMagicSeason2Runtime({teams:{A:a,B:b},loadouts:{A:magicA,B:magicB},emit:(type,data)=>emitTimeline(timeline,clock,type,data),rawDamage,
      knockout:(target,{finalOnly=false}={})=>{if(finalOnly){target.hp=0;target.alive=false;target.gauge=0;advancement?.updateCommand();emitTimeline(timeline,clock,'KO',{targetId:target.id});}else settleKnockout(target,timeline,clock,reviveFromMagic);},
      spendHeal:spendHealPool,magicCap:(...args)=>apocalypseMagicCap(...args),sealed:actor=>apocalypseSealed(actor),
      cleanse:target=>{clearApocalypseStatus(target);mercenaryRuntime?.cleanse(target);season2Runtime?.cleanse(target);iconRuntime?.cleanse(target);},
      isHealingAllowed:()=>!(suddenDeathAfter>0&&actionCount>suddenDeathAfter)});
    season2Runtime.open();
  }
  // Escort combat has one guaranteed hostile strike before any speed gauge,
  // action-power or turn-order calculation. Every later monster turn uses the
  // same objective route, so cards are never selected while the carrier lives.
  if(escortMode){
    const openingMonster=alive(b).find(card=>card.isMonster)||alive(b)[0];
    if(openingMonster)pushEscortStrike(openingMonster,clock+0.00005,true);
  }

  advancement=mercenaryAdvancementCombat({
    teams:{A:a,B:b},emit:(type,data)=>emitTimeline(timeline,clock,type,data),
    heal(target,amount){
      if(apocalypseCursed(target))return 0;
      // Class healing is earned by its own action. A party without an HP card has no HP-card pool.
      if(season2Runtime)return season2Runtime.heal(target,amount,{useTeamPool:false});
      const actual=Math.min(target.maxHp-target.hp,iconHealingAmount(target,amount));
      target.hp+=actual;return actual;
    },
    cleanseOne(target){
      const key=Object.keys(target.apocalypseStatus||{})[0];
      if(key){delete target.apocalypseStatus[key];emitTimeline(timeline,clock,'APOCALYPSE_STATUS',{targetId:target.id,statuses:{...target.apocalypseStatus},label:'정화'});return key;}
      for(const field of ['magicSealCharges','doomMarks','timeDistortionStacks','stunned','silenced']){
        if(target[field]>0){target[field]=0;return field;}
      }
      return mercenaryRuntime?.cleanseOne(target)||season2Runtime?.cleanseOne(target)||iconRuntime?.cleanse(target)||null;
    },
    extraHit:(actor,target,amount)=>applyDamage(target,amount,{actor,direct:true,advancementFollowup:true}),
    knockout:target=>settleKnockout(target,timeline,clock,reviveFromMagic)
  });
  advancement?.open();
  const openingUltimate = Math.max(0, Math.round(Number(openingPlayerUltimateDamage || 0)));
  if (openingUltimate > 0 && alive(b).length) {
    const target = alive(b)[0];
    const damageState = applyDamage(target, openingUltimate);
    emitTimeline(timeline, clock + 0.0001, 'PVE_ULTIMATE', {
      targetId: target.id,
      damage: damageState.hpDamage,
      absorbed: damageState.absorbed,
      targetHpAfter: target.hp,
      targetMaxHp: target.maxHp,
      targetShieldAfter: target.shield
    });
    settleKnockout(target, timeline, clock + 0.0002, reviveFromMagic);
  }

  const independentSupports=[...a,...b].filter(isBattleSuitSupport);
  const zAreaEnabled=Z_BODY_AREA_RELEASE_ENABLED||zAreaReview===true;
  const xAreaEnabled=X_BODY_AREA_RELEASE_ENABLED||xAreaReview===true;
  const chipActor=SKILL_CHIP_RUNTIME_ENABLED&&isPveBattle?independentSupports.find(actor=>normalizeSkillChipCodes(actor.skillChips).length||(zAreaEnabled&&isZBodyAreaActor(actor))||(xAreaEnabled&&isXBodyAreaActor(actor))||(OVERLORD_RELEASE_ENABLED&&isOverlordAreaActor(actor))||(SX_RELEASE_ENABLED&&isSxAreaActor(actor))||isZsActor(actor)):null;
  const citadelWardOwners=new Set(cooperative?.zsAegisOwners||[]);
  const wardTeam=isZsActor(chipActor)?(chipActor.side==='A'?a:b):citadelWardOwners.size?a:null;
  const apocalypseBoss=unit=>unit?.isMonster&&unit.isApocalypse&&(unit.isBoss||Boolean(unit.apocalypseBossCode));
  const reserveWardForBoss=isZsActor(chipActor)&&!sustainedEncounter&&(chipActor.side==='A'?b:a).some(apocalypseBoss);
  function raiseZsAegis(threat=null,skillCode=null){
    if(!wardTeam)return null;
    const caster=isZsActor(chipActor)?chipActor:wardTeam.find(card=>citadelWardOwners.has(card.ownerId)&&card.alive&&card.hp>0&&card.battleActive!==false);
    if(!caster?.alive||caster.hp<=0||caster.battleActive===false)return null;
    if(threat&&(!reserveWardForBoss||!apocalypseBoss(threat)||threat.side===caster.side))return null;
    const targets=alive(wardTeam).filter(card=>card.hp>0&&card.battleActive!==false).map(card=>{
      const before=card.shield;
      card.shield=Math.max(before,Math.ceil(card.maxHp*ZS_AEGIS.maximumHpShare));
      card.maxShield=Math.max(card.maxShield||0,card.shield);
      return {targetId:card.id,shieldBefore:before,targetShieldAfter:card.shield,targetMaxShieldAfter:card.maxShield,targetMaxHp:card.maxHp};
    });
    const trigger=threat?{trigger:'APOCALYPSE_BOSS_AREA',triggerActorId:threat.id,triggerSkillCode:skillCode}:{intervalMs:ZS_AEGIS.intervalMs,...(sustainedEncounter?{trigger:'LEGION_AUTO'}:reserveWardForBoss?{trigger:'APOCALYPSE_DEPLOY'}:{})};
    emitTimeline(timeline,clock,'BATTLE_SUIT_WARD',{actorId:caster.id,...(citadelWardOwners.size?{ownerId:caster.ownerId}:{}),actorKind:'BATTLE_SUIT',skillCode:ZS_AEGIS.code,label:ZS_AEGIS.name,targets,...trigger});
    return ZS_AEGIS.code;
  }
  if(reserveWardForBoss)raiseZsAegis();
  const bossOpeningCap = clamp(bossUltimateCapPercent, 100, 500);
  const bossOpeningPercent = clamp(openingBossUltimatePercent, 0, bossOpeningCap);
  if (!escortMode && bossOpeningPercent > 0 && targetableAlive(a).length && targetableAlive(b).length) {
    const hits = [];
    const damagedTargets = [...targetableAlive(a)];
    const guardSkillCode=raiseZsAegis(b[0],'BOSS_ULTIMATE');
    for (const target of damagedTargets) {
      // PVE character equipment/vehicle/title power is distributed into each
      // fighter. A max-HP percentage hit must not grow by the same amount or
      // that support power provides zero survivability against boss ultimates.
      const basePower = Math.max(1, Number(target.basePower || target.power || 1));
      const effectivePower = Math.max(basePower, Number(target.power || basePower));
      // V1902: 상한이 90% 라 장비·탈것·칭호를 쌓은 유저에게는 궁극기가 사실상 사라졌다.
      //   (측정: 설정 15% → 장비 없음 덱 체력 10.4% / 지원비중 90% 유저 1.0%)
      //   지원 전투력이 생존력을 주는 설계 의도는 유지하되, 상한을 40% 로 낮춰
      //   아무리 장비를 껴도 설정값의 60% 는 들어가게 한다.
      const supportMitigationPercent = clamp((effectivePower - basePower) / effectivePower * 100, 0, 40);
      const effectiveDamagePercent = bossOpeningPercent * (1 - supportMitigationPercent / 100);
      const amount = Math.max(1, Math.round(target.maxHp * effectiveDamagePercent / 100));
      // V1902: 방어형은 최대체력의 22~38% 짜리 실드를 들고 시작하는데 applyDamage 가
      //   실드부터 깎으므로, 15% 궁극기가 실드에 100% 흡수돼 방어형 덱은 어떤 보스
      //   궁극기도 체력이 1도 안 닳았다(측정: 방어5 덱 피해 0.0%).
      //   궁극기는 실드를 관통한다.
      const blocked=guardSkillCode?blockZsAreaHit(target,amount):null;
      const damageState=blocked||applyDamage(target,amount,{ignoreShield:true,direct:true,apocalypseSource:b[0]});
      hits.push({
        targetId: target.id,
        damage: blocked?0:damageState.hpDamage,
        absorbed: damageState.absorbed,
        ...(blocked?{guarded:true,preventedDamage:blocked.preventedDamage,targetHpBefore:blocked.targetHpBefore}:{}),
        configuredDamagePercent: bossOpeningPercent,
        effectiveDamagePercent: Number(effectiveDamagePercent.toFixed(3)),
        supportMitigationPercent: Number(supportMitigationPercent.toFixed(3)),
        targetHpAfter: target.hp,
        targetMaxHp: target.maxHp,
        targetShieldAfter: target.shield
      });
    }
    emitTimeline(timeline, clock + 0.0003, 'BOSS_ULTIMATE', { damagePercent: bossOpeningPercent, hits, ...(guardSkillCode?{guardSkillCode,actorId:b[0].id}:{}) });
    for (const target of damagedTargets) settleKnockout(target, timeline, clock + 0.0004, reviveFromMagic);
    maybeFrontlineBreak(a, 'A', timeline, clock + 0.0005);
  }

  season2Runtime?.settle();

  // V1902: 호송작전은 차량 피해가 별도 공식이라 전투 길이가 바뀌면 난이도가 흔들린다.
  //   호송에서는 하한을 끈다.
  // Nine-player actors must defeat the fixed boss with their own stats/skills;
  // the ordinary hunt's percent-HP floor otherwise defeats every tier equally.
  const hitOptions = { minDamagePercent: escortMode || cooperative ? 0 : MONSTER_MIN_DAMAGE_PERCENT };
  mercenaryRuntime=[...a,...b].some(actor=>actor.isMercenary)?mercenaryCombat({citadelHealing:Boolean(sustainedEncounter?.barragePercent),teams:{A:a,B:b},techniques:()=>techniqueRuntime,
    // Selected sniper/slow-shot casts use the PVE basic floor, scaled by the
    // actual per-impact ratio. A divided volley never repeats the full floor.
    // Escort has no floor; apocalypse scaling and the per-hit cap still apply.
    hit:(actor,target,multiplier,{rangedSkill=false,castShare=1,capScale=null,pveCapScale=1,varyDamageCap=false}={})=>{advancement?.attempt(actor,target);return hitResult(actor,target,mercenaryRandom[actor.side],multiplier,false,{...hitOptions,...season2Runtime?.defenseOptions(target),minDamagePercent:rangedSkill?hitOptions.minDamagePercent*multiplier:0,capMinimumDamage:rangedSkill,varyDamageCap:actor.battleMode==='PVP'&&varyDamageCap,damageCapScale:actor.battleMode==='PVP'?(Number.isFinite(capScale)?capScale:(rangedSkill?castShare:1)):pveCapScale});},damage:applyDamage,
    knockout:target=>settleKnockout(target,timeline,clock+0.00001,reviveFromMagic),emit:(type,data)=>emitTimeline(timeline,clock,type,data),clock:()=>clock,season2:{skillBlocked:actor=>season2Runtime?.skillBlocked(actor)||false,cleanse:target=>{const cleared=iconRuntime?.cleanse(target);return season2Runtime?.cleanse(target)||cleared||false;},heal:(target,amount)=>season2Runtime?season2Runtime.heal(target,amount):null}}):null;
  if(cooperative?.encounter)coopRuntime=createCoopTraitRuntime({allies:a,emit:(type,data)=>emitTimeline(timeline,clock,type,data)});
  if(coopRuntime||techniqueConfig||[...a,...b].some(actor=>actor.iconRole)){
    const iconRandom={A:seededRandom((Number(seed)^0x49434f41)>>>0),B:seededRandom((Number(seed)^0x49434f42)>>>0)};
    // A skill replaces a basic action, so it shares that action's PVE floor.
    // multiplier already contains the per-pellet share; never repeat the full
    // floor for every hit. Keep escort/cooperative floors off and retain caps.
    iconRuntime=createIconCombatRuntime({teams:{A:a,B:b},citadelHealing:Boolean(sustainedEncounter?.barragePercent),techniques:()=>techniqueRuntime,hit:(actor,target,multiplier,options)=>hitResult(actor,target,iconRandom[actor.side],multiplier,false,{...hitOptions,...season2Runtime?.defenseOptions(target),...options,minDamagePercent:hitOptions.minDamagePercent*multiplier,capMinimumDamage:true}),
      damage:applyDamage,rawDamage,knockout:target=>settleKnockout(target,timeline,clock+.00001,reviveFromMagic),emit:(type,data)=>emitTimeline(timeline,clock,type,data),
      sealed:actor=>apocalypseSealed(actor)||season2Runtime?.skillBlocked(actor),
      cleanseOne:target=>{const key=apocalypseCursed(target)?'curse':Object.keys(target.apocalypseStatus||{})[0];if(key){delete target.apocalypseStatus[key];emitTimeline(timeline,clock,'APOCALYPSE_STATUS',{targetId:target.id,statuses:{...target.apocalypseStatus},label:'공명 정화'});return true;}for(const field of ['magicSealCharges','doomMarks','timeDistortionStacks'])if(target[field]>0){target[field]=0;return true;}return false;}});
  }
  if(techniqueConfig)techniqueRuntime=createIconTechniqueRuntime({preparation:techniqueConfig,teams:{A:a,B:b},iconSkills:iconRuntime,
    emit:(type,data)=>emitTimeline(timeline,clock,type,data),knockout:target=>settleKnockout(target,timeline,clock+.00001,reviveFromMagic),
    sealed:actor=>apocalypseSealed(actor)||season2Runtime?.skillBlocked(actor),reviveBlocked:target=>consumeReviveSeal(target.side)});
  // V1975: 아포칼립스는 덱 전투력(카드+장비 배분분, 배틀슈트 제외) / 몬스터 기본 전투력 로 하한을 스케일링.
  {
    const apocalypseMonster = b.find(card => card.isMonster && card.isApocalypse);
    if (apocalypseMonster) {
      const teamPower = canonicalTeam(a).reduce((sum, card) => sum + Math.max(0, Number(card.power || 0)), 0);
      const monsterPower = Math.max(1, Number(apocalypseMonster.power || 1));
      hitOptions.apocalypseFloorScale = clamp(teamPower / monsterPower * APOCALYPSE_FLOOR_GAIN, APOCALYPSE_FLOOR_SCALE_MIN, APOCALYPSE_FLOOR_SCALE_MAX);
    }
  }

  // V1990: 아포 몬스터 대상 마법 효과 1회 상한 = 일반 타격 1회 하한 × APOCALYPSE_MAGIC_CAP_HITS.
  const apocalypseMagicCap=(target,amount,capMultiplier=1)=>{
    if(!target?.isApocalypse||!(hitOptions.apocalypseFloorScale>0))return Math.max(0,Number(amount||0));
    const cap=Math.max(1,Math.round(target.maxHp*MONSTER_MIN_DAMAGE_PERCENT*hitOptions.apocalypseFloorScale*APOCALYPSE_MAGIC_CAP_HITS));
    return Math.min(Math.max(0,Number(amount||0)),Math.max(1,Math.round(cap*capMultiplier)));
  };
  // V1990: 아포칼립스에서 덱이 보스 기본 전투력보다 약하면 배틀슈트 기여를 (덱/기본)^2 로 줄인다.
  //   약한 덱의 슈트 기여를 낮추는 게이트이며 관통과 화력 증가분에 공통 적용한다.
  const apocalypseDeckGate=(actor,target)=>{
    const basePower=Math.max(1,Number(target?.power||1));
    const deckPower=canonicalTeam(actor.side==='A'?a:b).reduce((sum,card)=>sum+Math.max(0,Number(card.power||0)),0);
    return Math.pow(clamp(deckPower/basePower,0,1),APOCALYPSE_SUIT_PIERCE_DECK_GATE_EXPONENT);
  };
  // V1990: 배틀슈트는 PVE 전용이라 화력 배율을 따로 준다. 아포칼립스에서는 증가분(1 초과분)만
  //   덱 게이트로 줄여, 제대로 된 덱은 전부 받고 약한 덱은 기본 화력만 받는다.
  const battleSuitFirepowerBeforeV2011=(actor,target)=>{
    if(BATTLE_SUIT_PREVIOUS_PVE_FIREPOWER<=1||!target?.isApocalypse)return BATTLE_SUIT_PREVIOUS_PVE_FIREPOWER;
    return 1+(BATTLE_SUIT_PREVIOUS_PVE_FIREPOWER-1)*Math.pow(apocalypseDeckGate(actor,target),BATTLE_SUIT_APOCALYPSE_GATE_EXPONENT);
  };
  const apocalypseSuitPierce=(actor,target,damageMultiplier=BATTLE_SUIT_DAMAGE_MULTIPLIER,fireInterval=actor?.independentFireInterval)=>{
    if(!isBattleSuitSupport(actor)||!target?.isApocalypse)return 0;
    const basePower=Math.max(1,Number(target.power||1));
    const ratioScale=clamp(Math.max(0,Number(actor.power||0))/basePower/APOCALYPSE_SUIT_PIERCE_REFERENCE_RATIO,0,APOCALYPSE_SUIT_PIERCE_MAX_RATIO_SCALE);
    const deckGate=apocalypseDeckGate(actor,target);
    // Cap the boss-derived clock at the suit's own cycle: high boss power must
    // not grant free pierce. Retain slower legacy cycles for low-power enemies
    // so this reduction cannot accidentally buff their incoming suit damage.
    const referenceCardPower=basePower/5;
    const referenceSpeed=Math.max(35,70+referenceCardPower*S1.speedBaseK+referenceCardPower*STAT_PROFILES.NONE.speed*0.10);
    const referenceCycle=Math.max(BATTLE_SUIT_REFERENCE_CYCLE,100/referenceSpeed);
    const interval=Math.max(.0002,Number(fireInterval||BATTLE_SUIT_REFERENCE_CYCLE/10));
    const previousPierce=Math.max(0,Math.round(target.maxHp*APOCALYPSE_SUIT_PIERCE_CYCLE_PERCENT*ratioScale*deckGate*(interval/referenceCycle)));
    return previousPierce*damageMultiplier*battleSuitOutgoingDamageScale(actor);
  };
  const durationLimit = Math.max(0, Number(maxDuration || 0));
  let durationStopped = false;
  // Timed encounters need the same playback clock even without a suit/chip.
  const combatClockEnabled=Boolean(chipActor)||maxCombatDurationMs>0;
  const chipSchedule=createBattleSuitCombatSchedule(chipActor?.skillChips,zAreaEnabled&&isZBodyAreaActor(chipActor),xAreaEnabled&&isXBodyAreaActor(chipActor),OVERLORD_RELEASE_ENABLED&&isOverlordAreaActor(chipActor),SX_RELEASE_ENABLED&&isSxAreaActor(chipActor),isZsActor(chipActor));
  let nextWardMs=wardTeam&&!reserveWardForBoss?ZS_AEGIS.openingDelayMs:Infinity;
  const chipRandom=seededRandom((Number(seed)^0x534b494c)>>>0);
  const zAreaRandom=seededRandom((Number(seed)^0x534b494c)>>>0);
  const pendingChipHits=[];
  const chipClockOptions={apocalypseBoss:b.some(actor=>actor.isMonster&&actor.isApocalypse),iconActions:!cooperative};
  let combatMs=0,nextCombatMs=0,lastCardCombatMs=0,lastCardGaugeClock=0,combatGroup=0;
  const stampCombatGroup=(from,atMs,blocking)=>{
    if(!combatClockEnabled)return;
    const events=timeline.slice(from),durationMs=!blocking?0:cooperative?.turnClockVersion>=3?cooperativeCombatGroupMs(events,cooperative.turnClockVersion):events.reduce((sum,event)=>sum+skillChipCombatEventMs(event,chipClockOptions),0);
    for(const event of events)Object.assign(event,{combatClock:SKILL_CHIP_CLOCK,combatAtMs:atMs,combatGroup,combatGroupDurationMs:durationMs});
    if(cooperative)combatStates.push({atMs,group:combatGroup,A:a.map(c=>({id:c.id,hp:c.hp,maxHp:c.maxHp,shield:c.shield,...(sustainedEncounter?{maxShield:c.maxShield}:{}),isMercenary:!!c.isMercenary,ownerId:c.ownerId})),B:b.map(c=>({id:c.id,hp:c.hp,maxHp:c.maxHp,shield:c.shield,maxShield:c.maxShield,slot:c.slot,wave:c.encounterWave,isBoss:!!c.isBoss}))});
    combatGroup++;
    if(blocking){lastCardCombatMs=atMs;nextCombatMs=atMs+durationMs;lastCardGaugeClock=clock;}
  };
  // Opening effects are one atomic server action, rendered before normal turns.
  stampCombatGroup(0,0,true);
  const nextChipMs=()=>Math.min(chipSchedule.peek()?.atMs??Infinity,pendingChipHits[0]?.atMs??Infinity,nextWardMs);
  const resolveChipStep=()=>{
    const nextCast=chipSchedule.peek(),pending=pendingChipHits[0];
    const from=timeline.length;
    if(nextWardMs<Infinity&&nextWardMs<=Math.min(nextCast?.atMs??Infinity,pending?.atMs??Infinity)){
      combatMs=nextWardMs;nextWardMs+=ZS_AEGIS.intervalMs;
      raiseZsAegis();
    }else if(pending&&pending.atMs<=(nextCast?.atMs??Infinity)){
      pendingChipHits.shift();combatMs=pending.atMs;
      const target=pending.target;
      if(target.alive&&target.hp>0){
        const state=applyDamage(target,pending.damage),pierce=applyDamage(target,pending.pierce,{ignoreShield:true});
        const damage=state.hpDamage+pierce.hpDamage;
        chipActor.damageDealt+=damage+state.absorbed;
        emitTimeline(timeline,clock,'SKILL_CHIP_HIT',{actorId:chipActor.id,actorKind:'BATTLE_SUIT',damageSource:pending.intrinsic?'BATTLE_SUIT_INTRINSIC_SKILL':'BATTLE_SUIT_SKILL_CHIP',targeting:pending.targeting,targetId:target.id,chipCode:pending.chipCode,castId:pending.castId,hitIndex:pending.hitIndex,hitCount:pending.hitCount,damage,absorbed:state.absorbed,apocalypsePierce:pierce.hpDamage||undefined,critical:pending.critical,baseDamage:pending.baseDamage,damageMultiplier:pending.multiplier,...(pending.skillDefensePercent>0?{battleSuitSkillDefensePercent:pending.skillDefensePercent}:{}),targetHpAfter:target.hp,targetMaxHp:target.maxHp,targetShieldAfter:target.shield});
        settleKnockout(target,timeline,clock,reviveFromMagic);
      }
    }else if(nextCast){
      const cast=chipSchedule.take(),chip=cast.chip;combatMs=cast.atMs;
      const enemies=chipActor.side==='A'?b:a;
      const area=chip.targeting==='ALL_LIVING_ENEMIES';
      const pool=area?targetableAlive(enemies):targetPool(enemies);if(!pool.length)return;
      const rng=chip.intrinsic?zAreaRandom:chipRandom;
      const primary=lowestRatioTarget(pool,rng);
      const targets=area?[primary,...pool.filter(target=>target!==primary)]:[primary];
      const count=chip.impactOffsetsMs.length,castId=`${chip.code}:${cast.activation}`,calculations=[];
      // Fixed-timer skills do not fire twice as often on SX. Only its basic
      // shots prorate Apocalypse piercing damage over the shorter interval.
      const skillPierceInterval=(isSxAreaActor(chipActor)||isZsActor(chipActor))
        ? BATTLE_SUIT_REFERENCE_CYCLE/chipActor.independentShotsPerCycle : chipActor.independentFireInterval;
      const lanceVolley=chip.code===ZS_AREA_SKILL.code;
      if(lanceVolley)targets.sort((left,right)=>left.slot-right.slot||String(left.id).localeCompare(String(right.id)));
      for(const [targetIndex,target] of targets.entries()){
        const hit=hitResult(chipActor,target,rng,Math.max(.1,Number(chipActor.independentAttackMultiplier||1)),false,hitOptions);
        const basePrimary=hit.dodge?0:Math.max(1,Math.round(Number(hit.damage||0)/Math.max(1,chipActor.independentShotsPerCycle)*battleSuitFirepowerBeforeV2011(chipActor,target)))*BATTLE_SUIT_SKILL_CHIP_DAMAGE_MULTIPLIER*battleSuitOutgoingDamageScale(chipActor);
        const basePierce=hit.dodge?0:apocalypseSuitPierce(chipActor,target,BATTLE_SUIT_SKILL_CHIP_DAMAGE_MULTIPLIER,skillPierceInterval);
        // Each enemy gets the full per-target skill total, divided over its
        // authored contacts. Never divide that total by the enemy count.
        const reference=chip.damageReference||chip.code;
        const calculate=base=>chip.intrinsic?battleSuitIntrinsicDamage(base,chip.code):skillChipDamage(base,reference);
        const unmitigatedTotal=calculate(basePrimary+basePierce);
        const skillDefensePercent=target.isApocalypse?clamp(Number(target.battleSuitSkillDefensePercent||0),0,100):0;
        const defenseScale=1-skillDefensePercent/100;
        const total=Math.round(unmitigatedTotal*defenseScale),pierceTotal=Math.min(total,Math.round(calculate(basePierce)*defenseScale));
        const parts=splitSkillChipDamage(total-pierceTotal,count),pierceParts=splitSkillChipDamage(pierceTotal,count);
        calculations.push({targetId:target.id,baseDamage:basePrimary+basePierce,calculatedDamage:total,...(skillDefensePercent>0?{battleSuitSkillDefensePercent:skillDefensePercent,unmitigatedDamage:unmitigatedTotal}:{}),dodge:hit.dodge,critical:hit.critical});
        for(let i=0;i<count;i++)pendingChipHits.push({atMs:cast.atMs+(lanceVolley?zsVolleyImpactMs(targetIndex,targets.length):chip.impactOffsetsMs[i]),target,damage:parts[i],pierce:pierceParts[i],chipCode:chip.code,castId,hitIndex:i,hitCount:count,critical:hit.critical,baseDamage:basePrimary+basePierce,multiplier:chip.damageMultiplier,skillDefensePercent,...(chip.intrinsic?{intrinsic:true}:{}),...(area?{targeting:chip.targeting}:{})});
      }
      const first=calculations[0];
      emitTimeline(timeline,clock,'SKILL_CHIP_CAST',{actorId:chipActor.id,actorKind:'BATTLE_SUIT',damageSource:chip.intrinsic?'BATTLE_SUIT_INTRINSIC_SKILL':'BATTLE_SUIT_SKILL_CHIP',targetId:primary.id,chipCode:chip.code,effectKey:chip.effectKey,castId,activation:cast.activation,intervalMs:chip.intervalMs,impactOffsetsMs:chip.impactOffsetsMs,effectDurationMs:chip.effectDurationMs,baseDamage:first.baseDamage,damageMultiplier:chip.damageMultiplier,calculatedDamage:calculations.reduce((sum,row)=>sum+row.calculatedDamage,0),...(first.battleSuitSkillDefensePercent>0?{battleSuitSkillDefensePercent:first.battleSuitSkillDefensePercent,unmitigatedDamage:first.unmitigatedDamage}:{}),dodge:first.dodge,critical:first.critical,label:chip.name,...(area?{targeting:chip.targeting,targetIds:targets.map(target=>target.id),targets:calculations}:{})});
      pendingChipHits.sort((a,b)=>a.atMs-b.atMs||a.castId.localeCompare(b.castId)||a.hitIndex-b.hitIndex);
    }
    stampCombatGroup(from,combatMs,false);
  };
  // V1990: 배틀슈트는 카드 턴·행동력과 무관한 "독립 시계" 로 시작부터 끝까지 연사한다.
  //   이전 간격(0.34~1.10)은 시계 단위가 틀려서(카드 게이지 1회전 ≈ 0.018, 전투 전체 0.1~0.26)
  //   한 판에 0~1발만 나갔다. 이제 간격은 20만 카드 게이지 1회전(0.018)을 기준 사이클로 놓고
  //   무기별 사이클당 발수(M4 15·AK/기본 10·DMR 8·저격 5)로 나눈 절대 시계값이다.
  //   카드가 빠르든 느리든 배틀슈트의 초당 화력은 같다 → 약한 덱일수록 상대적으로 더 많이 쏜다.
  const independentNextFireAt=new Map(independentSupports.map(support=>[
    support.id,
    Math.max(.0002,Number(support.independentOpeningDelay||support.independentFireInterval*.35||.0005))
  ]));
  // Regional hunts retain the canonical card gauge, but a dead/slow deck must
  // not compress hundreds of independent shots into one animation interval.
  // A real-time schedule preserves weapon/SX cadence ratios without changing
  // existing PVE/PVP replays. Missed shots are never banked during an empty wave.
  const regionSupportInterval=actor=>750*Math.max(.0002,Number(actor.independentFireInterval||.0018))/.0018;
  const regionSupportNextMs=new Map(independentSupports.map(actor=>[actor.id,regionSupportInterval(actor)*.35]));
  let sustainedBossCheckpoint=null;
  const advanceSustained=()=>{
    const from=timeline.length;combatMs=sustained.nextAt;
    sustained.advance(combatMs,b,(type,data)=>emitTimeline(timeline,clock,type,data));
    // The citadel garrison fires between waves, even if the party cleared the previous wave.
    const barrage=sustainedEncounter.barragePercent;
    if(barrage&&combatMs<sustainedEncounter.continuousUntilMs&&combatMs%60000===0)iconRuntime?.replenishCitadelHealing();
    if(barrage&&combatMs%30000===15000){
      const gunner=targetableAlive(b).find(unit=>unit.isBoss)||targetableAlive(b)[0];
      if(gunner){
        for(const target of targetableAlive(a)){
          const incoming=Math.round(target.maxHp*barrage/100);
          const hit=applyDamage(target,incoming,{actor:gunner,damageFloor:incoming});
          gunner.damageDealt+=hit.hpDamage+hit.absorbed;
          emitTimeline(timeline,clock,'TURN',{actorId:gunner.id,actorKind:'MONSTER',targetId:target.id,damage:hit.hpDamage,absorbed:hit.absorbed,targetHpAfter:target.hp,targetMaxHp:target.maxHp,targetShieldAfter:target.shield,legionPattern:'성채 일제 포격',label:'성채 일제 포격'});
          maybeEmergencyHeal(target,timeline,clock,healerRules[target.side].multiplier,season2Runtime);
          settleKnockout(target,timeline,clock,reviveFromMagic);
        }
      }
    }
    stampCombatGroup(from,combatMs,false);
    // A late visual queue must be able to enter the boss phase using exactly
    // this server state, without healing the party or replaying old attacks.
    if(sustained.bossSpawned)sustainedBossCheckpoint={combatAtMs:combatMs,
      final:structuredClone({A:a.filter(card=>!isBattleSuitSupport(card)).map(publicFighter),B:b.map(publicFighter)})};
    nextCombatMs=Math.max(nextCombatMs,combatMs);
    lastCardCombatMs=Math.max(lastCardCombatMs,combatMs);
  };
  const defenses=HIDEOUT_DEFENSES.filter(rule=>hideoutDefenses.includes(rule.code));
  let turret=null,raiderBasicAttacks=0;
  if(hideoutDefenseVersion===HIDEOUT_TURRET_COMBAT.version&&hideoutDefenses.includes('turret')){
    const cards=b.filter(card=>!card.isMercenary&&!card.isIconSummon&&!isBattleSuitSupport(card));
    const averageHp=cards.reduce((sum,card)=>sum+card.maxHp,0)/Math.max(1,cards.length);
    const maxHp=Math.max(1,Math.round(averageHp*HIDEOUT_TURRET_COMBAT.defenderHpShare));
    turret={maxHp,hp:maxHp};
  }
  let lastDefenseAction=-1;
  while (targetableAlive(a).length && (targetableAlive(b).length || pendingMonsters.length || sustained&&!sustained.bossSpawned) && actionCount < maxActions && (!durationLimit || clock < durationLimit)) {
    if(defenses.length&&lastDefenseAction!==actionCount){
      lastDefenseAction=actionCount;
      for(const rule of defenses){
        if(rule.code==='turret'&&turret?.hp===0)continue;
        if(actionCount<rule.first||(actionCount-rule.first)%rule.interval!==0)continue;
        const targets=targetableAlive(a).sort((left,right)=>left.hp/left.maxHp-right.hp/right.maxHp||left.slot-right.slot).slice(0,rule.targets);
        if(!targets.length)break;
        const hits=targets.map(target=>{
          const hit=applyDamage(target,Math.max(1,Math.round(target.maxHp*rule.hpPercent/100)));
          return {targetId:target.id,damage:hit.hpDamage,absorbed:hit.absorbed,targetHpAfter:target.hp,targetMaxHp:target.maxHp,targetShieldAfter:target.shield};
        });
        emitTimeline(timeline,clock,'HIDEOUT_DEFENSE_FIRE',{side:'B',facility:rule.code,label:rule.name,action:actionCount,hits});
        for(const target of targets)settleKnockout(target,timeline,clock,reviveFromMagic);
      }
      if(!targetableAlive(a).length)break;
    }
    // Replaying the same seed preserves the entire prefix before a departure.
    // Withdrawal cannot trigger survival/revival; that owner's actors stay gone.
    while((withdrawals[0]?.atMs??Infinity)<=nextCombatMs||(coopEffects[0]?.atMs??Infinity)<=nextCombatMs){
      if((coopEffects[0]?.atMs??Infinity)<(withdrawals[0]?.atMs??Infinity)){
        const effect=coopEffects.shift(),from=timeline.length;
        applyCooperativeEffect(effect,{allies:a,enemies:b,damage:applyDamage,
          knockout:target=>settleKnockout(target,timeline,clock,reviveFromMagic),
          emit:(type,data)=>emitTimeline(timeline,clock,type,data)});
        stampCombatGroup(from,effect.atMs,false);
        if(!targetableAlive(a).length||!targetableAlive(b).length&&!pendingMonsters.length){combatMs=nextCombatMs=effect.atMs;break;}
        continue;
      }
      const departed=withdrawals.shift(),from=timeline.length;
      for(const c of a.filter(c=>c.ownerId===departed.ownerId)){
        c.hp=0;c.shield=0;c.alive=false;c.gauge=0;c.untargetable=true;
        emitTimeline(timeline,clock,'KO',{targetId:c.id,withdrawn:true,ownerId:c.ownerId});
      }
      advancement?.updateCommand();
      stampCombatGroup(from,departed.atMs,false);
    }
    if(!targetableAlive(a).length||cooperative&&!targetableAlive(b).length&&!pendingMonsters.length&&(!sustained||sustained.bossSpawned))break;
    if(sustained&&!targetableAlive(b).length&&!sustained.bossSpawned){
      if(maxCombatDurationMs<sustained.nextAt){combatMs=nextCombatMs=maxCombatDurationMs;durationStopped=true;break;}
      if((chipActor||wardTeam)&&nextChipMs()<sustained.nextAt){resolveChipStep();continue;}
      advanceSustained();continue;
    }
    // Refill only empty slots. The final boss waits until every earlier enemy
    // is dead. Existing fighters are never rebuilt or healed at this boundary.
    if (pendingMonsters.length) {
      const spawnFrom = timeline.length;
      let index;
      while ((index = pendingMonsters.findIndex((card, i) =>
        !targetableAlive(b).some(live => live.slot === card.slot) &&
        (!Number.isInteger(card.encounterWave) || ![...targetableAlive(b), ...pendingMonsters].some(earlier => Number(earlier.encounterWave) < card.encounterWave)) &&
        (!card.encounterAfterClear || (i === 0 && !targetableAlive(b).length)))) >= 0) {
        const [card] = pendingMonsters.splice(index, 1);
        card.gauge = clamp(Number(card.gauge || 0) + random() * 8, 0, 99);
        card.teamHealerCount = 0;
        b.push(card);
        emitTimeline(timeline, clock, 'ENEMY_SPAWN', {
          targetId: card.id, slot: card.slot, boss: Boolean(card.isBoss),
          targetHpAfter: card.hp, targetMaxHp: card.maxHp,
          targetShieldAfter: card.shield, name: card.title || card.name,
          wave:card.encounterWave,
          label: cooperative ? `${card.encounterWave}단계 · ${card.title || card.name}` : card.isBoss ? '고철군주 출현' : '회수 방어대 증원'
        });
      }
      if ((encounterCapacity > 5 || cooperative) && timeline.length > spawnFrom) stampCombatGroup(spawnFrom, cooperative?nextCombatMs:combatMs, false);
    }
    const actors = [...alive(a), ...alive(b)].filter(card=>!isBattleSuitSupport(card)&&mercenaryActionAvailable(card));
    if(!actors.length)break;
    const gaugeDt = Math.min(...actors.map(card => (100 - card.gauge) / Math.max(1, card.speed)));
    // Once a card can refill a whole gauge in the legacy .001 step, that
    // minimum repeatedly saturates the 130 cap and the fastest actor wins every
    // tie. Drain ready actors at the exact crossing in this high-speed range;
    // preserve the established cadence/balance below that saturation boundary.
    // In the nine-actor cooperative field even sub-threshold speed cards can
    // repeatedly hit the cap during the minimum step and starve a slower owner
    // (and the mercenary whose reserved turns come from that owner's cards).
    // Existing rooms retain v1 when mechanics/withdrawals rebuild their history.
    // Several ICONs can saturate the shared queue while EVERY individual speed
    // is below 100,000. Drain their actual ready times instead of advancing
    // another millisecond and letting the same side win each capped tie.
    // Keep versioned cooperative replays on their existing clock contract.
    // SX can fire inside the legacy .001 minimum. Reapplying that minimum
    // after every support shot moves a ready card's deadline forward forever.
    // Drain its exact gauge crossing while retaining the old rule for other suits.
    const fastSxSupport=independentSupports.some(support=>(isSxAreaActor(support)||isZsActor(support))&&support.independentFireInterval<.001);
    const minimumGaugeStep=cooperative?.turnClockVersion>=2||(!cooperative&&iconRuntime)||fastSxSupport||actors.some(card=>card.speed*.001>=100)?0:.001;
    const gaugeReadyAt=clock+Math.max(minimumGaugeStep,gaugeDt);
    const reservedMercenary=mercenaryTurns.pending(mercenaryActionAvailable);
    const nextCardAt=reservedMercenary?clock:gaugeReadyAt;
    const eligibleSupports=independentSupports
      .filter(support=>support.alive&&support.hp>0&&targetableAlive(support.side==='A'?b:a).length)
      .sort((left,right)=>sustainedEncounter?.regionId?(regionSupportNextMs.get(left.id)??Infinity)-(regionSupportNextMs.get(right.id)??Infinity)||left.slot-right.slot:(independentNextFireAt.get(left.id)??Infinity)-(independentNextFireAt.get(right.id)??Infinity)||left.slot-right.slot);
    const independentActor=eligibleSupports[0]||null;
    const independentReadyAt=independentActor?(independentNextFireAt.get(independentActor.id)??Infinity):Infinity;
    let independentAction=Boolean(independentActor&&(sustainedEncounter?.regionId?(regionSupportNextMs.get(independentActor.id)??Infinity)<=nextCombatMs:independentReadyAt<=nextCardAt));
    let nextActionAt=independentAction?(sustainedEncounter?.regionId?clock:Math.max(clock,independentReadyAt)):nextCardAt;
    if (durationLimit && nextActionAt > durationLimit) { durationStopped = true; break; }
    let nextStepMs=nextCombatMs;
    if(combatClockEnabled&&independentAction){
      const fraction=clamp((nextActionAt-lastCardGaugeClock)/Math.max(.000001,gaugeReadyAt-lastCardGaugeClock),0,1);
      nextStepMs=Math.max(combatMs,lastCardCombatMs+(nextCombatMs-lastCardCombatMs)*fraction);
      if(sustainedEncounter?.regionId){
        nextStepMs=Math.max(combatMs,regionSupportNextMs.get(independentActor.id)||0);
      }
    }
    if (maxCombatDurationMs && Math.min(nextStepMs, nextChipMs()) > maxCombatDurationMs) {
      combatMs = maxCombatDurationMs; nextCombatMs = maxCombatDurationMs; durationStopped = true; break;
    }
    if(sustained&&sustained.nextAt<=Math.min(nextStepMs,nextChipMs(),maxCombatDurationMs)){
      advanceSustained();continue;
    }
    if((chipActor||wardTeam)&&nextChipMs()<=nextStepMs){resolveChipStep();continue;}
    const groupFrom=timeline.length;
    if(combatClockEnabled)combatMs=nextStepMs;
    let actionActor=null;
    try {
    const dt=Math.max(0,nextActionAt-clock);
    clock+=dt;
    if(dt>0)for (const card of actors) card.gauge = clamp(card.gauge + card.speed * dt, 0, 130);
    const ready = actors.filter(card => card.gauge >= 99.999).sort((x, y) => y.gauge - x.gauge || y.speed - x.speed || x.slot - y.slot);
    // V1813: 플레이어 속도는 전투력 비례로 자라는데(70+전투력×0.10) 몬스터는 92 고정이다.
    //   그래서 고전투력 구간에서 몬스터가 순서를 거의 못 받는다 (실측 231턴 중 0~5회).
    //   보스가 샌드백처럼 맞고만 있는 원인이라, 게이지와 무관하게
    //   "플레이어가 N번 움직이면 몬스터가 한 번" 을 보장한다.
    //   ⚠ 몬스터 행동이 늘어난 만큼 1회 피해는 낮춰 뒀다 (buildMonsterFighter 참고).
    let actor = independentAction?independentActor:reservedMercenary||ready[0];
    if(!actor)continue;
    if(independentAction){
      independentNextFireAt.set(actor.id,clock+Math.max(.0002,Number(actor.independentFireInterval||.0018)));
      if(sustainedEncounter?.regionId)regionSupportNextMs.set(actor.id,combatMs+regionSupportInterval(actor));
    }
    let repeatedMonsterAction = false;
    if (!independentAction && repeatMonsterActions > 0) {
      const repeating = alive(b).find(card => card.isMonster && String(card.id) === repeatMonsterId);
      if (repeating) {
        actor = repeating;
        actor.gauge = 100;
        repeatMonsterActions -= 1;
        repeatedMonsterAction = true;
      } else {
        repeatMonsterId = '';
        repeatMonsterActions = 0;
      }
    }
    if (!independentAction && !repeatedMonsterAction && actor.side === 'A' &&
        partyCadenceBoss?.alive && partyCadenceBoss.hp > 0 && partyActionsSinceBoss >= forcedMonsterEvery) {
      actor = partyCadenceBoss;
      actor.gauge = 100;
    }
    // Hunt monsters still need guaranteed turns after the five regular cards
    // fall. A fast surviving mercenary can otherwise monopolize the gauge for
    // the remaining hunt. Keep its extra turns free while any card is alive,
    // and keep untargetable support shots out of the monster action clock.
    const lastHuntMercenary = sustained && actor.side === 'A' && actor.isMercenary &&
      !targetableAlive(a).some(card => !card.isMercenary && !card.isIconSummon);
    if (!independentAction && (!actor.isMercenary || lastHuntMercenary) && !repeatedMonsterAction && forcedMonsterEvery > 0) {
      if (actor.side === 'A') {
        const accelerated = alive(b).filter(card => card.isMonster && card.actionFrequency > 1);
        if (accelerated.length) {
          const due = accelerated.find(card => (monsterActionCredit.get(card.id) || 0) >= Math.max(1, forcedMonsterEvery - 1));
          if (due) { actor = due; actor.gauge = 100; }
          else for (const card of accelerated) monsterActionCredit.set(card.id, (monsterActionCredit.get(card.id) || 0) + card.actionFrequency);
        } else if (++playerStreak >= forcedMonsterEvery && clock-lastApocalypseMonsterTurnAt+1e-9>=apocalypseForcedInterval) {
          const waiting = alive(b).filter(card => card.isMonster);
          if (waiting.length) {
            actor = waiting.sort((x, y) => y.gauge - x.gauge || x.slot - y.slot)[0];
            actor.gauge = 100;
          }
        }
      }
    }
    if (actor.isMonster) {
      if(actor.isApocalypse&&!repeatedMonsterAction)lastApocalypseMonsterTurnAt=clock;
      playerStreak = 0;
      if (actor.actionFrequency > 1) monsterActionCredit.set(actor.id, Math.max(0, (monsterActionCredit.get(actor.id) || 0) - Math.max(1, forcedMonsterEvery - 1)));
      if (!repeatedMonsterAction) {
        const attackCount = Math.max(1, Math.min(5, Math.floor(Number(actor.attackCount || 1))));
        repeatMonsterId = String(actor.id);
        repeatMonsterActions = attackCount - 1;
        if (repeatMonsterActions > 0) emitTimeline(timeline, clock, 'MONSTER_MULTI_ATTACK_READY', { actorId: actor.id, attackCount, label: `몬스터 ${attackCount}연속 공격` });
      }
    }
    // A grown mercenary's card-funded extra turn must not erase the independent
    // speed/catch-up gauge it has earned. A natural turn still spends 100.
    if(!independentAction&&!(actor===reservedMercenary&&mercenaryGrowthKeepsNaturalGauge(actor)))actor.gauge = Math.max(0, actor.gauge - 100);
    actor.actions += 1;
    actionActor=actor;
    if (partyCadenceBoss && !independentAction) {
      if (actor === partyCadenceBoss) partyActionsSinceBoss = 0;
      else if (actor.side === 'A' && !actor.isIconSummon) partyActionsSinceBoss += 1;
    }
    actionRandom=actor.isMercenary?mercenaryRandom[actor.side]:cardRandom;
    if(!independentAction&&!actor.isIconSummon)mercenaryTurns.acted(actor);
    if(actor.isMercenary){mercenaryActionCount += 1;mercenaryActionsBySide[actor.side] += 1;mercenaryActorActions.set(actor.id,(mercenaryActorActions.get(actor.id)||0)+1);}
    else if(!independentAction)actionCount += 1;
    const suddenDeath=Number(suddenDeathAfter||0)>0&&actionCount>Number(suddenDeathAfter||0);
    if(!independentAction)advancement?.begin(actor,!suddenDeath);
    if(suddenDeath&&!actor.isMercenary&&actionCount===Number(suddenDeathAfter||0)+1){
      emitTimeline(timeline,clock,'SUDDEN_DEATH',{action:actionCount,label:'연장전 · 회복 봉쇄 · 공격 증폭'});
    }

    // Tick/cast once per authoritative action, including normal monsters. An
    // exhausted ICON uses the ordinary attack/overtime path without extra turns.
    if(!independentAction&&iconRuntime?.beforeAction(actor,{healingAllowed:!suddenDeath}))continue;
    if(!independentAction&&techniqueRuntime?.beforeAction(actor))continue;
    coopRuntime?.beforeAction(actor);
    // V1936: 연장전에서 회복이 완전히 끊겨 생명형은 '연장전 진입 = 패배' 였다. 절반은 남긴다.
    //   대신 회복은 팀 총량에서 차감되므로 무한히 버틸 수는 없다.
    if (actor.type === 'HP' && actor.hp < actor.maxHp && !apocalypseCursed(actor) && !apocalypseSealed(actor)) {
      const sdScale = suddenDeath ? S1.regenSuddenDeathScale : 1;
      const requested = (season2Runtime?(n=>n):n=>iconHealingAmount(actor,n))(Math.max(1, Math.round(actor.maxHp * S1.regenPercent * sdScale * healerRules[actor.side].multiplier)));
      const amount = season2Runtime?season2Runtime.heal(actor,requested,{allowOvertime:true}):spendHealPool(actor.side,Math.min(actor.maxHp-actor.hp,requested));
      if (amount > 0) {
      if(!season2Runtime)actor.hp += amount;
      actor.healingDone += amount;
      emitTimeline(timeline, clock, 'REGEN', { targetId: actor.id, amount, hpAfter: actor.hp, maxHp: actor.maxHp, label: '생명형 · 지속 회복' });
      }
    }

    if (!suddenDeath && !apocalypseSealed(actor) && actor.singleHealerActive && actor.singleHealerUses < actor.singleHealerMaxUses) {
      const allyTeam = actor.side === 'A' ? a : b;
      const target = alive(allyTeam)
        .filter((card) => card.hp < card.maxHp && !apocalypseCursed(card))
        .sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp || x.slot - y.slot)[0];
      if (target) {
        const crisis = target.hp / Math.max(1, target.maxHp) <= singleHealer.crisisThresholdPercent / 100;
        const percent = crisis ? singleHealer.crisisHealPercent : singleHealer.healPercent;
        const requested=(season2Runtime?(n=>n):n=>iconHealingAmount(target,n))(Math.max(1,Math.round(target.maxHp*percent/100))),amount=season2Runtime?season2Runtime.heal(target,requested):Math.min(target.maxHp-target.hp,requested);
        if(!season2Runtime)target.hp+=amount;
        actor.healingDone += amount;
        actor.singleHealerUses += 1;
        emitTimeline(timeline, clock, 'TEAM_HEAL', {
          actorId: actor.id,
          targetId: target.id,
          amount,
          hpAfter: target.hp,
          maxHp: target.maxHp,
          crisis,
          activation: actor.singleHealerUses,
          maxActivations: actor.singleHealerMaxUses,
          label: crisis ? '생명 연결 · 위기 회복' : '생명 연결 · 아군 회복',
        });
      }
    }

    // In escort mode the carrier is the authoritative hostile target. This
    // branch intentionally runs before card target selection and dodge checks.
    // Natural monster turns may add more strikes, but the opening forced strike
    // above guarantees at least one attack even when speed/action gauges never
    // give the monster a normal turn.
    if(escortMode&&actor.isMonster){
      pushEscortStrike(actor,clock,false);
      continue;
    }

    const allEnemies=actor.side==='A'?b:a;
    const enemyTeam=coopRuntime?coopRuntime.targetTeam(actor,allEnemies):allEnemies;
    const monsterDamage=advancement&&actor.isMonster?(target,n,opt)=>applyDamage(target,n,{...opt,advancementSource:actor,advancementDirect:true}):applyDamage;
    if(castLegionRegionAction(actor,actor.side==='A'?a:b,enemyTeam,{damage:monsterDamage,knockout:t=>settleKnockout(t,timeline,clock+.00001,reviveFromMagic),emit:(type,data)=>emitTimeline(timeline,clock,type,data)}))continue;
    if(castApocalypseAction(actor,enemyTeam,{random,beforeAreaSkill:raiseZsAegis,damage:monsterDamage,damageCombined:season2Runtime?(target,normal,pierce)=>applyDamage(target,normal+pierce,{actor,direct:true,shieldPierce:normal+pierce>0?pierce/(normal+pierce):0}):null,knockout:t=>settleKnockout(t,timeline,clock+.00001,reviveFromMagic),emit:(type,data)=>emitTimeline(timeline,clock,type,data)}))continue;
    if(!independentAction&&mercenaryRuntime?.beforeAction(actor,{healingAllowed:!suddenDeath}))continue;
    // A basic action spent on the deployed structure consumes the same card
    // gauge as an attack on a fighter. It cannot also proc a hit on a card.
    if(turret?.hp>0&&actor.side==='A'&&!independentAction&&!actor.isMercenary&&!actor.isIconSummon&&!actor.isMonster){
      raiderBasicAttacks++;
      if(raiderBasicAttacks%HIDEOUT_TURRET_COMBAT.targetEvery===0){
        const damage=Math.min(turret.hp,Math.max(1,Math.round(Math.min(actor.attack,turret.maxHp*HIDEOUT_TURRET_COMBAT.hitCap))));
        turret.hp-=damage;actor.damageDealt+=damage;
        emitTimeline(timeline,clock,'HIDEOUT_TURRET_HIT',{actorId:actor.id,targetId:'HIDEOUT:TURRET',facility:'turret',
          action:actionCount,damage,targetHpAfter:turret.hp,targetMaxHp:turret.maxHp,destroyed:turret.hp===0,label:turret.hp?'포탑 피격':'포탑 파괴'});
        continue;
      }
    }
    // V2063: PVP speed assassins bypass formation to hunt living HP-unique cards.
    // Once no healer remains, normal formation targeting resumes. PVE is unchanged.
    const healerTargets = actor.type === 'SPEED' && actor.battleMode === 'PVP'
      ? targetableAlive(enemyTeam).filter(card => card.type === 'HP') : [];
    const rearMercenaryTargets=ssRearPvePriorityTargets(actor,targetableAlive(enemyTeam));
    const initialPool = rearMercenaryTargets.length ? rearMercenaryTargets : healerTargets.length ? healerTargets : targetPool(enemyTeam);
    const pool=techniqueRuntime?techniqueRuntime.filterTargets(actor,initialPool,enemyTeam):initialPool;
    if (!pool.length) break;
    const tauntGuard=actor.isMonster?pool.find(card=>card.type==='DEFENSE'&&random()<0.70):null;
    const preferredTarget=iconRuntime?.selectTarget(actor,pool);
    const target = tauntGuard||(!techniqueRuntime?preferredTarget:preferredTarget&&pool.includes(preferredTarget)?preferredTarget:null)||lowestRatioTarget(pool, random, shareCitadelTies&&actor.isMonster);
    advancement?.attempt(actor,target);
    techniqueRuntime?.singleTarget(actor,target);
    const speedCombo=isPvpSpeedCard(actor)&&!apocalypseSealed(actor);
    if(speedCombo)actor.speedBasicAttacks=(actor.speedBasicAttacks||0)+1;
    const s2Attack=!independentAction&&season2Runtime?(!actor.isMercenary&&!actor.isMonster?season2Runtime.beforeAttack(actor,target):season2Runtime.defenseOptions(target)):{};
    const hit = hitResult(actor, target, random, isBattleSuitSupport(actor)?Math.max(.1,Number(actor.independentAttackMultiplier||1)):(mercenaryRuntime?.basicMultiplier(actor)??1)*(iconRuntime?.basicMultiplier(actor)??1), false, {...hitOptions,...s2Attack,basicAttack:true,damageCapScale:mercenaryRuntime?.basicDamageCapScale(actor)??1});
    if(isBattleSuitSupport(actor)){
      // V1990: 기준 사이클(0.018) 동안의 배틀슈트 총 타격이
      //   "배틀슈트 전투력만큼의 카드 1장이 1회 공격" 과 같도록 발당 피해를 나눈다.
      //   몬스터 최소 피해 하한(1.6%)도 같이 나뉘므로 연사가 하한을 N번 먹지 않는다.
      const shotsPerCycle=Math.max(1,Number(actor.independentShotsPerCycle||1));
      // 화력 배율은 하한(MONSTER_MIN_DAMAGE_PERCENT) 적용 뒤에 곱한다. 앞에 곱하면 고전투력
      // 몬스터에서 하한에 묶여 배율이 전혀 먹지 않는다. PVE 전용이라 PVP 밸런스와 무관.
      const previousDamage=Math.max(1,Math.round(Number(hit.damage||0)/shotsPerCycle*battleSuitFirepowerBeforeV2011(actor,target)));
      hit.damage=previousDamage*BATTLE_SUIT_DAMAGE_MULTIPLIER*battleSuitOutgoingDamageScale(actor);
    }
    if(suddenDeath&&!actor.isMercenary){
      hit.dodge=false;
      const overtimeStep=Math.max(1,actionCount-Number(suddenDeathAfter||0));
      const minimumPercent=Math.min(.9,.55+overtimeStep*.012);
      hit.damage=Math.max(Number(hit.damage||0),Math.round(target.maxHp*minimumPercent+Math.max(0,target.shield)));
      hit.suddenDeath=true;
    }

    if (hit.dodge) {
      if(!independentAction)mercenaryRuntime?.afterBasic(actor,target,false);
      emitTimeline(timeline, clock, 'TURN', {
        actorId: actor.id,
        actorKind: actor.actorKind || undefined,
        damageSource: actor.damageSource || undefined,
        actionClock: isBattleSuitSupport(actor)?'INDEPENDENT_TIME_CADENCE':actor.isMercenary?'MERCENARY_ADDITIONAL':'SPEED_GAUGE',
        targetId: target.id,
        dodge: true,
        actorGaugeAfter: actor.gauge,
        targetGaugeAfter: target.gauge,
        advancementClass: target.uniqueAdvancement?.classCode || null,
        label: '속도형 · 회피'
      });
      continue;
    }

    // Echoes share one cap, protection application, magic proc and mercenary turn.
    const comboPlan=speedCombo?speedComboPlan(actor.speedBasicAttacks,hit.damage,suddenDeath?hit.damage:hit.comboDamageCap*PVP_SPEED_REFORM.comboCapScale):null;
    if(comboPlan)hit.damage=comboPlan.damage;
    if(!independentAction&&mercenaryRuntime)hit.damage=mercenaryRuntime.beforeBasicDamage(actor,target,hit.damage);
    const defendingVehicle = actor.side !== target.side && !isBattleSuitSupport(actor) && !actor.isIconSummon ? mercenaryVehicleSupport(target) : null;
    const aetherVeil = defendingVehicle?.basicGuardPercent || 0;
    const damageState = applyDamage(target, hit.damage, { shieldBonus: actor.type === 'SPEED' ? S1.speedShieldBonus : 0,actor,direct:!independentAction,shieldPierce:s2Attack.s2ShieldPierce||0,aetherVeil });
    const comboHits=comboPlan?speedComboSnapshots(damageState,comboPlan.hitCount):null;
    actor.damageDealt += damageState.hpDamage + damageState.absorbed;
    let suitPierceDamage=0;
    if(isBattleSuitSupport(actor)){
      const pierce=apocalypseSuitPierce(actor,target);
      if(pierce>0&&target.hp>0){
        const pierceState=applyDamage(target,pierce,{ignoreShield:true});
        suitPierceDamage=pierceState.hpDamage;
        damageState.hpDamage+=pierceState.hpDamage;
        actor.damageDealt+=pierceState.hpDamage;
      }
    }

    if (actor.type === 'SPEED' && !actor.speedUniqueSuppressed && !apocalypseSealed(actor)) {
      target.gauge = Math.max(0, target.gauge - 18);
      if (!speedCombo && random() < 0.28) actor.gauge = Math.min(95, actor.gauge + 35);
    }

    if(isBattleSuitSupport(actor)){
      // V1990: 배틀슈트는 한 판에 수십~백수십 발을 쏘므로 이벤트를 렌더러가 쓰는 필드만 남겨 페이로드를 줄인다.
      emitTimeline(timeline, clock, 'TURN', {
        actorId: actor.id,
        actorKind: actor.actorKind,
        damageSource: actor.damageSource,
        actionClock: 'INDEPENDENT_TIME_CADENCE',
        targetId: target.id,
        damage: damageState.hpDamage,
        absorbed: damageState.absorbed,
        critical: hit.critical,
        apocalypsePierce: suitPierceDamage||undefined,
        targetHpAfter: target.hp,
        targetMaxHp: target.maxHp,
        targetShieldAfter: target.shield
      });
    }else emitTimeline(timeline, clock, 'TURN', {
      actorId: actor.id,
      actorKind: actor.actorKind || undefined,
      damageSource: actor.damageSource || undefined,
      actionClock: actor.isMercenary?'MERCENARY_ADDITIONAL':'SPEED_GAUGE',
      targetId: target.id,
      damage: damageState.hpDamage,
      absorbed: damageState.absorbed,
      critical: hit.critical,
      penetration: hit.penetration,
      execute: hit.execute === true,
      openingPressure: hit.openingPressure === true,
      shieldBreaker: hit.shieldBreaker === true,
      advancementClass: hit.advancementClass,
      suddenDeath: hit.suddenDeath === true,
      ...(hit.vehicleSupportHit && damageState.hpDamage + damageState.absorbed > 0 ? { vehicleSupportHit: hit.vehicleSupportHit } : {}),
      ...(defendingVehicle && !defendingVehicle.basicPowerPercent && damageState.hpDamage + damageState.absorbed > 0 ? { vehicleSupportGuard: defendingVehicle.vehicle } : {}),
      ...(comboHits?{speedCombo:true,hitCount:comboHits.length,hits:comboHits,basicAttack:actor.speedBasicAttacks}:{}),
      targetHpAfter: target.hp,
      targetMaxHp: target.maxHp,
      targetShieldAfter: target.shield,
      actorGaugeAfter: actor.gauge,
      targetGaugeAfter: target.gauge
    });

    coopRuntime?.afterHit(actor,target);
    equipmentAfterBasic(actor,target,damageState.hpDamage+damageState.absorbed,{damage:applyDamage,knockout:t=>settleKnockout(t,timeline,clock+.00001,reviveFromMagic),emit:(type,data)=>emitTimeline(timeline,clock,type,data)});
    if(!independentAction&&!actor.isMercenary&&!actor.isMonster)season2Runtime?.afterAttack(actor,target,damageState);
    if(!independentAction)iconRuntime?.afterBasic(actor,target,true);
    if(!independentAction)mercenaryRuntime?.afterBasic(actor,target,true,{additional:repeatedMonsterAction});
    if(target.hp>0){
      const seal=activateMagic(actor,'ARCANE_SEAL');
      if(seal){target.magicSealCharges=Math.max(1,Math.round(Number(seal.effectValue||1)));target.magicSealSourceId=actor.id;emitTimeline(timeline,clock+0.00005,'MAGIC_CARD',magicEvent(seal,actor,target,{sealCharges:target.magicSealCharges,targetHpAfter:target.hp,targetShieldAfter:target.shield}));}

      const mark=activateMagic(actor,'DOOM_MARK');
      if(mark){
        target.doomMarks=Math.min(3,Number(target.doomMarks||0)+1);
        let markDamage=0,markAbsorbed=0,detonated=false;
        if(target.doomMarks>=3){const markState=applyDamage(target,Math.max(1,apocalypseMagicCap(target,Math.round(target.maxHp*Math.min(100,Number(mark.effectValue||0))/100))));markDamage=markState.hpDamage;markAbsorbed=markState.absorbed;target.doomMarks=0;detonated=true;actor.damageDealt+=markDamage+markAbsorbed;}
        emitTimeline(timeline,clock+0.00006,'MAGIC_CARD',magicEvent(mark,actor,target,{markStacks:target.doomMarks,detonated,damage:markDamage,absorbed:markAbsorbed,targetHpAfter:target.hp,targetMaxHp:target.maxHp,targetShieldAfter:target.shield}));
      }

      if(target.hp>0&&target.shield>0){
        const siphon=activateMagic(actor,'SHIELD_SIPHON');
        if(siphon){
          const requested=Math.round(target.shield*Math.min(100,Number(siphon.effectValue||0))/100);
          // A knight's shield scales with the boss. Limit the transfer by its recipient's HP, including against escorts.
          const recipientCap = knightBattle && actor.side === 'A' ? Math.floor(actor.maxHp * KNIGHT_GRAIL_MAX_HP_RATIO) : Infinity;
          const amount = Math.min(target.shield, recipientCap, Math.max(1, apocalypseMagicCap(target,requested,APOCALYPSE_SHIELD_SIPHON_CAP_MULTIPLIER)));
          target.shield-=amount;actor.shield+=amount;actor.maxShield=Math.max(actor.maxShield,actor.shield);
          emitTimeline(timeline,clock+0.00007,'MAGIC_CARD',magicEvent(siphon,actor,target,{shieldStolen:amount,targetShieldAfter:target.shield,actorShieldAfter:actor.shield,targetHpAfter:target.hp}));
        }
      }

      const distort=target.hp>0?activateMagic(actor,'TIME_DISTORTION'):null;
      if(distort){const amount=Math.min(95,Math.max(0,Number(distort.effectValue||0))),before=target.gauge;target.gauge=Math.max(0,target.gauge-amount);target.timeDistortionStacks=Math.min(3,Number(target.timeDistortionStacks||0)+1);emitTimeline(timeline,clock+0.00008,'MAGIC_CARD',magicEvent(distort,actor,target,{gaugeLoss:before-target.gauge,gaugeAfter:target.gauge,targetHpAfter:target.hp}));}

      const echo=target.hp>0?activateMagic(actor,'CHAIN_ECHO'):null;
      if(echo){const baseDamage=damageState.hpDamage+damageState.absorbed,echoState=applyDamage(target,Math.max(1,apocalypseMagicCap(target,Math.round(baseDamage*Math.min(200,Number(echo.effectValue||0))/100))));actor.damageDealt+=echoState.hpDamage+echoState.absorbed;emitTimeline(timeline,clock+0.00009,'MAGIC_CARD',magicEvent(echo,actor,target,{damage:echoState.hpDamage,absorbed:echoState.absorbed,echoDamage:echoState.hpDamage+echoState.absorbed,targetHpAfter:target.hp,targetMaxHp:target.maxHp,targetShieldAfter:target.shield}));}

      if(target.hp>0&&(Number(target.magicSealCharges||0)>0||Number(target.doomMarks||0)>0||Number(target.timeDistortionStacks||0)>0||Object.keys(target.apocalypseStatus||{}).length||iconRuntime?.hasDebuff(target)||season2Runtime?.hasDebuff(target)||mercenaryRuntime?.debuffs.get(target.id)&&Object.keys(mercenaryRuntime.debuffs.get(target.id)).length)){
        const purify=activateMagic(target,'PURIFY_LIGHT');
        if(purify){mercenaryRuntime?.cleanse(target);season2Runtime?.cleanse(target);iconRuntime?.cleanse(target);}
        if(purify){const apocalypseCleared=clearApocalypseStatus(target);if(Object.keys(apocalypseCleared).length)emitTimeline(timeline,clock,'APOCALYPSE_STATUS',{targetId:target.id,statuses:{},label:'정화'});const cleared={apocalypse:apocalypseCleared,seal:Number(target.magicSealCharges||0),marks:Number(target.doomMarks||0),distortion:Number(target.timeDistortionStacks||0)};target.magicSealCharges=0;target.magicSealSourceId='';target.doomMarks=0;target.timeDistortionStacks=0;const requested=Math.max(1,Math.round(target.maxHp*Math.min(100,Number(purify.effectValue||0))/100)),amount=season2Runtime?season2Runtime.heal(target,requested):Math.min(target.maxHp-target.hp,requested);if(!season2Runtime)target.hp+=amount;target.healingDone+=amount;emitTimeline(timeline,clock+0.000095,'MAGIC_CARD',magicEvent(purify,target,target,{amount,cleared,hpAfter:target.hp,maxHp:target.maxHp}));}
      }
    }

    const haste=activateMagic(actor,'FOLLOWUP_HASTE');
    if(haste){const gain=clamp(Number(haste.effectValue||0),0,95);actor.gauge=Math.min(95,actor.gauge+gain);emitTimeline(timeline,clock+0.0001,'MAGIC_CARD',{actorId:actor.id,targetId:actor.id,magicCardId:haste.id,magicCode:haste.code,magicName:haste.name,magicImageUrl:haste.imageUrl,magicEnhancementLevel:haste.enhancementLevel,effectType:haste.effectType,value:gain,gaugeAfter:actor.gauge,activation:haste.activations,maxActivations:haste.maxActivations,label:haste.name});}
    const capHasteRetaliation=(amount)=>{
      const requested=Math.max(0,Number(amount||0));
      if(!haste)return {amount:requested,prevented:0};
      const nonlethalCap=Math.max(0,Number(actor.shield||0)+Math.max(0,Number(actor.hp||0)-1));
      const applied=Math.min(requested,nonlethalCap);
      return {amount:applied,prevented:Math.max(0,requested-applied)};
    };
    const retaliate=(owner,effectType,offset,fromAttack=false)=>{if(!actor.alive||!owner.alive||owner.hp<=0)return;const magic=activateMagic(owner,effectType);if(!magic)return;const requested=Math.max(1,Math.round((fromAttack?owner.attack:owner.maxHp)*Math.min(fromAttack?500:100,Number(magic.effectValue||0))/100)),guard=capHasteRetaliation(requested);const state=applyDamage(actor,guard.amount);emitTimeline(timeline,clock+offset,'MAGIC_CARD',magicEvent(magic,owner,actor,{damage:state.hpDamage,absorbed:state.absorbed,targetHpAfter:actor.hp,targetMaxHp:actor.maxHp,targetShieldAfter:actor.shield,hasteRetaliationGuard:Boolean(haste),preventedDamage:guard.prevented}));settleKnockout(actor,timeline,clock+offset+0.00001,reviveFromMagic);};
    retaliate(target,'PUNISH_TRAP',0.0002,false);retaliate(target,'ARCANE_COUNTER',0.0003,true);

    const knockedOut = settleKnockout(target, timeline, clock, reviveFromMagic);
    if(actor.type==='ATTACK'&&actor.battleMode==='PVE'&&actor.actions>1&&actor.huntStacks<3){
      actor.huntStacks+=1;actor.attack=Math.max(1,Math.round(actor.attack*1.06));
      emitTimeline(timeline,clock+0.0005,'HUNT_ACCELERATION',{actorId:actor.id,stacks:actor.huntStacks,attackAfter:actor.attack,label:'공격형 · 사냥 가속'});
    }
    // V1936: 속도형 추격 / 공격형 연쇄 처치. 둘 다 처치 시 게이지를 회복해 재행동을 앞당긴다.
    if(knockedOut&&actor.type==='SPEED'&&S1.speedChaseGauge>0&&(actor.speedChaseUses||0)<S1.speedChaseUses){
      actor.speedChaseUses=(actor.speedChaseUses||0)+1;
      actor.gauge=Math.min(95,actor.gauge+S1.speedChaseGauge);
      emitTimeline(timeline,clock+0.0007,'HUNT_ACCELERATION',{actorId:actor.id,gaugeAfter:actor.gauge,label:'속도형 · 추격'});
    }
    if(knockedOut&&actor.type==='ATTACK'&&S1.attackChainGauge>0&&(actor.attackChainUses||0)<S1.attackChainUses){
      actor.attackChainUses=(actor.attackChainUses||0)+1;
      actor.gauge=Math.min(95,actor.gauge+S1.attackChainGauge);
      emitTimeline(timeline,clock+0.0008,'HUNT_ACCELERATION',{actorId:actor.id,gaugeAfter:actor.gauge,chain:actor.attackChainUses,label:'공격형 · 연쇄 처치'});
    }
    if(knockedOut&&actor.type==='ATTACK'&&actor.battleMode==='PVP'&&!actor.pvpTakedownUsed){
      actor.pvpTakedownUsed=true;actor.gauge=Math.min(95,actor.gauge+45);
      emitTimeline(timeline,clock+0.0006,'PVP_TAKEDOWN_CHASE',{actorId:actor.id,gaugeAfter:actor.gauge,label:'공격형 · 처치 추격'});
    }
    if (!knockedOut) {
      const crisis=!suddenDeath&&target.hp/Math.max(1,target.maxHp)<=0.30?activateMagic(target,'CRISIS_HEAL'):null;
      if(crisis){const requested=(season2Runtime?(n=>n):n=>iconHealingAmount(target,n))(Math.max(1,Math.round(target.maxHp*Math.min(100,Number(crisis.effectValue||0))/100))),amount=season2Runtime?season2Runtime.heal(target,requested):Math.min(target.maxHp-target.hp,requested);if(!season2Runtime)target.hp+=amount;target.healingDone+=amount;emitTimeline(timeline,clock+0.0004,'MAGIC_CARD',{actorId:target.id,targetId:target.id,magicCardId:crisis.id,magicCode:crisis.code,magicName:crisis.name,magicImageUrl:crisis.imageUrl,magicEnhancementLevel:crisis.enhancementLevel,effectType:crisis.effectType,value:crisis.effectValue,amount,hpAfter:target.hp,maxHp:target.maxHp,activation:crisis.activations,maxActivations:crisis.maxActivations,label:crisis.name});}
      if(!suddenDeath)maybeEmergencyHeal(target, timeline, clock, healerRules[target.side].multiplier, season2Runtime);
    }
    maybeFrontlineBreak(enemyTeam, target.side, timeline, clock);

    if (!target.alive || target.hp <= 0) continue;

    const barrierBroken=target.type==='DEFENSE'&&damageState.shieldBefore>0&&damageState.shieldAfter<=0;
    const counterAdvancement=target.uniqueAdvancement?.modifiers||{};
    const defenseCounterChance=clamp((target.defenseLineBreached?S1.counterChanceBreached:S1.counterChance)+Math.max(0,Number(counterAdvancement.counterChancePoints||0))/100,0,0.65);
    const unshieldedCounterChance=clamp(Math.max(0,Number(counterAdvancement.unshieldedCounterChancePoints||0))/100,0,0.35);
    // 전직이 없는 방어형은 V1936의 방벽 필요 조건과 RNG 소비 순서를 그대로 둔다.
    // 반격자만 방벽 파괴 순간 및 방벽 소진 뒤의 추가 반격 규칙을 사용한다.
    const hasRiposte=target.uniqueAdvancement?.classCode==='RIPOSTE';
    const counterTriggered=!apocalypseSealed(target)&&!isBattleSuitSupport(actor)&&target.type==='DEFENSE'&&(hasRiposte
      ?(barrierBroken||!S1.counterNeedsShield||target.shield>0||unshieldedCounterChance>0)
        &&(barrierBroken||random()<(target.shield>0?defenseCounterChance:unshieldedCounterChance))
      :(!S1.counterNeedsShield||target.shield>0)&&(barrierBroken||random()<defenseCounterChance));
    if (target.type === 'DEFENSE' && counterTriggered) {
        const baseCounterMultiplier=barrierBroken?(target.defenseLineBreached?0.60:0.72):(target.defenseLineBreached?S1.counterMultiplierBreached:S1.counterMultiplier);
        const counterMultiplier=clamp(baseCounterMultiplier+Math.max(0,Number(counterAdvancement.counterMultiplierPoints||0))/100,0.10,1.20);
        const counter = hitResult(target, actor, random, counterMultiplier, true);
        if(suddenDeath){counter.dodge=false;counter.damage=Math.max(Number(counter.damage||0),Math.round(actor.maxHp*.34+Math.max(0,actor.shield)));}
      if (!counter.dodge) {
        const counterGuard = capHasteRetaliation(counter.damage);
        const counterState = applyDamage(actor, counterGuard.amount, target.pvpPowerBalance?{pvpPowerSource:target}:{});
        target.damageDealt += counterState.hpDamage + counterState.absorbed;
        emitTimeline(timeline, clock + 0.001, 'COUNTER', {
          actorId: target.id,
          targetId: actor.id,
          damage: counterState.hpDamage,
          absorbed: counterState.absorbed,
          critical: counter.critical,
          advancementClass: target.uniqueAdvancement?.classCode || null,
          targetHpAfter: actor.hp,
          targetMaxHp: actor.maxHp,
          targetShieldAfter: actor.shield,
          hasteRetaliationGuard: Boolean(haste),
          preventedDamage: counterGuard.prevented,
          label: '방어형 · 반격'
        });
        const actorDown = settleKnockout(actor, timeline, clock + 0.001, reviveFromMagic);
        if (!actorDown&&!suddenDeath) maybeEmergencyHeal(actor, timeline, clock + 0.001, healerRules[actor.side].multiplier, season2Runtime);
        maybeFrontlineBreak(actor.side === 'A' ? a : b, actor.side, timeline, clock + 0.001);
        if(barrierBroken){actor.attack=Math.max(1,Math.round(actor.attack*(target.defenseLineBreached?0.95:0.90)));emitTimeline(timeline,clock+0.0015,'GUARD_BREAK_DEBUFF',{actorId:target.id,targetId:actor.id,attackAfter:actor.attack,label:'방어형 · 방벽 파쇄 반격'});}
      }
    }
    } finally {if(actionActor&&!independentAction)advancement?.end(actionActor);if(actionActor)season2Runtime?.endAction(actionActor);if(!independentAction)iconRuntime?.endAction(actionActor);if(!independentAction)techniqueRuntime?.endAction(actionActor);refreshSpeedSuppression();const statuses=finishApocalypseAction(actionActor);if(statuses)emitTimeline(timeline,clock+.00009,'APOCALYPSE_STATUS',{targetId:actionActor.id,statuses});actionRandom=cardRandom;stampCombatGroup(groupFrom,combatMs,!independentAction);}
  }

  const aRatio = teamHpRatio(a);
  const bRatio = teamHpRatio(b);
  const winner = encounterMode
    ? (targetableAlive(a).length && !targetableAlive(b).length && !pendingMonsters.length && (!sustained||sustained.bossSpawned) ? 'A' : 'B')
    : targetableAlive(a).length && !targetableAlive(b).length ? 'A'
    : targetableAlive(b).length && !targetableAlive(a).length ? 'B'
      : aRatio === bRatio ? 'DRAW' : (aRatio > bRatio ? 'A' : 'B');
  const timedOut = durationStopped || (durationLimit > 0 && clock >= durationLimit);
  const enemiesRemain = targetableAlive(b).length > 0 || pendingMonsters.length > 0 || Boolean(sustained&&!sustained.bossSpawned);
  const reason = timedOut && targetableAlive(a).length && enemiesRemain ? 'TIME_LIMIT' : (actionCount >= maxActions||mercenaryActionCount>=maxActions*2) && targetableAlive(a).length && enemiesRemain ? 'ACTION_LIMIT' : 'ELIMINATION';
  emitTimeline(timeline, clock + 0.01, 'RESULT', {
    winner,
    reason,
    actions: actionCount,
    ...(mercenaryActionCount?{mercenaryActions:mercenaryActionCount}:{}),
    duration: Number(clock.toFixed(3)),
    teamAHpPercent: Math.round(aRatio * 1000) / 10,
    teamBHpPercent: Math.round(bRatio * 1000) / 10
  });
  if(combatClockEnabled){
    const last=timeline.at(-1);
    Object.assign(last,{combatClock:SKILL_CHIP_CLOCK,combatAtMs:sustained?Math.min(maxCombatDurationMs,Math.max(combatMs,nextCombatMs)):Math.max(combatMs,nextCombatMs),combatGroup:combatGroup++,combatGroupDurationMs:0,combatEndedAtMs:combatMs});
  }

  return {
    ...(encounterMode ? {encounter: {spawned: sustained?sustained.instances.length:b.length, remaining: pendingMonsters.length,
      ...(sustained?{instances:sustained.instances,bossCheckpoint:sustainedBossCheckpoint}:{}),
      defeated: b.filter(card => !card.isIconSummon&&(!card.alive || card.hp <= 0)).length+(sustained?.defeated||0),
      pendingIds: pendingMonsters.map(card => card.id)}} : {}),
    ...(openingMercenaries.A.length||openingMercenaries.B.length?{openingMercenaries}:{}),
    ...(openingTeams?{openingTeams}:{}),
    ...(turret?{hideoutTurret:turret}:{}),
    ...(pvpPowerBalance?{pvpPowerBalance}:{}),
    winner,
    reason,
    actions: actionCount,
    ...(mercenaryActionCount?{mercenaryActions:mercenaryActionCount}:{}),
    duration: Number(clock.toFixed(3)),
    timeline,
    ...(cooperative?{combatStates}:{}),
    ...(season2Runtime?{magicSeason2:season2Runtime.snapshot()}:{}),
    ...(iconRuntime?{iconRoles:iconRuntime.snapshot()}:{}),
    ...(techniqueRuntime?{iconTechniques:techniqueRuntime.snapshot()}:{}),
    healerPenalty: healerRules,
    final: {
      A: a.map(publicFighter),
      B: b.map(publicFighter)
    }
  };
}

export function teamSummary(cards = []) {
  return {
    power: cards.reduce((sum, card) => sum + Number(card.power || 0), 0),
    basePower: cards.reduce((sum, card) => sum + Number(card.basePower || 0), 0),
    equipmentBonus: cards.reduce((sum, card) => sum + Number(card.equipmentShare || 0), 0),
    maxHp: cards.reduce((sum, card) => sum + Number(card.maxHp || 0), 0),
    attack: cards.reduce((sum, card) => sum + Number(card.attack || 0), 0),
    defense: cards.reduce((sum, card) => sum + Number(card.defense || 0), 0),
    averageSpeed: cards.length ? Math.round(cards.reduce((sum, card) => sum + Number(card.speed || 0), 0) / cards.length) : 0
  };
}

// V1990: 배틀슈트 케이던스는 카드 턴·행동력과 무관한 독립 시계다.
//   기준 사이클 = 20만 전투력 카드의 게이지 1회전(≈0.018 시계단위). 무기별 "사이클당 발수" 로
//   절대 간격을 만들고, 발당 피해는 1사이클 총합이 "배틀슈트 전투력만큼의 카드 1회 타격 × attackMultiplier"
//   가 되도록 나눈다. 느린 무기는 발당 피해가 커서 사이클 화력이 같다.
export const BATTLE_SUIT_REFERENCE_CYCLE = 0.018;
const BATTLE_SUIT_WEAPON_CADENCE = Object.freeze({
  EQ_1785427638137: { classCode: 'AR', shotsPerCycle: 15, attackMultiplier: 0.92 },
  EQ_1785961232958: { classCode: 'AR', shotsPerCycle: 10, attackMultiplier: 1.00 },
  EQ_1785961300455: { classCode: 'SNIPER', shotsPerCycle: 5, attackMultiplier: 1.58 },
  EQ_1786966923833: { classCode: 'DMR', shotsPerCycle: 8, attackMultiplier: 1.28 },
  // 동방무기상 2종은 총기별 발사 간격만 구분한다. 장비 전투력의 총 피해량은
  // 기존 기본 프로필(1.00)과 동일하게 유지해 리소스 연결이 밸런스 패치가 되지 않게 한다.
  EQ_1788486929132: { classCode: 'AR', shotsPerCycle: 15, attackMultiplier: 1.00 },
  EQ_1788486888336: { classCode: 'SNIPER', shotsPerCycle: 5, attackMultiplier: 1.00 },
  DEFAULT: { classCode: 'RIFLE', shotsPerCycle: 10, attackMultiplier: 1.00 }
});

export function battleSuitLiveRuntime(characterBonus = {}) {
  const equippedBattleSuit = characterBonus?.equippedBattleSuit && typeof characterBonus.equippedBattleSuit === 'object'
    ? characterBonus.equippedBattleSuit
    : null;
  const equippedWeapon = characterBonus?.equippedWeapon && typeof characterBonus.equippedWeapon === 'object'
    ? characterBonus.equippedWeapon
    : null;
  const pvePower = Math.max(0, Math.round(Number(characterBonus?.battleSuitPve || 0)));
  const enabled = Boolean(equippedBattleSuit && pvePower > 0);
  return {
    enabled,
    scope: 'PVE_ONLY',
    activation: 'EQUIPPED_BATTLE_SUIT',
    renderer: 'PROJECT_V_V3',
    engineRequired: true,
    damageAuthority: enabled ? 'SERVER_TIMELINE' : 'NONE',
    pvePower,
    suitCode: enabled ? String(equippedBattleSuit.code || equippedBattleSuit.itemCode || '').trim().toUpperCase() : '',
    weaponCode: enabled ? String(equippedWeapon?.code || equippedWeapon?.itemCode || '').trim().toUpperCase() : '',
    targetable: false,
    occupiesCardSlot: false
  };
}

export function buildBattleSuitFighter(battleSuit = {}, index = 5) {
  const power = Math.max(0, Math.round(Number(battleSuit.pvePower ?? battleSuit.power ?? 0)));
  if (!power) return null;
  const code = String(battleSuit.code || battleSuit.itemCode || 'BATTLE_SUIT').trim().toUpperCase();
  const weapon = battleSuit.weapon && typeof battleSuit.weapon === 'object' ? battleSuit.weapon : {};
  const weaponCode = String(battleSuit.weaponCode || weapon.code || weapon.itemCode || '').trim().toUpperCase();
  const cadence = BATTLE_SUIT_WEAPON_CADENCE[weaponCode] || BATTLE_SUIT_WEAPON_CADENCE.DEFAULT;
  const fighter = buildFighter({
    id: `BATTLE_SUIT:${code}`,
    title: String(battleSuit.name || '배틀슈트'),
    name: String(battleSuit.accountNickname || battleSuit.ownerName || '계정 배틀슈트'),
    rarity: String(battleSuit.rarity || 'BATTLE_SUIT'),
    image: String(battleSuit.battleSprite || battleSuit.image || ''),
    power,
    effectivePower: power,
    power_type: 'NONE'
  }, index, 'A', null, 'PVE');
  fighter.id = `A:SUPPORT:BATTLE_SUIT:${code}`;
  fighter.cardId = `BATTLE_SUIT:${code}`;
  fighter.row = 'SUPPORT';
  fighter.actorKind = 'BATTLE_SUIT';
  fighter.damageSource = 'BATTLE_SUIT_INDEPENDENT';
  fighter.isBattleSuit = true;
  fighter.untargetable = true;
  fighter.weaponCode = weaponCode;
  fighter.weaponClass = cadence.classCode;
  fighter.actionClock = 'INDEPENDENT_TIME_CADENCE';
  fighter.usesSpeedGauge = false;
  fighter.consumesBattleAction = false;
  fighter.independentShotsPerCycle = Math.max(1, Math.round(cadence.shotsPerCycle));
  fighter.independentAttackSpeed = (isSxSuit(code)||isZsSuit(code))?SX_ATTACK_SPEED:1;
  // Attack speed changes the firing interval independently of the per-hit divisor.
  fighter.independentFireInterval = BATTLE_SUIT_REFERENCE_CYCLE / fighter.independentShotsPerCycle / fighter.independentAttackSpeed;
  fighter.independentOpeningDelay = fighter.independentFireInterval * .35;
  fighter.independentAttackMultiplier = cadence.attackMultiplier;
  fighter.skillChips = SKILL_CHIP_RUNTIME_ENABLED?normalizeSkillChipCodes(battleSuit.skillChips):[];
  fighter.speed = 0;
  fighter.maxHp = 1;
  fighter.hp = 1;
  fighter.defense = 0;
  fighter.shield = 0;
  fighter.maxShield = 0;
  fighter.gauge = 0;
  return fighter;
}

export function buildMonsterFighter(monster = {}) {
  const power = Math.max(1, Number(monster.battle_power ?? monster.battlePower ?? monster.power ?? 1));
  const isBoss = Number(monster.is_boss ?? monster.isBoss ?? 0) === 1 || monster.isBoss === true;
  const statCapsUnlocked = monster.pve_stat_caps_unlocked === true;
  const difficultyHpPercent = clamp(Number(monster.pve_hp_percent ?? 100), 100, 1200);
  const difficultyAttackPercent = clamp(Number(monster.pve_attack_percent ?? 100), 100, statCapsUnlocked?Number.MAX_SAFE_INTEGER:1200);
  const difficultyDefensePercent = clamp(Number(monster.pve_defense_percent ?? 100), 100, statCapsUnlocked?Number.MAX_SAFE_INTEGER:1200);
  const difficultySpeedPercent = clamp(Number(monster.pve_speed_percent ?? 100), 100, 500);
  const difficultyShieldPercent = clamp(Number(monster.pve_shield_percent ?? 0), 0, 300);
  const attackCount = Math.max(1, Math.min(5, Math.floor(Number(monster.pve_attack_count ?? 1))));
  const actionFrequency = Math.max(1, Math.min(5, Math.floor(Number(monster.pve_action_frequency ?? 1))));
  const forcedActionEvery = Math.max(0, Math.min(20, Math.floor(Number(monster.pve_forced_action_every ?? 0))));
  // V1975: pveDifficultyRuntime 이 engineMonster.pve_difficulty 로 넘긴다. 아포칼립스만 하한 스케일링 대상.
  const isApocalypse = String(monster.pve_difficulty || '').toUpperCase() === 'APOCALYPSE';
  // V1319: 몬스터의 위협성은 유지하되 방어 누적으로 전투가 과도하게 길어지지 않도록 재조정한다.
  // DB 전투력은 그대로 두고 V2 환산 단계의 PVE 전용 배수만 변경한다.
  const hpBuffPercent = isBoss ? 10 : 5;
  const attackBuffPercent = isBoss ? 40 : 30;
  const defenseBuffPercent = isBoss ? 18 : 10;
  // V1812: 플레이어와 같은 비율로 낮춘다 (4.6/4.0 → 2.53/2.20, ×0.55).
  //   한쪽만 건드리면 승패가 바뀐다.
  const baseHp = Math.max(500, Math.round(power * (isBoss ? 2.53 : 2.20)));
  // V1813: 강제 행동으로 몬스터 공격 횟수가 0~5회 → 10~15회로 늘었다.
  //   기존 계수(0.205/0.175)를 그대로 두면 4개 덱 구성 전부 승률 0%·전원 사망이었다.
  //   1회 피해를 낮춰 총 피해량을 맞춘다. 지금은 1대에 카드 최대HP의 약 36%,
  //   즉 세 대면 카드 하나가 죽는다. 맞는 게 보이되 전멸하지는 않는 지점.
  // V1902: 보스와 일반 몬스터의 차이가 거의 없었다(공격 0.0513 vs 0.0438, 약 17%).
  //   보스만 올려 "보스는 확실히 세다"를 만든다. 일반 몬스터는 그대로 둔다.
  const baseAttack = Math.max(20, Math.round(power * (isBoss ? 0.065 : 0.0438)));
  const baseDefense = Math.max(1, Math.round(power * (isBoss ? 0.105 : 0.082)));
  const maxHp = Math.max(500, Math.round(baseHp * (1 + hpBuffPercent / 100) * difficultyHpPercent / 100));
  const attack = Math.max(20, Math.round(baseAttack * (1 + attackBuffPercent / 100) * difficultyAttackPercent / 100));
  const defense = Math.max(1, Math.round(baseDefense * (1 + defenseBuffPercent / 100) * difficultyDefensePercent / 100));
  const speed = Math.max(55, Math.round((isBoss ? 104 : 92) * difficultySpeedPercent / 100));
  const startingShield = Math.max(0, Math.round(maxHp * difficultyShieldPercent / 100));
  return {
    id: `B:0:MONSTER:${String(monster.id || 0)}`,
    cardId: `MONSTER:${String(monster.id || 0)}`,
    side: 'B', slot: 0, row: 'FRONT',
    ...(['MELEE','RANGED','CAST'].includes(monster.attackStyle)?{attackStyle:monster.attackStyle}:{}),
    title: String(monster.name || 'MONSTER'), memberName: '',
    grade: isBoss ? 'BOSS' : 'MONSTER', image: String(monster.image_url || monster.image || ''),
    focusX: 50, focusY: 50, breakthroughLevel: 0,
    basePower: Math.round(power), equipmentShare: 0, power: Math.round(power),
    type: 'NONE', typeLabel: isBoss ? '보스' : '몬스터', uniqueAbility: null,
    maxHp, hp: maxHp, attack, defense, speed, shield: startingShield, maxShield: startingShield, gauge: isBoss ? 12 : 4,
    pveBuffs: { hpPercent: hpBuffPercent, attackPercent: attackBuffPercent, defensePercent: defenseBuffPercent, difficultyHpPercent, difficultyAttackPercent, difficultyDefensePercent, difficultySpeedPercent, difficultyShieldPercent, attackCount, actionFrequency, forcedActionEvery },
    alive: true, emergencyUsed: false, survivalUsed: false, frontlineAnnounced: false,
    actions: 0, damageDealt: 0, healingDone: 0, isMonster: true, isBoss, attackCount, actionFrequency, statCapsUnlocked, forcedActionEvery, isApocalypse,
    ...(isBoss&&isApocalypse&&monster.apocalypseHunt===true?{isApocalypseHuntBoss:true}:{})
  };
}

function forcePveMonsterSurvivalLoss(result = {}) {
  if (!['ACTION_LIMIT','TIME_LIMIT'].includes(result.reason)) return result;
  const monsterAlive = (result.final?.B || []).some(card => Number(card.hp || 0) > 0);
  if (!monsterAlive) return result;
  const timeline = (result.timeline || []).map(event => event.type === 'RESULT'
    ? { ...event, winner: 'B', reason: 'MONSTER_SURVIVED', originalWinner: result.winner, originalReason: result.reason }
    : event);
  return { ...result, winner: 'B', reason: 'MONSTER_SURVIVED', originalWinner: result.winner, originalReason: result.reason, timeline };
}

// Opt-in common PVE encounter contract. No production route enables this until
// the complete PVE overhaul is reviewed. Existing single-monster calls are unchanged.
function preparePveEncounter(encounter) {
  if (!encounter || !Array.isArray(encounter.instances) || encounter.instances.length < 2 || encounter.instances.length > 45) throw new Error('INVALID_PVE_ENCOUNTER');
  const {initialCount, maxActions, maxDuration, forcedMonsterEvery} = encounter;
  if (!Number.isInteger(initialCount) || initialCount < 1 || initialCount > 5 || initialCount >= encounter.instances.length || encounter.instances.length - initialCount > 40 ||
      !Number.isInteger(maxActions) || maxActions < 1 || maxActions > 600 || !Number.isFinite(maxDuration) || maxDuration <= 0 || maxDuration > 4 ||
      !Number.isInteger(forcedMonsterEvery) || forcedMonsterEvery < 1 || forcedMonsterEvery > 20) throw new Error('INVALID_PVE_ENCOUNTER_LIMITS');
  const ids = new Set();
  const fighters = encounter.instances.map(row => {
    if (!row || typeof row.instanceId !== 'string' || !/^[A-Za-z0-9_:-]{1,100}$/.test(row.instanceId) || ids.has(row.instanceId) ||
        !Number.isInteger(row.slot) || row.slot < 0 || row.slot > 4 || !Number.isFinite(row.monster?.battle_power) || row.monster.battle_power <= 0) throw new Error('INVALID_PVE_ENCOUNTER_INSTANCE');
    ids.add(row.instanceId);
    const fighter = buildMonsterFighter(row.monster);
    return {...fighter, id:`B:${row.slot}:ENCOUNTER:${row.instanceId}`, slot:row.slot, encounterAfterClear:row.afterClear === true};
  });
  const initial = fighters.slice(0, initialCount);
  if (new Set(initial.map(row => row.slot)).size !== initial.length || initial.some(row => row.encounterAfterClear)) throw new Error('INVALID_PVE_ENCOUNTER_INITIAL');
  return {initial, pending:fighters.slice(initialCount), maxActions, maxDuration, forcedMonsterEvery};
}

export function buildAvatarMercenaryFighter(snapshot,side,mode,percent=0){
  if(!snapshot||avatarPowerScale(percent)===1)return buildMercenaryFighter(snapshot,side,mode,buildFighter);
  const fixed=snapshot.statMode==='RANK_FIXED';
  const prepared=fixed?snapshot:{...snapshot,stats:Object.fromEntries(Object.entries(snapshot.stats||{}).map(([key,value])=>[key,avatarScaledPower(value,percent)]))};
  const fighter=buildMercenaryFighter(prepared,side,mode,(card,...args)=>buildFighter(avatarPoweredCard(card,percent),...args));
  if(fighter){fighter.power=avatarScaledPower(fighter.power,percent);fighter.basePower=avatarScaledPower(fighter.basePower,percent);}
  return fighter;
}

function battleMercenaryFighters({cards,single,rows,side,mode,avatarPowerPercent=0,review=false}){
  const prepared=Boolean(review)||COMPANION_RELEASE.dualMercenaries;
  const selections=prepared&&rows!==undefined?rows:single?[single]:[];
  if(prepared&&rows!==undefined){if(single)throw Error('AMBIGUOUS_MERCENARY_PARTY');validatePreparedMercenaries(selections);}
  if(selections.length&&(cards.length!==5||new Set(cards.map(c=>String(c.id))).size!==5||cards.some(c=>c.isMercenary||/^V-\d{3}$/.test(String(c.id)))))throw Error('INVALID_MERCENARY_PARTY');
  return selections.map((row,index)=>{const fighter=buildAvatarMercenaryFighter(row,side,mode,avatarPowerPercent);return fighter?{...fighter,slot:5+index}:null;}).filter(Boolean);
}

export function buildPvePlayerTeam({seasonEquipment=null,cards=[],characterBonus=0,battleSuit=null,mercenary=null,mercenaries,pveEquipmentRuntime=null,[COMPANION_PREPARATION_REVIEW]:companionReview=false}={}) {
  const avatarPowerPercent=pveEquipmentRuntime?.avatarPowerPercent||0;
  const withBonus = distributePveEquipment(applyTypeStacking(cards), Math.max(0, Number(characterBonus || 0)),pveEquipmentRuntime?.wornGearPower);
  const teamA = withBonus.map((card, index) => buildFighter(avatarPoweredCard(card,avatarPowerPercent), index, 'A', card.uniqueAbility || null, 'PVE'));
  const battleSuitFighter = battleSuit ? buildBattleSuitFighter(avatarPowerPercent?{...battleSuit,pvePower:avatarScaledPower(battleSuit.pvePower??battleSuit.power,avatarPowerPercent)}:battleSuit, teamA.length) : null;
  if(mercenary&&(cards.length!==5||new Set(cards.map(c=>String(c.id))).size!==5))throw Error('INVALID_MERCENARY_PARTY');
  const mercenaryFighters=battleMercenaryFighters({cards,single:mercenary,rows:mercenaries,side:'A',mode:'PVE',avatarPowerPercent,review:companionReview}),mercenaryFighter=mercenaryFighters[0]||null;
  if(battleSuitFighter&&mercenaryFighters.length>1)battleSuitFighter.slot=7;
  const simulationTeamA = [...teamA,...(battleSuitFighter?[battleSuitFighter]:[]),...mercenaryFighters];
  applyPveEquipmentGrowth(simulationTeamA,pveEquipmentRuntime);
  applySeasonFighterBonus(simulationTeamA,seasonEquipment||pveEquipmentRuntime?.seasonS1,'PVE');
  return {teamA,battleSuitFighter,mercenaryFighter,mercenaryFighters,simulationTeamA};
}

export function createPveBattleV2({ seasonEquipment = null, cards = [], magicCards = [], characterBonus = 0, battleSuit = null, mercenary = null, mercenaries, [COMPANION_PREPARATION_REVIEW]: companionReview = false, pet = null, pveEquipmentRuntime = null, monster = {}, seed = 1, ultimateDamage = 0, bossUltimatePercent = 0, bossUltimateCapPercent = 100, singleHealerBonus = {}, escortObjective = null, encounter = null, [Z_BODY_AREA_REVIEW]: zAreaReview = false, [X_BODY_AREA_REVIEW]: xAreaReview = false, [MAGIC_SEASON2_REVIEW]: season2Review = false } = {}) {
  const encounterPlan = encounter === null ? null : preparePveEncounter(encounter);
  if (encounterPlan && (cards.length !== 5 || new Set(cards.map(card => String(card.id))).size !== 5 || escortObjective)) throw new Error('INVALID_PVE_ENCOUNTER_PARTY');
  const {teamA,battleSuitFighter,mercenaryFighter,mercenaryFighters,simulationTeamA}=buildPvePlayerTeam({seasonEquipment,cards,characterBonus,battleSuit,mercenary,mercenaries,pveEquipmentRuntime,[COMPANION_PREPARATION_REVIEW]:companionReview});
  const mercenaryIds=new Set(mercenaryFighters.map(actor=>actor.id));
  const legion=encounterPlan?null:buildApocalypseLegion(monster,buildMonsterFighter);
  const teamB = encounterPlan ? encounterPlan.initial : legion || [buildMonsterFighter(monster)];
  const forcedMonsterEvery = encounterPlan ? encounterPlan.forcedMonsterEvery : escortObjective ? 4 : (teamB[0]?.forcedActionEvery > 0 ? teamB[0].forcedActionEvery : (teamB[0]?.isBoss ? 8 : 12));
  const simulated = simulateBattleV2Preview({
    [MAGIC_SEASON2_REVIEW]:season2Review,
    [Z_BODY_AREA_REVIEW]:zAreaReview,
    [X_BODY_AREA_REVIEW]:xAreaReview,
    teamA:simulationTeamA, teamB, magicA:magicCards, seed, maxActions: encounterPlan ? encounterPlan.maxActions : 2000, maxDuration: encounterPlan ? encounterPlan.maxDuration : 4.0,
    reinforcements: encounterPlan ? encounterPlan.pending : [],
    // V1813: 플레이어 15회마다 몬스터 1회를 보장한다. PVP 는 끈 채로 둔다.
    // V1837: 호송작전만 주기를 15 → 4 로 줄인다. 차량이 자주 맞아야
    //   호송이라는 긴장감이 생긴다. 이 값은 "몇 번 때리나" 만 정하고
    //   실제 차량 피해량은 서버의 구간 공식이 따로 정하므로
    //   난이도는 흔들리지 않는다. 다른 PVE 는 15 그대로다.
    // V1902: 보스는 8행동마다(기존 15) 한 번 끼어든다. 한 판에서 보스가 움직이는
    //   횟수가 약 두 배가 되므로 "보스가 샌드백" 느낌이 사라진다.
    //   일반 몬스터는 12 로만 살짝 올린다.
    forcedMonsterEvery,
    openingPlayerUltimateDamage: ultimateDamage,
    openingBossUltimatePercent: legion ? 0 : bossUltimatePercent,
    bossUltimateCapPercent,
    healerPenalty: true,
    singleHealerBonus,
    escortObjective,pets:pet?{A:pet}:null,petMode:'PVE',[COMPANION_PREPARATION_REVIEW]:companionReview?{mode:'PVE'}:null
  });
  // PVE는 제한 행동까지 몬스터가 살아 있으면 잔여 HP 비율과 무관하게 실패한다.
  const battleSuitActorId = battleSuitFighter?.id || '';
  const appliedDamage = event => event?.type==='ICON_SKILL'
    ? (event.hits||[]).reduce((sum,hit)=>sum+Math.max(0,Number(hit.damage||0))+Math.max(0,Number(hit.absorbed||0)),0)
    : Math.max(0, Number(event?.damage || 0)) + Math.max(0, Number(event?.absorbed || 0));
  const battleSuitEvents = battleSuitActorId
    ? simulated.timeline.filter(event => String(event?.actorId || '') === battleSuitActorId && event.type === 'TURN')
    : [];
  const battleSuitDamage = battleSuitEvents.reduce((sum, event) => sum + appliedDamage(event), 0);
  const chipEvents=simulated.timeline.filter(event=>event.type==='SKILL_CHIP_HIT'&&event.actorId===battleSuitActorId);
  const intrinsicDamage=chipEvents.filter(event=>event.damageSource==='BATTLE_SUIT_INTRINSIC_SKILL').reduce((sum,event)=>sum+appliedDamage(event),0);
  const skillChipAppliedDamage=chipEvents.reduce((sum,event)=>sum+appliedDamage(event),0)-intrinsicDamage;
  const cardDamage = simulated.timeline.reduce((sum, event) => {
    const actorId = String(event?.sourceAttackerId || event?.actorId || '');
    return actorId.startsWith('A:') && actorId !== battleSuitActorId && !mercenaryIds.has(actorId) ? sum + appliedDamage(event) : sum;
  }, 0);
  const ultimateAppliedDamage = simulated.timeline.filter(event => event.type === 'PVE_ULTIMATE').reduce((sum, event) => sum + appliedDamage(event), 0);
  const canonicalResult = {
    ...simulated,
    final: {
      ...simulated.final,
      A: (simulated.final?.A || []).filter(card => String(card?.id || '') !== battleSuitActorId&&!card.isMercenary),
      ...(mercenaryFighter?{mercenaries:{A:simulated.final.A.filter(card=>card.isMercenary),B:[]}}:{})
    },
    supports: {
      A: battleSuitFighter ? [{
        ...publicFighter(battleSuitFighter),
        damageDealt: battleSuitDamage+skillChipAppliedDamage+intrinsicDamage,
        ...(intrinsicDamage?{intrinsicSkillDamage:intrinsicDamage}:{}),
        skillChipDamage:skillChipAppliedDamage,
        actions: battleSuitEvents.length,
        authoritative: true,
        damageAuthority: 'SERVER_TIMELINE'
      }] : [],
      B: []
    },
    damageBreakdown: {
      cards: cardDamage,
      ...(mercenaryFighter?{mercenary:simulated.timeline.filter(e=>mercenaryIds.has(e.sourceAttackerId||e.actorId)).reduce((s,e)=>s+appliedDamage(e),0)}:{}),
      battleSuit: battleSuitDamage,
      skillChips:skillChipAppliedDamage,
      ...(intrinsicDamage?{battleSuitSkills:intrinsicDamage}:{}),
      ultimate: ultimateAppliedDamage,
      total: cardDamage + battleSuitDamage + skillChipAppliedDamage + intrinsicDamage + ultimateAppliedDamage+(mercenaryFighter?simulated.timeline.filter(e=>mercenaryIds.has(e.sourceAttackerId||e.actorId)).reduce((s,e)=>s+appliedDamage(e),0):0),
      authority: 'SERVER_TIMELINE'
    }
  };
  const result = forcePveMonsterSurvivalLoss(canonicalResult);
  return {
    schemaVersion: 2,
    engine: 'BATTLE_ENGINE_V2',
    playbackSpeed: 1.3,
    seed: Number(seed) >>> 0,
    rules: { ...(legion?{enemyFormation:'BOSS_WITH_SIX_MINIONS',enemyCount:7,apocalypseSkillSchedule:'BOSS_ACTION_1_2_3',victoryCondition:'ALL_ENEMIES_DEFEATED'}:{}), hpMode: 'POWER_DISTRIBUTED', formation: 'FRONT_2_BACK_3_PLUS_BATTLE_SUIT_SUPPORT', actionMode: escortObjective?'ESCORT_OBJECTIVE_PRIORITY':'SPEED_GAUGE_WITH_INDEPENDENT_BATTLE_SUIT', damageCapPercent: 46, bossUltimateCapPercent: clamp(bossUltimateCapPercent, 100, 500), maxActions: encounterPlan ? encounterPlan.maxActions : 2000, maxDuration: encounterPlan ? encounterPlan.maxDuration : 4.0, timeoutRule: 'MONSTER_SURVIVES_LOSE', monsterBuffMode: 'PVE_SEPARATE_HP_ATK_DEF_SHIELD_REPEAT', forcedMonsterEvery, monsterAttackCount:teamB[0]?.attackCount||1,monsterActionFrequency:teamB[0]?.actionFrequency||1,...(teamB[0]?.statCapsUnlocked?{monsterStatCapsUnlocked:true,monsterDamageCapPercent:null,monsterDefenseReductionCapPercent:null}:{}), monsterShieldPercent:teamB[0]?.pveBuffs?.difficultyShieldPercent||0, monsterMinDamagePercent: escortObjective||teamB[0]?.statCapsUnlocked ? 0 : MONSTER_MIN_DAMAGE_PERCENT * 100, apocalypseFloorScaling: teamB[0]?.isApocalypse ? { gain: APOCALYPSE_FLOOR_GAIN, min: APOCALYPSE_FLOOR_SCALE_MIN, max: APOCALYPSE_FLOOR_SCALE_MAX } : null, apocalypseRules: teamB[0]?.isApocalypse ? { ...APOCALYPSE_RULES, magicEffectCap: 'ONE_FLOORED_HIT_PER_ACTIVATION', battleSuitPierce: 'SHIELD_IGNORING_MAXHP_PERCENT_PER_SHOT' } : null, escortObjectivePriority:Boolean(escortObjective), escortForcedOpeningStrike:Boolean(escortObjective), battleSuitDamageAuthority:battleSuitFighter?'SERVER_TIMELINE':'NONE', battleSuitActionClock:battleSuitFighter?'INDEPENDENT_TIME_CADENCE':'NONE', battleSuitFireInterval:battleSuitFighter?battleSuitFighter.independentFireInterval:0, battleSuitShotsPerCycle:battleSuitFighter?battleSuitFighter.independentShotsPerCycle:0, battleSuitReferenceCycle:BATTLE_SUIT_REFERENCE_CYCLE, battleSuitPveFirepower:BATTLE_SUIT_PVE_FIREPOWER, battleSuitDamageMultiplier:BATTLE_SUIT_DAMAGE_MULTIPLIER, battleSuitConsumesAction:false, battleSuitUsesSpeedGauge:false, battleSuitTargetable:false, battleSuitOccupiesCardSlot:false, healerDuplicatePenalty: { 2: 60, 3: 75, 4: 85, 5: 90 }, healerPenaltyScope: 'PVE_PVP_HP_RECOVERY_AND_2PLUS_SURVIVE_DISABLED', singleHealerBonus: normalizeSingleHealerBonus(singleHealerBonus), dbTimelineWrites: 0 },
    ...(encounterPlan ? {encounter: {schemaVersion:1, initialIds:teamB.map(row => row.id), instances:[...teamB,...encounterPlan.pending].map(publicFighter),
      maxActions:encounterPlan.maxActions, maxDuration:encounterPlan.maxDuration, forcedMonsterEvery,
      stateContinuity:['HP','SHIELD','GAUGE','MAGIC_BUDGET','REVIVE_BUDGET','BATTLE_SUIT_CLOCK'], fixedEnemyStats:true}} : {}),
    teams: {
      A: { ...(pveEquipmentRuntime?.vehicleTransit ? {vehicleTransit:pveEquipmentRuntime.vehicleTransit} : {}), ...(pveEquipmentRuntime?.equipmentSetVisual?{equipmentSetVisual:pveEquipmentRuntime.equipmentSetVisual}:{}), summary: teamSummary(simulated.openingTeams?.A.filter(c=>!c.isBattleSuit)||(mercenaryFighter?[...teamA,...simulated.openingMercenaries.A]:teamA)), cards: simulated.openingTeams?.A.filter(c=>!c.isMercenary&&!c.isBattleSuit)||teamA.map(publicFighter),...(mercenaryFighter?{mercenaries:simulated.openingMercenaries.A}:{}),...(pet?{pet}:{}), supports: battleSuitFighter ? [{ ...publicFighter(battleSuitFighter), authoritative: true, damageAuthority: 'SERVER_TIMELINE' }] : [] },
      B: { summary: teamSummary(teamB), cards: teamB.map(publicFighter) }
    },
    result
  };
}


// V1975: 아포칼립스 권장 전투력 추정. 몬스터 목록의 "권장 전투력/POWER DELTA" 가 표시 전투력
//   (기본 × 도전 배수 2.34)을 쓰고 있었는데, 실제 승패는 하한 스케일링·연타·강제행동·실드로 정해져
//   표시값과 무관했다(엘릭 표시 469만 / 실제 필요 ≈ 1,045만, 전역기본값이면 ≈ 242만).
//   그래서 공식 대신 엔진을 그대로 돌려 "승률 50% 를 넘는 최소 덱 전투력" 을 이분탐색으로 찾는다.
//   기준 덱 = 생명1·방어2·공격1·속도1, 카드 55% / 장비 45% 배분. 호출 비용 ≈ 30~60ms → 호출 측에서 캐시.
export function estimateApocalypseRecommendedPower(monster = {}, { bossUltimatePercent = 0, bossUltimateCapPercent = 500, seeds = 6, steps = 8 } = {}) {
  const base = Math.max(1, Number(monster.battle_power ?? monster.battlePower ?? 1));
  const types = ['HP', 'DEFENSE', 'DEFENSE', 'ATTACK', 'SPEED'];
  const winRate = deck => {
    const cardPower = Math.max(1, Math.round(deck * 0.55 / 5)), equipment = Math.max(0, Math.round(deck * 0.45));
    const cards = types.map((type, index) => ({ id: `EST:${index}`, power_type: type, power: cardPower, rarity: 'FUR', breakthrough_level: 10 }));
    let wins = 0;
    for (let seed = 1; seed <= seeds; seed++) {
      if (createPveBattleV2({ cards, characterBonus: equipment, monster, seed: seed * 7919, bossUltimatePercent, bossUltimateCapPercent }).result.winner === 'A') wins++;
    }
    return wins / seeds;
  };
  let lo = base * 0.1, hi = base * 8;
  if (winRate(hi) < 0.5) return Math.max(10000, Math.round(hi / 10000) * 10000);
  if (winRate(lo) >= 0.5) return Math.max(10000, Math.round(lo / 10000) * 10000);
  for (let i = 0; i < steps; i++) { const mid = (lo + hi) / 2; if (winRate(mid) >= 0.5) hi = mid; else lo = mid; }
  return Math.max(10000, Math.round(hi / 10000) * 10000);
}

export function resolvePvpOutcome(result, teamA, teamB) {
  if (!result) return result;
  const finalA = (Array.isArray(result.final?.A) ? result.final.A : []).filter(card=>!card.isIconSummon);
  const finalB = (Array.isArray(result.final?.B) ? result.final.B : []).filter(card=>!card.isIconSummon);
  if (!finalA.length && !finalB.length) return result;
  const aliveA = finalA.filter(card => Number(card.hp || 0) > 0).length;
  const aliveB = finalB.filter(card => Number(card.hp || 0) > 0).length;
  const hpRatio = cards => {
    const current = cards.reduce((sum, card) => sum + Math.max(0, Number(card.hp || 0)) + Math.max(0, Number(card.shield || 0)), 0);
    const maximum = cards.reduce((sum, card) => sum + Math.max(0, Number(card.maxHp || 0)) + Math.max(0, Number(card.maxShield || 0)), 0);
    return maximum > 0 ? current / maximum : 0;
  };
  const ratioA = hpRatio(finalA);
  const ratioB = hpRatio(finalB);
  const sumA = teamSummary(teamA);
  const sumB = teamSummary(teamB);
  const originalReason = String(result.reason || '').toUpperCase();
  let winner = result.winner;
  let reason = originalReason;
  if (aliveA > 0 && aliveB === 0) {
    winner = 'A';
    reason = 'ELIMINATION';
  } else if (aliveB > 0 && aliveA === 0) {
    winner = 'B';
    reason = 'ELIMINATION';
  } else if (!['ACTION_LIMIT', 'TIME_LIMIT'].includes(originalReason)) {
    return { ...result, survivorCount: { A: aliveA, B: aliveB } };
  } else if (aliveA !== aliveB) {
    winner = aliveA > aliveB ? 'A' : 'B';
    reason = 'SURVIVOR_COUNT';
  } else if (ratioA !== ratioB) {
    winner = ratioA > ratioB ? 'A' : 'B';
    reason = 'HP_RATIO_TIEBREAK';
  } else {
    // 생존 수와 잔여 체력까지 같을 때만 편성 전투력, 완전 동률은 기존 공격자 우선 규칙을 사용한다.
    winner = sumA.power >= sumB.power ? 'A' : 'B';
    reason = 'POWER_TIEBREAK';
  }
  const patchedTimeline = (result.timeline || []).map(event => event.type === 'RESULT'
    ? { ...event, winner, reason, originalReason, survivorCountA: aliveA, survivorCountB: aliveB, teamAHpPercent: Math.round(ratioA * 1000) / 10, teamBHpPercent: Math.round(ratioB * 1000) / 10 }
    : event);
  return { ...result, winner, reason, originalReason, survivorCount: { A: aliveA, B: aliveB }, timeline: patchedTimeline };
}

export function createPvpBattleV2({ hideoutDefenses = [], hideoutDefenseVersion = HIDEOUT_TURRET_COMBAT.version, attackerSeasonEquipment = null, defenderSeasonEquipment = null, attackerEquipmentSetVisual = null, defenderEquipmentSetVisual = null, attackerVehicleTransit = null, defenderVehicleTransit = null, attackerCards = [], defenderCards = [], attackerMagicCards = [], defenderMagicCards = [], attackerMercenary = null, defenderMercenary = null, attackerMercenaries, defenderMercenaries, [COMPANION_PREPARATION_REVIEW]: companionReview = false, attackerPet = null, defenderPet = null, attackerEquipmentBonus = 0, defenderEquipmentBonus = 0, attackerWornGearPower, defenderWornGearPower, attackerAvatarPowerPercent = 0, defenderAvatarPowerPercent = 0, seed = 1, singleHealerBonus = {}, [MAGIC_SEASON2_REVIEW]: season2Review = false, pvpBalanceVersion, [PVP_POWER_BALANCE_REVIEW]: powerReview } = {}) {
  const powerEnabled=pvpPowerEnabled({pvpBalanceVersion,[PVP_POWER_BALANCE_REVIEW]:powerReview});
  const attackerWithEquipment = distributeEquipment(applyTypeStacking(attackerCards), Math.max(0, Number(attackerEquipmentBonus || 0)),attackerWornGearPower);
  const defenderWithEquipment = distributeEquipment(applyTypeStacking(defenderCards), Math.max(0, Number(defenderEquipmentBonus || 0)),defenderWornGearPower);
  const teamA = attackerWithEquipment.map((card, index) => buildFighter(avatarPoweredCard(card,attackerAvatarPowerPercent), index, 'A', card.uniqueAbility || null, 'PVP'));
  const teamB = defenderWithEquipment.map((card, index) => buildFighter(avatarPoweredCard(card,defenderAvatarPowerPercent), index, 'B', card.uniqueAbility || null, 'PVP'));
  if((attackerMercenary&&(attackerCards.length!==5||new Set(attackerCards.map(c=>String(c.id))).size!==5))||(defenderMercenary&&(defenderCards.length!==5||new Set(defenderCards.map(c=>String(c.id))).size!==5)))throw Error('INVALID_MERCENARY_PARTY');
  const mercenariesA=battleMercenaryFighters({cards:attackerCards,single:attackerMercenary,rows:attackerMercenaries,side:'A',mode:'PVP',avatarPowerPercent:attackerAvatarPowerPercent,review:companionReview});
  const mercenariesB=battleMercenaryFighters({cards:defenderCards,single:defenderMercenary,rows:defenderMercenaries,side:'B',mode:'PVP',avatarPowerPercent:defenderAvatarPowerPercent,review:companionReview});
  const mercA=mercenariesA.length>0,mercB=mercenariesB.length>0,simulationA=[...teamA,...mercenariesA],simulationB=[...teamB,...mercenariesB];
  applySeasonFighterBonus(simulationA,attackerSeasonEquipment,'PVP');applySeasonFighterBonus(simulationB,defenderSeasonEquipment,'PVP');
  // Normal combat keeps the established 100-action balance. If both teams
  // still have survivors, a short no-heal, escalating-damage overtime runs
  // instead of ending on a visually ambiguous 2:2 HP-ratio judgment.
  const simulated = simulateBattleV2Preview({ teamA:simulationA, teamB:simulationB, hideoutDefenses, hideoutDefenseVersion, magicA:attackerMagicCards, magicB:defenderMagicCards, seed, maxActions: 83, suddenDeathAfter: 64, healerPenalty: true, singleHealerBonus, pets:attackerPet||defenderPet?{A:attackerPet,B:defenderPet}:null,petMode:'PVP', [COMPANION_PREPARATION_REVIEW]:companionReview?{mode:'PVP'}:null, [MAGIC_SEASON2_REVIEW]:season2Review, [PVP_POWER_BALANCE_REVIEW]:powerEnabled });
  const result = resolvePvpOutcome(simulated, simulationA, simulationB);
  if(mercA||mercB){result.final={...result.final,mercenaries:{A:result.final.A.filter(c=>c.isMercenary),B:result.final.B.filter(c=>c.isMercenary)},A:result.final.A.filter(c=>!c.isMercenary),B:result.final.B.filter(c=>!c.isMercenary)};}
  return {
    schemaVersion: 2,
    engine: 'BATTLE_ENGINE_V2_PVP',
    playbackSpeed: 1.3,
    seed: Number(seed) >>> 0,
    rules: {
      hpMode: 'POWER_DISTRIBUTED',
      formation: 'FRONT_2_BACK_3',
      actionMode: 'SPEED_GAUGE',
      ...(simulated.pvpPowerBalance?{pvpPowerBalance:PVP_POWER_BALANCE}:{}),
      damageCapPercent: 46,
      maxActions: 83,
      suddenDeathAfter: 64,
      suddenDeathRule: 'NO_HEAL_ESCALATING_DAMAGE_UNTIL_ELIMINATION',
      timeoutRule: 'SURVIVOR_COUNT_THEN_HP_RATIO_THEN_POWER',
      drawRule: 'POWER_THEN_ATTACKER',
      healerDuplicatePenalty: { 2: 60, 3: 75, 4: 85, 5: 90 },
      healerPenaltyScope: 'PVE_PVP_HP_RECOVERY_AND_2PLUS_SURVIVE_DISABLED',
      singleHealerBonus: normalizeSingleHealerBonus(singleHealerBonus),
      dbTimelineWrites: 0
    },
    teams: {
      A: { ...(attackerVehicleTransit ? {vehicleTransit:attackerVehicleTransit} : {}), ...(attackerEquipmentSetVisual?{equipmentSetVisual:attackerEquipmentSetVisual}:{}), summary: teamSummary(simulated.openingTeams?.A||(mercA?[...teamA,...simulated.openingMercenaries.A]:teamA)), cards: simulated.openingTeams?.A.filter(c=>!c.isMercenary)||teamA.map(publicFighter),...(mercA?{mercenaries:simulated.openingMercenaries.A}:{}),...(attackerPet?{pet:attackerPet}:{}) },
      B: { ...(defenderVehicleTransit ? {vehicleTransit:defenderVehicleTransit} : {}), ...(defenderEquipmentSetVisual?{equipmentSetVisual:defenderEquipmentSetVisual}:{}), summary: teamSummary(simulated.openingTeams?.B||(mercB?[...teamB,...simulated.openingMercenaries.B]:teamB)), cards: simulated.openingTeams?.B.filter(c=>!c.isMercenary)||teamB.map(publicFighter),...(mercB?{mercenaries:simulated.openingMercenaries.B}:{}),...(defenderPet?{pet:defenderPet}:{}) }
    },
    result
  };
}

// Each owner keeps the existing five-card contract and their own equipment
// distribution. Only the transient battlefield joins the two squads.
export function createDuoBattleV2({attackerSquads=[],defenderSquads=[],seed=1,singleHealerBonus={},pvpBalanceVersion,[PVP_POWER_BALANCE_REVIEW]:powerReview,[COMPANION_PREPARATION_REVIEW]:companionReview=false}={}) {
  const powerEnabled=pvpPowerEnabled({pvpBalanceVersion,[PVP_POWER_BALANCE_REVIEW]:powerReview});
  const owners=new Set(),dual=companionReview===true||COMPANION_RELEASE.dualMercenaries&&[...attackerSquads,...defenderSquads].some(s=>Array.isArray(s.mercenaries)),mercenariesPerOwner=dual?2:1;
  const build=(squads,side)=>{
    if(!Array.isArray(squads)||squads.length!==2)throw Error('DUO_REQUIRES_TWO_SQUADS');
    const cards=[],mercenaries=[],magic=[],members=[];
    squads.forEach((squad,squadIndex)=>{
      const ownerId=Number(squad.ownerId),deck=squad.cards;
      if(!Number.isSafeInteger(ownerId)||ownerId<=0||owners.has(ownerId))throw Error('INVALID_DUO_OWNER');
      owners.add(ownerId);
      validateDuoDeck(deck);
      if(!Array.isArray(deck)||deck.length!==5||new Set(deck.map(c=>String(c.id))).size!==5||deck.some(c=>!c.id||c.isMercenary)||deck.filter(c=>String(c.rarity||c.grade).toUpperCase()==='SUPERSTAR').length>1)throw Error('INVALID_DUO_DECK');
      const ownerName=String(squad.ownerName||'').slice(0,80),ownCards=distributeEquipment(applyTypeStacking(deck),Math.max(0,Number(squad.equipmentBonus)||0),squad.wornGearPower).map((card,localSlot)=>({
        ...buildFighter(avatarPoweredCard(card,squad.avatarPowerPercent),localSlot,side,card.uniqueAbility||null,'PVP'),
        id:`${side}:OWNER:${ownerId}:CARD:${card.id}`,ownerId,ownerName,squadIndex,localSlot,slot:squadIndex*5+localSlot
      }));
      cards.push(...ownCards);
      const ownMercs=companionSnapshotRows(squad,companionReview).map((row,index)=>{const merc=buildAvatarMercenaryFighter(row,side,'PVP',squad.avatarPowerPercent);return {...merc,id:`${side}:OWNER:${ownerId}:MERCENARY:${merc.cardId}`,ownerId,ownerName,squadIndex,localSlot:5+index,slot:10+squadIndex*mercenariesPerOwner+index};});
      mercenaries.push(...ownMercs);const merc=ownMercs[0];
      for(const item of squad.magicCards||[]){if(Number.isInteger(item.slotNo)&&item.slotNo>=1&&item.slotNo<=5)magic.push({...item,slotNo:squadIndex*5+item.slotNo});}
      members.push({ownerId,ownerName,squadIndex,...(squad.vehicleTransit ? {vehicleTransit:squad.vehicleTransit} : {}),...(squad.equipmentSetVisual?{equipmentSetVisual:squad.equipmentSetVisual}:{}),cardIds:ownCards.map(c=>c.id),mercenaryId:merc?.id||null,...(dual?{mercenaryIds:ownMercs.map(m=>m.id)}:{})});
    });
    return {cards,mercenaries,magic,members,simulation:[...cards,...mercenaries]};
  };
  const a=build(attackerSquads,'A'),b=build(defenderSquads,'B');
  const simulated=simulateBattleV2Preview({[COMPANION_PREPARATION_REVIEW]:companionReview,teamA:a.simulation,teamB:b.simulation,pets:{A:attackerSquads.filter(s=>s.pet).map(s=>({...s.pet,ownerId:s.ownerId})),B:defenderSquads.filter(s=>s.pet).map(s=>({...s.pet,ownerId:s.ownerId}))},petMode:'PVP',magicA:a.magic,magicB:b.magic,seed,maxActions:166,suddenDeathAfter:128,healerPenalty:true,singleHealerBonus,[PVP_POWER_BALANCE_REVIEW]:powerEnabled});
  const result=resolvePvpOutcome(simulated,a.simulation,b.simulation);
  result.final={...result.final,mercenaries:{A:result.final.A.filter(c=>c.isMercenary),B:result.final.B.filter(c=>c.isMercenary)},A:result.final.A.filter(c=>!c.isMercenary),B:result.final.B.filter(c=>!c.isMercenary)};
  return {schemaVersion:2,engine:'BATTLE_ENGINE_V2_DUO',mode:'PVP',playbackSpeed:1.3,seed:Number(seed)>>>0,
    rules:{...(simulated.pvpPowerBalance?{pvpPowerBalance:PVP_POWER_BALANCE}:{}),formation:'DUO_TWO_SQUADS',ownersPerSide:2,cardsPerOwner:5,mercenariesPerOwner,maxActions:166,suddenDeathAfter:128,
      timeoutRule:'SURVIVOR_COUNT_THEN_HP_RATIO_THEN_POWER',drawRule:'POWER_THEN_ATTACKER',mercenaryLinkScope:'OWNER',supportScope:'TEAM',dbTimelineWrites:0},
    teams:Object.fromEntries([['A',a],['B',b]].map(([side,team])=>[side,{members:team.members,pets:(side==='A'?attackerSquads:defenderSquads).filter(s=>s.pet).map(s=>({...s.pet,ownerId:s.ownerId})),cards:simulated.openingTeams?.[side].filter(c=>!c.isMercenary)||team.cards.map(publicFighter),mercenaries:simulated.openingMercenaries?.[side]||[],summary:teamSummary([...team.cards,...(simulated.openingMercenaries?.[side]||[])])}])),result};
}

async function selectOpponent(env, user, requestedId = 0) {
  if (requestedId && requestedId !== Number(user.id)) {
    const row = await env.DB.prepare(`SELECT u.id,u.nickname,u.role,COALESCE(p.season_score,1000) AS seasonScore,d.card_ids AS cardIds
      FROM users u JOIN pvp_decks d ON d.user_id=u.id LEFT JOIN pvp_profiles p ON p.user_id=u.id
      WHERE u.id=? AND u.status='ACTIVE' LIMIT 1`).bind(requestedId).first();
    if (row) {
      let ids = [];
      try { ids = JSON.parse(row.cardIds || '[]'); } catch {}
      if (Array.isArray(ids) && ids.length === 5) return row;
    }
  }

  const myProfile = await env.DB.prepare('SELECT COALESCE(season_score,1000) AS seasonScore FROM pvp_profiles WHERE user_id=? LIMIT 1').bind(user.id).first();
  const score = Number(myProfile?.seasonScore || 1000);
  const rows = (await env.DB.prepare(`SELECT u.id,u.nickname,u.role,COALESCE(p.season_score,1000) AS seasonScore,d.card_ids AS cardIds
    FROM users u JOIN pvp_decks d ON d.user_id=u.id LEFT JOIN pvp_profiles p ON p.user_id=u.id
    WHERE u.id<>? AND u.status='ACTIVE' AND COALESCE(u.role,'USER') NOT IN ('OWNER','ADMIN')
    ORDER BY ABS(COALESCE(p.season_score,1000)-?) ASC,u.id DESC LIMIT 24`).bind(user.id, score).all()).results || [];
  for (const row of rows) {
    let ids = [];
    try { ids = JSON.parse(row.cardIds || '[]'); } catch {}
    if (Array.isArray(ids) && ids.length === 5) return row;
  }
  return null;
}

export async function handleBattleV2Preview({ path, request, env, deps }) {
  if (path !== 'battle-v2/preview') return null;
  if (request.method !== 'GET') return deps.json({ error: '지원하지 않는 요청입니다.' }, 405);
  const user = await deps.authenticate(request, env);
  if (!user) return deps.json({ error: '로그인이 필요합니다.' }, 401);
  if (String(user.role || '').trim().toUpperCase() !== 'OWNER') return deps.json({ error: '전투엔진 V2 구현 프리뷰는 OWNER 테스트 전용입니다.' }, 403);

  const url = new URL(request.url);
  const requestedOpponentId = Math.max(0, Math.floor(Number(url.searchParams.get('opponentId') || 0)));
  const nonce = String(url.searchParams.get('seed') || Date.now()).slice(0, 80);
  const magicMode = String(url.searchParams.get('magicMode') || 'EXAMPLES').trim().toUpperCase() === 'LOADOUT' ? 'LOADOUT' : 'EXAMPLES';
  const [settings, ownDeck, opponent] = await Promise.all([
    deps.battleSettings(env),
    deps.pvpDeckSnapshot(env, user.id),
    selectOpponent(env, user, requestedOpponentId)
  ]);

  if (ownDeck.length !== 5) return deps.json({ error: '전투엔진 V2 프리뷰를 시작하려면 PvP 덱 5장을 먼저 편성하세요.' }, 400);

  let opponentUser = opponent;
  let opponentDeck = opponent ? await deps.pvpDeckSnapshot(env, opponent.id, true) : [];
  let mirror = false;
  if (opponentDeck.length !== 5) {
    mirror = true;
    opponentUser = { id: -Number(user.id), nickname: '훈련용 미러 덱', role: 'SYSTEM', seasonScore: 0 };
    opponentDeck = ownDeck.map(card => ({ ...card }));
  }

  const ownCards = ownDeck.map(card => ({ ...card, power: deps.cardBattlePower(card, card.breakthrough_level, settings) }));
  const enemyCards = opponentDeck.map(card => ({ ...card, power: deps.cardBattlePower(card, card.breakthrough_level, settings) }));
  const ownBonusPromise = deps.userEquipmentBonuses(env, user.id);
  const enemyBonusPromise = mirror
    ? ownBonusPromise.then(value => ({ ...value, pvp: Number(value?.pvp || 0) }))
    : deps.userEquipmentBonuses(env, opponentUser.id);
  const uniquePreviewUser = { ...user, role: 'OWNER' };
  const uniquePreviewOpponent = { ...opponentUser, role: 'OWNER' };
  const [uniqueStates, ownBonus, enemyBonus] = await Promise.all([
    deps.cardUniqueDeckStates(env, [{ user: uniquePreviewUser, cards: ownCards }, { user: uniquePreviewOpponent, cards: enemyCards }], 'PVP'),
    ownBonusPromise,
    enemyBonusPromise
  ]);

  const ownUniqueMap = new Map((uniqueStates[0]?.cards || []).map(card => [String(card.id), card]));
  const enemyUniqueMap = new Map((uniqueStates[1]?.cards || []).map(card => [String(card.id), card]));
  const ownWithEquipment = distributeEquipment(ownCards, Number(ownBonus?.pvp || 0),ownBonus?.equipmentPvp);
  const enemyWithEquipment = distributeEquipment(enemyCards, Number(enemyBonus?.pvp || 0),enemyBonus?.equipmentPvp);
  const teamA = ownWithEquipment.map((card, index) => { const uniqueCard = ownUniqueMap.get(String(card.id)); return buildFighter(avatarPoweredCard({ ...card, uniqueAdvancement: uniqueCard?.uniqueAdvancement || null, iconRole: uniqueCard?.iconRole || null,iconExpansion:uniqueCard?.iconExpansion || null },ownBonus?.avatarPowerPercent), index, 'A', uniqueCard?.uniqueAbility || null); });
  const teamB = enemyWithEquipment.map((card, index) => { const uniqueCard = enemyUniqueMap.get(String(card.id)); return buildFighter(avatarPoweredCard({ ...card, uniqueAdvancement: uniqueCard?.uniqueAdvancement || null, iconRole: uniqueCard?.iconRole || null,iconExpansion:uniqueCard?.iconExpansion || null },enemyBonus?.avatarPowerPercent), index, 'B', uniqueCard?.uniqueAbility || null); });
  let magicA = [];
  let magicB = [];
  let registeredExamples = [];
  if (magicMode === 'LOADOUT') {
    const previewOpponent = { ...opponentUser, role: 'OWNER' };
    const [ownMagic, enemyMagic] = await Promise.all([
      deps.magicBattleLoadout(env, { ...user, role: 'OWNER' }, 'PVP'),
      mirror
        ? deps.magicBattleLoadout(env, { ...user, role: 'OWNER' }, 'PVP')
        : deps.magicBattleLoadout(env, previewOpponent, 'PVP')
    ]);
    magicA = Array.isArray(ownMagic?.cards) ? ownMagic.cards : [];
    magicB = Array.isArray(enemyMagic?.cards) ? enemyMagic.cards : [];
  } else {
    registeredExamples = await magicV2PreviewExamples(env);
    // Keep the full CMS example catalogue available to the preview controls,
    // but only inject one card per side into the automatic sample battle.
    // Playing every 100%-trigger example serially made the initial preview look
    // like an endless loading screen.
    magicA = registeredExamples.slice(0, 1).map((card, index) => ({ ...card, slotNo: index + 1 }));
    magicB = registeredExamples.slice(1, 2).map((card, index) => ({ ...card, slotNo: index + 1 }));
  }
  const seed = hashSeed(`${user.id}:${opponentUser.id}:${nonce}`);
  const simulation = simulateBattleV2Preview({
    teamA,
    teamB,
    magicA,
    magicB,
    seed,
    healerPenalty: true,
    maxActions: magicMode === 'EXAMPLES' ? 12 : 80
  });

  return deps.json({
    preview: true,
    schemaVersion: 2,
    playbackSpeed: 1.3,
    engine: 'BATTLE_ENGINE_V2_PREVIEW',
    persistence: 'NONE',
    seed,
    generatedAt: new Date().toISOString(),
    rules: {
      hpMode: 'POWER_DISTRIBUTED',
      formation: 'FRONT_2_BACK_3',
      actionMode: 'SPEED_GAUGE',
      damageCapPercent: 46,
      healerDuplicatePenalty: { 2: 60, 3: 75, 4: 85, 5: 90 },
      dbWrites: 0
    },
    player: { id: Number(user.id), nickname: String(user.nickname || 'PLAYER') },
    opponent: { id: Number(opponentUser.id), nickname: String(opponentUser.nickname || 'OPPONENT'), mirror },
    magicPreview: {
      mode: magicMode,
      teamA: magicA,
      teamB: magicB,
      registeredExamples,
      effectTypes: [...new Set((magicMode === 'EXAMPLES' ? registeredExamples : [...magicA, ...magicB]).map(card => String(card.effectType || '')).filter(Boolean))]
    },
    teams: {
      A: { summary: teamSummary(teamA), cards: teamA.map(publicFighter) },
      B: { summary: teamSummary(teamB), cards: teamB.map(publicFighter) }
    },
    result: simulation
  }, 200, { 'cache-control': 'no-store' });
}
