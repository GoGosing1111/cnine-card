/** Native PixiJS 8 texture tracks. Positions are viewport-relative so a unit's own scale never shrinks screen-wide FX. */
export async function loadJoksinV3(PIXI, manifestURL=new URL('./v3/manifest.json',import.meta.url), {mobile=false}={}){
 const absolute=new URL(manifestURL,document.baseURI);
 const read=async url=>{const r=await fetch(url);if(!r.ok)throw Error('족신 V3 '+r.status+' '+url);return r.json()};
 const manifest=await read(absolute);
 const clips=new Map(manifest.clips.map(c=>[c.id,c]));
 async function bankFile(file){
  const url=new URL(file.url,absolute);
  const response=await fetch(url);
  if(!response.ok)throw Error('족신 텍스처 '+response.status);
  const blob=await response.blob();
  if(blob.size!==file.bytes)throw Error('족신 텍스처 크기를 확인하세요.');
  return blob;
 }
 async function prepare(id){
  const row=clips.get(id);if(!row)throw Error('Unknown 족신 clip '+id);
  const d=row.descriptor,bank=row.delivery[mobile?'sd':'hd'];
  const files=await Promise.all(bank.files.map(bankFile));
  const root=new PIXI.Container(),tracks={},owned=[],textures=[];root.eventMode='none';
  async function acquired(name){
   const [part,start,size]=bank.pages[name],url=URL.createObjectURL(files[part].slice(start,start+size,'image/webp'));
   try{
    const img=new Image();img.decoding='async';img.src=url;await img.decode();
    const texture=PIXI.Texture.from(img,true);owned.push(texture);return texture;
   }finally{URL.revokeObjectURL(url);}
  }
  function release(){for(const texture of textures)texture.destroy(false);for(const page of owned)page.destroy(true);}
  try{
   for(const name of d.layerOrder){
    const raw=d.layers[name],all=await Promise.allSettled(raw.pages.map(acquired));
    const failure=all.find(p=>p.status==='rejected');if(failure)throw failure.reason;
    const pages=all.map(p=>p.value);
    const regions=raw.textures.map(([pg,x,y,w,h])=>{
     const q=mobile?.5:1;
     const texture=new PIXI.Texture({source:pages[pg].source,frame:new PIXI.Rectangle(x*q,y*q,w*q,h*q),orig:new PIXI.Rectangle(0,0,w,h)});textures.push(texture);return texture;});
    const sprite=new PIXI.Sprite(PIXI.Texture.EMPTY);sprite.label='족신 '+name;sprite.eventMode='none';root.addChild(sprite);
    tracks[name]={sprite,regions,raw,enabled:true};
   }
  }catch(e){root.destroy({children:true});release();throw e;}
  let index=0,disposed=false,fitX=1,fitY=1,flip=1;
  function seekFrame(f){
   if(disposed)return;index=Math.max(0,Math.min(d.frameCount-1,Math.floor(f)));
   const body=tracks.actor?.raw.frames[index],bodyTexture=body&&tracks.actor.regions[body[0]],film=tracks.cutin?.raw.frames[index];
   const baseX=body?body[1]+bodyTexture.width*.5:480,baseY=body?body[2]+bodyTexture.height:405;
   for(const [name,track] of Object.entries(tracks)){const cell=track.raw.frames[index];track.sprite.visible=track.enabled&&!!cell;
    if(!cell)continue;
    track.sprite.texture=track.regions[cell[0]];
    let x=cell[1]*fitX,y=cell[2]*fitY,kx=fitX,ky=fitY;
    if(name==='actor'||(name==='eyes'&&!film)){
     const k=Math.min(fitX,fitY);x=baseX*fitX+(cell[1]-baseX)*k;y=baseY*fitY+(cell[2]-baseY)*k;kx=ky=k;
    }else if(name==='cutin'||name==='eyes'){
     const k=Math.min(fitY,fitX*1.22);x=480*fitX+(cell[1]-480)*k;y=270*fitY+(cell[2]-270)*k;kx=ky=k;
    }
    track.sprite.position.set(x,y);track.sprite.scale.set(kx,ky);
   }
   return index;
  }
  function fit(width,height,facing=1){const x=width/manifest.width,y=height/manifest.height;
   if(x===fitX&&y===fitY&&facing===flip)return;fitX=x;fitY=y;flip=facing;
   root.scale.set(facing,1);root.position.set(facing<0?width:0,0);seekFrame(index);}
  // The practice player projects the film into its viewport. Live combat instead
  // registers the painted field to a combatant, keeping bodies and blades isotropic.
  function drawField(f,field){
   seekFrame(f);
   const film=tracks.cutin?.raw.frames[index],reg=d.field.frames[index];
   const {x,y,scale,facing,width,height}=field,[ax,ay]=d.field.anchor;
   root.position.set(0,0);root.scale.set(1);
   for(const [name,track] of Object.entries(tracks)){
    const cell=track.raw.frames[index];if(!cell)continue;
    const sprite=track.sprite,body=name==='actor'||(name==='eyes'&&!film);
    if(body&&reg[6]){sprite.visible=false;continue;}
    if(name==='cutin'||(name==='eyes'&&film)){
     const k=Math.min(height/540,width/960*1.22);
     sprite.scale.set(k*facing,k);
     sprite.position.set(width*.5+(cell[1]-480)*k*facing,height*.5+(cell[2]-270)*k);
    }else{
     const detached=!body&&field.emission&&(!field.emission.layer||field.emission.layer===name);
     const k=detached?field.emission.scale:scale;
     const px=detached?field.emission.x:x,py=detached?field.emission.y:y;
     const sx=detached?field.emission.pivot[0]:ax,sy=detached?field.emission.pivot[1]:ay;
     sprite.position.set(px+(cell[1]-sx)*k*facing,py+(cell[2]-sy)*k);sprite.scale.set(k*facing,k);
    }
   }
  }
  function setLayer(name,on){if(tracks[name]){tracks[name].enabled=Boolean(on);seekFrame(index);}}
  async function destroy(){if(disposed)return;disposed=true;root.removeFromParent();root.destroy({children:true});release();}
  seekFrame(0);return {root,data:d,seekFrame,drawField,seek:seconds=>seekFrame(seconds*d.fps+1e-7),fit,setLayer,destroy};
 }
 return {manifest,prepare};
}
/** Attach to the actual BattleEngine viewport. Playback is driven by engine.app.ticker or the supplied ticker. */
export async function attachJoksinV3(engine,{PIXI=globalThis.ProjectVPixiBattle?.fxRuntime,manifestURL=new URL('./v3/manifest.json',import.meta.url),layer=engine.effectLayer,ticker=engine.app?.ticker,viewport=()=>engine.app?.screen||engine.screen,unit=null,onVisualCue=()=>{},onComplete=()=>{}}={}){
 if(!PIXI||!layer||!ticker||typeof viewport!=='function')throw Error('A V3 viewport, Pixi runtime, effectLayer and ticker are required');
 const collection=await loadJoksinV3(PIXI,manifestURL);
 // effectLayer can inherit a world camera; use its inverse transform for screen-space graphics.
 const scene=new PIXI.Container();scene.eventMode='none';layer.addChild(scene);
 let active=null,generation=0,clock=0,speed=1,playing=false,disposed=false,facing=1,lastFrame=-1,savedVisibility=null;
 function syncView(){
  const v=viewport();if(!active||!v)return;
  const t=layer.worldTransform;if(t&&scene.setFromMatrix)scene.setFromMatrix(t.clone().invert());
  active.fit(v.width,v.height,facing);
 }
 function restore(){if(savedVisibility){for(const [sprite,visible] of savedVisibility)sprite.visible=visible;savedVisibility=null;}}
 function cueTo(n){for(const e of active.data.events)if(lastFrame<e.frame&&e.frame<=n)onVisualCue(e,active.data.id);lastFrame=n;}
 function tick(t){
  if(!playing||!active)return;clock+=Math.max(0,t.deltaMS)/1000*speed;syncView();
  const f=active.seek(clock);cueTo(f);
  if(clock>=active.data.duration){playing=false;active.root.visible=false;restore();onComplete(active.data.id);}
 }
 ticker.add(tick);
 async function play(id,{rate=1,mirror=false}={}){
  if(disposed)return;if(!Number.isFinite(rate)||rate<=0)throw new RangeError('Playback rate must be positive');
  const token=++generation,next=await collection.prepare(id);
  if(disposed||token!==generation){await next.destroy();return}
  const old=active;active=next;if(old){old.root.visible=false;await old.destroy();}
  if(disposed||token!==generation||active!==next)return;
  if(unit&&savedVisibility===null){
   savedVisibility=[unit.bodySprite,unit.weaponSprite].filter(Boolean).map(sprite=>[sprite,sprite.visible]);
   for(const [sprite] of savedVisibility)sprite.visible=false;
  }
  scene.addChild(active.root);facing=mirror?-1:1;speed=rate;clock=0;lastFrame=-1;syncView();active.seekFrame(0);cueTo(0);playing=true;
 }
 function seek(seconds){if(!active)return;clock=Math.max(0,Math.min(active.data.duration,seconds));active.root.visible=true;lastFrame=active.seek(clock);syncView();}
 function pause(){playing=false;}
 async function cancel(){++generation;playing=false;restore();const old=active;active=null;if(old)await old.destroy();}
 async function destroy(){if(disposed)return;disposed=true;ticker.remove(tick);await cancel();scene.removeFromParent();scene.destroy();}
 return {manifest:collection.manifest,play,seek,pause,resume:()=>{if(active&&clock<active.data.duration)playing=true;},setRate:n=>{if(n>0)speed=n;},setLayer:(n,on)=>active?.setLayer(n,on),cancel,destroy};
}
