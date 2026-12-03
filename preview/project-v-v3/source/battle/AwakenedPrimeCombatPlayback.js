import {Container,Sprite,Texture} from 'pixi.js';
import {AWAKENED_PRIME_ART,AWAKENED_PRIME_CODE,AWAKENED_PRIME_EVENT,AWAKENED_PRIME_ROOT,AWAKENED_PRIME_SKILLS} from '../../../../shared/mercenary-awakened-prime-v1.mjs';
import {primeFieldRoute} from './AwakenedPrimeField.mjs';
import {BATTLE_DEVICE} from './BattleDevicePolicy.mjs';
import {areaBeatRows,pveField,targetSurface} from './JoksinField.mjs';

const sessions=new WeakMap();
const adapter='/'+AWAKENED_PRIME_ROOT+'bank.mjs?field=20261203-v2';
export const awakenedPrimeBattleArt=code=>code===AWAKENED_PRIME_CODE?{...AWAKENED_PRIME_ART,
  calmIdle:true,spriteUrl:'/'+AWAKENED_PRIME_ART.battleSprite,footAnchor:{x:.52,y:.993},
  bodyHeight:410,fullBodyHeight:410,originalTextureHeight:720}:null;

export function warmAwakenedPrime(engine){
  let session=sessions.get(engine);
  if(session)return session;
  session={generation:0,disposed:false,bank:null};
  sessions.set(engine,session);
  const compact=!!(engine.mobile||BATTLE_DEVICE.lowMemory||matchMedia('(max-width:700px)').matches);
  session.ready=import(adapter).then(module=>module.openBank(compact)).then(bank=>{
    if(session.disposed){bank.destroy();return null;}
    session.bank=bank;
    void bank.prepare('draw').then(clip=>clip.release()).catch(()=>{});
    return bank;
  }).catch(()=>{if(sessions.get(engine)===session)sessions.delete(engine);return null;});
  return session;
}
export function setupAwakenedPrime(engine,actor){
  // The character creates its default idle loop before its mercenary art is attached.
  if(actor.state==='IDLE')actor.setState('IDLE');
  return warmAwakenedPrime(engine);
}
export function cancelAwakenedPrime(engine){const session=sessions.get(engine);if(session)session.generation++;}
export function clearAwakenedPrime(engine){
  const session=sessions.get(engine);if(!session)return;
  session.generation++;session.disposed=true;session.bank?.destroy();sessions.delete(engine);
}
const smooth=value=>{const t=Math.min(1,Math.max(0,value));return t*t*(3-2*t);};
function showHit(engine,target,hit,area,point){
  if(!(engine.battleData?.citadelDamageHud&&engine.cooperativeFrame?.has(target.id))){
    if(Number.isFinite(hit.targetHpAfter))engine.syncTargetHp(target,engine.eventHpPercent(target,hit.targetHpAfter,hit.targetMaxHp));
    if(Number.isFinite(hit.targetShieldAfter))engine.syncTargetShield(target,hit.targetShieldAfter,hit.targetMaxShield);
  }
  if(hit.dodge)engine.queueBanner('빗나감',AWAKENED_PRIME_ART.accent,target.name);
  else engine.showAccountBattleUnitDamage(target,{damage:hit.damage+hit.absorbed,compactArea:area,impactPoint:engine.uiLayer.toLocal(point)});
}

