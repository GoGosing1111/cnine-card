import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHuntSession} from '../preview/sustained-hunt-v2/session.mjs';
import {buildCitadelBattle} from '../functions/_legion_citadel_battle.js';
import {citadelSquads} from './helpers/legion-citadel-fixture.mjs';
import {buildApocalypseLegion} from '../functions/_apocalypse_legion.js';
import {MAGIC_SEASON2_REVIEW} from '../shared/magic-season2-v1.mjs';
import {APOCALYPSE_LEGION_BOSSES} from '../shared/apocalypse-legion-v1.mjs';
import '../assets/ui/project-v/account-battle-suits/zs-v1/battle.js';
import {buildBattleSuitFighter,buildFighter,buildMonsterFighter,simulateBattleV2Preview} from '../functions/_battle_v2_preview.js';
import {ensureZsBodyEquipment,publicBattleSuitCatalog} from '../functions/_battle_suit_zs_body.js';
import {__equipmentTest} from '../functions/_equipment.js';
import {SX_SUIT_CODE} from '../shared/sx-suit-v1.mjs';
import {ZS_BODY,ZS_AEGIS,zsVolleyImpactMs} from '../shared/zs-body-v1.mjs';

test('the equipment foundation registers one strong PvE suit and CMS round trips its full power',async t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  db.exec(`CREATE TABLE app_meta(key TEXT PRIMARY KEY,value TEXT,updated_at TEXT);
    CREATE TABLE character_equipment_items(code TEXT UNIQUE,name TEXT,slot TEXT,subtype TEXT,rarity TEXT,image_url TEXT,
    description TEXT,total_power INTEGER,pve_power INTEGER,pvp_power INTEGER,is_active INTEGER,is_public INTEGER,sort_order INTEGER,supply_enabled INTEGER,supply_weight INTEGER);
    INSERT INTO character_equipment_items(code,slot,pve_power,sort_order) VALUES('BATTLE_SUIT_SX','BATTLE_SUIT',80000000,145);`);
  const env=()=>({DB:{prepare:sql=>({all:()=>({results:db.prepare(sql).all()}),bind:(...args)=>({first:()=>db.prepare(sql).get(...args),run:()=>db.prepare(sql).run(...args)})}),
    batch:async rows=>{db.exec('BEGIN');try{for(const row of rows)row.run();db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}}});
  await ensureZsBodyEquipment(env());await ensureZsBodyEquipment(env());
  const row=db.prepare('SELECT * FROM character_equipment_items WHERE code=?').get(ZS_BODY.code);
  assert.equal(row.name,'ZS-BODY');assert.equal(row.sort_order,155);assert.equal(row.pve_power,130000000);
  assert.equal(row.total_power,row.pve_power);assert.equal(row.pvp_power,0);assert.equal(row.supply_enabled,0);
  assert.equal(row.is_public,1);assert.equal(row.is_active,1);
  db.exec("UPDATE character_equipment_items SET name='SX',is_active=1,is_public=1 WHERE code='BATTLE_SUIT_SX'");
  db.exec("INSERT INTO character_equipment_items(code,slot,is_active,is_public) VALUES('DRAFT','BATTLE_SUIT',1,0),('DISABLED','BATTLE_SUIT',0,1),('OTHER','TOP',1,1)");
  assert.deepEqual((await publicBattleSuitCatalog(env())).suits.map(s=>[s.code,s.pvePower]),[[row.code,130000000],[SX_SUIT_CODE,80000000]]);
  assert.deepEqual(__equipmentTest.equipmentPowerForSlot('BATTLE_SUIT',{code:row.code,totalPower:row.total_power}),{total:130000000,pve:130000000,pvp:0});
  assert.equal(__equipmentTest.equipmentPowerForSlot('BATTLE_SUIT',{code:SX_SUIT_CODE,pvePower:130000000}).pve,100000000);
  db.prepare('UPDATE character_equipment_items SET pve_power=7 WHERE code=?').run(row.code);
  await ensureZsBodyEquipment(env());assert.equal(db.prepare('SELECT pve_power FROM character_equipment_items WHERE code=?').get(row.code).pve_power,7);
});
function simulate(code,{power=80000000,count=1,apocalypse=false,defense=0,pvp=false,dead=false,millis=44000}={}){
  const mode=pvp?'PVP':'PVE';
  const a=Array.from({length:5},(_,i)=>({...buildFighter({id:String(i),power_type:'ATTACK',power:3000000},i,'A',null,mode),
    hp:dead&&i===4?0:1e12,maxHp:1e12,alive:!(dead&&i===4),shield:i===1?2e12:0,maxShield:i===1?2e12:0,attack:1,speed:200}));
  const b=Array.from({length:count},(_,i)=>({...buildMonsterFighter({id:i+1,battle_power:apocalypse?4400000000:50000000,is_boss:1}),id:'B:'+i,slot:i,
    isMonster:!pvp,hp:1e14,maxHp:1e14,shield:1e14,maxShield:1e14,attack:700,speed:200,isApocalypse:apocalypse,battleSuitSkillDefensePercent:defense}));
  const suit=buildBattleSuitFighter({code,pvePower:power});if(suit)suit.battleMode=mode;
  return simulateBattleV2Preview({teamA:suit?[...a,suit]:a,teamB:b,maxActions:2000,maxCombatDurationMs:millis,seed:27});
}
const regular=b=>b.timeline.find(e=>e.type==='TURN'&&e.actorKind==='BATTLE_SUIT'&&!e.dodge);
const volley=b=>b.timeline.find(e=>e.type==='SKILL_CHIP_CAST');
for(const apocalypse of [false,true]){
 test('SX comparison and one real contact per enemy, apocalypse '+apocalypse,()=>{
  const sx=simulate(SX_SUIT_CODE,{apocalypse}),zs=simulate(ZS_BODY.code,{apocalypse});
  const sample=b=>regular(b).damage+regular(b).absorbed;
  assert.ok(Math.abs(sample(zs)/sample(sx)-1.25)<.001);
  assert.ok(Math.abs(volley(zs).calculatedDamage/volley(sx).calculatedDamage-1.5)<.001);
  assert.ok(volley(simulate(ZS_BODY.code,{power:ZS_BODY.pvePower,apocalypse})).calculatedDamage>volley(sx).calculatedDamage);
  const many=simulate(ZS_BODY.code,{count:5,apocalypse});
  for(const cast of many.timeline.filter(e=>e.type==='SKILL_CHIP_CAST')){
    const receipts=many.timeline.filter(e=>e.castId===cast.castId&&e.type==='SKILL_CHIP_HIT');
    assert.equal(receipts.length,5);
    for(const [i,id] of cast.targetIds.entries()){
      const hit=receipts.find(h=>h.targetId===id);
      assert.equal(hit.combatAtMs-cast.combatAtMs,zsVolleyImpactMs(i,5));
      assert.equal(hit.damage+hit.absorbed,cast.targets.find(row=>row.targetId===id).calculatedDamage);
    }
  }
 });
}
test('party aegis refreshes real shields without stacking, preserving dead slots, PvP and immunity',()=>{
 const run=simulate(ZS_BODY.code,{dead:true}),wards=run.timeline.filter(e=>e.type==='BATTLE_SUIT_WARD');
 assert.deepEqual(wards.map(e=>e.combatAtMs),[250,20250,40250]);
 for(const e of wards){
  assert.equal(e.skillCode,ZS_AEGIS.code);assert.equal(e.targets.length,5);
  for(const row of e.targets)assert.equal(row.targetShieldAfter,Math.max(row.shieldBefore,row.targetMaxHp));
 }
 assert.ok(wards[0].targets.some(r=>r.shieldBefore>r.targetMaxHp&&r.targetShieldAfter===r.shieldBefore));
 assert.ok(run.timeline.some(e=>String(e.actorId).startsWith('B:')&&e.absorbed>0));
 assert.equal(volley(simulate(ZS_BODY.code,{apocalypse:true,defense:100})).calculatedDamage,0);
 for(const battle of [simulate(ZS_BODY.code,{pvp:true}),simulate(ZS_BODY.code,{power:0}),simulate(SX_SUIT_CODE)])
  assert.ok(!battle.timeline.some(e=>e.type==='BATTLE_SUIT_WARD'));
});

