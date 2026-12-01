import {readFile, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import sharp from 'sharp';
import {bladeTracks} from '../blade-tracks.mjs';
import {registerCoat} from './coat-embroidery.mjs';
import {paintDyeCell, transferDye} from './coat-dye.mjs';
import {originalArt} from './coat-originals.mjs';

const directory='assets/ui/project-v/mercenaries/lightning-saint-20261125';
const decode=input=>sharp(input).ensureAlpha().raw().toBuffer({resolveWithObject:true});
const encode=({data,info},options={})=>sharp(data,{raw:info}).webp({lossless:true,effort:4,...options}).toBuffer();

function readBank(bytes) {
  const start=4+bytes.readUInt32LE(0), manifest=JSON.parse(bytes.subarray(4,start));
  const files=new Map(Object.entries(manifest.files).map(([name,[offset,size]]) =>
    [name,bytes.subarray(start+offset,start+offset+size)]));
  return {manifest,files};
}

function repack({manifest,files}) {
  let offset=0;
  for (const [name,bytes] of files) {
    manifest.files[name]=[offset,bytes.length];
    offset+=bytes.length;
  }
  const json=Buffer.from(JSON.stringify(manifest)), head=Buffer.alloc(4);
  head.writeUInt32LE(json.length);
  return Buffer.concat([head,json,...files.values()]);
}

const [hd,sd]=await Promise.all(['battle-hd.bin','battle-sd.bin'].map(async name=>readBank(await originalArt(name))));
const guard=await decode(await originalArt('guard.webp'));
const svg=await readFile(fileURLToPath(new URL('./guard-coat-mask.svg',import.meta.url)));
const mask=await sharp(svg).ensureAlpha().extractChannel(3).raw().toBuffer();
if (mask.length!==guard.info.width*guard.info.height) throw Error('Guard costume matte and standing pose have different dimensions.');
const guardRect=[0,0,guard.info.width,guard.info.height];
const guardLayer=Buffer.alloc(guard.data.length);
paintDyeCell(guardLayer,guard.data,guard.info.width,guardRect,null,null,mask);
transferDye(guard.data,guardLayer);
const {actor}=hd.manifest, guardId=actor.frames[actor.banks.v2.start];
for (const [page,ref] of actor.pages.entries()) {
  const hdFile='actor/'+ref.image, sdFile='actor/'+ref.compact;
  const full=await decode(hd.files.get(hdFile)), compact=await decode(sd.files.get(sdFile));
  const layer=Buffer.alloc(full.data.length);
  for (const [key,cel] of actor.sprites.entries()) {
    if (cel.page!==page) continue;
    const spans=key===guardId?null:registerCoat(full.data,full.info.width,cel.rect);
    paintDyeCell(layer,full.data,full.info.width,cel.rect,spans,bladeTracks[key],key===guardId?mask:null);
  }
  const small=await sharp(layer,{raw:full.info}).resize(compact.info.width,compact.info.height,{fit:'fill',kernel:'linear'}).raw().toBuffer();
  transferDye(full.data,layer); transferDye(compact.data,small);
  // The reference bake also sets RGB beneath transparent pixels. Preserve those
  // values when recompressing the reviewed RGBA atlas for Pages delivery.
  const referencePage=await encode(full);
  hd.files.set(hdFile,await encode(await decode(referencePage),{effort:6,quality:100,exact:true}));
  // The original compact bank uses lossy RGB with a lossless alpha channel.
  const mobile=await sharp(compact.data,{raw:compact.info})
    .webp({quality:94,alphaQuality:100,smartSubsample:true,effort:5}).toBuffer();
  sd.files.set(sdFile,mobile);
}
const outputs=[
  ['battle-hd.bin',repack(hd)], ['battle-sd.bin',repack(sd)], ['guard.webp',await encode(guard)]
];
for (const [name,bytes] of outputs) {
  if (bytes.length>25*1024*1024) throw Error(name+' exceeds the Pages 25 MiB per-file limit');
}
for (const [name,bytes] of outputs) await writeFile(path.join(directory,name),bytes);
console.log('Dyed '+actor.sprites.length+' native poses, both combat banks and the standing guard.');
