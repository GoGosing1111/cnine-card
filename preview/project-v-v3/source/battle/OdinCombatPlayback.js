import {Container,Rectangle,Sprite,Texture} from 'pixi.js';
import {BATTLE_DEVICE} from './BattleDevicePolicy.mjs';
import {ODIN_CODE,ODIN_ART,ODIN_SKILLS,ODIN_EVENT,ODIN_IMPACT_EVENT} from '../../../../shared/mercenary-odin-v1.mjs';

const base='/assets/ui/project-v/mercenaries/odin-20261130/';
const renderer=base+'renderer.mjs';
const pixi={Container,Rectangle,Sprite,Texture},sessions=new WeakMap();
export const odinBattleArt=code=>code===ODIN_CODE?{...ODIN_ART,calmIdle:true,spriteUrl:'/'+ODIN_ART.battleSprite,
  footAnchor:{x:.5470852,y:.982421875},bodyHeight:300,fullBodyHeight:300/.9,originalTextureHeight:512}:null;
function warm(engine){
  let s=sessions.get(engine);if(s)return s;
  s={abort:new AbortController(),generation:0,guards:new Map(),busy:new Set(),clock:0};sessions.set(engine,s);
  s.ready=import(renderer).then(async mod=>{
    const assets=await mod.loadOdinBank(pixi,base,engine.mobile||BATTLE_DEVICE.lowMemory||matchMedia('(max-width:700px)').matches,s.abort.signal);
    if(sessions.get(engine)!==s){assets.destroy();return null;}
    s.assets=assets;s.Player=mod.GoldenLancerPlayback;return assets;
  }).catch(()=>{if(sessions.get(engine)===s)sessions.delete(engine);return null;});
  return s;
}
const toPoint=(layer,actor,fraction=0)=>layer.toLocal(actor.view.toGlobal({x:0,y:-(actor.art?.bodyHeight||actor.fullBodyHeight)*fraction}));
const bodyScale=actor=>Math.max(.06,Math.abs(actor.root.scale.y)*(actor.art?.bodyHeight||actor.fullBodyHeight)/192);
function guardLayout(engine,actor){
  const p=toPoint(engine.combatLayer,actor),scale=bodyScale(actor),facing=actor.team==='ALLY'?1:-1;
  return {caster:[p.x,p.y],target:[p.x+535*scale*facing,p.y],scale,facing};
}
export function warmOdinActor(engine,actor){
  const s=warm(engine);
  void s.ready.then(assets=>{
    if(!assets||actor.root.destroyed||engine.mercenaryDisposed||s.guards.has(actor)||sessions.get(engine)!==s)return;
    const p=new s.Player(pixi,engine,assets,{auraOnly:true,layout:()=>guardLayout(engine,actor)});
    p.select('guard');p.layers.forEach(l=>l.visible=false);s.guards.set(actor,p);
    if(s.tick)return;
    s.tick=t=>{
      if(!engine.visible||document.hidden)return;
      s.clock+=Math.min(t.deltaMS,80)/1000;
      if(s.clock-(s.last??-1)<1/(BATTLE_DEVICE.lowMemory?16:24))return;
      s.last=s.clock;
      for(const [unit,guard] of s.guards){
        if(unit.root.destroyed){guard.destroy();s.guards.delete(unit);continue;}
        const visible=!s.busy.has(unit)&&engine.isAlive(unit)&&unit.root.visible&&unit.fullBodySprite.visible&&unit.fullBodySprite.renderable&&unit.battleActive!==false;
        guard.layers.forEach(l=>l.visible=visible);
        if(visible)guard.draw(engine.reducedMotion?.4:s.clock%guard.duration);
      }
    };
    engine.app.ticker.add(s.tick);
  });
}
export function cancelOdin(engine){const s=sessions.get(engine);if(s)s.generation++;}
export function clearOdin(engine){
  const s=sessions.get(engine);if(!s)return;
  sessions.delete(engine);s.generation++;s.abort.abort();
  if(s.tick)engine.app.ticker.remove(s.tick);
  for(const guard of s.guards.values())guard.destroy();
  s.guards.clear();s.assets?.destroy();s.assets=null;
}
function applyReceipt(engine,target,h,area){
  if(!(engine.battleData?.citadelDamageHud&&engine.cooperativeFrame?.has(target.id))){
    if(Number.isFinite(h.targetHpAfter))engine.syncTargetHp(target,engine.eventHpPercent(target,h.targetHpAfter,h.targetMaxHp));
    if(Number.isFinite(h.targetShieldAfter))engine.syncTargetShield(target,h.targetShieldAfter,h.targetMaxShield);
  }
  if(h.dodge)engine.queueBanner('빗나감',ODIN_ART.accent,target.name);
  else engine.showAccountBattleUnitDamage(target,{damage:h.damage+h.absorbed,compactArea:area,impactPoint:toPoint(engine.uiLayer,target,.54)});
}
function paintSatellite(pool,idx,assets,engine,actor,target,age,ground){
  const point=toPoint(engine.effectLayer,target,ground?0:.54),phase=Math.min(1,age/.24);
  const name=ground?'socket'+Math.min(9,Math.floor(phase*10)):'armor-contact'+Math.min(5,Math.floor(phase*6));
  const e=assets.cells.get(name),scale=bodyScale(actor)*(ground?.38:.34);
  let spr=pool.children[idx];if(!spr){spr=new Sprite();pool.addChild(spr);}
  spr.label=name;spr.texture=e.texture;spr.anchor.set(-e.off[0]*e.q/e.texture.width,-e.off[1]*e.q/e.texture.height);
  spr.position.set(point.x,point.y);spr.scale.set(scale/e.q);spr.visible=true;spr.alpha=Math.min(1,(1-phase)*3);
}
async function play(engine,actor,targets,skill,beats){
  if(!targets.length||!engine.isAlive(actor))return true;
  const s=warm(engine),generation=s.generation,epoch=engine.playbackEpoch,entry=engine.mercenaryEpoch;
  const valid=()=>engine.visible&&!engine.mercenaryDisposed&&generation===s.generation&&epoch===engine.playbackEpoch&&entry===engine.mercenaryEpoch&&!actor.root.destroyed;
  if(!s.assets){let timer;try{await Promise.race([s.ready,new Promise(r=>{timer=setTimeout(r,5500);})]);}finally{clearTimeout(timer);}}
  if(!valid())return false;
  engine.settlePendingTails?.([actor,...targets]);
  actor.animationController.kill();actor.restoreNeutralAvatarPose?.();
  const start=toPoint(engine.combatLayer,actor),scale=bodyScale(actor),layer=engine.combatLayer;
  let primary=targets[0];
  const first=toPoint(layer,primary),dx=first.x-start.x;
  const face=Math.abs(dx)>20*scale?Math.sign(dx):(actor.team==='ALLY'?1:-1);
  const desired=Math.min(490*scale,engine.scene.width*.52),shortfall=Math.max(0,desired-Math.abs(dx));
  const castX=Math.max(32*scale,Math.min(engine.scene.width-32*scale,start.x-face*shortfall));
  const approach=Math.abs(castX-start.x)>10*scale?.14:0,span=skill?skill.durationMs/1000:.57;
  const offset=skill?skill.startMs/1000:0,total=span+2*approach,rate=engine.actionPlaybackSpeed();
  const clock={t:0},flashes=[],prior=actor.fullBodySprite.renderable;
  const extra=new Container();extra.eventMode='none';
  let x=start.x,frames=0,nextBeat=0;
  const playback=s.assets?new s.Player(pixi,engine,s.assets,{actorDepth:actor.root.zIndex+.01,layout:()=>{
    const floor=toPoint(layer,primary),chest=toPoint(layer,primary,.54);
    return {caster:[x,start.y],target:[chest.x,floor.y],chestOffset:chest.y-floor.y+107*scale,scale,facing:face,liveTarget:true};
  }}):null;
  if(playback){playback.select('full');actor.fullBodySprite.renderable=false;s.busy.add(actor);
    s.guards.get(actor)?.layers.forEach(l=>l.visible=false);}
  engine.effectLayer.addChild(extra);
  const events=s.assets?.data.clips.full.events||[];
  function paint(t){
    if(playback){playback.draw(offset+t);frames++;}
    let visible=0;
    for(let i=flashes.length-1;i>=0;i--){
      const f=flashes[i],age=t-f.at;
      if(age>=.24||f.target.root.destroyed){flashes.splice(i,1);continue;}
      if(s.assets&&age>=0)paintSatellite(extra,visible++,s.assets,engine,actor,f.target,age,f.ground);
    }
    for(let i=visible;i<extra.children.length;i++)extra.children[i].visible=false;
  }
  function strike(beat){
    const rows=beat.rows.filter(r=>!r.target.root.destroyed);
    const lead=rows.find(r=>!r.receipt?.dodge)||rows[0];
    if(!lead)return;
    primary=lead.target;
    const global=offset+beat.at;
    const contact=events.find(e=>e.type==='contact'&&Math.abs(e.at-global)<.001);
    for(const row of rows)if(row.target!==primary&&!row.receipt?.dodge){
      flashes.push({target:row.target,at:beat.at,ground:contact?.surface==='ground'||(!contact&&skill?.key==='fault')});
    }
    paint(beat.at);
    const hits=[];
    for(const row of rows){row.apply();if(row.receipt)hits.push(row.receipt);}
    if(hits.length&&engine.battleData?.citadelDamageHud)
      engine.app.canvas.dispatchEvent(new CustomEvent(ODIN_IMPACT_EVENT,{bubbles:true,detail:{hits}}));
  }
  function draw(){
    if(!valid())return;
    const raw=clock.t-approach;
    const ramp=approach?Math.min(1,Math.max(0,clock.t/approach),Math.max(0,(total-clock.t)/approach)):1;
    x=start.x+(castX-start.x)*ramp*ramp*(3-2*ramp);
    if(!primary||primary.root.destroyed){primary=targets.find(t=>!t.root.destroyed);if(!primary)return;}
    // A late or accelerated frame can cover several server beats. Paint and settle
    // each at its own timestamp before advancing to the next target or floor impact.
    const previous=nextBeat;
    while(nextBeat<beats.length&&beats[nextBeat].at<=raw+1e-7)strike(beats[nextBeat++]);
    if(previous===nextBeat)paint(Math.max(0,Math.min(span,raw)));
  }
  draw();
  return engine.timeline(tl=>{
    tl.to(clock,{t:total,duration:total,ease:'none',onUpdate:draw});
  },()=>{
    playback?.destroy();extra.removeFromParent();extra.destroy({children:true});s.busy.delete(actor);
    if(!actor.root.destroyed){actor.fullBodySprite.renderable=prior;if(valid()&&actor.hp>0)actor.animationController.setState('IDLE');}
    engine.lastMercenaryPlayback={code:ODIN_CODE,mode:skill?.key||'basic',clockOwner:'V3_REGISTERED_GSAP',authoritative:true,
      contactSeconds:beats.map(b=>b.at),appliedContacts:nextBeat,paintedFrames:frames,playbackRate:rate,durationSeconds:total,elapsedSeconds:total/rate};
  },rate,{owners:[actor,...targets]});
}
export function playOdinSkill(engine,event){
  const actor=engine.combatantById(event.actorId),skill=ODIN_SKILLS.find(s=>s.id===event.skillId);
  if(actor?.cardId!==ODIN_CODE||event.type!==ODIN_EVENT||!skill)return true;
  const targets=new Map(),beats=(event.beats||[]).map(b=>({at:b.atMs/1000,rows:b.hits.flatMap(h=>{
    const t=engine.combatantById(h.targetId);if(!t||t.root.destroyed||t.team===actor.team)return [];
    targets.set(t.id,t);return [{target:t,receipt:h,apply:()=>applyReceipt(engine,t,h,skill.targetRule==='all')}];
  })}));
  return play(engine,actor,[...targets.values()],skill,beats);
}
export function playOdinBasic(engine,{attacker,target,damage=0,targetHp=null,targetShield=null,receipt,onImpact=()=>{}}){
  if(!engine.isAlive(attacker)||!engine.isAlive(target))return false;
  return play(engine,attacker,[target],null,[{at:ODIN_SKILLS[0].contactsMs[0]/1000,rows:[{target,receipt,apply(){
    if(!(engine.battleData?.citadelDamageHud&&engine.cooperativeFrame?.has(target.id))){
      if(targetHp!==null&&Number.isFinite(Number(targetHp)))engine.syncTargetHp(target,Number(targetHp));
      if(targetShield!==null&&Number.isFinite(Number(targetShield)))engine.syncTargetShield(target,Number(targetShield));
    }
    onImpact(target);engine.showAccountBattleUnitDamage(target,{damage,impactPoint:toPoint(engine.uiLayer,target,.54)});
  }}]}]);
}
