import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {cards,fighter,snapshot,team,scenarios} from './helpers/helios-king-balance-20261106.mjs';
import {buildFighter,createPveBattleV2,createPvpBattleV2,simulateBattleV2Preview} from '../functions/_battle_v2_preview.js';
import {applyMercenaryCombatLink,mercenaryEffectiveAttack} from '../shared/mercenary-combat-link-v2103.mjs';
import {resolveJoksin} from '../functions/_mercenary_lightning_saint.js';
import {buildMercenaryFighter,mercenaryCombat} from '../functions/_mercenary_combat.js';
import {mercenaryFixture} from './helpers/mercenary-db.mjs';
import {loadMercenaryBattleSnapshot,saveMercenaryLoadout,mercenaryAccountState} from '../functions/_mercenary_account.js';
import {mercenaryCodexDocument} from '../functions/_mercenary_codex.js';
import {MERCENARY_CMS_SEED} from '../functions/_mercenary_cms_seed.js';
import {validateCatalog} from '../mercenary-codex/model.mjs';
import {mercenaryAcquisitionEnabled} from '../shared/mercenary-acquisition-release-v1.mjs';
import {JOKSIN_CODE as J,JOKSIN_ART_ROOT,JOKSIN_SKILLS,JOKSIN_EVENT} from '../shared/mercenary-joksin-v1.mjs';
import {SAINT_CODE as H,SAINT_EVENT} from '../shared/mercenary-lightning-saint-v1.mjs';
import {RYUJIN_CODE as R,RYUJIN_AREA_EVENT} from '../shared/mercenary-ryujin-v1.mjs';

test('the live catalog, owned loadouts and existing snapshots agree on one five-million SSS fighter',async t=>{
  const catalog=validateCatalog(mercenaryCodexDocument({payload_json:JSON.stringify(MERCENARY_CMS_SEED.document),revision:1}));
  const [card]=catalog.cards.filter(c=>c.code===J);
  assert.equal(card.name,'족신');assert.equal(card.basePower,5_000_000);
  assert.equal(card.basePower,Math.max(...catalog.cards.map(c=>c.basePower||0)));
  const ids=new Set(JOKSIN_SKILLS.map(s=>s.id));
  assert.equal(ids.size,12);assert.equal(catalog.cards.flatMap(c=>c.skills).filter(s=>ids.has(s.id)).length,12);
  assert.equal(mercenaryAcquisitionEnabled(J),false);
  const db=await mercenaryFixture(t,{postgres:true});
  await assert.rejects(saveMercenaryLoadout(db.env,db.user,{requestId:crypto.randomUUID(),mode:'PVE',mercenaryCodes:[J],revision:0}),{code:'MERCENARY_NOT_OWNED'});
  await db.p('INSERT INTO user_mercenary_cards_v1 VALUES(?,?,1,0,?,?)',db.user.id,J,'2026-12-02','2026-12-02').run();
  for(const mode of ['PVE','PVP']){
    await saveMercenaryLoadout(db.env,db.user,{requestId:crypto.randomUUID(),mode,mercenaryCodes:[J],revision:0});
    const saved=await loadMercenaryBattleSnapshot(db.env,db.user,mode);
    const actor=buildMercenaryFighter({...saved,basePower:100,skills:[]},'A',mode,buildFighter);
    assert.equal(actor.basePower,5_000_000);assert.deepEqual(actor.skills.map(s=>s.id),[...ids]);
    assert(actor.controlImmune&&actor.counterImmune&&actor.poisonImmune);
  }
  assert.equal((await mercenaryAccountState(db.env,db.user)).cards.find(c=>c.code===J).name,'족신');
});

