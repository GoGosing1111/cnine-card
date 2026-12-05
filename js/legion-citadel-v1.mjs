import {SEORYEONG_CODE,SEORYEONG_EVENT} from '../shared/mercenary-seoryeong-v1.mjs';
import {AWAKENED_PRIME_CODE,AWAKENED_PRIME_EVENT} from '../shared/mercenary-awakened-prime-v1.mjs';
import {JOKSIN_CODE,JOKSIN_EVENT,JOKSIN_IMPACT_EVENT} from '../shared/mercenary-joksin-v1.mjs';
import {ODIN_CODE,ODIN_EVENT,ODIN_IMPACT_EVENT} from '../shared/mercenary-odin-v1.mjs';
import {SERKA_CODE,SERKA_EVENT,SERKA_IMPACT_EVENT} from '../shared/mercenary-serka-v1.mjs';
import {mountLightVehicleSupport} from './legion-citadel-vehicle-fx.mjs';
import {legionDurationLabel} from '../shared/legion-hunt-energy-v1.mjs?v=20261209-recovery';
import {portraitSheets} from './legion-party-portrait-sheets-v1.mjs?v=20261126';
import {SAINT_CODE,SAINT_EVENT,SAINT_FIELD_RATE,SAINT_IMPACT_EVENT} from '../shared/mercenary-lightning-saint-v1.mjs?v=hatsu-field-20261126';
import {ECLIPSE_AREA,ECLIPSE_REGION,ECLIPSE_TICKET_ONE_IN_PER_KIND,ticketExpedition} from '../shared/legion-ticket-expeditions.mjs';
import {COW_AREA} from '../shared/legion-cow-room.mjs';
import {jointAccountRequest} from './joint-account-transport.mjs';
import {DAMAGE_FONT_FAMILY,ensureDamageFont} from '../shared/battle-damage-font.mjs';
import {createServerClock} from '../shared/server-clock-v1.mjs';
import {CITADEL_BOARDS, citadelStation} from '../shared/cooperative-battleground-v1.mjs?citadel=3';
const root='/assets/ui/legion-citadel/gate-',esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const art=v=>{const s=String(v||'').replace(/^\/+/, '');return /^(assets|preview)\//.test(s)&&!s.includes('..')?'/'+s:'';};
const partyPortraits=new Map(portraitSheets.flatMap(({image,sources})=>
 sources.map((source,index)=>[source,{image,column:index%4,row:Math.floor(index/4)}])));
function pickerArtwork(option,kind){
 const source=art(option.image);
 const tile=kind==='mercenaries'&&partyPortraits.get(source);
 if(tile)return '<span class="ct-card-portrait" aria-hidden="true" style="background-image:url('+tile.image+');background-position:'+(-35*tile.column)+'px '+(-44*tile.row)+'px"></span>';
 if(source)return '<img width="35" height="44" loading="lazy" decoding="async" alt="" src="'+esc(source)+'">';
 return '<span class="ct-card-mark">'+glyph(kind==='icons'?'banner':'people')+'</span>';
}
const terminal=s=>['VICTORY','DEFEAT'].includes(s);
const coinNumber=new Intl.NumberFormat('ko-KR');
function style(href){if(!document.querySelector('link[href="'+href+'"]')){const l=document.createElement('link');l.rel='stylesheet';l.href=href;document.head.append(l);}}
let active=null,bundleUpgrade,liteOnly=false,hasGL;
const qualityKey='cnine_citadel_display_v1';
function readQuality(){try{return localStorage.getItem(qualityKey)||'auto';}catch{return 'auto';}}
function lightweight(){
 const quality=readQuality();
 if(liteOnly||quality==='light')return true;
 if(quality==='detail')return false;
 return /iP(?:hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform)&&navigator.maxTouchPoints>1) || navigator.connection?.saveData===true || (navigator.deviceMemory>0&&navigator.deviceMemory<=2);
}
let iconSprites;
function loadIconSprites(){
 if(!iconSprites){
  const url=window.ProjectVTierBattleArt?.constants?.MANIFEST_URLS?.ICON||'/assets/ui/project-v/characters/icon/manifest-v1.json?v=20261029-four-live-v1';
  iconSprites=fetch(url,{credentials:'same-origin'}).then(async r=>{
   if(!r.ok)throw Error('ICON_ART');const m=await r.json();
   return new Map(m.characters.map(c=>[c.cardId,c.battleSprite]));
  }).catch(()=>{iconSprites=null;return new Map();});
 }
 return iconSprites;
}
function webglAvailable(){
 if(hasGL!==undefined)return hasGL;
 try{const c=document.createElement('canvas'),gl=c.getContext('webgl2');hasGL=!!gl;gl?.getExtension('WEBGL_lose_context')?.loseContext();}catch{hasGL=false;}return hasGL;
}
// Both renderers use the same physical slots, including later generations of a monster.
function fieldSlot(unit, payload) {
 if(unit.side==='B')return {kind:'cards',index:unit.slot,enemy:true};
 const kind=unit.isMercenary?'mercenaries':'cards',index=payload.battleV2.teams.A[kind].findIndex(a=>a.id===unit.id);
 return index>=0?{kind,index,enemy:false}:null;
}
function litePlane(node) {
 const rect=node.getBoundingClientRect(), compact=rect.width<650;
 const board=CITADEL_BOARDS[compact?'compact':'desktop'];
 return {left:rect.left,top:rect.top,sx:rect.width/board.width,sy:rect.height/board.height,compact};
}
function liteTile(info, w, h) {
 const compact=w<650, board=CITADEL_BOARDS[compact?'compact':'desktop'];
 const p=citadelStation(info.kind,info.index,info.enemy,compact);
 const tw=Math.max(4,Math.floor(Math.min(info.enemy?112:134,w*(compact?(info.enemy ? .216 : .31):.095))*.8));
 const th=Math.max(8,Math.floor(Math.min(info.enemy?100:132,h*(compact?(info.enemy ? .088 : .112):.145))*.8));
 return {tw,th,x:Math.round(p.x*w/board.width-tw/2),y:Math.round(p.y*h/board.height-th)};
}

