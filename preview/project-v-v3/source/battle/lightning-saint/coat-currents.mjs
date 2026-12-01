import {clamp} from './effects/paint.mjs';
import {drawWingCurrent} from './wing-current.mjs';

// Unused area below actor page eight in the seam plane. Both tiles decode with the coat.
export const coatOptics={x:1040,y:2720,size:80};
export const coatTrainFrames={x:1032,y:2808,width:120,height:76,gap:4,columns:4,frames:12};
const tau=2*Math.PI;
const knots=[0,.12,.21,.3,.39,.49,.58,.67,.76,.87,1];
const notches=[0,.22,-.38,.54,-.17,.38,-.51,.26,-.32,.21,0];
const fract=n=>n-Math.floor(n);

function glint(ctx,material,p,x,y,diameter,angle,opacity){
 const {x:u,y:v,size}=coatOptics;
 ctx.save();ctx.globalAlpha*=opacity;
 ctx.translate(x,y);ctx.rotate(angle);
 ctx.drawImage(material,u*p,v*p,size*p,size*p,-diameter/2,-diameter/2,diameter,diameter);
 ctx.restore();
}

function vane(ctx,material,p,x,y,length,side,angle,opacity){
 const {x:u,y:v,size}=coatOptics;
 ctx.save();ctx.globalAlpha*=opacity;
 ctx.translate(x,y);ctx.scale(side,1);ctx.rotate(angle);
 ctx.drawImage(material,(u+size)*p,v*p,size*p,size*p,-.08*length,-.53*length,length,length);
 ctx.restore();
}

function panelCurrent(ctx,material,p,hip,knee,tip,side,height,time,charge){
 if(!tip||!knee)return;
 const root=hip||knee;
 const dx=root[0]-tip[0],dy=root[1]-tip[1],span=Math.hypot(dx,dy);
 if(span<height*.12)return;
 const nx=-dy*side/span,ny=dx*side/span;
 const controlX=hip?2*knee[0]-(root[0]+tip[0])/2:(root[0]+tip[0])/2;
 const controlY=hip?2*knee[1]-(root[1]+tip[1])/2:(root[1]+tip[1])/2;
 const phase=fract(time*.66+(side<0?.09:.61)),head=phase*1.53;
 const from=Math.max(0,head-.53),to=Math.min(1,head);
 const strength=(.43+.57*charge)*Math.sin(Math.PI*phase);
 const lift=span*(.08+.09*charge);

 // A moving section of one fixed, branching filament. Its ends return to the
 // garment, and only its middle lifts away from the edge of the coat.
 function point(t){
  let k=1;
  while(k<knots.length-1&&t>knots[k])k++;
  const part=(t-knots[k-1])/(knots[k]-knots[k-1]);
  const notch=notches[k-1]+part*(notches[k]-notches[k-1]);
  const wind=.15*Math.sin(time*3.1+t*9+side);
  const offset=Math.sin(Math.PI*t)*lift*(.71+notch+wind);
  const s=1-t;
  return [s*s*tip[0]+2*s*t*controlX+t*t*root[0]+nx*offset,
          s*s*tip[1]+2*s*t*controlY+t*t*root[1]+ny*offset];
 }
 const start=point(from),end=point(to);
 ctx.save();ctx.globalAlpha*=strength;
 ctx.lineCap='round';ctx.lineJoin='round';
 ctx.beginPath();ctx.moveTo(...start);
 for(const k of knots)if(k>from&&k<to)ctx.lineTo(...point(k));
 ctx.lineTo(...end);
 for(const u of [.29,.69]){
  if(from>=u||to<=u)continue;
  const branch=Math.min((to-u)/.13,(u-from)/.1,1)*lift;
  const [x,y]=point(u);
  ctx.moveTo(x,y);ctx.lineTo(x+nx*branch*.49-dx*.032,y+ny*branch*.49-dy*.032);
  ctx.lineTo(x+nx*branch*.42-dx*.054,y+ny*branch*.42-dy*.054);
  ctx.lineTo(x+nx*branch-dx*.075,y+ny*branch-dy*.075);
 }
 ctx.lineWidth=Math.max(.9,height*.027);ctx.strokeStyle='rgba(108,101,213,.31)';ctx.stroke();
 ctx.lineWidth=Math.max(.65,height*.012);ctx.strokeStyle='#8baeea';ctx.stroke();
 ctx.lineWidth=Math.max(.40,height*.0046);ctx.strokeStyle='#deebff';ctx.stroke();
 glint(ctx,material,p,end[0],end[1],height*(.075+.075*charge),side*.34,.95);
 ctx.restore();

 // After leaving the hem the small vanes drift sideways and rise, fading at both ends.
 for(let i=0;i<2;i++){
  const life=fract(time*.62+i*.49+(side<0?.17:.46));
  const intensity=Math.sin(Math.PI*life)**2*(.53+.44*charge);
  const x=tip[0]+side*height*(.028+.22*life);
  const y=tip[1]-height*(.015+life*(i?.18:.085))+.024*height*Math.sin(Math.PI*life*2+i);
  vane(ctx,material,p,x,y,height*(i?.12:.18)*(1.18-.39*life)*(.82+.41*charge),side,-.33-.50*life-i*.21,intensity);
 }
}

export function paintCoatTrain(ctx, material, p, knee, tip, side, height, time, charge) {
  if (!knee || !tip) return;
  const ribbon = coatTrainFrames;
  const phase = fract(time*.72+(side<0?.13:.61))*ribbon.frames;
  const frame = Math.floor(phase), mix = phase-frame;
  const breath = Math.sin(tau*phase/ribbon.frames);
  const length = height*(.29+.25*charge)*(1+.055*breath);
  const depth = length*(.58+.10*charge);
  ctx.save();
  ctx.translate(tip[0]*.78+knee[0]*.22,tip[1]*.78+knee[1]*.22);
  ctx.scale(side,1);
  ctx.rotate(-.17+.14*breath);
  const opacity = ctx.globalAlpha*(.69+.30*charge);
  for (let i=0;i<2;i++) {
    const j=(frame+i)%ribbon.frames;
    const u=ribbon.x+j%ribbon.columns*(ribbon.width+ribbon.gap);
    const v=ribbon.y+Math.floor(j/ribbon.columns)*(ribbon.height+ribbon.gap);
    ctx.globalAlpha=opacity*(i?mix:1-mix);
    ctx.drawImage(material,u*p,v*p,ribbon.width*p,ribbon.height*p,-length*.014,-depth*.69,length,depth);
  }
  ctx.restore();
}

export function drawCoatJewels(ctx,material,p,pins,height,time,charge,wings){
 if(!pins)return;
 const [,belt,leftHip,leftKnee,leftTip,rightHip,rightKnee,rightTip]=pins;
 panelCurrent(ctx,material,p,leftHip,leftKnee,leftTip,-1,height,time,charge);
 panelCurrent(ctx,material,p,rightHip,rightKnee,rightTip,1,height,time,charge);
 if(belt)glint(ctx,material,p,...belt,height*(.067+.096*charge),-.27,.66+.25*charge);
 if(!wings)return;
 drawWingCurrent(ctx,wings[1],time,charge,true,wings[0] ? .60 : .94);
 drawWingCurrent(ctx,wings[0],time,charge);
 if(wings[0])glint(ctx,material,p,...wings[0][0],height*(.043+.049*charge),-.39,.55+.26*charge);
}
