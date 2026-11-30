import {Text} from 'pixi.js';
import {playTrioSkill} from './TrioPlayback.js';
import {KnightSkillFX} from './KnightSkillFX.js';
import {apocalypseLegionSkill} from '../../../../shared/apocalypse-legion-v1.mjs';
import {ApocalypseLegionFX} from './ApocalypseLegionFX.js';
import {SahyeonFX} from '../../../apocalypse-sahyeon-20261019-v1/SahyeonFX.mjs';
export function showApocalypseStatus(engine,event){
 const target=engine.combatantById(event.targetId);if(!target)return;
 const text=[event.statuses?.seal?.remaining>0?`봉인 ${event.statuses.seal.remaining}`:'',event.statuses?.curse?.remaining>0?`회복 불가 ${event.statuses.curse.remaining}`:''].filter(Boolean).join(' · ');
 if(!target.apocalypseStatusLabel){target.apocalypseStatusLabel=new Text({text:'',style:{fontFamily:'sans-serif',fontSize:20,fontWeight:'700',fill:0xffb2c4,stroke:{color:0x060813,width:4}}});target.apocalypseStatusLabel.anchor.set(.5,0);target.apocalypseStatusLabel.position.set(110,90);target.hud.addChild(target.apocalypseStatusLabel);}
 target.apocalypseStatusLabel.text=text;target.apocalypseStatusLabel.visible=Boolean(text);
}
export async function playApocalypseLegionSkill(engine,event){
 const skill=apocalypseLegionSkill(event.skillCode);if(!skill)return false;
 if(skill.visual==='APOCALYPSE_TRIO')return playTrioSkill(engine,event,showApocalypseStatus);
 const session=engine.battleData,epoch=engine.playbackEpoch,hits=event.hits||[],targets=hits.map(hit=>engine.combatantById(hit.targetId)).filter(Boolean);
 if(!targets.length)return false;
 const hollowLens=skill.visual==='HOLLOW_LENS';
 const knight=skill.visual==='KNIGHT_SEQUENCE';
 const record=knight?{code:skill.code,impacts:0,targets:0,damage:0} : hollowLens?(engine.lastSahyeonPlayback={code:skill.code,kind:skill.kind,impacts:0,targets:0,damage:0,duration:skill.duration,authority:'SERVER_TIMELINE'}):null;
 let applied=false;
 const apply=()=>{if(applied||engine.battleData!==session||engine.playbackEpoch!==epoch||engine.disposed)return;applied=true;if(event.guardSkillCode)engine.accountBattleUnit?.swordAnimation?.confirmWardImpact?.(event);if(record)record.impacts++;for(const hit of hits){const t=engine.combatantById(hit.targetId);if(!t)continue;if(hit.statuses)showApocalypseStatus(engine,{targetId:hit.targetId,statuses:hit.statuses});if(Number.isFinite(hit.targetHpAfter))engine.syncTargetHp(t,engine.eventHpPercent(t,hit.targetHpAfter,hit.targetMaxHp));if(Number.isFinite(hit.targetShieldAfter))engine.syncTargetShield(t,hit.targetShieldAfter);if(hit.damage>0)engine.showAccountBattleUnitDamage(t,{damage:hit.damage+Number(hit.absorbed||0),critical:false,playbackRate:engine.paceScale||1});if(record){record.targets++;record.damage+=Number(hit.damage||0);}}};
 let timer;const frames=await Promise.race([ApocalypseLegionFX.preload(skill).catch(()=>null),new Promise(resolve=>{timer=setTimeout(()=>resolve(null),1800);})]);clearTimeout(timer);
 if(engine.battleData!==session||engine.playbackEpoch!==epoch||engine.disposed)return false;
 if(knight)engine.lastKnightPlayback=record;
 engine.queueBanner(skill.name,knight?skill.tint:skill.kind==='curse'?0xd79cff:0xff809a,'아포칼립스');
 if(!frames){apply();return true;}
 if(knight){
  const actor=engine.combatantById(event.actorId);
  engine.settlePendingTails?.([actor,...targets]);
  const points=targets.map(t=>({id:t.id,x:t.root.x,y:t.root.y}));
  const fx=new KnightSkillFX(skill,frames,points,{origin:actor?.root,viewport:engine.scene,reducedMotion:engine.reducedMotion});
  engine.effectLayer.addChild(fx.display);
  engine.activeKnightFX=fx;
  const release=()=>{fx.release();if(engine.activeKnightFX===fx)engine.activeKnightFX=null;};
  await engine.timeline(tl=>fx.play(tl,apply),release,1,{releaseAt:skill.duration,owners:[actor]});
  return true;
 }
 const points=!hollowLens&&skill.kind==='ultimate'?[{x:targets.reduce((n,t)=>n+t.root.x,0)/targets.length,y:targets.reduce((n,t)=>n+t.root.y,0)/targets.length}]:targets.map(t=>({x:t.root.x,y:t.root.y}));
 const fx=new (hollowLens?SahyeonFX:ApocalypseLegionFX)(skill,frames,points,{viewport:engine.scene,reducedMotion:engine.reducedMotion}).attach(engine.effectLayer);
 if(hollowLens){engine.activeSahyeonFX=fx;engine.sahyeonPlaybackTime=0;}
 await engine.timeline(tl=>fx.play(tl,{onImpact:apply,onSample:t=>{if(hollowLens)engine.sahyeonPlaybackTime=t;}}),()=>{fx.release();if(hollowLens&&engine.activeSahyeonFX===fx)engine.activeSahyeonFX=null;},hollowLens?1:null,{releaseAt:hollowLens?skill.duration:skill.impactAt});return true;
}
