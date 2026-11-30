import sharp from 'sharp';

// Bake a six-second sweep into the metal facets. The enamel stays dark and
// reduced-motion clients receive the original, unlit artwork.
export async function buildHighCommandBadge(source, destination, size){
  const badge=sharp(source).resize(size,size).removeAlpha().toColourspace('srgb');
  await badge.clone().webp({lossless:true}).toFile(destination+'-still.webp');
  const pixels=await badge.raw().toBuffer();
  const frames=100, frameBytes=pixels.length;
  const stack=Buffer.alloc(frameBytes*frames);
  const metal=new Float32Array(size*size);
  const spacing=new Float32Array(size*size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=y*size+x, offset=i*3;
    const green=pixels[offset+1], blue=pixels[offset+2];
    metal[i]=Math.max(0,Math.min(1,(green-60)/90, (green+blue-80)/155));
    spacing[i]=(x+0.45*y)/size;
  }
  for(let frame=0;frame<frames;frame++){
    const start=frame*frameBytes;
    pixels.copy(stack,start);
    const center=(frame%50)/50*1.45;
    for(let i=0;i<metal.length;i++){
      const distance=Math.abs(spacing[i]-center);
      const ramp=1-Math.min(distance,1.45-distance)/0.11;
      if(ramp<=0||!metal[i])continue;
      const light=ramp*ramp*metal[i]*0.52;
      for(let channel=0;channel<3;channel++){
        const offset=i*3+channel, base=pixels[offset];
        stack[start+offset]=Math.round(base+(255-base)*light);
      }
    }
  }
  await sharp(stack,{raw:{width:size,height:size*frames,channels:3,pageHeight:size},limitInputPixels:false})
    .webp({quality:89,effort:3,loop:0,delay:Array(frames).fill(60)}).toFile(destination+'.webp');
}
