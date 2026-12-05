import {Container,Sprite,Texture} from 'pixi.js';
import {SEORYEONG_ART,SEORYEONG_CODE,SEORYEONG_EVENT,SEORYEONG_ROOT,SEORYEONG_SKILLS} from '../../../../shared/mercenary-seoryeong-v1.mjs';
import {BATTLE_DEVICE} from './BattleDevicePolicy.mjs';
import {targetSurface} from './JoksinField.mjs';

const sessions=new WeakMap();
const fieldUrl='/'+SEORYEONG_ROOT+'field.mjs';
const pixi={Container,Sprite,Texture};
export const seoryeongBattleArt=code=>code===SEORYEONG_CODE?{...SEORYEONG_ART,calmIdle:true,
  spriteUrl:'/'+SEORYEONG_ART.battleSprite,footAnchor:{x:.50,y:.995},bodyHeight:410,fullBodyHeight:410,originalTextureHeight:257}:null;

export function warmSeoryeong(engine){
  let session=sessions.get(engine);
  if(session)return session;
  const compact=!!(engine.mobile||BATTLE_DEVICE.lowMemory||matchMedia('(max-width:700px)').matches);
  session={compact,generation:0,closed:false,casts:new Set()};
  sessions.set(engine,session);
  session.ready=import(fieldUrl).then(async module=>{
    if(session.closed)return null;
    const lease=module.acquireArt(compact);
    session.lease=lease;
    const assets=await lease.art;
    return session.closed?null:{module,assets};
  }).catch(()=>{
    session.lease?.release();
    if(sessions.get(engine)===session)sessions.delete(engine);
    return null;
  });
  return session;
}
export function cancelSeoryeong(engine){
  const session=sessions.get(engine);
  if(!session)return;
  session.generation++;
  for(const field of session.casts)field.stop();
}
export function clearSeoryeong(engine){
  const session=sessions.get(engine);
  if(!session)return;
  cancelSeoryeong(engine);session.closed=true;
  for(const field of session.casts)field.destroy();
  session.casts.clear();session.lease?.release();sessions.delete(engine);
}

