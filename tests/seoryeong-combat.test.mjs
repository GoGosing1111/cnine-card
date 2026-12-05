import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SEORYEONG_CODE as code,SEORYEONG_ART as art,SEORYEONG_COMBAT as balance,SEORYEONG_SKILLS as skills} from '../shared/mercenary-seoryeong-v1.mjs';
import {SAINT_CODE as hatsu} from '../shared/mercenary-lightning-saint-v1.mjs';
import {mercenaryAcquisitionEnabled} from '../shared/mercenary-acquisition-release-v1.mjs';
import {mercenaryCodexDocument} from '../functions/_mercenary_codex.js';
import {MERCENARY_CMS_SEED} from '../functions/_mercenary_cms_seed.js';
import {requestPublicCodex} from '../mercenary-codex/loading.mjs';
import {validateCatalog} from '../mercenary-codex/model.mjs';
import {mercenaryFixture} from './helpers/mercenary-db.mjs';
import {loadMercenaryBattleSnapshot,mercenaryAccountState,saveMercenaryLoadout} from '../functions/_mercenary_account.js';
import {buildMercenaryFighter,mercenaryBaseActionCredit} from '../functions/_mercenary_combat.js';
import {buildFighter,createPveBattleV2,createPvpBattleV2} from '../functions/_battle_v2_preview.js';
import {resolveSeoryeong} from '../functions/_mercenary_lightning_saint.js';
import {cards,fighter,snapshot} from './helpers/helios-king-balance-20261106.mjs';

test('Seoryeong is a distinct 4.5M SSS limited card in the codex, level and owned formation paths',async t=>{
  const seed={payload_json:JSON.stringify(MERCENARY_CMS_SEED.document),revision:1};
  const catalog=validateCatalog(mercenaryCodexDocument(seed));
  const card=catalog.cards.find(c=>c.code===code);
  assert.deepEqual([card.name,card.rank,card.edition,card.basePower,card.skills.length],['서령','SSS','LIMITED',4500000,15]);
  assert.equal(mercenaryCodexDocument(seed,Date.now(),{seoryeong:false}).cards.some(c=>c.code===code),false);
  const seen=[];
  for(const optIn of [false,true])await requestPublicCodex({seoryeong:optIn,fetchImpl:async url=>{
    seen.push(new URL(url,'https://example.test').searchParams.get('seoryeong'));return {ok:true,json:async()=>({})};
  }});
  assert.deepEqual(seen,[null,'1']);
  assert.equal(mercenaryAcquisitionEnabled(code),false);
  assert.equal(catalog.cards.flatMap(c=>c.skills).filter(s=>skills.some(own=>own.id===s.id)).length,15);
  for(const file of [art.sourceArt,art.thumbnailArt,art.battleSprite])assert.equal(readFileSync(file).toString('ascii',8,12),'WEBP');
  const db=await mercenaryFixture(t,{postgres:true});
  await assert.rejects(saveMercenaryLoadout(db.env,db.user,{requestId:crypto.randomUUID(),mode:'PVE',mercenaryCodes:[code],revision:0}),{code:'MERCENARY_NOT_OWNED'});
  await db.p('INSERT INTO user_mercenary_cards_v1 VALUES(?,?,1,0,?,?)',db.user.id,code,'2026-12-05','2026-12-05').run();
  const owned=(await mercenaryAccountState(db.env,db.user)).cards.find(c=>c.code===code);
  assert(owned.canDeploy);assert.equal(owned.basePower,4500000);
  for(const mode of ['PVE','PVP']){
    await saveMercenaryLoadout(db.env,db.user,{mode,requestId:crypto.randomUUID(),revision:0,mercenaryCodes:[code]});
    const saved=await loadMercenaryBattleSnapshot(db.env,db.user,mode);
    const a=buildMercenaryFighter({...saved,basePower:1,skills:[]},'A',mode,buildFighter),other=fighter(hatsu,'B',mode);
    assert.equal(a.basePower,4500000);assert.equal(other.basePower,a.basePower);assert(a.attack>other.attack&&a.defense>other.defense&&a.maxHp>other.maxHp);
    assert.equal(a.skills.length,15);assert.equal(mercenaryBaseActionCredit([a]),6.2);
  }
});
test('server hits and their original frame times keep a per-cast budget in both modes',()=>{
  assert.equal(skills.reduce((n,s)=>n+s.contactsMs.length,0),110);
  for(const mode of ['PVE','PVP'])for(const skill of skills){
    const targets=Array.from({length:12},(_,i)=>({id:'B:'+i,side:'B',hp:1e8,alive:true}));
    const ratios=new Map();
    const beats=resolveSeoryeong({actor:fighter(code,'A',mode),skill,targets:[...targets,targets[0]],
      hit:(_a,t,k)=>{ratios.set(t.id,(ratios.get(t.id)||0)+k);return {damage:1};},
      damage:()=>({hpDamage:1,absorbed:0}),knockout(){},emit(){}});
    assert.deepEqual(beats.map(b=>b.atMs),skill.contactsMs);
    const count=skill.targetRule==='all'?12:1;
    assert.equal(ratios.size,count);
    const perEnemy=skill.balance.damageRatio*(mode==='PVP'?balance.pvpSkillRatio/count:Math.min(count,balance.pveFullDamageTargets)/count);
    for(const v of ratios.values())assert(Math.abs(v-perEnemy)<1e-7);
  }
});
test('matched teams favor Seoryeong over Hatsu from either seat, and she clears the same boss in fewer actions',()=>{
  for(const seed of [77,7996,15915]){
    for(const [level,gear,power] of [[1,0,2e7],[21,1e8,2e9]])for(const side of ['A','B']){
      const own=snapshot(code,level,'PVP',gear),opponent=snapshot(hatsu,level,'PVP',gear);
      const battle=createPvpBattleV2({attackerCards:cards(power),defenderCards:cards(power),attackerMercenary:side==='A'?own:opponent,defenderMercenary:side==='B'?own:opponent,seed});
      assert.equal(battle.result.winner,side);
    }
    const boss=id=>createPveBattleV2({cards:cards(),mercenary:snapshot(id,21),seed,monster:{id:1,is_boss:1,battle_power:240e9}}).result;
    const a=boss(code),b=boss(hatsu);assert.equal(a.winner,'A');assert.equal(b.winner,'A');assert(a.mercenaryActions<b.mercenaryActions);
  }
});
