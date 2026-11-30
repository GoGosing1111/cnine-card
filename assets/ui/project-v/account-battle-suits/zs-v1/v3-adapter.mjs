import './audio-player.js';
/** Attach to an already mounted PROJECT V BattleEngine. Times are seconds. */
export async function attachHongryeon(engine, {baseURL, data=globalThis.HongryeonData, unit=engine.accountBattleUnit, enemies=engine.enemies, allies=engine.allies, facing=1, camera=false, sound=true, onVisualCue, isCurrent=()=>true}={}) {
 const core=globalThis.HongryeonBattle.create(data),pixi=globalThis.ProjectVPixiBattle.fxRuntime;
 if(!unit?.bodySprite||!engine?.effectLayer)throw Error('V3 battle-suit slot is required');
 const root=unit.root,originalBody=unit.bodySprite,parent=root.parent;
 const names=new Set([...Object.values(data.actors).flatMap(a=>a.pages.concat(a.echoPages||[])),...Object.values(data.effects).map(a=>a.file),data.projection.body,data.projection.edge,'fx/accents.png']);
 if(data.radiance)for(const key of ['wing','farWing','aura','dais','orbit']){
  if(data.radiance[key])names.add(data.radiance[key].file);
 }
 for(const file of data.radiance?.outline?.pages||[])names.add(file);
 const url=new URL(baseURL||'./game/',document.baseURI),pages=new Map();
 await Promise.all([...names].map(async name=>{
  const assetURL=new URL(name,url).href,texture=await pixi.Assets.load(assetURL);
  texture.source.resolution=data.textureResolution||1;pages.set(name,texture);
  if(isCurrent())engine.rememberPendingLiveAsset?.(assetURL,texture);
 }));
 if(!isCurrent())return null;
 const pieces=new Map(), layers=[new pixi.Container(),new pixi.Container()];
 engine.backgroundLayer.addChild(layers[0]);engine.effectLayer.addChild(layers[1]);layers.forEach(a=>a.eventMode='none');
 const grade=new pixi.Sprite(pixi.Texture.WHITE);grade.tint=0x10071c;grade.eventMode='none';grade.visible=false;
 engine.backgroundLayer.addChildAt(grade,engine.backgroundLayer.getChildIndex(layers[0]));
 const floorLight=new pixi.Container(),backLight=new pixi.Container(),frontLight=new pixi.Container();
 floorLight.label='HongryeonDais';backLight.label='HongryeonBackLight';frontLight.label='HongryeonFrontLight';
 engine.backgroundLayer.addChildAt(floorLight,engine.backgroundLayer.getChildIndex(layers[0]));
 backLight.zIndex=originalBody.zIndex-1;frontLight.zIndex=originalBody.zIndex+1;
 unit.view.addChild(backLight,frontLight);layers.push(floorLight,backLight,frontLight);
 for(const layer of [floorLight,backLight,frontLight])layer.eventMode='none';
 const wardBack=new pixi.Container(),wardFront=new pixi.Container();
 wardBack.label='ZS Party Ward Back';wardFront.label='ZS Party Ward Front';
 wardBack.eventMode=wardFront.eventMode='none';
 engine.backgroundLayer.addChild(wardBack);engine.effectLayer.addChild(wardFront);
 const wardLayer=layers.length;layers.push(wardBack,wardFront);
 const pools=layers.map(()=>[]),formation={x:root.baseX??root.x,y:root.baseY??root.y};
 let home={...formation};
 const saved={tex:originalBody.texture,anchor:originalBody.anchor.clone(),scale:originalBody.scale.clone(),pos:originalBody.position.clone(),viewScale:unit.view.scale.clone(),viewPos:unit.view.position.clone(),weapon:unit.weaponSprite?.visible,name:unit.nameHud?.visible,depth:root.depthSortY};
 const targets=[...enemies].filter(a=>a.root&&a.view);
 const originalTargets=targets.map(a=>({a,x:a.view.x,y:a.view.y,tint:a.view.tint}));
 let mode='idle',time=0,effects=true,clock=null,speed=1,disposed=false,generation=0;
 let free=true,radianceVisible=true,phaseBase=0,lastAmbient=0,lastWorld=null,lastActor=null;
 unit.cancelFire?.();unit.stopIdle?.();unit.swordAnimation?.cancel?.();if(unit.weaponSprite)unit.weaponSprite.visible=false;if(unit.nameHud)unit.nameHud.visible=false;
 const canSound=()=>!!sound&&!!engine.audio?.enabled?.()&&engine.audio?.context?.state==='running';
 const soundOptions={context:()=>engine.audio?.context,output:()=>engine.audio?.master,enabled:canSound,baseURL:url};
 const foley=globalThis.HongryeonSound.create(data,soundOptions);
 const wardAudio=globalThis.HongryeonSound.create(data,soundOptions);
 function wardCue(clip,rate){
  const cue=core.soundCues('aegis',world()).filter(c=>c.clip===clip).at(-1);
  if(cue)wardAudio.play([{...cue,t:0}],()=>0,rate).catch(()=>wardAudio.stop());
 }
 function syncAudio(){foley.play(core.soundCues(mode,world()),()=>time,speed).catch(()=>foley.stop());}
 function tex(c){const key=c.file+':'+c.rect.join(',');if(!pieces.has(key))pieces.set(key,new pixi.Texture({source:pages.get(c.file).source,frame:new pixi.Rectangle(...c.rect)}));return pieces.get(key);}
 function unitPoint(a){const p=parent.toLocal(a.root.toGlobal({x:0,y:0})),top=parent.toLocal(a.root.toGlobal({x:0,y:-(a.fullBodyHeight||245)}));return {id:String(a.id),x:p.x,y:p.y,height:Math.max(1,Math.abs(top.y-p.y))};}
  let focusIds=null;
 function world(wardTargets=null){
  const available=engine.enemies.filter(a=>a.root&&!a.root.destroyed&&a.root.visible&&a.battleActive!==false);
  const victims=focusIds?focusIds.map(id=>available.find(actor=>String(actor.id)===id)).filter(Boolean):available;
  const source={x:root.baseX??home.x,y:root.baseY??home.y,id:unit.id??'suit'};
  return {home:source,bounds:{left:0,right:engine.scene.width},height:334*Math.abs(root.scale.y),facing,
   allies:(wardTargets?wardTargets.map(id=>engine.combatantById(id)):engine.allies).filter(a=>a?.root&&a!==unit&&a.root.visible&&a.battleActive!==false).map(unitPoint),
   enemies:victims.map(unitPoint),volleyOrder:focusIds};
 }
 function paint(c,index,n,transforms){
  let sprite=pools[index][n];if(!sprite){sprite=new pixi.Sprite();pools[index][n]=sprite;layers[index].addChild(sprite);}
  let basis=transforms[index];
  if(!basis){
   const layer=layers[index],project=(x,y)=>layer.toLocal(parent.toGlobal({x,y}));
   const o=project(0,0),u=project(1,0),v=project(0,1);
   basis={x:o.x,y:o.y,xx:u.x-o.x,xy:u.y-o.y,yx:v.x-o.x,yy:v.y-o.y,scale:Math.hypot(u.x-o.x,u.y-o.y)};
   transforms[index]=basis;
  }
  const x=basis.x+basis.xx*c.x+basis.yx*c.y,y=basis.y+basis.xy*c.x+basis.yy*c.y,factor=basis.scale;
  sprite.texture=tex(c);sprite.anchor.set(c.ax,c.ay);sprite.position.set(x,y);
  if(c.kind==='costume'){
   // Compose the owner's inverse transform with the world matrix, including perspective-plane rotation.
   const [a,b,k,l]=core.spriteMatrix(c),xx=basis.xx*a+basis.yx*b,xy=basis.xy*a+basis.yy*b;
   const yx=basis.xx*k+basis.yx*l,yy=basis.xy*k+basis.yy*l,rot=Math.atan2(xy,xx);
   sprite.rotation=rot;sprite.skew.set(rot-Math.atan2(-yx,yy),0);sprite.scale.set(Math.hypot(xx,xy),Math.hypot(yx,yy));
  }else{sprite.rotation=c.rotation;sprite.skew.set(0,0);sprite.scale.set(c.flip*c.w/c.rect[2]*factor,c.h/c.rect[3]*factor);}
  sprite.alpha=c.alpha;sprite.blendMode=c.blend;sprite.visible=true;
 }
 function drawWard(age,targets=null,impact=false){
  const counts=[0,0],transforms=[];
  if(age!==null&&effects&&!disposed){
   if(impact)engine.effectLayer.setChildIndex(wardFront,engine.effectLayer.children.length-1);
   const sample=core.sample('aegis',age,world(targets),true,age,false);
   for(let i=0;i<sample.commands.length;i++){
    if(i===sample.behind)continue;
    const group=i<sample.behind?0:1;
    paint(sample.commands[i],wardLayer+group,counts[group]++,transforms);
   }
  }
  counts.forEach((n,i)=>{for(const sprite of pools[wardLayer+i].slice(n))sprite.visible=false;});
 }
 function paintAppearance(r,transforms=[]){
  const draws=r?[r.ground,r.back,r.front]:[[],[],[]];
  draws.forEach((list,group)=>{
   const layer=group+2;
   list.forEach((c,n)=>paint(c,layer,n,transforms));
   for(let n=list.length;n<pools[layer].length;n++)pools[layer][n].visible=false;
  });
 }
 function tickAppearance(ticker){
  if(disposed||!free||clock||!effects||!radianceVisible||!data.radiance||!lastWorld)return;
  lastAmbient+=Math.min(.12,ticker.deltaMS/1000)*speed;
  paintAppearance(core.appearance(mode,time,lastAmbient,lastWorld,lastActor));
 }
 function seek(t,ambient){
  if(disposed)return;time=Math.min(core.duration(mode),Math.max(0,t));
  lastAmbient=ambient??(phaseBase+time);
  const w=world(),sample=core.sample(mode,time,w,effects,lastAmbient,radianceVisible),direction=sample.direction;
  lastWorld=w;lastActor=sample.actor;let behind=0,ahead=0;
  if(foley.active()&&!canSound())foley.stop();
  grade.visible=!!direction?.shade;
  if(grade.visible){const {width,height}=engine.scene;grade.position.set(-width,-height);grade.width=width*3;grade.height=height*3;grade.alpha=direction.shade;}
  const transforms=[];
  pools.slice(0,2).forEach(all=>all.forEach(s=>s.visible=false));
  root.position.set(sample.actor.pos.x,sample.actor.pos.y);root.depthSortY=sample.actor.ground;
  unit.view.position.set(0,0);unit.view.scale.set(1);
  for(let i=0;i<sample.commands.length;i++){
   const c=sample.commands[i];
   if(i===sample.behind){
    originalBody.texture=tex(c);originalBody.anchor.set(c.ax,c.ay);originalBody.position.set(0,0);
    originalBody.scale.set(c.w/c.rect[2]*c.flip/Math.abs(root.scale.x),c.h/c.rect[3]/Math.abs(root.scale.y));
   }else if(i<sample.behind)paint(c,0,behind++,transforms);else paint(c,1,ahead++,transforms);
  }
  paintAppearance(sample.radiance,transforms);
  if(camera)for(const saved of originalTargets){const h=sample.reactions[String(saved.a.id)];saved.a.view.position.set(saved.x+(h?.x||0)/Math.abs(saved.a.root.scale.x),saved.y+(h?.y||0)/Math.abs(saved.a.root.scale.y));
   if(mode==='lancevolley'&&h?.flash){const k=Math.round(255-69*h.flash);saved.a.view.tint=0xff0000+(k<<8)+k;}else if(saved.tint!==undefined)saved.a.view.tint=saved.tint;
  }
  if(camera&&engine.camera&&engine.scene){
   // Frame the active lane using the common camera pivot, including the rearward projection and the contact fan.
   const H=w.height,a=sample.actor,personal=!!sample.radiance&&['idle','move','dash','hit','down'].includes(mode),targets=mode==='charge'||personal?[]:(mode==='ward'||mode==='aegis')?w.allies:mode==='lancevolley'?w.enemies:w.enemies.slice(0,1);
   const group=mode==='aegis'||mode==='lancevolley';
   const xs=[a.pos.x-H*.46,a.pos.x+H*.46,a.tip.x];
   for(const target of targets)xs.push(target.x-H*.35,target.x+H*.45);
   if(sample.framing)xs.push(sample.framing.left,sample.framing.right);
   const costumeBounds=sample.radiance?.bounds;
   if(costumeBounds&&personal)xs.push(costumeBounds.left,costumeBounds.right);
   const lo=mode==='charge'||group?Math.max(w.bounds.left,Math.min(...xs)):Math.min(...xs);
   const hi=mode==='charge'||group?Math.min(w.bounds.right,Math.max(...xs)):Math.max(...xs),cx=(lo+hi)/2;
   const top=Math.min(personal?costumeBounds.top:Infinity,a.pos.y-H,a.tip.y,sample.framing?.top??Infinity,...targets.map(u=>u.y-u.height));
   const bottom=Math.max(personal?costumeBounds.bottom:-Infinity,sample.framing?.bottom??-Infinity,Math.max(a.ground,...targets.map(u=>u.y))+H*(mode==='charge'?.49:.14));
   const baseZoom=Math.max(1.012,Math.min(engine.mobile?2.25:2.03,engine.scene.width*(engine.mobile?(mode==='charge'||group?.86:.74):.86)/Math.max(hi-lo,H*1.9),
                       engine.scene.height*.77/Math.max(bottom-top,H*1.3)));
   const desiredZoom=Math.min(engine.mobile?2.65:2.6,baseZoom*(direction?.zoom??1));
   const withinStage=(wanted,span)=>{
    const half=Math.min(span/2,(span/2+sample.shake+Math.max(Math.abs(direction?.kickX||0),Math.abs(direction?.kickY||0))*zoom+1)/zoom);
    return Math.max(half,Math.min(span-half,wanted));
   };
   let zoom=desiredZoom;
   const baseX=personal?cx:cx-(engine.mobile?.055:.025)*engine.scene.width/zoom;
   const baseY=(top+bottom)/2+engine.scene.height*(personal?.017:group?.025:engine.mobile&&mode==='charge'?.04:.095)/zoom;
   const weight=direction?.weight||0;
   const planned=core.fitShot({x:baseX+weight*((direction?.focus.x??baseX)-baseX),
    y:baseY+weight*((direction?.focus.y??baseY)-baseY),z:zoom},engine.scene.width,engine.scene.height,direction,1.012);
   const shotCamera=core.fitCaster(planned,engine.scene.width,engine.scene.height,mode,time,sample.radiance,1.012);
   zoom=shotCamera.z;
   const fx=withinStage(shotCamera.x,engine.scene.width),fy=withinStage(shotCamera.y,engine.scene.height);
   engine.camera.focusAt({x:fx,y:fy},zoom);
   engine.stage.position.set(engine.camera.base.x+Math.sin(time*112)*sample.shake+(direction?.kickX||0)*zoom,
                             engine.camera.base.y+Math.cos(time*93)*sample.shake*.6+(direction?.kickY||0)*zoom);
  }
  engine.sortCombatDepth?.();return sample;
 }
 function cancel(){
  free=false;foley.stop();++generation;const old=clock;clock=null;if(old)old.kill();
  if(!disposed){seek(0);grade.visible=false;if(camera&&(mode==='aegis'||mode==='lancevolley'))engine.camera?.reset(true);}
 }
 function setMode(id,{carry}={}){
  if(!data.actors[id])throw Error('Unknown motion '+id);
  const completed=time>=core.duration(mode)-1e-7&&id!==mode;
  const nextHome=(carry??completed)?{x:root.x,y:core.at(mode,time,world()).ground}:{...formation};
  const nextPhase=carry===false?0:lastAmbient;
  cancel();phaseBase=nextPhase;home=nextHome;mode=id;free=id==='idle';return seek(0);
 }
 function play(){
  if(disposed)return;free=false;if(clock){clock.timeScale(speed).resume();syncAudio();return;}
  if(time>=core.duration(mode)){phaseBase=lastAmbient;seek(0);}else phaseBase=lastAmbient-time;
  const token=generation,state={t:time},duration=core.duration(mode)-time,sent=new Set();
  return engine.timeline(tl=>{
   clock=tl;syncAudio();tl.to(state,{t:core.duration(mode),duration,ease:'none',onUpdate(){
    if(token!==generation)return;
    const previous=time,s=seek(state.t);for(const cue of s.contacts)if(cue.t>previous&&cue.t<=time&&!sent.has(cue.id)){sent.add(cue.id);onVisualCue?.(cue);}
   }});
  },()=>{if(token===generation){clock=null;free=mode!=='down';}},speed);
 }
 function destroy(){if(disposed)return;wardAudio.stop();engine.app?.ticker?.remove(tickAppearance);cancel();disposed=true;root.position.set(formation.x,formation.y);if(camera)engine.camera?.reset(true);root.depthSortY=saved.depth;unit.view.scale.copyFrom(saved.viewScale);unit.view.position.copyFrom(saved.viewPos);originalBody.texture=saved.tex;originalBody.anchor.copyFrom(saved.anchor);originalBody.scale.copyFrom(saved.scale);originalBody.position.copyFrom(saved.pos);
  if(unit.weaponSprite)unit.weaponSprite.visible=saved.weapon;if(unit.nameHud)unit.nameHud.visible=saved.name;
  if(camera)originalTargets.filter(s=>!s.a.view.destroyed).forEach(s=>{s.a.view.position.set(s.x,s.y);if(s.tint!==undefined)s.a.view.tint=s.tint;});grade.destroy();layers.forEach(l=>l.destroy({children:true}));pieces.forEach(t=>t.destroy(false));pieces.clear();
 }
 seek(0);engine.app?.ticker?.add(tickAppearance);
 return {setMode,drawWard,wardCue,stopWardSound:()=>wardAudio.stop(),setPresence(alpha){for(const layer of [layers[0],layers[1],floorLight,wardBack,wardFront])layer.alpha=alpha;},setTargets(ids){focusIds=ids?ids.map(String):null;},draw(t,ambient){free=false;return seek(t,ambient);},startSound(rate){speed=rate;syncAudio();},stopSound(){foley.stop();},soundCues:()=>core.soundCues(mode,world()),seek(t){free=false;foley.stop();if(clock){clock.kill();clock=null;++generation;}return seek(t);},play,pause(){free=false;clock?.pause();foley.stop();},cancel,destroy,setSpeed(v){speed=Math.max(.25,Math.min(2,Number(v)||1));clock?.timeScale(speed);if(clock&&!clock.paused())syncAudio();},setEffects(v){effects=!!v;return seek(time,lastAmbient);},setRadiance(v){radianceVisible=!!v;return seek(time,lastAmbient);},snapshot(){const w=world();return {mode,time,effects,disposed,clock:!!clock,soundSources:foley.active(),backdrop:grade.visible,layerCounts:pools.slice(0,2).map(p=>p.filter(s=>s.visible).length),appearanceLayers:pools.slice(2,5).map(p=>p.filter(s=>s.visible).length),appearancePhase:lastAmbient,root:[root.x,root.y],scale:w.height,targets:w.enemies.length,allies:w.allies.length,cues:core.contacts(mode,w)};}};
}
