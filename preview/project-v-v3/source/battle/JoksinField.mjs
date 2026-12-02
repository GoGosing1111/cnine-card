const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
export const ease=n=>{const p=clamp(n);return p*p*(3-2*p);};
const silhouettes=new WeakMap();

// Use painted pixels inside the live texture. Several hunt enemies share a square
// plate with very different transparent padding, so the geometric midpoint misses.
export function sampleSilhouette(pixels,width,height){
 let left=width,right=-1,top=height,bottom=-1;
 const opaque=(x,y)=>pixels[(y*width+x)*4+3]>=100;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(opaque(x,y)){
  left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
 }
 if(right<left)return null;
 const cx=(left+right)/2,cy=top+(bottom-top)*.53;
 let nearest=Infinity,tx=cx,ty=cy;
 for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++)if(opaque(x,y)){
  const d=(x-cx)**2+(y-cy)**2;
  if(d<nearest){nearest=d;tx=x;ty=y;}
 }
 return {x:(tx+.5)/width,y:(ty+.5)/height,bottom:(bottom+1)/height};
}
function landmarks(tex){
 if(silhouettes.has(tex))return silhouettes.get(tex);
 const img=tex.source?.resource,frame=tex.frame;
 let mark=null;
 if(img&&frame?.width&&frame.height){
  try{
   const c=document.createElement('canvas');c.width=c.height=96;
   const ctx=c.getContext('2d',{willReadFrequently:true});
   const resolution=tex.source.resolution||1;
   ctx.drawImage(img,frame.x*resolution,frame.y*resolution,frame.width*resolution,frame.height*resolution,0,0,96,96);
   mark=sampleSilhouette(ctx.getImageData(0,0,96,96).data,96,96);
  }catch{/* GPU-only texture sources use the combat rig landmark. */}
 }
 silhouettes.set(tex,mark);return mark;
}
export function targetSurface(unit){
 const sprite=[unit.fullBodySprite,unit.bodySprite].find(s=>s?.visible&&!s.destroyed&&s.texture?.width>1);
 if(sprite){
  const tex=sprite.texture,mark=landmarks(tex);
  if(mark){
   const orig=tex.orig,trim=tex.trim||orig;
   const local=(u,v)=>sprite.toGlobal({x:trim.x+u*trim.width-sprite.anchor.x*orig.width,y:trim.y+v*trim.height-sprite.anchor.y*orig.height});
   const chest=local(mark.x,mark.y),foot=local(mark.x,mark.bottom);
   return {x:chest.x,y:chest.y,ground:foot.y};
  }
 }
 const foot=unit.view.toGlobal({x:0,y:0}),chest=unit.view.toGlobal({x:0,y:-(unit.art?.bodyHeight||unit.fullBodyHeight||260)*.5});
 return {x:chest.x,y:chest.y,ground:foot.y};
}
export function fieldTiming(skill,isBasic,reducedRate){
 // The hunt's automatic 1.3–2.366x pace controls the event queue. Preserve the
 // authored cadence within one sword exchange, including the brief holds on contact.
 const cast=skill.durationMs/1000,rate=reducedRate||(cast<2?.88:1);
 return {rate,cast,entry:isBasic?.32:.37,exit:isBasic?.31:.36};
}
export function travelPose(u,returning){
 const p=clamp(u);
 // From the last blade pose, brake and lift into the guard on arrival home.
 if(returning)return p<.20?2:p<.67?1:p<.88?0:-1;
 return p<.16?-1:p<.39?0:p<.81?1:2;
}
export function emissionPlacement(key,f,hit,scale,viewport){
 // Detached lightning has its own authored impact or ground-ring origin.
 // Its field extent is independent of a small monster's body and of mobile slot scale.
 let pivot=null,ground=false;
 if(key==='spire'){pivot=[577,405];ground=true;}
 if(key==='horizon')pivot=[501,373];
 if(key==='storm'){pivot=[538,414];ground=true;}
 if(key==='mirage'&&f>=650&&f<670){pivot=[515,405];ground=true;}
 if(key==='finale'&&f>=724&&f<753)pivot=[553,355];
 if(key==='finale'&&f>=753&&f<787){pivot=[493,405];ground=true;}
 if(!pivot)return null;
 return {pivot,x:hit.x,y:ground?hit.ground:hit.y,scale:Math.max(scale,Math.min(viewport.width/960,viewport.height/540)*.9)};
}
export function nearestStroke(start,end,hit){
 const dx=end.x-start.x,dy=end.y-start.y,den=dx*dx+dy*dy;
 const p=den?clamp(((hit.x-start.x)*dx+(hit.y-start.y)*dy)/den):0;
 return {x:start.x+p*dx,y:start.y+p*dy};
}
export function drawContact(ink,age,body,origin,hit,kind,beat){
 const life=clamp(age/.20),fade=(1-life)**1.45,span=body*(.12+.27*Math.sin(Math.PI*life))*(kind==='bolt'?1.2:1);
 ink.clear();ink.position.set(hit.x,hit.y);
 const angle=(beat%2?-.50:.48)+(kind==='bolt'?-.8:0);
 const c=Math.cos(angle),s=Math.sin(angle),a=0xffcc50,b=0xfffae4;
 if(origin&&life<.62){
  const dx=origin.x-hit.x,dy=origin.y-hit.y,dist=Math.hypot(dx,dy),k=Math.min(1,body*.86/(dist||1));
  ink.moveTo(dx*k,dy*k).lineTo(dx*k*.49-s*body*.034,dy*k*.49+c*body*.034).lineTo(0,0)
   .stroke({width:Math.max(1,body*.026),color:0x9aeaff,alpha:.76*fade});
 }
 ink.circle(0,0,span*.58).fill({color:a,alpha:.18*fade});
 for(let j=0;j<4;j++){
  const theta=angle+j*Math.PI*.5,mag=span*(j%2?.53:1);
  const x=Math.cos(theta),y=Math.sin(theta),side=span*.115;
  ink.poly([0,0,x*mag*.22-y*side,y*mag*.22+x*side,x*mag,y*mag,x*mag*.22+y*side,y*mag*.22-x*side]).fill({color:j%2?0xb0eeff:a,alpha:fade});
 }
 ink.moveTo(-c*span*.75,-s*span*.75).lineTo(c*span,s*span).stroke({color:b,width:Math.max(1,body*.022),alpha:fade});
 ink.circle(0,0,Math.max(1,span*.17)).fill({color:b,alpha:fade});
}
