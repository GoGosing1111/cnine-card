import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cards,fighter,snapshot} from './helpers/helios-king-balance-20261106.mjs';
import {createPveBattleV2,createPvpBattleV2,buildFighter} from '../functions/_battle_v2_preview.js';
import {buildMercenaryFighter,mercenaryCombat,mercenaryBaseActionCredit} from '../functions/_mercenary_combat.js';
import {resolveOdin} from '../functions/_mercenary_lightning_saint.js';
import {SAINT_CODE,SAINT_COMBAT,SAINT_SKILLS,SAINT_PVP_RATIO} from '../shared/mercenary-lightning-saint-v1.mjs';
import {ODIN_CODE,ODIN_COMBAT,ODIN_ART,ODIN_SKILLS,ODIN_PVP_RATIO,ODIN_EVENT} from '../shared/mercenary-odin-v1.mjs';
import {mercenaryLevelXpMultiplier} from '../shared/mercenary-level-v1.mjs';
import {mercenaryAcquisitionEnabled} from '../shared/mercenary-acquisition-release-v1.mjs';
import {mercenaryFixture} from './helpers/mercenary-db.mjs';
import {mercenaryAccountState,saveMercenaryLoadout,loadMercenaryBattleSnapshot} from '../functions/_mercenary_account.js';
import {mercenaryCodexDocument} from '../functions/_mercenary_codex.js';
import {MERCENARY_CMS_SEED} from '../functions/_mercenary_cms_seed.js';
import {validateCatalog} from '../mercenary-codex/model.mjs';
const root='assets/ui/project-v/mercenaries/odin-20261130/';
test('Odin is a distinct, owned-only ranged SSS limited with Hatsu growth and combat budgets',async t=>{
  const catalog=validateCatalog(mercenaryCodexDocument({payload_json:JSON.stringify(MERCENARY_CMS_SEED.document),revision:1}));
  const card=catalog.cards.find(c=>c.code===ODIN_CODE),saint=catalog.cards.find(c=>c.code===SAINT_CODE);
  assert.equal(card.name,'오딘');assert.equal(saint.name,'하츠');assert.equal(card.basePower,4500000);assert.equal(card.rank,saint.rank);
  assert.equal(mercenaryLevelXpMultiplier(card),mercenaryLevelXpMultiplier(saint));assert.equal(mercenaryAcquisitionEnabled(card.code,{}),false);
  assert.deepEqual(ODIN_COMBAT,SAINT_COMBAT);assert.deepEqual(ODIN_SKILLS.map(s=>[s.target,s.balance]),SAINT_SKILLS.map(s=>[s.target,s.balance]));
  assert.equal(ODIN_PVP_RATIO,SAINT_PVP_RATIO);assert.equal(new Set(catalog.cards.flatMap(c=>c.skills.filter(s=>s.id.startsWith('MS-142')||s.id==='MS-1430').map(s=>s.id))).size,11);
  for(const mode of ['PVE','PVP'])for(const level of [1,11,21]){
    const o=fighter(ODIN_CODE,'A',mode,level,1e6),h=fighter(SAINT_CODE,'A',mode,level,1e6);
    for(const key of ['attack','maxHp','defense','speed','shield','basePower'])assert.equal(o[key],h[key],key);
    assert.equal(mercenaryBaseActionCredit([o]),mercenaryBaseActionCredit([h]));
  }
  const db=await mercenaryFixture(t,{postgres:true});
  await assert.rejects(saveMercenaryLoadout(db.env,db.user,{requestId:crypto.randomUUID(),mode:'PVE',mercenaryCodes:[ODIN_CODE],revision:0}),{code:'MERCENARY_NOT_OWNED'});
  await db.p('INSERT INTO user_mercenary_cards_v1 VALUES(?,?,1,0,?,?)',db.user.id,ODIN_CODE,'2026-11-30','2026-11-30').run();
  for(const mode of ['PVE','PVP']){
    await saveMercenaryLoadout(db.env,db.user,{requestId:crypto.randomUUID(),mode,mercenaryCodes:[ODIN_CODE],revision:0});
    const persisted=await loadMercenaryBattleSnapshot(db.env,db.user,mode),unit=buildMercenaryFighter(persisted,'A',mode,buildFighter);
    assert.equal(unit.name,'오딘');assert.equal(unit.skills.length,11);assert.equal(unit.basePower,4500000);
  }
  assert.equal((await mercenaryAccountState(db.env,db.user)).cards.find(c=>c.code===ODIN_CODE).name,'오딘');
});
test('every first armor contact buries the spear, severs the wake and draws the painted golden burst in front',()=>{
  const data=JSON.parse(readFileSync(root+'score.json')),full=data.clips.full;
  assert.equal(data.baseMotionRate,1.25);assert.equal(full.samples.length,2679);
  let armor=0,floor=0;
  for(const e of full.events.filter(e=>e.type==='contact')){
    const i=Math.round(e.at*data.fps),bound=row=>row[9]?.[0]===e.id,items=full.samples[i][0].filter(bound);
    assert(items.some(r=>r[1]==='embed0'));assert(!items.some(r=>/^(sunThread|trail|lancewake|airbreak)/.test(r[1])));
    const contact=items.find(r=>r[1].startsWith('armor-contact'));
    if(e.surface==='armor'){armor++;assert.equal(contact[0],3.32);assert.equal(contact[8],1);assert(!full.samples[i-1][0].some(r=>bound(r)&&r[1].startsWith('armor-contact')));}
    else{floor++;assert.equal(contact,undefined);}
  }
  assert.equal(armor,27);assert.equal(floor,39);
  for(const def of ODIN_SKILLS){
    const end=def.startMs+def.durationMs;
    assert.deepEqual(def.contactsMs,[...new Set(full.events.filter(e=>['contact','rupture'].includes(e.type)&&e.at*1000>=def.startMs-.001&&e.at*1000<end-.001).map(e=>Math.round(e.at*1000-def.startMs)))].sort((a,b)=>a-b));
  }
  for(const kind of ['sd','hd']){const b=readFileSync(root+'battle-'+kind+'.bin'),n=b.readUInt32LE(),m=JSON.parse(b.subarray(4,n+4));assert(m['sprites.json'].textures['armor-contact0']);assert(b.length<25*1024*1024);}
});
test('PvE and PvP allocate Hatsu damage per cast across actual receipts, evade, shields and all eleven rotations',()=>{
  for(const mode of ['PVE','PVP']){
    const actor=fighter(ODIN_CODE,'A',mode),target=i=>({id:'b'+i,side:'B',alive:true,hp:1e14,maxHp:1e14,shield:12,maxShield:12});
    for(const [i,s] of ODIN_SKILLS.entries()){
      const targets=[target(0),target(1),target(2)],events=[],ratios=[];
      resolveOdin({actor,skill:s,targets,hit:(_,t,ratio,roll)=>{assert.equal(roll.rangedSkill,false);ratios.push(ratio);return {damage:30,dodge:t.id==='b1'};},
        damage(t,amount){const absorbed=Math.min(t.shield,amount);t.shield-=absorbed;t.hp-=amount-absorbed;return {absorbed,hpDamage:amount-absorbed};},
        knockout:()=>{},emit:(type,e)=>events.push({type,...e})});
      assert.equal(events.length,1);const e=events[0];assert.equal(e.type,ODIN_EVENT);assert.deepEqual(e.beats.map(b=>b.atMs),s.contactsMs);
      assert.equal(e.targetIds.length,s.targetRule==='all'?3:1);assert.equal(e.hits[0].absorbed,12);
      assert(e.hits.filter(h=>h.targetId==='b1').every(h=>h.dodge&&h.damage===0));
      assert(Math.abs(ratios.reduce((a,b)=>a+b,0)-SAINT_SKILLS[i].balance.damageRatio*(mode==='PVE'?e.targetIds.length:SAINT_PVP_RATIO))<1e-8);
    }
    const enemies=[target(0),target(1)],rotation=[];
    const combat=mercenaryCombat({teams:{A:[actor],B:enemies},clock:()=>actor.actions,hit:()=>({damage:20}),
      damage:(t,n)=>({absorbed:0,hpDamage:n}),knockout(){},emit:(type,e)=>{if(type===ODIN_EVENT)rotation.push(e.visualMode);}});
    for(actor.actions=1;actor.actions<=23;actor.actions++)if(!combat.beforeAction(actor))combat.afterBasic(actor,enemies[0],true);
    assert.deepEqual(rotation,[...ODIN_SKILLS.map(s=>s.key),ODIN_SKILLS[0].key]);
    const battle=mode==='PVE'?createPveBattleV2({cards:cards(),monster:{id:1,battle_power:160e9},seed:77,mercenary:snapshot(ODIN_CODE)}):
      createPvpBattleV2({attackerCards:cards(),defenderCards:cards(),attackerMercenary:snapshot(ODIN_CODE,1,'PVP'),seed:77});
    assert(battle.result.timeline.some(e=>e.type===ODIN_EVENT&&e.damage>0));
  }
});

test('high-HP targets and PvP retain Hatsu damage per cast at both ends of the growth curve',()=>{
  for(const [mode,level] of [['PVE',1],['PVE',21],['PVP',1],['PVP',21]]){
    function mean(code,type){
      let value=0,count=0;
      for(let seed=1;seed<=120;seed++){
        const companion=snapshot(code,level,mode),deck=cards(2e7);
        const b=mode==='PVE'?createPveBattleV2({cards:deck,monster:{id:1,battle_power:160e9},seed,mercenary:companion}):
          createPvpBattleV2({attackerCards:deck,defenderCards:cards(6e7),attackerMercenary:companion,seed});
        for(const e of b.result.timeline)if(e.type===type){value+=e.damage+e.absorbed;count++;}
      }
      assert(count>0);return value/count;
    }
    const ratio=mean(ODIN_CODE,ODIN_EVENT)/mean(SAINT_CODE,'MERCENARY_LIGHTNING_SAINT_STRIKE');
    assert(Math.abs(ratio-1)<.04,mode+' level '+level+' '+ratio);
  }
});
