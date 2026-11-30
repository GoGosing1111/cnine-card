import {apocalypseLegionBoss,apocalypseLegionUltimate,apocalypseLegionSuitDefense,APOCALYPSE_MINIONS} from '../shared/apocalypse-legion-v1.mjs';
export const apocalypseSealed=actor=>Number(actor?.apocalypseStatus?.seal?.remaining)>0;
export const apocalypseCursed=actor=>Number(actor?.apocalypseStatus?.curse?.remaining)>0;
export const apocalypseHealing=(target,amount)=>apocalypseCursed(target)?0:amount;
export function clearApocalypseStatus(target){const previous=target.apocalypseStatus||{};target.apocalypseStatus={};return previous;}
export function finishApocalypseAction(actor){
 if(!actor?.apocalypseStatus)return null;
 for(const kind of ['seal','curse'])if(actor.apocalypseStatus[kind]&&--actor.apocalypseStatus[kind].remaining<=0)delete actor.apocalypseStatus[kind];
 return structuredClone(actor.apocalypseStatus);
}
export function buildApocalypseLegion(monster,build){
 const boss=String(monster.pve_difficulty).toUpperCase()==='APOCALYPSE'?apocalypseLegionBoss(monster):null;
 if(!boss)return null;
 const leader=build(monster);leader.monsterId=boss.monsterId;leader.apocalypseBossCode=boss.code;leader.apocalypseSkillsEnabled=monster.pve_apocalypse_skill?.enabled!==false;leader.row='BACK';
 if(boss.actionCadence)leader.apocalypseActionCadence=boss.actionCadence;
 leader.apocalypseUltimate=apocalypseLegionUltimate(boss.monsterId,monster.pve_apocalypse_skill?.ultimate);
 const suitDefense=apocalypseLegionSuitDefense(boss.monsterId,monster.pve_battle_suit_skill_defense_percent);
 if(suitDefense>0)leader.battleSuitSkillDefensePercent=suitDefense;
 leader.sourceArt=boss.sourceArt;leader.battleSprite=boss.battleSprite;
 const style=boss.artFacing?{kind:'MONSTER_FULL_BODY',artFacing:boss.artFacing}:{kind:'MONSTER_SD',approved:true};
 leader.projectVMonsterArt={scope:'BATTLE_ENGINE_ONLY',...style,name:boss.name,primaryUrl:boss.battleSprite,pngFallbackUrl:boss.battleSprite,isBoss:true,...(boss.battleScale?{scaleMultiplier:boss.battleScale}:{})};
 const minions=Array.from({length:6},(_,index)=>{
  const source=APOCALYPSE_MINIONS[Math.floor(index/2)],slot=index+1;
  const fighter=build({id:source.monsterId,name:source.name,image_url:source.sourceArt||'',battle_power:Math.max(1,Math.round(Number(monster.battle_power)*.08)),is_boss:0,pve_difficulty:'APOCALYPSE',pve_hp_percent:100,pve_attack_percent:100,pve_defense_percent:100,pve_speed_percent:100,pve_shield_percent:0,pve_attack_count:1,pve_forced_action_every:0});
  return {...fighter,id:`B:${slot}:ESCORT:${boss.monsterId}:${index}`,monsterId:source.monsterId,slot,row:'FRONT',sourceArt:source.sourceArt||'',battleSprite:'/'+source.battleSprite,projectVMonsterArt:source.projectVMonsterArt,isApocalypseMinion:true};
 });
 return [leader,...minions];
}
// The barrier takes this cast before on-hit effects can redirect damage to another ally.
export function blockZsAreaHit(target,amount){
 const incoming=Math.max(0,amount);
 const absorbed=Math.min(target.shield,incoming);
 target.shield-=absorbed;
 return {targetId:target.id,guarded:true,damage:0,absorbed,preventedDamage:incoming-absorbed,
  targetHpBefore:target.hp,targetHpAfter:target.hp,targetMaxHp:target.maxHp,targetShieldAfter:target.shield};
}