function paintAreaHit(ctx,field,art,beat,age,body,facing){
  const phase=Math.max(0,age/.22);
  if(phase>=1)return;
  const cel=Math.min(18,5+Math.floor(phase*14)),opacity=(1-phase)*.92;
  for(const row of beat.rows){
    const a=facing>0?row[0]:row.at(-1),b=facing>0?row.at(-1):row[0];
    const dx=b.x-a.x,dy=b.y-a.y,span=Math.hypot(dx,dy)+body*.94;
    const slope=Math.atan2(dy,dx||facing),pad=body*.46;
    if(beat.ink==='plume'){
      for(const p of row)field.sampleInk(ctx,art,'plume',cel,p.x,p.ground,body*.88,Math.max(body*(.96+phase*.24),p.ground-p.y+body*.32),0,opacity);
    }else if(beat.ink==='sweep'){
      field.sampleInk(ctx,art,'sweep',cel,(a.x+b.x)*.5,(a.y+b.y)*.5,span,body*(.55+phase*.30),
        dx||dy?Math.atan2(dy*facing,dx*facing):0,opacity,facing);
    }else{
      field.sampleInk(ctx,art,'cut',cel,a.x-Math.cos(slope)*pad,a.y-Math.sin(slope)*pad,span*1.15,body*.45,slope,opacity);
    }
  }
}
async function play(engine,actor,skill,targets,beats,basic=false,area=false){
  if(!targets.length||!engine.isAlive(actor))return false;
  const session=warmAwakenedPrime(engine),generation=session.generation,epoch=engine.playbackEpoch,fieldEpoch=engine.mercenaryEpoch;
  const valid=()=>!session.disposed&&generation===session.generation&&epoch===engine.playbackEpoch&&fieldEpoch===engine.mercenaryEpoch&&engine.visible&&!engine.mercenaryDisposed&&!actor.root.destroyed;
  const bank=await session.ready;
  if(!valid())return false;
  const clip=await bank?.prepare(skill.key).catch(()=>null);
  if(!valid()){clip?.release();return false;}
  if(bank&&!basic){
    const next=AWAKENED_PRIME_SKILLS[(AWAKENED_PRIME_SKILLS.indexOf(skill)+1)%AWAKENED_PRIME_SKILLS.length];
    bank.prefetch(next.key);
  }
  engine.settlePendingTails?.([actor,...targets]);
  const scene=new Container(),parent=engine.effectLayer,canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  canvas.width=canvas.height=1;
  const texture=Texture.from(canvas),sprite=new Sprite(texture);
  scene.label='각성 프라임 '+skill.name;scene.eventMode='none';scene.addChild(sprite);parent.addChild(scene);
  const field=bank?.field,rate=30000/1001,first=basic?158:skill.startFrame,last=basic?180:skill.endFrame;
  const startMs=basic?1000*first/rate:Math.max(5000,1000*first/rate),duration=(last*1000/rate-startMs)/1000;
  const playbackRate=basic?1.16:duration>2.6?1.24:1.18;
  const body=actor.fullBodySprite,original=body.renderable,clock={t:0},origin=actor.root.toGlobal({x:0,y:0});
  const distance=unit=>{const p=targetSurface(unit);return Math.hypot(p.x-origin.x,p.y-origin.y);};
  const focus=targets.reduce((best,t)=>distance(t)<distance(best)?t:best);
  let areaBeat=null,formation=null,route=null,blade=null,reach=null,areaContacts=0;
  const firstContact=basic?166:Math.round((startMs+skill.contactsMs[0])*rate/1000);
  const lastContact=basic?166:Math.round((startMs+skill.contactsMs.at(-1))*rate/1000);
  let cursor=0,frames=0,prior=-1,viewWidth=0,viewHeight=0,finished=false;
  const sparks=new Map();
  function draw(){
    if(!valid())return;
    const view=engine.app.screen,w=view.width,h=view.height;
    const frame=Math.min(last-1,Math.floor((startMs+clock.t*1000)*rate/1000+1e-7));
    const resized=viewWidth!==w||viewHeight!==h;
    const hitDue=cursor<beats.length&&beats[cursor].at<=clock.t+.0001;
    if(frame===prior&&!resized&&!hitDue)return;
    const k=Math.min(1,(bank?.edition==='compact'?720:1120)/Math.max(w,h));
    if(resized){viewWidth=w;viewHeight=h;canvas.width=Math.max(1,Math.round(w*k));canvas.height=Math.max(1,Math.round(h*k));texture.source.resize(canvas.width,canvas.height);sprite.width=w;sprite.height=h;}
    scene.setFromMatrix(parent.worldTransform.clone().invert());
    const home=actor.root.toGlobal({x:0,y:0}),top=actor.root.toGlobal({x:0,y:-410});
    const height=Math.max(1,Math.hypot(home.x-top.x,home.y-top.y)*470/472),target=targetSurface(focus);
    if(area&&resized){
      const points=targets.filter(t=>!t.root.destroyed).map(targetSurface);
      if(points.length)formation={x:(Math.min(...points.map(p=>p.x))+Math.max(...points.map(p=>p.x)))*.5,
        ground:(Math.min(...points.map(p=>p.ground))+Math.max(...points.map(p=>p.ground)))*.5};
    }
    const mirror=target.x<home.x,world=(m)=>[mirror?w-m[0]:m[0],m[1]];
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);ctx.clearRect(0,0,w,h);
    if(clip){
      if(resized||!route||route.mirror!==mirror||Math.abs(route.height-height)>.1){
        route=primeFieldRoute(field,{first,last,contact:firstContact,w,h,height,mirror,target});
      }
      const pose=field.place(Math.max(frame,157),w,h,height);
      const arrive=smooth((frame-first)/Math.max(1,firstContact-first)),recover=smooth((last-1-frame)/Math.max(1,last-1-lastContact));
      const {dx,dy}=route.offset(pose,Math.min(arrive,recover),home);
      const tip=world(pose.point(4));blade={x:tip[0]+dx,y:tip[1]+dy};
      body.renderable=frame<157?original:false;
      for(const layer of field.layers)if(field.layerVisible(layer,frame))field.paint(layer,ctx,w,h,frame,clip.art,mirror,height,dx,dy,formation);
    }
    while(cursor<beats.length&&beats[cursor].at<=clock.t+.0001){
      const beat=beats[cursor++],receipts=[],positions=[];
      for(const row of beat.rows){
        if(row.target.root.destroyed)continue;
        const p=targetSurface(row.target);row.apply(p);
        if(!row.hit?.dodge){sparks.set(row.target,{time:clock.t,p});if(area)positions.push(p);}
        if(row.hit)receipts.push(row.hit);
      }
      const ink=field?.contactInk(Math.round((startMs+beat.at*1000)*rate/1000));
      if(blade&&ink!=='plume'&&beat.rows.some(row=>row.target===focus&&!row.hit?.dodge)){
        const distance=Math.hypot(target.x-blade.x,target.y-blade.y);
        if(distance>height*.26&&distance<Math.max(w*.28,height*1.9))reach={at:clock.t,blade,target,distance};
      }
      if(positions.length&&clip){
        areaBeat={rows:areaBeatRows(positions,height),ink,at:clock.t};
        areaContacts+=positions.length;
      }
      if(receipts.length&&engine.battleData?.citadelDamageHud)engine.app.canvas.dispatchEvent(new CustomEvent('awakened-prime-impact',{bubbles:true,detail:{hits:receipts}}));
    }
    if(reach){
      const t=(clock.t-reach.at)/.15;
      if(t>=1)reach=null;
      else{
        const {blade,target,distance}=reach,angle=Math.atan2(target.y-blade.y,target.x-blade.x);
        field.sampleInk(ctx,clip.art,'cut',Math.min(18,6+Math.floor(t*13)),blade.x,blade.y,distance*1.12,height*.19,angle,(1-t)*.84);
      }
    }
    if(areaBeat)paintAreaHit(ctx,field,clip.art,areaBeat,clock.t-areaBeat.at,height,mirror?-1:1);
    for(const [unit,{time,p}] of sparks){
      const age=(clock.t-time)/.14;if(age>=1){sparks.delete(unit);continue;}
      ctx.save();ctx.translate(p.x,p.y);ctx.rotate(-.62);ctx.globalAlpha=1-age;
      ctx.fillStyle='#e41d3b';ctx.beginPath();ctx.ellipse(0,0,height*.18*(1+age),height*.033,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#fff0db';ctx.fillRect(-height*.09,-height*.009,height*.18,height*.018);ctx.restore();
    }
    texture.source.update();prior=frame;frames++;
  }
  function finish(){
    if(finished)return;finished=true;
    if(!actor.root.destroyed)body.renderable=original;
    scene.removeFromParent();scene.destroy({children:true});texture.destroy(true);canvas.width=canvas.height=1;clip?.release();
    engine.lastMercenaryPlayback={code:AWAKENED_PRIME_CODE,mode:skill.key,basic,authoritative:true,paintedFrames:frames,appliedContacts:cursor,areaContacts,playbackRate,sourceFps:rate,edition:bank?.edition,artLoaded:!!clip,durationSeconds:duration};
  }
  try{draw();return await engine.timeline(tl=>tl.to(clock,{t:duration,duration,ease:'none',onUpdate:draw}),finish,playbackRate,{owners:[actor,...targets]});}
  finally{finish();}
}

