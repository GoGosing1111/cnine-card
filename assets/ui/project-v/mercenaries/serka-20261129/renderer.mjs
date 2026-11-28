// Artwork, motion curves and effects from the approved dual-revolver battle resource.
const scope={};
// motion
(function(global){
'use strict';
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n)),lerp=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t),TAU=2*Math.PI;
function motionTime(skill,t){
 let delay=0;for(const cue of skill.hits){const d=t-cue.land;if(d<0||d>cue.stop+.064)continue;delay=Math.max(delay,d<cue.stop?d:cue.stop*(1-smooth((d-cue.stop)/.064)));}
 return t-delay;
}
function localPoint(s,u,v){
 const y=(v-1)*s.height,x=(u-s.pivot)*s.width+s.bend*Math.pow(1-v,1.52);
 const weight=1-smooth(clamp((v-.54)/.26)),rad=s.aim*weight,cy=-s.height*.44,dx=x,dy=y-cy;
 return {x:s.x+s.face*(dx*Math.cos(rad)-dy*Math.sin(rad)),y:s.y+cy+dx*Math.sin(rad)+dy*Math.cos(rad)};
}
function socket(s,uv){const tip=localPoint(s,...uv.tip),base=localPoint(s,...uv.base);const dx=tip.x-base.x,dy=tip.y-base.y,len=Math.max(.001,Math.hypot(dx,dy));return {...tip,dx:dx/len,dy:dy/len,base};}
function sample(data,skill,time,world=data.combat.world){
 const t=clamp(time,0,skill.duration),anim=motionTime(skill,t),keys=skill.keys,rate=skill.motionRate||1;let n=0;
 while(n+1<keys.length&&keys[n+1].t<=anim)n++;const a=keys[n],b=keys[Math.min(n+1,keys.length-1)],u=smooth(clamp((anim-a.t)/Math.max(.001,b.t-a.t)));
 const pose=data.combat.poses[a.p],rect=data.art.body[a.p].rect,dir=Math.sign(world.targetX-world.actorX)||1;
 let kick=0;
 for(const h of skill.hits){if(h.emitter)continue;const e=(anim-h.t)*rate;if(e>=0&&e<.16)kick+=Math.sin(Math.min(1,e/.031)*Math.PI/2)*Math.exp(-20*e)*h.power;}
 const breath=a.p==='idle'?Math.sin(anim*rate*TAU/1.6):0,settle=(a.p!==b.p&&a.p!=='idle')?Math.sin(Math.PI*clamp((anim-a.t)*rate/.13))*2:0;
 const height=pose[0]*(1+.005*breath-.008*kick)-settle;
 const s={key:a.p,x:lerp(world.actorX,world.targetX,lerp(a.x,b.x,u)),y:world.ground-lerp(a.jump,b.jump,u),height,width:height*rect[2]/rect[3],pivot:pose[1],face:dir*a.face,bend:lerp(a.bend,b.bend,u)-6*kick+1.5*breath,aim:0,opacity:1};
 const uv=data.sockets.poses[a.p]||[];
 let active=null,nearest=1;
 for(const h of skill.hits){if(h.emitter||h.route==='bank'||h.t<a.t-.0001||h.t>=b.t-.0001)continue;const dist=Math.abs(t-h.t)*rate;if(dist<nearest&&dist<.28&&uv[h.hand]){nearest=dist;active=h;}}
 if(active){
  const raw=socket(s,uv[active.hand]);const dx=(world.targetX-raw.x)*s.face,vx=raw.dx*s.face;
  if(vx>.20&&dx>16){
   const original=Math.atan2(raw.dy,vx),projection=raw.y+raw.dy*dx/vx;
   const desiredY=world.aimY??clamp(projection,world.ground-153,world.ground-77);
   const aim=Math.atan2(desiredY-raw.y,dx)-original;
   const weight=1-smooth(clamp((nearest-.085)/.19));
   s.aim=clamp(aim,-.40,.40)*weight;
  }
 }
 s.weapon=uv.map(v=>socket(s,v));return s;
}
function triangle(ctx,img,A,B,C,sa,sb,sc){
 const ux=sb.x-sa.x,uy=sb.y-sa.y,vx=sc.x-sa.x,vy=sc.y-sa.y,det=ux*vy-uy*vx;if(!det)return;
 const xx=((B.x-A.x)*vy-(C.x-A.x)*uy)/det,xy=((C.x-A.x)*ux-(B.x-A.x)*vx)/det;
 const yx=((B.y-A.y)*vy-(C.y-A.y)*uy)/det,yy=((C.y-A.y)*ux-(B.y-A.y)*vx)/det;
 const cx=(A.x+B.x+C.x)/3,cy=(A.y+B.y+C.y)/3;
 const pad=q=>{const dx=q.x-cx,dy=q.y-cy,len=Math.max(1,Math.hypot(dx,dy));return [q.x+dx/len*.48,q.y+dy/len*.48]};
 ctx.save();ctx.beginPath();ctx.moveTo(...pad(A));ctx.lineTo(...pad(B));ctx.lineTo(...pad(C));ctx.closePath();ctx.clip();
 ctx.transform(xx,yx,xy,yy,A.x-xx*sa.x-xy*sa.y,A.y-yx*sa.x-yy*sa.y);ctx.drawImage(img,0,0);ctx.restore();
}
const cropCache=new WeakMap();
function sprite(data,assets,key){
 let cache=cropCache.get(assets);if(!cache){cache={};cropCache.set(assets,cache);}if(cache[key])return cache[key];
 const e=data.art.body[key],r=e.rect,c=document.createElement('canvas');c.width=r[2];c.height=r[3];c.getContext('2d').drawImage(assets[e.page],...r,0,0,c.width,c.height);cache[key]=c;return c;
}
const echoCache=new WeakMap();
const echoColors={sprint:['#c2edff','#81cee8'],walk:['#bacce6','#91b9df'],skid:['#e6b98c','#c78365'],dash:['#b9afe8','#9a88c3'],soot:['#c7a599','#ad869a']};
function echoDrawing(source,theme){
 let variants=echoCache.get(source);
 if(!variants){variants={};echoCache.set(source,variants);}
 if(variants[theme])return variants[theme];
 const c=document.createElement('canvas');c.width=source.width;c.height=source.height;
 const ctx=c.getContext('2d');ctx.drawImage(source,0,0);
 ctx.globalCompositeOperation='source-atop';
 const colors=echoColors[theme],ink=ctx.createLinearGradient(0,0,c.width*.3,c.height);
 ink.addColorStop(0,colors[0]);ink.addColorStop(1,colors[1]);ctx.globalAlpha=.72;ctx.fillStyle=ink;ctx.fillRect(0,0,c.width,c.height);
 ctx.globalAlpha=1;ctx.globalCompositeOperation='destination-in';
 const fade=ctx.createLinearGradient(0,0,c.width,0);fade.addColorStop(0,'rgba(0,0,0,.89)');fade.addColorStop(.62,'rgba(0,0,0,.85)');fade.addColorStop(1,'rgba(0,0,0,.44)');
 ctx.fillStyle=fade;ctx.fillRect(0,0,c.width,c.height);
 if(theme==='sprint'){
  const rim=document.createElement('canvas');rim.width=c.width;rim.height=c.height;
  const edge=rim.getContext('2d');edge.drawImage(source,0,0);edge.globalCompositeOperation='destination-out';edge.drawImage(source,4,2);
  edge.globalCompositeOperation='source-in';edge.fillStyle='#def9ff';edge.fillRect(0,0,c.width,c.height);
  ctx.globalCompositeOperation='source-over';ctx.globalAlpha=.94;ctx.drawImage(rim,0,0);
 }
 variants[theme]=c;return c;
}
function paintActor(ctx,data,assets,s,opacity=1,echo=null){
 const original=sprite(data,assets,s.key),img=echo?echoDrawing(original,echo):original;ctx.save();ctx.globalAlpha*=s.opacity*opacity;
 if(Math.abs(s.aim)<.004){
  ctx.translate(s.x,s.y);ctx.scale(s.face,1);
  for(let j=0;j<9;j++){const y=Math.floor(j*img.height/9),y1=Math.floor((j+1)*img.height/9),v=y/img.height,v1=y1/img.height;
   const a=s.bend*Math.pow(1-v,1.52),b=s.bend*Math.pow(1-v1,1.52),h=(v1-v)*s.height;ctx.save();ctx.transform(1,0,(b-a)/h,1,a,(v-1)*s.height);
   ctx.drawImage(img,0,y,img.width,y1-y,-s.pivot*s.width,0,s.width,h+(j<8?.22:0));ctx.restore();}
 }else{
  const row=[0,.23,.41,.54,.61,.68,.75,.82,1],cols=[0,.5,1];
  for(let r=0;r<row.length-1;r++)for(let i=0;i<2;i++){
   const u=cols[i],u1=cols[i+1],v=row[r],v1=row[r+1];const uv=[[u,v],[u1,v],[u1,v1],[u,v1]];
   const dst=uv.map(([x,y])=>localPoint(s,x,y)),src=uv.map(([x,y])=>({x:x*img.width,y:y*img.height}));
   triangle(ctx,img,dst[0],dst[1],dst[2],src[0],src[1],src[2]);triangle(ctx,img,dst[0],dst[2],dst[3],src[0],src[2],src[3]);
  }
 }
 ctx.restore();
}
function contacts(skill,from,to){return to<from?[]:skill.hits.map((h,i)=>({id:skill.id+'-'+i,index:i,time:h.land,kind:'visual_contact',power:h.power,hand:h.hand})).filter(c=>c.time>from&&c.time<=to);}
global.IvoryMotion={sample,point:localPoint,paintActor,contacts,clamp,lerp,smooth,TAU};
})(scope);