test('the body, weapon, outline and wing roots stay planted throughout idle and both guard clips',()=>{
 const data=JSON.parse(readFileSync(new URL('../assets/ui/project-v/account-battle-suits/zs-v1/manifest.json',import.meta.url)));
 const core=HongryeonBattle.create(data),world={home:{id:'s',x:300,y:400},height:200,facing:1,allies:[],enemies:[]};
 const still=core.sample('idle',0,world,true,0);
 for(const mode of ['idle','ward','aegis']){
  const clip=data.actors[mode],animatedWings=new Set();
  for(let tick=0;tick<clip.frameCount;tick++){
   const t=tick/60,sample=core.sample(mode,t,world,true,t);
   assert.deepEqual(sample.commands[sample.behind],still.commands[still.behind]);
   assert.deepEqual(sample.radiance.near,still.radiance.near);
   const ink=sample.radiance.back.find(c=>c.role==='white-contour'),base=still.radiance.back.find(c=>c.role==='white-contour');
   assert.deepEqual([ink.file,ink.rect,ink.x,ink.y,ink.ax,ink.ay],[base.file,base.rect,base.x,base.y,base.ax,base.ay]);
   animatedWings.add(JSON.stringify(sample.radiance.back.filter(c=>c.role?.includes('wing'))));
  }
  assert.ok(animatedWings.size>1);
 }
 for(const mode of ['dash','charge','thrust','lancevolley']){
  const clip=data.actors[mode];assert.ok(new Set(clip.frames.map(f=>f[0])).size>10);
  assert.deepEqual(clip.frames.at(-1).slice(1),data.actors.idle.frames[0].slice(1));
 }
});