export function playAwakenedPrimeSkill(engine,event){
  const actor=engine.combatantById(event.actorId),skill=AWAKENED_PRIME_SKILLS.find(s=>s.id===event.skillId);
  if(!skill||actor?.cardId!==AWAKENED_PRIME_CODE||event.type!==AWAKENED_PRIME_EVENT)return false;
  const pve=pveField(engine,event.battleMode);
  const area=(pve?skill.pveTargetRule:skill.targetRule)==='all';
  const targets=new Set(),beats=(event.beats||[]).map(beat=>({at:beat.atMs/1000,rows:beat.hits.flatMap(hit=>{
    const target=engine.combatantById(hit.targetId);
    if(!target||target.root.destroyed||target.team===actor.team)return [];
    targets.add(target);return [{target,hit,apply:p=>showHit(engine,target,hit,area,p)}];
  })}));
  return play(engine,actor,skill,[...targets],beats,false,area);
}

export function playAwakenedPrimeBasic(engine,{attacker,target,damage=0,targetHp=null,targetShield=null,receipt,onImpact=()=>{}}){
  if(!engine.isAlive(attacker)||!engine.isAlive(target))return false;
  const impact={target,hit:receipt,apply(p){
    if(!(engine.battleData?.citadelDamageHud&&engine.cooperativeFrame?.has(target.id))){
      if(targetHp!==null&&Number.isFinite(Number(targetHp)))engine.syncTargetHp(target,Number(targetHp));
      if(targetShield!==null&&Number.isFinite(Number(targetShield)))engine.syncTargetShield(target,Number(targetShield));
    }
    onImpact(target);engine.showAccountBattleUnitDamage(target,{damage,impactPoint:engine.uiLayer.toLocal(p)});
  }};
  return play(engine,attacker,AWAKENED_PRIME_SKILLS[0],[target],[{at:8*1001/30000,rows:[impact]}],true);
}
