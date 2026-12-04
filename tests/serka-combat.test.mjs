import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SERKA_CODE,SERKA_ART,SERKA_EVENT,SERKA_SKILLS,SERKA_PVP_RATIO} from '../shared/mercenary-serka-v1.mjs';
import {applyMercenaryCombatLink,mercenaryEffectiveAttack} from '../shared/mercenary-combat-link-v2103.mjs';
import {resolveSerka} from '../functions/_mercenary_lightning_saint.js';
import {mercenaryCodexDocument} from '../functions/_mercenary_codex.js';
import {MERCENARY_CMS_SEED} from '../functions/_mercenary_cms_seed.js';
import {validateCatalog} from '../mercenary-codex/model.mjs';
import {mercenaryFixture} from './helpers/mercenary-db.mjs';
import {mercenaryAccountState,saveMercenaryLoadout,loadMercenaryBattleSnapshot} from '../functions/_mercenary_account.js';
import {buildFighter,createPveBattleV2,createPvpBattleV2} from '../functions/_battle_v2_preview.js';
import {buildMercenaryFighter,mercenaryCombat} from '../functions/_mercenary_combat.js';
import {mercenaryAcquisitionEnabled} from '../shared/mercenary-acquisition-release-v1.mjs';
import {cards,fighter,snapshot,team} from './helpers/helios-king-balance-20261106.mjs';