function bossEncounter(id,{code=ZS_BODY.code,enabled=true,opening=0,season2=false}={}){
 const monster={id,is_boss:1,pve_difficulty:'APOCALYPSE',battle_power:50000000,pve_apocalypse_skill:{enabled,ultimate:{enabled,attackPercent:100,shieldPiercePercent:100}}};
 const enemies=buildApocalypseLegion(monster,buildMonsterFighter)||[buildMonsterFighter(monster)];
 for(const enemy of enemies)Object.assign(enemy,{attack:9e11,hp:1e14,maxHp:1e14,shield:0,defense:1,speed:enemy.isBoss?50000:35});
 const team=Array.from({length:5},(_,i)=>({...buildFighter({id:'c'+i,power_type:'ATTACK',power:30000},i,'A',null,'PVE'),hp:1e7,maxHp:1e7,attack:1,defense:0,speed:200,shield:0,maxShield:0}));
 // Boss basics are capped in this fixture so the full roster is present at the counter.
 for(const enemy of enemies)if(!enemy.isBoss)enemy.attack=1;
 const suit=buildBattleSuitFighter({code,pvePower:ZS_BODY.pvePower});
 return simulateBattleV2Preview({[MAGIC_SEASON2_REVIEW]:season2,teamA:[...team,suit],teamB:enemies,maxActions:90,maxCombatDurationMs:65000,forcedMonsterEvery:1,openingBossUltimatePercent:opening,bossUltimateCapPercent:500,seed:27});
}
test('one party response before each actual Apocalypse boss area hit, including two-target cleaves and full pierce',()=>{
 for(const boss of APOCALYPSE_LEGION_BOSSES){
  const run=bossEncounter(boss.monsterId),wards=run.timeline.filter(e=>e.type==='BATTLE_SUIT_WARD');
  assert.equal(wards[0].trigger,'APOCALYPSE_DEPLOY');
  const ward=wards.find(w=>w.triggerSkillCode===boss.skills.find(s=>s.kind==='ultimate').code);
  const ultimate=run.timeline.find(e=>e.type==='APOCALYPSE_SKILL'&&e.kind==='ultimate');
  assert.ok(ultimate,boss.code);assert.equal(ward.trigger,'APOCALYPSE_BOSS_AREA');
  assert.equal(ward.triggerActorId,ultimate.actorId);assert.equal(ward.triggerSkillCode,ultimate.skillCode);
  assert.equal(ward.targets.length,6);assert.equal(ward.combatGroup,ultimate.combatGroup);assert.ok(ward.seq<ultimate.seq);
  assert.equal(ultimate.guardSkillCode,ZS_AEGIS.code);assert.equal(ultimate.shieldPiercePercent,100);
  assert.equal(ultimate.hits.length,boss.skills.find(s=>s.kind==='ultimate').targetCount==='ALL'?5:2);
  for(const hit of ultimate.hits){assert.equal(hit.damage,0,boss.code);assert.ok(hit.absorbed>0,JSON.stringify([boss.code,hit]));assert.ok(hit.targetShieldAfter<hit.targetMaxHp);}
  for(const event of run.timeline.filter(e=>e.type==='APOCALYPSE_SKILL'&&e.kind!=='ultimate')){
   const count=boss.skills.find(s=>s.code===event.skillCode).targetCount;
   const area=count==='ALL'||count>1;
   assert.equal(Boolean(event.guardSkillCode),area,boss.code);
   assert.ok(event.hits.every(hit=>area?hit.blockedStatus===event.kind&&!hit.status:hit.status===event.kind));
  }
  assert.ok(ultimate.hits.every(h=>h.guarded&&h.targetHpAfter===h.targetHpBefore));
  assert.ok(ultimate.hits.some(h=>h.preventedDamage>h.targetMaxHp||h.glancing));
 }
 assert.ok(!bossEncounter(75,{enabled:false}).timeline.some(e=>e.trigger==='APOCALYPSE_BOSS_AREA'));
 const combined=bossEncounter(75,{season2:true}).timeline.find(e=>e.type==='APOCALYPSE_SKILL'&&e.kind==='ultimate');
 assert.ok(combined.hits.every(h=>h.damage===0&&h.absorbed>0));
 const sx=bossEncounter(75,{code:SX_SUIT_CODE}).timeline;
 assert.ok(!sx.some(e=>e.type==='BATTLE_SUIT_WARD'));assert.ok(sx.find(e=>e.type==='APOCALYPSE_SKILL'&&e.kind==='ultimate').hits.some(h=>h.damage>0));
});
test('legacy opening Apocalypse area strike cannot spill damage through the ZS formation counter',()=>{
 const run=bossEncounter(999,{opening:500}),wards=run.timeline.filter(e=>e.trigger==='APOCALYPSE_BOSS_AREA'),boss=run.timeline.find(e=>e.type==='BOSS_ULTIMATE');
 assert.equal(wards.length,1);assert.equal(wards[0].triggerSkillCode,'BOSS_ULTIMATE');assert.equal(wards[0].combatAtMs,0);
 assert.ok(wards[0].seq<boss.seq);assert.ok(boss.hits.every(h=>h.absorbed===h.targetMaxHp&&h.damage===0&&h.preventedDamage>h.targetMaxHp&&h.targetHpBefore===h.targetHpAfter));
 assert.ok(!bossEncounter(999).timeline.some(e=>e.trigger==='APOCALYPSE_BOSS_AREA'));
});

