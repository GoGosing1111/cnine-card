import {Assets,Container,Rectangle,Sprite,Texture} from 'pixi.js';
import {BATTLE_DEVICE} from './BattleDevicePolicy.mjs';
import {JOKSIN_ART,JOKSIN_ART_ROOT,JOKSIN_CODE,JOKSIN_EVENT,JOKSIN_IMPACT_EVENT,JOKSIN_SKILLS} from '../../../../shared/mercenary-joksin-v1.mjs';

const base = '/'+JOKSIN_ART_ROOT;
const adapter = base+'v3-adapter.mjs';
const pixi = {Assets,Container,Rectangle,Sprite,Texture};
const sessions = new WeakMap();

export const joksinBattleArt = code => code===JOKSIN_CODE ? {
  ...JOKSIN_ART,calmIdle:true,spriteUrl:'/'+JOKSIN_ART.battleSprite,
  footAnchor:{x:.5,y:.985},bodyHeight:305,fullBodyHeight:310,originalTextureHeight:800
} : null;

export function warmJoksin(engine){
  let session=sessions.get(engine);
  if(session)return session;
  session={generation:0,ready:null};
  sessions.set(engine,session);
  const mobile=!!(engine.mobile||BATTLE_DEVICE.lowMemory||matchMedia('(max-width:700px)').matches);
  session.ready=import(adapter).then(module=>module.loadJoksinV3(pixi,base+'v3/manifest.json',{mobile})).catch(()=>{
    if(sessions.get(engine)===session)sessions.delete(engine);
    return null;
  });
  return session;
}

export function cancelJoksin(engine){const session=sessions.get(engine);if(session)session.generation++;}
export function clearJoksin(engine){cancelJoksin(engine);sessions.delete(engine);}

function targetPoint(engine,target){
  return engine.uiLayer.toLocal(target.view.toGlobal({x:0,y:-(target.art?.bodyHeight||target.fullBodyHeight)*.54}));
}
function applyHit(engine,target,hit,area){
  if(!(engine.battleData?.citadelDamageHud&&engine.cooperativeFrame?.has(target.id))){
    if(Number.isFinite(hit.targetHpAfter))engine.syncTargetHp(target,engine.eventHpPercent(target,hit.targetHpAfter,hit.targetMaxHp));
    if(Number.isFinite(hit.targetShieldAfter))engine.syncTargetShield(target,hit.targetShieldAfter,hit.targetMaxShield);
  }
  if(hit.dodge)engine.queueBanner('빗나감',JOKSIN_ART.accent,target.name);
  else engine.showAccountBattleUnitDamage(target,{damage:hit.damage+hit.absorbed,compactArea:area,impactPoint:targetPoint(engine,target)});
}

async function play(engine,actor,targets,skill,beats){
  if(!targets.length||!engine.isAlive(actor))return false;
  const session=warmJoksin(engine),generation=session.generation,epoch=engine.playbackEpoch,entry=engine.mercenaryEpoch;
  const valid=()=>generation===session.generation&&epoch===engine.playbackEpoch&&entry===engine.mercenaryEpoch&&
    engine.visible&&!engine.mercenaryDisposed&&!actor.root.destroyed;
  const bank=await session.ready;
  if(!valid())return false;
  const clip=await bank?.prepare(skill.key).catch(()=>null);
  if(!valid()){await clip?.destroy();return false;}

  engine.settlePendingTails?.([actor,...targets]);
  const body=actor.fullBodySprite,previous=body.renderable;
  const layer=engine.effectLayer,screenSpace=clip?new Container():null;
  const mirror=actor.team==='ALLY'?1:-1;
  if(clip){
    body.renderable=false;
    screenSpace.eventMode='none';screenSpace.label='족신 '+skill.name;
    screenSpace.addChild(clip.root);layer.addChild(screenSpace);
  }
  // One registered battle clock owns both sprite frames and authoritative HP receipts.
  const clock={t:0},duration=skill.durationMs/1000,rate=engine.actionPlaybackSpeed();
  let index=0,painted=0,lastFrame=0;
  function paint(seconds,contact=false){
    if(!clip)return;
    const view=engine.app.screen;
    screenSpace.setFromMatrix(layer.worldTransform.clone().invert());
    clip.fit(view.width,view.height,mirror);
    const frame=seconds*clip.data.fps;
    lastFrame=Math.max(lastFrame,contact?Math.round(frame):Math.floor(frame+1e-7));
    clip.seekFrame(lastFrame);
    painted++;
  }
  function draw(){
    if(!valid())return;
    while(index<beats.length&&beats[index].at<=clock.t+1e-7){
      const beat=beats[index++],hits=[];
      paint(beat.at,true);
      for(const row of beat.rows)if(!row.target.root.destroyed){row.apply();if(row.hit)hits.push(row.hit);}
      if(hits.length&&engine.battleData?.citadelDamageHud){
        engine.app.canvas.dispatchEvent(new CustomEvent(JOKSIN_IMPACT_EVENT,{bubbles:true,detail:{hits}}));
      }
    }
    paint(clock.t);
  }
  draw();
  return engine.timeline(tl=>tl.to(clock,{t:duration,duration,ease:'none',onUpdate:draw}),()=>{
    if(clip){
      if(!actor.root.destroyed)body.renderable=previous;
      clip.root.removeFromParent();screenSpace.removeFromParent();screenSpace.destroy();
      void clip.destroy();
    }
    engine.lastMercenaryPlayback={code:JOKSIN_CODE,mode:skill.key,authoritative:true,contactSeconds:beats.map(b=>b.at),
      appliedContacts:index,paintedFrames:painted,playbackRate:rate,durationSeconds:duration};
  },rate,{owners:[actor,...targets]});
}

export function playJoksinSkill(engine,event){
  const actor=engine.combatantById(event.actorId),skill=JOKSIN_SKILLS.find(s=>s.id===event.skillId);
  if(actor?.cardId!==JOKSIN_CODE||event.type!==JOKSIN_EVENT||!skill)return false;
  const targets=new Set(),beats=(event.beats||[]).map(b=>({at:b.atMs/1000,rows:b.hits.flatMap(hit=>{
    const target=engine.combatantById(hit.targetId);
    if(!target||target.root.destroyed||target.team===actor.team)return [];
    targets.add(target);
    return [{target,hit,apply:()=>applyHit(engine,target,hit,skill.targetRule==='all')}];
  })}));
  return play(engine,actor,[...targets],skill,beats);
}

export function playJoksinBasic(engine,{attacker,target,damage=0,targetHp=null,targetShield=null,receipt,onImpact=()=>{}}){
  if(!engine.isAlive(attacker)||!engine.isAlive(target))return false;
  const skill=JOKSIN_SKILLS[1];
  return play(engine,attacker,[target],skill,[{at:skill.contactsMs.at(-1)/1000,rows:[{target,hit:receipt,apply(){
    if(!(engine.battleData?.citadelDamageHud&&engine.cooperativeFrame?.has(target.id))){
      if(targetHp!==null&&Number.isFinite(Number(targetHp)))engine.syncTargetHp(target,Number(targetHp));
      if(targetShield!==null&&Number.isFinite(Number(targetShield)))engine.syncTargetShield(target,Number(targetShield));
    }
    onImpact(target);engine.showAccountBattleUnitDamage(target,{damage,impactPoint:targetPoint(engine,target)});
  }}]}]);
}