function mountLite(host,payload,units,icons){
 const sprite=v=>art(window.cnineBattleSpriteUrl?.(v)||v),team=payload.battleV2.teams.A,allies=new Map();
 for(const kind of ['cards','mercenaries'])for(const [index,c] of team[kind].entries()){
  const file=c.projectVBattleArt?.primaryUrl||c.battleSprite||icons.get(c.cardId)||'assets/ui/project-v/fallback/unassigned-card-unit-sd-v1.png';
  allies.set(c.id,{kind,index,enemy:false,name:c.title||c.name,src:sprite(file)});
 }
 const {manifest,forms}=payload.cooperativeEncounter.citadel,enemies=new Map(units.filter(u=>u.side==='B').map((u,i)=>[u.id,{kind:'cards',enemy:true,index:manifest[i][0],name:(manifest[i][3]?'정예 ':'')+forms[manifest[i][2]].title,src:sprite(forms[manifest[i][2]].battleSprite)}]));
 const arena=document.createElement('div');arena.className=payload.regionId===ECLIPSE_AREA?'ct-lite ct-eclipse':payload.legionCowRoom?'ct-lite ct-cow-room':payload.sceneAssetKey==='CLAN_DOCKYARD'?'ct-lite ct-dockyard':'ct-lite';arena.setAttribute('aria-label','성채 전투 · 경량 화면');host.replaceChildren(arena);
 const vehicles=mountLightVehicleSupport(arena,payload.battleV2.teams,liteTile);
 const supportImpact=event=>vehicles?.impact(event);
 const surface=document.createElement('canvas'),ctx=surface.getContext('2d');if(ctx){
  arena.append(surface);const cache=new Map();let fighters,frame=0,dead=false,w=0,h=0;
  function queue(){if(!dead&&!frame)frame=requestAnimationFrame(paint);}
  function bitmap(url){if(!url)return null;if(cache.has(url))return cache.get(url);cache.set(url,null);const img=new Image();img.decoding='async';
   img.onload=()=>{if(dead||!img.naturalWidth)return;const proxy=document.createElement('canvas'),r=Math.min(1,160/img.naturalWidth,150/img.naturalHeight);proxy.width=Math.max(1,Math.round(img.naturalWidth*r));proxy.height=Math.max(1,Math.round(img.naturalHeight*r));const c=proxy.getContext('2d');if(c){c.drawImage(img,0,0,proxy.width,proxy.height);cache.set(url,proxy);queue();}};img.src=url;return null;}
  const tiles=new Map(),previous=new Map();let nextBitmap=0;
  function tile(v,boss,tw,th){const key=v.src+'|'+v.name+'|'+boss+'|'+tw+'x'+th,photo=bitmap(v.src),saved=tiles.get(key);if(saved&&saved.photo===photo)return saved;
   const cv=document.createElement('canvas');cv.width=tw;cv.height=th;const c=cv.getContext('2d');
   c.beginPath();c.ellipse(tw/2,th-14,tw*.38,Math.max(2,th*.045),0,0,Math.PI*2);
   c.fillStyle=boss?'#6e382caa':v.enemy?'#49201dbb':'#1a3847bb';c.fill();
   if(photo){const r=Math.min(tw/photo.width,(th-15)/photo.height),iw=Math.round(photo.width*r),ih=Math.round(photo.height*r);c.drawImage(photo,Math.round((tw-iw)/2),Math.round((th-15-ih)/2),iw,ih);}
   c.fillStyle='#0b1525db';c.fillRect(0,th-15,tw,15);c.fillStyle='#fff';c.textAlign='center';c.font=(w<650?'10':'12')+'px sans-serif';c.fillText(v.name||'',tw/2,th-4,tw-2);
   const row={cv,photo,version:++nextBitmap};tiles.set(key,row);return row;}
  function paint(){frame=0;if(dead||!fighters||!w||!h||document.hidden)return;const present=new Set();
   for(const [j,side] of ['A','B'].entries())for(const f of fighters[side]){const v=(j?enemies:allies).get(f.id);if(!v||f.hp<=0)continue;
    const i=(j?'enemy':v.kind)+v.index,{x,y,tw,th}=liteTile(v,w,h),t=tile(v,!!f.isBoss,tw,th),bar=Math.round(tw*Math.max(0,Math.min(1,f.hp/Math.max(1,f.maxHp)))),old=previous.get(i);present.add(i);
    const shield=f.maxShield?Math.round(tw*Math.min(1,f.shield/f.maxShield)):0;
    if(old?.v===t.version&&old.bar===bar&&old.shield===shield)continue;
    if(old?.v!==t.version){ctx.clearRect(x,y,tw,th);ctx.drawImage(t.cv,x,y);}else ctx.clearRect(x,y+th-4,tw,4);
    if(shield){ctx.fillStyle='#70caff';ctx.fillRect(x,y+th-4,shield,2);}
    ctx.fillStyle=j?'#f78664':'#9ddd89';if(bar)ctx.fillRect(x,y+th-2,bar,2);previous.set(i,{v:t.version,bar,shield,x,y,tw,th});
   }
   for(const [i,old] of previous)if(!present.has(i)){ctx.clearRect(old.x,old.y,old.tw,old.th);previous.delete(i);}
  }
  const resize=()=>{const a=surface.getBoundingClientRect(),width=Math.round(a.width),height=Math.round(a.height);if(width>0&&height>0&&(width!==w||height!==h)){surface.width=w=width;surface.height=h=height;previous.clear();tiles.clear();cancelAnimationFrame(frame);paint();}};const observer=new ResizeObserver(resize);observer.observe(surface);resize();
  return {projection:()=>litePlane(surface),supportImpact,append(){},update({state,serverNow}){vehicles?.update(state,serverNow);if(state?.fighters){fighters=state.fighters;const summary='성채 전투 · 아군 '+fighters.A.filter(f=>f.hp>0).length+'명 · 적 '+fighters.B.filter(f=>f.hp>0).length+'명';if(surface.getAttribute('aria-label')!==summary)surface.setAttribute('aria-label',summary);cancelAnimationFrame(frame);paint();}},destroy(){dead=true;vehicles?.destroy();observer.disconnect();cancelAnimationFrame(frame);cache.clear();tiles.clear();previous.clear();surface.width=surface.height=0;arena.remove();}};
 }
 const field=document.createElement('div');field.className='ct-lite-slots';arena.append(field);
 const slots=new Map();
 for(const info of [...allies.values(),...enemies.values()]){
  const key=(info.enemy?'B':info.kind)+info.index;if(slots.has(key))continue;
  const node=document.createElement('figure'),img=document.createElement('img'),name=document.createElement('figcaption'),hp=document.createElement('i'),shield=document.createElement('i');
  node.hidden=true;img.alt='';shield.className='ct-shield';node.append(img,name,shield,hp);node.classList.toggle('ct-hostile',!!info.enemy);field.append(node);slots.set(key,{node,img,name,hp,shield,info});
 }
 function layout(){const {width,height}=field.getBoundingClientRect();for(const {node,info} of slots.values()){
  const {tw,th,x,y}=liteTile(info,width,height);Object.assign(node.style,{left:x+'px',top:y+'px',width:tw+'px',height:th+'px'});
 }}
 const observer=new ResizeObserver(layout);observer.observe(field);layout();
 return {projection:()=>litePlane(field),supportImpact,append(){},update({state,serverNow}){vehicles?.update(state,serverNow);
  if(!state?.fighters)return;const found=new Set();
  for(const f of [...state.fighters.A,...state.fighters.B]){const info=enemies.get(f.id)||allies.get(f.id);if(!info||f.hp<=0)continue;
   const v=slots.get((info.enemy?'B':info.kind)+info.index);found.add(v);v.node.hidden=false;
   if(v.id!==f.id){v.id=f.id;if(info.src&&v.img.getAttribute('src')!==info.src)v.img.src=info.src;v.name.textContent=info.name;v.node.classList.toggle('ct-boss',!!f.isBoss);}
   const hp=Math.min(1,f.hp/Math.max(1,f.maxHp)),shield=Math.min(1,f.shield/Math.max(1,f.maxShield||0));
   if(v.last!==hp){v.last=hp;v.hp.style.transform='scaleX('+hp+')';}
   if(v.barrier!==shield){v.barrier=shield;v.shield.style.transform='scaleX('+shield+')';}
  }
  for(const v of slots.values())if(!found.has(v))v.node.hidden=true;
 },destroy(){vehicles?.destroy();observer.disconnect();arena.remove();}};
}
const compactAmount=new Intl.NumberFormat('ko-KR',{notation:'compact',maximumFractionDigits:1});
export function citadelHitRows(event) {
 const hasImpact=row=>row && (row.damage>0 || row.absorbed>0 || row.dodge || row.type==='DODGE');
 // Area/combination receipts often contain the cast total as well as individual hits.
 const hits=Array.isArray(event.hits)?event.hits.filter(hasImpact):[];
 const targets=Array.isArray(event.targets)?event.targets.filter(hasImpact):[];
 const rows=hits.length?hits:targets.length?targets:hasImpact(event)?[event]:[];
 const healing=event.heals||(event.type==='ICON_SKILL'&&event.iconRole==='SUPPORT'?event.targets:null)||
  (['TEAM_HEAL','MERCENARY_HEAL','EMERGENCY_HEAL','REGEN'].includes(event.type)?[event]:[]);
 const restored=healing.filter(row=>row.targetId&&row.amount>0).map(row=>({id:row.targetId,damage:0,shield:0,heal:row.amount}));
 return restored.concat(rows.map(row=>({id:row.targetId||event.targetId,damage:Number(row.damage)||0,shield:Number(row.absorbed)||0,
  critical:!!(row.critical??event.critical),dodge:!!(row.dodge||event.type==='DODGE')})).filter(row=>row.id));
}
// Existing rooms retain their original one-second checkpoints. Fill the gaps
// from absolute server receipts, keyed by instance so an old hit cannot hurt a respawn.
export function citadelPlaybackFrames(chunk,replay,seed){
 if(replay.impactFrames)return chunk.frames;
 const indices=replay.unitIndices??=new Map(replay.units.map((u,i)=>[u.id,i]));
 const rows=new Map(),slots=new Map(),out=[];
 function restore(values){
  rows.clear();slots.clear();
  for(let i=0;i<values.length;i+=3){
   const index=values[i],unit=replay.units[index];rows.set(index,[values[i+1],values[i+2]]);
   if(unit.side==='B')slots.set(unit.slot,index);
  }
 }
 restore(seed?.[1]||[]);
 const ordered=chunk.events.slice().sort((a,b)=>a.combatAtMs-b.combatAtMs);
 let e=0,f=0;
 while(e<ordered.length||f<chunk.frames.length){
  const at=Math.min(ordered[e]?.combatAtMs??Infinity,chunk.frames[f]?.[0]??Infinity);
  let changed=false;
  while(chunk.frames[f]?.[0]===at){restore(chunk.frames[f++][1]);changed=true;}
  const set=(id,hp,shield,spawn=false)=>{
   const index=indices.get(id),unit=replay.units[index];if(!unit)return;
   if(spawn&&unit.side==='B'&&slots.get(unit.slot)!==index){
    rows.delete(slots.get(unit.slot));slots.set(unit.slot,index);rows.set(index,[unit.maxHp,unit.maxShield||0]);changed=true;
   }
   const row=rows.get(index);if(!row)return;
   if(Number.isFinite(hp)&&row[0]!==hp){row[0]=hp;changed=true;}
   if(Number.isFinite(shield)&&row[1]!==shield){row[1]=shield;changed=true;}
  };
  while(ordered[e]?.combatAtMs===at){
   const event=ordered[e++];
   set(event.actorId,event.actorHpAfter,event.actorShieldAfter);
   set(event.targetId,event.type==='KO'?0:event.targetHpAfter??event.hpAfter,event.targetShieldAfter??event.shieldAfter,event.type==='ENEMY_SPAWN');
   for(const list of [event.hits,event.targets,event.heals])if(Array.isArray(list))for(const hit of list){
    if(hit&&typeof hit==='object')set(hit.targetId||hit.id||event.targetId,hit.targetHpAfter??hit.hpAfter,hit.targetShieldAfter??hit.shieldAfter);
   }
  }
  if(changed){const values=[];for(const [i,[hp,shield]] of rows)values.push(i,hp,shield);out.push([at,values]);}
 }
 return out;
}
export function citadelVisualReceipts(event,saints,light){
 if((event.type===SEORYEONG_EVENT||event.type===AWAKENED_PRIME_EVENT||event.type===JOKSIN_EVENT||event.type===SERKA_EVENT||event.type===ODIN_EVENT)&&event.beats?.length)
  return light?event.beats.map(b=>({combatAtMs:event.combatAtMs+b.atMs,hits:b.hits})):[];
 if(event.type===SAINT_EVENT&&event.beats?.length){
  // The detailed field paints its receipt from the same frame as the sword and impact.
  return light?event.beats.map(b=>({combatAtMs:event.combatAtMs+b.atMs/SAINT_FIELD_RATE,hits:b.hits})):[];
 }
 if(!light&&saints.has(event.actorId)&&!event.dodge&&['TURN','ATTACK','COUNTER'].includes(event.type))return [];
 return [event];
}
function mountHitReceipts(layer, projection, replay, light, supportImpact) {
 layer.style.setProperty('--ct-damage-font',DAMAGE_FONT_FAMILY);
 const allies=new Map(replay.units.filter(u=>u.side==='A').map(u=>[u.id,fieldSlot(u,replay.payload)]));
 const saints=new Set((replay.payload.battleV2.teams.A.mercenaries??[]).filter(m=>[SEORYEONG_CODE,AWAKENED_PRIME_CODE,JOKSIN_CODE,SAINT_CODE,SERKA_CODE,ODIN_CODE].includes(m.cardId||m.code)).map(m=>m.id));
 const active=new Map(),free=[],capacity=replay.payload.cooperativeEncounter.initialIds.length;
 const canvas=light?document.createElement('canvas'):null,ctx=canvas?.getContext('2d');
 if(ctx)layer.append(canvas);
 let events=[],cursor=0,lastPart=-1,rects=[];
 const format=n=>n>=10000?compactAmount.format(n):coinNumber.format(n);
 function showPartyWard(event,elapsed){
  const plane=projection();if(!plane)return;
  const slots=event.targets.map(row=>allies.get(row.targetId)).filter(Boolean);
  if(!slots.length)return;
  const rect=layer.getBoundingClientRect(),points=slots.map(s=>citadelStation(s.kind,s.index,false,plane.compact));
  const xs=points.map(p=>plane.left+p.x*plane.sx-rect.left),ys=points.map(p=>plane.top+p.y*plane.sy-rect.top);
  const x=Math.max(0,Math.min(...xs)-94*plane.sx),y=Math.max(0,Math.min(...ys)-155*plane.sy);
  const right=Math.min(rect.width,Math.max(...xs)+94*plane.sx),bottom=Math.min(rect.height,Math.max(...ys)+30*plane.sy);
  const dome=document.createElement('div');dome.className='ct-zs-aegis';dome.role='img';dome.setAttribute('aria-label',event.label);
  Object.assign(dome.style,{left:x+'px',top:y+'px',width:Math.max(1,right-x)+'px',height:Math.max(1,bottom-y)+'px'});
  layer.prepend(dome);
  const frames=Array.from({length:12},(_,i)=>({backgroundPosition:(i%4)*100/3+'% '+Math.floor(i/4)*50+'%',opacity:i===0||i===11?0:1,easing:'steps(1,end)'}));
  const animation=dome.animate(frames,{duration:1700,fill:'both'});animation.currentTime=Math.max(0,elapsed-event.combatAtMs);
  animation.onfinish=()=>dome.remove();
 }
 function append(part,chunk) {
  if(part<=lastPart)return;
  lastPart=part;events=events.slice(cursor).concat(chunk.flatMap(e=>citadelVisualReceipts(e,saints,light))).sort((a,b)=>a.combatAtMs-b.combatAtMs);cursor=0;
 }
 function paintCanvas(rect){
  const w=Math.round(rect.width),h=Math.round(rect.height);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  else for(const r of rects)ctx.clearRect(r.x-50,r.y-20,100,41);
  rects=[];ctx.textAlign='center';ctx.lineJoin='round';ctx.lineWidth=3;ctx.strokeStyle='#16131b';
  for(const hit of active.values()){
   rects.push(hit);
   if(hit.number){ctx.font='15px '+DAMAGE_FONT_FAMILY;ctx.fillStyle=hit.color;ctx.strokeText(hit.number,hit.x,hit.y,94);ctx.fillText(hit.number,hit.x,hit.y,94);}
   if(hit.barrier){ctx.font='11px '+DAMAGE_FONT_FAMILY;ctx.fillStyle='#b5dbff';const y=hit.y+(hit.number?14:0);ctx.strokeText(hit.barrier,hit.x,y,94);ctx.fillText(hit.barrier,hit.x,y,94);}
  }
 }
 function tick(elapsed,contact=null) {
  let expired=false;
  for(const [id,label] of active)if(elapsed>=label.until){
   if(label.node){label.node.hidden=true;free.push(label);}active.delete(id);expired=true;
  }
  const due=new Map(),ready=contact?[contact]:[];
  while(cursor<events.length && events[cursor].combatAtMs<=elapsed){
   const event=events[cursor++],isWard=event.type==='BATTLE_SUIT_WARD'&&event.trigger==='LEGION_AUTO';
   if(event.combatAtMs<elapsed-(isWard?1700:750))continue;
   if(isWard)showPartyWard(event,elapsed);
   if(event.vehicleSupportHit||event.vehicleSupportGuard)supportImpact?.(event);
   ready.push(event);
  }
  for(const event of ready){
   for(const hit of citadelHitRows(event)){
    const key=hit.heal?'heal:'+hit.id:hit.id,total=due.get(key);
    if(total){total.damage+=hit.damage;total.shield+=hit.shield;total.critical||=hit.critical;if(hit.heal)total.heal+=hit.heal;}else due.set(key,hit);
   }
  }
  if(!due.size&&!(ctx&&expired))return;
  const rect=layer.getBoundingClientRect(),plane=due.size?projection():null;
  for(const [key,hit] of due){
   const id=hit.id;
   if(!plane)break;let slot=allies.get(id);
   if(!slot){const match=/^B:(\d+):CITADEL(?::(?:R\d+|BOSS))?$/.exec(id);if(!match||Number(match[1])>=capacity)continue;slot={kind:'cards',index:Number(match[1]),enemy:true};}
   const p=citadelStation(slot.kind,slot.index,slot.enemy,plane.compact),anchor=plane.anchor?.(id);
   const x=Math.min(Math.max(28,(anchor?.x??(plane.left+p.x*plane.sx))-rect.left),rect.width-28);
   const y=Math.max(0,(anchor?.y??(plane.top+(p.y-(slot.enemy?69:108))*plane.sy))-rect.top-(hit.heal?15:0));
   const number=hit.heal?'+'+format(hit.heal):hit.damage?'−'+format(hit.damage):hit.shield?'':'회피',barrier=hit.shield?'방벽 '+format(hit.shield):'';
   if(ctx){active.set(key,{x,y,number,barrier,color:hit.heal?'#99f3a6':hit.critical?'#41dfff':'#ff4a4a',until:elapsed+800});continue;}
   let label=active.get(key);
   if(!label){label=free.pop();if(!label){const node=document.createElement('div'),hp=document.createElement('b'),shield=document.createElement('small');
    node.className='ct-damage';node.append(hp,shield);layer.append(node);label={node,hp,shield};}active.set(key,label);}
   const {node,hp,shield}=label;
   node.style.left=x+'px';node.style.top=y+'px';
   node.dataset.target=id;node.dataset.damage=String(hit.damage);node.dataset.absorbed=String(hit.shield);
   node.classList.toggle('ct-critical',!!hit.critical);node.classList.toggle('ct-heal',!!hit.heal);node.dataset.heal=String(hit.heal||0);
   hp.textContent=number;shield.textContent=barrier;
   node.title=hit.heal?'회복 '+coinNumber.format(hit.heal):'피해 '+coinNumber.format(hit.damage)+' · 방벽 '+coinNumber.format(hit.shield);
   node.hidden=false;label.until=elapsed+800;
  }
  if(ctx)paintCanvas(rect);
 }
 function nextAt(nextFrame){
  const impact=Math.min(nextFrame,events[cursor]?.combatAtMs??Infinity);
  let expiry=Infinity;for(const label of active.values())expiry=Math.min(expiry,label.until);
  // An expiring label can share a paint with a nearby impact. HP never waits for it.
  return expiry<impact-200?expiry:impact;
 }
 return {append,tick,nextAt};
}
function mountLootBag(section,toast) {
 const list=section.querySelector('[data-bag-items]'),empty=section.querySelector('[data-bag-empty]'),expand=section.querySelector('button');
 const coins=section.querySelector('[data-bag-coins]'),rows=new Map();let snapshot=false,timer;
 const header=section.closest('header'),portal=header.parentElement;
 let headerHeight=0;
 const resize=new ResizeObserver(()=>{const height=Math.ceil(header.getBoundingClientRect().height);
  if(height!==headerHeight){headerHeight=height;portal.style.setProperty('--ct-head',height+'px');}});resize.observe(header);
 expand.onclick=()=>{const open=expand.getAttribute('aria-expanded')!=='true';expand.setAttribute('aria-expanded',String(open));expand.textContent=open?'접기':'전체 보기';section.classList.toggle('ct-expanded',open);};
 function update(state){
  const gains=[];
  for(const item of state.drops||[]){
   const key=item.type+'|'+item.ref;let row=rows.get(key);
   if(!row){const li=document.createElement('li'),label=document.createElement('span'),src=art(item.image);
    if(src){const image=document.createElement('img');image.src=src;image.alt='';image.decoding='async';li.append(image);}
    li.append(label);li.dataset.item=key;list.append(li);row={label,quantity:0};rows.set(key,row);}
   if(item.quantity!==row.quantity){const delta=item.quantity-row.quantity;
    row.label.textContent=item.name+' ×'+coinNumber.format(item.quantity);row.quantity=item.quantity;
    if(snapshot&&delta>0)gains.push(item.name+' ×'+coinNumber.format(delta));}
  }
  empty.hidden=rows.size>0;expand.hidden=!rows.size;
  const value='코인 '+coinNumber.format(state.coins||0);if(coins.textContent!==value)coins.textContent=value;
  if(gains.length){toast.textContent='획득 · '+gains.slice(0,2).join(', ')+(gains.length>2?' 외 '+(gains.length-2)+'종':'');
   toast.hidden=false;clearTimeout(timer);timer=setTimeout(()=>{toast.hidden=true;},2200);}
  // A reconnect restores the entire bag without announcing it as a new pickup.
  snapshot=true;
 }
 return {update,destroy(){clearTimeout(timer);resize.disconnect();expand.onclick=null;}};
}
async function ensureCitadelRenderer(eclipse=false){
 const supported=()=>window.ProjectVPixiBattle?.legionCitadelVersion===3&&(!eclipse||window.ProjectVPixiBattle.legionEclipseObservatory);
 if(supported())return;
 // An installed shell may already have a cached V3 bundle from another game mode.
 if(!bundleUpgrade)bundleUpgrade=new Promise((resolve,reject)=>{const script=document.createElement('script');script.async=true;script.src='/preview/project-v-v3/project-v-pixi-battle.bundle.js?eclipse=20261204&citadel=3&compat=1&attack=citadel-clean-attack-20261117-v1&iphone=iphone-combat-20261114-v1&vehicleBuffs=20261125&petGrowth=20261205-opening-v1';
 script.onload=()=>supported()?resolve():reject(Error('성채 전투 화면을 다시 불러오세요.'));script.onerror=()=>reject(Error('성채 전투 화면을 내려받지 못했습니다.'));document.head.append(script);}).finally(()=>{bundleUpgrade=null;});
 return bundleUpgrade;
}
const glyphPaths = {
  people: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m1-15a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 6.5V12l3.5 2"/>',
  bag: '<path d="M8 6h8l-2 4c4 3 6 5 6 8 0 2-3 3-8 3s-8-1-8-3c0-3 2-5 6-8L8 6Zm2 4h4"/>',
  gate: '<path d="M3 20V7h2V4h3v3h2v3h4V7h2V4h3v3h2v13h-6v-4a3 3 0 0 0-6 0v4H3Z"/>',
  keep: '<path d="M3 20V9h4v3h2V6l3-3 3 3v6h2V9h4v11H3Zm7 0v-4a2 2 0 0 1 4 0v4"/>',
  throne: '<path d="m3 8 4 3 5-6 5 6 4-3-3 9H6L3 8Zm4 12h10"/><path d="m12 10 1.5 2-1.5 2-1.5-2 1.5-2Z"/>',
  refresh: '<path d="M20 6v5h-5"/><path d="M19.3 10a7.5 7.5 0 1 0-.8 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  chevron: '<path d="m7 9 5 5 5-5"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2"/>',
  banner: '<path d="M5 21V4m0 1c4-4 9 3 15-1v10c-6 4-11-3-15 1"/>'
};
function glyph(name) {
  return '<svg class="ct-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(glyphPaths[name]||'')+'</svg>';
}
const dockArea='clan-dockyard',dockArt='/assets/ui/organization/hunts-20261023/';
const unitArt='/assets/ui/legion-citadel/enemies-v1/';
const tierArt={gate:'ash-hound',keep:'black-iron-guard',throne:'castellan-moloch',crucible:'furnace-warden'};
function illustratedIcon(src,css) {
  return '<img class="'+css+'" src="'+src+'" alt="" width="64" height="64" decoding="async">';
}
function tactical(name) {
  const icons=window.SoopTacticalIcons;
  return icons?.resolve(name)===name?icons.html(name,'ct-tactical'):glyph(({duo:'users',inventory:'bag',legion:'gate',clan:'crown'})[name]||'gate');
}
function citadelCrest() {
  const icons=window.SoopTacticalIcons;
  return icons?.resolve('citadel')==='citadel'?icons.html('citadel','ct-crest'):glyph('gate');
}
function expeditionGuide(dock,rechargeHours,showOwnerRewards) {
  const quality=[['auto','기기에 맞춤'],['detail','상세 연출'],['light','경량 연출']];
  const choices=quality.map(([v,n])=>'<option value="'+v+'" '+(readQuality()===v?'selected':'')+'>'+n+'</option>').join('');
  return '<details class="ct-details"><summary>원정 규칙과 화면 설정'+glyph('chevron')+'</summary><div class="ct-rules">'+
    '<div><b>편성 및 입장</b><p>두 플레이어가 각각 용병 2명과 아이콘 2장을 편성하고 준비하면 방장이 출전할 수 있습니다. 일반 계정은 두 사람의 로딩이 끝나 전투가 시작될 때 파티 행동력 1을 사용합니다. <span data-party-recharge-hours>'+legionDurationLabel(rechargeHours*3600000)+'</span>마다 1회 충전되며, 일반 파티와 클랜 전용 파티가 공유합니다.</p></div>'+
    '<div><b>성주와 전리품</b><p>'+(dock?'5분에 성주가 합류하고, 처치 후에도 7분까지 사냥합니다.':'첫 포격은 15초, 이후 30초마다 토벌대 전체가 피해를 받습니다. 지원 아이콘은 매분 회복 횟수와 회복량을 충전하며, 오조은과 간호사의 회복량은 대상 체력에 맞춰집니다. 5분에 등장하는 성주를 처치하고 7분까지 생존하면 승리합니다.')+' 일반 재앙 대비 아이템·장비 드랍 확률은 '+(dock?'150%':'130%')+'입니다. 필드 전리품은 12초 안에 주우세요. 성주 처치 확정 연마석과 처치 코인은 자동 누적되며 전투 종료 후 수령합니다.</p>'+
    (showOwnerRewards?'<p><b>OWNER 처치 코인</b> · 2인 전투 시작 시 솔로 행동력이 있으면 1을 소모해 처치 코인을 적립합니다. 솔로 행동력이 0이면 처치 코인 없이 전투를 진행합니다.</p>':'')+'</div>'+
    '<label class="ct-quality">전투 화면 <select data-quality aria-label="전투 화면">'+choices+'</select></label></div></details>';
}
function finder({open,expedition,ticketCount,tiers,selectedTier,rooms,tierLabel,waiting,test,nextEntryAt,dock,lockedReason,rechargeHours,unlimited}) {
  const tier=tiers.find(t=>t.id===selectedTier)||tiers[0];
  const cards=tiers.map(t=>'<label class="ct-tier"><input type="radio" name="ct-tier" data-tier value="'+esc(t.id)+'" '+(tier?.id===t.id?'checked':'')+'>'+
    '<span class="ct-tier-face" data-tier-art="'+esc(t.id)+'">'+illustratedIcon(expedition?expedition.region.boss.sprite:dock?dockArt+'stage3-boss.webp':unitArt+(tierArt[t.id]||tierArt.gate)+'.webp','ct-tier-portrait')+'<span><small>'+(dock?'클랜 전용':esc(t.stage)+'단계')+'</small><b>'+esc(t.name)+'</b></span></span></label>').join('');
  const refresh='<button type="button" class="ct-refresh" data-act="refresh" aria-label="모집 상태 새로고침">'+glyph('refresh')+'<span>새로고침</span></button>';
  const disabled=nextEntryAt?' disabled':'';
  const create=open?'<button type="button" class="ct-primary ct-create" data-act="create"'+(expedition&&!ticketCount?' disabled':disabled)+'>'+glyph('plus')+'파티 만들기'+glyph('arrow')+'</button>':
    '<div class="ct-locked" data-paused>'+glyph('lock')+esc(lockedReason||'파티 입장 일시 중지')+'</div>';
  const roomList=rooms.map(r=>'<li><span class="ct-party-flag">'+tactical('duo')+'</span><div><b>'+esc(r.host)+'</b><small>'+esc(tierLabel(r.tier))+' · 1/2명</small></div><button class="ct-join" data-act="join" data-id="'+esc(r.id)+'"'+disabled+'>참가'+glyph('arrow')+'</button></li>').join('');
  const empty='<div class="ct-quiet"><div class="ct-muster">'+tactical('clan')+'</div>'+'<b>'+(open?'모집 중인 파티가 없습니다':'현재 모집이 닫혀 있습니다')+'</b><p>'+(open?'먼저 파티를 만들고 함께할 대원을 기다려 보세요.':'모집이 열리면 이곳에서 파티를 찾을 수 있습니다.')+'</p></div>';
  return (test&&open?'<p class="ct-test">테스트 모드 · 행동력과 실제 보상을 사용하지 않습니다.</p>':'')+
    '<div class="ct-finder"><section class="ct-panel ct-departure"><h2>'+tactical('legion')+(dock?'클랜 원정':'원정 난이도')+'</h2>'+
    (cards?'<fieldset class="ct-tiers" aria-label="파티 개설 난이도">'+cards+'</fieldset><p class="ct-recommend"><b>'+(dock?'참가 조건':'권장')+'</b><span data-tier-guide>'+esc((tier.guide||'').replace(/^권장\s+|\s*권장$/g,''))+'</span></p>'+
     (tier.uniqueFamilies?.length?'<div class="ct-reliquary"><strong>성주 전리품</strong><ul>'+tier.uniqueFamilies.map((name,i)=>'<li>'+illustratedIcon('/assets/ui/mercenary-equipment/unique-regalia-20261109/'+(i+1)+'-weapon.webp','ct-armory-icon')+'<span>'+esc(name)+'</span></li>').join('')+'</ul><small>유니크 1~3단계 · 종말의 왕좌와 멸화의 심장은 같은 확률</small></div>':''):'')+create+'</section>'+
    '<section class="ct-panel ct-board"><div class="ct-panel-head"><h2>'+tactical('duo')+(dock?'우리 클랜 파티':'모집 중인 파티')+(open?'<span class="ct-count">'+rooms.length+'</span>':'')+'</h2>'+refresh+'</div>'+
    (open&&rooms.length?'<ul class="ct-rooms">'+roomList+'</ul>':empty)+(waiting?'<button data-act="leave">대기 파티 나가기</button>':'')+'</section></div>'+(expedition?'':expeditionGuide(dock,rechargeHours,unlimited&&!test));
}