test('solo Legion Hunt automatically refreshes the equipped ZS ward from the authoritative hunt clock',()=>{
 const suit={code:ZS_BODY.code,pvePower:ZS_BODY.pvePower};
 const snapshot={cards:Array.from({length:5},(_,i)=>({id:'HUNT'+i,title:'테스트',power:30000000,power_type:'ATTACK'})),battleSuit:suit,cardSupportBonus:0,characterBonus:{battleSuitPve:suit.pvePower,equippedBattleSuit:suit}};
 const session=createHuntSession({snapshot,difficulty:'normal',seed:91,limitMs:45000});
 const timeline=session.payload.battleV2.result.timeline,wards=timeline.filter(e=>e.type==='BATTLE_SUIT_WARD');
 assert.ok(wards.length>=2);assert.equal(wards[0].combatAtMs,250);
 for(const [index,ward] of wards.entries()){
  assert.equal(ward.trigger,'LEGION_AUTO');assert.equal(ward.combatAtMs,250+index*20000);assert.ok(ward.targets.length>=5);
 }
});
test('two-person Legion deploys one automatic party shield regardless of carrier count, saved in replay frames',()=>{
 const squads=citadelSquads();
 for(const owners of [[0,1],[1],[]]){
  const {chunks,replay}=buildCitadelBattle(squads.map((s,i)=>({...s,zsAegis:owners.includes(i)})),101);
  const wards=chunks.flatMap(c=>c.events).filter(e=>e.type==='BATTLE_SUIT_WARD');
  if(!owners.length){assert.equal(wards.length,0);continue;}
  assert.ok(wards.length>=2);assert.equal(wards[0].targets.length,8);
  for(const [index,ward] of wards.entries()){
   assert.equal(ward.trigger,'LEGION_AUTO');assert.equal(ward.combatAtMs,250+index*20000);
   assert.ok(owners.some(i=>squads[i].ownerId===ward.ownerId));
  }
  const first=chunks[0].frames.find(f=>f[0]===250);assert.ok(first);
  const visible=new Map();for(let i=0;i<first[1].length;i+=3)visible.set(replay.units[first[1][i]]?.id,first[1][i+2]);
  for(const target of wards[0].targets)assert.equal(visible.get(target.targetId),target.targetShieldAfter);
 }
});