// One approved cast on each of the boss's first three actions. No legacy opening ultimate.
export function castApocalypseAction(actor,targets,{damage,damageCombined=null,knockout,emit,random,beforeAreaSkill}){
 const boss=actor?.apocalypseSkillsEnabled?apocalypseLegionBoss(actor):null,baseSkill=boss?.skills[actor.actions-1];
 const skill=baseSkill?.kind==='ultimate'?{...baseSkill,...apocalypseLegionUltimate(actor,actor.apocalypseUltimate)}:baseSkill;
 if(!skill||actor.hp<=0)return false;
 if(skill.kind==='ultimate'&&!skill.enabled)return false;
 const living=targets.filter(t=>t.alive&&t.hp>0&&t.battleActive!==false&&!t.untargetable&&!t.isBattleSuit);
 const selected=skill.targetCount==='ALL'?living:[...living].sort((a,b)=>{
  const shieldOrder=skill.targetOrder==='SHIELD'?(b.shield||0)-(a.shield||0):0;
  return shieldOrder||b.attack-a.attack||a.slot-b.slot;
 }).slice(0,skill.targetCount);
 const area=skill.targetCount==='ALL'||Number(skill.targetCount)>1;
 const guardSkillCode=area&&selected.length?beforeAreaSkill?.(actor,skill.code):null;
 const glancing=skill.glancingHit;
 const glancingTargets=glancing?new Set(selected.filter(()=>random()*100<glancing.chancePercent)):null;
 const hits=[];
 for(const target of selected){
  if(skill.kind!=='ultimate'){
   if(guardSkillCode){
    hits.push({...blockZsAreaHit(target,0),blockedStatus:skill.kind,statuses:structuredClone(target.apocalypseStatus||{})});
    continue;
   }
   target.apocalypseStatus??={};target.apocalypseStatus[skill.kind]={remaining:skill.statusActions,sourceId:actor.id,skillCode:skill.code};
   hits.push({targetId:target.id,status:skill.kind,remainingActions:skill.statusActions,statuses:structuredClone(target.apocalypseStatus),targetHpAfter:target.hp,targetShieldAfter:target.shield});
  }else{
   const curseBonus=skill.cursedDamageBonusPercent&&apocalypseCursed(target)?skill.cursedDamageBonusPercent:0;
   const fullDamage=Math.max(0,Math.round((actor.attack*skill.attackPercent/100)*(1+curseBonus/100)));
   const glanced=glancingTargets?.has(target);
   const gross=glanced?Math.min(fullDamage,Math.round(target.maxHp*glancing.maxHpPercent/100)):fullDamage;
   const pierce=Math.round(gross*skill.shieldPiercePercent/100);
   const normal=Math.max(0,gross-pierce-Math.round(target.defense*.35));
   if(guardSkillCode){
    const blocked=blockZsAreaHit(target,normal+pierce);
    actor.damageDealt+=blocked.absorbed;hits.push({...blocked,...(glanced?{glancing:true}:{})});
    continue;
   }
   // S2 receives one logical impact, including its piercing portion.
   const base=damageCombined?damageCombined(target,normal,pierce):damage(target,normal,{apocalypseSource:actor});
   const direct=damageCombined?{hpDamage:0,absorbed:0}:damage(target,pierce,{ignoreShield:true,apocalypseSource:actor});
   const absorbed=base.absorbed+(direct.absorbed||0);
   actor.damageDealt+=base.hpDamage+direct.hpDamage+absorbed;
   hits.push({targetId:target.id,...(glanced?{glancing:true}:{}),damage:base.hpDamage+direct.hpDamage,absorbed,targetHpAfter:target.hp,targetMaxHp:target.maxHp,targetShieldAfter:target.shield});
  }
 }
 emit('APOCALYPSE_SKILL',{actorId:actor.id,skillCode:skill.code,label:skill.name,kind:skill.kind,...(guardSkillCode?{guardSkillCode}:{}),...(skill.kind==='ultimate'?{attackPercent:skill.attackPercent,shieldPiercePercent:skill.shieldPiercePercent}:{}),hits});
 for(const target of selected)if(target.hp<=0)knockout(target);
 return true;
}
