import {ZS_BODY,ZS_AREA_SKILL,ZS_AEGIS,zsVolleyImpactMs} from '../../../../shared/zs-body-v1.mjs';
import '../../../../assets/ui/project-v/account-battle-suits/zs-v1/battle.js';
import {attachHongryeon} from '../../../../assets/ui/project-v/account-battle-suits/zs-v1/v3-adapter.mjs';

const baseURL=ZS_BODY.image.slice(0,ZS_BODY.image.lastIndexOf('/')+1);
let manifest;
function loadManifest(){
  return manifest??=fetch(baseURL+'manifest.json?stance=20261130-still').then(r=>{
    if(!r.ok)throw Error('ZS-BODY battle resources '+r.status);
    return r.json();
  }).catch(error=>{manifest=null;throw error;});
}

export class ZsBodyAnimation{
  static async attach(engine,unit,isCurrent){
    const data=await loadManifest();
    if(!isCurrent())return null;
    const renderer=await attachHongryeon(engine,{baseURL,data,unit,isCurrent});
    if(!renderer)return null;
    return new ZsBodyAnimation(engine,unit,renderer,data);
  }
  constructor(engine,unit,renderer,data){
    Object.assign(this,{engine,unit,renderer,clips:data.actors,intrinsicArea:true,mode:'idle',age:0,ambient:0,actionIndex:0,completed:0});
    unit.swordAnimation=this;unit.bodySource=ZS_BODY.image;unit.weaponSource='';
    this.castFactory={create:(_engine,event,hits)=>this.beginVolley(event,hits)};
    engine.battleSuitSkillEffectFactories??=new Map();engine.battleSuitSkillEffectFactories.set(ZS_AREA_SKILL.code,this.castFactory);
    this.tick=this.tick.bind(this);engine.app.ticker.add(this.tick);
    this.renderer.setPresence(0);this.ready();
  }
  get rate(){return this.engine.combatClockRate||this.engine.paceScale||1;}
  duration(mode){return this.clips[mode].duration/(this.clips[mode].playbackRate||1);}
  show(mode,ids=null,age=0){
    this.mode=mode;this.age=age;this.renderer.setTargets(ids);this.renderer.setMode(mode,{carry:false});
    this.renderer.draw(age,this.ambient);
    if(mode!=='idle'){this.audioRate=this.rate;this.renderer.startSound(this.audioRate);}
  }
  ready(){if(!this.disposed&&!this.activeBatch&&!this.externalCast)this.show('idle');}
  tick(ticker){
    if(this.disposed)return;
    const presence=this.unit.active&&this.engine.visible&&this.unit.root.visible?this.unit.root.alpha:0;
    this.renderer.setPresence(presence);
    if(!presence){
      this.renderer.stopSound();this.renderer.stopWardSound();return;
    }
    const userPaused=this.engine.skillChipPlayback?.userPaused||this.engine.accountBattleUnitIsPaused?.();
    const dt=Math.min(.12,ticker.deltaMS/1000)*this.rate;
    if(this.counterWard){
      if(userPaused)this.renderer.stopWardSound();
      else this.advanceCounterWard(dt);
    }
    const paused=userPaused||this.engine.skillChipPlayback?.holds;
    if(paused){if(!this.paused)this.renderer.stopSound();this.paused=true;return;}
    if(this.mode!=='idle'&&(this.paused||this.audioRate!==this.rate)){this.audioRate=this.rate;this.renderer.startSound(this.rate);}
    this.paused=false;
    this.ambient+=dt;
    if(this.externalCast?.kind==='volley')return;
    const batch=this.activeBatch,end=this.duration(this.mode);
    this.age+=dt*(batch?.speed||1);
    if(this.mode==='idle')this.age%=end;
    this.renderer.draw(Math.min(this.age,end),this.ambient);
    if(batch&&this.age>=batch.contact)this.deliver();
    if(this.age>=end){
      if(batch)this.finishBatch(true);
      else if(this.externalCast?.kind==='ward')this.externalCast.destroy();
    }
  }
  takeBatch(queue){
    if(!queue.length)return null;
    const target=queue[0].target,entries=[];
    while(queue.length&&queue[0].target===target&&entries.length<48)entries.push(queue.shift());
    const mode=++this.actionIndex%4===1?'charge':'thrust';
    return {entries,mode,speed:Math.min(3.5,1+queue.length/16)};
  }
  play(batch,onImpact){
    const target=batch.entries[0]?.target;
    if(this.disposed||!target?.root?.visible||target.root.destroyed)return Promise.resolve(false);
    this.finishBatch(false);this.show(batch.mode,[target.id]);
    const contact=batch.mode==='charge'?70/90:37/60;
    return new Promise(resolve=>{this.activeBatch={...batch,target,resolve,onImpact,contact,delivered:false,epoch:this.engine.playbackEpoch};});
  }
  deliver(){
    const b=this.activeBatch;
    if(!b||b.delivered||b.epoch!==this.engine.playbackEpoch||b.target.root.destroyed||!b.target.root.visible)return;
    b.delivered=true;b.onImpact(b.entries);
  }
  finishBatch(complete){
    const b=this.activeBatch;if(!b)return;
    if(complete)this.deliver();
    this.activeBatch=null;if(b.delivered)this.completed++;
    b.resolve(b.delivered);this.ready();
  }
  reservation(kind){
    this.externalCast?.destroy();this.finishBatch(true);
    let release;
    const cast={kind,destroyed:false,done:new Promise(resolve=>{release=resolve;}),destroy:()=>{
      if(cast.destroyed)return;cast.destroyed=true;
      if(this.externalCast===cast){this.externalCast=null;this.ready();}
      release();
    }};
    this.externalCast=cast;return cast;
  }
  advanceCounterWard(dt){
    const ward=this.counterWard,clip=this.clips.aegis;
    // Hold the fully formed canopy through any enemy wind-up or resource load.
    const hold=(clip.choreography.blocks[0]-2)/60;
    ward.age=ward.timed||ward.impacted?ward.age+dt:Math.min(ward.age+dt,hold);
    if(ward.age>=this.duration('aegis')){this.clearCounterWard();return;}
    this.renderer.drawWard(ward.age,ward.targets);
  }
  confirmWardImpact(event){
    const ward=this.counterWard;
    if(!ward||ward.impacted||event.guardSkillCode!==ZS_AEGIS.code||event.actorId!==ward.actorId||(event.skillCode||event.type)!==ward.skillCode)return;
    ward.impacted=true;ward.age=this.clips.aegis.choreography.blocks.at(-1)/60;
    this.renderer.drawWard(ward.age,ward.targets,true);this.renderer.wardCue('block',this.rate);
  }
  clearCounterWard(){
    if(!this.counterWard)return;
    this.counterWard=null;this.renderer.drawWard(null);this.renderer.stopWardSound();
  }
  ward(event){
    if(this.disposed)return;
    if(event?.trigger==='APOCALYPSE_BOSS_AREA'||event?.trigger==='APOCALYPSE_DEPLOY'||event?.trigger==='LEGION_AUTO'){
      const age=this.clips.aegis.choreography.protectionTick/60;
      this.counterWard={actorId:event.triggerActorId,skillCode:event.triggerSkillCode,age,targets:event.targets?.map(row=>row.targetId),timed:event.trigger!=='APOCALYPSE_BOSS_AREA',impacted:false};
      this.renderer.drawWard(age,this.counterWard.targets);this.renderer.wardCue('ward',this.rate);return;
    }
    this.reservation('ward');this.show('aegis',null,ZS_AEGIS.openingDelayMs/1000);
  }
  beginVolley(event,hits){
    const ids=event.targetIds||[event.targetId],cast=this.reservation('volley');
    this.show('lancevolley',ids);
    const end=this.duration('lancevolley'),remaining=new Set(hits.map(hit=>String(hit.targetId)));
    const times=new Map(ids.map((id,i)=>[String(id),zsVolleyImpactMs(i,ids.length)/1000]));
    return Object.assign(cast,{clock:{time:0},sequence:{life:.13},effectDurationSeconds:end,startOnCast:true,cosmeticOnly:!hits.length,
      targetImpactTime:id=>times.get(String(id)),confirmImpact:(_index,_age,hit)=>remaining.delete(String(hit.targetId)),
      render:age=>{
        if(cast.destroyed||this.externalCast!==cast)return;
        let frame=Math.min(age,end);
        for(const id of remaining)frame=Math.min(frame,times.get(id)??end);
        this.age=frame;this.renderer.draw(frame,this.ambient);
        if(frame>=end&&!remaining.size)cast.destroy();
      }});
  }
  cancel(){this.clearCounterWard();this.finishBatch(false);this.externalCast?.destroy();this.renderer.stopSound();}
  onBattleCancel(){this.cancel();this.ready();}
  usesAsset(url){return String(url||'').includes(baseURL);}
  diagnostics(){return {suit:ZS_BODY.code,mode:this.mode,timeMs:Math.round(this.age*1000),completed:this.completed,intrinsicArea:true,appearance:this.renderer.snapshot().appearanceLayers};}
  destroy(){
    if(this.disposed)return;this.disposed=true;this.cancel();this.engine.app.ticker.remove(this.tick);
    if(this.engine.battleSuitSkillEffectFactories?.get(ZS_AREA_SKILL.code)===this.castFactory)this.engine.battleSuitSkillEffectFactories.delete(ZS_AREA_SKILL.code);
    this.renderer.destroy();
  }
}
