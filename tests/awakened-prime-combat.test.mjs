import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AWAKENED_PRIME_CODE as code,AWAKENED_PRIME_ROOT as root,AWAKENED_PRIME_EVENT as event,AWAKENED_PRIME_SKILLS as skills} from '../shared/mercenary-awakened-prime-v1.mjs';
import {primeFieldRoute} from '../preview/project-v-v3/source/battle/AwakenedPrimeField.mjs';
import {field} from '../assets/ui/project-v/mercenaries/awakened-prime-20261203/field.mjs';
import {mercenaryAcquisitionEnabled} from '../shared/mercenary-acquisition-release-v1.mjs';
import {validateCatalog} from '../mercenary-codex/model.mjs';
import {mercenaryCodexDocument} from '../functions/_mercenary_codex.js';
import {MERCENARY_CMS_SEED} from '../functions/_mercenary_cms_seed.js';
import {mercenaryAccountState,saveMercenaryLoadout,loadMercenaryBattleSnapshot} from '../functions/_mercenary_account.js';
import {mercenaryFixture} from './helpers/mercenary-db.mjs';
import {fighter,team,cards,snapshot} from './helpers/helios-king-balance-20261106.mjs';
import {buildMercenaryFighter,mercenaryCombat,mercenaryTurnCadence,mercenaryBaseActionCredit} from '../functions/_mercenary_combat.js';

import {buildFighter,simulateBattleV2Preview,createPvpBattleV2} from '../functions/_battle_v2_preview.js';
import {resolveAwakenedPrime} from '../functions/_mercenary_lightning_saint.js';
import {applyMercenaryCombatLink,mercenaryEffectiveAttack} from '../shared/mercenary-combat-link-v2103.mjs';

test('both Prime editions coexist and only an owner may equip the awakened fighter',async t=>{
 const catalog=validateCatalog(mercenaryCodexDocument({payload_json:JSON.stringify(MERCENARY_CMS_SEED.document),revision:1}));
 assert.deepEqual([code,'V-975'].map(id=>catalog.cards.find(c=>c.code===id)?.name),['각성 프라임','프라임 레퀴엠']);
 const ids=new Set(skills.map(s=>s.id));
 assert.equal(catalog.cards.flatMap(c=>c.skills).filter(s=>ids.has(s.id)).length,11);
 assert.equal(mercenaryAcquisitionEnabled(code),false);
 const db=await mercenaryFixture(t,{postgres:true});
 await assert.rejects(saveMercenaryLoadout(db.env,db.user,{requestId:crypto.randomUUID(),mode:'PVE',mercenaryCodes:[code],revision:0}),{code:'MERCENARY_NOT_OWNED'});
 await db.p('INSERT INTO user_mercenary_cards_v1 VALUES(?,?,1,0,?,?)',db.user.id,code,'2026-12-03','2026-12-03').run();
 assert.equal((await mercenaryAccountState(db.env,db.user)).cards.find(c=>c.code===code).canDeploy,true);
 for(const mode of ['PVE','PVP']){
   await saveMercenaryLoadout(db.env,db.user,{mode,requestId:crypto.randomUUID(),revision:0,mercenaryCodes:[code]});
   assert.deepEqual((await loadMercenaryBattleSnapshot(db.env,db.user,mode)).skills.map(s=>s.id),[...ids]);
   const saved=await loadMercenaryBattleSnapshot(db.env,db.user,mode);
   const a=buildMercenaryFighter({...saved,basePower:3_000_000,skills:[]},'A',mode,buildFighter);
   assert.equal(a.basePower,5_000_000);
   assert.equal(fighter('V-975','A',mode,21).basePower,3_000_000);
   assert.equal(a.skills.filter(s=>s.target==='ALL_ENEMIES').length,mode==='PVE'?10:8);
 }
});