// skill-art
(function(global) {
'use strict';
const {clamp,TAU}=global.IvoryMotion;
const ease=u=>1-(1-clamp(u))**3;
const wave=u=>Math.sin(Math.PI*clamp(u));
const noise=n=>{const v=Math.sin(n*91.7+27.34)*17681.334;return v-Math.floor(v);};

function stroke(c,x1,y1,x2,y2,color,width) {
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
}
function poly(c,points,fill) {
    c.fillStyle=fill;c.beginPath();c.moveTo(points[0][0],points[0][1]);
    for(let i=1;i<points.length;i++)c.lineTo(points[i][0],points[i][1]);
    c.closePath();c.fill();
}
function arc(c,r,a,b,color,width) {
    if(r<=0)return;
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(0,0,r,a,b);c.stroke();
}
function crescent(c,r,start,span,width,color,aspect=1) {
    if(r<1||width<=0)return;
    const sides=[1,-1];c.beginPath();
    for(const side of sides)for(let j=0;j<=20;j++) {
        const u=side===1?j/20:1-j/20,a=start+u*span,rad=r+side*width*.5*wave(u)**.74;
        const x=Math.cos(a)*rad,y=Math.sin(a)*rad*aspect;
        if(side===1&&j===0)c.moveTo(x,y);else c.lineTo(x,y);
    }
    c.closePath();c.fillStyle=color;c.fill();
}
function blade(c,x,y,angle,length,width,fill,tip,curve=0) {
    if(length<.4||width<.1)return;
    c.save();c.translate(x,y);c.rotate(angle);
    c.fillStyle=fill;c.beginPath();c.moveTo(-.14*length,0);
    c.quadraticCurveTo(.26*length,curve-width,.99*length,curve*.44);
    c.quadraticCurveTo(.26*length,curve+width*.43,-.14*length,0);c.fill();
    if(tip){
        c.fillStyle=tip;c.beginPath();c.moveTo(-.10*length,-.35);
        c.quadraticCurveTo(.34*length,curve-width*.44,.86*length,curve*.53);
        c.quadraticCurveTo(.27*length,curve-width*.10,-.1*length,-.35);c.fill();
    }
    c.restore();
}
function star(c,r,points,outer,inner,angle=0,thin=.22) {
    const coords=[];for(let i=0;i<points*2;i++){
        const a=angle+i*Math.PI/points,s=i%2?r*thin:r*(i%4===0?1:.77);
        coords.push([Math.cos(a)*s,Math.sin(a)*s]);
    }
    poly(c,coords,outer);
    if(inner){c.save();c.scale(.62,.62);poly(c,coords,inner);c.restore();}
}
function stamp(c,d,assets,k,key,x,y,w,h,angle=0,alpha=1) {
    if(alpha<=.008)return;
    const f=d.painted.frames[key];
    k.coated(c,assets,f,x,y,angle,w/f.cell[0],h/f.cell[1],alpha);
}
const steps=[0,.105,.25,.47,.66,.83,1];
function pop(c,d,as,k,age,x,y,size,life,angle=0,aspect=1,alpha=1) {
    if(age<0||age>=life)return;
    const u=age/life;let i=0;while(i<5&&u>=steps[i+1])i++;
    const local=(u-steps[i])/(steps[i+1]-steps[i]),blend=i<5?clamp((local-.80)/.2):0;
    const scale=size*(.73+.29*ease(u*2.3)),fade=i===5?(1-local)**.68:1;
    stamp(c,d,as,k,'burst'+i,x,y,scale,scale*aspect,angle,alpha*fade*(1-blend*.8));
    if(blend)stamp(c,d,as,k,'burst'+(i+1),x,y,scale,scale*aspect,angle,alpha*blend);
}
function flecks(c,age,life,seed,count,speed,colors,axis=0,spread=TAU) {
    if(age<0||age>=life)return;
    const u=age/life;
    for(let j=0;j<count;j++){
        const a=axis+spread*(noise(seed+j*7)-.5),v=speed*(.45+.67*noise(seed+27+j));
        const dx=Math.cos(a),dy=Math.sin(a),s=(u-.22*u*u)*v,rot=a+.55*u*(noise(seed+j*4)-.5);
        c.save();c.globalAlpha*=Math.min(1,(1-u)*2)*(.60+.4*noise(seed+j));
        blade(c,dx*s,dy*s+17*u*u,rot,2+8*(1-u)*noise(seed+j*5),1.4+1.6*(1-u),colors[j%3],j%3===0?'#fff7da':null);c.restore();
    }
}
global.IvorySkillArt={clamp,TAU,ease,wave,noise,stroke,poly,arc,crescent,blade,star,stamp,pop,flecks};
})(scope);

// skill-shots
(function(global) {
'use strict';
const {clamp,TAU,stroke,poly,crescent,blade,star}=global.IvorySkillArt;
const {PI}=Math;
function goldNose(c,L,w,p) {
    poly(c,[[-L,0],[-L*.26,-w*.37],[-L*.10,-w],[2,0],[-L*.11,w*.68],[-L*.45,w*.26]],p[1]);
    poly(c,[[-L*.78,0],[-L*.13,-w*.45],[2,0],[-L*.21,w*.21]],p[0]);
}
function ring(c,x,rx,ry,col,width) {
    c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.ellipse(x,0,rx,ry,0,0,TAU);c.stroke();
}
const bodies={
 punch(c,L,W,p){
    goldNose(c,L*.59,W*.85,p);stroke(c,-L*.9,0,-L*.52,0,p[0],1.4);
    for(let i=0;i<2;i++)stroke(c,-L*(.16+i*.06),-W*.45,-L*(.18+i*.06),W*.43,p[2],1.8);
 },
 fork(c,L,W,p,i){
    const flip=i%2?-1:1;
    blade(c,-L,flip*9,-.07*flip,L,.66*W,p[1],p[0],-flip*9);
    blade(c,-L*.83,-flip*7,.07*flip,L*.84,.49*W,p[2],p[0],flip*10);
    goldNose(c,L*.33,W*.68,p);
 },
 sabre(c,L,W,p){
    blade(c,-L,7,-.062,L,.94*W,p[2],p[1],-7);
    blade(c,-L*.80,2,-.025,L*.81,.65*W,p[1],p[0],1);
    for(let i=0;i<3;i++)blade(c,-L*(.55+i*.16),9+i*2,PI-.09,11-i,1.2,p[i%3],null);
 },
 coil(c,L,W,p,i){
    goldNose(c,L,.73*W,p);
    for(let j=0;j<3;j++){c.save();c.translate(-L*(.15+.24*j),0);c.rotate(.18);
        crescent(c,3.8+j*.4,i*.7+j*.8,PI*1.48,2.5,p[j%3],2.7);c.restore();}
 },
 drop(c,L,W,p){
    goldNose(c,L,W*.98,p);
    blade(c,-L*.82,7,-.085,L*.78,W*.36,p[1],p[0],1.7);
    blade(c,-L*.62,-6,.10,L*.61,W*.29,p[2],p[0],-2);
    c.fillStyle=p[0];c.beginPath();c.ellipse(-4,0,5,3.3,0,0,TAU);c.fill();
 },
 lance(c,L,W,p){
    goldNose(c,L*1.15,W*.60,p);
    for(const side of [-1,1]){
        stroke(c,-L*1.18,side*5.6,-L*.15,side*3.1,p[1],1.05);
        blade(c,-L*.44,side*4,-side*.18,L*.24,1.5,p[1],p[0]);
    }ring(c,-L*.24,2.8,7,p[0],1.2);
 },
 moon(c,L,W,p,i){
    const side=i%2?1:-1;c.save();c.rotate(side*.044);
    blade(c,-L,0,0,L,.82*W,p[1],p[0],side*13);
    blade(c,-L*.69,0,0,L*.7,.42*W,p[2],p[0],-side*9);c.restore();
    goldNose(c,L*.27,W*.47,p);
 },
 solar(c,L,W,p,i){
    for(let j=0;j<3;j++)blade(c,-L*(1-j*.13),(j-1)*7,(1-j)*.068,L*(1-j*.13),W*(.50+.22*(j===1)),p[j],p[0],(j-1)*(i%2?12:8));
    goldNose(c,L*.44,W,p);
 },
 pellet(c,L,W,p,i){
    goldNose(c,L*.55,W,p);
    for(let j=0;j<3;j++){
        c.save();c.translate(-L*(.39+j*.18),(j-1)*(i%2?1.8:-1.8));c.rotate(.04);
        poly(c,[[-7,0],[0,-2.7],[5,0],[-1,2.4]],j%2?p[1]:p[0]);c.restore();
    }
 },
 breaker(c,L,W,p){
    goldNose(c,L*.87,W*1.15,p);
    for(let j=0;j<2;j++){const x=-L*(.19+j*.27);
        poly(c,[[x-6,-W*.84],[x+2,-W*.50],[x+3,W*.56],[x-5,W*.79],[x-2,0]],p[j]);}
 },
 prism(c,L,W,p){
    goldNose(c,L,.58*W,p);
    for(let j=0;j<3;j++){const x=-9-j*L*.26,r=6-j*.7;poly(c,[[x-r*1.4,0],[x,-r],[x+r*.8,0],[x,r]],p[j]);stroke(c,x-r*1.4,0,x+r*.8,0,p[0],.95);}
 },
 quill(c,L,W,p,i){
    for(let j=0;j<3;j++){const x=-L*(.27+j*.22);
        blade(c,x,0,PI+(i%2?-1:1)*.23,20-j*3,3-j*.4,p[j],p[0],j*1.5);}
    blade(c,-L,0,0,L,W*.70,p[1],p[0],-2);goldNose(c,L*.25,W*.65,p);
 },
 cinder(c,L,W,p,i){
    for(let j=0;j<4;j++){const x=-L*(.17+.23*j);c.fillStyle=['#453842','#67515a','#786364','#9c7365'][j];
        c.beginPath();c.ellipse(x,(i%2?1:-1)*(j%2?2:-2),8+j*1.6,3+j,.1,0,TAU);c.fill();}
    goldNose(c,L*.73,W,p);blade(c,-L*.7,3,.04,23,2.1,p[2],p[1]);
 },
 royal(c,L,W,p,i){
    goldNose(c,L*1.04,W,p);
    for(const side of [-1,1]){
        blade(c,-L*.66,side*2,PI-side*.18,L*.32,2.8,p[1],p[0],side*(i%2?5:8));
        blade(c,-L*.37,side*2,PI-side*.29,L*.25,3.2,p[2],p[1],side*2);
    }ring(c,-L*.15,3,7.7,p[0],1.25);
 }
};
function pathAt(tr,fraction) {
    const d=tr.distance*clamp(fraction);
    const bounced=tr.knot&&d>=tr.prefix, origin=bounced?tr.knot:tr.origin;
    const dx=bounced?tr.endDx:tr.dx,dy=bounced?tr.endDy:tr.dy,distance=bounced?d-tr.prefix:d;
    return {x:origin.x+dx*distance,y:origin.y+dy*distance,angle:Math.atan2(dy,dx),available:distance};
}
function projectile(c,d,s,i,tr,dt,h,k) {
    const life=h.land-h.t,age=dt-life;if(age>.025||dt<0)return;
    const p=d.identities[s.id],o=pathAt(tr,dt/life),power=h.power;
    const alpha=age>0?(1-age/.025)**1.3:1;if(alpha<.02||o.available<1)return;
    let length=42+29*power;
    if(p.bullet==='lance'||p.bullet==='solar'||h.type==='blazeEnd')length*=1.36;
    if(p.bullet==='pellet')length*=.84;
    c.save();c.translate(o.x,o.y);c.rotate(o.angle);c.scale(Math.min(1,o.available/(length*1.24)),1);c.globalAlpha*=alpha;
    k.glow(c,-4,0,12+6*power,'255,206,118',.48);
    bodies[p.bullet](c,length,4.8+power*1.5,p.colors,i);
    c.restore();
}
function muzzle(c,d,s,i,o,u,h) {
    if(u>=.73)return;
    const {bullet,colors}=d.identities[s.id],k=1-u/.73;
    c.save();c.translate(o.x,o.y);c.rotate(Math.atan2(o.dy,o.dx));c.globalAlpha*=k*.89;
    if(['fork','solar','royal'].includes(bullet)){
        for(const side of [-1,1])blade(c,0,0,side*.255,15+19*k,2.3+2*k,colors[side<0?1:2],colors[0],side*3.9);
    }else if(['lance','prism','breaker'].includes(bullet)){
        ring(c,3+11*u,3+u*2,6+u*9,colors[1],1.8*k+.55);
        blade(c,0,0,0,37+25*k,3.9,colors[1],colors[0]);
    }else if(bullet==='pellet'||bullet==='punch'){
        const n=bullet==='pellet'?5:4;
        c.save();c.scale(1.35,.68);star(c,(7+4*k)*h.power,n,colors[1],colors[0],i*.41,.29);c.restore();
    }
    c.restore();
}
global.IvorySkillShots={projectile,muzzle};
})(scope);

