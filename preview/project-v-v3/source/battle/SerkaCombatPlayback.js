import {Sprite,Texture} from 'pixi.js';
import {SERKA_CODE,SERKA_ART,SERKA_SKILLS,SERKA_EVENT,SERKA_IMPACT_EVENT} from '../../../../shared/mercenary-serka-v1.mjs';

const runtime='/assets/ui/project-v/mercenaries/serka-20261129/renderer.mjs';
const sessions=new WeakMap();
export const serkaBattleArt=code=>code===SERKA_CODE?{...SERKA_ART,calmIdle:true,spriteUrl:'/'+SERKA_ART.battleSprite,
  footAnchor:{x:.55,y:1},bodyHeight:295,fullBodyHeight:295,originalTextureHeight:590}:null;

export function warmSerka(engine){
  if(sessions.has(engine))return sessions.get(engine);
  const session={abort:new AbortController(),generation:0,assets:null};
  sessions.set(engine,session);
  session.ready=import(runtime).then(mod=>mod.loadSerkaResources({signal:session.abort.signal})).then(assets=>{
    if(sessions.get(engine)===session)session.assets=assets;
  }).catch(()=>{if(sessions.get(engine)===session)sessions.delete(engine);});
  return session;
}
export function cancelSerka(engine){const s=sessions.get(engine);if(s)s.generation++;}
export function clearSerka(engine){
  const s=sessions.get(engine);if(!s)return;
  s.generation++;s.abort.abort();sessions.delete(engine);
}