test('the public card, owned card, loadout and existing battle snapshots show only the approved name and power',async t=>{
  const doc=validateCatalog(mercenaryCodexDocument({payload_json:JSON.stringify(MERCENARY_CMS_SEED.document),revision:1}));
  const card=doc.cards.find(c=>c.code===SERKA_CODE);
  assert.deepEqual([card.name,card.title,card.rank,card.edition,card.basePower,card.skills.length],['세르카','','SSS','LIMITED',3250000,14]);
  assert.equal(card.skills.filter(s=>s.target==='적 전체').length,7);
  assert.match(card.combatLinkDescription,/피격 피해를 80%/);
  assert(card.skills.filter(s=>s.target==='적 전체').every(s=>s.effect.includes('2명분')&&s.effect.includes('PvP 광역 사격은 1명분')));
  assert.equal(mercenaryAcquisitionEnabled(card.code,{}),false);
  for(const path of [card.sourceArt,card.thumbnailArt,card.battleSprite])assert.equal(readFileSync(path).toString('ascii',8,12),'WEBP');
  const db=await mercenaryFixture(t,{postgres:true});
  await assert.rejects(saveMercenaryLoadout(db.env,db.user,{requestId:crypto.randomUUID(),mode:'PVE',mercenaryCodes:[card.code],revision:0}),{code:'MERCENARY_NOT_OWNED'});
  await db.p('INSERT INTO user_mercenary_cards_v1 VALUES(?,?,1,0,?,?)',db.user.id,card.code,'2026-11-29','2026-11-29').run();
  for(const mode of ['PVE','PVP']){
    await saveMercenaryLoadout(db.env,db.user,{requestId:crypto.randomUUID(),mode,mercenaryCodes:[card.code],revision:0});
    const saved=await loadMercenaryBattleSnapshot(db.env,db.user,mode);
    assert.deepEqual([saved.name,saved.basePower,saved.skills.length],['세르카',3250000,14]);
    const actor=buildMercenaryFighter({...snapshot(card.code,1,mode),name:'이전 이름',skills:[]},'A',mode,buildFighter);
    assert.deepEqual([actor.name,actor.basePower,actor.grade,actor.attackStyle],['세르카',3250000,'SSS','RANGED']);
  }
  const owned=(await mercenaryAccountState(db.env,db.user)).cards.find(c=>c.code===card.code);
  assert.equal(owned.name,card.name);assert.equal(owned.sourceArt,SERKA_ART.sourceArt);
});
test('the approved 1.25x motion and real-time projectile contacts match all 14 server skills',()=>{
  const bank=readFileSync('assets/ui/project-v/mercenaries/serka-20261129/battle.bin'),size=bank.readUInt32LE();
  const {data,files}=JSON.parse(bank.subarray(4,4+size));
  assert.equal(data.combat.skills.length,14);assert.equal(data.combat.utilities.length,4);
  assert(!Object.keys(files).some(path=>/\.(wav|mp3|ogg|aac|m4a)$/.test(path)));
  for(const [key,[start,length]] of Object.entries(files))assert.equal(bank.toString('ascii',4+size+start+8,4+size+start+12),'WEBP',key);
  let count=0;
  for(const [i,s] of data.combat.skills.entries()){
    const def=SERKA_SKILLS[i];assert.equal(def.key,s.id);assert.equal(def.name,s.name);assert.equal(s.motionRate,1.25);
    assert.equal(Math.round(s.duration*1000),def.durationMs);
    assert.deepEqual(s.hits.map(h=>Math.round(h.land*1000)),def.contactsMs);count+=s.hits.length;
  }
  assert.equal(count,105);
});
test('PvE and PvP use ranged resolution per bullet, split area budgets, apply shields, and halt impacts on defeated targets',()=>{
  for(const mode of ['PVE','PVP'])for(const def of SERKA_SKILLS){
    const actor=fighter(SERKA_CODE,'A',mode),rolls=[],events=[],dropped=[];
    const target=id=>({id,side:'B',alive:true,hp:100000,maxHp:100000,shield:25,maxShield:25});
    const weak={...target('weak'),hp:1},dodge=target('dodge'),tank=target('tank');
    const args={actor,skill:def,targets:[weak,dodge,tank,tank,{...tank,id:'ally',side:'A'}],
      hit:(_a,t,r,o)=>{assert.equal(o.rangedSkill,true);rolls.push(r);return {damage:50,dodge:t.id==='dodge'};},
      damage:(t,n)=>{const absorbed=Math.min(n,t.shield);t.shield-=absorbed;const hpDamage=Math.min(t.hp,n-absorbed);t.hp-=hpDamage;return {hpDamage,absorbed};},
      knockout:t=>dropped.push(t.id),emit:(type,e)=>events.push({type,...e})};
    const beats=resolveSerka(args),e=events[0];assert.equal(e.type,SERKA_EVENT);assert.deepEqual(dropped,['weak']);
    assert.deepEqual(beats[0].hits.map(h=>h.targetId),def.targetRule==='all'?['weak','dodge','tank']:['weak']);
    assert(beats.slice(1).every(b=>b.hits.every(h=>h.targetId!=='weak')));assert.equal(e.hits[0].absorbed,25);
    if(def.targetRule==='all'){
      assert.deepEqual(beats.map(b=>b.atMs),def.contactsMs);assert(e.hits.find(h=>h.targetId==='dodge').dodge);
      assert.equal(e.hits.find(h=>h.targetId==='dodge').targetShieldAfter,25);
    }
    const targetCount=def.targetRule==='all'?3:1;
    const castRatio=mode==='PVP'?SERKA_PVP_RATIO:Math.min(2,targetCount);
    assert(Math.abs(rolls[0]*def.contactsMs.length*targetCount-def.balance.damageRatio*castRatio)<.00001);
    assert.deepEqual(resolveSerka({...args,actor:{...actor,silenced:true}}),[]);
  }
});
test('single targets keep the full volley and large PvE waves share two targets worth of damage',()=>{
  const skill=SERKA_SKILLS.find(s=>s.targetRule==='all');
  for(const count of [1,2,12]){
    const targets=Array.from({length:count},(_,i)=>({id:'B:'+i,side:'B',hp:1e8,alive:true}));
    const perTarget=new Map();
    resolveSerka({actor:fighter(SERKA_CODE),skill,targets,hit:(_actor,target,ratio)=>{
      perTarget.set(target.id,(perTarget.get(target.id)||0)+ratio);
      return {damage:1};
    },damage:()=>({hpDamage:1,absorbed:0}),knockout(){},emit(){}});
    assert.equal(perTarget.size,count);
    const expected=skill.balance.damageRatio*Math.min(count,2)/count;
    for(const received of perTarget.values())assert(Math.abs(received-expected)<1e-8);
  }
});
test('matched PvP builds place Serka between the 3M and 3.5M mercenaries',()=>{
  const prime='V-975',heliosKing='V-966';
  for(const [level,gear,power] of [[1,0,2e7],[21,1e8,2e9]]){
    const stats=[prime,SERKA_CODE,heliosKing].map(code=>{
      const own=team(code,'A','PVP',level,gear,power),enemy=team(prime,'B','PVP',level,gear,power);
      applyMercenaryCombatLink([own,enemy]);
      const actor=own.at(-1),values=()=>[mercenaryEffectiveAttack(actor),actor.maxHp,actor.shield];
      const entry=values();
      applyMercenaryCombatLink([own,enemy]);
      assert.deepEqual(values(),entry);
      return entry;
    });
    for(const [i,value] of stats[1].entries())assert(value>stats[0][i]&&value<stats[2][i]);
    for(const opponent of [prime,heliosKing]){
      let wins=0;
      for(const seed of [77,7996,15915,23834,31753,39672])for(const side of ['A','B']){
        const serka=snapshot(SERKA_CODE,level,'PVP',gear),rival=snapshot(opponent,level,'PVP',gear);
        const {result}=createPvpBattleV2({attackerCards:cards(power),defenderCards:cards(power),seed,
          attackerMercenary:side==='A'?serka:rival,defenderMercenary:side==='B'?serka:rival});
        if(result.winner===side)wins++;
      }
      assert(opponent===prime?wins>6:wins<6,level+'/'+opponent+'/'+wins);
    }
  }
});
test('regular rotations and both production battle simulators emit replayable Serka skills',()=>{
  for(const mode of ['PVE','PVP']){
    const actor=fighter(SERKA_CODE,'A',mode),tank={...buildFighter(cards()[0],0,'B',null,mode),hp:1e13,maxHp:1e13},events=[];
    const battle=mercenaryCombat({teams:{A:[actor],B:[tank]},clock:()=>actor.actions,hit:()=>({damage:30}),damage:(t,n)=>{t.hp-=n;return {hpDamage:n,absorbed:0};},
      knockout:()=>{},emit:(type,e)=>{if(type===SERKA_EVENT)events.push(e);}});
    for(actor.actions=1;actor.actions<=30;actor.actions++)if(!battle.beforeAction(actor))battle.afterBasic(actor,tank,true);
    assert.deepEqual(events.slice(0,14).map(e=>e.skillId),SERKA_SKILLS.map(s=>s.id));
    const replay=mode==='PVE'?createPveBattleV2({cards:cards(),monster:{id:1,battle_power:160e9},seed:77,mercenary:snapshot(SERKA_CODE)}):
      createPvpBattleV2({attackerCards:cards(),defenderCards:cards(),attackerMercenary:snapshot(SERKA_CODE,1,'PVP'),seed:77});
    assert(replay.result.timeline.some(e=>e.type===SERKA_EVENT&&e.damage>0&&e.beats.length),mode);
  }
});
