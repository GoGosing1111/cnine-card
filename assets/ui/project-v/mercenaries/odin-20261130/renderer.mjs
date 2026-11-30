/** Texture and clock adapter for one existing Project V BattleEngine. No damage or actor ownership. */
export async function loadGoldenLancer(PIXI, io) {
  const [atlas, data, weapon] = await Promise.all(['sprites.json','clips.json','weapon.json'].map(io.json));
  const pages = await Promise.all(atlas.pages.map(io.image));
  const bases = pages.map(image => PIXI.Texture.from(image));
  const cells = new Map();
  for (const [id, entry] of Object.entries(atlas.textures)) {
    const [i, x, y, width, height] = entry.r;
    cells.set(id, { texture: new PIXI.Texture({ source: bases[i].source, frame: new PIXI.Rectangle(x, y, width, height) }), off: entry.off, q: entry.q });
  }
  const spear = PIXI.Texture.from(await io.image(weapon.spearFile.split('/').pop()));
  cells.set('spear', { texture:spear, off:[-spear.width*weapon.gamePivot[0],-spear.height*weapon.gamePivot[1]], q:1 });
  return { atlas, data, weapon, cells, destroy() {
    for (const [id, e] of cells) if (id !== 'spear') e.texture.destroy(false);
    cells.clear();
    for (const texture of [...bases,spear]) texture.destroy(true);
  }};
}
export function httpLancerAssets(base) {
  const url = name => new URL(name, new URL(base, location.href)).href;
  return {
    json: async name => { const r=await fetch(url(name)); if(!r.ok) throw Error(name+' '+r.status); return r.json(); },
    image: async name => { const im=new Image();im.src=url(name);await im.decode();return im; }
  };
}
// Keep already emitted light at its recorded formation position while either combatant moves.
// The camera transform belongs to the parent container and still affects every stage layer equally.
function layoutTrack(track,tick,stage){
  const stamp=[tick,...stage.caster,...stage.target,stage.scale,stage.facing===-1?-1:1];
  const last=track.at(-1);
  if(last && (tick<last[0]||tick-last[0]>64||last[6]!==stamp[6]||Math.abs(stamp[5]-last[5])>.0001))track.length=0;
  if(track.at(-1)?.[0]===tick)track.pop();
  track.push(stamp);
  while(track.length>2&&track[1][0]<tick-52)track.shift();
}
function layoutOffset(track,birth,weight){
  const now=track.at(-1);
  let i=track.length-1;
  while(i>0 && track[i][0]>birth)i--;
  const lo=track[i],hi=track[i+1]||lo;
  const t=hi[0]===lo[0]?0:Math.max(0,Math.min(1,(birth-lo[0])/(hi[0]-lo[0])));
  const delta=k=>lo[k]+(hi[k]-lo[k])*t-now[k];
  return [(1-weight)*delta(1)+weight*delta(3),(1-weight)*delta(2)+weight*delta(4)];
}
export class GoldenLancerPlayback {
  constructor(PIXI,engine,assets,options={}) {
    this.motionLayouts=[];this.engine=engine;this.assets=assets;this.options=options;this.PIXI=PIXI;
    this.layers=[new PIXI.Container({label:'Golden lancer · back'}),new PIXI.Container({label:'Golden lancer · actor'}),new PIXI.Container({label:'Golden lancer · front'})];
    this.layers.forEach(layer=>{layer.eventMode='none';});
    this.layers[0].zIndex=options.backDepth??-1;
    this.layers[1].zIndex=options.actorDepth??10;
    engine.combatLayer.addChild(this.layers[0],this.layers[1]);engine.effectLayer.addChild(this.layers[2]);
    this.pools=this.layers.map(()=>[]);this.effects=true;this.rate=1;this.id='full';this.time=0;this.last=0;this.token=0;this.draw(0);
  }
  get duration(){return this.assets.data.clips[this.id].duration;}
  draw(seconds){
    const clip=this.assets.data.clips[this.id],data=this.assets.data;
    this.time=Math.max(0,Math.min(clip.duration,seconds));
    const parent=clip.parent?data.clips[clip.parent]:clip;
    const global=this.time+(clip.offset||0);
    const i=Math.min(parent.samples.length-1,Math.round(global*data.fps));
    const [items,feedback]=parent.samples[i];const used=[0,0,0];
    const stage=this.options.layout?.()||{caster:data.caster,target:data.target,scale:1,facing:1};
    layoutTrack(this.motionLayouts,i,stage);
    const scale=stage.scale,face=stage.facing===-1?-1:1;
    const tx=stage.target[0]-(stage.caster[0]+(data.target[0]-data.caster[0])*scale*face);
    const ty=stage.target[1]-(stage.caster[1]+(data.target[1]-data.caster[1])*scale);
    for(const [g,id,x,y,sx,sy,angle,alpha,w,binding] of items){
      if((!this.effects&&(g===0||g>=3||g===.35||g===.46||g===2.1))||(g===.7&&!this.options.demoTarget))continue;
      if((g===-2&&!this.options.demoTarget)||(this.options.auraOnly&&g>=.7))continue;
      const armor=binding && data.castSurfaces?.[binding[0]]==='armor';
      const layer=armor&&id.startsWith('embed')?2:g<.7?0:g<3?1:2, n=used[layer]++;
      let spr=this.pools[layer][n];
      if(!spr){spr=new this.PIXI.Sprite();spr.eventMode='none';this.layers[layer].addChild(spr);this.pools[layer].push(spr);}
      const e=this.assets.cells.get(id);
      spr.visible=true;spr.label=id;spr.texture=e.texture;
      spr.blendMode=id.startsWith('edgecharge')?'screen':/^(bloom|aura|flash|trail|seal|rune|halo|lumen)/.test(id)?'add':'normal';
      spr.anchor.set(-e.off[0]*e.q/e.texture.width,-e.off[1]*e.q/e.texture.height);
      let px=stage.caster[0]+(x-data.caster[0])*scale*face+w*tx;
      let py=stage.caster[1]+(y-data.caster[1])*scale+w*ty;
      if(stage.chestOffset||stage.liveTarget){
        // Aim a bound spear at the live torso even on unusually tall or small monsters.
        // A floor contact shares the same target foot, without inheriting the chest adjustment.
        const surface=binding && data.castSurfaces?.[binding[0]];
        const elevation=surface==='ground'?0:surface==='armor'?1:
          Math.max(0,Math.min(1,(data.target[1]-y)/(data.target[1]-data.targetChest[1])));
        const aimWeight=Math.max(0,Math.min(1,w))*elevation;
        py+=(stage.chestOffset||0)*aimWeight;
        if(armor&&stage.liveTarget){
          px-=feedback[0]*scale*face*aimWeight;py+=feedback[1]*scale*aimWeight;
        }
      }
      let rotation=angle*Math.PI/180*face, trailRatio=1;
      if(binding?.[0]==='motion'){
        const [mx,my]=layoutOffset(this.motionLayouts,binding[1],w);
        px+=mx;py+=my;
      }else if(binding && (tx!==0 || ty!==0 || stage.chestOffset)){
        const [castId,offsetX,offsetY,follow]=binding;
        const [axisX,axisY,deltaWeight]=data.castAxes[castId];
        const bx=axisX*scale*face, by=axisY*scale;
        const ax=bx+deltaWeight*tx, ay=by+deltaWeight*(ty+(armor?(stage.chestOffset||0):0));
        // Signed angle is mirror-safe, including aim vectors close to the -pi/pi boundary.
        const turn=Math.atan2(bx*ay-by*ax,bx*ax+by*ay)*follow;
        const c=Math.cos(turn),s=Math.sin(turn);
        const ox=offsetX*scale*face,oy=offsetY*scale;
        px+=ox*(c-1)-oy*s;
        py+=ox*s+oy*(c-1);
        rotation+=turn;
        if(binding.length>=7){
          // Preserve the illuminated gap from true point to release in diagonal formations.
          const [, , , , e,span,lead]=binding;
          const realSpan=Math.max(0,Math.hypot(ax,ay)/scale-lead);
          const u=(Math.sqrt(.79*.79+.84*e)-.79)/.42;
          const q=Math.max(0,Math.min(1,2*u)),extra=18*q*q*(3-2*q);
          const length=d=>Math.max(1,Math.min(lead+d*e-4,470,lead*.70+d*e*.96+extra));
          trailRatio=length(realSpan)/length(span);
        }
      }
      spr.position.set(px,py);
      spr.scale.set(sx/e.q*scale*face*trailRatio,sy/e.q*scale);spr.rotation=rotation;spr.alpha=alpha;
    }
    this.pools.forEach((pool,k)=>{for(let i=used[k];i<pool.length;i++)pool[i].visible=false;});
    this.options.feedback?.(feedback,this.effects);this.options.frame?.(this.time,clip,global);
  }
  select(id){
    if(!this.assets.data.clips[id])throw Error('Unknown animation '+id);
    this.motionLayouts.length=0;this.stopClock();this.layers.forEach(x=>x.visible=true);this.id=id;this.last=0;this.draw(0);
  }
  play(){
    this.layers.forEach(layer=>{layer.visible=true;});
    if(this.timeline){this.timeline.resume();return;}
    const prev=this.time>=this.duration-1e-6?0:this.time;
    this.last=prev;const token=++this.token,state={t:0};const clip=this.assets.data.clips[this.id];
    const finished=this.engine.timeline(tl=>{
      this.timeline=tl;
      tl.to(state,{t:clip.duration,duration:clip.duration,ease:'none',onUpdate:()=>{
        if(this.token!==token)return;
        this.draw(state.t);
        for(const e of clip.events)if(e.tick/60>this.last+1e-7&&e.tick/60<=state.t+1e-7)this.options.cue?.(e);
        this.last=state.t;
      }});
    },()=>{},this.rate);
    if(prev>0)this.seek(prev);
    finished.then(done=>{if(this.token===token){this.timeline=null;if(done)this.options.end?.();}});
  }
  pause(){this.timeline?.pause();}
  seek(seconds){
    this.motionLayouts.length=0;
    const t=Math.max(0,Math.min(this.duration,seconds));this.last=t;this.timeline?.time(t,true);this.draw(t);
  }
  speed(rate){if(!Number.isFinite(rate)||rate<=0)return;this.rate=rate;this.timeline?.timeScale(rate);}
  setEffects(on){this.effects=Boolean(on);this.draw(this.time);}
  stopClock(){++this.token;if(this.timeline){this.timeline.kill();this.timeline=null;}}
  cancel(){this.motionLayouts.length=0;this.stopClock();this.last=0;this.time=0;this.layers.forEach(x=>x.visible=false);this.options.feedback?.([0,0,0,0,0,0],false);}
  destroy(){this.cancel();for(const l of this.layers){l.removeFromParent();l.destroy({children:true,texture:false,textureSource:false});}this.pools=[];}
}


export async function loadOdinBank(PIXI,base,compact,signal){
  const read=async file=>{
    const res=await fetch(base+file,{signal});
    if(!res.ok)throw Error('오딘 전투 리소스 '+file+' '+res.status);
    return res;
  };
  const [score,bank]=await Promise.all([read('score.json').then(r=>r.json()),read('battle-'+(compact?'sd':'hd')+'.bin').then(r=>r.blob())]);
  const n=new DataView(await bank.slice(0,4).arrayBuffer()).getUint32(0,true);
  const index=JSON.parse(await bank.slice(4,4+n).text());
  return loadGoldenLancer(PIXI,{
    json:name=>name==='clips.json'?score:index[name],
    image:async name=>{
      const [off,size]=index.images[name],url=URL.createObjectURL(bank.slice(4+n+off,4+n+off+size,'image/webp'));
      try{const im=new Image();im.src=url;await im.decode();return im;}finally{URL.revokeObjectURL(url);}
    }
  });
}
