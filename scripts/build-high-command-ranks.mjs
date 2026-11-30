import sharp from 'sharp';
import {fileURLToPath} from 'node:url';

const frames=100;
const frameMask=fileURLToPath(new URL('../preview/fps-rank-square-fx-v1/exports/marshal-frame-mask.webp',import.meta.url));
const frameStyles={
  GRAND_MARSHAL:{outer:[255,159,38],inner:[255,218,117],offset:0},
  COMMANDER_IN_CHIEF:{outer:[188,227,255],inner:[250,245,212],offset:16},
  IMPERIAL_MARSHAL:{outer:[255,40,67],inner:[255,185,63],offset:33}
};
const masks=new Map();
function loadFrameMask(size){
  if(!masks.has(size)){
    masks.set(size,sharp(frameMask,{animated:true}).resize(size,size).greyscale().raw().toBuffer());
  }
  return masks.get(size);
}

export async function buildHighCommandBadge(source,destination,size,code){
  const {outer,inner,offset:phaseOffset}=frameStyles[code];
  const badge=sharp(source).resize(size,size).removeAlpha().toColourspace('srgb');
  await badge.clone().webp({lossless:true}).toFile(destination+'-still.webp');
  const pixels=await badge.raw().toBuffer();
  const mask=await loadFrameMask(size),area=size*size,frameBytes=pixels.length;
  if(mask.length!==frames*area)throw Error('Unexpected Marshal frame mask dimensions');
  const stack=Buffer.alloc(frameBytes*frames);
  const metal=new Float32Array(area),spacing=new Float32Array(area),depth=new Uint16Array(area);
  const tints=Array.from({length:Math.ceil(size/2)},(_,edge)=>{
    // The Marshal's outer and inner tracks sit 8 and 19 pixels into its 256px tile.
    const blend=Math.max(0,Math.min(1,(edge*256/size-10)/7));
    return outer.map((value,ch)=>value+(inner[ch]-value)*blend);
  });
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=y*size+x, offset=i*3;
    const green=pixels[offset+1], blue=pixels[offset+2];
    metal[i]=Math.max(0,Math.min(1,(green-60)/90, (green+blue-80)/155));
    spacing[i]=(x+0.45*y)/size;
    depth[i]=Math.min(x,y,size-1-x,size-1-y);
  }
  for(let frame=0;frame<frames;frame++){
    const start=frame*frameBytes,maskStart=((frame+phaseOffset)%frames)*area;
    const center=(frame%50)/50*1.45;
    for(let i=0;i<metal.length;i++){
      const distance=Math.abs(spacing[i]-center);
      const ramp=Math.max(0,1-Math.min(distance,1.45-distance)/0.11);
      const light=ramp*ramp*metal[i]*0.52;
      const strength=mask[maskStart+i]/255;
      const hot=Math.max(0,(strength-.68)/.32);
      const tint=tints[depth[i]];
      for(let channel=0;channel<3;channel++){
        const offset=i*3+channel, base=pixels[offset];
        const metalValue=base+(255-base)*light;
        const trail=tint[channel]+(255-tint[channel])*hot;
        // Screen the glow, with some pigment in the tail so it reads on polished gold.
        const screened=metalValue+(255-metalValue)*trail/255;
        stack[start+offset]=Math.round(metalValue+strength*(screened*.65+trail*.35-metalValue));
      }
    }
  }
  await sharp(stack,{raw:{width:size,height:size*frames,channels:3,pageHeight:size},limitInputPixels:false})
    .webp({quality:89,effort:3,loop:0,delay:Array(frames).fill(60)}).toFile(destination+'.webp');
}