// skill-hits
(function(global) {
'use strict';
const {clamp,TAU,ease,wave,noise,stroke,poly,arc,crescent,blade,star,stamp,pop,flecks}=global.IvorySkillArt;
const PI=Math.PI;

function brassSpur(c,z) {
    const {age,i,p,amp}=z,u=age/.18;if(u>=1)return;
    c.save();c.rotate((i-1)*.19);c.globalAlpha*=(1-u)**.76;
    star(c,(14+17*ease(u))*amp,4,p[1],p[0],-.22,.18);
    for(const a of [-.24,PI-.24]){
        const x=Math.cos(a)*(9+u*26),y=Math.sin(a)*(9+u*26);
        blade(c,x,y,a,13*(1-u)+5,2.8*(1-u),p[2],p[0]);
    }c.restore();
}
function shear(c,z) {
    const {age,i,p}=z,u=age/.215;if(u>=1)return;
    const a=i%2?-.83:.71;c.save();c.rotate(a);c.globalAlpha*=Math.min(1,(1-u)*2.2);
    const length=25+ease(u*2.2)*36,space=1+u*12;
    for(const sign of [-1,1]){
        blade(c,sign*space,0,sign<0?PI:0,length*(1-.37*u),6.2*(1-u)+1.1,p[i%2?1:2],p[0],sign*3);
        if(u>.09)blade(c,sign*(space+12),4,sign<0?PI:0,length*.48,1.7,p[2-i%2],null);
    }c.restore();
}
function scrape(c,z) {
    const {age,p,i,groundY}=z,u=age/.25;if(u>=1)return;
    const fade=Math.min(1,(1-u)*2.1);c.save();c.globalAlpha*=fade;
    for(let j=0;j<4;j++) {
        const a=-.09-j*.13+(i%2)*.035;
        blade(c,1,1+j*.9,a,(42+14*j)*(1-.58*u),6-j*.9,p[1+j%2],p[0],-6-j*1.2);
    }
    const radius=(12+51*ease(u))*1.12;
    c.save();c.translate(-4+u*19,groundY-2);crescent(c,radius,-PI*.02,PI*.90,4*(1-u)+.5,p[1],.16);
    crescent(c,radius*.77,PI*.99,PI*.72,2.4*(1-u)+.5,p[0],.19);c.restore();
    for(let j=0;j<4;j++)blade(c,9+j*6+u*13,groundY-2,-.86-j*.11,(16+noise(i+j)*25)*(1-u),2.4,p[1],p[0]);
    c.restore();
}
function pinwheel(c,z) {
    const {age,i,p,amp}=z,u=age/.245;if(u>=1)return;
    c.save();c.globalAlpha*=Math.min(1,(1-u)*1.8);const r=(13+34*ease(u))*amp;
    for(let j=0;j<3;j++){
        const a=i*.59+j*TAU/3+u*2;
        crescent(c,r,a,1.58,7.2*(1-u)+1,p[j%2?1:2],.89);
        crescent(c,r*.94,a+.14,1.24,2.2*(1-u)+.45,p[0],.89);
        blade(c,Math.cos(a+1.55)*r,Math.sin(a+1.55)*r*.89,a+2.5,9+8*(1-u),2.2,p[1],p[0]);
    }c.restore();
}
function rainCrown(c,z) {
    const {age,p,i}=z,u=age/.23;if(u>=1)return;
    c.save();c.globalAlpha*=Math.min(1,(1-u)*2.4);
    for(let j=0;j<5;j++){
        const a=-2.66+j*.50,rad=4+u*14,L=(22+19*noise(i*11+j))*(1-.35*u);
        blade(c,Math.cos(a)*rad,Math.sin(a)*rad,a,L,4.9-j%2,p[j===2?2:1],p[0],(j-2)*3.4);
    }
    for(let j=0;j<3;j++){
        const x=(j-1)*23*(.6+.5*u),fall=-(8+26*j)*(1-u);
        blade(c,x+10,fall-17,1.90,19+6*(1-u),2.9,p[j%2?2:1],p[0]);
    }c.restore();
}
function needleHit(c,z) {
    const {age,p,amp}=z,u=age/.20;if(u>=1)return;
    c.save();c.globalAlpha*=Math.min(1,2*(1-u));
    const r=8+ease(u)*28;
    for(const a of [0,PI])blade(c,Math.cos(a)*8,0,a,(57+24*amp)*(1-.67*u),(4.6-3*u),p[1],p[0]);
    for(const a of [-PI/2,PI/2])blade(c,0,Math.sin(a)*r*.32,a,17*(1-u)+3,2.1,p[2],p[0]);
    arc(c,r,-1.0,.47,p[1],1.4);arc(c,r,PI-1,PI+.47,p[0],1);c.restore();
}
function moonCut(c,z) {
    const {age,p,i}=z,u=age/.22;if(u>=1)return;
    const s=i%2?1:-1;c.save();c.scale(1,s);c.rotate(-.26);c.globalAlpha*=Math.min(1,1.9*(1-u));
    const r=19+ease(u)*29;crescent(c,r,-1.8,3.45,11.5*(1-u)+.5,p[1],.85);
    crescent(c,r+1,-1.65,2.7,2.7*(1-u)+.5,p[0],.85);
    crescent(c,r*.71,.76,2.4,4.1*(1-u),p[2],.9);
    blade(c,-25+u*5,13,-.46,62*(1-u)+10,2,p[0],null);c.restore();
}
function sunburst(c,z) {
    const {age,p,i,amp,d,as,k}=z,u=age/.26;if(u>=1)return;
    c.save();c.globalAlpha*=Math.min(1,(1-u)*2);
    const r=9+ease(u)*35;
    for(let j=0;j<5;j++){
        const a=-2.64+j*.54+.1*(i%3-1);blade(c,Math.cos(a)*r*.42,Math.sin(a)*r*.42,a,(19+11*(j%2))*amp*(1-.54*u),4.7,p[2],p[1],(j-2)*1.7);
    }
    crescent(c,r,-PI+.18,PI-.36,4.6*(1-u)+.6,p[1],.78);
    pop(c,d,as,k,age,0,0,51*amp,.18,i*.91,.88);c.restore();
}
function rapidPop(c,z) {
    const {age,i,p,amp,d,as,k}=z,beat=i%3,life=[.12,.15,.215][beat];if(age>=life)return;
    const dx=[-8,9,0][beat],dy=[4,-6,-1][beat];
    pop(c,d,as,k,age,dx,dy,[56,71,92][beat]*amp,life,i*1.77);
    if(beat===2){const u=age/life;c.save();c.globalAlpha*=wave(u)**.6*.85;
        for(let j=0;j<3;j++)crescent(c,14+29*ease(u),i+j*TAU/3,.72,2.9*(1-u)+.4,p[j]);c.restore();}
}
function verdictHit(c,z) {
    const {age,i,p}=z,u=age/.24;if(u>=1)return;
    c.save();c.globalAlpha*=Math.min(1,(1-u)*2);
    const dist=(i===0?26:14)+ease(u)*20;
    for(const side of [-1,1]){
        c.save();c.scale(side,1);poly(c,[[dist-14,-14],[dist+1,-8],[dist+8,0],[dist,9],[dist-13,14],[dist-5,0]],p[1]);
        stroke(c,dist-10,-11,dist+3,-2,p[0],2.0);c.restore();
    }c.restore();
}
function prismBreak(c,z) {
    const {age,i,p}=z,u=age/.26;if(u>=1)return;
    c.save();c.globalAlpha*=Math.min(1,(1-u)*1.9);
    for(let j=0;j<5;j++){
        const a=(j*TAU/5+i*.43),r=9+ease(u)*(19+11*noise(j+i)),x=Math.cos(a)*r,y=Math.sin(a)*r;
        c.save();c.translate(x,y+u*u*10);c.rotate(a+.28*u);
        const L=8+(j%3)*3.1,W=(3+j%2)*(1-u*.6);
        poly(c,[[-L,0],[-2,-W],[L*.54,0],[-2,W]],p[j%2?1:2]);
        poly(c,[[-L,0],[-2,-W],[L*.5,0]],p[0]);c.restore();
    }c.restore();
}
function feather(c,z) {
    const {age,i,p}=z,u=age/.23;if(u>=1)return;
    c.save();c.globalAlpha*=Math.min(1,(1-u)*2.1);
    for(let j=0;j<4;j++){
        const a=-1.40+j*.54+(i%2)*.33;
        const r=6+u*18;blade(c,Math.cos(a)*r,Math.sin(a)*r,a,(22+9*(j%3))*(1-.47*u),5.5*(1-.58*u),p[j%2?1:2],p[0],-8+j*2);
    }crescent(c,13+17*u,1.97,1.90,3.6*(1-u),p[1],.86);c.restore();
}
function cinder(c,z) {
    const {age,i,p,amp,d,as,k}=z,life=.34,u=age/life;if(u>=1)return;
    c.save();c.globalAlpha*=wave(clamp(u*1.9))*.21+Math.min(1,(1-u)*1.7)*.78;
    for(let j=0;j<4;j++){
        const a=-2.8+j*.89+i*.78,rad=11+24*u,x=Math.cos(a)*rad,y=Math.sin(a)*rad-u*19,r=(5+j%2*3+10*ease(u))*amp;
        const fog=c.createRadialGradient(x-2,y-3,1,x,y,r);
        fog.addColorStop(0,j%2?'#493b45':'#59414a');fog.addColorStop(.62,'rgba(68,58,70,.82)');fog.addColorStop(1,'rgba(70,57,70,0)');
        c.fillStyle=fog;c.fillRect(x-r,y-r,r*2,r*2);
    }c.restore();
    pop(c,d,as,k,age,0,0,53*amp,.17,i*.52,.75);
    c.save();c.globalAlpha*=(1-u)**1.4;for(let j=0;j<3;j++)blade(c,(j-1)*11,-u*28-j*4,-1.3+j*.22,12*(1-u)+3,2.1,p[1],p[0]);c.restore();
}
function royalHit(c,z) {
    const {age,p,i,amp}=z,u=age/.21;if(u>=1)return;
    c.save();c.globalAlpha*=Math.min(1,(1-u)*2.0);
    for(let j=0;j<3;j++){
        const a=i*.69+j*TAU/3,rad=6+u*26;
        blade(c,Math.cos(a)*rad,Math.sin(a)*rad,a,(21+7*(j%2))*amp*(1-.50*u),5*(1-.5*u),p[j%2?1:2],p[0],4);
    }star(c,11*(1-u)+3,4,p[1],p[0],i*.34,.32);c.restore();
}
const impressions={spur:brassSpur,cross:shear,scrape,pinwheel,rain:rainCrown,scope:needleHit,eclipse:moonCut,sun:sunburst,burst:rapidPop,verdict:verdictHit,prism:prismBreak,feather,cinder,reckoning:royalHit};

function hit(c,d,as,s,i,tr,age,w,k) {
    if(age<0||age>.35)return;
    const h=s.hits[i],profile=d.identities[s.id],p=profile.colors;
    c.save();c.translate(tr.end.x,tr.end.y);c.scale(Math.sign(tr.endDx)||1,1);
    const amp=clamp(.70+.32*h.power,.75,1.5);
    impressions[profile.impact](c,{age,i,p,amp,d,as,k,groundY:w.ground-tr.end.y});
    if(['prism','sun','reckoning','burst','feather'].includes(profile.impact))
        flecks(c,age,.235,31*i+s.id.length,profile.impact==='burst'?6:8,39+amp*24,p);
    c.restore();
}
function scope(c,d,as,s,t,w,k,trace) {
    const first=s.hits[0],last=s.hits.at(-1),start=first.t-.62,end=last.land+.25;
    if(t<start||t>end)return;
    const phase=clamp((t-start)/.47),lock=ease(phase),out=clamp((t-last.land)/.25);
    const a=trace(d,s,0,w).end,b=trace(d,s,s.hits.length-1,w).end;
    const shift=ease((t-first.land-.025)/.090),settle=ease((t-first.t+.115)/.093);
    const pointX=a.x+(b.x-a.x)*shift,pointY=a.y+(b.y-a.y)*shift;
    const x=w.targetX+(pointX-w.targetX)*settle,centerY=w.aimY??w.ground-119;
    const y=centerY+(pointY-centerY)*settle;
    const kick=Math.max(...s.hits.map(h=>t>=h.land?clamp(1-(t-h.land)/.10):0));
    const r=69-28*lock+9*kick+23*ease(out),alpha=clamp((t-start)/.075)*(1-out);
    const steel='#9feafa',white='#f1ffff',brass='#ffc867';
    c.save();c.translate(x,y);c.globalAlpha*=alpha;
    const lens=c.createRadialGradient(0,0,r*.33,0,0,r);
    lens.addColorStop(0,'rgba(11,32,44,0)');lens.addColorStop(.82,'rgba(9,33,44,.22)');lens.addColorStop(1,'rgba(13,50,66,.34)');
    c.fillStyle=lens;c.beginPath();c.arc(0,0,r,0,TAU);c.fill();
    arc(c,r,0,TAU,'rgba(12,35,51,.92)',3.7);
    for(let n=0;n<4;n++){
        const q=n*PI/2+.04;arc(c,r,q+.055,q+1.42,steel,1.7);arc(c,r+5,q+.28+(1-lock)*.32,q+.85+(1-lock)*.32,brass,2.6);
        arc(c,r-4,q+.42,q+.86,white,.72);
    }
    c.save();c.rotate((1-lock)*.56+out*.50);
    for(let j=0;j<32;j++){
        const a=j*TAU/32,major=j%4===0,r0=r+(major?2:0),r1=r0+(major?6:2.7);
        stroke(c,Math.cos(a)*r0,Math.sin(a)*r0,Math.cos(a)*r1,Math.sin(a)*r1,major?brass:steel,major?1.55:.9);
    }c.restore();
    for(let n=0;n<4;n++){c.save();c.rotate(n*PI/2);
        const gap=6+(1-lock)*11+out*14;
        stroke(c,gap,0,r*.79,0,'#1d414b',2.5);stroke(c,gap,0,r*.79,0,white,1.15);
        poly(c,[[r+10,-3],[r+4,0],[r+10,3]],brass);
        for(let p=1;p<=3;p++){const tick=r*.23+p*4;stroke(c,tick,-2,tick,1,steel,.75);}c.restore();}
    if(lock>.66){c.fillStyle=kick>.20?'#fffce2':brass;c.fillRect(-1.6,-1.6,3.2,3.2);}
    c.restore();
}
function skull(c,d,as,k,age,x,y,size,life,grand=false) {
    if(age<0||age>=life)return;
    const u=age/life,enter=ease(age/.065),tail=1-ease((u-.67)/.33);
    const rebound=1+.18*Math.sin(clamp(age/.17)*PI)*(1-clamp(age/.17));
    const scale=size*(.71+.29*enter)*rebound;
    c.save();c.translate(x,y-6*ease(u));c.globalAlpha*=enter*tail;
    k.glow(c,0,4,size*.59,'78,31,43',.77);
    k.glow(c,0,0,size*.53,'245,133,43',grand?.47:.29);
    const r=scale*.51;
    for(const side of [-1,1]){
        c.save();c.scale(side,1);crescent(c,r,-.77,1.35,grand?4.0:2.4,'#ffc266',1.02);
        blade(c,r*.72,4,-.66,grand?23:13,2.7,'#c17739','#fff0ae',-2);
        if(grand)blade(c,r*.73,13,-.47,17,2.4,'#ce673c','#ffce77',-4);
        c.restore();
    }
    stamp(c,d,as,k,'deathMark',0,0,scale,scale,0,1);
    if(age<.10){
        const flash=1-age/.1;c.globalAlpha*=flash*.85;
        stroke(c,-r*.65,3,r*.77,1,'#ffe8a4',1.5+1.4*flash);
    }c.restore();
}
function visualEvents(s) {
    if(!s.hits.length)return [];
    const last=s.hits.at(-1),idx=s.hits.length-1;
    const at=(delay,dx,dy,size,life)=>({type:'secondary-pop',t:last.land+delay,dx,dy,size,life,index:idx});
    if(s.id==='finale')return [at(.006,-8,-2,112,.22),at(.092,30,-30,88,.195),at(.182,-27,-41,100,.22)];
    if(s.id==='lastlight')return [at(.012,5,-3,135,.245),at(.102,47,-17,113,.22),at(.199,-32,-28,125,.24)];
    if(s.id==='smoke')return [at(.085,20,-15,105,.22)];
    return [];
}
function overlay(c,d,as,s,t,w,k,trace) {
    if(!s.hits.length)return;
    if(s.id==='gate')scope(c,d,as,s,t,w,k,trace);
    if(s.id==='hold'||s.id==='lastlight'){
        const e=s.hits.at(-1),a=t-e.land;
        if(a>=0&&a<=.64){const v=trace(d,s,s.hits.length-1,w),dir=Math.sign(v.endDx)||1,grand=s.id==='lastlight';
            skull(c,d,as,k,a-(grand?.033:0),v.end.x+dir*(grand?13:6),v.end.y-(grand?105:77),grand?121:86,grand?.57:.43,grand);}
    }
    if(!['finale','lastlight','smoke'].includes(s.id))return;
    const last=s.hits.at(-1);if(t<last.land||t>last.land+.45)return;
    const tr=trace(d,s,s.hits.length-1,w),dir=Math.sign(tr.endDx)||1;
    for(const [i,event] of visualEvents(s).entries()){
        const age=t-event.t;if(age<0||age>=event.life)continue;
        const x=tr.end.x+dir*event.dx,y=tr.end.y+event.dy;pop(c,d,as,k,age,x,y,event.size,event.life,dir*(i*1.30-.26));
    }
}
global.IvorySkillHits={hit,overlay,visualEvents};
})(scope);

