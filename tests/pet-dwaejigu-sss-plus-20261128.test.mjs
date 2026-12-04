import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import sharp from 'sharp';
import {registerDwaejiguPet} from '../scripts/ops/register-dwaejigu-pet-20261128.mjs';
import {PET_ART_CATALOG} from '../shared/pet-art-catalog-v1.mjs';
import {petDraftFromArt} from '../shared/pet-cms-v1.mjs';
import {gradePool,rollGrade} from '../shared/pet-growth-v2.mjs';
import {PET_GROWTH_CAPS,PET_GROWTH_POLICY,petGrowthBonuses} from '../shared/pet-growth-live-v2.mjs';
import {petLiveFixture} from './helpers/pet-live-fixture.mjs';
import {executePetGrowth} from '../functions/_pet_growth.js';
import {attemptPetPotential} from '../functions/_pet_potential.js';
import {loadPetBattleSnapshot} from '../functions/_pet_account.js';
import {readCollectionBonuses,collectionRewardCoin,collectionDropPercent} from '../functions/_collection_bonuses.js';
import {rewardAmountWithBonus} from '../shared/collection-bonuses-v1.mjs';
import {COMPANION_REVIEW_CARDS} from '../functions/_companion_preparation.js';
import {createPveBattleV2,createPvpBattleV2} from '../functions/_battle_v2_preview.js';

const code='PET-DWAEJIGU';
const {weights}=PET_GROWTH_POLICY;
const bonuses={dropPercent:35,accountXpPercent:65,coinPercent:65};

test('only Dwaejigu can roll SSS+ and the original six-grade tables still work',()=>{
  assert.deepEqual(Object.keys(PET_GROWTH_CAPS).filter(key=>PET_GROWTH_CAPS[key]==='SSS+'),[code]);
  assert.equal(PET_GROWTH_CAPS['PET-DDUNG-JOEUN'],'SSS');
  const {'SSS+':top,...legacy}=weights;
  const bazzi=PET_GROWTH_CAPS['PET-BAZZI-BONGSOON'];
  assert.equal(bazzi,'SSS');
  assert.deepEqual(gradePool(bazzi,legacy),gradePool(bazzi,weights));
  assert.equal(gradePool(bazzi,weights).total,100);
  assert.equal(rollGrade(bazzi,weights,n=>n-1),'SSS');
  assert.throws(()=>gradePool('SSS+',legacy),{code:'INVALID_POLICY'});
  assert.equal(top,1);
  assert.equal(gradePool('SSS+',weights).total,101);
  assert.equal(rollGrade('SSS+',weights,()=>99),'SSS');
  assert.equal(rollGrade('SSS+',weights,()=>100),'SSS+');
});

test('the codex and battle sprite use transparent derivatives of the supplied PNG',async()=>{
  const art=PET_ART_CATALOG.find(row=>row.code===code);
  const map=JSON.parse(await readFile('assets/ui/pets/rework-20261114/codex-v3/pets.json','utf8'))[code];
  assert.equal(map.source,art.sourceArt);
  const bytes=await readFile(map.source);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),art.sha256);
  assert.equal(map.sourceSha256,art.sha256);
  for(const [file,size] of [[map.source,1254],[map.thumb.slice(1),144],[map.portrait.slice(1),560]]){
    const {width,height,hasAlpha}=await sharp(file).metadata();
    assert.deepEqual([width,height,hasAlpha],[size,size,true]);
  }
  assert.equal(petDraftFromArt(art).battleSprite,map.portrait.slice(1));
});

