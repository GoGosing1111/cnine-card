import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {Container} from 'pixi.js';
import {ODIN_CODE,ODIN_EVENT,ODIN_SKILLS} from '../shared/mercenary-odin-v1.mjs';
import {playOdinSkill,clearOdin} from '../preview/project-v-v3/source/battle/OdinCombatPlayback.js';

test('several impacts in one mobile replay tick paint their own contact frame before each HP receipt',async()=>{
  const probe='data:text/javascript,'+encodeURIComponent(`
    export const loadOdinBank=async()=>({data:{clips:{full:{events:[]}}},destroy(){}});
    export class GoldenLancerPlayback{
      constructor(pixi,engine){this.engine=engine;}
      select(){}
      draw(t){this.engine.painted=t;}
      destroy(){}
    }`);
  const hook=registerHooks({resolve(url,context,next){
    return url==='/assets/ui/project-v/mercenaries/odin-20261130/renderer.mjs'?{url:probe,shortCircuit:true}:next(url,context);
  }});
  const parent=new Container(),combatLayer=new Container(),effectLayer=new Container();parent.addChild(combatLayer,effectLayer);
  function unit(id,x,team){
    const root=new Container(),view=new Container();root.x=x;root.y=420;root.addChild(view);combatLayer.addChild(root);
    return {id,team,root,view,hp:100,art:{bodyHeight:192},fullBodySprite:{renderable:true},animationController:{kill(){},setState(){}}};
  }
  const actor=unit('a',125,'ALLY'),enemy=unit('b',730,'ENEMY');actor.cardId=ODIN_CODE;
  const receipts=[],skill=ODIN_SKILLS.find(s=>s.key==='pursuit');
  const engine={combatLayer,effectLayer,uiLayer:effectLayer,scene:{width:960},visible:true,mobile:true,playbackEpoch:1,mercenaryEpoch:1,
    combatantById:id=>id===actor.id?actor:enemy,isAlive:u=>u.hp>0,actionPlaybackSpeed:()=>16,
    eventHpPercent:(_t,hp)=>hp,syncTargetHp(t,hp){receipts.push([t.id,hp,this.painted]);},showAccountBattleUnitDamage(){},
    timeline(build,cleanup){let state,options,onUpdate;const callbacks=[];
      build({to(value,config){state=value;options=config;},call(fn,_args,at){callbacks.push({fn,at});},eventCallback(_type,fn){onUpdate=fn;}});
      state.t=options.t;
      for(const {fn} of callbacks.sort((a,b)=>a.at-b.at))fn();
      // The device missed the whole attack between two paints. A repeated tick is also legal.
      for(let i=0;i<2;i++){options.onUpdate?.();onUpdate?.();}
      cleanup();return Promise.resolve(true);
    }};
  try{
    const beats=skill.contactsMs.map((atMs,i)=>({atMs,hits:[{targetId:enemy.id,damage:1,absorbed:0,targetHpAfter:99-i,targetMaxHp:100}]}));
    await playOdinSkill(engine,{type:ODIN_EVENT,actorId:actor.id,skillId:skill.id,beats});
    assert.deepEqual(receipts,beats.map((b,i)=>[enemy.id,99-i,skill.startMs/1000+b.atMs/1000]));
    assert.equal(engine.lastMercenaryPlayback.appliedContacts,beats.length);assert.equal(actor.fullBodySprite.renderable,true);
  }finally{clearOdin(engine);hook.deregister();parent.destroy({children:true});}
});
