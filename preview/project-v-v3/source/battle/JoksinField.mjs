export function pveField(engine,mode){
 if(mode)return mode==='PVE';
 const data=engine.battleData;
 if(data?.battleV2?.mode==='PVP'||['PVP','SIEGE'].includes(engine.activeBattlefieldMode))return false;
 return data?.battleV2?.mode==='PVE'||!!data?.monster||!!data?.cooperativeEncounter||['HUNT','TOWER','SEAL','RAID'].includes(engine.activeBattlefieldMode);
}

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
export function fieldTiming(skill,isBasic,reducedRate,pve=false){
 const cast=skill.durationMs/1000;
 // Keep source frames intact. Approach, recovery and impact holds use a separate clock.
 return pve?{rate:reducedRate||(cast<2?1.08:1.12),cast,entry:isBasic?.20:.25,exit:isBasic?.19:.23,
   travelIn:.026,travelOut:.022,maxIn:.18,maxOut:.15,hold:isBasic?.050:cast<3?.040:.026}:
  {rate:reducedRate||(cast<2?.88:1),cast,entry:isBasic?.32:.37,exit:isBasic?.31:.36,
   travelIn:.042,travelOut:.034,maxIn:.28,maxOut:.24,hold:isBasic?.075:cast<3?.055:.035};
}
export function travelPose(u,returning){
 const p=clamp(u);
 // From the last blade pose, brake and lift into the guard on arrival home.
 if(returning)return p<.20?2:p<.67?1:p<.88?0:-1;
 return p<.16?-1:p<.39?0:p<.81?1:2;
}
export function emissionPlacement(key,f,hit,scale,viewport,group=null){
 // Detached lightning has its own authored impact or ground-ring origin.
 // Its field extent is independent of a small monster's body and of mobile slot scale.
 // These atlas frames have left the blade. Register only the detached painted wave
 // to the enemy formation; the actor, eyes, close sword strokes and HUD keep their own scale.
 const sweep=(key==='orbit'&&f>=195)||(key==='waves'&&f>=293&&f<=312)||(key==='horizon'&&f>=325);
 if(sweep&&group?.length>1){
  const xs=group.map(p=>p.x),ys=group.map(p=>p.y);
  const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
  const authoredWidth=key==='orbit'?690:760;
  const reach=Math.min(viewport.width/800,Math.max((right-left)/authoredWidth,(bottom-top)/360));
  return {layer:'front',pivot:key==='orbit'?[508,357]:key==='waves'?[552,355]:[501,373],x:(left+right)/2,y:(top+bottom)/2,scale:Math.max(scale,reach)};
 }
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
// Row membership and impact coordinates come from this beat's authoritative receipts.
export function areaBeatRows(points,body){
 const rows=[];
 for(const p of [...points].sort((a,b)=>a.ground-b.ground)){
  const row=rows.at(-1);
  if(row&&p.ground-row[0].ground<=body*.58)row.push(p);else rows.push([p]);
 }
 for(const row of rows)row.sort((a,b)=>a.x-b.x);
 return rows;
}
export function drawAreaBeat(ink,rows,key,kind,beat,age,body,facing){
 ink.clear();
 const t=clamp(age/.28);if(t>=1)return;
 const alpha=(1-t)**1.35,sign=beat%2?1:-1;
 const bolt=key==='spire'||key==='storm'||kind==='bolt'||(kind==='boom'&&(key==='mirage'||key==='finale'));
 const gold=0xffb928,blue=0x7adfff,white=0xfffae3;
 const stroke=(path,width,color,opacity)=>{path();ink.stroke({width:Math.max(.65,width),color,alpha:opacity*alpha});};
 for(const row of rows){
  if(bolt){
   for(const [index,p] of row.entries()){
    const lean=((index+beat)%2?1:-1)*facing,L=body*(.80+.18*((index+beat)%3)),x=p.x,y=p.y;
    const channel=()=>ink.moveTo(x+lean*L*.21,y-L).lineTo(x-lean*L*.07,y-L*.51)
      .lineTo(x+lean*L*.10,y-L*.53).lineTo(x,y).lineTo(x+lean*body*.035,p.ground);
    stroke(channel,body*.093,gold,.30);stroke(channel,body*.045,blue,.82);stroke(channel,body*.020,white,1);
    const r=body*(.18+.28*t);
    ink.ellipse(x,p.ground,r,r*.23).stroke({width:Math.max(1,body*.019),color:gold,alpha:alpha*.85});
   }
  }else{
   const left=row[0],right=row.at(-1),pad=body*(.45+.22*t);
   const ax=left.x-pad,ay=left.y+sign*body*.11,bx=right.x+pad,by=right.y-sign*body*.18;
   const bend=sign*Math.min(body*.56,(bx-ax)*.065),thick=body*(.047+.025*Math.sin(Math.PI*t));
   const ribbon=()=>{ink.moveTo(ax,ay);let previous={x:ax,y:ay};
    for(const p of row){ink.quadraticCurveTo((previous.x+p.x)*.5,(previous.y+p.y)*.5+bend,p.x,p.y);previous=p;}
    ink.quadraticCurveTo((previous.x+bx)*.5,(previous.y+by)*.5+bend,bx,by);};
   stroke(ribbon,thick*3.0,gold,.22);stroke(ribbon,thick*1.35,gold,.85);stroke(ribbon,thick*.47,white,.98);
   const lead=facing>0?right:left,tailX=lead.x+facing*pad;
   ink.moveTo(lead.x,lead.y).lineTo(tailX,lead.y-sign*body*.12).lineTo(tailX-facing*pad*.13,lead.y-sign*body*.07)
    .lineTo(tailX+facing*pad*.29,lead.y-sign*body*.18).stroke({width:Math.max(1,thick*.4),color:blue,alpha:alpha*.85});
  }
 }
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
