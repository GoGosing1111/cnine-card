import {Assets,Container,Graphics,Rectangle,Sprite,Texture} from 'pixi.js';
import {BATTLE_DEVICE} from './BattleDevicePolicy.mjs';
import {JOKSIN_ART,JOKSIN_ART_ROOT,JOKSIN_CODE,JOKSIN_EVENT,JOKSIN_IMPACT_EVENT,JOKSIN_SKILLS} from '../../../../shared/mercenary-joksin-v1.mjs';

import {areaBeatRows,drawAreaBeat,drawContact,ease,emissionPlacement,fieldTiming,nearestStroke,targetSurface,travelPose} from './JoksinField.mjs';

const base = '/'+JOKSIN_ART_ROOT;
const fieldVersion='20261203-field';
const adapter=base+'v3-adapter.mjs?v=20261203-pve4';
const pixi = {Assets,Container,Rectangle,Sprite,Texture};
const sessions = new WeakMap();

export const joksinBattleArt = code => code===JOKSIN_CODE ? {
  ...JOKSIN_ART,calmIdle:true,spriteUrl:'/'+JOKSIN_ART.battleSprite+'?v='+fieldVersion,
  footAnchor:{x:.565,y:.995},bodyHeight:305,fullBodyHeight:306.5,originalTextureHeight:800
} : null;

export function warmJoksin(engine){
  let session=sessions.get(engine);
  if(session)return session;
  session={generation:0,ready:null};
  sessions.set(engine,session);
  const mobile=!!(engine.mobile||BATTLE_DEVICE.lowMemory||matchMedia('(max-width:700px)').matches);
  session.ready=import(adapter).then(module=>module.loadJoksinV3(pixi,base+'v3/manifest.json?v='+fieldVersion,{mobile})).catch(()=>{
    if(sessions.get(engine)===session)sessions.delete(engine);
    return null;
  });
  session.steps=session.ready.then(async bank=>{
    if(!bank?.manifest.fieldSteps)return null;
    const img=new Image();img.decoding='async';img.src=bank.manifest.fieldSteps;await img.decode();
    return Texture.from(img,true);
  }).catch(()=>null);
  return session;
}

export function cancelJoksin(engine){const session=sessions.get(engine);if(session)session.generation++;}
export function clearJoksin(engine){
  const session=sessions.get(engine);if(!session)return;
  cancelJoksin(engine);sessions.delete(engine);
  void session.steps.then(texture=>texture?.destroy(true));
}

function applyHit(engine,target,hit,area,point){
  if(!(engine.battleData?.citadelDamageHud&&engine.cooperativeFrame?.has(target.id))){
    if(Number.isFinite(hit.targetHpAfter))engine.syncTargetHp(target,engine.eventHpPercent(target,hit.targetHpAfter,hit.targetMaxHp));
    if(Number.isFinite(hit.targetShieldAfter))engine.syncTargetShield(target,hit.targetShieldAfter,hit.targetMaxShield);
  }
  if(hit.dodge)engine.queueBanner('빗나감',JOKSIN_ART.accent,target.name);
  else engine.showAccountBattleUnitDamage(target,{damage:hit.damage+hit.absorbed,compactArea:area,impactPoint:engine.uiLayer.toLocal(point)});
}