test('all 91 contacts agree with the source clock, skill receipts and both packed image editions',()=>{
 const manifest=JSON.parse(readFileSync(root+'textures.json','utf8'));
 assert.equal(skills.reduce((total,s)=>total+s.contactsMs.length,0),91);
 assert.equal(field.layerVisible('cutin',935),false);assert(field.layerVisible('actor',935));
 for(const [edition,index] of Object.entries(manifest.editions)){
   const parts=new Map();
   for(const [kind,entries] of Object.entries(index))for(const [n,start,size] of entries){
     if(!parts.has(n))parts.set(n,readFileSync(root+edition+'-'+n+'.bin'));
     const data=parts.get(n);assert(data.length<=6*1024**2);assert(start+size<=data.length);
     assert.equal(data.toString('ascii',start+8,start+12),'WEBP',kind);
   }
   for(const s of skills)for(const key of manifest.clips[s.key]){
     const [kind,n]=key.split('/');assert(index[kind][n],key);
   }
 }
 for(const mode of ['PVE','PVP']){
   const actor=fighter(code,'A',mode,21),enemies=[0,1,2].map(slot=>({id:'B:'+slot,side:'B',slot,hp:1e12,maxHp:1e12,alive:true})),casts=[];
   const combat=mercenaryCombat({teams:{A:[actor],B:enemies},clock:()=>actor.actions,hit:()=>({damage:50}),damage:()=>({hpDamage:30,absorbed:20}),knockout(){},emit(type,e){if(type===event)casts.push(e);}});
   for(actor.actions=1;actor.actions<120&&casts.length<skills.length+1;actor.actions++)if(!combat.beforeAction(actor))combat.afterBasic(actor,enemies[0],true);
   assert.deepEqual(casts.map(c=>c.skillId),[...skills.map(s=>s.id),skills[0].id]);
   skills.forEach((s,i)=>{
     const source=field.score.clips[i+1],start=Math.max(5000,s.startFrame*1000/field.rate);
     assert.equal(source.id,s.key);assert.deepEqual(casts[i].beats.map(b=>b.atMs),source.contacts.map(f=>Math.round(f*1000/field.rate-start)));
     const targets=(mode==='PVE'?s.pveTargetRule:s.targetRule)==='all'?3:1;assert.equal(casts[i].damage,s.contactsMs.length*targets*30);
   });
 }
});

test('awakened field damage and cap are per target in PvE and per cast in PvP',()=>{
 const actor=mode=>fighter(code,'A',mode);
 const foes=Array.from({length:7},(_,slot)=>({id:'B:'+slot,side:'B',slot,row:slot<3?'FRONT':'REAR',hp:1e12,maxHp:1e12,alive:true}));
 function run(mode,s,targets){
   const a=actor(mode),rolls=[];
   const beats=resolveAwakenedPrime({actor:a,skill:s,targets,
     hit:(_,t,ratio,opt)=>{rolls.push({ratio,cap:mode==='PVE'?opt.pveCapScale:opt.capScale});return {damage:10,dodge:t.slot===3};},
     damage:()=>({hpDamage:7,absorbed:3}),knockout(){},emit(){}});
   return {rolls,beats};
 }
 const excluded=[foes[0],{...foes[0],id:'dead',hp:0},{...foes[0],id:'hidden',untargetable:true},{...foes[0],id:'suit',isBattleSuit:true},{...foes[0],id:'friend',side:'A'}];
 for(const s of skills){
   const solo=run('PVE',s,[foes[0]]),wave=run('PVE',s,[...foes,...excluded]),pvp=run('PVP',s,foes);
   const targets=s.key==='draw'?foes.slice(0,1):foes;
   for(const beat of wave.beats){
     assert.deepEqual(beat.hits.map(h=>h.targetId),targets.map(t=>t.id));
     assert(beat.hits.every(h=>h.dodge?h.damage===0&&h.absorbed===0:h.damage===7&&h.absorbed===3));
   }
   assert(wave.rolls.every(r=>r.ratio===solo.rolls[0].ratio&&r.cap===solo.rolls[0].cap));
   const count=s.contactsMs.length,duelCount=s.targetRule==='all'?foes.length:1;
   assert(Math.abs(wave.rolls[0].ratio*count-s.balance.damageRatio)<1e-8);
   assert(Math.abs(wave.rolls[0].cap*count-s.balance.damageRatio/18)<1e-8);
   assert(Math.abs(pvp.rolls[0].ratio*duelCount*count-s.balance.damageRatio*.09)<1e-8);
   assert(Math.abs(pvp.rolls[0].cap*duelCount*count-3)<1e-8);
 }
});