export function openCitadel(trigger,firstRead=null){
 if(active){firstRead?.controller.abort();return;}

 style('/css/legion-citadel-v1.css?eclipse=20261204&tiers=20261126&zsWard=20261130&v=cow-renewal-20261120-vehicle-20261125&portraits=20261126');
 const d=document.createElement('dialog');
 active=d;d.className='citadel';d.setAttribute('aria-labelledby','ct-title');
 d.innerHTML='<header class="ct-bar"><div class="ct-brand">'+citadelCrest()+'<b>군단토벌 파티</b></div><button type="button" class="ct-close" data-act="close" aria-label="화면 닫기">'+glyph('close')+'</button></header>'+
   '<div class="ct-scroll"><nav class="ct-areas" aria-label="토벌 전장"><button type="button" data-ct-area="public" aria-pressed="true">'+tactical('legion')+'불타는 성채</button><button type="button" data-ct-area="clan-dockyard" aria-pressed="false">'+tactical('clan')+'클랜 전용 사냥터<small data-clan-access>시즌 5 · 아지트 3단계</small></button><button type="button" data-ct-area="cow-room" aria-pressed="false">카우방<small>입장권 원정</small></button><button type="button" data-ct-area="eclipse-observatory" aria-pressed="false">흑식 천문대<small>최상위 · 250%</small></button></nav><div class="ct-hero"><picture aria-hidden="true"><source media="(max-width:700px)" srcset="'+root+'720.webp"><img alt="" src="'+root+'1440.webp" decoding="async" width="1440" height="810"></picture><img class="ct-castellan" src="'+unitArt+'castellan-moloch.webp" alt="" width="276" height="276" decoding="async">'+
   '<div class="ct-hero-copy"><div class="ct-status" data-ct-status>모집 확인 중</div><h1 id="ct-title">불타는 성채</h1><p>밀려드는 군단을 사냥하고, 잿불 성주 몰록을 처치하세요.</p></div></div>'+
   '<div class="ct-expedition-hud"><section class="ct-energy" aria-label="파티 행동력"><div><b>파티 행동력</b><strong data-party-energy>확인 중</strong></div><div><span data-charge-label>다음 충전</span><time data-charge-time>—</time></div></section>'+
   '<ul class="ct-facts"><li>'+tactical('duo')+'<span>원정 인원 <b>2인 협동</b></span></li><li>'+glyph('clock')+'<span>사냥 시간 <b>7분</b></span></li><li>'+tactical('inventory')+'<span>전리품 <b>개인 획득</b></span></li></ul></div>'+
   '<div class="ct-content"><p class="ct-message" data-party-recovery-notice hidden></p><section data-region></section><p class="ct-message" role="status" aria-live="polite"></p></div></div><div data-arena hidden></div>';
 document.body.append(d);d.showModal();const $=q=>d.querySelector(q),main=$('[data-region]'),box=$('[data-arena]'),msg=$('.ct-message[role="status"]'),scope=new AbortController(),sig=scope.signal,clock=createServerClock();
 let readingEpoch=null,entryOpen=true,resolved=false,tiers=[],selectedTier='gate',nextEntryAt=null,unlimited=false,rechargeHours=6,partyEnergy=null,recoveryEvent=null;
 let area='public',publicOpen=false,clanOpen=false,publicRooms=[],ownRooms=[],hideout=null,heroArea='public';
 let cowOpen=false,cowRooms=[],cowTickets=0,eclipseOpen=false,eclipseRooms=[],eclipseTickets=0;
 const selectedExpedition=()=>ticketExpedition(area);
 const ticketCount=()=>area===ECLIPSE_AREA?eclipseTickets:cowTickets;
 const dockSelected=()=>area===dockArea;
 const reason=()=>!hideout?.seasonOpen?'시즌 5 개막 후 입장 가능':hideout.stage<3?'소속 클랜 아지트 3단계 필요':'군단토벌 입장 일시 중지';
 function syncArea(){
  entryOpen=area===ECLIPSE_AREA?eclipseOpen:area===COW_AREA?cowOpen:dockSelected()?clanOpen:publicOpen;
  rooms=area===ECLIPSE_AREA?eclipseRooms:area===COW_AREA?cowRooms:dockSelected()?ownRooms:publicRooms;
  for(const button of d.querySelectorAll('[data-ct-area]')){
   button.disabled=!!state;button.setAttribute('aria-pressed',String(button.dataset.ctArea===area));
  }
  txt($('[data-clan-access]'),clanOpen?'드랍률 150%':!hideout?.seasonOpen?'시즌 5 개방':'아지트 3단계 필요');
  if(heroArea===area)return;heroArea=area;
  const expedition=selectedExpedition(),dock=dockSelected(),banner=expedition?.region.background||(dock?dockArt+'stage3-dockyard.webp':null);
  $('.ct-hero source').srcset=banner||root+'720.webp';$('.ct-hero picture img').src=banner||root+'1440.webp';
  $('.ct-castellan').src=expedition?expedition.region.boss.sprite:dock?dockArt+'stage3-boss.webp':unitArt+'castellan-moloch.webp';
  txt($('#ct-title'),expedition?expedition.region.name:dock?'봉쇄된 물류기지':'불타는 성채');txt($('.ct-hero-copy p'),area===ECLIPSE_AREA?'두 대원이 전장에 도착하면 개설자의 파티권 1장을 사용합니다. 멸화의 심장 대비 아이템·장비 드랍률 250%.':area===COW_AREA?'방장이 입장권 1장을 사용해 2명이 출전합니다. 1인 최대 10조 코인 · 종말의 왕좌 기준 드랍률 150%.':dock?'같은 클랜원과 항만을 탈환하세요. 아이템·장비 드랍 확률 150%.':'밀려드는 군단을 사냥하고, 잿불 성주 몰록을 처치하세요.');
 }
 const tierLabel=id=>{if(selectedExpedition())return selectedExpedition().region.name;if(dockSelected())return '봉쇄된 물류기지';const t=tiers.find(v=>v.id===(id??'gate'));return t?t.stage+'단계 · '+t.name:state?.tierName||'재앙의 성문';};
 const paused=()=>!entryOpen&&(!state||state.status==='LOBBY'||state.status==='LOADING');
 let lootBag=null,hitReceipts=null,energyTimer,impactTimer,impactRaf;
 const energyHud=$('.ct-energy'),energyHome=$('.ct-facts');
 const energyValue=$('[data-party-energy]'),chargeLabel=$('[data-charge-label]'),chargeTime=$('[data-charge-time]');
 let state=null,rooms=[],options=null,fetchOptions=null,closed=false,busy=false,epoch=0,timer,uiTimer,picker='mercenaries',selected={cardIds:[],mercenaryCodes:[]},pinnedId=null,displayKey='',createId=crypto.randomUUID(),battle=null,replay=null,mounting=null,prewarm=null,battleEpoch=0,frameIndex=-1,prKey='',preparation=null,loadingError=false,displayTest=false,loadedPart=-1,pendingPart=null,groundKey='',lastPartAttempt=0;
 const request=(name,o={})=>jointAccountRequest('legion-party/'+name,{...o,signal:sig});
 const say=m=>{if(!closed&&msg.textContent!==m)msg.textContent=m;};
 const txt=(el,v)=>{if(el&&el.textContent!==v)el.textContent=v;};
 // Expanded capacity has a recharge deadline even when another entry is available.
 const chargeDeadline=()=>partyEnergy?partyEnergy.nextRechargeAt:nextEntryAt;
 function nextEnergySyncAt(){
  if(selectedExpedition())return Infinity;
  const deadline=displayTest||unlimited?null:chargeDeadline();
  return Math.min(deadline??Infinity,recoveryEvent?.endsAt??Infinity);
 }
 function drawEnergy(){
  clearTimeout(energyTimer);
  if(closed||document.hidden||!resolved)return;
  const now=clock.now();
  const expedition=selectedExpedition();txt(energyHud.querySelector('div>b'),expedition?expedition.tickets.party.name:'파티 행동력');
  if(expedition){txt(energyValue,ticketCount()+'장');txt(chargeLabel,'출전 비용');txt(chargeTime,'방장 1장');$('[data-party-recovery-notice]').hidden=true;return;}
  const recovery=recoveryEvent&&now<recoveryEvent.endsAt?recoveryEvent.label:'',notice=$('[data-party-recovery-notice]');if(notice.hidden!==!recovery)notice.hidden=!recovery;txt(notice,recovery);
  const hours=$('[data-party-recharge-hours]');if(hours)txt(hours,legionDurationLabel(rechargeHours*3600000));
  const chargeAt=chargeDeadline();
  const remaining=chargeAt==null?0:Math.max(0,chargeAt-now);
  const seconds=Math.ceil(remaining/1000);
  const charge=displayTest?'test':unlimited?'unlimited':chargeAt!=null?'charging':'ready';
  if(energyHud.dataset.charge!==charge)energyHud.dataset.charge=charge;
  txt(energyValue,displayTest?'테스트':unlimited?'무제한':partyEnergy?partyEnergy.current+' / '+partyEnergy.maximum:chargeAt!=null?'0 / 1':'1 / 1');
  txt(chargeLabel,displayTest?'테스트 입장':unlimited?'출전 조건':chargeAt!=null?'다음 충전':'일반 · 클랜 공용');
  txt(chargeTime,displayTest?'소모 없음':unlimited?'2명 모두 준비':seconds?[
   Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60
  ].map(n=>String(n).padStart(2,'0')).join(':'):chargeAt!=null?'충전 확인 중':'충전 완료');
  if(!displayTest&&!unlimited&&seconds){
   energyTimer=setTimeout(drawEnergy,Math.max(16,remaining-(seconds-1)*1000+5));
  }
 }
 function release(){battleEpoch++;lootBag?.destroy();lootBag=null;hitReceipts=null;clearTimeout(impactTimer);cancelAnimationFrame(impactRaf);clearInterval(uiTimer);uiTimer=null;battle?.destroy();battle=null;preparation?.close?.();preparation=null;prewarm=null;prKey='';replay=null;mounting=null;frameIndex=-1;loadedPart=-1;pendingPart=null;groundKey='';lastPartAttempt=0;loadingError=false;if(box.contains(energyHud))energyHome.before(energyHud);box.hidden=true;box.replaceChildren();d.classList.remove('in-battle','ct-light-field');void window.ProjectVPixiBattle?.releaseBattle?.({onlyIfIdle:true})?.catch?.(()=>{});}
 function close(){if(closed)return;closed=true;scope.abort();clearTimeout(energyTimer);firstRead?.controller.abort();clearTimeout(timer);release();d.close();d.remove();active=null;if(trigger?.isConnected)trigger.focus?.({preventScroll:true});}
 d.addEventListener('cancel',e=>{e.preventDefault();close();});
 window.addEventListener('pagehide',close,{signal:sig});
 const pauseNet=()=>{clearTimeout(timer);};
 function schedule(){pauseNet();if(closed||document.hidden||busy||!resolved)return;
  const now=clock.now(),status=state?.status;
  const untilSync=nextEnergySyncAt()-now;
  let ms=untilSync>0?untilSync+50:8000;
  if(!paused()&&!terminal(status)){
   if(state){
    const roomDelay=status==='ACTIVE'?Math.max(120,Math.min(9000,state.startsAt+(state.next??state.duration)-now+100,state.startsAt+state.duration-now+80)):status==='LOADING'?1000:2000;
    ms=Math.min(ms,roomDelay);
   }else if(selectedExpedition()||unlimited||displayTest||!nextEntryAt){
    ms=Math.min(ms,8000);
   }
  }
  if(Number.isFinite(ms))timer=setTimeout(refresh,Math.min(ms,2147483647));
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden){pauseNet();clearTimeout(energyTimer);clearTimeout(impactTimer);cancelAnimationFrame(impactRaf);}else if(!busy){drawEnergy();impactTick();void refresh();}},{signal:sig});
 async function refresh(initial=null){
  if(closed||busy||document.hidden||readingEpoch===epoch)return;const e=++epoch,at=initial?.sentAt??performance.now();readingEpoch=e;pauseNet();
  try{const readLobby=!state||clock.now()>=nextEnergySyncAt();
   const v=await (initial?.lobby||request(readLobby?'lobby':'state?id='+state.id));if(closed||e!==epoch)return;if(v.rooms){publicRooms=v.rooms;cowRooms=v.cowRooms||[];cowOpen=v.cowOpen===true;cowTickets=v.cowTickets||0;eclipseRooms=v.eclipseRooms||[];eclipseOpen=v.eclipseOpen===true;eclipseTickets=v.eclipseTickets||0;ownRooms=v.clanRooms||[];clanOpen=v.clanOpen===true;hideout=v.clanHideout||null;publicOpen=v.open===true;}
   else if('open'in v){if(v.state?.area===dockArea)clanOpen=v.open;else if(v.state?.area===COW_AREA)cowOpen=v.open;else if(v.state?.area===ECLIPSE_AREA)eclipseOpen=v.open;else publicOpen=v.open;}
   if(v.tiers)tiers=v.tiers;if('test'in v)displayTest=v.test;
   if(Number.isFinite(v.partyRechargeHours)&&v.partyRechargeHours>0)rechargeHours=v.partyRechargeHours;
   if('partyEnergy'in v)partyEnergy=v.partyEnergy;
   if('recoveryEvent'in v)recoveryEvent=v.recoveryEvent;
   if('nextEntryAt'in v){nextEntryAt=v.nextEntryAt;unlimited=v.unlimited===true;if(!v.state)clock.sample(v.serverNow,{reset:true});}
   resolved=true;apply(v.state,at,'nextEntryAt' in v);if(!loadingError)say('');}
  catch(err){if(closed||e!==epoch)return;if(err.status===404&&state){apply(null);rooms=[];}say(err.message);if(!resolved){txt($('[data-ct-status]'),'연결 확인 필요');txt(main.querySelector('[role="status"]'),'모집 정보를 불러오지 못했습니다.');}if(!main.firstChild)main.innerHTML='<button data-act="refresh">다시 불러오기</button>';}
  finally{if(readingEpoch===e)readingEpoch=null;if(!closed&&e===epoch)schedule();}
 }
 function ensureOptions(){
  if(!entryOpen||options||fetchOptions)return;
  const selectedArea=area,read=request(dockSelected()?'options?area='+dockArea:'options');
  fetchOptions=read;
  const current=()=>!closed&&entryOpen&&area===selectedArea&&fetchOptions===read;
  read.then(value=>{
   if(current()){options=value;if(state?.status==='LOBBY')draw(true);}
  }).catch(error=>{if(current()&&state?.status==='LOBBY')say(error.message);}).finally(()=>{if(fetchOptions===read)fetchOptions=null;});
 }
 function warmSelectedMercenaries(){
  if(!preparation||!options||!state||document.hidden||navigator.connection?.saveData)return;
  const own=options.mercenaries.filter(m=>selected.mercenaryCodes.includes(m.id));
  if(own.length)preparation.update?.([{id:state.you,selection:{mercenaries:own.map(m=>({code:m.id,name:m.name,sourceArt:m.image,rank:m.rank}))}}],state.you);
 }
 function warm(){
  void ensureDamageFont();
  if(prewarm)return prewarm;
  const roomId=state?.id,available=()=>!closed&&state?.id===roomId&&!paused()&&!terminal(state?.status);
  prewarm=(async()=>{if(lightweight()||!webglAvailable())return;await (window.ensureFeatureResources||window.CNineCoreRaidBridge?.ensureFeatureResources)('battleV2');
   if(!available())return;await ensureCitadelRenderer(area===ECLIPSE_AREA);if(!available())return;
   if(!document.hidden&&!navigator.connection?.saveData){
    const compact=matchMedia('(pointer:coarse), (max-width:860px)').matches||navigator.deviceMemory<=4;
    preparation=window.ProjectVPixiBattle?.prepareCooperativeRoom?.(selectedExpedition()?.region.background||root+(compact?'720':'1440')+'.webp');
    warmSelectedMercenaries();
   }
  })().catch(e=>{prewarm=null;throw e;});return prewarm;
 }
 function apply(next,sent,lobbyDeadline=false){
  if(closed)return;if(next?.status==='CANCELLED')next=null;
  const old=state;if(next?.serverNow)clock.sample(next.serverNow,{sentAt:sent});
  if(next?.partyEnergy){
   partyEnergy=next.partyEnergy;
   nextEntryAt=partyEnergy.current>0?null:partyEnergy.nextRechargeAt;
  }else if(!lobbyDeadline&&next?.startsAt&&'nextEntryAt'in next){
   // A started room also reports legacy single-entry refills and resets.
   partyEnergy=null;
   nextEntryAt=next.nextEntryAt>clock.now()?next.nextEntryAt:null;
  }else if(!lobbyDeadline&&next?.nextEntryAt>clock.now())nextEntryAt=next.nextEntryAt;
  if(next?.id!==pinnedId){if(pinnedId)release();pinnedId=next?.id||null;selected=next?.selection?structuredClone(next.selection):{cardIds:[],mercenaryCodes:[]};picker='mercenaries';}
  if(!next&&old){createId=crypto.randomUUID();options=null;fetchOptions=null;rooms=[];}
  if(next&&area!==(next.area||'public')){options=null;fetchOptions=null;}
  state=next;if(next)area=next.area||'public';syncArea();
  d.classList.toggle('ct-in-room',!!next&&!paused());
  const notice=$('[data-ct-status]');
  const label=paused()?(dockSelected()?reason():'입장 일시 중지'):terminal(next?.status)?'원정 종료':next?'대원 집결':displayTest?'테스트 모집':'파티 모집 중';
  txt(notice,label);notice.dataset.status=paused()?'paused':next?'party':'open';
  if(paused()){if(prewarm||!box.hidden)release();draw();return;}
  if(next?.status==='LOBBY'){
   ensureOptions();
   if(next.members.length===2&&!navigator.connection?.saveData&&!document.hidden)void warm().catch(()=>{});
  }
  if(next&&['LOADING','ACTIVE'].includes(next.status)){showBattle();lootBag?.update(next);ground();return;}
  if(!box.hidden)release();
  draw();
 }
 function draw(force=false){
  if(closed||!paused()&&['ACTIVE','LOADING'].includes(state?.status))return;
  const blockedUntil=!selectedExpedition()&&!unlimited&&!displayTest?nextEntryAt:null;
  const key=JSON.stringify([area,ticketCount(),hideout?.seasonOpen,hideout?.stage,entryOpen,selectedTier,tiers,readQuality(),state?.id,state?.status,state?.members,state?.claimed,state?.drops,state?.coins,rooms,picker,selected,!!options,busy,displayTest,blockedUntil,unlimited,rechargeHours]);
  drawEnergy();if(key===displayKey&&!force)return;displayKey=key;
  const focus=document.activeElement?.dataset,restore=main.contains(document.activeElement)?[focus?.act,focus?.id]:null;
  const oldScroll=main.querySelector('.ct-grid')?.scrollTop||0;
  const openGuide=!!main.querySelector('.ct-details[open]');
  const control=main.contains(document.activeElement)?document.activeElement:null;
  const choice=control?.matches('[data-tier]')?control.value:null;
  const inGuide=control?.matches('summary')?'summary':control?.matches('[data-quality]')?'[data-quality]':null;
  if(!state||paused()){
   main.innerHTML=finder({open:entryOpen&&resolved,expedition:selectedExpedition(),ticketCount:ticketCount(),dock:dockSelected(),lockedReason:dockSelected()?reason():'',tiers:area===ECLIPSE_AREA?[{id:'crucible',stage:5,name:'개기식 · '+ECLIPSE_REGION.boss.name,guide:'기존 군단토벌 정산에서 개인권·파티권 각각 '+(100/ECLIPSE_TICKET_ONE_IN_PER_KIND)+'%. 파티원은 표 없이 참가할 수 있습니다.'}]:area===COW_AREA?[{id:'throne',stage:3,name:'젖소왕 토벌',guide:'파티 입장권은 방장만 1장 사용합니다.'}]:dockSelected()?[{id:'gate',stage:3,name:'물류기지 탈환',guide:'소속 클랜 아지트 3단계 이상 · 클랜원 2명'}]:tiers,selectedTier,rooms,tierLabel,waiting:!!state,test:displayTest,nextEntryAt:blockedUntil,rechargeHours,unlimited});
  }
  else if(terminal(state.status)){
   const coins=state.coins?'<p><b>처치 코인 '+coinNumber.format(state.coins)+'</b></p>':'';
   main.innerHTML='<small>'+esc(state.tierName||tierLabel(state.tier))+'</small><h2>'+(state.status==='VICTORY'?'7분 사냥 완료':state.resultReason==='BOSS_SURVIVED'?'시간 종료 · 성주 미처치':'토벌대 전멸')+'</h2><p>처치 '+state.kills+' · 성주 '+(state.bosses?'처치':'미처치')+' · 내 습득 '+state.picked+'회</p><h3>내 전리품</h3>'+coins+(state.drops?.length||!coins?items(state.drops):'')+
    '<p>'+(state.test?'테스트 모드 · 실제 보상 미지급':state.claimed?'내 계정에 지급되었습니다.':'습득한 보상을 내 계정으로 수령하세요.')+'</p>'+(state.canClaim?'<button class="ct-primary" data-act="claim">내 전리품 수령</button>':'<button class="ct-primary" data-act="leave">파티 목록으로</button>');
  }
  else{const mine=state.members.find(m=>m.id===state.you),group=picker==='mercenaries'?'mercenaryCodes':'cardIds',other=group==='mercenaryCodes'?'cardIds':'mercenaryCodes',eligible=selected[group],opts=options?.[picker]||[];
   const seats=state.members.map(m=>'<div class="ct-seat"><span class="ct-seat-icon">'+tactical(m.id===state.hostId?'clan':'duo')+'</span><div><small>'+(m.id===state.hostId?'방장':'대원')+(m.id===state.you?' · 나':'')+'</small><b>'+esc(m.name)+'</b></div><span class="ct-seat-state" data-ready="'+!!m.ready+'">'+(m.ready?'준비 완료':'편성 중')+'</span></div>').join('');
   const startLabel=state.members.length===1?'파티원 1명 필요':'두 분대 출전';
   const emptySeat='<div class="ct-seat ct-seat-empty"><span class="ct-seat-icon">'+glyph('plus')+'</span><div><small>두 번째 자리</small><b>대원 모집 중</b></div></div>';
   main.innerHTML='<div class="ct-head"><div><small>'+esc(tierLabel(state.tier))+'</small><h2>파티 대기실 <span class="ct-count">'+state.members.length+'/2</span></h2></div><button class="ct-leave" data-act="leave">파티 나가기</button></div><div class="ct-members">'+seats+(state.members.length===1?emptySeat:'')+'</div>'+
    '<div class="ct-tabs" aria-label="내 편성"><button data-act="mercenaries" aria-pressed="'+(picker==='mercenaries')+'">용병 '+selected.mercenaryCodes.length+' / 2</button><button data-act="icons" aria-pressed="'+(picker==='icons')+'">아이콘 '+selected.cardIds.length+' / 2</button></div>'+
    (!options?'<p>보유 목록을 불러오는 중입니다. <button data-act="options">다시 불러오기</button></p>':!opts.length?'<p>편성할 수 있는 '+(picker==='mercenaries'?'용병':'아이콘')+'이 없습니다.</p>':'<div class="ct-grid">'+opts.map(o=>'<button class="ct-card" data-act="pick" data-id="'+esc(o.id)+'" aria-pressed="'+eligible.includes(o.id)+'" '+(mine.ready?'disabled':'')+'>'+pickerArtwork(o,picker)+'<span><small>'+esc(o.rank||'ICON')+' '+(o.rank?'Lv.':'+')+esc(o.level)+'</small><b>'+esc(o.name)+'</b></span></button>').join('')+'</div>')+
    '<div class="ct-controls">'+(mine.ready?'<button data-act="unready">준비 취소</button>':'<button class="ct-primary" data-act="ready" '+(eligible.length===2&&selected[other].length===2?'':'disabled')+'>준비 완료</button>')+(state.hostId===state.you?'<button class="ct-primary" data-act="start" '+(state.members.length===2&&state.members.every(m=>m.ready)?'':'disabled')+'>'+startLabel+'</button>':'<small>두 명 모두 준비하면 방장이 출전할 수 있습니다.</small>')+'</div>';
  }
  if(openGuide&&main.querySelector('.ct-details'))main.querySelector('.ct-details').open=true;
  if(choice)main.querySelector('[data-tier][value="'+CSS.escape(choice)+'"]')?.focus({preventScroll:true});
  if(inGuide)main.querySelector(inGuide)?.focus({preventScroll:true});
  if(busy)main.querySelectorAll('input,button').forEach(b=>b.disabled=true);
  const grid=main.querySelector('.ct-grid');if(grid)grid.scrollTop=oldScroll;
  if(restore&&restore[0])main.querySelector('[data-act="'+CSS.escape(restore[0])+'"]'+(restore[1]?'[data-id="'+CSS.escape(restore[1])+'"]':''))?.focus({preventScroll:true});
 }
 const items=rows=>rows?.length?'<ul class="ct-items">'+rows.map(i=>'<li>'+(art(i.image)?'<img alt="" src="'+esc(art(i.image))+'">':'')+'<span><small>'+'내 가방'+'</small><b>'+esc(i.name)+' × '+i.quantity+'</b></span></li>').join('')+'</ul>':'<p>사냥 중 습득한 전리품이 없습니다.</p>';
 function unpack(frame){
  const fighters={A:[],B:[]},row=frame?.[1]||[],limits=frame?.[2]||[];
  let cap=0;
  for(let i=0;i<row.length;i+=3){
   const index=row[i],u={...replay.units[index],hp:row[i+1],shield:row[i+2]};
   if(cap<limits.length&&limits[cap]===index){u.maxHp=limits[cap+1];u.maxShield=limits[cap+2];cap+=3;}
   fighters[u.side].push(u);
  }
  return fighters;
 }
 function ground(){
  const host=box.querySelector('[data-ground]');if(!host||!state)return;
  const elapsed=clock.now()-(state.startsAt||0),items=(state.ground||[]).filter(x=>x.expires>elapsed);
  const key=items.map(x=>[x.token,x.name,x.quantity,x.extraKinds||0].join('/')).join('|');
  if(key!==groundKey){groundKey=key;host.innerHTML=items.map(x=>'<button data-act="pickup" data-id="'+esc(x.token)+'" style="left:'+([12,43,73][x.pos%3])+'%;top:'+(Math.floor(x.pos/3)?56:26)+'%">'+(art(x.image)?'<img alt="" src="'+esc(art(x.image))+'">':'')+'<span>'+esc(x.name)+' × '+x.quantity+(x.extraKinds?' 외 '+x.extraKinds+'종':'')+'</span></button>').join('');}
  txt(box.querySelector('[data-farm-count]'),'처치 '+state.kills+(state.magnet?' · 자석 수집':''));
 }
 function ahead(elapsed){
  const dest=Math.max(0,Math.floor(elapsed/replay.chunkMs)),next=dest>loadedPart?dest:loadedPart+1;
  if(next>=replay.chunkCount||next<=loadedPart||pendingPart!==null||next===loadedPart+1&&elapsed<next*replay.chunkMs-9000||performance.now()-lastPartAttempt<1200)return;
  const gen=battleEpoch;pendingPart=next;lastPartAttempt=performance.now();
  void request('chunk?id='+state.id+'&part='+next).then(v=>{if(closed||gen!==battleEpoch)return;
   const frames=citadelPlaybackFrames(v.chunk,replay,replay.frames.at(-1));
   const consumed=Math.max(0,frameIndex);replay.frames=replay.frames.slice(consumed).concat(frames);frameIndex-=consumed;
   battle.append(v.chunk.events);hitReceipts?.append(next,v.chunk.events);loadedPart=next;impactTick();
  }).catch(()=>{}).finally(()=>{if(gen===battleEpoch)pendingPart=null;});
 }
 function impactTick(){
  clearTimeout(impactTimer);cancelAnimationFrame(impactRaf);
  if(!battle||!replay||!state||closed||document.hidden)return;
  const now=clock.now(),elapsed=state.startsAt?now-state.startsAt:-1,frames=replay.frames;
  let idx=frameIndex;
  while(idx+1<frames.length&&frames[idx+1][0]<=elapsed)idx++;
  if(frameIndex!==idx||prKey!==state.status){
   frameIndex=idx;prKey=state.status;
   const fighters=unpack(frames[idx]||replay.openingFrame);
   battle.update({serverNow:now,state:{...state,fighters}});
  }
  if(state.status!=='ACTIVE'||!state.startsAt)return;
  if(elapsed>=0)hitReceipts.tick(elapsed);
  const next=hitReceipts.nextAt(frames[idx+1]?.[0]??Infinity);
  if(Number.isFinite(next))impactTimer=setTimeout(()=>{
   if(battle?.projection)impactRaf=requestAnimationFrame(impactTick);else impactTick();
  },Math.max(1,Math.ceil(next-elapsed)));
 }
 function clockHud(){
  if(!battle||!replay||!state||closed||document.hidden)return;
  const elapsed=state.startsAt?Math.max(0,clock.now()-state.startsAt):0;
  ahead(elapsed);ground();
  txt(box.querySelector('[data-stage]'),state.status==='LOADING'?'두 분대 집결 중':elapsed>=300000?'성주 합류 · 군단 사냥':'군단 연속 사냥');
  const t=Math.max(0,Math.ceil((state.duration-elapsed)/1000));
  txt(box.querySelector('[data-time]'),state.status==='LOADING'?'전장 준비':Math.floor(t/60)+':'+String(t%60).padStart(2,'0'));
 }
 function showBattle(){
  if(box.hidden){void ensureDamageFont();clearTimeout(energyTimer);d.classList.add('in-battle');box.hidden=false;box.innerHTML='<section class="coop-battle-portal"><header class="coop-battle-top"><div><small>'+(selectedExpedition()?'군단토벌':dockSelected()?'클랜 원정':'불타는 성채')+' · '+esc(state.tierName||tierLabel(state.tier))+'</small><b data-stage>두 분대 집결 중</b></div><div><small data-farm-count></small><strong data-time></strong><button data-act="leave" hidden>집결 취소</button><button data-act="close">닫기</button></div><section class="ct-loot" aria-label="내가 획득한 전리품"><div class="ct-loot-head"><b>획득 전리품</b><span data-bag-coins></span><button type="button" aria-expanded="false" aria-controls="ct-party-bag" hidden>전체 보기</button></div><p data-bag-empty>아직 획득한 아이템이 없습니다</p><ul id="ct-party-bag" data-bag-items></ul></section></header><div class="coop-battle-mount"></div><div class="ct-hit-layer" aria-hidden="true"></div><output class="ct-pickup" aria-live="polite" hidden></output><div data-ground aria-label="내 필드 전리품"></div><div class="coop-battle-notice" role="status">선택한 용병과 아이콘을 불러오는 중입니다.</div></section>';style('/raid/cooperative/style.css');
   box.querySelector('.coop-battle-top>div').after(energyHud);
   lootBag=mountLootBag(box.querySelector('.ct-loot'),box.querySelector('.ct-pickup'));}
  drawEnergy();
  box.querySelector('[data-act="leave"]').hidden=state.status!=='LOADING';
  if(battle){impactTick();clockHud();return;}if(mounting||loadingError)return;
  const gen=++battleEpoch,id=state.id,valid=()=>!closed&&gen===battleEpoch&&state?.id===id;
  mounting=(async()=>{
   try{
    const part=Math.min(Math.ceil(state.duration/30000)-1,Math.max(0,Math.floor((clock.now()-(state.startsAt||clock.now()))/30000)));
    const detail=!lightweight()&&webglAvailable();
    const rendererReady=detail?Promise.all([import('/raid/cooperative/battle.mjs?citadel=3&vehicleBuffs=20261125'),warm()])
     .then(([renderer])=>renderer).catch(()=>{liteOnly=true;return null;}):null;
    const [v,renderer,icons]=await Promise.all([request('battle?id='+id+'&part='+part),rendererReady,detail?null:loadIconSprites()]);
    if(!valid())return;
    replay=v.replay;replay.payload.citadelDamageHud=true;loadedPart=v.part;replay.payload.battleV2.result.timeline=v.chunk.events;const {manifest,forms}=replay.payload.cooperativeEncounter.citadel;for(const [slot,n,t,elite] of manifest){const f=forms[t];replay.units.push({id:n===-1?'B:4:CITADEL:BOSS':'B:'+slot+':CITADEL'+(n?':R'+n:''),side:'B',slot,maxHp:f.maxHp*(elite?2:1),maxShield:f.maxShield,isBoss:f.isBoss});}
    const starting=new Set(replay.payload.cooperativeEncounter.initialIds),opening=[];
    replay.units.forEach((u,i)=>{if(u.side==='A'||starting.has(u.id))opening.push(i,u.maxHp,u.maxShield||0);});
    replay.openingFrame=[0,opening];
    let seed=replay.openingFrame;
    if(!replay.impactFrames&&v.part>0&&(v.chunk.frames[0]?.[0]??Infinity)>clock.now()-state.startsAt){
     // A saved room can have its first checkpoint after the point of reentry.
     const earlier=[];
     for(let i=v.part-1;i>=0;i--){
      const {chunk}=await request('chunk?id='+id+'&part='+i);if(!valid())return;
      earlier.push(chunk);if(chunk.frames.length)break;
     }
     for(const chunk of earlier.reverse())seed=citadelPlaybackFrames(chunk,replay,seed).at(-1)||seed;
     replay.openingFrame=seed;
    }
    replay.frames=citadelPlaybackFrames(v.chunk,replay,seed);
    const host=box.querySelector('.coop-battle-mount');let mounted;if(renderer){try{mounted=await renderer.mountCoopBattle(host,replay.payload,{title:'군단토벌 · '+(selectedExpedition()?.region.name||'불타는 성채'),playerName:replay.payload.accountNickname||'성채 토벌대',clock});}catch{if(!valid())return;liteOnly=true;preparation?.close?.();preparation=null;void window.ProjectVPixiBattle?.releaseBattle?.({onlyIfIdle:true})?.catch?.(()=>{});}}if(!mounted){d.classList.add('ct-light-field');const sprites=icons||await loadIconSprites();if(!valid())return;mounted=mountLite(host,replay.payload,replay.units,sprites);}
    if(!valid()){mounted.destroy();return;}battle=mounted;
    hitReceipts=mountHitReceipts(box.querySelector('.ct-hit-layer'),mounted.projection||(()=>window.ProjectVPixiBattle.citadelProjection()),replay,!!mounted.projection,mounted.supportImpact);
    if(!mounted.projection)for(const type of ['seoryeong-impact','awakened-prime-impact',JOKSIN_IMPACT_EVENT,SAINT_IMPACT_EVENT,SERKA_IMPACT_EVENT,ODIN_IMPACT_EVENT])host.addEventListener(type,e=>{
     if(battle!==mounted||state?.status!=='ACTIVE'||!state.startsAt)return;
     hitReceipts.tick(clock.now()-state.startsAt,e.detail);
     impactTick();
    },{signal:sig});
    hitReceipts.append(v.part,v.chunk.events);battle.update({state,serverNow:clock.now(),payload:replay.payload});frameIndex=-1;prKey='';impactTick();clockHud();
    const notice=box.querySelector('.coop-battle-notice');notice.hidden=true;uiTimer=setInterval(clockHud,250);
    if(state.status==='LOADING'){const response=await request('loaded',{method:'POST',body:{id}});if(valid()){apply(response.state);schedule();}}
   }catch(e){if(!valid())return;loadingError=true;box.querySelector('.coop-battle-notice').hidden=false;box.querySelector('.coop-battle-notice').innerHTML=esc(e.message)+' <button data-act="retry">다시 연결</button>';say(e.message);}
   finally{if(valid())mounting=null;}
  })();
 }
 async function act(kind,id){
  if(kind==='close'){close();return;}if(busy||closed)return;
  if(kind==='pickup'){busy=true;pauseNet();const rev=++epoch;try{const v=await request('pickup',{method:'POST',body:{id:state.id,token:id}});if(!closed&&rev===epoch)apply(v.state);}catch(e){if(!closed)txt(box.querySelector('[data-stage]'),e.message);}finally{busy=false;schedule();}return;}
  if(kind==='retry'){release();void refresh();return;}
  if(kind==='options'){ensureOptions();return;}
  if(kind==='refresh'){void refresh();return;}
  if(['mercenaries','icons'].includes(kind)){picker=kind;draw();return;}
  if(kind==='pick'){
   if(!state||state.members.find(m=>m.id===state.you)?.ready)return;
   const group=picker==='mercenaries'?'mercenaryCodes':'cardIds',arr=selected[group];
   if(arr.includes(id))selected[group]=arr.filter(v=>v!==id);
   else if(arr.length<2)arr.push(id);
   else{say('선택한 슬롯을 해제한 뒤 다른 대원을 고르세요.');return;}
   if(group==='mercenaryCodes'&&selected[group].length===2&&!document.hidden&&!navigator.connection?.saveData){
    if(preparation)warmSelectedMercenaries();else void warm().catch(()=>{});
   }
   say('');draw();return;
  }
  busy=true;pauseNet();const e=++epoch;draw(true);say('');
  const body=kind==='create'?{requestId:createId,...(selectedExpedition()?{area,tier:selectedExpedition().partyTier}:dockSelected()?{area:dockArea,tier:'gate'}:tiers.length?{tier:selectedTier}:{})}:kind==='join'?{id}:kind==='ready'?{id:state.id,...selected}:{id:state.id};
  try{const at=performance.now(),pending=request(kind,{method:'POST',body});
   if(kind==='create'||kind==='join')ensureOptions();
   const v=await pending;if(closed||e!==epoch)return;apply(v.state,at);
   if(kind==='leave'){busy=false;void refresh();return;}
  }catch(err){if(!closed){if(kind==='create'||kind==='join'){options=null;fetchOptions=null;}if(err.code==='CITADEL_PAUSED'&&(!state||['LOBBY','LOADING'].includes(state.status))){entryOpen=false;apply(state);}say(err.message);if(kind==='create'&&err.code==='CITADEL_OLD')createId=crypto.randomUUID();
   if(!state&&err.code==='CITADEL_COOLDOWN'){busy=false;void refresh();}}}
  finally{if(!closed){busy=false;draw();schedule();}}
 }
 d.addEventListener('change',e=>{if((!state||paused())&&e.target.matches('[data-tier]')&&tiers.some(t=>t.id===e.target.value)){selectedTier=e.target.value;createId=crypto.randomUUID();
  const tier=tiers.find(t=>t.id===selectedTier);txt(main.querySelector('[data-tier-guide]'),(tier?.guide||'').replace(/^권장\s+|\s*권장$/g,''));return;}if(!state&&e.target.matches('[data-quality]')){const quality=e.target.value;if(['auto','detail','light'].includes(quality)){try{localStorage.setItem(qualityKey,quality);}catch{}liteOnly=false;}}});
 d.addEventListener('click',e=>{
  const areaTab=e.target.closest('[data-ct-area]');
  if(areaTab&&!areaTab.disabled&&!busy&&!state&&areaTab.dataset.ctArea!==area){
   area=areaTab.dataset.ctArea;selectedTier=selectedExpedition()?.partyTier||'gate';createId=crypto.randomUUID();options=null;fetchOptions=null;apply(null);schedule();return;
  }
  const b=e.target.closest('[data-act]');if(b&&!b.disabled)void act(b.dataset.act,b.dataset.id);});
 main.innerHTML='<div class="ct-initial"><p role="status">원정 모집 현황을 확인하고 있습니다.</p><button data-act="refresh">다시 불러오기</button></div>';void refresh(firstRead);return {close};
}