test('twelve server casts spend damage on authored frames and both texture sizes cover every layer',()=>{
  const atlas=JOKSIN_ART_ROOT+'v3/',read=p=>JSON.parse(readFileSync(p,'utf8'));
  const manifest=read(atlas+'manifest.json');
  assert.equal(manifest.frameCount,774);assert.deepEqual(JOKSIN_SKILLS.map(s=>s.key),manifest.clips.map(c=>c.id));
  for(const clip of manifest.clips)for(const bank of Object.values(clip.delivery)){
    const files=bank.files.map(f=>{
      const bytes=readFileSync(resolve(atlas,f.url));
      assert.equal(bytes.length,f.bytes);assert(bytes.length<=24*1024*1024);
      assert.equal(createHash('sha256').update(bytes).digest('hex'),f.sha256);
      return bytes;
    });
    const pages=Object.values(clip.descriptor.layers).flatMap(layer=>layer.pages);
    assert.deepEqual(Object.keys(bank.pages).sort(),pages.sort());
    for(const [part,offset,size] of Object.values(bank.pages)){
      assert(offset>=0&&offset+size<=files[part].length);
      assert.equal(files[part].toString('ascii',offset+8,offset+12),'WEBP');
    }
  }
  for(const mode of ['PVE','PVP']){
    const actor=fighter(J,'A',mode),targets=cards().slice(0,3).map((_,i)=>({id:'B:'+i,side:'B',slot:i,hp:1e12,maxHp:1e12,alive:true})),casts=[];
    const combat=mercenaryCombat({teams:{A:[actor],B:targets},clock:()=>actor.actions,hit:()=>({damage:50}),
      damage:()=>({hpDamage:30,absorbed:20}),knockout(){},emit(type,e){if(type===JOKSIN_EVENT)casts.push(e);}});
    for(actor.actions=1;actor.actions<=25;actor.actions++)if(!combat.beforeAction(actor))combat.afterBasic(actor,targets[0],true);
    assert.deepEqual(casts.map(e=>e.skillId),[...JOKSIN_SKILLS.map(s=>s.id),JOKSIN_SKILLS[0].id]);
    for(const [i,s] of JOKSIN_SKILLS.entries()){
      const c=manifest.clips[i].descriptor,e=casts[i];
      const contactFrames=new Set(c.events.filter(event=>!['charge','dash','cut'].includes(event.kind)).map(event=>event.frame));
      assert.equal(s.name,c.label);assert.equal(s.durationMs,c.frameCount*1000/c.fps);
      assert.deepEqual(e.beats.map(b=>b.atMs),s.contactsMs);
      assert(s.contactsMs.every(ms=>contactFrames.has(Math.round(ms*c.fps/1000))));
      const hits=(mode==='PVE'?s.pveTargetRule:s.targetRule)==='all'?3:1;
      assert.equal(e.targetIds.length,hits);assert.equal(e.damage,30*s.contactsMs.length*hits);
      assert.equal(e.absorbed,20*s.contactsMs.length*hits);
    }
  }
});

test('equal builds retain higher offense, native defense, health and shielding on either side',()=>{
  let wins=0;
  for(const s of scenarios)for(const opponent of [H,R]){
    for(const mode of ['PVP','PVE']){
      const sides=[team(J,'A',mode,s.level,s.gear,s.power),team(opponent,'B',mode,s.level,s.gear,s.power)];
      applyMercenaryCombatLink(sides);
      const [own,other]=sides.map(side=>side.at(-1));
      assert(mercenaryEffectiveAttack(own)>1.8*mercenaryEffectiveAttack(other));
      for(const key of ['defense','maxHp','shield'])assert(own[key]>1.8*other[key],s.name+' '+mode+' '+key);
      const prior=structuredClone(sides);applyMercenaryCombatLink(sides);assert.deepEqual(sides,prior);
    }
    for(const side of ['A','B'])for(let seed=1;seed<=32;seed++){
      const a=snapshot(side==='A'?J:opponent,s.level,'PVP',s.gear),b=snapshot(side==='B'?J:opponent,s.level,'PVP',s.gear);
      const {result}=createPvpBattleV2({attackerCards:cards(s.power),defenderCards:cards(s.power),attackerMercenary:a,defenderMercenary:b,seed});
      assert.equal(result.winner,side,[s.name,opponent,side,seed].join('/'));wins++;
    }
  }
  console.log(JSON.stringify({equalBuildPvpWins:wins,battles:wins}));
});

