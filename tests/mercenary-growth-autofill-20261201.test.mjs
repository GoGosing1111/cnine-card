import assert from 'node:assert/strict';
import test from 'node:test';
import {initialMercenaryLevel, levelProgress, MERCENARY_LEVEL_KEY, quoteMercenaryAutoFill} from '../shared/mercenary-level-v1.mjs';
import {mercenaryGrowthLaunchPolicy} from '../shared/mercenary-growth-launch-20261016.mjs';
import {mercenaryPityFixture} from './helpers/mercenary-pity-fixture.mjs';

const stock=(code,duplicates,rank='SSS')=>({code,rank,duplicates,totalCopies:duplicates+1});
function quote(policy,state,target,rows) {
  return quoteMercenaryAutoFill({policy,state,target,owned:rows,catalog:rows});
}

test('auto-fill uses the least overflow then the fewest cards for every small stock combination',()=>{
  const policy=mercenaryGrowthLaunchPolicy();
  for(let same=0;same<=5;same++)for(let others=0;others<=5;others++){
    const rows=[stock('V-049',same),stock('V-055',others),stock('V-004',100,'SS')];
    for(const remaining of [1,99,100,101,199,200,201,250,299,300,350,400,550,1200]){
      const state={level:5,experience:policy.levels[4].requiredXp-remaining,breakthroughMask:0,revision:0};
      const q=quote(policy,state,rows[0],rows);
      assert.equal(q.neededXp,remaining);
      let best=null;
      for(let a=0;a<=same;a++)for(let b=0;b<=others;b++){
        const xp=300*a+100*b;
        if(xp>=remaining&&(!best||xp<best.xp||xp===best.xp&&a+b<best.count))best={xp,count:a+b};
      }
      if(!best){assert.deepEqual(q.materials,[]);assert.equal(q.shortfallXp,remaining-same*300-others*100);continue;}
      assert.equal(q.shortfallXp,0);
      assert.equal(q.materials.reduce((n,m)=>n+m.quantity,0),best.count);
      assert.equal(q.materials.reduce((n,m)=>n+m.quantity*(m.code==='V-049'?300:100),0),best.xp);
      assert.ok(q.materials.every(m=>m.code!=='V-004'&&m.quantity<=rows.find(r=>r.code===m.code).duplicates));
    }
  }
});
test('quotes span intermediate levels, preserve originals, prefer ordinary donors and stop at the next seal',()=>{
  const p=mercenaryGrowthLaunchPolicy(), rows=[stock('V-049',0),stock('V-055',60),stock('V-996',1000),stock('V-004',100,'SS')];
  const state=initialMercenaryLevel(), regular=quote(p,state,rows[0],rows);
  assert.equal(regular.neededXp,5250);
  assert.deepEqual(regular.materials,[{code:'V-055',quantity:53}]);
  assert.deepEqual(quote(p,state,rows[0],[...rows].reverse()),regular);
  assert.equal(quote(p,state,rows[2],rows).neededXp,26250);
  for(const [i,level] of [5,10,15,20].entries()){
    const state={level,experience:p.levels[level-1].requiredXp-100,breakthroughMask:(1<<i)-1,revision:i};
    assert.equal(quote(p,state,rows[0],rows).checkpoint,level);
    assert.equal(quote(p,state,rows[0],rows).neededXp,100);
    assert.equal(quote(p,{...state,experience:state.experience+100},rows[0],rows),null);
  }
  assert.equal(quote(p,{level:21,experience:0,breakthroughMask:15,revision:4},rows[0],rows),null);
});