const bodyPoint=(layer,a)=>layer.toLocal(a.view.toGlobal({x:0,y:-(a.art?.bodyHeight||a.fullBodyHeight)*.50}));
const blend=(a,b,t)=>a+(b-a)*t;
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
function syncReceipt(engine,target,h,area){
  if(!(engine.battleData?.citadelDamageHud&&engine.cooperativeFrame?.has(target.id))){
    if(Number.isFinite(h.targetHpAfter))engine.syncTargetHp(target,engine.eventHpPercent(target,h.targetHpAfter,h.targetMaxHp));
    if(Number.isFinite(h.targetShieldAfter))engine.syncTargetShield(target,h.targetShieldAfter,h.targetMaxShield);
  }
  if(h.dodge)engine.queueBanner('빗나감',SERKA_ART.accent,target.name);
  else engine.showAccountBattleUnitDamage(target,{damage:h.damage+h.absorbed,compactArea:area,impactPoint:bodyPoint(engine.uiLayer,target)});
}
async function play(engine,actor,targets,key,span,beats){
  if(!targets.length||!engine.isAlive(actor))return true;
  const session=warmSerka(engine),generation=session.generation,epoch=engine.playbackEpoch,entry=engine.mercenaryEpoch;
  const valid=()=>engine.visible&&!engine.mercenaryDisposed&&engine.playbackEpoch===epoch&&engine.mercenaryEpoch===entry&&
    session.generation===generation&&!actor.root.destroyed;
  if(!session.assets){
    let timer;
    try{await Promise.race([session.ready,new Promise(resolve=>{timer=setTimeout(resolve,3500);})]);}
    finally{clearTimeout(timer);}
  }
  if(!valid())return false;
  engine.settlePendingTails?.([actor,...targets]);actor.animationController.kill();actor.restoreNeutralAvatarPose?.();
  const start={x:actor.root.x,y:actor.root.y},first=targets[0],target=bodyPoint(engine.effectLayer,first);
  const unit=Math.max(.07,Math.abs(actor.root.scale.y)*actor.fullBodyHeight/232);
  const side=Math.abs(start.x-target.x)>90*unit?Math.sign(target.x-start.x):(target.x>engine.scene.width/2?1:-1);
  const reach=Math.min(400*unit,engine.scene.width*.49);
  const cast={x:Math.max(45*unit,Math.min(engine.scene.width-45*unit,target.x-side*reach)),y:first.root.y};
  const approach=Math.hypot(cast.x-start.x,cast.y-start.y)>12*unit?.17:0,back=approach,total=approach+span+back;
  const density=Math.min(1,(engine.mobile?800:1280)/engine.scene.width),canvas=document.createElement('canvas');
  canvas.width=Math.ceil(engine.scene.width*density);canvas.height=Math.ceil(engine.scene.height*density);
  const ctx=canvas.getContext('2d'),texture=Texture.from(canvas,true),overlay=new Sprite(texture);
  overlay.scale.set(1/density);engine.effectLayer.addChild(overlay);
  const clock={t:0},queued=[],applied=new Set(),prior=actor.fullBodySprite.renderable,rate=engine.actionPlaybackSpeed();
  let paintedFrames=0;
  function draw(){
    if(!valid())return;
    const due=queued.splice(0),t=due.length?due.at(-1).at:clock.t-approach;
    const walking=t<0||t>span;
    const mix=t<0?smooth((t+approach)/(approach||1)):t>span?1-smooth((t-span)/(back||1)):1;
    const foot={x:blend(start.x,cast.x,mix),y:blend(start.y,cast.y,mix)};
    ctx.resetTransform();ctx.clearRect(0,0,canvas.width,canvas.height);
    const assets=session.assets;
    if(assets){
      const aimFor=a=>{const p=bodyPoint(engine.effectLayer,a);return {x:(p.x-foot.x)/unit,y:(p.y-foot.y)/unit};};
      const points=beats.map(b=>{
        const live=b.rows.filter(r=>!r.target.root.destroyed),row=live.find(r=>!r.receipt?.dodge)||live[0];
        if(!row)return null;
        const pt=aimFor(row.target);return {...pt,target:row.target,hit:!row.receipt?.dodge};
      });
      const idx=beats.findIndex(b=>b.at>=t-.018),primary=points[idx<0?points.length-1:idx]||points.find(Boolean);
      const fallback={x:(target.x-foot.x)/unit,y:(target.y-foot.y)/unit},p=primary||fallback;
      const world={actorX:0,targetX:p.x,ground:0,aimY:p.y,fieldHits:points,coreOffset:108};
      ctx.scale(density*unit,density*unit);ctx.translate(foot.x/unit,foot.y/unit);
      const pose=assets.paint(ctx,walking?'move':key,walking?Math.abs(t<0?t+approach:t-span):t,world);
      if(!walking)for(let i=0;i<beats.length;i++){
        const age=t-beats[i].at;if(age<-.001||age>.47)continue;
        for(const row of beats[i].rows)if(row.target!==points[i]?.target&&!row.receipt?.dodge&&!row.target.root.destroyed)
          assets.secondary(ctx,key,i,t,aimFor(row.target),world);
      }
      actor.fullBodySprite.renderable=false;actor.root.position.set(foot.x+pose.x*unit,foot.y+pose.y*unit);paintedFrames++;
    }else actor.root.position.set(foot.x,foot.y);
    texture.source.update();
    for(const beat of due){
      const hits=[];
      for(const row of beat.rows){if(row.target.root.destroyed)continue;row.apply();if(row.receipt)hits.push(row.receipt);}
      if(hits.length&&engine.battleData?.citadelDamageHud)
        engine.app.canvas.dispatchEvent(new CustomEvent(SERKA_IMPACT_EVENT,{bubbles:true,detail:{hits}}));
    }
  }
  const cleanup=()=>{
    overlay.removeFromParent();overlay.destroy();texture.destroy(true);
    if(!actor.root.destroyed){
      actor.fullBodySprite.renderable=prior;actor.root.position.set(start.x,start.y);
      if(valid()&&actor.hp>0)actor.animationController.setState('IDLE');
    }
    engine.lastMercenaryPlayback={code:SERKA_CODE,mode:key,clockOwner:'V3_REGISTERED_GSAP',authoritative:true,
      contactSeconds:beats.map(b=>b.at),appliedContacts:applied.size,paintedFrames,playbackRate:rate,durationSeconds:total,elapsedSeconds:total/rate};
  };
  draw();
  return engine.timeline(tl=>{
    tl.to(clock,{t:total,duration:total,ease:'none'});
    beats.forEach((beat,i)=>tl.call(()=>{if(valid()&&!applied.has(i)){applied.add(i);queued.push(beat);}},[],approach+beat.at));
    tl.eventCallback('onUpdate',draw);
  },cleanup,rate,{owners:[actor,...targets]});
}
export function playSerkaSkill(engine,event){
  const actor=engine.combatantById(event.actorId),skill=SERKA_SKILLS.find(s=>s.id===event.skillId);
  if(actor?.cardId!==SERKA_CODE||event.type!==SERKA_EVENT||!skill)return true;
  const targets=new Map(),beats=(event.beats||[]).map(beat=>{
    const rows=[];
    for(const h of beat.hits){
      const target=engine.combatantById(h.targetId);if(!target||target.root.destroyed||target.team===actor.team)continue;
      targets.set(target.id,target);rows.push({target,receipt:h,apply:()=>syncReceipt(engine,target,h,skill.targetRule==='all')});
    }
    return {at:beat.atMs/1000,rows};
  });
  return play(engine,actor,[...targets.values()],skill.key,skill.durationMs/1000,beats);
}
export function playSerkaBasic(engine,{attacker,target,damage=0,targetHp=null,targetShield=null,receipt,onImpact=()=>{}}){
  if(!engine.isAlive(attacker)||!engine.isAlive(target))return false;
  return play(engine,attacker,[target],'normal',.54,[{at:SERKA_SKILLS[0].contactsMs[0]/1000,rows:[{target,receipt,apply(){
    if(!(engine.battleData?.citadelDamageHud&&engine.cooperativeFrame?.has(target.id))){
      if(targetHp!==null&&Number.isFinite(Number(targetHp)))engine.syncTargetHp(target,Number(targetHp));
      if(targetShield!==null&&Number.isFinite(Number(targetShield)))engine.syncTargetShield(target,Number(targetShield));
    }
    onImpact(target);engine.showAccountBattleUnitDamage(target,{damage,impactPoint:bodyPoint(engine.uiLayer,target)});
  }}]}]);
}