// travel
(function(global) {
'use strict';
const {sample,paintActor,clamp}=global.IvoryMotion;
const {TAU,blade,crescent,ease,noise}=global.IvorySkillArt;
const jumpSkills=new Set(['rain','wheel','finale','return','lastlight']);
const dashSkills=new Set(['slide','eclipse','smoke','finale','lastlight','hold']);
const colors={
    sprint:['#b8e9ff','#f6fbef','#e2b682'],
    walk:['#afdcf3','#f3f5df','#ceae7d'],
    skid:['#ffd189','#fff0cb','#d7794a'],
    dash:['#a5a7ee','#ebdfff','#f3b393'],
    soot:['#d0a996','#fee1ac','#a48592']
};
function groundStep(c,age,x,y,dir,color,size) {
    if(age<0||age>.24)return;
    const u=age/.24; c.save();c.translate(x,y);c.scale(-dir,1);c.globalAlpha*=Math.min(1,2.0*(1-u));
    for(let j=0;j<4;j++){
        const x0=4+j*4+u*(11+j*5),y0=-1-j%2*3-Math.sin(Math.PI*u)*(2+j%3*1.8);
        blade(c,x0,y0,-.05-j*.048,(15+j*5)*(1-u*.71)*size,(1.3+1.2*(1-u))*size,color[j%3],j%2?null:color[1],-1-j%2);
    }
    const r=(9+25*ease(u))*size;crescent(c,r,-.18,Math.PI*.9,2.6*(1-u)+.4,color[0],.18);c.restore();
}
function speedCuts(c,s,old,intensity,p,t,ground,glide) {
    const vx=s.x-old.x,vy=s.y-old.y,len=Math.hypot(vx,vy);
    if(len<2)return;
    const dirX=vx/len,dirY=vy/len,angle=Math.atan2(-dirY,-dirX),face=s.face;
    c.save();c.globalAlpha*=intensity;
    for(let j=0;j<3;j++){
        const pulse=.63+.37*Math.sin(t*21+j*2.65)**2,L=Math.min(109,len*(.64+j*.26)+14)*pulse;
        const px=s.x-face*(21+4*j)-dirX*(12+j*8),py=s.y-s.height*(.18+j*.16)-dirY*6+(j-1)*3;
        c.globalAlpha=intensity*(.61-j*.09);
        blade(c,px,py,angle,L,1.7+j*.57,p[j%3],j===0?p[1]:null,(j-1)*3.6);
    }
    if(glide&&s.y>ground-22){
        c.globalAlpha=intensity*.76;
        for(let j=0;j<4;j++) {
            const x=s.x-dirX*(13+j*10),a=angle+(j%2?.12:-.08),y=ground-2-4*noise(j*28+5);
            blade(c,x,y,a,15+(j+1)*8,1.4+j*.17,p[j%3],p[1],1);
        }
    }
    c.restore();
}
function draw(c,d,assets,s,t,w,now) {
    const run=s.id==='move',dash=dashSkills.has(s.id),jump=jumpSkills.has(s.id);
    if(!run&&!dash&&!jump)return;
    const worldDir=Math.sign(w.targetX-w.actorX)||1;
    const moveSpeed=Math.max(0,w.moveSpeed??214),past=lag=>{
        if(!run)return sample(d,s,Math.max(0,t-lag),w);
        const phase=((t-lag)%s.duration+s.duration)%s.duration;
        return sample(d,s,phase,{...w,actorX:w.actorX-worldDir*lag*moveSpeed});
    };
    const history=past(.105);
    const displacement=Math.hypot(now.x-history.x,now.y-history.y);
    const intensity=run?clamp(moveSpeed/205):clamp((displacement-6)/(dash?47:37));
    const theme=run?'sprint':s.id==='slide'?'skid':s.id==='smoke'?'soot':(s.id==='eclipse'||s.id==='finale'||s.id==='lastlight')?'dash':'walk';
    const color=colors[theme],skid=s.id==='slide';
    if(intensity>.012){
        const taps=run?[[.183,.32],[.087,.50]]:dash?[[.155,.20],[.093,.32],[.045,.39]]:[[.113,.21],[.058,.31]];
        for(const [lag,weight] of taps) {
            const prev=past(lag),dist=Math.hypot(prev.x-now.x,prev.y-now.y);
            if(dist<3.5)continue;
            paintActor(c,d,assets,prev,Math.min(1,dist/20)*intensity*weight,theme);
        }
        speedCuts(c,now,history,intensity,color,t,w.ground,run||skid);
    }
    if(run&&moveSpeed>0){
        for(const plant of [.112,.352]){
            const age=(t-plant+s.duration)%s.duration;
            groundStep(c,age,now.x-worldDir*(moveSpeed*age+10),w.ground,worldDir,color,.88);
        }
    }else if(skid&&intensity>.13&&now.y>w.ground-29){
        const dir=Math.sign(now.x-history.x)||worldDir;
        const age=(t+.015)%.155;
        c.save();c.globalAlpha*=intensity;groundStep(c,age,now.x-dir*(11+age*144),w.ground,dir,color,1.29);c.restore();
    }
}
global.IvoryTravel={draw};
})(scope);

