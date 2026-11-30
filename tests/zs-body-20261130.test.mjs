import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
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
