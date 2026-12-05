import {SEORYEONG_SKILLS,SEORYEONG_MECHANIC,SEORYEONG_EVENT,SEORYEONG_COMBAT,isSeoryeong} from '../shared/mercenary-seoryeong-v1.mjs';
import {AWAKENED_PRIME_COMBAT,AWAKENED_PRIME_SKILLS,AWAKENED_PRIME_MECHANIC,AWAKENED_PRIME_EVENT,isAwakenedPrime} from '../shared/mercenary-awakened-prime-v1.mjs';
import {isJoksin,JOKSIN_MECHANIC,JOKSIN_EVENT,JOKSIN_COMBAT,JOKSIN_PVP_RATIO,JOKSIN_SKILLS} from '../shared/mercenary-joksin-v1.mjs';
import {ODIN_COMBAT,ODIN_EVENT,ODIN_MECHANIC,ODIN_SKILLS,ODIN_PVP_RATIO,isOdin} from '../shared/mercenary-odin-v1.mjs';
import {isSerka,SERKA_COMBAT,SERKA_EVENT,SERKA_MECHANIC,SERKA_SKILLS,SERKA_PVP_RATIO} from '../shared/mercenary-serka-v1.mjs';
import {isLightningSaint,SAINT_COMBAT,SAINT_EVENT,SAINT_MECHANIC,SAINT_SKILLS,SAINT_PVP_RATIO} from '../shared/mercenary-lightning-saint-v1.mjs';

const eligible=t=>t&&t.alive!==false&&t.hp>0&&!t.untargetable&&!t.isBattleSuit&&t.actorKind!=='BATTLE_SUIT';
// Spear presentation is ranged. The combat flag selects the percent-HP damage floor;
// Odin uses Hatsu's normal per-impact damage formula on high-HP enemies.
const odinVolley={skills:ODIN_SKILLS,mechanic:ODIN_MECHANIC,event:ODIN_EVENT,pvpRatio:ODIN_PVP_RATIO,pvpCap:ODIN_COMBAT.pvpSkillCap,pveFullDamageTargets:ODIN_COMBAT.pveFullDamageTargets,accepts:isOdin,ranged:false};
export const resolveOdin=args=>resolveTimedVolley(args,odinVolley);
const seoryeongVolley={skills:SEORYEONG_SKILLS,mechanic:SEORYEONG_MECHANIC,event:SEORYEONG_EVENT,pvpRatio:SEORYEONG_COMBAT.pvpSkillRatio,
  pvpCap:SEORYEONG_COMBAT.pvpSkillCap,pveFullDamageTargets:SEORYEONG_COMBAT.pveFullDamageTargets,accepts:isSeoryeong,ranged:false};
export const resolveSeoryeong=args=>resolveTimedVolley(args,seoryeongVolley);
const awakenedPrimeVolley={skills:AWAKENED_PRIME_SKILLS,mechanic:AWAKENED_PRIME_MECHANIC,event:AWAKENED_PRIME_EVENT,pvpRatio:AWAKENED_PRIME_COMBAT.pvpSkillRatio,pvpCap:AWAKENED_PRIME_COMBAT.pvpSkillCap,pveFullDamageTargets:Infinity,accepts:isAwakenedPrime,ranged:false};
export const resolveAwakenedPrime=args=>resolveTimedVolley(args,awakenedPrimeVolley);
const joksinVolley={skills:JOKSIN_SKILLS,mechanic:JOKSIN_MECHANIC,event:JOKSIN_EVENT,pvpRatio:JOKSIN_PVP_RATIO,pvpCap:JOKSIN_COMBAT.pvpSkillCap,pveFullDamageTargets:Infinity,pveDamageScale:JOKSIN_COMBAT.pveDamageScale,accepts:isJoksin,ranged:false};
export const resolveJoksin=args=>resolveTimedVolley(args,joksinVolley);
const saintVolley={skills:SAINT_SKILLS,mechanic:SAINT_MECHANIC,event:SAINT_EVENT,pvpRatio:SAINT_PVP_RATIO,pvpCap:SAINT_COMBAT.pvpSkillCap,pveFullDamageTargets:SAINT_COMBAT.pveFullDamageTargets,accepts:isLightningSaint,ranged:false};
const serkaVolley={skills:SERKA_SKILLS,mechanic:SERKA_MECHANIC,event:SERKA_EVENT,pvpRatio:SERKA_PVP_RATIO,
  pveFullDamageTargets:SERKA_COMBAT.pveFullDamageTargets,accepts:isSerka,ranged:true};