function showHit(engine,target,hit,point,area){
  if(!(engine.battleData?.citadelDamageHud&&engine.cooperativeFrame?.has(target.id))){
    if(Number.isFinite(hit.targetHpAfter))engine.syncTargetHp(target,engine.eventHpPercent(target,hit.targetHpAfter,hit.targetMaxHp));
    if(Number.isFinite(hit.targetShieldAfter))engine.syncTargetShield(target,engine.eventHpPercent(target,hit.targetShieldAfter,hit.targetMaxShield));
  }
  if(hit.dodge)engine.queueBanner('빗나감',SEORYEONG_ART.accent,target.name);
  else engine.showAccountBattleUnitDamage(target,{damage:(hit.damage||0)+(hit.absorbed||0),compactArea:area,impactPoint:engine.uiLayer.toLocal(point)});
}
const basicSection={id:'slip',start:365,end:384,contacts:[373],basic:true};
async function play(engine,actor,skill,beats,basic=false){
  const targets=[...new Set(beats.flatMap(beat=>beat.rows.map(row=>row.target)))];
  if(!targets.length||!engine.isAlive(actor))return false;
  const focus=targets[0],session=warmSeoryeong(engine),generation=session.generation,epoch=engine.playbackEpoch;
  const valid=()=>!session.closed&&generation===session.generation&&epoch===engine.playbackEpoch&&engine.visible&&!actor.root.destroyed;
  const ready=await session.ready;if(!valid())return false;
  engine.settlePendingTails?.([actor,...targets]);
  const clock={t:0},sparks=new Map(),area=!basic&&skill.targetRule==='all';
  const red=['redline','breaker','counter','awakening'].includes(skill.key);
  function paintSecondary(ctx,R,assets,stage){
    for(const [unit,spark] of sparks){
      const age=(clock.t-spark.at)/.15;
      if(age>=1){sparks.delete(unit);continue;}
      const size=stage.body*(.34+.48*age);
      R.material(ctx,assets,red?'heavy':'breakring',.18+.70*age,spark.p.x,spark.p.y,size,size*.78,0,(1-age)*.86,stage.dir);
    }
  }
  let field;
  if(ready){
    field=await ready.module.attachField(engine,{unit:actor,target:focus,assets:ready.assets,compact:session.compact,PIXI:pixi,afterPaint:paintSecondary});
    if(!valid()){field.destroy();return false;}
    session.casts.add(field);field.play(skill.key,{section:basic?basicSection:null});field.pause();
  }
  const duration=field?.duration??(basic?19*1001/30000:skill.durationMs/1000);
  let cursor=0,frames=0,prior=-1,finished=false;
  function draw(){
    if(!valid())return;
    while(cursor<beats.length&&beats[cursor].at<=clock.t+.00001){
      const beat=beats[cursor++],rows=[];
      for(const row of beat.rows){
        if(row.target.root.destroyed)continue;
        const p=targetSurface(row.target);
        row.apply(p);
        if(row.hit)rows.push(row.hit);
        if(row.target!==focus&&!row.hit?.dodge)sparks.set(row.target,{at:beat.at,p});
      }
      if(rows.length&&engine.battleData?.citadelDamageHud)engine.app.canvas.dispatchEvent(new CustomEvent('seoryeong-impact',{bubbles:true,detail:{hits:rows}}));
    }
    field?.advance(clock.t);
    if(field&&field.frame!==prior){frames++;prior=field.frame;}
  }
  function finish(){
    if(finished)return;finished=true;
    if(field){session.casts.delete(field);field.destroy();}
    engine.lastMercenaryPlayback={code:SEORYEONG_CODE,mode:skill.key,basic,authoritative:true,artLoaded:!!field,
      appliedContacts:cursor,paintedFrames:frames,edition:session.compact?'compact':'desktop',durationSeconds:duration};
  }
  try{draw();return await engine.timeline(tl=>tl.to(clock,{t:duration,duration,ease:'none',onUpdate:draw}),finish,1,{owners:[actor,...targets]});}
  finally{finish();}
}
export function playSeoryeongSkill(engine,event){
  const actor=engine.combatantById(event.actorId),skill=SEORYEONG_SKILLS.find(s=>s.id===event.skillId);
  if(!skill||actor?.cardId!==SEORYEONG_CODE||event.type!==SEORYEONG_EVENT)return false;
  const area=skill.targetRule==='all',beats=(event.beats||[]).map(beat=>({at:beat.atMs/1000,rows:beat.hits.flatMap(hit=>{
    const target=engine.combatantById(hit.targetId);
    return target&&!target.root.destroyed&&target.team!==actor.team?[{target,hit,apply:p=>showHit(engine,target,hit,p,area)}]:[];
  })}));
  return play(engine,actor,skill,beats);
}
export function playSeoryeongBasic(engine,{attacker,target,damage=0,targetHp=null,targetShield=null,receipt,onImpact=()=>{}}){
  if(!engine.isAlive(attacker)||!engine.isAlive(target))return false;
  const row={target,hit:receipt,apply(p){
    if(!(engine.battleData?.citadelDamageHud&&engine.cooperativeFrame?.has(target.id))){
      if(targetHp!==null&&Number.isFinite(Number(targetHp)))engine.syncTargetHp(target,Number(targetHp));
      if(targetShield!==null&&Number.isFinite(Number(targetShield)))engine.syncTargetShield(target,Number(targetShield));
    }
    onImpact(target);engine.showAccountBattleUnitDamage(target,{damage,impactPoint:engine.uiLayer.toLocal(p)});
  }};
  return play(engine,attacker,SEORYEONG_SKILLS.find(s=>s.key===basicSection.id),[{at:8*1001/30000,rows:[row]}],true);
}
