import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sampleSilhouette,areaBeatRows,fieldTiming,nearestStroke,emissionPlacement,travelPose} from '../preview/project-v-v3/source/battle/JoksinField.mjs';
import {JOKSIN_ART_ROOT,JOKSIN_SKILLS} from '../shared/mercenary-joksin-v1.mjs';

test('the visible monster is located inside asymmetric, hollow and transparent sprite plates',()=>{
  const w=40,h=60,ink=new Uint8ClampedArray(w*h*4);
  assert.equal(sampleSilhouette(ink,w,h),null);
  for(let y=30;y<53;y++)for(let x=3;x<17;x++)
    if(x<7||x>13||y<35||y>47)ink[(y*w+x)*4+3]=255;
  const p=sampleSilhouette(ink,w,h);
  assert.equal(p.bottom,53/60);
  assert.equal(ink[(Math.floor(p.y*h)*w+Math.floor(p.x*w))*4+3],255);
  assert(p.x<.45&&p.y>.5);
  assert.deepEqual(nearestStroke({x:3,y:4},{x:3,y:24},{x:10,y:15}),{x:3,y:15});
});

test('combat keeps every painted blade and shoe registered, with the full cast and bilateral travel',()=>{
  const manifest=JSON.parse(readFileSync(new URL('../'+JOKSIN_ART_ROOT+'v3/manifest.json',import.meta.url)));
  assert.equal(Buffer.from(manifest.fieldSteps.split(',')[1],'base64').toString('ascii',8,12),'WEBP');
  for(const skill of JOKSIN_SKILLS){
    const data=manifest.clips.find(c=>c.id===skill.key).descriptor;
    assert.equal(data.field.frames.length,data.frameCount);
    for(const frame of data.field.frames){
      assert.equal(frame.length,7);assert(frame.every(Number.isFinite));
    }
    for(const at of skill.contactsMs){
      const [,,gx,gy,tx,ty]=data.field.frames[Math.round(at*data.fps/1000)];
      assert(Math.hypot(tx-gx,ty-gy)>2);
    }
    const timing=fieldTiming(skill,false,0);
    assert(timing.rate<=1&&timing.cast===skill.durationMs/1000);
    assert(timing.entry>=.3&&timing.exit>=.3);
    assert.equal(fieldTiming(skill,false,8).rate,8);
    const pve=fieldTiming(skill,false,0,true);
    assert(pve.entry<timing.entry&&pve.exit<timing.exit&&pve.hold<timing.hold);
    assert(pve.rate>=1.08&&pve.rate<=1.12&&pve.cast===timing.cast);
  }
  assert.equal(travelPose(0,false),-1);assert.equal(travelPose(1,true),-1);
  assert.equal(travelPose(.5,false),1);
  const hit={x:148,y:369,ground:411},viewport={width:390,height:844};
  for(const [skill,frame,pivot] of [['spire',239,[577,405]],['storm',427,[538,414]],['mirage',656,[515,405]]]){
    const e=emissionPlacement(skill,frame,hit,.44,viewport);
    assert.deepEqual(e.pivot,pivot);assert.deepEqual([e.x,e.y],[hit.x,hit.ground]);
  }
});

test('a released PvE slash spans front and rear rows while the attached blade keeps its registration',()=>{
 const points=[{x:210,y:300,ground:335},{x:410,y:320,ground:345},{x:555,y:440,ground:480}],viewport={width:740,height:510};
 const rows=areaBeatRows([...points].reverse(),62);assert.deepEqual(rows,[points.slice(0,2),points.slice(2)]);
 assert.equal(emissionPlacement('orbit',194,points[0],.35,viewport,points),null);
 const wave=emissionPlacement('orbit',195,points[0],.35,viewport,points);
 assert.equal(wave.x,(210+555)/2);assert.equal(wave.y,370);assert(wave.scale>.35);
 assert.equal(emissionPlacement('orbit',195,points[0],.35,viewport),null);
});