// throw
(function (global) {
'use strict';
const {clamp,smooth,TAU}=global.IvoryMotion;

function shard(ctx,x,y,angle,length,width,color,alpha) {
    if (alpha < .015 || length < .25) return;
    ctx.save(); ctx.globalAlpha*=Math.min(1,alpha);
    ctx.translate(x,y); ctx.rotate(angle); ctx.fillStyle=color;
    ctx.beginPath(); ctx.moveTo(-.65*length,0); ctx.lineTo(0,-width/2);
    ctx.lineTo(.35*length,0); ctx.lineTo(-.06*length,width/2); ctx.closePath(); ctx.fill(); ctx.restore();
}

function accent(ctx,data,assets,kit,index,angle,width,height,alpha) {
    const tex=data.painted.frames['throw'+index];
    kit.coated(ctx,assets,tex,0,0,angle,width/tex.cell[0],height/tex.cell[1],alpha);
}

function airborne(f,t) {
    const since=t-f.start, remaining=f.end-t;
    let strength=f.launchPose===false?smooth(clamp(since/.033)):smooth(clamp((since-.019)/.052));
    if(f.catchPose)strength*=smooth(clamp((remaining-.006)/.065));
    for(const at of f.catches||[]) {
        strength*=smooth(clamp((Math.abs(t-at)-.025)/.070));
    }
    if(f.align)strength*=1-.47*smooth(clamp((t-f.align[0]+.22)/.17));
    return strength;
}

function flightLight(ctx,data,assets,kit,f,state,t,index,strength) {
    const rect=data.painted.frames.prop.rect, length=state.scale*rect[2];
    const age=t-f.start, turn=f.spin, cold=f.id==='low'||f.id==='east';
    const curl=state.rot + turn*(age*2.7+index*.46);
    const pulse=Math.pow(.5+.5*Math.cos(age*14.6+index*1.59),3);
    const cast=1-smooth(clamp((age-.055)/.24));
    const diameter=length*(1.85+.19*cast+.12*pulse);
    const light=strength*(.86+.14*pulse)*(1-.31*state.lock);
    // The center, rotation and all spark offsets are in the airborne prop's local space.
    accent(ctx,data,assets,kit,cold?2:1,curl,diameter,diameter*(.73+.11*pulse),light);
    accent(ctx,data,assets,kit,cold?0:2,curl+Math.PI*.91,diameter*.86,diameter*.61,.82*light);
    accent(ctx,data,assets,kit,3,curl+turn*.57,diameter*.79,diameter*.47,(.26+.48*pulse+.21*cast)*light);
    const hue=cold?'#b7e6ff':'#ffcd68',other=cold?'#ffd174':'#c6eaff';
    for(let i=0;i<7;i++){
        const phase=(age*(1.55+(i%3)*.21)+i*.381+index*.17)%1;
        const alpha=Math.sin(Math.PI*phase)**1.3*light;
        const a=curl+turn*(phase*2.4+i*TAU/7),r=length*(.52+.21*phase+(i%2)*.06);
        const x=Math.cos(a)*r,y=Math.sin(a)*r*.81;
        shard(ctx,x,y,a+turn*1.30,(4+5*(i%3)/2+5*cast)*(.45+.55*alpha),1.15+1.50*alpha,i%4===0?other:i%3?hue:'#fffce0',alpha);
    }
}

function draw(ctx,data,assets,skill,t,w,kit,flight,showGun=true) {
    const tex=data.painted.frames.prop;
    for(const [index,f] of skill.flights.entries()) {
        if(t<f.start || t>=f.end)continue;
        const state=flight(data,skill,f,t,w),power=airborne(f,t);
        ctx.save();ctx.translate(state.x,state.y);ctx.scale(state.dir,1);
        if(power>.01)flightLight(ctx,data,assets,kit,f,state,t,index,power);
        if(showGun)kit.coated(ctx,assets,tex,0,0,state.rot,state.scale,state.scale,1);
        const flash=clamp((Math.cos((t-f.start)*18.3+index*.89)-.52)/.48)*power*(1-state.lock*.75);
        if(flash>.025){
            const x=(state.tip.x-state.x)*state.dir,y=state.tip.y-state.y;
            shard(ctx,x,y,state.rot-.55,7+14*flash,1.9,'#fffbe1',flash);
            shard(ctx,x,y,state.rot+1.03,4+8*flash,1.35,'#f5faff',flash);
        }
        ctx.restore();
    }
}
global.IvoryThrow={draw,airborne};
})(scope);