function pveField(engine,mode){
 if(mode)return mode==='PVE';
 const data=engine.battleData;
 if(data?.battleV2?.mode==='PVP'||['PVP','SIEGE'].includes(engine.activeBattlefieldMode))return false;
 return data?.battleV2?.mode==='PVE'||!!data?.monster||!!data?.cooperativeEncounter||['HUNT','TOWER','SEAL','RAID'].includes(engine.activeBattlefieldMode);
}
async function play(engine,actor,targets,skill,beats,pve,isBasic=false){
  if(!targets.length||!engine.isAlive(actor))return false;
  const session=warmJoksin(engine),generation=session.generation,epoch=engine.playbackEpoch,entryEpoch=engine.mercenaryEpoch;
  const valid=()=>generation===session.generation&&epoch===engine.playbackEpoch&&entryEpoch===engine.mercenaryEpoch&&
    engine.visible&&!engine.mercenaryDisposed&&!actor.root.destroyed;
  const bank=await session.ready;
  if(!valid())return false;
  const [clip,sheet]=await Promise.all([bank?.prepare(skill.key).catch(()=>null),session.steps]);
  if(!valid()){await clip?.destroy();return false;}

  engine.settlePendingTails?.([actor,...targets]);
  const layer=engine.effectLayer,scene=new Container(),body=actor.fullBodySprite,previous=body.renderable;
  scene.label='족신 '+skill.name;scene.eventMode='none';layer.addChild(scene);
  if(clip)scene.addChild(clip.root);
  const area=pve&&!isBasic&&skill.pveTargetRule==='all';
  const areaInk=area?new Graphics():null;
  if(areaInk){areaInk.label='족신 광역 궤적';areaInk.eventMode='none';scene.addChild(areaInk);}
  let fieldBeat=null;
  const traveller=new Sprite(body.texture);traveller.label='족신 측면 이동';scene.addChild(traveller);
  const tiles=sheet?[0,1,2].map(i=>new Texture({source:sheet.source,frame:new Rectangle(i*640,0,640,368)})):[];
  const idleTexture=body.texture,dx=actor.root.x-actor.baseX,dy=actor.root.y-actor.baseY;
  const homeLocal=()=>({x:actor.baseX+dx,y:actor.baseY+dy}),home=()=>actor.root.parent.toGlobal(homeLocal());
  const origin=home();
  const primary=targets.reduce((best,t)=>{
    const distance=u=>{const p=targetSurface(u);return Math.hypot(p.x-origin.x,p.ground-origin.y);};
    return distance(t)<distance(best)?t:best;
  });
  let focus=targetSurface(primary);
  const formation=area&&targets.length>1?targets:null;
  // Reuse the approved lightning cels at the other confirmed victims. The sprites
  // share GPU textures with the main bolt and disappear with that victim's impact.
  const columns=[];
  if(clip&&formation&&['spire','storm'].includes(skill.key)){
    const layer=new Container();layer.label='족신 분기 낙뢰';scene.addChildAt(layer,0);
    for(const target of targets.filter(t=>t!==primary)){
      const tracks=['rear','front'].map(name=>{
        const sprite=new Sprite(Texture.EMPTY),source=clip.root.getChildByLabel('족신 '+name);
        sprite.visible=false;sprite.eventMode='none';sprite.alpha=name==='front'?.83:.57;layer.addChild(sprite);
        return {name,sprite,source};
      });
      columns.push({target,tracks});
    }
  }
  const facing=focus.x===origin.x?(actor.team==='ALLY'?1:-1):Math.sign(focus.x-origin.x);
  function height(){
    const a=actor.root.toGlobal({x:0,y:0}),b=actor.root.toGlobal({x:0,y:-actor.art.bodyHeight});
    return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
  }
  const timing=fieldTiming(skill,isBasic,engine.reducedMotion?engine.actionPlaybackSpeed({paced:false}):0,pve);
  const distance=Math.hypot(focus.x-origin.x,focus.ground-origin.y)/height();
  const lead=timing.entry+Math.min(timing.maxIn,distance*timing.travelIn),back=timing.exit+Math.min(timing.maxOut,distance*timing.travelOut);
  let stamps=0;
  const cues=beats.map(beat=>{
    const hold=timing.hold;
    const due=lead+beat.at+stamps;stamps+=hold;return {...beat,due,hold};
  });
  const end=lead+timing.cast+stamps,total=end+back,clock={t:0},liveMarks=new Map();
  let index=0,painted=0,lastFrame=0,tip=null,grip=null,prevTip=null,tipFrame=-1;
  let fieldScale=1;
  const registry=clip?.data.field,baseAnchor=registry?.anchor||[520,405];
  body.renderable=false;

  function sideSprite(key,foot,h){
    const texture=tiles[key];
    traveller.visible=true;traveller.texture=texture||idleTexture;
    traveller.anchor.set(texture ? .5 : body.anchor.x,texture?335/368:body.anchor.y);
    const k=h/(texture?295:idleTexture.height*305/306.5);
    traveller.scale.set(facing*k,k);traveller.position.set(foot.x,foot.y);
  }
  function placeFoot(foot){
    const p=actor.root.parent.toLocal(foot);
    actor.root.position.set(p.x,p.y);
  }
  function viewFor(frame){
    const reg=registry?.frames[frame]||[baseAnchor[0]-75,405,baseAnchor[0]-38,356,baseAnchor[0],349,1];
    const map=(x,y)=>({x:focus.x+(x-baseAnchor[0])*fieldScale*facing,y:focus.ground+(y-baseAnchor[1])*fieldScale});
    return {reg,foot:map(reg[0],reg[1]),hand:map(reg[2],reg[3]),edge:map(reg[4],reg[5])};
  }
  function render(t,frame){
    if(!valid())return;
    scene.setFromMatrix(layer.worldTransform.clone().invert());
    if(!primary.root.destroyed)focus=targetSurface(primary);
    const h=height();fieldScale=h/133;
    const row=viewFor(frame),start=home(),view=engine.app.screen;
    if(t<lead||t>=end){
      const returning=t>=end,u=Math.min(1,returning?(t-end)/back:t/lead);
      const phase=ease(returning?u:Math.max(0,(u-.12)/.88));
      const entryFoot=viewFor(0).foot,exitFoot=viewFor((clip?.data.frameCount||1)-1).foot;
      const a=returning?exitFoot:start,b=returning?start:entryFoot;
      const foot={x:a.x+(b.x-a.x)*phase,y:a.y+(b.y-a.y)*phase-Math.sin(Math.PI*phase)*h*.12};
      placeFoot(foot);sideSprite(travelPose(u,returning),foot,h);
      if(clip)clip.root.visible=false;
    }else{
      placeFoot(row.foot);traveller.visible=false;
      if(clip&&registry){
        clip.root.visible=true;
        clip.drawField(frame,{x:focus.x,y:focus.ground,scale:fieldScale,facing,width:view.width,height:view.height,
          emission:emissionPlacement(skill.key,clip.data.sourceStartFrame+frame,focus,fieldScale,view,formation?.filter(t=>!t.root.destroyed).map(targetSurface))});
      }
      if(row.reg[6]||!clip)sideSprite(-1,row.foot,h);
    }
    if(frame!==tipFrame){prevTip=tip;tipFrame=frame;}
    tip=row.edge;grip=row.hand;lastFrame=frame;painted++;
    for(const [i,{target,tracks}] of columns.entries()){
      const mark=liveMarks.get(target),age=mark?t-mark.at:1;
      for(const {name,sprite,source} of tracks){
        const cell=clip.data.layers[name].frames[frame];
        sprite.visible=t>=lead&&t<end&&age>=0&&age<.28&&!!cell&&!!source?.visible;
        if(!sprite.visible)continue;
        const flip=i%2?-facing:facing,k=h*(1.80+(i%3)*.15)/baseAnchor[1];
        sprite.texture=source.texture;sprite.scale.set(k*flip,k);
        sprite.position.set(mark.point.x+(cell[1]-baseAnchor[0])*k*flip,mark.point.ground+(cell[2]-baseAnchor[1])*k);
      }
    }
    if(fieldBeat){
      const age=t-fieldBeat.at;
      drawAreaBeat(areaInk,fieldBeat.rows,skill.key,fieldBeat.kind,fieldBeat.beat,age,h,facing);
      if(age>=.28)fieldBeat=null;
    }
    for(const [target,mark] of liveMarks){
      const age=t-mark.at;
      if(age>=.20||target.root.destroyed){mark.ink.destroy();liveMarks.delete(target);continue;}
      drawContact(mark.ink,age,h,mark.origin,mark.point,mark.kind,mark.beat);
    }
  }
  const frameAt=s=>Math.min((clip?.data.frameCount||Math.round(timing.cast*30))-1,Math.max(0,Math.floor(s*30+1e-7)));
  let elapsedHolds=0;
  function draw(){
    if(!valid())return;
    while(index<cues.length&&cues[index].due<=clock.t+1e-7){
      const beat=cues[index++],frame=Math.round(beat.at*30),hits=[];
      render(beat.due,frame);
      const kind=clip?.data.events.find(e=>e.frame===frame)?.kind,points=[];
      for(const row of beat.rows){
        const target=row.target;if(target.root.destroyed)continue;
        const point=targetSurface(target);
        if(!row.hit?.dodge){
          let mark=liveMarks.get(target);
          if(!mark){const ink=new Graphics();ink.label='족신 적중 '+target.id;scene.addChild(ink);mark={ink};liveMarks.set(target,mark);}
          if(areaInk)points.push(point);
          const from=nearestStroke(prevTip||grip||point,tip||point,point);
          Object.assign(mark,{at:beat.due,point,origin:target===primary?from:null,kind,beat:index});
          drawContact(mark.ink,0,height(),mark.origin,point,kind,index);
        }
        row.apply(point);if(row.hit)hits.push(row.hit);
      }
      if(points.length){
        fieldBeat={at:beat.due,rows:areaBeatRows(points,height()),kind,beat:index};
        drawAreaBeat(areaInk,fieldBeat.rows,skill.key,kind,index,0,height(),facing);
      }
      if(hits.length&&engine.battleData?.citadelDamageHud)
        engine.app.canvas.dispatchEvent(new CustomEvent(JOKSIN_IMPACT_EVENT,{bubbles:true,detail:{hits}}));
      elapsedHolds+=beat.hold;
    }
    const last=cues[index-1],holding=last&&clock.t<last.due+last.hold;
    render(clock.t,holding?Math.round(last.at*30):Math.max(last?Math.round(last.at*30):0,frameAt(clock.t-lead-elapsedHolds)));
  }
  draw();
  return engine.timeline(tl=>tl.to(clock,{t:total,duration:total,ease:'none',onUpdate:draw}),()=>{
    if(!actor.root.destroyed){const p=homeLocal();actor.root.position.set(p.x,p.y);body.renderable=previous;}
    clip?.root.removeFromParent();scene.removeFromParent();scene.destroy({children:true});
    for(const tex of tiles)tex.destroy(false);void clip?.destroy();
    engine.lastMercenaryPlayback={code:JOKSIN_CODE,mode:skill.key,authoritative:true,contactSeconds:beats.map(b=>b.at),
      fieldContactSeconds:cues.map(c=>c.due/timing.rate),appliedContacts:index,paintedFrames:painted,playbackRate:timing.rate,
      durationSeconds:total,elapsedSeconds:total/timing.rate,lastFrame};
  },timing.rate,{owners:[actor,...targets]});
}