for(const postgres of [false,true]) {
  test((postgres?'PostgreSQL':'SQLite')+' commits an agreed 110-card fill once, keeps manual limits and leaves the roll for a separate request',async t=>{
    const f=await mercenaryPityFixture(t,postgres);
    for(const l of f.policy.levels)l.requiredXp=1320;
    await f.setting(MERCENARY_LEVEL_KEY,f.policy);
    const state=async()=>(await f.call('state')).body;
    const before=await state(), target=before.cards.find(c=>c.code==='V-996');
    const q=quote(before.policy,target.growth,target,before.cards);
    assert.equal(q.neededXp,33000);assert.deepEqual(q.materials,[{code:target.code,quantity:110}]);
    const body={requestId:crypto.randomUUID(),mercenaryCode:target.code,revision:0,materials:q.materials,allowOverflow:false,autoFillPolicyRevision:before.policy.revision};
    const {autoFillPolicyRevision,...manual}=body;
    assert.ok((await f.call('train',manual)).status>=400);
    const forged={...body,materials:[{code:target.code,quantity:111}],allowOverflow:true};
    assert.equal((await f.call('train',forged)).body.code,'MERCENARY_LEVEL_CONFLICT');
    assert.equal((await f.call('train',{...body,autoFillPolicyRevision:autoFillPolicyRevision+1})).body.code,'MERCENARY_LEVEL_CONFLICT');
    assert.deepEqual((await state()).cards.find(c=>c.code===target.code).growth,target.growth);
    const preview=await f.call('preview',body);assert.equal(preview.status,200);assert.equal(preview.body.appliedXp,33000);
    const trained=await f.call('train',body);assert.equal(trained.status,200,JSON.stringify(trained.body));
    assert.equal(trained.body.action,'TRAIN');assert.equal(trained.body.result.breakthroughReady,true);
    const receipt=await f.call('receipt?requestId='+body.requestId);assert.deepEqual(receipt.body.result,trained.body.result);
    const replay=await f.call('train',body);assert.deepEqual(replay.body.result,trained.body.result);
    const fresh=await state(), card=fresh.cards.find(c=>c.code===target.code);
    assert.equal(card.duplicates,90);assert.equal(card.totalCopies,91);
    assert.equal(card.growth.revision,1);assert.equal(card.growth.breakthroughMask,0);
    assert.equal(levelProgress(fresh.policy,card.growth,card).breakthroughReady,true);
    const again=await f.call('train',{...body,requestId:crypto.randomUUID()});
    assert.equal(again.body.code,'MERCENARY_LEVEL_CONFLICT');
    assert.equal((await state()).cards.find(c=>c.code===target.code).duplicates,90);
  });
}
test('changed inventory cannot substitute a different donor; unavoidable overflow needs explicit consent',async t=>{
  const f=await mercenaryPityFixture(t);
  await f.setState('V-049',{level:5,experience:150,breakthroughMask:0,revision:1});
  const setStock=(code,n)=>f.p('UPDATE user_mercenary_cards_v1 SET total_copies=?,duplicate_count=? WHERE user_id=7 AND mercenary_code=?',n+1,n,code).run();
  await setStock('V-049',0);await setStock('V-055',2);
  const before=(await f.call('state')).body,target=before.cards.find(c=>c.code==='V-049');
  const q=quote(before.policy,target.growth,target,before.cards);assert.deepEqual(q.materials,[{code:'V-055',quantity:2}]);
  const body={requestId:crypto.randomUUID(),mercenaryCode:target.code,revision:1,materials:q.materials,autoFillPolicyRevision:before.policy.revision};
  assert.equal((await f.call('train',body)).body.code,'MERCENARY_LEVEL_OVERFLOW');
  await setStock('V-055',0);
  assert.equal((await f.call('train',{...body,allowOverflow:true})).body.code,'MERCENARY_LEVEL_CONFLICT');
  const fresh=(await f.call('state')).body, limited=fresh.cards.find(c=>c.code==='V-996');
  assert.equal(limited.duplicates,200);
  const next=quote(fresh.policy,target.growth,target,fresh.cards);
  const ok=await f.call('train',{...body,requestId:crypto.randomUUID(),materials:next.materials,allowOverflow:true});
  assert.equal(ok.status,200);assert.equal(ok.body.result.overflowXp,50);
  assert.deepEqual(ok.body.result.consumed.map(m=>[m.code,m.quantity]),[['V-996',2]]);
});
