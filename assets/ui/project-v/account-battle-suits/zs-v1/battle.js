(function (scope) {
'use strict';
const fps=60;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const ease=v=>{v=clamp(v);return v*v*(3-2*v);};
const lerp=(a,b,t)=>a+(b-a)*t;
const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
const mix=(a,b,v)=>({x:lerp(a.x,b.x,v),y:lerp(a.y,b.y,v)});
function keys(t,entries){
 for(let i=1;i<entries.length;i++)if(t<=entries[i][0])return lerp(entries[i-1][1],entries[i][1],ease((t-entries[i-1][0])/(entries[i][0]-entries[i-1][0])));
 return entries.at(-1)[1];
}
 // Keep the silver point and both rear fins of the decisive shot inside the moving frame.
 function fitShot(camera,width,height,direction,minZoom=.58){
  const g=direction?.guide;
  if(!g)return camera;
  const z=Math.max(minZoom,Math.min(camera.z,width*.89/Math.max(1,g.right-g.left),height*.85/Math.max(1,g.bottom-g.top)));
  const x=clamp(camera.x,g.right-width*.455/z,g.left+width*.455/z);
  const y=clamp(camera.y,g.bottom-height*.435/z,g.top+height*.435/z);
  return {x,y,z};
 }
 // Matrix from a texture pixel to battle coordinates. Ground emblems rotate before the perspective squash.
 function spriteMatrix(c){
  const ca=Math.cos(c.rotation),sa=Math.sin(c.rotation),spin=c.planeAngle||0;
  const u=Math.cos(spin),v=Math.sin(spin),sx=c.flip*c.w/c.rect[2],sy=c.h/c.rect[3],shear=c.lean||0;
  const a=sx*u+shear*sy*v,b=sy*v,x=-sx*v+shear*sy*u,y=sy*u;
  return [ca*a-sa*b,sa*a+ca*b,ca*x-sa*y,sa*x+ca*y];
 }
 function fitCaster(camera,width,height,mode,seconds,costume,minZoom=.58){
  if(!costume||mode!=='lancevolley'||seconds>=.50)return camera;
  const weight=1-ease((seconds-.30)/.20);
  const framed=fitShot(camera,width,height,{guide:costume.bounds},minZoom);
  return {x:lerp(camera.x,framed.x,weight),y:lerp(camera.y,framed.y,weight),z:lerp(camera.z,framed.z,weight)};
 }
function create(data){
 const clips=data.actors,fx=data.effects,rush=clips.charge.choreography;
 function frame(id,t){const c=clips[id],n=clamp(Math.round(t*fps),0,c.frameCount-1);return c.frames[n];}
 const rate=id=>clips[id].playbackRate||1;
 const duration=id=>clips[id].duration/rate(id);
 // Integral of a trapezoidal velocity profile. The running strides never restart the root tween.
 function travel(u){
  u=clamp(u);const ramp=.19,brake=.085,norm=1-(ramp+brake)/2;
  if(u<ramp)return u*u/(2*ramp*norm);
  if(u>1-brake)return 1-(1-u)*(1-u)/(2*brake*norm);
  return (u-ramp/2)/norm;
 }
 function at(mode,seconds,w){return poseAt(mode,clamp(seconds,0,duration(mode))*rate(mode),w);}
 function poseAt(mode,t,w){
  const home=w.home,scale=w.height/300,dir=w.facing<0?-1:1;
  const target=w.enemies[0]||{x:home.x+dir*w.height*1.3,y:home.y,height:w.height};
  const f=frame(mode,t),q=t*fps;let pos={...home},ground=home.y;
  if(mode==='dash'){
   const distance=w.dashDistance??w.height*.50;
   const travel=keys(q,[[0,0],[5,-.09],[8,.03],[18,.91],[24,1.07],[29,1.04],[37,1],[42,1]]);
   pos.x=home.x+dir*distance*travel;
   pos.y=ground-w.height*keys(q,[[0,0],[7,0],[15,.045],[21,.022],[25,0],[42,0]]);
  }else if(mode==='charge'){
   const end=frame(mode,rush.contactTick/fps);
   const blade=lerp(end[2][0],end[3][0],rush.bladeContact);
   const goal=target.x-dir*blade*scale,H=w.height;
   const distance=(goal-home.x)*dir,room=w.bounds?
    Math.max(0,(dir>0?home.x-w.bounds.left:w.bounds.right-home.x)-H*.31):H*1.1;
   const retreat=Math.min(room,H*.85,Math.max(H*.055,H*2.8-distance));
   const start=home.x-dir*retreat;
   const u=clamp((q-rush.launchTick)/(rush.contactTick-rush.launchTick));
   if(q<rush.launchTick)pos.x=lerp(home.x,start,ease(q/rush.launchTick));
   else pos.x=lerp(start,goal,travel(u));
   ground=lerp(home.y,target.y,travel(u));pos.y=ground;
   const strideWeight=clamp(u*8)*clamp((1-u)*8);
   pos.y-=H*.012*strideWeight*Math.sin((q-rush.launchTick)/12*Math.PI)**2;
   if(q>rush.holdThroughTick)pos.x+=dir*H*keys(q,[[rush.holdThroughTick,0],[82,.057],[98,.025],[110,.025]]);
  }else if(mode==='thrust'){
   const end=frame(mode,37/fps),blade=lerp(end[2][0],end[3][0],.74);
   const goal=target.x-dir*blade*scale;
   const fraction=keys(q,[[0,0],[18,-.055],[25,-.06],[31,.42],[36,.96],[37,1],[41,1],[45,1.055],[53,.85],[66,.22],[86,0]]);
   pos.x=lerp(home.x,goal,fraction);ground=lerp(home.y,target.y,clamp(fraction));pos.y=ground;
  }else if(mode==='move'){
   pos.y-=w.height*.025*Math.pow(Math.sin(q/30*Math.PI*2),2);
  }
  const coord=(local)=>({x:pos.x+dir*local[0]*scale,y:pos.y+local[1]*scale});
  return {pos,ground,f,dir,scale,grip:coord(f[2]),tip:coord(f[3]),elbow:coord(f[8]),shield:coord(f[4]),edge:coord(f[5])};
 }
 // Full-party geometry comes from the deployed units, including the support suit.
 function roster(w){
  const self={...w.home,id:w.home.id??'suit',height:w.height};
  const members=new Map([[String(self.id),self]]);
  for(const u of w.allies){
   if(u.active===false||u.battleActive===false||u.visible===false||members.has(String(u.id)))continue;
   members.set(String(u.id),{...u,height:u.height||w.height});
  }
  return [...members.values()];
 }
 function roofAt(u){
  const samples=fx.canopy.roof;
  const k=clamp(u)*(samples.length-1),i=Math.floor(k);
  return lerp(samples[i],samples[Math.min(i+1,samples.length-1)],k-i);
 }
 function sanctuary(w){
  const members=roster(w),H=w.height;
  const left=Math.min(...members.map(a=>a.x-a.height*.27)),right=Math.max(...members.map(a=>a.x+a.height*.27));
  const low=Math.max(...members.map(a=>a.y)),high=Math.min(...members.map(a=>a.y)),top=Math.min(...members.map(a=>a.y-a.height));
  const cx=(left+right)/2,cy=(low+high)/2+H*.032;
  let ry=Math.max(H*1.28,cy-top+H*.34);
  const floor=Math.max(H*.21,(low-high)*.65+H*.14);
  let rx=H*.73;
  for(const a of members){
   const head=Math.abs(a.x-cx)+a.height*.19;
   const h=clamp((cy-a.y+a.height*1.05)/ry,0,.96);
   const feet=clamp(Math.abs(a.y-cy)/floor,0,.96);
   rx=Math.max(rx,head/Math.sqrt(1-h*h),(Math.abs(a.x-cx)+a.height*.27)/Math.sqrt(1-feet*feet));
  }
  rx+=H*.08;
  const side=w.facing<0?-1:1;
  for(const a of members)for(const offset of [-.18,.18]){
   const u=.5+side*(a.x+offset*a.height-cx)/(2*rx);
   const headroom=Math.max(.14,(.91-roofAt(u))/.83);
   ry=Math.max(ry,(cy-a.y+a.height*1.02+H*.035)/headroom);
  }
  return {cx,cy,rx,ry,floor,members};
 }
 function volleyPlan(w){
  const clock=clips.lancevolley.choreography,H=w.height;
  const release=clock.releaseTick/fps;
  const origin=poseAt('lancevolley',release,w).tip;
  const forward=w.facing<0?-1:1;
  const active=w.enemies.filter(u=>u.active!==false&&u.visible!==false&&u.battleActive!==false);
  const victims=[...new Map(active.map(u=>[String(u.id),u])).values()];
  const points=victims.map(u=>({target:u.id,x:u.x,y:u.y-(u.height||H)*clock.bodyFraction,ground:u.y}));
  if(!points.length)points.push({target:null,x:origin.x+forward*H*2.6,y:origin.y-H*.09,ground:w.home.y});
  const reach=p=>Math.hypot(p.x-origin.x,p.y-origin.y);
  if(!w.volleyOrder)points.sort((a,b)=>reach(a)-reach(b)||String(a.target).localeCompare(String(b.target)));
  const far=points.at(-1),rows=[...points].sort((a,b)=>a.y-b.y);
  const shots=points.map((p,i)=>{
   const main=p===far,alone=points.length===1;
   const rank=points.length<3?0:i/(points.length-2);
   const fire=(main?(alone?clock.releaseTick:clock.mainFireTick):clock.releaseTick+Math.round(rank*3))/fps;
   const t=(main?(alone?clock.mainHitTick-clock.mainFireTick+clock.releaseTick:clock.mainHitTick):
                  lerp(...clock.sideHitTicks,rank))/fps;
   const muzzle=poseAt('lancevolley',fire,w),dir=Math.sign(p.x-muzzle.tip.x)||forward;
   const lane=points.length===1?0:2*rows.indexOf(p)/(points.length-1)-1;
   return {...p,origin:muzzle.tip,main,dir,forward,fire,t,life:t-fire,hold:main?clock.stopTicks/fps:0,
    bend:main?0:H*.38*lane,length:H*(main?clock.primaryLength:1.03+.25*reach(p)/Math.max(1,reach(far))),
    barrelAngle:Math.atan2((muzzle.tip.y-muzzle.elbow.y)*forward,Math.abs(muzzle.tip.x-muzzle.elbow.x))};
  });
  return {origin,release,shots,lead:shots.at(-1),marks:shots.filter(p=>p.target!==null)};
 }
 function flyingLance(shot,t,H){
  const u=clamp((t-shot.fire)/shot.life);
  // A hard launch, virtually constant velocity through the middle, followed by an actual contact hold.
  const v=u*(.86+.14*u),dx=shot.x-shot.origin.x,dy=shot.y-shot.origin.y;
  const tangent={x:dx,y:dy+4*shot.bend*(1-2*v)},len=Math.hypot(tangent.x,tangent.y)||1;
  const tail=Math.max(0,t-shot.t-shot.hold);
  const exit=(shot.main?.68:.32)*H*(1-Math.exp(-tail*20));
  const tip={x:lerp(shot.origin.x,shot.x,v)+exit*tangent.x/len,
             y:lerp(shot.origin.y,shot.y,v)+4*shot.bend*v*(1-v)+exit*tangent.y/len};
  const pathAngle=Math.atan2(tangent.y*shot.dir,Math.abs(tangent.x));
  const rotation=shot.dir===shot.forward?lerp(shot.barrelAngle,pathAngle,ease(u/.27)):pathAngle;
  return {tip,rotation,dir:shot.dir,progress:u,length:shot.length*lerp(shot.main?.58:.65,1,ease(u/.55)),
   alpha:(shot.main?1:.96)*(1-ease(tail/(shot.main?.17:.10)))};
 }
 function floorShock(shot,w,age){
  const H=w.height,growth=1-Math.exp(-Math.max(0,age)*14);
  const width=H*(.98+3.22*growth),height=H*(.56+1.34*growth);
  const forward=w.bounds?(shot.dir>0?w.bounds.right-shot.x:shot.x-w.bounds.left):width;
  const shift=Math.min(H*.85,Math.max(0,width*.46-forward));
  return {point:{x:shot.x-shot.dir*shift*growth,y:shot.ground+H*.016},width,height};
 }
 function contactPhases(mode,w,plan){
  if(mode==='aegis'){
   const c=clips.aegis.choreography;
   return [{t:c.protectionTick/fps,until:c.releaseTick/fps,id:'aegis-party',kind:'protection',side:'allies',scope:'formation',targets:roster(w).map(u=>u.id)}];
  }
  if(mode==='lancevolley')return (plan||volleyPlan(w)).marks.map(p=>({t:p.t,id:'lancevolley-'+p.target,kind:'lance-volley',side:'enemies',target:p.target,point:{x:p.x,y:p.y}}));
  if(mode==='ward')return [{t:44/fps,kind:'protection',side:'allies',id:'ward-on'}];
  if(!w.enemies.length||(mode!=='thrust'&&mode!=='charge'))return [];
  return [{t:(mode==='charge'?rush.contactTick:37)/fps,kind:'pierce',id:mode+'-pierce',target:w.enemies[0].id}];
 }
 function contacts(mode,w){
  return contactPhases(mode,w).map(cue=>({...cue,t:cue.t/rate(mode)}));
 }
 function soundCues(mode,w){
  const event=(t,clip,gain=1,pan=0)=>({t,clip,gain,pan:clamp(pan,-1,1)});
  const pan=x=>w.bounds?2*(x-w.bounds.left)/(w.bounds.right-w.bounds.left)-1:0;
  if(mode==='lancevolley'){
   const p=volleyPlan(w),lead=p.lead;
   const cues=[event(0,'draw',.60,pan(w.home.x)),
    event(p.release,'launch',.59,pan(p.origin.x)),event(lead.fire,'drive',.86,pan(lead.origin.x))];
   for(const s of p.marks){
    if(s.main)cues.push(event(s.t,'crush',1,pan(s.x)*.58),event(s.t+s.hold,'ground',.75,pan(s.x)*.42));
    else cues.push(event(s.t,'pierce',.25,pan(s.x)*.65));
   }
   return cues.sort((a,b)=>a.t-b.t);
  }
  if(mode==='aegis'){
   const c=clips.aegis.choreography;
   return [event(.01,'draw',.38,pan(w.home.x)),event(c.protectionTick/fps,'ward',.78),
    ...c.blocks.map((n,i)=>event(n/fps,'block',[.61,.51,.70][i],(w.facing<0?-1:1)*(.46-i*.14)))];
  }
  return [];
 }
 function appearance(mode,seconds,ambient,w,s=at(mode,seconds,w)){
  const art=data.radiance,ground=[],back=[],front=[];
  const H=w.height,d=s.dir,tick=clamp(Math.round(seconds*rate(mode)*fps),0,clips[mode].frameCount-1);
  const phase=ambient/art.cycleSeconds,turn=phase*2*Math.PI,breath=Math.sin(turn);
  const reach=mode==='dash'?keys(tick,[[0,0],[5,.18],[10,.92],[18,1],[26,.62],[37,0]]):
              mode==='charge'?keys(tick,[[0,0],[11,.22],[25,.85],[54,1],[67,.83],[76,.28],[91,0]]):
              mode==='thrust'?keys(tick,[[0,0],[23,.11],[34,.72],[44,.60],[66,0]]):mode==='move'?.18:0;
  const pulse=(at,spread)=>Math.exp(-(((tick-at)/spread)**2));
  const herald=mode==='aegis'?.21*pulse(17,11):mode==='lancevolley'?.17*pulse(14,4)+.25*pulse(31,5):
               mode==='charge'?.20*pulse(72,7):0;
  const hush=mode==='lancevolley'?1-.30*ease((tick-29)/9)*(1-ease((tick-49)/12)):mode==='aegis'?.84:1;
  const gone=mode==='down'?1-ease((tick-13)/32):1;
  const foot=mode==='down'?1-ease((tick-24)/33):1;
  const beam=mode==='hit'?1-.16*pulse(9,4):1;
  const track=art.sockets[mode][tick],joint=i=>({x:s.pos.x+d*track[i]*s.scale,y:s.pos.y+track[i+1]*s.scale});
  const near=joint(0),far=joint(2),sole={x:s.pos.x,y:s.ground+H*.007};
  const bounds={left:sole.x,right:sole.x,top:sole.y,bottom:sole.y};
  function put(out,m,index,p,width,height,alpha,flip,rotation,role,lean=0,planeAngle=0){
   if(alpha<.008||width<.001||height<.001)return;
   const c={kind:'costume',role,file:m.file,rect:m.frames[index],x:p.x,y:p.y,w:width,h:height,ax:m.anchor[0],ay:m.anchor[1],
    flip,rotation,lean,planeAngle,alpha:clamp(alpha),blend:'normal'};
   out.push(c);
   if(role==='near-wing'||role==='far-wing'||role==='dais-rim'){
    const [a,b,g,h]=spriteMatrix(c);
    // The seal is circular before projection. Its support does not change as the engraving turns.
    if(role==='dais-rim'){
     bounds.left=Math.min(bounds.left,p.x-width*.49);bounds.right=Math.max(bounds.right,p.x+width*.49);
     bounds.bottom=Math.max(bounds.bottom,p.y+height*.49);
    }else{
     for(const x of [-c.ax,1-c.ax])for(const y of [-c.ay,1-c.ay]){
      const xx=p.x+a*x*c.rect[2]+g*y*c.rect[3],yy=p.y+b*x*c.rect[2]+h*y*c.rect[3];
      bounds.left=Math.min(bounds.left,xx);bounds.right=Math.max(bounds.right,xx);
      bounds.top=Math.min(bounds.top,yy);bounds.bottom=Math.max(bounds.bottom,yy);
     }
    }
   }
  }
  const positive=x=>x-Math.floor(x);
  function cycle(m,clock){
   return Math.floor(positive(clock)*m.frames.length)%m.frames.length;
  }
  const dais=art.dais,diam=H*(1.87+.26*herald-.17*reach+.021*breath);
  const depth=diam*(.246-.032*reach),slow=turn/4,spin=slow/4;
  const floorInk=foot*(.90-.20*reach)*(mode==='aegis'?.86:1);
  put(ground,dais,2,{x:sole.x,y:sole.y+H*.023},diam,depth,floorInk*.88,d,0,'dais-rim',0,spin);
  put(ground,dais,0,sole,diam,depth,floorInk,d,0,'dais-outer',0,spin);
  put(ground,dais,1,sole,diam,depth,floorInk*.98,d,0,'dais-heart',0,-slow*.5);
  const wing=art.wing,farWing=art.farWing||wing;
  // At a wall the back wing stands taller; both hinges still move with the shoulder drawing.
  const clearance=w.bounds?(d>0?near.x-w.bounds.left:w.bounds.right-near.x):H*2;
  const room=clamp((clearance/H-.10)/1.25,.57,1);
  const nearAngle=d*(.047+.050*breath-.42*reach+.10*(1-room)+.075*herald);
  const farAngle=d*(-.11-.039*Math.sin(turn+.52)-.31*reach-.055*herald);
  const wings=gone*beam*hush;
  // The far shoulder carries the ventral painting. Bank it edge-on as the lancer accelerates.
  put(back,farWing,cycle(farWing,phase+.10),far,H*(.99+.31*herald-.33*reach),H*(1.03+.29*herald-.16*reach),
      wings*.91,-d,farAngle,'far-wing',d*reach*1.90);
  // Edge-first aurora strands circulate behind the armour, leaving the lance and visor in the clear.
  const shell=art.aura,orbit=positive(phase)*shell.frames.length,cell=Math.floor(orbit),mix=ease(orbit-cell);
  const veil=gone*hush*(.91+.35*herald-.14*reach);
  const base={x:s.pos.x-d*H*.036,y:s.ground-H*.016};
  const density=clamp(veil),fading=density*mix;
  const under=density>=.999?1:density*(1-mix)/Math.max(.001,1-fading);
  const aw=H*(1.32+.24*herald-.10*reach),ah=H*(1.35+.24*herald-.17*reach);
  put(back,shell,cell,base,aw,ah,under,d,0,'aura',reach*.36*d);
  put(back,shell,(cell+1)%shell.frames.length,base,aw,ah,fading,d,0,'aura',reach*.36*d);
  put(back,wing,cycle(wing,phase),near,H*(1.38+.32*herald+.07*reach)*room,H*(1.11+.29*herald-.26*reach),
      wings*.99,d,nearAngle,'near-wing',reach*.30*d);
  const path=art.orbit,orbitFrame=cycle(path,phase),incline=d*(-.11+.022*breath);
  const turnCentre={x:s.pos.x-d*H*.015,y:s.ground-H*(.32+.075*Math.sin(turn+.35))};
  const ringW=H*(1.35+.18*herald-.15*reach),ringH=H*(.55+.09*herald);
  const orbitInk=gone*hush*(.78-.25*reach);
  put(back,{file:path.file,frames:path.rear,anchor:[.5,1]},orbitFrame,turnCentre,ringW,ringH*path.horizon,orbitInk*.72,d,incline,'aura-orbit-rear');
  put(front,{file:path.file,frames:path.front,anchor:[.5,0]},orbitFrame,turnCentre,ringW,ringH*(1-path.horizon),orbitInk,d,incline,'aura-orbit-front');
  const spark={file:dais.file,anchor:[.5,.5],frames:[dais.details.star,dais.details.feather]};

  for(let i=0;i<7;i++){
   const u=positive(phase*(i%2?1:.75)+i*.381),theta=i*2.40+turn*.25;
   const outward=Math.cos(theta),trailing=reach*(.16+.78*u);
   const p={x:s.pos.x+d*H*(outward*(.46+.29*u)-trailing),y:s.ground-H*(.06+1.37*u)};
   const wink=Math.sin(Math.PI*u)**1.7*(.40+.60*((i%3===0)?1:Math.abs(Math.sin(theta))));
   const side=Math.abs(outward)>.66,layer=side&&i%3===0?front:back;
   const size=H*(i%3===0?.083:.048)*wink;
   put(layer,spark,i%3===0?0:1,p,size*(i%3===0?.76:2.0),size*(i%3===0?1.10:.42),
       gone*hush*wink*.92,d,d*(-.68+outward*.29),'white-mote');
  }
  for(let i=0;i<3;i++){
   const u=positive(phase*.5+.37*i),side=(i===1?1:-1);
   const drift=mode==='charge'||mode==='dash'?at(mode,Math.max(0,seconds-u*.095),w).pos.x-s.pos.x:0;
   const p={x:s.pos.x+d*side*H*(.67+.32*u+.09*Math.sin(4*u+i))+clamp(drift,-.65*H,.65*H),
            y:s.pos.y-H*(1.22+.06*i-.75*u+.045*Math.sin(8*u+i))};
   const glimmer=Math.sin(Math.PI*u)**1.7,ww=H*(.071+.050*glimmer);
   put(back,spark,1,p,ww,ww*.31,gone*hush*glimmer*.73,d,d*(-.70+.70*u+.16*Math.sin(turn+i)),'loose-feather');
  }
  for(let i=0;i<3;i++){
   const theta=slow+i*Math.PI*2/3,p={x:sole.x+d*Math.cos(theta)*diam*.424,y:sole.y+Math.sin(theta)*depth*.424};
   const lift=(.28+.72*Math.max(0,Math.sin(turn+i*2.4))**2);
   put(ground,spark,0,p,H*(.019+.048*lift),H*(.026+.095*lift),foot*lift*.90,d,0,'dais-glint');
  }
  if(art.outline&&gone>.008){
   const ink=art.outline,f=s.f,tile=ink.tiles[mode][f[0]],rect=tile.slice(1),pad=ink.padding;
   back.push({kind:'costume',role:'white-contour',file:ink.pages[tile[0]],rect,
    x:s.pos.x,y:s.pos.y,w:rect[2]*s.scale,h:rect[3]*s.scale,
    ax:(pad-f[1][0])/rect[2],ay:(pad-f[1][1])/rect[3],
    alpha:clamp(gone*(.91+.06*breath+.10*herald+.06*reach)),flip:d,rotation:0,blend:'normal'});
  }
  return {ground,back,front,bounds,near,far,sole,fold:reach};
 }
 function sample(mode,secs,w,enable=true,ambient=secs,showRadiance=true){
  const t=clamp(secs,0,duration(mode))*rate(mode),s=poseAt(mode,t,w);
  const H=w.height,d=s.dir,commands=[],reactions={},plan=mode==='lancevolley'?volleyPlan(w):null,allHits=contactPhases(mode,w,plan);
  let field=null,volley=null,direction=null;
  const back=[],front=[];let shake=0,impact=0,framing=null;
  const stamp=(layer,kind,rect,file,p,width,height,anchor,alpha=1,rotation=0,blend='normal',flip=1,meta)=>{
   if(alpha>.004&&width>0&&height>0)layer.push({kind,rect,file,x:p.x,y:p.y,w:width,h:height,ax:anchor[0],ay:anchor[1],alpha:clamp(alpha),rotation,blend,flip,...meta});
  };
  function actor(layer,state,alpha=1,echo=false){
   const clip=clips[mode], f=state.f, tile=clip.tiles[f[0]], rect=tile.slice(1);
   stamp(layer,'actor',rect,(echo?clip.echoPages:clip.pages)[tile[0]],state.pos,rect[2]*s.scale,rect[3]*s.scale,[-f[1][0]/rect[2],-f[1][1]/rect[3]],alpha,0,'normal',d);
  }
  function effect(layer,key,age,duration,p,width,height,anchor,alpha=1,rot=0,blend='normal',flip=d,meta){
   if(!enable||age<0||age>=duration)return;
   const time=clamp(age/duration),m=fx[key],phase=time*(m.frames.length-1);
   const i=Math.floor(phase),fade=Math.min(1,time*35+.23,(1-time)*8);
   // Retain inked key silhouettes. Bridge the last third of each drawing on the 60 Hz clock.
   const blendNext=m.smooth?ease((phase-i-.62)/.38):0;
   stamp(layer,'effect',m.frames[i],m.file,p,width,height,anchor,alpha*fade*(1-blendNext),rot,blend,flip,meta);
   if(blendNext>0&&i+1<m.frames.length)stamp(layer,'effect',m.frames[i+1],m.file,p,width,height,anchor,alpha*fade*blendNext,rot,blend,flip,meta);

  }
  function fitWidth(p,width,pivot=.5,flip=d){
   if(!w.bounds)return width;
   const leftPart=flip<0?1-pivot:pivot,edge=H*.024;
   const left=Math.max(0,p.x-w.bounds.left-edge),right=Math.max(0,w.bounds.right-p.x-edge);
   return Math.min(width,left/Math.max(.001,leftPart),right/Math.max(.001,1-leftPart));
  }
  function accent(layer,key,p,wid,hei,rot,alpha=1,blend='normal'){
   if(!enable)return;
   const m=data.accents[key];stamp(layer,'accent',m.rect,'fx/accents.png',p,wid,hei,[.5,.5],alpha,rot,blend,1);
  }
  function fragments(p,age,count,hue,range,life,grounded=false){
   if(!enable||age<0||age>life)return;
   for(let i=0;i<count;i++){
    const seed=(Math.sin(i*78.233+count*12.44)*43758.54)%1;const b=Math.abs(seed);
    const start=(i%4)*.015,a=age-start;if(a<0)continue;
    const f=clamp(a/life),v=range*(.30+.70*b),theta=grounded?-(.16+((i*.618)%1)*2.75):(-1.28+((i*.728)%1)*2.59);
    const x=p.x+d*Math.cos(theta)*v*a,y=p.y+Math.sin(theta)*v*a+H*(grounded?.95:.62)*a*a;
    if(grounded&&y>p.y+2)continue;
    const z=H*(.012+b*.025)*(1-.55*f);
    accent(front,hue,{x,y},z*(1.3+b*1.5),z*.6,theta+i*.7+a*(i%2?5:-6),(1-f)*(1-f));
   }
  }
  function ring(p,age,dur,diam,color,alpha=1){
   if(age<0||age>=dur)return;
   const u=age/dur;accent(back,color,p,diam*(.22+.78*ease(u)),diam*(.042+.10*ease(u)),0,alpha*(1-u));
  }
  const q=t*fps;
  if(mode==='aegis'){
   const dome=sanctuary(w),{cx,cy,rx,ry,floor,members}=dome,clock=clips.aegis.choreography;
   const gem=mix(s.shield,s.edge,.75),power=ease((q-1)/12)*(1-ease((q-83)/16));
   const phase=keys(q,[[0,0],[3,.07],[9,.24],[15,.43],[24,.49],[66,.63],[81,.70],[89,.78],[97,.94],[102,1]]);
   const growth=.70+.30*ease(q/15),lift=.36+.64*ease(q/15);
   const shell={x:cx,y:cy},rxNow=rx*growth,ryNow=ry*lift;
   const ringPhase=keys(q,[[0,0],[7,.20],[15,.43],[51,.56],[80,.70],[91,.86],[102,1]]);
   if(q>1){
    effect(back,'oathfloor',ringPhase,1,shell,2*rxNow/.93,2*floor/.78,[.5,.5],.94,0,'normal',1,{role:'formation-floor'});
    effect(back,'veil',phase,1,shell,2*rxNow/.92,ryNow/.83,[.5,.91],.40,0,'normal',d,{role:'barrier-surface'});
    effect(back,'canopy',phase,1,shell,2*rxNow/.92,ryNow/.83,[.50,.91],1,0,'normal',d,{role:'formation-dome'});
   }
   // Trace the shield's protective light to each occupied slot before the crest closes.
   for(const [i,u] of members.entries()){
    const height=u.height;
    const point={x:u.x+d*height*.24,y:u.y-height*.79};
    const tag={role:'guard-crest',target:u.id},reach=ease((q-1-i*.6)/10);
    if(i&&q<32&&reach>0){
     const bend={x:(gem.x+point.x)/2,y:Math.min(gem.y,point.y)-H*(.17+i*.025)};
     const knot=k=>mix(mix(gem,bend,k),mix(bend,point,k),k);
     for(let j=0;j<6;j++){
      const a=knot(reach*j/6),b=knot(reach*(j+1)/6);
      accent(back,'needle',mix(a,b,.5),Math.hypot(b.x-a.x,b.y-a.y)*1.16,H*.016,angle(a,b),
             (.50+.34*j/5)*ease((q-1)/4)*(1-ease((q-14)/14)),'add');
     }
     accent(front,'star',knot(reach),H*.084,H*.115,0,(1-ease((q-15)/14))*.80,'add');
    }
    if(q>7){
     const badgePhase=keys(q-i*.36,[[7,0],[14,.30],[20,.43],[64,.57],[82,.65],[89,.78],[100,1]]);
     effect(front,'oathseal',badgePhase,1,point,height*.35,height*.43,[.5,.5],.99,0,'normal',1,tag);
     effect(back,'oathfloor',ringPhase,1,{x:u.x,y:u.y+height*.008},height*.78,height*.21,[.5,.5],.72,0,'normal',1,{role:'guard-foot',target:u.id});
    }
   }
   accent(front,'star',gem,H*(.10+.16*power),H*(.12+.24*power),.12*d,power*.88,'add');
   const angles=[.33,.77,1.10],blocks=[];
   for(const [i,tick] of clock.blocks.entries()){
    const a=angles[i],point={x:cx+d*rx*Math.cos(a),y:cy+(roofAt(.5+.5*Math.cos(a))-.91)*ry/.83};
    const n={x:d*Math.cos(a),y:-Math.sin(a)},from={x:point.x+n.x*H*.92,y:point.y+n.y*H*.73};
    const elapsed=(q-tick)/fps,arrival=clamp(1+elapsed/.13);
    if(elapsed>=-.13&&elapsed<0){
     const nose=mix(from,point,arrival),tail=mix(from,point,Math.max(0,arrival-.32));
     accent(front,'needle',mix(nose,tail,.5),Math.max(H*.025,Math.hypot(nose.x-tail.x,nose.y-tail.y)),H*.045,angle(tail,nose),.96,'add');
    }
    effect(front,'oathclash',elapsed,.30,point,H*.87,H*.95,[.20,.50],1,0,'normal',d,{role:'blocked',index:i});
    if(elapsed>=0&&elapsed<.22){
     accent(front,'star',point,H*(.37-elapsed*1.1),H*(.52-elapsed*1.6),.20*d,Math.exp(-elapsed*11),'add');
     const reflected={x:point.x+n.x*H*elapsed*1.87,y:point.y+n.y*H*elapsed*2.03};
     accent(front,'needle',reflected,H*.20,H*.026,angle(point,reflected),.92*(1-elapsed/.22),'add');
    }
    if(elapsed>=0)shake=Math.max(shake,H*.013*Math.exp(-elapsed*26));
    blocks.push({t:tick/fps,point});
   }
   direction={focus:{x:cx,y:cy-ry*.44},weight:.05,zoom:1+.028*Math.sin(Math.PI*clamp(q/27)),shade:.15*power,kickX:0,kickY:0};
   field={...dome,active:q>=clock.protectionTick&&q<clock.releaseTick,blocks};
   framing={left:cx-rx-H*.11,right:cx+rx+H*.11,top:cy-ry-H*.13,bottom:cy+floor+H*.10};
  }
  if(mode==='lancevolley'){
   const {release,shots,lead}=plan,gear=data.projection,aspect=gear.size[1]/gear.size[0];
   const form=fx.spearflux,rect=[0,0,...gear.size],pin=gear.tipAnchor;
   const heading=Math.atan2((s.tip.y-s.elbow.y)*d,Math.abs(s.tip.x-s.elbow.x));
   const visible=[];
   function drawSpear(layer,state,intensity,phase,role,target,lead){
    const {tip,length,rotation,dir}=state,alpha=state.alpha*intensity;
    if(!enable||alpha<=.01)return;
    effect(layer,'spearflux',clamp(phase,.035,.935),1,tip,length,length*aspect,pin,alpha,rotation,'normal',dir,{role,target,lead,tip:{...tip}});
    stamp(layer,'projection',rect,gear.edge,tip,length,length*aspect,pin,alpha*(lead?.32:.19),rotation,'add',dir,{role:'inlaid-edge',target});
   }
   const second=lead.fire>release+.01;
   function ignition(start,fire,main){
    if(t<start||t>fire+.026)return;
    const charge=ease((t-start)/(fire-start)),fade=1-ease((t-fire)/.026),ink=fade*charge;
    const length=H*lerp(.66,main?2.23:1.51,charge);
    drawSpear(back,{tip:s.tip,dir:d,rotation:heading,length,alpha:ink},.96,.13+.52*charge,'formed-lance',null,main);
    const collar=mix(s.elbow,s.tip,.32);
    effect(back,'ribbon',.12+.58*charge,1,collar,length*.74,H*(.15+.42*charge),[.64,.52],ink*.74,heading);
    accent(front,'star',collar,H*(.09+.18*charge),H*(.12+.36*charge),heading,ink,'add');
   }
   ignition(0,release,!second);
   if(second)ignition(release+.055,lead.fire,true);
   for(const fire of second?[release,lead.fire]:[release]){
    const age=t-fire,main=fire===lead.fire;
    if(age<0||age>.21)continue;
    const pose=poseAt(mode,fire,w),axis=Math.atan2((pose.tip.y-pose.elbow.y)*d,Math.abs(pose.tip.x-pose.elbow.x));
    effect(front,'spearstrike',age,.15,pose.tip,H*(main?.78:.45),H*(main?.53:.29),[.35,.50],.86,axis,'add',d);
    const foot={x:pose.pos.x-d*.18*H,y:pose.ground};
    effect(back,'wake',age,.21,foot,H*(main?1.45:.85),H*(main?.48:.31),[.85,.87],main?1:.74,0,'normal',d,{role:'launch-recoil'});
   }
   for(const shot of [...shots].sort((a,b)=>Number(a.main)-Number(b.main))){
    const age=t-shot.fire,after=t-shot.t;
    if(age<0||after>(shot.main?.49:.24))continue;
    const state=flyingLance(shot,t,H),{tip,length,rotation,dir,alpha,progress}=state;
    const unit={x:dir*Math.cos(rotation),y:dir*Math.sin(rotation)},normal={x:-unit.y,y:unit.x};
    visible.push({...state,target:shot.target,main:shot.main});
    if(enable&&progress>.08){
     // Spark trails grow out of the ribbed back sleeve. The silver point leads them throughout the flight.
     const cuff={x:tip.x-unit.x*length*.96,y:tip.y-unit.y*length*.96};
     const burn=(shot.main?.65:.46)*H*(.4+.6*progress);
     const live=alpha*ease((progress-.09)/.26);
     effect(back,'trail',.14+.58*progress+.17*ease(after/.30),1,cuff,H*(shot.main?1.59:.93),H*(shot.main?.38:.22),[.89,.53],live*(shot.main?.87:.65),rotation,'normal',dir);
     // Follow the real, curved path of each trailing fin. The two enamel-coloured
     // filaments peel apart as the smaller lances take their own lines.
     const points=(shot.main?[.102,.074,.044,.020,0]:[.068,.032,0]).map(lag=>{
      const prev=flyingLance(shot,Math.max(shot.fire,t-lag),H);
      const vx=prev.dir*Math.cos(prev.rotation),vy=prev.dir*Math.sin(prev.rotation);
      return {x:prev.tip.x-vx*prev.length*.94,y:prev.tip.y-vy*prev.length*.94,nx:-vy,ny:vx,r:prev.length*.070};
     });
     for(const side of [-1,1]){
      const strand=points.map(p=>({x:p.x+side*p.nx*p.r,y:p.y+side*p.ny*p.r}));
      for(let j=1;j<strand.length;j++){
       const a=strand[j-1],b=strand[j],dist=Math.hypot(b.x-a.x,b.y-a.y);
       if(dist>H*.017)stamp(back,'effect',form.filament,form.file,mix(a,b,.5),dist*1.22,H*(shot.main?.050:.033),[.5,.5],live*(.30+.60*j/(strand.length-1)),angle(a,b),'normal',1,{role:'vent-trail',target:shot.target});
      }
     }
     if(shot.main){
      const sleeve={x:tip.x-unit.x*length*.72,y:tip.y-unit.y*length*.72};
      effect(back,'ribbon',.22+.50*progress+.18*ease(after/.31),1,sleeve,length*.70,length*.36,[.5,.5],live*.57,rotation,'normal',dir);
      effect(front,'collar',.23+.50*progress,1,sleeve,H*.20,H*.90,[.50,.50],live*.44,rotation,'add',dir);
     }
     for(const side of [-1,1]){
      const offset=side*length*.060;
      const from={x:cuff.x+normal.x*offset-unit.x*burn*.48,y:cuff.y+normal.y*offset-unit.y*burn*.48};
      accent(back,'needle',from,burn,H*(shot.main?.030:.019),rotation,alpha*(shot.main?.60:.44),'add');
     }
     if(shot.main&&after<.05){
      const old=flyingLance(shot,t-.032,H);
      if(Math.hypot(tip.x-old.tip.x,tip.y-old.tip.y)>H*.11)
       stamp(back,'projection',rect,gear.edge,old.tip,old.length,old.length*aspect,pin,alpha*.18,old.rotation,'add',old.dir);
     }
    }
    drawSpear(front,state,1,.15+.53*progress+.20*ease(after/.30),'lance-flight',shot.target,shot.main);
    const flicker=alpha*(.58+.38*Math.sin((progress*.90+.12)*Math.PI));
    accent(front,'star',tip,H*(shot.main?.108:.066),H*(shot.main?.15:.091),rotation-.19*dir,flicker*.85,'add');
    if(shot.target===null)continue;
    const point={x:shot.x,y:shot.y};
    const stayed=after>=0&&after<shot.hold;
    if(after>=0){
     const recoilAge=Math.max(0,after-shot.hold),time=shot.main?.29:.18;
     if(recoilAge<time){
      const kick=stayed?0:(1-Math.exp(-recoilAge*64))*(1-ease(recoilAge/time));
      const flash=(shot.main?.94:.64)*Math.exp(-recoilAge*(shot.main?12:17));
      reactions[shot.target]={x:dir*H*(shot.main?.25:.115)*kick,y:-H*(shot.main?.077:.030)*kick,flash};
      shake=Math.max(shake,H*(shot.main?.019:.010)*flash);
      impact=Math.max(impact,flash);
     }
    }
    if(!shot.main){
     effect(front,'spearstrike',after,.20,point,H*.90,H*.55,[.35,.50],.97,rotation,'normal',dir,{role:'lance-contact',target:shot.target});
     if(after>=0&&after<.115)accent(front,'needle',point,H*.73*(1-after/.14),H*.051,rotation,1-after/.14,'add');
     fragments(point,after,6,'ruby',H*2.0,.20);
     continue;
    }
    // The pin frame leaves the silver tip exposed. The air shell then tears at the puncture,
    // and a second, lower wave runs out along the floor only after the compression hold.
    if(after>=0&&after<.49){
     const punched=Math.max(0,after-shot.hold),opening=ease(punched/.12);
     const forwardRoom=w.bounds?(dir>0?w.bounds.right-point.x:point.x-w.bounds.left)/H:2;
     const travel=clamp(forwardRoom-.74,-.38,.31)*H*opening;
     const air={x:point.x+unit.x*travel,y:point.y+unit.y*travel};
     const shellWidth=H*(1.28+1.48*opening),shellHeight=H*(1.06+1.28*opening);
     effect(back,'rupture',after,.43,air,shellWidth,shellHeight,[.5,.5],1,rotation,'normal',dir,{role:'air-shock',target:shot.target});
     effect(front,'spearstrike',after,.24,point,H*1.05,H*.59,[.35,.50],.97,rotation,'normal',dir,{role:'lance-contact',target:shot.target});
     const pinch=1-ease(punched/.095);
     accent(front,'star',point,H*.37*pinch,H*1.0*pinch,rotation-.10*dir,.84*pinch,'add');
     accent(front,'needle',point,H*1.36*pinch,H*.065,rotation,pinch,'add');
     if(after>=shot.hold){
      const at={x:point.x,y:shot.ground};
      const floor=floorShock(shot,w,punched);
      effect(front,'groundbreak',punched,.40,floor.point,floor.width,floor.height,[.50,.78],.99,0,'normal',dir,{role:'floor-fracture',target:shot.target});
      for(const side of [-1,1]){
       const room=w.bounds?(side>0?w.bounds.right-at.x:at.x-w.bounds.left):5*H;
       const range=Math.min(H*(side===dir?1.68:1.12),Math.max(0,room-H*.09));
       const groundFront={x:at.x+side*range*(1-Math.exp(-punched*9)),y:at.y};
       effect(back,'wake',punched,.35,groundFront,H*(side===dir?1.34:1.02),H*(.39+.21*opening),[.83,.87],.56,0,'normal',side,{role:'ground-shock',target:shot.target});
      }
      fragments(at,punched,15,'ruby',H*3.15,.37,true);
      fragments(point,punched,9,'ruby',H*2.81,.34);
     }
    }
   }
   volley={origin:plan.origin,release,shots:visible,finisher:{fire:lead.fire,hit:lead.t,hold:lead.hold,target:lead.target}};
   const a=lead.target===null?0:1,after=t-lead.t,recoil=after>=lead.hold?a*Math.exp(-(after-lead.hold)*19):0;
   const hunt=ease((t-lead.fire+.035)/(lead.life+.035));
   const settle=ease((after-.15)/.30);
   const focus=mix({x:s.pos.x+d*H*.30,y:s.pos.y-H*.56},{x:lead.x-lead.dir*H*.83,y:lead.y+H*.03},hunt);
   const prep=1-ease((t-.11)/.20),follow=ease((t-lead.fire)/lead.life)*(1-settle);
   const tension=ease((t-lead.fire+.12)/.10)*(1-ease((after-.01)/.13));
   const shade=(.46*prep+.39*tension+.12*follow)*ease((duration(mode)-t)/.18);
   direction={focus,weight:(.79*prep+.68*follow),zoom:1+.33*prep+.21*follow,shade,
    kickX:lead.dir*H*.064*recoil*Math.cos(Math.max(0,after-lead.hold)*44),
    kickY:-H*.033*recoil*Math.cos(Math.max(0,after-lead.hold)*39)};
   if(t>=lead.fire&&t<=lead.t+.41){
    const shot=flyingLance(lead,Math.min(t,lead.t+lead.hold),H),tip=shot.tip;
    const co=Math.cos(shot.rotation)*shot.dir,si=Math.sin(shot.rotation)*shot.dir;
    const tail={x:tip.x-co*shot.length*.978,y:tip.y-si*shot.length*.978};
    const half=shot.length*aspect*.43;
    let left=Math.min(tip.x,tail.x)-Math.abs(si)*half,right=Math.max(tip.x,tail.x)+Math.abs(si)*half;
    let top=Math.min(tip.y,tail.y)-Math.abs(co)*half,bottom=Math.max(tip.y,tail.y)+Math.abs(co)*half;
    if(after>lead.hold){
     const burst=after-lead.hold,floor=floorShock(lead,w,burst);
     const open=ease(burst/.12),relax=ease((.41-after)/.13);
     left=lerp(left,Math.min(lead.x-H*.95,floor.point.x-floor.width*.47),open);
     right=lerp(right,Math.max(lead.x+H*.66,floor.point.x+floor.width*.47),open);
     top=lerp(top,Math.min(lead.y-H*.92,floor.point.y-H*.33),open);
     bottom=lerp(bottom,Math.max(lead.y+H*.83,floor.point.y+H*.12),open);
     left=lerp(focus.x,left,relax);right=lerp(focus.x,right,relax);
     top=lerp(focus.y,top,relax);bottom=lerp(focus.y,bottom,relax);
    }
    direction.guide={left,right,top,bottom};
   }
   const origin=plan.origin;
   const xs=[s.pos.x-H*.60,s.pos.x+H*.60,origin.x-d*H*1.43,origin.x,...shots.map(p=>p.x+p.dir*H*(p.main?.75:.35))];
   framing={left:Math.min(...xs)-H*.06,right:Math.max(...xs)+H*.06,
    top:Math.min(s.pos.y-H*1.13,...shots.map(p=>Math.min(origin.y,p.y)+Math.min(0,p.bend)-H*.28)),
    bottom:Math.max(s.pos.y+H*.12,...shots.map(p=>Math.max(origin.y,p.y)+Math.max(0,p.bend)+H*.24))};
  }
  if(mode==='ward'){
   const e=s.edge,frontage={x:e.x+d*.015*H,y:e.y};
   effect(front,'parry',t-.32,1.44,frontage,H*.72,H*.99,[.48,.52],.92);
   const blessed=[w.home,...w.allies];
   blessed.forEach((unit,i)=>{
    const start=.45+Math.min(i,4)*.05,site={x:unit.x,y:unit.y-(unit.height||H)*.53};
    effect(back,'ward',t-start,1.19,site,(unit.height||H)*1.05,(unit.height||H)*1.07,[.50,.57],i?.85:.62,0,'normal',1);
    ring({x:unit.x,y:unit.y-1},t-start,.88,(unit.height||H)*1.05,'goldRing',.8);
    if(i)for(let k=0;k<4;k++){const a=t-start-.19-k*.04;if(a>=0&&a<.7)accent(front,'star',{x:site.x+Math.sin(k*4.3)*H*.14,y:site.y-H*(.12+a*.23)},H*.04,H*.058,k*.5,Math.sin(Math.PI*a/.7));}
   });
   // Incoming light stops at the shield; nothing travels outward from the defender towards an enemy.
   for(const block of [44/fps,78/fps]){
    const u=(t-block+.24)/.24;
    if(u>=0&&u<=1){const p=mix({x:frontage.x+d*H*1.02,y:frontage.y-H*.20},frontage,u);
     accent(front,'needle',p,H*.22,H*.020,Math.atan2(.20,-d),.94,'add');}
    const a=t-block;fragments(frontage,a,8,'sapphire',H*.72,.4,true);
    if(a>=0&&a<.15)accent(front,'star',frontage,H*(.16-a*.7),H*(.21-a*.85),.28,1-a/.15,'add');
   }
  }
  if(mode==='dash'||mode==='charge'){
   const dash=mode==='dash';
   if(enable&&dash&&q>7&&q<26){
    for(const [delay,opacity] of [[.065,.13],[.035,.26]]){
     const past=poseAt(mode,Math.max(0,t-delay),w);
     if(Math.abs(past.pos.x-s.pos.x)>H*.023)actor(back,past,opacity);
    }
   }
   if(enable&&!dash&&q>13&&q<77){
    const strength=ease((q-13)/15)*(1-ease((q-67)/10));
    for(const [lag,opacity] of [[20,.20],[14,.33],[9,.44],[4,.54]]){
     const past=poseAt(mode,Math.max(0,t-lag/fps),w),distance=Math.abs(past.pos.x-s.pos.x);
     if(distance>H*.045)actor(back,past,strength*opacity*Math.min(1,distance/(H*.20)),true);
    }
    const hip={x:s.pos.x+d*H*.14,y:s.pos.y-H*.43};
    effect(back,'trail',(q-13)/fps,1.10,hip,H*(1.37+.7*strength),H*.76,[.86,.52],strength*.68);
   }
   const steps=dash?[[6,.66],[23,.90]]:[[13,.86],[28,.66],[42,.72],[55,.81],[70,1.04]];
   for(const [tick,amount] of steps){
    const foot=poseAt(mode,tick/fps,w),age=t-tick/fps;
    const site={x:foot.pos.x+d*H*(dash&&tick===23?.15:-.20),y:foot.ground};
    effect(back,'wake',age,dash?.42:.48,site,H*amount*1.24,H*.58,[.86,.87],dash?.89:.87);
   }
  }
  if(mode==='thrust'){
   const u=(q-37)/fps,release=37;
   const c=poseAt(mode,release/fps,w),hitPoint=mix(c.grip,c.tip,.74),axis=Math.atan2(c.tip.y-c.grip.y,Math.abs(c.tip.x-c.grip.x))*d;
   const aim=Math.atan2(s.tip.y-s.grip.y,Math.abs(s.tip.x-s.grip.x))*d;
   // First the white thread gathers on the moving arm, then the release stays fixed on its contact lane.
   effect(front,'helix',u+.40,.45,s.tip,H*1.26,H*.83,[.94,.53],.83,aim);
   if(u<0&&u>-.39){const power=1+u/.39;
    accent(front,'star',s.grip,H*(.04+.18*power),H*(.08+.31*power),-.15*d,power*.93,'add');
   }
   if(enable&&q>26&&q<45){
    for(const [lag,alpha] of [[.079,.18],[.047,.28]]){
     const past=poseAt(mode,Math.max(0,t-lag),w);
     if(Math.abs(past.pos.x-s.pos.x)>H*.03)actor(back,past,alpha);
    }
   }
   const beamSource=mix(c.elbow,c.tip,.19);
   const origin=u<-.025?mix(s.elbow,s.tip,.19):beamSource;
   const lanceReach=2.04;
   const beamWidth=fitWidth(origin,H*lanceReach,.13);
   effect(front,'rail',u+.095,.57,origin,beamWidth,H*.98,[.13,.50],1,u<-.025?aim:axis);
   // At a field boundary spend the overflow on the rear pressure wake.
   const overflow=H*lanceReach-beamWidth;
   if(overflow>H*.15)effect(back,'trail',u+.04,.42,origin,fitWidth(origin,H*.55+overflow,.87),H*.53,[.87,.54],.66);
   if(allHits.length){
    const hit=allHits[0],ringSite={x:hitPoint.x+d*.075*H,y:hitPoint.y};
    const spread=1;
    effect(back,'collar',u,.65,ringSite,fitWidth(ringSite,H*1.33*spread),H*1.67*spread,[.50,.51],1,axis);
    effect(front,'impact',u+.005,.40,hitPoint,fitWidth(hitPoint,H*1.13*spread,.43),H*.75*spread,[.43,.52],.96,axis);
    if(u>=0&&u<.12)accent(front,'needle',hitPoint,H*(1.35-u*4),H*(.115-u*.72),axis,1-u/.12,'add');
    fragments(hitPoint,u,16,'ruby',H*2.05,.65);
    ring({x:hitPoint.x,y:w.enemies[0].y},u,.46,H*1.14,'goldRing',.64);
    if(u>=0&&u<.27){
     const kick=Math.exp(-u*13),pulse=Math.sin(Math.PI*clamp(u/.25));
     shake=H*.023*kick;impact=kick;reactions[hit.target]={x:d*H*.13*pulse,y:-H*.045*pulse,flash:kick};
    }
    const tail=.48,exit=w.bounds?Math.min(1.32*H,(d>0?w.bounds.right-hitPoint.x:hitPoint.x-w.bounds.left)):1.32*H;
    framing={left:Math.min(s.pos.x-(d>0?tail:.45)*H,hitPoint.x-(d<0?exit:.58*H)),right:Math.max(s.pos.x+(d<0?tail:.45)*H,hitPoint.x+(d>0?exit:.58*H)),top:hitPoint.y-.88*H};
   }
  }
  if(mode==='charge'){
   const hitTick=rush.contactTick,age=(q-hitTick)/fps;
   const contact=poseAt(mode,hitTick/fps,w);
   const p=mix(contact.grip,contact.tip,rush.bladeContact);
   const dirAngle=state=>Math.atan2(state.tip.y-state.elbow.y,Math.abs(state.tip.x-state.elbow.x))*d;
   const axis=dirAngle(contact),aim=dirAngle(s),project=data.projection;
   const prep=ease((q-11)/24),release=ease((q-hitTick+7)/8);
   const head=age<0?s.tip:contact.tip;
   // Tip registration keeps the large form behind the moving point until the real bracer pierces.
   const hold=ease((q-hitTick)/5);
   const formTip={x:head.x+d*H*.20*hold,y:head.y};
   const reach=H*keys(q,[[0,.50],[18,.67],[43,1.16],[59,1.48],[66,1.90],[70,2.73],[76,rush.peakLanceWidth],[86,3.16],[98,2.94],[110,2.90]]);
   const aspect=project.size[1]/project.size[0];
   const chargeInk=keys(q,[[0,0],[32,0],[48,.17],[59,.27],[66,.41],[70,.80],[74,.98],[82,.96],[86,.76],[94,.27],[101,0]]);
   function imprint(layer,file,alpha,blend){
    if(enable&&alpha>.002)stamp(layer,'projection',[0,0,...project.size],file,formTip,reach,reach*aspect,project.tipAnchor,alpha,age<0?aim:axis,blend,d);
   }
   const coneNose=mix(s.elbow,s.tip,.37);
   effect(back,'slip',(q-12)/fps,1.06,coneNose,H*(1.26+1.42*prep),H*(.70+.76*prep),[.86,.50],.91,aim);
   const wake={x:contact.tip.x-d*.44*H,y:contact.tip.y};
   effect(back,'slip',age-.035,.48,wake,H*2.96,H*1.23,[.86,.50],.58,axis);
   // The painted fracture/lightning lies behind the exact, uniformly scaled source silhouette.
   const paintedCenter={x:formTip.x-d*reach*.49,y:formTip.y};
   effect(back,'apparition',(q-30)/fps,1.17,paintedCenter,reach*1.04,reach*.39,[.50,.50],.26+.13*release,age<0?aim:axis);
   imprint(back,project.body,chargeInk,'normal');
   const ribbonAt={x:formTip.x-d*reach*.46,y:formTip.y-H*.013};
   effect(back,'ribbon',(q-54)/fps,.86,ribbonAt,reach*.96,H*(.82+.62*release),[.50,.50],.88,age<0?aim:axis);
   imprint(back,project.edge,chargeInk*.52,'add');
   imprint(front,project.edge,chargeInk*.20,'add');
   if(q<70){
    const focus=ease((q-51)/18);
    accent(front,'star',s.grip,H*(.06+.14*focus),H*(.08+.31*focus),aim-.16*d,prep*.83,'add');
    accent(front,'needle',s.tip,H*(.18+.23*focus),H*(.018+.022*focus),aim,prep*.74,'add');
   }
   const room=w.bounds?(d>0?w.bounds.right-p.x:p.x-w.bounds.left):Infinity;
   const fanDirection=room<H*1.03?-d:d;
   if(allHits.length){
    const target=w.enemies[0];
    const fanSite={x:p.x+d*H*.018,y:p.y};
    const fanWidth=fitWidth(fanSite,H*1.84,.20,fanDirection);
    effect(back,'finburst',age,.64,fanSite,fanWidth,H*2.46,[.20,.50],1,axis,'normal',fanDirection);
    effect(front,'finburst',age,.64,fanSite,fanWidth,H*2.46,[.20,.50],.29,axis,'normal',fanDirection);
    effect(front,'impact',age,.34,p,H*1.29,H*.82,[.43,.52],.80,axis);
    if(age>=0&&age<.19){
     const spark=Math.sin(Math.PI*clamp((age+.01)/.21));
     accent(front,'needle',p,H*(.45+1.24*spark),H*(.026+.081*spark),axis,.97*(1-age/.19),'add');
     accent(front,'star',p,H*(.19+.42*spark),H*(.32+.58*spark),axis-.27*d,(1-age/.19)*.94,'add');
    }
    fragments(p,age,19,'ruby',H*2.88,.60);
    ring({x:p.x,y:target.y},age,.49,H*1.37,'goldRing',.67);
    if(age>=0&&age<.31){
     const kick=Math.exp(-age*12),pulse=Math.sin(Math.PI*clamp(age/.29));
     shake=H*.032*kick;impact=kick;
     reactions[allHits[0].target]={x:d*H*.18*pulse,y:-H*.035*pulse,flash:kick};
    }
   }
   const widen=ease((q-51)/20)*(1-ease((q-89)/21));
   const rear=H*(1.42+.80*widen),fore=H*(1.28+(fanDirection===d?.64:.14)*widen);
   framing={left:d>0?s.pos.x-rear:s.pos.x-fore,right:d>0?s.pos.x+fore:s.pos.x+rear,top:s.pos.y-H*(1.1+.65*widen)};
  }
  commands.push(...back);const behind=commands.length;actor(commands,s);const frontIndex=commands.length;commands.push(...front);
  const radiance=enable&&showRadiance&&data.radiance?appearance(mode,clamp(secs,0,duration(mode)),ambient,w,s):null;
  return {commands,behind,frontIndex,radiance,reactions,shake:enable?shake:0,impact,actor:s,field,volley,direction:enable?direction:null,framing:enable?framing:null,contacts:allHits.map(cue=>({...cue,t:cue.t/rate(mode)}))};
 }
 return {sample,at,contacts,soundCues,duration,rate,clips,sanctuary,fitShot,fitCaster,appearance,spriteMatrix};
}
scope.HongryeonBattle={create};
})(globalThis);
