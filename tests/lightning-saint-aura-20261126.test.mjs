import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import sharp from 'sharp';
import {bladeTracks} from '../preview/project-v-v3/source/battle/lightning-saint/blade-tracks.mjs';
import {coatInlays} from '../preview/project-v-v3/source/battle/lightning-saint/coat-inlays.mjs';
import {coatOptics,coatTrainFrames} from '../preview/project-v-v3/source/battle/lightning-saint/coat-currents.mjs';
import {drawWingCurrent} from '../preview/project-v-v3/source/battle/lightning-saint/wing-current.mjs';
import {saintActionCharge} from '../preview/project-v-v3/source/battle/lightning-saint/aura.mjs';
import {skillList} from '../preview/project-v-v3/source/battle/lightning-saint/choreography.mjs';
import {isProductionFile} from '../scripts/prepare-production-assets.mjs';

const root='assets/ui/project-v/mercenaries/lightning-saint-20261125/';
test('the caster charge crests on the basic and all 83 skill contacts and returns to the guard at both ends',()=>{
 const attacks=[{seconds:.58,contacts:[.232]},...skillList];
 assert.equal(skillList.reduce((total,s)=>total+s.contacts.length,0),83);
 for(const {seconds,contacts} of attacks){
  for(const at of contacts)assert.equal(saintActionCharge(at,contacts,seconds),1);
  for(let t=0;t<seconds;t+=.01){
   const value=saintActionCharge(t,contacts,seconds);assert(value>=0&&value<=1);
  }
  for(const t of [0,seconds])assert.equal(saintActionCharge(t,contacts,seconds,1.12),saintActionCharge(0,[],seconds,1.12));
 }
 assert(saintActionCharge(.19,[.232],.58,0)>saintActionCharge(.11,[.232],.58,0));
 assert(saintActionCharge(.46,[.232],.58,0)<saintActionCharge(.33,[.232],.58,0));
});
async function atlas(name){
 const bytes=await readFile(root+name),end=4+bytes.readUInt32LE();
 return JSON.parse(bytes.subarray(4,end)).actor;
}

test('the standing coat carries the indigo dye in the cloth itself across both combat resolutions',async()=>{
 const guard=await sharp(root+'guard.webp').ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const folds=[[89,193],[83,218],[107,224],[116,239],[95,254],[130,244],[102,278],
              [92,294],[80,314],[55,335],[42,358],[99,366],[120,371],[111,406],[145,365],[160,376]];
 function sample(image,x,y) {
  const start=4*(Math.floor(y)*image.info.width+Math.floor(x));
  return [...image.data.subarray(start,start+4)];
 }
 const isIndigo=([r,g,b,a])=>a>180&&b>r+24&&b>g+24;
 assert(folds.every(([x,y])=>isIndigo(sample(guard,x,y))));
 assert(sample(guard,42,358)[2]>sample(guard,55,335)[2]+70,'original fold contrast');
 // Original skin, hair, blade, glove and the two boots on the native guard.
 for(const [x,y,expected] of [[87,168,[137,88,69]],[100,180,[229,179,157]],[165,140,[172,160,157]],
                              [141,267,[46,40,49]],[32,421,[58,51,61]],[147,421,[54,46,55]]]){
  assert.deepEqual(sample(guard,x,y),[...expected,255]);
 }
 for(const mode of ['hd','sd']){
  const bytes=await readFile(root+'battle-'+mode+'.bin'),start=4+bytes.readUInt32LE();
  assert(bytes.length<=25*1024*1024,mode+' combat bank fits the Pages per-file limit');
  const bank=JSON.parse(bytes.subarray(4,start)),actor=bank.actor;
  const cel=actor.sprites[actor.frames[actor.banks.v2.start]],page=actor.pages[cel.page];
  const [offset,size]=bank.files['actor/'+(mode==='hd'?page.image:page.compact)];
  const decoded=await sharp(bytes.subarray(start+offset,start+offset+size)).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const s=mode==='hd'?1:.5,[sx,sy]=cel.rect;
  assert(folds.every(([x,y])=>isIndigo(sample(decoded,(sx+x)*s,(sy+y)*s))),mode+' guard dye');
 }
});