test('Hatsu comparison covers natural initiative, reserved turns, owner links and both sides',()=>{
 const rival='V-957';
 for(const mode of ['PVE','PVP'])for(const level of [1,21]){
   const squads=[team(code,'A',mode,level),team(rival,'B',mode,level)];
   applyMercenaryCombatLink(squads);
   const [prime,hatsu]=squads.map(s=>s.at(-1));
   assert(mercenaryEffectiveAttack(prime)>mercenaryEffectiveAttack(hatsu));
   for(const key of ['maxHp','shield','defense','speed'])assert(prime[key]>hatsu[key],key);
   const previous=structuredClone(squads);applyMercenaryCombatLink(squads);assert.deepEqual(squads,previous);
 }
 const count=id=>{
   const squad=team(id,'A'),owner=squad[0],actor=squad.at(-1),cadence=mercenaryTurnCadence({A:squad,B:[]});
   let actions=0;
   for(let i=0;i<20;i++){
     cadence.acted(owner);
     while(cadence.pending()){assert(++actions<200);cadence.acted(actor);}
   }
   return actions;
 };
 assert.equal(count(code),125);assert.equal(count(rival),110);
 assert.equal(mercenaryBaseActionCredit([fighter('V-975')]),3.12);
 assert.equal(mercenaryBaseActionCredit([fighter('V-975'),fighter(code)]),6.25);
 for(const side of ['A','B'])for(let seed=1;seed<=12;seed++){
   const ids=side==='A'?[code,rival]:[rival,code];
   const pair=ids.map((id,i)=>fighter(id,i?'B':'A','PVP'));
   const solo=simulateBattleV2Preview({teamA:[pair[0]],teamB:[pair[1]],seed,maxActions:5});
   const first=solo.timeline.find(e=>e.type==='MERCENARY_WINDUP'||e.type==='TURN');
   assert(first.actorId.endsWith(code),'natural initiative');
   const match=createPvpBattleV2({attackerCards:cards(),defenderCards:cards(),attackerMercenary:snapshot(ids[0],21,'PVP'),defenderMercenary:snapshot(ids[1],21,'PVP'),seed});
   assert.equal(match.result.winner,side);
 }
});

test('every source pose fits the field after a cast is placed on a near-edge enemy, on both sides',()=>{
 for(const [w,h,height] of [[390,844,81],[1120,720,130]])for(const mirror of [false,true]){
   const home={x:w*(mirror?.62:.38),y:h*.44};
   const target={x:w*(mirror?.075:.925),y:h*.34};
   for(const s of skills){
     const first=s.startFrame,last=s.endFrame,sourceStart=Math.max(5000,first*1000/field.rate);
     const beat=ms=>Math.round((sourceStart+ms)*field.rate/1000);
     const contact=beat(s.contactsMs[0]),endHit=beat(s.contactsMs.at(-1));
     const route=primeFieldRoute(field,{first,last,contact,w,h,height,mirror,target});
     for(let f=Math.max(first,157);f<last;f++){
       const pose=field.place(f,w,h,height),t=Math.min(1,(f-first)/Math.max(1,contact-first),(last-1-f)/Math.max(1,last-1-endHit));
       const {dx,dy}=route.offset(pose,t*t*(3-2*t),home);
       const l=(mirror?w-pose.box[2]:pose.box[0])+dx,r=(mirror?w-pose.box[0]:pose.box[2])+dx;
       assert(l>=0&&r<=w&&pose.box[1]+dy>=0&&pose.box[3]+dy<=h,[s.key,w,mirror,f].join('/'));
       assert(Math.abs((r-l)-(pose.box[2]-pose.box[0]))<1e-6);
     }
   }
 }
});