test('registration, ownership, both battle modes and reward settlement use the SSS+ species',async t=>{
  const f=await petLiveFixture(t);
  const owner=async(path,options={})=>{
    const reply=await f.call(path,{...options,user:9});
    assert.equal(reply.status,200,JSON.stringify(reply.body));
    return reply.body;
  };
  const before=await owner('admin/pets');
  const {added,revision,pet}=await registerDwaejiguPet(owner);
  assert.equal(added,true);
  assert.equal(revision,before.revision+1);
  assert.deepEqual((await owner('admin/pets')).document.pets,[...before.document.pets,pet]);
  assert.deepEqual(await registerDwaejiguPet(owner),{added:false,revision,pet});
  const row=(await f.call('pets/v1/codex')).body.cards.find(row=>row.code===code);
  assert.equal(row.name,'돼지구');
  assert.equal(row.growthCap,'SSS+');
  assert.equal(row.configured,true);
  assert.equal(row.owned,false);
  assert.deepEqual(row.ready,['PVE','PVP']);
  assert.deepEqual(row.rewardBonuses,bonuses);

  const equip=(mode,expectedRevision=0)=>f.call('pets/v1/loadout',{body:{
    mode,petCode:code,expectedRevision,petCmsRevision:revision,requestId:crypto.randomUUID(),
  }});
  assert.equal((await equip('PVE')).status,403);
  await f.write('pet_collection_v1:2',{revision:2,pets:{[code]:1}});
  assert.equal((await equip('PVE')).status,200);
  assert.equal(await loadPetBattleSnapshot(f.env,2,'PVP'),null);
  assert.equal((await equip('PVP')).status,200);
  const pvePet=await loadPetBattleSnapshot(f.env,2,'PVE');
  const pvpPet=await loadPetBattleSnapshot(f.env,2,'PVP');
  const cards=COMPANION_REVIEW_CARDS;
  const pve=createPveBattleV2({cards,pet:pvePet,monster:{id:1,battle_power:300000},seed:3});
  const pvp=createPvpBattleV2({attackerCards:cards,defenderCards:cards,attackerPet:pvpPet,defenderPet:pvpPet,seed:3});
  for(const [battle,count] of [[pve,1],[pvp,2]]){
    const openings=battle.result.timeline.filter(event=>event.type==='PET_OPENING_BUFF');
    assert.equal(openings.length,count);
    for(const event of openings){
      assert.equal(event.name,'돼지구');
      assert.equal(event.hits.length,cards.length);
      for(const hit of event.hits)assert.equal(hit.after.speed,Math.round(hit.before.speed*1.65));
    }
  }
  for(const mode of ['PVE','PVP']){
    const summary=await readCollectionBonuses(f.env,2,mode);
    assert.deepEqual(summary.petBonuses,bonuses);
    assert.equal(await collectionRewardCoin(f.env,2,100,mode),165);
    assert.equal(await collectionDropPercent(f.env,2,mode+'_DROP'),35);
    assert.equal(rewardAmountWithBonus(100,summary.totals.accountXpPercent),165);
  }

  await f.pg.exec(`ALTER TABLE users ADD COLUMN coin BIGINT DEFAULT 100000000000000;
    CREATE TABLE coin_logs(user_id BIGINT,change_amount BIGINT,balance_after BIGINT,reason TEXT);
    INSERT INTO cnine_user_inventory(user_id,item_code,quantity,unseen_quantity) VALUES(2,'MASTER_STAR',1000000000,0)`);
  const run=(command,expectedRevision,extra)=>executePetGrowth(f.env,{id:2},{
    command,expectedRevision,requestId:crypto.randomUUID(),...extra,
  },{randomInt:n=>n-1});
  const instanceId=code+':1';
  const stats=await run('ROLL_STATS',0,{instanceId});
  assert.deepEqual(stats.pending.candidate,{attack:'SSS+',defense:'SSS+',hp:'SSS+',speed:'SSS+'});
  await run('APPLY',1,{pendingId:stats.pending.id});
  const trait=await run('ROLL_TRAIT',2,{instanceId});
  assert.deepEqual(trait.pending.candidate,{id:'LUCK',grade:'SSS+'});
  await run('APPLY',3,{pendingId:trait.pending.id});
  const grown=await loadPetBattleSnapshot(f.env,2,'PVE');
  assert.deepEqual(petGrowthBonuses(grown.growth).buffs.map(buff=>buff.percent),[65,65,65,35]);
  assert.equal(await collectionRewardCoin(f.env,2,100,'PVE'),200);
  assert.equal(await collectionRewardCoin(f.env,2,100,'PVP'),165);

  // The magnet uses its own potion roll. Losing the response must not spend a second potion.
  const settings=await f.settings(50_000);
  assert.equal(settings.status,200);
  const draw=(revision)=>({petCode:code,expectedRevision:revision,settingsRevision:settings.body.settings.revision,requestId:crypto.randomUUID()});
  const miss=draw(0),win=draw(1),potions=await f.balance();
  const attempt=(body,roll)=>attemptPetPotential(f.env,{id:2},body,{random:()=>roll});
  assert.equal((await attempt(miss,50_000)).success,false);
  assert.equal((await attempt(miss,0)).replayed,true);
  assert.equal(await f.balance(),potions-1);
  assert.equal((await attempt(win,49_999)).potential,'MAGNET');
  assert.equal((await attempt(win,999_999)).replayed,true);
  assert.equal(await f.balance(),potions-2);
  assert.equal((await loadPetBattleSnapshot(f.env,2,'PVE')).magnet,true);
  await assert.rejects(attempt(draw(2),0),{code:'PET_POTENTIAL_COMPLETE'});
  assert.equal(await f.balance(),potions-2);
});
