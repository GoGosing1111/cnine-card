import {isRyujin,RYUJIN_COMBAT,RYUJIN_AREA_EVENT,RYUJIN_AREA_MECHANIC,RYUJIN_AREA_SKILLS} from '../shared/mercenary-ryujin-v1.mjs';
const living=t=>t?.alive!==false&&t?.hp>0&&!t?.untargetable&&!t?.isBattleSuit;

// Each living enemy takes one hit irrespective of the number of animated weapons.
export function resolveRyujinArea({actor,skill,targets,hit,damage,knockout,emit,damageScale=1}){
 const canonical=RYUJIN_AREA_SKILLS.find(s=>s.id===skill?.id);
 if(!isRyujin(actor)||actor.battleMode!=='PVE'||skill?.mechanic!==RYUJIN_AREA_MECHANIC||!canonical||
  !Number.isFinite(skill.balance?.damageRatio)||skill.balance.damageRatio<0||skill.balance.damageRatio>10000||
  !living(actor)||actor.stunned||actor.silenced)return [];
 const fixed=[...new Map(targets.filter(t=>living(t)&&t.id!==actor.id&&t.side!==actor.side).map(t=>[t.id,t])).values()];
 if(!fixed.length)return [];
 // Growth is applied to the canonical ratio by the server before resolution.
 const share=Math.min(fixed.length,RYUJIN_COMBAT.pveFullDamageTargets)/fixed.length;
 const budget=skill.balance.damageRatio*Math.max(0,Number.isFinite(damageScale)?damageScale:0),hits=[];
 for(const target of fixed){
  const targetShare=target.isBoss?1:share;
  const result=budget>0?hit(actor,target,budget*targetShare,{rangedSkill:false,castShare:targetShare,pveCapScale:canonical.damageCapScale}):{damage:0,dodge:false};
  const outcome=result.dodge?{hpDamage:0,absorbed:0}:damage(target,Math.max(0,result.damage));
  actor.damageDealt+=outcome.hpDamage+outcome.absorbed;
  hits.push({targetId:target.id,damage:outcome.hpDamage,absorbed:outcome.absorbed,dodge:!!result.dodge,
   targetHpAfter:target.hp,targetMaxHp:target.maxHp,targetShieldAfter:target.shield||0,targetMaxShield:target.maxShield||0});
 }
 emit(RYUJIN_AREA_EVENT,{actorId:actor.id,actorKind:'MERCENARY',skillId:canonical.id,skillName:canonical.name,
  visualMode:canonical.presentationVariants[Math.max(0,Math.floor(((Number(actor.actions)||1)-1)/6))%canonical.presentationVariants.length],mechanic:RYUJIN_AREA_MECHANIC,targetId:fixed[0].id,targetIds:fixed.map(t=>t.id),
  battleMode:'PVE',hits,damage:hits.reduce((n,h)=>n+h.damage,0),absorbed:hits.reduce((n,h)=>n+h.absorbed,0),label:canonical.name});
 for(const target of fixed)knockout(target);
 return hits;
}
