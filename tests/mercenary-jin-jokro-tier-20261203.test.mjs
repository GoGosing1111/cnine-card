import test from 'node:test';
import assert from 'node:assert/strict';
import {cards,fighter,snapshot,team} from './helpers/helios-king-balance-20261106.mjs';
import {createPvpBattleV2,createPveBattleV2,simulateBattleV2Preview} from '../functions/_battle_v2_preview.js';
import {citadelEnemies} from '../functions/_legion_citadel_battle.js';
import {resolveLightningSaint,resolveOdin} from '../functions/_mercenary_lightning_saint.js';
import {resolveRyujinArea} from '../functions/_mercenary_ryujin.js';
import {SAINT_CODE,SAINT_SKILLS} from '../shared/mercenary-lightning-saint-v1.mjs';
import {ODIN_CODE,ODIN_SKILLS} from '../shared/mercenary-odin-v1.mjs';
import {RYUJIN_CODE,RYUJIN_AREA_SKILLS} from '../shared/mercenary-ryujin-v1.mjs';
import {JIN_JOKRO_CODE} from '../shared/mercenary-jin-jokro-v1.mjs';

const challengers=[ODIN_CODE,SAINT_CODE,RYUJIN_CODE];
const seeds=[1,7919,0x9e3779b1];
test('equal-build challengers beat Jin Jokro on either side with or without a shared SS companion',()=>{
  for(const [level,gear,power] of [[1,0,2e7],[21,1e8,2e9]])for(const paired of [true,false]){
    const party=code=>[snapshot(code,level,'PVP',gear),...(paired?[snapshot('V-998',level,'PVP',gear)]:[])];
    for(const id of challengers)for(const side of ['A','B'])for(const seed of seeds){
      const battle=createPvpBattleV2({attackerCards:cards(power),defenderCards:cards(power),seed,
        attackerMercenaries:party(side==='A'?id:JIN_JOKRO_CODE),defenderMercenaries:party(side==='B'?id:JIN_JOKRO_CODE)});
      assert.equal(battle.result.final.mercenaries.A.length,paired?2:1);
      assert.equal(battle.result.winner,side,[id,level,paired,side,seed].join('/'));
    }
  }
});

test('all three use fewer actions than Jin Jokro to clear a solo boss and a fixed twelve-enemy field',()=>{
  for(const seed of seeds){
    const boss=code=>createPveBattleV2({cards:cards(),mercenary:snapshot(code,21),seed,
      monster:{id:1,is_boss:1,battle_power:240e9}}).result;
    const wave=code=>simulateBattleV2Preview({teamA:team(code,'A','PVE',21,12e6),seed,
      teamB:citadelEnemies('crucible').initial.slice(0,12),encounterCapacity:12,maxActions:100,petMode:'PVE'});
    for(const run of [boss,wave]){
      const reference=run(JIN_JOKRO_CODE);
      assert.equal(reference.winner,'A');
      for(const code of challengers){
        const actual=run(code);
        assert.equal(actual.winner,'A');
        assert(actual.final.B.every(enemy=>enemy.hp===0));
        assert(actual.mercenaryActions<reference.mercenaryActions,[code,seed].join('/'));
      }
    }
  }
});

test('a crowded field caps the pooled area budget and preserves full boss hits for Ryujin',()=>{
  for(const [code,skill,resolve,fullTargets] of [
    [ODIN_CODE,ODIN_SKILLS.find(s=>s.targetRule==='all'),resolveOdin,6],
    [SAINT_CODE,SAINT_SKILLS.find(s=>s.targetRule==='all'),resolveLightningSaint,6],
    [RYUJIN_CODE,RYUJIN_AREA_SKILLS[0],resolveRyujinArea,4]
  ]){
    for(const count of [1,fullTargets,16]){
      const targets=Array.from({length:count},(_,i)=>({id:'B:'+i,side:'B',alive:true,hp:1e9,isBoss:i===0}));
      const received=new Map();
      resolve({actor:fighter(code),skill,targets:[...targets,targets[0]],hit:(_a,t,ratio)=>{
        received.set(t.id,(received.get(t.id)||0)+ratio);
        return {damage:1};
      },damage:()=>({hpDamage:1,absorbed:0}),knockout(){},emit(){}});
      assert.equal(received.size,count);
      for(const t of targets){
        const share=code===RYUJIN_CODE&&t.isBoss?1:Math.min(fullTargets,count)/count;
        assert(Math.abs(received.get(t.id)-skill.balance.damageRatio*share)<1e-8);
      }
    }
  }
});