export const resolveLightningSaint=args=>resolveTimedVolley(args,saintVolley);
export const resolveSerka=args=>resolveTimedVolley(args,serkaVolley);
function resolveTimedVolley({actor,skill,targets,hit,damage,intercept,knockout,emit,damageScale=1},profile){
  const def=profile.skills.find(s=>s.id===skill?.id);
  if(!def||skill?.mechanic!==profile.mechanic||!profile.accepts(actor)||!eligible(actor)||actor.stunned||actor.silenced||
     !['PVE','PVP'].includes(actor.battleMode))return [];
  const budget=skill.balance?.damageRatio;
  if(!Number.isFinite(budget)||budget<0||budget>10000||!Number.isFinite(damageScale)||damageScale<0)return [];
  const enemies=[...new Map(targets.filter(t=>eligible(t)&&t.side!==actor.side).map(t=>[t.id,t])).values()];
  const pvp=actor.battleMode==='PVP';
  const area=(pvp?def.targetRule:(def.pveTargetRule??def.targetRule))==='all';
  const selected=area?enemies:enemies.slice(0,1);
  if(!selected.length)return [];
  const fullDamageTargets=pvp?1:Math.min(selected.length,profile.pveFullDamageTargets??1);
  const targetDivisor=selected.length/fullDamageTargets;
  const share=1/(targetDivisor*def.contactsMs.length),pveScale=profile.pveDamageScale??1;
  const ratio=budget*damageScale*share*(pvp?profile.pvpRatio:pveScale);
  const totals=new Map(),beats=[];
  for(const atMs of def.contactsMs){
    if(!eligible(actor))break;
    const hits=[];
    for(const target of selected){
      if(!eligible(target))continue;
      const roll=ratio>0?hit(actor,target,ratio,{rangedSkill:profile.ranged,castShare:share,
        pveCapScale:share*(def.balance.damageRatio/18)*(pvp?1:pveScale),capScale:share*(profile.pvpCap??2)*damageScale}):{damage:0,dodge:false};
      let amount=roll.dodge?0:Math.max(0,roll.damage);
      if(amount&&!area&&intercept)amount=intercept(actor,target,amount);
      const receipt=amount?damage(target,amount):{hpDamage:0,absorbed:0};
      const row={targetId:target.id,damage:receipt.hpDamage,absorbed:receipt.absorbed,dodge:!!roll.dodge,
        targetHpAfter:target.hp,targetMaxHp:target.maxHp,targetShieldAfter:target.shield||0,targetMaxShield:target.maxShield||0};
      const prior=totals.get(target.id);
      totals.set(target.id,prior?{...row,damage:prior.damage+row.damage,absorbed:prior.absorbed+row.absorbed,dodge:prior.dodge&&row.dodge}:row);
      actor.damageDealt+=row.damage+row.absorbed;hits.push(row);
    }
    if(!hits.length)break;
    beats.push({atMs,hits});
  }
  if(!beats.length)return [];
  const hits=[...totals.values()];
  emit(profile.event,{actorId:actor.id,actorKind:'MERCENARY',battleMode:actor.battleMode,skillId:def.id,skillName:def.name,
    visualMode:def.key,mechanic:profile.mechanic,targetId:selected[0].id,targetIds:hits.map(h=>h.targetId),
    hits,beats,damage:hits.reduce((sum,h)=>sum+h.damage,0),absorbed:hits.reduce((sum,h)=>sum+h.absorbed,0),label:def.name});
  for(const target of selected)if(target.hp<=0)knockout(target);
  return beats;
}