// sequence
(function(global){
'use strict';
const {sample,point,clamp,lerp,smooth,TAU}=global.IvoryMotion;
const direction=w=>Math.sign(w.targetX-w.actorX)||1;
const noise=i=>{const v=Math.sin(i*735.31+.71)*34753.23;return v-Math.floor(v);};
function palm(d,s,t,w){
 const pose=sample(d,s,t,w),uv=d.anchors.palm[pose.key];
 if(uv)return point(pose,...uv);
 const first=pose.weapon[0];return first?first.base:point(pose,.77,.35);
}
function flight(d,s,f,t,w){
 const nearest=s.hits.filter(h=>h.emitter===f.id).reduce((a,h)=>!a||Math.abs(h.t-t)<Math.abs(a.t-t)?h:a,null);
 let motion=t;
 if(nearest){const age=t-nearest.t;if(age>0&&age<.115)motion-=Math.min(age,.042)*(1-smooth(clamp((age-.042)/.073)));}
 const u=clamp((motion-f.start)/(f.end-f.start)),keys=f.keys,dir=direction(w);
 let i=0;while(i+1<keys.length-1&&keys[i+1][0]<=u)i++;
 const a=keys[i],b=keys[i+1],p=keys[Math.max(0,i-1)],n=keys[Math.min(keys.length-1,i+2)],du=b[0]-a[0],v=clamp((u-a[0])/du),v2=v*v,v3=v2*v;
 const coord=k=>(2*v3-3*v2+1)*a[k]+(v3-2*v2+v)*(b[k]-p[k])*du/(b[0]-p[0]||1)+(-2*v3+3*v2)*b[k]+(v3-v2)*(n[k]-a[k])*du/(n[0]-a[0]||1);
 let x=lerp(w.actorX,w.targetX,coord(1)),y=w.ground-coord(2);
 if(f.launchPose!==false&&u<.19){const palm0=palm(d,s,f.start,w),k=smooth(u/.19);x=lerp(palm0.x,x,k);y=lerp(palm0.y,y,k);}
 if(f.catchPose&&u>.80){const hand=palm(d,s,f.end-.015,w),k=smooth((u-.80)/.2);x=lerp(x,hand.x,k);y=lerp(y,hand.y,k);}
 for(const at of f.catches||[]){const age=t-at;if(age<-.16||age>.17)continue;
  const k=age<0?smooth(1+age/.16):1-smooth(clamp((age-.042)/.128));
  const hand=palm(d,s,t,w);x=lerp(x,hand.x,k);y=lerp(y,hand.y,k);}
 if(f.align&&t>=f.align[0]-.37){
  const i=s.hits.findIndex(h=>h.t===f.align[0]),h=s.hits[i],shot=global.IvoryFX.trace(d,s,i,w);
  const k=smooth(clamp((t-h.t+.37)/.26)),distance=shot.distance*f.align[1];
  x=lerp(x,shot.origin.x+shot.dx*distance,k);y=lerp(y,shot.origin.y+shot.dy*distance,k);
 }
 const g=d.painted.frames.prop,r=g.rect,m=d.anchors.prop,scale=(f.id==='returning'?71:52)/r[2],offX=(m.tip[0]-m.pivot[0])*r[2],offY=(m.tip[1]-m.pivot[1])*r[3];
 const barrel=Math.atan2((m.tip[1]-m.base[1])*r[3],(m.tip[0]-m.base[0])*r[2]);
 const spin=(u*TAU*(f.end-f.start)*1.68+(f.spin<0?.46:-.3))*f.spin;
 let rot=spin,lock=0;
 if(nearest){
  const e=t-nearest.t;lock=e<0?smooth(clamp(1+e/.14)):1-smooth(clamp((e-.052)/.11));
  const targetAngle=Math.atan2((w.aimY??(w.ground-(nearest.aimY||118)))-y,(w.targetX-x)*dir);
  const wanted=targetAngle-barrel;
  rot=spin+Math.atan2(Math.sin(wanted-spin),Math.cos(wanted-spin))*lock;
 }
 const cs=Math.cos(rot),sn=Math.sin(rot);
 return {x,y,rot,dir,scale,lock,tip:{x:x+dir*(offX*cs-offY*sn)*scale,y:y+(offX*sn+offY*cs)*scale,dx:dir*Math.cos(rot+barrel),dy:Math.sin(rot+barrel)}};
}
function socket(d,s,id,t,w){return flight(d,s,s.flights.find(f=>f.id===id),t,w).tip;}
function dust(c,s,t,w,k){
 if(!s.smoke)return;const [start,stop]=s.smoke,dir=direction(w);
 for(let i=0;i<18;i++){
  const birth=lerp(start,stop,i/18),age=t-birth;if(age<0||age>.39)continue;
  const u=age/.39,dist=lerp(.03,1.31,i/18),x=lerp(w.actorX,w.targetX,dist)-dir*(17+age*95),y=w.ground-7-Math.sin(Math.PI*u)*(6+noise(i)*19);
  c.save();c.translate(x,y);c.scale(1,.44);k.glow(c,0,0,14+28*u,'111,98,97',(.37+.11*noise(i+6))*(1-u));c.restore();
  if(i%3===0)k.line(c,x-dir*19,y+5,x+dir*19*(1-u),y+2,'#d1af82',1.3,(1-u)*.48);
 }
}
function addLayer(c,d,as,s,t,w,layer,k){
 if(!s.hits.length)return;
 if((!layer||layer==='tracer')&&s.flights)global.IvoryThrow.draw(c,d,as,s,t,w,k,flight);
 if(s.lock&&(!layer||layer==='impact')){
  const age=t-s.lock.strike;if(age>=0&&age<.19){
   const dir=direction(w),x=w.targetX-dir*52,y=w.ground-95,u=age/.19;
   c.save();c.translate(x,y);c.scale(dir,1);c.rotate(-.46);c.globalAlpha=(1-u)*.86;
   c.fillStyle='#fff3c3';c.beginPath();c.moveTo(-113,23);c.quadraticCurveTo(-26,23,11,-22);c.quadraticCurveTo(-19,13,-113,23);c.fill();c.restore();
   k.hotChips(c,x,y,age,-.46,1.05,761,15);
  }
 }
 if(!layer||layer==='impact')for(const f of s.flights||[]){
  if(!f.align)continue;const h=s.hits.find(h=>h.t===f.align[0]);
  const dt=t-(h.t+(h.land-h.t)*f.align[1]);if(dt<0||dt>.30)continue;
  const o=flight(d,s,f,h.t,w);const u=dt/.30,size=f.id==='returning'?155:85;
  k.cel(c,d,as,'heavy',u,o.x,o.y,f.spin<0?.21:-.1,size,clamp(1-u*.35));k.hotChips(c,o.x,o.y,dt,f.spin*.21,1.05,18+f.id.length,16);
 }
}
function impactAccent(c,d,as,h,tr,age,k){
 const heavy=['breaker','lineup','blazeEnd'].includes(h.type);
 if(!heavy||age<0||age>.36)return;
 const u=age/.36,x=tr.end.x,y=tr.end.y,dir=Math.sign(tr.dx)||1;
 const size=h.type==='blazeEnd'?285:h.type==='lineup'?182:154;
 const angle=dir<0?Math.PI-tr.angle*.35:tr.angle*.35;
 k.cel(c,d,as,'heavy',Math.min(.999,u*.98+.012),x,y,angle,size,1,1);
 if(age<.065){const fl=1-age/.065;k.line(c,x-dir*size*.35,y+1,x+dir*size*.52,y-1,'#fffbd6',1+fl*2,.83*fl);}
 if(h.type==='blazeEnd'){
  const beam=clamp(1-age/.23);for(let i=0;i<8;i++){
   const a=(noise(i+91)-.5)*1.36+(dir<0?Math.PI:0),L=(100+noise(i+11)*195)*(.57+u*.65);
   k.line(c,x+Math.cos(a)*L*.14,y+Math.sin(a)*L*.14,x+Math.cos(a)*L,y+Math.sin(a)*L,i%3?'#ffc453':'#fffbe5',i%3?1.8:3.2,beam*(.47+.35*noise(i+40)));
  }
 }
}
function cueSheet(d,s,w){
 const items=[],target={x:w.targetX-direction(w)*52,y:w.ground-95};
 const put=(t,type,point,prop=null)=>items.push({t,type,point:{x:point.x,y:point.y},prop});
 if(s.lock){put(s.lock.strike,'hold-start',target);put(s.lock.end,'hold-end',target);}
 for(const [i,h] of s.hits.entries()){
  const shot=global.IvoryFX.trace(d,s,i,w);
  if(shot.knot)put(h.t+(h.land-h.t)*shot.prefix/shot.distance,'ground-bounce',shot.knot);
 }
 for(const f of s.flights||[]){
  put(f.start,f.launchPose===false?'incoming':'throw',flight(d,s,f,f.start,w),f.id);
  for(const t of f.catches||[])put(t,'catch',flight(d,s,f,t,w),f.id);
  if(f.catchPose)put(f.end,'catch',flight(d,s,f,f.end,w),f.id);
  if(f.align){const h=s.hits.find(h=>h.t===f.align[0]);put(h.t+(h.land-h.t)*f.align[1],f.id==='returning'?'finisher-intercept':'chain-impact',flight(d,s,f,h.t,w),f.id);}
 }
 return items.sort((a,b)=>a.t-b.t);
}
global.IvorySequence={socket,flight,addLayer,impactAccent,dust,cueSheet};
})(scope);