test('HD and SD combat cels share the same blade, grip, and emissive-map coordinates',async()=>{
 const [hd,sd]=await Promise.all([atlas('battle-hd.bin'),atlas('battle-sd.bin')]);
 assert.deepEqual(hd.sprites,sd.sprites);assert.deepEqual(hd.frames,sd.frames);assert.deepEqual(hd.pivots,sd.pivots);
 assert.equal(bladeTracks.length,Object.keys(hd.sprites).length);
 for(const [key,track] of bladeTracks.entries()){
  if(!track)continue;
  const [x,y,tx,ty,r]=track,[,,w,h]=hd.sprites[key].rect;
  assert(track.every(Number.isFinite));assert(r>=1);
  assert(Math.hypot(tx-x,ty-y)<=Math.hypot(w,h)+2);
 }
 const guard=hd.frames[hd.banks.v2.start],pose=hd.sprites[guard];
 assert.deepEqual(pose.rect.slice(2),[193,442]);
 const [gx,gy,tx,ty]=bladeTracks[guard];
 assert(Math.hypot(gx-158,gy-190)<6&&Math.hypot(tx-188,ty-2)<4);
});
test('registered steel, embroidery and rear corona occupy distinct transparent atlas regions',async()=>{
 const file=root+'storm-material-v5.webp',{data,info}=await sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 assert.equal(info.width,1536);assert(info.height>3072&&info.height<=4096);assert(isProductionFile(file));
 const alpha=(x,y)=>data[4*(y*info.width+x)+3];
 const guard=(x,y,plane=0)=>alpha(Math.floor((1350+x)/4),Math.floor((1544+y)/4)+plane*1536);
 assert(guard(177,70)>45);assert(guard(129,365,1)>100);assert(guard(96,162)<25);
 assert(alpha(1084,1178)<12);assert(alpha(1084+304,1178+74)>90);
 assert(!isProductionFile('preview/project-v-v3/source/battle/lightning-saint/author/corona-source.webp'));
});

test('coat inlays fit every pose and keep the guard embroidery on the shoulder and coat tails',async()=>{
 const actor=await atlas('battle-hd.bin');
 const material=await sharp(root+'storm-material-v5.webp').ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const {width,height}=material.info;
 assert.equal(coatInlays.length,actor.sprites.length);
 for(const [key,box] of coatInlays.entries()){
  const [u,v,w,h,x,y,cw,ch,pins,wings]=box;
  const [,,sw,sh]=actor.sprites[key].rect;
  assert(w>0&&h>0&&u>=0&&v>=3072&&u+w<=width&&v+h<=height,'packed sprite '+key);
  assert(cw>0&&ch>0&&x>=0&&y>=0&&x+cw<=sw&&y+ch<=sh,'crop '+key);
  assert.equal(pins.length,8);
  assert.equal(wings.length,2);
  for(const contacts of wings.filter(Boolean)){
   assert.equal(contacts.length,6);
   assert(contacts[0]&&contacts[1]&&contacts.slice(3).some(Boolean));
   for(const [cx,cy] of contacts.filter(Boolean))assert(cx>=x&&cx<x+cw&&cy>=y&&cy<y+ch,'feather contact '+key);
  }
  for(const pin of pins)if(pin)assert(pin[0]>=x&&pin[0]<x+cw&&pin[1]>=y&&pin[1]<y+ch,'socket '+key);
 }
 const guard=await sharp(root+'guard.webp').ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const [u,v,w,h,left,top,cw,ch,pins]=coatInlays[actor.frames[actor.banks.v2.start]];
 assert.equal(w,cw);assert.equal(h,ch);
 for(const [x,y] of pins){
  assert(guard.data[4*(y*guard.info.width+x)+3]>180);
  assert(material.data[4*((v+y-top)*width+u+x-left)+3]>100);
 }
 assert(top>=190&&top+h<=414,'face and boots stay outside the inlay');
 const blue=[0,0,0];
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const p=4*((v+j)*width+u+i),x=left+i,y=top+j;
  if(material.data[p+3]<100)continue;
  assert(guard.data[4*(y*guard.info.width+x)+3]>80,'thread outside the cloth');
  if(material.data[p+2]<=material.data[p]+14)continue;
  if(y<240&&x<102)blue[0]++;
  if(y>290&&x<91)blue[1]++;
  if(y>290&&x>119)blue[2]++;
 }
 assert(blue.every(count=>count>100),'blue inlay on the pauldron and both tails');
});