export function playJoksinSkill(engine,event){
  const actor=engine.combatantById(event.actorId),skill=JOKSIN_SKILLS.find(s=>s.id===event.skillId);
  if(actor?.cardId!==JOKSIN_CODE||event.type!==JOKSIN_EVENT||!skill)return false;
  const pve=pveField(engine,event.battleMode),area=(pve?skill.pveTargetRule:skill.targetRule)==='all';
  const targets=new Set(),beats=(event.beats||[]).map(b=>({at:b.atMs/1000,rows:b.hits.flatMap(hit=>{
    const target=engine.combatantById(hit.targetId);
    if(!target||target.root.destroyed||target.team===actor.team)return [];
    targets.add(target);
    return [{target,hit,apply:point=>applyHit(engine,target,hit,area,point)}];
  })}));
  return play(engine,actor,[...targets],skill,beats,pve);
}

export function playJoksinBasic(engine,{attacker,target,damage=0,targetHp=null,targetShield=null,receipt,onImpact=()=>{}}){
  if(!engine.isAlive(attacker)||!engine.isAlive(target))return false;
  // The PvE basic is a focused landing hit; the wide half-moon belongs to the actual area cast.
  const pve=pveField(engine),skill=JOKSIN_SKILLS[pve?0:1];
  return play(engine,attacker,[target],skill,[{at:skill.contactsMs.at(-1)/1000,rows:[{target,hit:receipt,apply(point){
    if(!(engine.battleData?.citadelDamageHud&&engine.cooperativeFrame?.has(target.id))){
      if(targetHp!==null&&Number.isFinite(Number(targetHp)))engine.syncTargetHp(target,Number(targetHp));
      if(targetShield!==null&&Number.isFinite(Number(targetShield)))engine.syncTargetShield(target,Number(targetShield));
    }
    onImpact(target);engine.showAccountBattleUnitDamage(target,{damage,impactPoint:engine.uiLayer.toLocal(point)});
  }}]}],pve,true);
}