// effects
(function(global){
'use strict';
const {sample,clamp,lerp,TAU}=global.IvoryMotion;
const noise=n=>{const x=Math.sin(n*127.15+39.2)*41983.71;return x-Math.floor(x)};
function glow(c,x,y,r,rgb,alpha){if(r<.2||alpha<=.002)return;const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+rgb+','+clamp(alpha)+')');g.addColorStop(.29,'rgba('+rgb+','+clamp(alpha*.43)+')');g.addColorStop(1,'rgba('+rgb+',0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);}
const styles={
 tap:{size:83,tracer:0,tail:91,thick:3.8,impact:92},alternate:{size:92,tracer:1,tail:130,thick:4.9,impact:100},
 skim:{size:100,tracer:2,tail:155,thick:4.3,impact:100},turn:{size:103,tracer:1,tail:125,thick:5.0,impact:107},
 dive:{size:99,tracer:3,tail:146,thick:4.3,impact:105},pierce:{size:134,tracer:4,tail:310,thick:7.8,impact:130},
 reverse:{size:106,tracer:2,tail:165,thick:5.1,impact:108},volley:{size:113,tracer:1,tail:175,thick:5.6,impact:116},
 crossFinish:{size:124,tracer:2,tail:239,thick:6.4,impact:123},last:{size:155,tracer:4,tail:420,thick:8.8,impact:145},
 pressure:{size:86,tracer:1,tail:132,thick:3.8,impact:88},rebound:{size:90,tracer:2,tail:165,thick:4.9,impact:108},
 hawkRound:{size:76,tracer:0,tail:145,thick:3.7,impact:85},breaker:{size:140,tracer:4,tail:294,thick:6.4,impact:132},
 lineup:{size:147,tracer:4,tail:390,thick:6.8,impact:142},blazeEnd:{size:167,tracer:2,tail:470,thick:8.5,impact:152}
};
function coated(c,as,f,x,y,angle,scaleX,scaleY,alpha,blend='source-over'){
 if(!f||alpha<.002)return;const r=f.rect;c.save();c.translate(x,y);c.rotate(angle);c.scale(scaleX,scaleY);c.globalAlpha*=Math.min(1,alpha);c.globalCompositeOperation=blend;
 c.drawImage(as[f.page],...r,-f.anchor[0],-f.anchor[1],r[2],r[3]);c.restore();
}
function cel(c,d,as,name,u,x,y,angle,size,alpha,stretch=1){
 if(u<0||u>=1||alpha<.002)return;const cuts=name==='muzzle'?[0,.09,.25,.44,.66,.84,1]:[0,.10,.25,.43,.67,.86,1];
 let i=0;while(i<5&&u>=cuts[i+1])i++;
 const a=clamp((u-cuts[i])/(cuts[i+1]-cuts[i])),cross=clamp((a-.75)/.25),fade=i===5?1-a:1;
 const draw=(n,k)=>{const f=d.painted.frames[name+n],scale=size/f.cell[0];coated(c,as,f,x,y,angle,scale,scale*stretch,alpha*k);};
 draw(i,fade*(i<5?1-cross*.75:1));if(cross>0&&i<5)draw(i+1,cross);
}
function native(c,d,as,id,u,x,y,size,angle,alpha){
 if(u<0||u>=1||alpha<=.002)return;const n={'muzzle-embers':8,'impact-spatter':15,'tracer-flecks':10}[id];
 const f=d.art.native[id+'/'+String(Math.min(n-1,Math.floor(u*n))).padStart(3,'0')];if(!f)return;
 c.save();c.translate(x,y);c.rotate(angle);c.scale(size/224,size/224);const r=f.rect;c.globalCompositeOperation='lighter';c.globalAlpha*=alpha;c.drawImage(as[f.page],...r,f.offset[0],f.offset[1],r[2],r[3]);c.restore();
}
function silhouetteHit(mask,w,x,y){
 const height=189,width=height*mask.aspect;
 const fx=(x-w.targetX)*(w.targetX<w.actorX?-1:1)/width+.5,fy=(y-(w.ground-7-height))/height;
 if(fx<0||fx>=1||fy<0||fy>=1)return false;
 return mask.rows[Math.floor(fy*mask.height)][Math.floor(fx*mask.width)]==='1';
}
const traceCache=new WeakMap();
function trace(d,skill,index,w){
 let map=traceCache.get(skill);if(!map){map=new Map();traceCache.set(skill,map);}
 const key=[index,w.actorX,w.targetX,w.ground,w.coreOffset,w.aimY,w.fieldHits?.[index]?.x,w.fieldHits?.[index]?.y,w.fieldHits?.[index]?.hit].join('|');if(map.has(key))return map.get(key);
 const cue=skill.hits[index],pose=sample(d,skill,cue.t,w),socket=cue.emitter?global.IvorySequence.socket(d,skill,cue.emitter,cue.t,w):pose.weapon[cue.hand];
 if(!socket)throw Error('Missing drawing socket '+skill.id+' '+index+' '+pose.key+' '+cue.hand);
 const origin={x:socket.x,y:socket.y},dx=socket.dx,dy=socket.dy,angle=Math.atan2(dy,dx),mask=d.sockets.trainingMask;
 let ray=origin,vx=dx,vy=dy,knot=null,prefix=0;
 if(cue.route==='bank'&&dy>.08){
  prefix=(w.ground-2-origin.y)/dy;
  if(prefix>0){knot={x:origin.x+dx*prefix,y:origin.y+dy*prefix};ray=knot;
   const nx=w.targetX-knot.x,ny=w.ground-118-knot.y,n=Math.hypot(nx,ny)||1;vx=nx/n;vy=ny/n;}
  else prefix=0;
 }
 if(Number.isFinite(w.aimY)){
  // A live opponent supplies an aim point in the same coordinates as the muzzle.
  // Keep the approved first leg of a ricochet before redirecting the rebound.
  const point=w.fieldHits?.[index],hit=!w.fieldHits||Boolean(point?.hit);
  const end={x:point?.x??w.targetX,y:(point?.y??w.aimY)-(hit?0:42)},length=Math.hypot(end.x-ray.x,end.y-ray.y)||1;
  const endDx=(end.x-ray.x)/length,endDy=(end.y-ray.y)/length;
  const firstX=knot?dx:endDx,firstY=knot?dy:endDy;
  const result={origin,dx:firstX,dy:firstY,angle:Math.atan2(firstY,firstX),distance:prefix+length,
   hit,ground:false,pose:pose.key,hand:cue.hand,end,knot,prefix,endDx,endDy,emitter:cue.emitter||'hand'};
  if(map.size>=256)map.clear();map.set(key,result);return result;
 }
 let length=0,hit=false,ground=false;
 const start=Math.max(4,(Math.abs(w.targetX-ray.x)-125)/Math.max(.02,Math.abs(vx)));
 for(let r=start;r<1300&&r<=start+580;r+=1.1){const x=ray.x+vx*r,y=ray.y+vy*r;if(silhouetteHit(mask,w,x,y)){length=r;hit=true;break;}}
 if(!hit){const far=(w.ground-ray.y)/vy;if(vy>.08&&far>6&&far<830){length=far;ground=true;}else length=clamp(Math.abs((w.targetX-ray.x)/(Math.abs(vx)>.12?vx:.12)),95,780);}
 const result={origin,dx,dy,angle,distance:prefix+length,hit,ground,pose:pose.key,hand:cue.hand,end:{x:ray.x+vx*length,y:ray.y+vy*length},knot,prefix,endDx:vx,endDy:vy,emitter:cue.emitter||'hand'};
 if(map.size>512)map.clear();map.set(key,result);return result;
}
function line(c,x0,y0,x1,y1,color,width,alpha){if(alpha<=.003||width<=.04)return;c.save();c.globalAlpha*=clamp(alpha);c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke();c.restore();}
function tracer(c,d,as,idx,x0,y0,x1,y1,thickness,opacity){
 const dx=x1-x0,dy=y1-y0,len=Math.hypot(dx,dy);if(len<1||opacity<.003)return;const f=d.painted.frames['tracer'+idx],r=f.rect;
 coated(c,as,f,x0,y0,Math.atan2(dy,dx),len/r[2],thickness/r[3],opacity);
}
function needle(c,x,y,angle,length,width,color,opacity){
 c.save();c.globalAlpha*=clamp(opacity);c.translate(x,y);c.rotate(angle);c.fillStyle=color;c.beginPath();c.moveTo(-length*.65,0);c.lineTo(0,-width*.55);c.lineTo(length*.35,0);c.lineTo(0,width*.55);c.closePath();c.fill();c.restore();
}
function hotChips(c,x,y,t,axis,force,seed,count){
 const colors=['#fff6ad','#ffbd41','#ff792b','#ce491d'];
 for(let j=0;j<count;j++){const a=axis+(noise(j+seed)-.5)*3.85+(j%6===0?Math.PI:0),v=(49+noise(seed+61+j)*209)*force,life=.115+noise(j*5+seed+22)*.27;
 const dt=t-(j%3)*.008;if(dt<0||dt>life)continue;const u=dt/life,px=x+Math.cos(a)*v*dt*(1-.48*u),py=y+Math.sin(a)*v*dt*(1-.48*u)+115*dt*dt;
 needle(c,px,py,a+u*.28,(3+noise(j+120)*7)*(1-u*.6)*force,1.1+noise(seed+j+7)*1.6,colors[j%4],Math.pow(1-u,.8));}
}
function hotRays(c,x,y,phase,angle,force,index){
 if(phase<0||phase>.14)return;const u=phase/.14;
 for(let j=0;j<7;j++){const a=angle+(noise(j+index)-.5)*4.1,l=(12+noise(j+index+43)*32)*force*(.75+.35*u);
 const m=2+u*l*.60;line(c,x+Math.cos(a)*m,y+Math.sin(a)*m,x+Math.cos(a)*l,y+Math.sin(a)*l,j%2?'#ffb43a':'#fff3a3',Math.max(.4,(2.2-u*1.6)*force),1-u);}
}
function tail(c,d,as,h,tr,phase,age,style,idx){
 const total=tr.distance,deep=['last','pierce','crossFinish','breaker','lineup','blazeEnd'].includes(h.type);
 const beyond=deep?Math.min(265,95*h.power):0;
 const head=phase<=1?total*phase:total+Math.min(1,(phase-1)*.59)*beyond;
 const maxLength=style.tail*(.86+.16*h.power),lo=Math.max(0,head-maxLength),o=tr.origin;
 const fade=age<0?1:Math.max(0,1-age/(deep?.16:.085));if(fade<=0)return;
 if(tr.knot){
  const segments=[[o,tr.dx,tr.dy,0,tr.prefix],[tr.knot,tr.endDx,tr.endDy,tr.prefix,total]];
  for(const [start,dx,dy,at,limit] of segments){const a=Math.max(at,lo),b=Math.min(limit,head);if(b<=a)continue;
   const ax=start.x+dx*(a-at),ay=start.y+dy*(a-at),bx=start.x+dx*(b-at),by=start.y+dy*(b-at);
   tracer(c,d,as,style.tracer,ax,ay,bx,by,style.thick,fade);line(c,ax,ay,bx,by,'#fff4c1',1,fade*.85);}
  return;
 }
 const point=(r,off=0)=>({x:o.x+tr.dx*r-tr.dy*off,y:o.y+tr.dy*r+tr.dx*off});
 const from=point(lo),end=point(head);
 tracer(c,d,as,style.tracer,from.x,from.y,end.x,end.y,style.thick*Math.sqrt(h.power),fade);
 line(c,from.x,from.y,end.x,end.y,'#fff3bf',deep?1.15:.65,fade*.73);
 if(deep&&phase>.46){const nose=point(head),r=point(Math.min(head,4));line(c,r.x,r.y,nose.x,nose.y,'#ff9c24',deep?3.2:1.8,.40*fade);line(c,r.x,r.y,nose.x,nose.y,'#fff5c7',1.2,.85*fade);}
 if(['skim','turn','reverse','volley','last','pierce'].includes(h.type)){
  for(let j=0;j<(deep?4:2);j++){const off=(j%2?-1:1)*(2.2+j*2.15),backLen=(.30+noise(idx+j+17)*.46)*maxLength;
   const ep=point(Math.max(0,head-10-j*9),off);const lp=point(Math.max(0,head-backLen-16-j*9),off);
   tracer(c,d,as,j%2?5:0,lp.x,lp.y,ep.x,ep.y,1.1+j*.31,fade*(.73-j*.09));}}
}
function renderShot(c,d,as,skill,i,t,w,current,layer){
 const h=skill.hits[i],dt=t-h.t,age=t-h.land;if(dt<0||age>.53)return;
 const tr=trace(d,skill,i,w),style=styles[h.type],deep=h.power>1.35;
 const muzzleLife=deep?.139:.099;
 if((!layer||layer==='muzzle')&&dt<muzzleLife&&(h.emitter||(current.key===tr.pose&&current.weapon[h.hand]))){
  const o=h.emitter?global.IvorySequence.socket(d,skill,h.emitter,t,w):current.weapon[h.hand],angle=Math.atan2(o.dy,o.dx),u=dt/muzzleLife;
  glow(c,o.x,o.y,style.size*.37*(1+.3*u),'255,156,35',(1-u)*.48);
  cel(c,d,as,'muzzle',Math.min(.993,u+.055*(1-u)),o.x,o.y,angle,style.size*(.84+.22*h.power),1,1);
  native(c,d,as,'muzzle-embers',u,o.x,o.y,deep?115:70,angle,.69);
  global.IvorySkillShots.muzzle(c,d,skill,i,o,u,h);
  if(u<.44)needle(c,o.x+o.dx*3,o.y+o.dy*3,angle,10*h.power,3.0,'#fff9ce',.91*(1-u));
 }
 const travel=Math.max(.02,h.land-h.t);
 if(!layer||layer==='tracer'){
  if(age<(deep?.16:.085))tail(c,d,as,h,tr,Math.max(0,dt/travel),age,style,i);
  global.IvorySkillShots.projectile(c,d,skill,i,tr,dt,h,kit);
 }
 if((!layer||layer==='tracer')&&skill.id==='lastlight'&&(h.emitter||h.type==='reverse')&&age>=.012&&age<.235){
  const u=(age-.012)/.223,o=tr.origin,r=tr.distance*(.025+.32*u),x=o.x+tr.dx*r,y=o.y+tr.dy*r;
  const alpha=.68*(1-u)*(1-u);
  line(c,x,y,tr.end.x,tr.end.y,'#ffad3f',1.8,alpha);
  line(c,x,y,tr.end.x,tr.end.y,'#fff1b0',.68,alpha);
 }
 if((!layer||layer==='tracer')&&deep&&dt<travel+.055){
  const u=Math.min(1,dt/travel),r=tr.distance*u;
  native(c,d,as,'tracer-flecks',dt/(travel+.055),tr.origin.x+tr.dx*r,tr.origin.y+tr.dy*r,64,tr.angle,.74);
 }
 if(tr.knot&&(!layer||layer==='impact')){
  const bounce=dt-travel*tr.prefix/tr.distance;if(bounce>=0&&bounce<.22){
   cel(c,d,as,'impact',bounce/.22,tr.knot.x,tr.knot.y,-1.04,86,1,.72);
   hotChips(c,tr.knot.x,tr.knot.y,bounce,-1.09,1.12,133,15);}
 }
 if((layer&&layer!=='impact')||age<0||(!tr.hit&&!tr.ground))return;
 const lifetime=deep?.45:.30,u=age/lifetime,x=tr.end.x,y=tr.end.y;
 c.save();c.globalAlpha*=d.identities[skill.id].baseImpact;
 if(u<1){const impactSize=style.impact*(.8+.24*h.power),a=tr.angle*.34;
  glow(c,x,y,impactSize*(.39+.12*u),'255,134,43',.61*Math.pow(1-u,1.7));
  cel(c,d,as,'impact',.11+.89*u,x,y,tr.dx<0?Math.PI-a:a,impactSize*(tr.ground?.72:1),1);
  native(c,d,as,'impact-spatter',u,x,y,impactSize*1.25,tr.angle,.83);hotRays(c,x,y,age,tr.angle,h.power,i*31);}
 hotChips(c,x,y,age,tr.angle,h.power,i*31+skill.id.length,deep?31:15);
 c.restore();
 global.IvorySequence.impactAccent(c,d,as,h,tr,age,kit);
 if(age<.058){
  const f=1-age/.058;
  glow(c,x,y,6+9*f,'255,236,177',f*.95);
  needle(c,x,y,tr.angle,9+9*f,2+4*f,'#fff9e0',f);
 }
 global.IvorySkillHits.hit(c,d,as,skill,i,tr,age,w,kit);
}
function back(c,d,as,skill,t,w,s){
 global.IvoryTravel.draw(c,d,as,skill,t,w,s);
 global.IvorySequence.dust(c,skill,t,w,kit);
 if(!skill.fx.length)return;const sign=s.face;
 const bodyTime=t*(skill.motionRate||1);let groundStrength=0;if(skill.id==='slide')groundStrength=clamp(1-Math.abs(bodyTime-.69)/.56);
 if(skill.id==='wheel'||skill.id==='rain')groundStrength=clamp(1-Math.abs(bodyTime-(skill.id==='rain'?1.62:1.21))/.37);
 if(skill.id==='eclipse'||skill.id==='finale')groundStrength=Math.max(0,Math.sin(t*7.3))*.43*clamp(Math.abs(s.bend)/5);
 if(groundStrength>.01){for(let i=0;i<11;i++){const q=(t*(.9+noise(i+1)*.36)+i*.159)%1,x=s.x-sign*(q*119+2),y=w.ground-3-Math.sin(q*Math.PI)*(3+noise(i+33)*14);
  c.save();c.globalAlpha*=Math.sin(q*Math.PI)*groundStrength*.20;c.fillStyle=i%3?'#ad9986':'#e8c69a';c.beginPath();c.ellipse(x,y,3+q*13,1.5+q*5,-.13,0,TAU);c.fill();c.restore();}}
}
const kit={coated,cel,native,tracer,line,glow,hotChips,hotRays};
function front(c,d,as,skill,t,w,s,layer){
 global.IvorySequence.addLayer(c,d,as,skill,t,w,layer,kit);
 for(let i=0;i<skill.hits.length;i++)renderShot(c,d,as,skill,i,t,w,s,layer);
 if(!layer||layer==='impact')global.IvorySkillHits.overlay(c,d,as,skill,t,w,kit,trace);
}
function throwLight(c,d,as,s,t,w){if(s.flights)global.IvoryThrow.draw(c,d,as,s,t,w,kit,global.IvorySequence.flight,false);}
function fieldImpact(c,d,as,skill,index,at,point,w){
 const tr=trace(d,skill,index,w),age=at-skill.hits[index].land;
 if(age<-.001||age>.47)return;
 const dt=Math.max(0,age),size=styles[skill.hits[index].type].impact;
 c.save();c.translate(point.x-tr.end.x,point.y-tr.end.y);
 if(dt<.26)cel(c,d,as,'impact',.12+.88*dt/.26,tr.end.x,tr.end.y,tr.angle,size*.75,1);
 global.IvorySkillHits.hit(c,d,as,skill,index,tr,dt,w,kit);c.restore();
}
global.IvoryFX={front,back,glow,trace,styles,throwLight,fieldImpact};
})(scope);

// ranger
(function(global){
'use strict';
const {sample,paintActor,clamp,lerp,contacts,TAU}=global.IvoryMotion;
const FX=global.IvoryFX;
function create(data,assets){
 const roster=[...data.combat.skills,...data.combat.utilities],byID=Object.fromEntries(roster.map(s=>[s.id,s]));
 function impact(skill,t,w){
  let recoil=0,lift=0,shake=0,white=0;
  for(let i=0;i<skill.hits.length;i++){
   const h=skill.hits[i],age=t-h.land;if(age<0||age>.38)continue;
   const tr=FX.trace(data,skill,i,w);if(!tr.hit)continue;
   const v=Math.exp(-14*age)*h.power,step=Math.min(1,age/.027),a=Math.sin(step*Math.PI/2)*v;
   recoil+=tr.endDx*a;lift+=a;shake+=Math.sin(age*91+.30)*v*tr.endDx;
   white=Math.max(white,clamp((1-age/(h.power>1.6?.077:.041))*h.power));
  }
  return {recoil:clamp(recoil,-2.2,2.2),lift:Math.min(2.3,lift),shake:clamp(shake,-1.8,1.8),white};
 }
 const hotTarget=document.createElement('canvas');const training=assets['training-crystal.png'];
 hotTarget.width=training.width;hotTarget.height=training.height;const maskCtx=hotTarget.getContext('2d');
 maskCtx.drawImage(training,0,0);maskCtx.globalCompositeOperation='source-in';maskCtx.fillStyle='#fff3c7';maskCtx.fillRect(0,0,hotTarget.width,hotTarget.height);
 function drawCrystal(ctx,skill,t,w,amount,ambient){
  const x=w.targetX+amount.recoil*6;
  const held=skill.lock&&t>=skill.lock.strike&&t<skill.lock.end;
  const clock=held?ambient-(t-skill.lock.strike):ambient;
  const y=w.ground-7-Math.sin(clock*2.8)*2-amount.lift*3,im=assets['training-crystal.png'],h=189,wide=h*im.width/im.height;
  ctx.save();ctx.translate(x,y);ctx.rotate(.021*amount.shake);ctx.scale(w.targetX<w.actorX?-1:1,1);
  ctx.scale(1+amount.lift*.014,1-amount.lift*.012);ctx.drawImage(im,-wide/2,-h,wide,h);
  if(amount.white>.025){ctx.save();ctx.globalAlpha=amount.white*.65;ctx.drawImage(hotTarget,-wide/2,-h,wide,h);ctx.restore();}
  if(amount.white>.08){FX.glow(ctx,-2,-h*.59,30+amount.white*14,'255,211,142',amount.white*.42);}ctx.restore();
 }
 function shadow(ctx,x,y,r,opacity){ctx.save();ctx.fillStyle='rgba(17,21,43,'+opacity+')';ctx.beginPath();ctx.ellipse(x,y,r,Math.max(3,r*.117),0,0,TAU);ctx.fill();ctx.restore();}
 function paint(ctx,id,time,opt={}){
  const skill=typeof id==='string'?byID[id]:id;if(!skill)throw Error('Unknown animation '+id);
  const t=clamp(time,0,skill.duration),w={...data.combat.world,...opt.world},s=sample(data,skill,t,w);
  const mode=opt.mode||'full',full=mode==='full',actor=(full||mode==='actor'||mode==='transparent')&&opt.actor!==false,fx=opt.fx!==false;
  const amount=impact(skill,t,w),camera=full&&opt.camera!==false;
  ctx.save();if(opt.clear!==false)ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);
  ctx.scale(ctx.canvas.width/960,ctx.canvas.height/540);
  if(camera){const a=amount.shake;ctx.translate(480+a*2.4,324+Math.abs(a)*1.85);const z=1.015+(skill.id==='finale'?Math.sin(Math.PI*t/skill.duration)*.027:0);ctx.scale(z,z);ctx.translate(-480,-324);}
  if(full){
   ctx.drawImage(assets['salt-lake.webp'],-6,-5,972,550);
   if(skill.id==='lastlight'){
    const lineup=skill.hits.find(h=>h.type==='lineup'),final=skill.hits.at(-1);
    const anticipation=Math.max(1-Math.abs(t-(lineup.t-.018))/.31,1-Math.abs(t-(final.t-.024))/.30,0);
    ctx.fillStyle='rgba(17,24,42,'+(.05+.16*anticipation)+')';ctx.fillRect(-6,-5,972,550);
    const after=t-final.land;if(after>=0&&after<.135)FX.glow(ctx,w.targetX,w.ground-123,325,'255,211,139',.46*(1-after/.135));
   }
   shadow(ctx,w.targetX,w.ground+2,63,.37);shadow(ctx,s.x,w.ground+1,lerp(54,24,clamp((w.ground-s.y)/130)),.32);
   if(actor){ctx.save();ctx.translate(0,2*w.ground+1);ctx.scale(1,-1);paintActor(ctx,data,assets,s,.075);ctx.restore();}
  }
  if(fx&&(full||mode==='fx'||mode==='back'||mode==='transparent')){FX.back(ctx,data,assets,skill,t,w,s);}
  if(full&&opt.target!==false)drawCrystal(ctx,skill,t,w,amount,opt.ambientTime??t);
  if(actor)paintActor(ctx,data,assets,s);
  if(fx&&(full||mode==='fx'||mode==='front'||mode==='transparent'))FX.front(ctx,data,assets,skill,t,w,s);
  if(fx&&['muzzle','tracer','impact'].includes(mode))FX.front(ctx,data,assets,skill,t,w,s,mode);
  if(fx&&mode==='movement')global.IvoryTravel.draw(ctx,data,assets,skill,t,w,s);
  if(fx&&mode==='throwLight')FX.throwLight(ctx,data,assets,skill,t,w);
  ctx.restore();return s;
 }
 function release(){Object.keys(assets).forEach(k=>delete assets[k]);}
 const world=w=>({...data.combat.world,...w});
 function shot(id,index,w){return FX.trace(data,byID[id],index,world(w));}
 function visualContacts(id,a,b,w){return contacts(byID[id],a,b).filter(event=>shot(id,event.index,w).hit);}
 function sequenceCues(id,w){return global.IvorySequence.cueSheet(data,byID[id],world(w));}
 return {paint,sample:(id,t,w)=>sample(data,byID[id],t,world(w)),shot,contacts:visualContacts,sequenceCues,byID,release,data,assets};
}
global.IvoryRanger={create};
})(scope);