test('the guard feeds the gold cap, splits along the visible feathers and jumps the gap at contact',async()=>{
 const actor=await atlas('battle-hd.bin');
 const [near,far]=coatInlays[actor.frames[actor.banks.v2.start]][9];
 assert(near.every(Boolean));assert.equal(far,null,'back shoulder is behind the guard');
 function record(contacts,time,charge){
  const strokes=new Map();
  let path=[];
  const ctx={globalAlpha:1,save(){},restore(){},beginPath(){path=[];},
   moveTo(x,y){path.push([x,y]);},lineTo(x,y){path.push([x,y]);},
   stroke(){strokes.set(this.strokeStyle,path.slice());}};
  drawWingCurrent(ctx,contacts,time,charge);
  return strokes;
 }
 const gather=record(near,.09,.2), split=record(near,.46,.4), jump=record(near,.83,.7);
 assert(gather.has('#ffdf9c')&&!gather.has('#8acbff'));
 assert(split.has('#69b6ef')&&!split.has('#8acbff'));
 assert(jump.has('#8acbff')&&jump.has('#a7daff'));
 assert.equal(record(near,1.29,.15).size,0,'settles between pulses');
 const strike=record(near,1.29,1);
 assert(strike.has('#ffdf9c')&&strike.has('#69b6ef'));
 const arc=strike.get('#8acbff');
 assert.deepEqual(arc[0],near[3]);assert.deepEqual(arc.at(-1),near[5]);
 assert(arc.some(([x])=>x<Math.min(near[3][0],near[5][0])-5),'leader leaves the tips');
 assert.deepEqual(record(near,1.29,1),strike,'same clock gives the same shape');
 assert.equal(record(null,1.29,1).size,0);
 assert(!record([...near.slice(0,4),null,null],1.29,1).has('#8acbff'),'one visible vane cannot close the gap');
});

test('the split train fits the unused seam tile and has twelve distinct, padded animation cels',async()=>{
 const actor=await atlas('battle-hd.bin');
 const {data,info}=await sharp(root+'storm-material-v5.webp').ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const layout=coatTrainFrames;
 const endOfCloth=1536+1024+actor.pages[8].size[1]/4;
 assert(coatOptics.y>endOfCloth&&layout.y>=coatOptics.y+coatOptics.size);
 const frames=new Set();
 for(let i=0;i<layout.frames;i++){
  const x=layout.x+i%layout.columns*(layout.width+layout.gap);
  const y=layout.y+Math.floor(i/layout.columns)*(layout.height+layout.gap);
  assert(x>=1024&&x+layout.width<=info.width&&y+layout.height<=3072);
  const alpha=Buffer.alloc(layout.width*layout.height);
  for(let j=0;j<layout.height;j++)for(let k=0;k<layout.width;k++){
   alpha[j*layout.width+k]=data[4*((y+j)*info.width+x+k)+3];
  }
  assert(alpha.some(value=>value>160));
  assert(alpha.subarray(0,layout.width).every(value=>value<4));
  assert(alpha.subarray(-layout.width).every(value=>value<4));
  frames.add(alpha.toString('base64'));
 }
 assert.equal(frames.size,12);
});
