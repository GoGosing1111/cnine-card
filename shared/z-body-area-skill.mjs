import {skillChipByCode,createSkillChipSchedule} from './battle-suit-skill-chips.mjs';
import {X_BODY_AREA_SKILL} from './x-body-area-skill.mjs';
import {OVERLORD_AREA_SKILL} from './overlord-suit-v1.mjs';
import {ZS_AREA_SKILL} from './zs-body-v1.mjs';
import {SX_AREA_SKILL} from './sx-suit-v1.mjs';

// 2026-09-26: user approved the complete Z-body lightning effect package.
export const Z_BODY_AREA_RELEASE_ENABLED=true;
// JSON/API payloads cannot opt into a review build using this process-local key.
export const Z_BODY_AREA_REVIEW=Symbol('Z_BODY_AREA_REVIEW_20260926');
const helicopter=skillChipByCode('SKILL_CHIP_HELICOPTER_AIRSTRIKE');
export const Z_BODY_AREA_SKILL=Object.freeze({
  code:'BATTLE_SUIT_Z_THUNDER_JUDGMENT',name:'뇌검 집행',effectKey:'z-thunder',
  damageMultiplier:helicopter.damageMultiplier,intervalMs:40000,openingDelayMs:0,
  damageReference:helicopter.code,targeting:'ALL_LIVING_ENEMIES',intrinsic:true,silent:true,
  impactOffsetsMs:Object.freeze([1080,1210,1340,1430,1540]),effectDurationMs:3200,sortOrder:100
});
export function isZBodyAreaActor(actor){return actor?.cardId==='BATTLE_SUIT:BATTLE_SUIT_Z_BODY'&&actor.isBattleSuit===true;}
export function battleSuitCombatSkillByCode(code){return code===ZS_AREA_SKILL.code?ZS_AREA_SKILL:code===SX_AREA_SKILL.code?SX_AREA_SKILL:code===OVERLORD_AREA_SKILL.code?OVERLORD_AREA_SKILL:code===Z_BODY_AREA_SKILL.code?Z_BODY_AREA_SKILL:code===X_BODY_AREA_SKILL.code?X_BODY_AREA_SKILL:skillChipByCode(code);}
export function battleSuitIntrinsicDamage(baseDamage,code){
  const skill=battleSuitCombatSkillByCode(code);
  if(!skill?.intrinsic||!Number.isSafeInteger(baseDamage)||baseDamage<0)throw new RangeError('Invalid intrinsic suit damage');
  const damage=Math.round(baseDamage*skill.damageMultiplier);
  if(!Number.isSafeInteger(damage))throw new RangeError('Intrinsic suit damage exceeds safe integer range');
  return damage;
}
export function createBattleSuitCombatSchedule(codes,includeZ=false,includeX=false,includeOverlord=false,includeSx=false,includeZs=false){
  const chips=createSkillChipSchedule(codes);let activation=0;
  const intrinsic=includeZs?ZS_AREA_SKILL:includeSx?SX_AREA_SKILL:includeOverlord?OVERLORD_AREA_SKILL:includeX?X_BODY_AREA_SKILL:includeZ?Z_BODY_AREA_SKILL:null;
  return {
    peek(){
      const next=chips.peek(),z=intrinsic?{chip:intrinsic,activation,atMs:(intrinsic.openingDelayMs??intrinsic.intervalMs)+activation*intrinsic.intervalMs}:null;
      return !z?next:!next||z.atMs<next.atMs?z:next;
    },
    take(){const next=this.peek();if(next?.chip.intrinsic){activation++;return {...next,activation};}return chips.take();}
  };
}