test('identical incoming packets and matched boss opening casts go through the production damage calculation',()=>{
  const receipts={},opening={};
  for(const [code,event] of [[J,JOKSIN_EVENT],[H,SAINT_EVENT],[R,RYUJIN_AREA_EVENT]]){
    const target=fighter(code,'B');
    const probe=simulateBattleV2Preview({teamA:[buildFighter(cards()[0],0,'A',null,'PVE')],teamB:[target],maxActions:1,openingPlayerUltimateDamage:1_000_000});
    const fixed=probe.timeline.find(e=>e.type==='PVE_ULTIMATE');
    receipts[code]=fixed.damage+fixed.absorbed;
    let sum=0;
    for(let seed=1;seed<=64;seed++){
      const {result}=createPveBattleV2({cards:cards(),monster:{id:1,battle_power:160e9},mercenary:snapshot(code),seed});
      const cast=result.timeline.find(e=>e.type===event);
      assert(cast);sum+=cast.damage+cast.absorbed;
    }
    opening[code]=sum/64;
  }
  assert.deepEqual(receipts,{[J]:50_000,[H]:1_000_000,[R]:150_000});
  assert(opening[J]>3*opening[H]&&opening[J]>3*opening[R]);
  console.log(JSON.stringify({incoming:1_000_000,receipts,bossPower:160e9,level:1,seeds:64,firstCastMean:opening}));
});


test('PvE crowd size never dilutes the damage coefficient or cap of an individual target',()=>{
 function cast(mode,s,n){
  const actor=fighter(J,'A',mode),enemies=Array.from({length:n},(_,slot)=>({id:'B:'+slot,side:'B',slot,hp:1e12,alive:true}));
  const packets=[];
  const dead={...enemies[0],id:'dead',hp:0},untargetable={...enemies[0],id:'safe',untargetable:true},suit={...enemies[0],id:'suit',isBattleSuit:true};
  const beats=resolveJoksin({actor,skill:s,targets:[...enemies,enemies[0],dead,untargetable,suit,actor],
    hit:(_actor,target,ratio,options)=>{packets.push({target:target.id,ratio,cap:mode==='PVE'?options.pveCapScale:options.capScale});return {damage:10};},
    damage:()=>({hpDamage:7,absorbed:3}),knockout(){},emit(){}});
  return {packets,beats};
 }
 for(const s of JOKSIN_SKILLS){
  const alone=cast('PVE',s,1),wave=cast('PVE',s,12),duel=cast('PVP',s,5);
  const pveTargets=s.key==='descent'?1:12,pvpTargets=['descent','riser','relay'].includes(s.key)?1:5;
  for(const beat of wave.beats)assert.equal(new Set(beat.hits.map(h=>h.targetId)).size,pveTargets,s.name);
  for(const beat of duel.beats)assert.equal(beat.hits.length,pvpTargets,s.name);
  for(const packet of wave.packets){assert.equal(packet.ratio,alone.packets[0].ratio);assert.equal(packet.cap,alone.packets[0].cap);}
  const count=s.contactsMs.length;
  assert(Math.abs(alone.packets[0].ratio*count-s.balance.damageRatio*1.25)<1e-8);
  assert(Math.abs(alone.packets[0].cap*count-s.balance.damageRatio*1.25/18)<1e-8);
  assert(Math.abs(duel.packets[0].ratio*count*pvpTargets-s.balance.damageRatio*.12)<1e-8);
  assert(Math.abs(duel.packets[0].cap*count*pvpTargets-4)<1e-8);
 }
 for(const [mode,expected] of [['PVE',5500],['PVP',4400]]){
  const a=fighter(J,'A',mode),t={id:'B:1',slot:1,side:'B',alive:true,hp:1e10};
  const runtime=mercenaryCombat({teams:{A:[a],B:[t]}});
  assert.equal(runtime.beforeBasicDamage(a,t,1000),expected);
 }
});