export async function loadSerkaResources({signal,training=false}={}){
 const response=await fetch(new URL('./battle.bin',import.meta.url),{signal});
 if(!response.ok)throw Error('세르카 전투 리소스 '+response.status);
 const blob=await response.blob(),length=new DataView(await blob.slice(0,4).arrayBuffer()).getUint32(0,true);
 const {files,data}=JSON.parse(await blob.slice(4,4+length).text()),images={};
 await Promise.all(Object.entries(files).filter(([key])=>training||!['salt-lake.webp','training-crystal.png'].includes(key)).map(async([key,[start,size]])=>{
  const url=URL.createObjectURL(blob.slice(4+length+start,4+length+start+size,'image/webp'));
  try{const im=new Image();im.src=url;await im.decode();images[key]=im;}finally{URL.revokeObjectURL(url);}
 }));
 signal?.throwIfAborted?.();
 const animations=Object.fromEntries([...data.combat.skills,...data.combat.utilities].map(s=>[s.id,s]));
 const quick=animations.basic;
 animations.normal={...quick,duration:.54,hits:quick.hits.slice(0,1),keys:[...quick.keys.filter(k=>k.t<.32),
   {...quick.keys.at(-1),t:.34},{...quick.keys.at(-1),t:.54}]};
 const train=training?scope.IvoryRanger.create(data,images):null;
 function paint(ctx,key,t,world){
  const skill=animations[key],pose=scope.IvoryMotion.sample(data,skill,t,world);
  scope.IvoryFX.back(ctx,data,images,skill,t,world,pose);
  scope.IvoryMotion.paintActor(ctx,data,images,pose);
  scope.IvoryFX.front(ctx,data,images,skill,t,world,pose);
  return pose;
 }
 function secondary(ctx,key,index,t,position,world){scope.IvoryFX.fieldImpact(ctx,data,images,animations[key],index,t,position,world);}
 return {paint,secondary,animations,train,referenceHeight:data.combat.poses.idle[0]};
}
