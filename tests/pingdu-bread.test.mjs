import test from 'node:test';
import assert from 'node:assert/strict';
import {breadFixture} from './fixtures/pingdu-bread-v1.mjs';
import {breadBoardClient} from '../functions/_pingdu_bread_board.js';
import {createPlaydkIdentityClient} from '../functions/_playdk_client.js';
import {bindBatch} from '../admin/pingdu-bread-batch.js';
import {request as breadRequest} from '../events/pingdu-bread/client.js';
import {signature as breadIdentityHash} from '../functions/_pingdu_bread_store.js';
import {CNINE_WATCH_STREAMERS,SOOP_WATCH_PREFIX} from '../functions/_soop_watch.js';
import {breadOdds,percentUnits,RATE_TOTAL,scaleFixedRates,STARTER_REWARDS,BREAD_COIN_MAX,BREAD_STAR_MAX} from '../shared/pingdu-bread-odds.mjs';

const day = '2026-01-31', item = (code,quantity=1,chance=10000) => ({code,quantity,chance});
test('event and owner review requests allow the complete watch retry to finish',async t=>{
  const prior=Object.getOwnPropertyDescriptor(globalThis,'location');
  Object.defineProperty(globalThis,'location',{configurable:true,value:{origin:'https://game.example'}});
  t.after(()=>{if (prior) Object.defineProperty(globalThis,'location',prior); else delete globalThis.location;});
  const deadlines=[];
  t.mock.method(AbortSignal,'timeout',ms=>{deadlines.push(ms);return new AbortController().signal;});
  t.mock.method(globalThis,'fetch',async()=>Response.json({}));
  for (const [action,admin] of [['review',false],['review',true],['batch-step',true],['batch-pay',true],['state',false]]) {
    await breadRequest(action,{admin});
  }
  assert.deepEqual(deadlines,[60000,60000,60000,120000,30000]);
});
async function ok(responsePromise) {
  const response = await responsePromise, data = await response.json();
  assert.equal(response.status,200,JSON.stringify(data)); return data;
}
async function setup(t) {
  const f=await breadFixture(); t.after(()=>f.close());
  f.review=()=>ok(f.call('admin:review',{day,userId:1},f.owner));
  f.catalog=()=>ok(f.call('admin:catalog',null,f.owner));
  f.policy=async (items,revision)=>
    ok(f.call('admin:pool',{items,revision:revision ?? (await f.catalog()).config.revision},f.owner));
  f.state=()=>ok(f.call('state',null,f.player,{day}));
  return f;
}
test('verified KST activities and per-member lookups use account bindings and never grant on lookup',async t=>{
  const f=await setup(t);
  assert.equal((await f.call('state',null,null,{day})).status,401);
  assert.equal((await f.call('admin:accounts',null,f.player,{day})).status,403);
  assert.equal((await f.http('events/pingdu-bread/review',f.player,{body:{day},origin:'https://foreign.example'})).status,403);
  assert.equal((await f.call('review',{day:'2026-02-31'})).status,400);
  const a=await ok(f.call('review',{day,userId:2,posts:999999,seconds:999999}));
  assert.equal(a.posts,3); assert.equal(a.seconds,7261); assert.equal(a.granted,0);
  const [board,watch]=f.calls.map(call=>call[1]);
  assert.equal(board.userUuid,'bread-1'); assert.deepEqual(board.boardSlugs,['skm']);
  assert.deepEqual(watch.userSoopIds,['viewer-1']); assert.equal(watch.dateGte,day); assert.equal(watch.dateLt,'2026-02-01');
  assert.deepEqual(watch.streamerIds,CNINE_WATCH_STREAMERS.map(member=>member.id));
  assert.equal((await f.review()).revision,a.revision);
  const member=await ok(f.call('member',{day,memberId:CNINE_WATCH_STREAMERS[0].id}));
  assert.equal(member.seconds,120);
  assert.equal((await f.call('member',{day,memberId:'unknown'})).status,400);
  const stranger=await ok(f.call('state',null,{id:2,role:'USER',nickname:'눈송이'},{day,userId:1}));
  assert.equal(stranger.day,null); assert.equal(stranger.balance,0);
  const list=await ok(f.call('admin:accounts',null,f.owner,{day,search:'겨울'}));
  assert.deepEqual(list.rows.map(row=>row.userId),[1]); assert.equal(list.rows[0].activity.posts,3);
});
test('only reviewed activity can be settled once, each bun keeps its original pool and a replay returns the same item',async t=>{
  const f=await setup(t), activity=await f.review();
  const args={userId:1,day,quantity:2,revision:activity.revision,poolRevision:null};
  assert.equal((await f.call('admin:settle',args,f.owner)).status,409);
  assert.equal((await f.call('admin:pool',{revision:(await f.catalog()).config.revision,items:[item('MASTER_STAR',2,5000)]},f.owner)).status,400);
  const config=await f.policy([item('MASTER_STAR',7)]);
  args.poolRevision=config.revision;
  assert.equal((await f.call('admin:settle',args,f.player)).status,403);
  assert.equal((await f.call('admin:settle',{...args,revision:'old'},f.owner)).status,409);
  const both=await Promise.all([ok(f.call('admin:settle',args,f.owner)),ok(f.call('admin:settle',args,f.owner))]);
  assert.equal(both[0].granted,2); assert.equal(both[1].settledAt,both[0].settledAt);
  assert.equal((await f.call('admin:settle',{...args,quantity:3},f.owner)).status,409);
  await f.policy([item('SUIT_CORE_8',5)],config.revision);
  assert.equal((await f.state()).items[0].code,'MASTER_STAR');
  const a={requestId:crypto.randomUUID()};
  const [receipt,replay]=await Promise.all([ok(f.call('open',a)),ok(f.call('open',a))]);
  assert.deepEqual(receipt,replay); assert.equal(receipt.reward.code,'MASTER_STAR'); assert.equal(receipt.reward.quantity,7);
  assert.equal(receipt.balance,1); await ok(f.call('open',{requestId:crypto.randomUUID()}));
  assert.equal((await f.call('open',{requestId:crypto.randomUUID()})).status,409);
  const state=await f.state(); assert.equal(state.balance,0); assert.equal(state.history.length,2); assert.equal(state.grants.length,1);
  const logs=await f.row("SELECT COUNT(*) AS n FROM admin_logs WHERE action_type='PINGDU_BREAD_SETTLE'");
  assert.equal(Number(logs.n),1);
  const inv=await f.row("SELECT quantity,unseen_quantity FROM cnine_user_inventory WHERE user_id=1 AND item_code='MASTER_STAR'");
  assert.equal(Number(inv.quantity),14); assert.equal(Number(inv.unseen_quantity),14);
});

test('fixed rates and weighted automatic rows cover all integer outcomes exactly, including rounding and 0%',()=>{
  const fixed=p=>({code:'FIXED',quantity:1,mode:'fixed',fixedUnits:percentUnits(p)});
  const auto=w=>({code:'AUTO',quantity:1,mode:'auto',weight:w});
  const odds=breadOdds([fixed('7.000001'),auto(1),auto(1),auto(1)]);
  assert.deepEqual(odds.map(row=>row.units),[7000001,31000000,31000000,30999999]);
  assert.deepEqual(breadOdds([fixed(100),auto(2)]).map(row=>row.units),[RATE_TOTAL,0]);
  assert.deepEqual(breadOdds([fixed(0),auto(3),auto(1)]).map(row=>row.units),[0,75000000,25000000]);
  assert.deepEqual(scaleFixedRates([3000000,2000000]),[60000000,40000000]);
  assert.throws(()=>breadOdds([fixed(70),fixed(40),auto(1)]));
  assert.throws(()=>breadOdds([fixed(20),fixed(40)]));
  assert.throws(()=>breadOdds([auto(0)]));
  assert.throws(()=>percentUnits('0.0000001'));
  assert.throws(()=>scaleFixedRates([0,0]));
  assert.equal(breadOdds(STARTER_REWARDS).reduce((n,row)=>n+row.units,0),RATE_TOTAL);
});
test('full live catalog supports a new arbitrary inventory item, duplicate quantity tiers and server-owned rates and identity',async t=>{
  const f=await setup(t),{catalog,config}=await f.catalog();
  const publicTable=await ok(f.call('rewards',null,null));
  assert.equal(publicTable.items.length,12); assert(publicTable.items.every(row=>row.name && row.quantity && !Object.hasOwn(row,'weight')));
  assert.equal(config.items.length,12); assert.equal(config.items[0].units,8000000);
  assert.equal(catalog.filter(row=>row.code==='COIN').length,1);
  assert(publicTable.items.some(row=>row.code==='COIN' && row.quantity===BREAD_COIN_MAX && row.units===500000));
  assert(publicTable.items.some(row=>row.code==='MASTER_STAR' && row.quantity===BREAD_STAR_MAX && row.units===1000000));
  assert(catalog.some(row=>row.code==='FUTURE_GAME_ITEM')); assert(catalog.some(row=>row.code==='INACTIVE_GAME_ITEM'&&!row.active));
  const active={code:'FUTURE_GAME_ITEM',quantity:4,mode:'auto',weight:1,units:0,name:'위조 이름'};
  const impossible={code:'INACTIVE_GAME_ITEM',quantity:1,mode:'auto',weight:1};
  for (const entry of [impossible,{...impossible,code:'UNREGISTERED'}]) assert.equal((await f.call('admin:pool',{revision:config.revision,items:[entry]},f.owner)).status,400);
  const policy=await f.policy([active,{...active,quantity:9,mode:'fixed',fixedUnits:0}],config.revision);
  assert.deepEqual(policy.items.map(i=>i.units),[RATE_TOTAL,0]); assert.equal(policy.items[0].name,'새로 등록한 아이템');
  assert.equal((await f.call('admin:pool',{revision:config.revision,items:[active]},f.owner)).status,409);
  const reviewed=await f.review();
  await ok(f.call('admin:settle',{day,userId:1,quantity:1,revision:reviewed.revision,poolRevision:policy.revision},f.owner));
  await f.policy([item('MASTER_STAR')],policy.revision);
  const opened=await ok(f.call('open',{requestId:crypto.randomUUID()}));
  assert.equal(opened.reward.code,'FUTURE_GAME_ITEM'); assert.equal(opened.reward.quantity,4);
});
test('provider outages, missing consent, zero activity and changed binding remain distinguishable',async t=>{
  const f=await setup(t), p=await f.policy([item('MASTER_STAR')]);
  f.provider.getWatchRanking=async()=>{throw Error('provider offline')};
  f.provider.getDailyPostCount=async input=>({...input,timezone:'Asia/Seoul',count:0});
  const a=await f.review(); assert.equal(a.watchStatus,'UNAVAILABLE'); assert.equal(a.seconds,null); assert.equal(a.posts,0);
  assert.equal((await f.call('admin:settle',{day,userId:1,quantity:1,revision:a.revision,poolRevision:p.revision},f.owner)).status,409);
  f.provider.getDailyPostCount=async input=>({...input,timezone:'Asia/Seoul',count:5});
  const b=await ok(f.call('admin:review',{day,userId:2},f.owner)); assert.equal(b.watchStatus,'UNLINKED'); assert.equal(b.posts,5);
  await f.pg.query("UPDATE user_second_verifications SET provider_user_id='different' WHERE user_id=2");
  assert.equal((await f.call('admin:settle',{day,userId:2,quantity:1,revision:b.revision,poolRevision:p.revision},f.owner)).status,409);
  const changed=await ok(f.call('admin:review',{day,userId:2},f.owner));
  assert.notEqual(changed.revision,b.revision);
  await ok(f.call('admin:settle',{day,userId:2,quantity:1,revision:changed.revision,poolRevision:p.revision},f.owner));
  await f.pg.query('DELETE FROM app_meta WHERE key=$1',[SOOP_WATCH_PREFIX+'1']);
  assert.equal((await f.review()).watchStatus,'UNLINKED');
});
test('failed audits and failed item receipts roll back the whole grant or opening; same request recovers',async t=>{
  const f=await setup(t),activity=await f.review(),p=await f.policy([item('MASTER_STAR')]);
  const body={day,userId:1,quantity:1,revision:activity.revision,poolRevision:p.revision};
  f.fault('INSERT INTO admin_logs');
  assert.equal((await f.call('admin:settle',body,f.owner)).status,503);
  f.fault(null); assert.equal((await f.state()).balance,0); await ok(f.call('admin:settle',body,f.owner));
  const open={requestId:crypto.randomUUID()};
  f.fault('INSERT INTO pingdu_bread_opens_v1'); assert.equal((await f.call('open',open)).status,503);
  f.fault(null); assert.equal((await f.state()).balance,1);
  assert.equal(Number((await f.row("SELECT COUNT(*) AS n FROM inventory_logs WHERE reference_type='PINGDU_BREAD'")).n),0);
  await ok(f.call('open',open)); assert.equal((await f.state()).balance,0);
});

test('coin and star tiers accept the exact caps; a wallet opening and its bigint ledger commit and replay together',async t=>{
  const f=await setup(t), activity=await f.review();
  for (const [code,max] of [['COIN',BREAD_COIN_MAX],['MASTER_STAR',BREAD_STAR_MAX]]) {
    const p=await f.policy([item(code,max)]);
    assert.equal(p.items[0].quantity,max);
    assert.equal((await f.call('admin:pool',{items:[item(code,max+1)],revision:p.revision},f.owner)).status,400);
  }
  const config=await f.policy([item('COIN',BREAD_COIN_MAX)]);
  await ok(f.call('admin:settle',{day,userId:1,quantity:1,revision:activity.revision,poolRevision:config.revision},f.owner));
  const request={requestId:crypto.randomUUID()}, max=9223372036854775807n, before=max-BigInt(BREAD_COIN_MAX);
  await f.pg.query('UPDATE users SET coin=$1 WHERE id=1',[(before+1n).toString()]);
  assert.equal((await f.call('open',request)).status,409);
  assert.equal((await f.state()).balance,1);
  await f.pg.query('UPDATE users SET coin=$1 WHERE id=1',[before.toString()]);
  f.fault('INSERT INTO coin_logs');
  assert.equal((await f.call('open',request)).status,503);
  f.fault(null);
  assert.equal((await f.row('SELECT coin::text AS coin FROM users WHERE id=1')).coin,before.toString());
  const receipts=await Promise.all([ok(f.call('open',request)),ok(f.call('open',request))]);
  assert.deepEqual(receipts[0],receipts[1]); assert.equal(receipts[0].reward.quantity,BREAD_COIN_MAX);
  assert.equal(receipts[0].balance,0);
  const logs=await f.pg.query('SELECT change_amount::text AS amount,balance_after::text AS balance,reason FROM coin_logs');
  assert.deepEqual(logs.rows,[{amount:String(BREAD_COIN_MAX),balance:max.toString(),reason:'PINGDU_BREAD:'+request.requestId}]);
  assert.equal((await f.row('SELECT coin::text AS coin FROM users WHERE id=1')).coin,max.toString());
  assert.equal(Number((await f.row("SELECT COUNT(*) AS n FROM cnine_user_inventory WHERE item_code='COIN'")).n),0);
  const next='2026-02-01',star=await f.policy([item('MASTER_STAR',BREAD_STAR_MAX)]);
  const checked=await ok(f.call('admin:review',{day:next,userId:1},f.owner));
  await ok(f.call('admin:settle',{day:next,userId:1,quantity:1,revision:checked.revision,poolRevision:star.revision},f.owner));
  await ok(f.call('open',{requestId:crypto.randomUUID()}));
  assert.equal(Number((await f.row("SELECT quantity FROM cnine_user_inventory WHERE user_id=1 AND item_code='MASTER_STAR'")).quantity),BREAD_STAR_MAX);
});

const rules={postsPerBread:2, minutesPerBread:60, dailyCap:10};
test('existing default pools gain currency tiers while a custom live table keeps the operator odds',async t=>{
  const original=[
    ['MASTER_STAR',1_000_000,35],['ARMOR_ENHANCEMENT_SCROLL',1,25],['WEAPON_ENHANCEMENT_SCROLL',1,18],
    ['RANK_EXP_POTION_2X_60M',1,12],['CNINE_STREAMER_SHARD',1,7],['SUIT_CORE_8',1,2],['CNINE_WINTER_BOX',1,1]
  ].map(([code,quantity,weight])=>({code,quantity,mode:'auto',weight,units:weight*1e6}));
  for (const custom of [false,true]) {
    const f=await setup(t);
    const items=custom?[{...original[0],quantity:BREAD_STAR_MAX+1,units:100_000_000,weight:1}]:original;
    const legacy={revision:'old-pool',items};
    await f.pg.query("INSERT INTO app_meta(key,value) VALUES('pingdu_bread_pool_v1',$1),('pingdu_bread_pool_snapshot:old-pool',$2)",[JSON.stringify(legacy),JSON.stringify(items)]);
    const {config,catalog}=await f.catalog();
    assert.notEqual(config.revision,legacy.revision);
    if (custom) assert.deepEqual(config.items,[{...items[0],quantity:BREAD_STAR_MAX}]);
    else assert.deepEqual(config.items.map(row=>row.quantity),STARTER_REWARDS.map(row=>row.quantity));
    assert(catalog.some(row=>row.code==='COIN' && row.active));
    assert.deepEqual(JSON.parse((await f.row("SELECT value FROM app_meta WHERE key='pingdu_bread_pool_snapshot:old-pool'")).value),items);
  }
});
async function preview(f,previousId=null,overrides={}) {
  const body={day,id:crypto.randomUUID(),previousId,rules,...overrides};
  let run=await ok(f.call('admin:batch-start',body,f.owner));
  assert.equal((await ok(f.call('admin:batch-start',body,f.owner))).id,run.id);
  while (run.counts.pending || run.counts.checking) run=await ok(f.call('admin:batch-step',{day:body.day,id:run.id},f.owner));
  return run;
}
const confirmation=run=>({day:run.day,id:run.id,accounts:run.counts.ready,amount:run.amount});
test('the owner screen loads and submits the Korean calendar day and accepts explicitly selected past dates',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.parse('2026-12-31T14:59:59Z')});
  const fields=new Map();
  const field=id=>{
    if (!fields.has(id)) fields.set(id,{validity:{valid:true},addEventListener(){}});
    return fields.get(id);
  };
  const prior=Object.getOwnPropertyDescriptor(globalThis,'document');
  Object.defineProperty(globalThis,'document',{configurable:true,value:{getElementById:field,addEventListener(){}}});
  t.after(()=>{if (prior) Object.defineProperty(globalThis,'document',prior); else delete globalThis.document;});
  const calls=[];
  const api=async (action,{body,query})=>{
    calls.push([action,(body??query).day]);
    if (action==='batch-start') throw Error('Stop after capturing the submitted day');
    return {batch:null,defaults:rules};
  };
  const load=bindBatch(api,()=>{});
  await load();
  assert.equal(field('batchDay').value,'2026-12-31');
  t.mock.timers.tick(1000);
  await field('batchForm').onsubmit({preventDefault(){}});
  assert.equal(field('batchDay').max,'2027-01-01');
  field('batchDay').value='2026-12-30';
  await load();
  await field('batchForm').onsubmit({preventDefault(){}});
  assert.deepEqual(calls,[['batch','2026-12-31'],['batch','2027-01-01'],['batch-start','2027-01-01'],
    ['batch','2026-12-30'],['batch-start','2026-12-30']]);
});
test('same-day post eligibility survives a watch outage and the first recovered watch settlement is credited once',async t=>{
  const f=await setup(t), activeDay='2026-11-30';
  t.mock.timers.enable({apis:['Date'],now:Date.parse('2026-11-29T15:01:00Z')});
  const todayRules={postsPerBread:10,minutesPerBread:360,dailyCap:10000};
  f.provider.getDailyPostCount=async input=>{
    assert.equal(input.questDate,activeDay);
    return {count:input.userUuid==='bread-1'?10:0};
  };
  let watchAvailable=false;
  f.provider.getWatchRanking=async input=>{
    assert.equal(input.dateGte,activeDay);
    assert.equal(input.dateLt,'2026-12-01');
    if (!watchAvailable) throw Error('temporarily unavailable');
    return {ranking:{data:[{watchSeconds:6*3600}]}};
  };
  // Omit the day on the initial owner request, as supported by the normal API.
  const start=await ok(f.call('admin:batch-start',{rules:todayRules,id:crypto.randomUUID(),previousId:null},f.owner));
  assert.equal(start.day,activeDay);
  const posts=await ok(f.call('admin:batch-step',{day:start.day,id:start.id},f.owner));
  assert.equal(posts.counts.ready,1); assert.equal(posts.amount,1);
  await ok(f.call('admin:batch-pay',confirmation(posts),f.owner));
  const retry=previousId=>preview(f,previousId,{day:activeDay,rules:todayRules});
  const pending=await retry(posts.id);
  assert.equal(pending.counts.held,1); assert.equal(pending.amount,0);
  assert.match(pending.held[0].reason,/시청시간/);
  watchAvailable=true;
  const viewed=await ok(f.call('admin:review',{day:activeDay,userId:1},f.owner));
  assert.equal(viewed.posts,0); assert.equal(viewed.watchStatus,'OK'); assert.equal(viewed.watchSettled,false);
  const watch=await retry(pending.id);
  assert.equal(watch.counts.ready,1); assert.equal(watch.amount,1);
  const {config}=await f.catalog();
  const single={day:activeDay,userId:1,revision:viewed.revision,poolRevision:config.revision,quantity:1};
  await ok(f.call('admin:settle',single,f.owner));
  const paid=await ok(f.call('admin:batch-pay',confirmation(watch),f.owner));
  assert.equal(paid.counts.previous,1); assert.equal(paid.paidAmount,0);
  const state=await ok(f.call('state',null,f.player,{day:activeDay}));
  assert.equal(state.day.watchSettled,true); assert.equal(state.balance,2);
  assert.equal((await retry(watch.id)).amount,0);
});
test('a verified watch threshold can be paid during a board outage and recovered posts are credited separately',async t=>{
  const f=await setup(t);
  let boardAvailable=false;
  f.provider.getDailyPostCount=async input=>{
    if (input.userUuid!=='bread-1') return {count:0};
    if (!boardAvailable) throw Error('board unavailable');
    return {count:2};
  };
  const watch=await preview(f);
  assert.equal(watch.counts.ready,1); assert.equal(watch.amount,2);
  const body=confirmation(watch);
  await ok(f.call('admin:batch-pay',body,f.owner)); await ok(f.call('admin:batch-pay',body,f.owner));
  boardAvailable=true;
  const posts=await preview(f,watch.id);
  assert.equal(posts.amount,1); assert.equal(posts.newPosts,2);
  await ok(f.call('admin:batch-pay',confirmation(posts),f.owner));
  assert.equal((await f.state()).balance,3);
  assert.equal((await preview(f,posts.id)).amount,0);
});
test('paying for posts before the daily watch threshold leaves a later qualifying watch settlement available',async t=>{
  const f=await setup(t);
  let seconds=3599;
  f.provider.getWatchRanking=async()=>({ranking:{data:[{watchSeconds:seconds}]}});
  const posts=await preview(f);
  await ok(f.call('admin:batch-pay',confirmation(posts),f.owner));
  assert.equal((await f.state()).day.watchSettled,false);
  seconds=3600;
  const watch=await preview(f,posts.id);
  assert.equal(watch.amount,1); assert.equal(watch.counts.ready,1);
  await ok(f.call('admin:batch-pay',confirmation(watch),f.owner));
  assert.equal((await f.state()).day.watchSettled,true);
  assert.equal((await preview(f,watch.id)).amount,0);
});
test('one owner confirmation settles the full population atomically, excludes paid/changed/failed accounts, and resumes safely',async t=>{
  const f=await setup(t), config=(await f.catalog()).config;
  await f.pg.exec(`INSERT INTO users(id,status,coin,nickname) SELECT n,'ACTIVE',0,'회원'||n FROM generate_series(3,27) n;
    INSERT INTO user_second_verifications SELECT n,'PLAYDK','bread-'||n FROM generate_series(3,27) n;`);
  let outage=true;
  f.provider.getDailyPostCount=async input=>{
    if (input.userUuid==='bread-3' && outage) throw Error('offline');
    return {...input,timezone:'Asia/Seoul',count:input.userUuid==='bread-4'?0:3};
  };
  async function single(userId) {
    const r=await ok(f.call('admin:review',{day,userId},f.owner));
    return ok(f.call('admin:settle',{day,userId,quantity:7,revision:r.revision,poolRevision:config.revision},f.owner));
  }
  await single(2);
  const start={day,rules,id:crypto.randomUUID(),previousId:null};
  assert.equal((await f.call('admin:batch-start',start,f.player)).status,403);
  assert.equal((await f.call('admin:batch-start',{...start,rules:{...rules,minutesPerBread:0}},f.owner)).status,400);
  const run=await ok(f.call('admin:batch-start',start,f.owner));
  assert.equal(run.total,27); assert.equal(run.counts.pending,27);
  assert.equal((await f.call('admin:batch-pay',confirmation(run),f.owner)).status,409);
  const step={day,id:run.id};
  await Promise.all([ok(f.call('admin:batch-step',step,f.owner)),ok(f.call('admin:batch-step',step,f.owner))]);
  let resumed=(await ok(f.call('admin:batch',null,f.owner,{day}))).batch;
  assert(resumed.counts.pending>0 && resumed.counts.pending<26);
  while (resumed.counts.pending || resumed.counts.checking) resumed=await ok(f.call('admin:batch-step',step,f.owner));
  assert.equal(resumed.counts.ready,24); assert.equal(resumed.amount,26);
  assert.equal(resumed.counts.held,1); assert.equal(resumed.held[0].userId,3); assert.equal(resumed.counts.zero,1);
  assert.equal((await f.state()).balance,0);
  const body=confirmation(resumed);
  assert.equal((await f.call('admin:batch-pay',{...body,amount:9999},f.owner)).status,409);
  assert.equal((await f.call('admin:batch-pay',body,f.player)).status,403);
  await single(6);
  await f.pg.query("UPDATE user_second_verifications SET provider_user_id='new-5' WHERE user_id=5");
  f.fault('PINGDU_BREAD_BATCH');
  assert.equal((await f.call('admin:batch-pay',body,f.owner)).status,503);
  f.fault(null);
  assert.equal((await f.state()).balance,0); assert.equal((await f.row('SELECT COUNT(*)::int AS n FROM pingdu_bread_days_v1 WHERE settled_at IS NOT NULL')).n,2);
  const [paid,replay]=await Promise.all([ok(f.call('admin:batch-pay',body,f.owner)),ok(f.call('admin:batch-pay',body,f.owner))]);
  assert.deepEqual(paid,replay); assert.equal(paid.counts.paid,22); assert.equal(paid.paidAmount,24);
  assert.equal(paid.counts.previous,2); assert.equal(paid.counts.held,2); assert.equal((await f.state()).balance,3);
  assert.equal((await f.row("SELECT COUNT(*)::int AS n FROM admin_logs WHERE action_type='PINGDU_BREAD_BATCH'")).n,1);
  outage=false;
  const retry=await preview(f,run.id);
  assert.equal(retry.counts.previous,24); assert.equal(retry.counts.held,0); assert.equal(retry.counts.ready,2);
  assert.equal((await f.call('admin:batch-pay',body,f.owner)).status,409);
  const final=await ok(f.call('admin:batch-pay',confirmation(retry),f.owner));
  assert.equal(final.counts.paid,2); assert.equal(final.paidAmount,2); assert.equal((await f.state()).balance,3);
});
test('batch rules, stale reward configurations and expired review leases are enforced server-side',async t=>{
  const f=await setup(t);
  const run=await ok(f.call('admin:batch-start',{day,id:crypto.randomUUID(),previousId:null,rules:{...rules,dailyCap:1}},f.owner));
  await f.pg.query("UPDATE pingdu_bread_batch_entries_v1 SET status='checking',lease='expired',lease_until=CURRENT_TIMESTAMP-INTERVAL '1 minute' WHERE run_id=$1",[run.id]);
  const done=await ok(f.call('admin:batch-step',{day,id:run.id},f.owner));
  assert.equal(done.counts.ready,2); assert.equal(done.amount,2);
  await f.policy([item('MASTER_STAR',BREAD_STAR_MAX)]);
  assert.equal((await f.call('admin:batch-pay',confirmation(done),f.owner)).status,409);
  assert.equal((await f.state()).balance,0);
  assert.deepEqual((await ok(f.call('admin:batch',null,f.owner,{day:'2026-02-01'}))).defaults,{...rules,dailyCap:1});
});

test('published post IDs require exact Korean day and ownership and omit blind, deleted and duplicate rows across pages',async()=>{
  const input={userUuid:'writer',boardSlugs:['skm'],questDate:day}, scope={...input,timezone:'Asia/Seoul'};
  const row=(id,who='writer',extra={})=>({id,board:{slug:'skm'},author:who?{uuid:who}:null,createdAt:day+'T12:34:56',blind:false,...extra});
  const rows=[row(1),row(1),row(2,'writer',{blind:true}),row(3,'writer',{deletedAt:day}),row(4,'other'),row(5,null),
    ...Array.from({length:94},(_,i)=>row(i+100,'other')),row(6)];
  let unexpected=false;
  const queries=[], details=[];
  const fetcher=async url=>{
    if (url.pathname!=='/api/v2/p/post') {
      const id=Number(url.pathname.split('/').at(-1));details.push(id);
      return id===7?Response.json(row(7,null)):new Response(null,{status:404});
    }
    const params=Object.fromEntries(url.searchParams);queries.push(params);
    const n=Number(params.page);
    const data=rows.slice(100*(n-1),100*n);
    if (unexpected) data[0]=row(1,'writer',{blind:undefined});
    return Response.json({data,page:n,size:100,total:rows.length,more:n===1});
  };
  const api=breadBoardClient('https://board.example',fetcher,5000);
  const signed=async()=>({...scope,count:150,postsTruncated:true,posts:[5,7,8].map(postId=>({boardSlug:'skm',postId:String(postId)}))});
  assert.deepEqual((await api.getVisibleDailyPosts(input,signed)).map(p=>p.id),['skm/1','skm/5','skm/6','skm/7']);
  assert.deepEqual(queries.map(p=>p.page),['1','2']);assert.deepEqual(details,[7,8]);
  assert(queries.every(p=>p.authorUuid==='writer' && p.createdAtGte===day+'T00:00:00' && p.createdAtLt==='2026-02-01T00:00:00'));
  const verify=await api.verifyBreadPosts(day,[1,2,3,4,6].map(id=>({id:'skm/'+id,author:id===3?'other':'writer'})));
  assert.deepEqual([...verify],['skm/1','skm/6']);
  assert.equal(queries.at(-1).authorUuid,undefined);
  unexpected=true;
  await assert.rejects(api.getVisibleDailyPosts(input,signed));
  await assert.rejects(api.getVisibleDailyPosts(input,async()=>({...scope,questDate:'2026-02-01',count:1})));
});
function boardFixture(f,all) {
  f.provider.getVisibleDailyPosts=async ({userUuid})=>userUuid==='bread-1'?all.filter(post=>post.visible):[];
  f.provider.verifyBreadPosts=async (_day,targets)=>new Set(targets.filter(target=>all.some(post=>post.visible && post.id===target.id)).map(target=>target.id));
  f.provider.getWatchRanking=async()=>({ranking:{data:[{watchSeconds:0}]}});
}
const article=(n,extra={})=>({id:'skm/'+n,createdAt:day+'T14:00:00+09:00',visible:true,...extra});
test('a player refreshing 112 to 113 posts keeps the 11 approved buns and leaves the remaining three posts unpaid',async t=>{
  const f=await setup(t), all=Array.from({length:112},(_,i)=>article(i+1));
  boardFixture(f,all);
  f.provider.getWatchRanking=async()=>{throw Error('temporarily unavailable');};
  const run=await preview(f,null,{rules:{postsPerBread:10,minutesPerBread:360,dailyCap:10000}});
  assert.equal(run.amount,11);
  const before=await f.state();
  all.push(article(113));
  await f.pg.query("UPDATE pingdu_bread_days_v1 SET checked_at=checked_at-interval '30 seconds' WHERE user_id=1");
  const current=await ok(f.call('review',{day}));
  assert.equal(current.posts,113);
  assert.notEqual(current.revision,before.day.revision);
  const body=confirmation(run);
  const paid=await ok(f.call('admin:batch-pay',body,f.owner));
  assert.equal(paid.paidAmount,11);
  assert.deepEqual(await ok(f.call('admin:batch-pay',body,f.owner)),paid);
  const state=await f.state();
  assert.equal(state.balance,11);
  assert.equal(state.day.posts,3);
  assert.equal((await f.row("SELECT count(*)::int AS n FROM pingdu_bread_posts_v1 WHERE paid_at IS NOT NULL")).n,110);
});
test('linked public authors can be verified independently when the signed daily count is down',async()=>{
  const input={userUuid:'writer',boardSlugs:['skm'],questDate:day};
  const post=(id,author,extra={})=>({id,author:author?{uuid:author}:null,board:{slug:'skm'},createdAt:day+'T15:00:00',blind:false,...extra});
  const data=[post(1,'writer'),post(2,'other'),post(3,'writer',{blind:true}),post(4,'writer',{deletedAt:day})];
  const api=breadBoardClient('https://board.example',async()=>Response.json({data,page:1,size:100,total:data.length,more:false}),5000);
  const offline=async()=>{throw Error('signed daily count unavailable');};
  assert.deepEqual((await api.getVisibleDailyPosts(input,offline)).map(p=>p.id),['skm/1']);
  assert.deepEqual((await api.getVisibleDailyPosts(input,async()=>({...input,timezone:'Asia/Seoul',count:0,posts:[]}))).map(p=>p.id),['skm/1']);
  data.push(post(5,null));
  await assert.rejects(api.getVisibleDailyPosts(input,offline));
});
test('failed profile lookups share a fresh day list and only credit the linked public author',async()=>{
  const users=['one','two'], input={boardSlugs:['skm'],questDate:day};
  let dayReads=0, failDay=false;
  const api=breadBoardClient('https://board.example',async url=>{
    if (url.searchParams.has('authorUuid')) return new Response(null,{status:503});
    dayReads++;
    if (failDay) return new Response(null,{status:502});
    const data=users.map((uuid,i)=>({id:i+1,author:{uuid},board:{slug:'skm'},createdAt:day+'T12:00:00',blind:false}));
    return Response.json({data,total:data.length,more:false,page:1,size:100});
  },5000);
  const collect=userUuid=>api.getVisibleDailyPosts({...input,userUuid},async()=>{throw Error('unavailable');});
  const both=await Promise.all(users.map(collect));
  assert.deepEqual(both.map(posts=>posts.map(p=>p.id)),[['skm/1'],['skm/2']]);
  assert.equal(dayReads,1);
  failDay=true;
  await assert.rejects(collect('one'));
});
test('daily review persists the supplied seconds when the provider sends an unzoned generation time',async t=>{
  const f=await setup(t);
  const client=createPlaydkIdentityClient({baseUrl:'https://www.playdk.kr',accessKey:'qa',secretKey:'qa',fetch:async(_url,options)=>{
    const request=JSON.parse(options.body);
    return Response.json({dateGte:request.dateGte,dateLt:request.dateLt,generatedAt:day+'T22:28:09.397',
      ranking:{total:1,page:1,size:100,more:false,data:[{soopUserId:request.userSoopIds[0],watchSeconds:21600,position:1,rank:1}]}});
  }});
  f.provider.getWatchRanking=client.getWatchRanking;
  const activity=await f.review();
  assert.equal(activity.watchStatus,'OK');
  assert.equal(activity.seconds,21600);
  assert.equal((await f.state()).day.seconds,21600);
});
for (const cause of [{status:502},{code:'PLAYDK_TIMEOUT'}]) test('a '+(cause.status||cause.code)+' can recover the exact KST day total from two disjoint complete streamer groups',async t=>{
  const f=await setup(t), roster=CNINE_WATCH_STREAMERS.map(member=>member.id), calls=[];
  f.provider.getVisibleDailyPosts=async()=>[];
  f.provider.getWatchRanking=async request=>{
    calls.push(request);
    if (request.streamerIds.length===roster.length) throw Object.assign(Error('supplier failed'),{...cause,path:'/api/v2/ext/soop/watch/ranking'});
    return {ranking:{data:[{watchSeconds:request.streamerIds.includes(roster[0])?14400:7200}]}};
  };
  const reviewed=await f.review();
  assert.equal(reviewed.watchStatus,'OK');
  assert.equal(reviewed.seconds,21600);
  assert.deepEqual(calls.slice(1).flatMap(r=>r.streamerIds),roster);
  assert(calls.every(r=>r.dateGte===day && r.dateLt==='2026-02-01' && r.userSoopIds[0]==='viewer-1'));
  assert(calls.every(r=>r.userSoopIds.length===1 && r.pagination.page===1 && r.pagination.size===100));
});
test('a failed second streamer group yields no partial watch time and a permission denial is never retried',async t=>{
  const f=await setup(t), roster=CNINE_WATCH_STREAMERS.map(member=>member.id);
  let denied=false, calls=0;
  f.provider.getWatchRanking=async ({streamerIds})=>{
    calls++;
    if (!denied && streamerIds.length<roster.length && streamerIds.includes(roster[0])) return {ranking:{data:[{watchSeconds:30000}]}};
    throw Object.assign(Error('provider'),{status:denied?403:502,path:'/api/v2/ext/soop/watch/ranking'});
  };
  const missing=await f.review();
  assert.equal(missing.watchStatus,'UNAVAILABLE');assert.equal(missing.seconds,null);assert.equal(calls,3);
  denied=true; calls=0;
  const forbidden=await f.review();
  assert.equal(forbidden.watchStatus,'UNAVAILABLE');assert.equal(forbidden.seconds,null);assert.equal(calls,1);
});
test('replacing a reviewed post with a new public post keeps the changed approval on hold',async t=>{
  const f=await setup(t), all=[article(1),article(2)];
  boardFixture(f,all);
  const run=await preview(f);
  all[0].visible=false;
  all.push(article(3));
  await f.review();
  const paid=await ok(f.call('admin:batch-pay',confirmation(run),f.owner));
  assert.equal(paid.counts.held,1);
  assert.equal((await f.state()).balance,0);
});
test('reruns distinguish new and pending IDs, carry threshold remainders, and grant just new posts after a confirmed day',async t=>{
  const f=await setup(t), all=[article(1),article(2),article(3),article(9,{visible:false})];
  boardFixture(f,all);
  await f.policy([item('MASTER_STAR',3)]);
  await ok(f.call('review',{day})); // A player lookup cannot consume the first operator collection.
  const initial=await preview(f);
  assert.equal(initial.newPosts,3);assert.equal(initial.carryPosts,0);assert.equal(initial.amount,1);
  const repeat=await preview(f,initial.id);
  assert.equal(repeat.newPosts,0);assert.equal(repeat.carryPosts,3);assert.equal(repeat.amount,1);
  await ok(f.call('admin:batch-pay',confirmation(repeat),f.owner));
  assert.equal((await f.state()).balance,1);
  const remainder=await preview(f,repeat.id);
  assert.equal(remainder.amount,0);assert.equal(remainder.newPosts,0);assert.equal(remainder.carryPosts,1);
  await f.policy([item('SUIT_CORE_8',7)]);
  all.push(article(4));
  const more=await preview(f,remainder.id);
  assert.equal(more.newPosts,1);assert.equal(more.carryPosts,1);assert.equal(more.amount,1);
  const body=confirmation(more);
  const [a,b]=await Promise.all([ok(f.call('admin:batch-pay',body,f.owner)),ok(f.call('admin:batch-pay',body,f.owner))]);
  assert.deepEqual(a,b);assert.equal((await f.state()).balance,2);
  assert.equal((await ok(f.call('open',{requestId:crypto.randomUUID()}))).reward.code,'MASTER_STAR');
  assert.equal((await ok(f.call('open',{requestId:crypto.randomUUID()}))).reward.code,'SUIT_CORE_8');
  all[0].id='another/1'; // Same PLAY DK post moved between eligible boards.
  const last=await preview(f,more.id);
  assert.equal(last.newPosts,0);assert.equal(last.carryPosts,0);assert.equal(last.amount,0);
  assert.equal((await f.row('SELECT COUNT(*)::int AS n FROM pingdu_bread_posts_v1 WHERE paid_at IS NOT NULL')).n,4);
});
test('visibility is rechecked before individual and bulk credit; later activity receives only its incremental amount',async t=>{
  const f=await setup(t), all=[article(10),article(11)];
  boardFixture(f,all);
  const config=(await f.catalog()).config;
  const single=(review,quantity)=>f.call('admin:settle',{day,userId:1,quantity,revision:review.revision,poolRevision:config.revision},f.owner);
  const viewed=await f.review();
  all[1].visible=false;
  assert.equal((await single(viewed,2)).status,409);assert.equal((await f.state()).balance,0);
  const revised=await f.review();
  assert.equal(revised.posts,1);assert.equal(revised.newPosts,0);assert.notEqual(revised.revision,viewed.revision);
  await ok(single(revised,1));
  all.push(article(12));
  const run=await preview(f,null,{rules:{...rules,postsPerBread:1}});
  assert.equal(run.newPosts,1);assert.equal(run.amount,1);
  all.at(-1).visible=false;
  const held=await ok(f.call('admin:batch-pay',confirmation(run),f.owner));
  assert.equal(held.counts.held,1);assert.equal(held.paidAmount,0);assert.equal((await f.state()).balance,1);
  all.at(-1).visible=true;
  const again=await f.review();assert.equal(again.newPosts,0);assert.equal(again.posts,1);
  await ok(single(again,1));await ok(single(again,1));
  assert.equal((await f.state()).balance,2);assert.equal((await f.review()).posts,0);
});
test('legacy paid balances keep their old reward table, and only posts created after the legacy evidence can be added',async t=>{
  const f=await setup(t);
  await f.pg.exec(`CREATE TABLE pingdu_bread_days_v1 (
    user_id BIGINT,day DATE,identity_hash TEXT,revision TEXT,checked_at TIMESTAMPTZ,posts BIGINT,seconds BIGINT,
    board_status TEXT,watch_status TEXT,granted INTEGER DEFAULT 0,remaining INTEGER DEFAULT 0,settled_at TIMESTAMPTZ,
    settled_by BIGINT,pool TEXT,PRIMARY KEY(user_id,day));
    INSERT INTO pingdu_bread_days_v1 VALUES (1,'2026-01-31','old-hash','old-review','2026-01-31T12:00:00+09:00',
      17,7800,'OK','OK',4,2,'2026-01-31T12:10:00+09:00',99,'old-table');
    INSERT INTO pingdu_bread_days_v1(user_id,day,identity_hash,revision,checked_at,posts,seconds,board_status,watch_status)
      VALUES(2,'2026-01-31','old-hash','old-unpaid','2026-01-31T12:00:00+09:00',90,0,'OK','OK');`);
  const old=[{code:'MASTER_STAR',quantity:9,name:'마스터의 별',image:'/star.webp',units:RATE_TOTAL}];
  await f.pg.query('UPDATE pingdu_bread_days_v1 SET identity_hash=$1 WHERE user_id=2',[await breadIdentityHash({uuid:'bread-2',soopId:null},['skm'])]);
  await f.pg.query(`INSERT INTO app_meta(key,value) VALUES('pingdu_bread_coin_batch_schema_v3','1'),
    ('pingdu_bread_pool_v1',$1),('pingdu_bread_pool_snapshot:old-table',$2)`,[JSON.stringify({revision:'old-table',items:old}),JSON.stringify(old)]);
  assert.equal((await f.state()).balance,2);
  const p=await f.policy([item('SUIT_CORE_8')]);
  const send=(id,revision)=>f.call('admin:settle',{day,userId:id,quantity:1,revision,poolRevision:p.revision},f.owner);
  assert.equal((await send(2,'old-unpaid')).status,409);
  const all=[article(31,{createdAt:day+'T11:59:59+09:00'}),article(32)];
  boardFixture(f,all);
  const review=await f.review();
  assert.equal(review.granted,4);assert.equal(review.posts,1);assert.equal(review.newPosts,1);
  assert.equal(review.legacyReview.posts,17);assert.equal(Date.parse(review.legacyReview.checkedAt),Date.parse(day+'T12:00:00+09:00'));
  assert.equal((await f.row("SELECT (legacy_review->>'posts')::int AS n FROM pingdu_bread_days_v1 WHERE user_id=2")).n,90);
  await ok(send(1,review.revision));assert.equal((await f.state()).balance,3);
  const receipts=[];
  for (let i=0;i<3;i++) receipts.push((await ok(f.call('open',{requestId:crypto.randomUUID()}))).reward.code);
  assert.deepEqual(receipts,['MASTER_STAR','MASTER_STAR','SUIT_CORE_8']);
  const previous=article(41,{createdAt:day+'T11:30:00+09:00'}),later=article(42);
  f.provider.getVisibleDailyPosts=async()=>[previous,later];
  const carry=await ok(f.call('admin:review',{day,userId:2},f.owner));
  assert.equal(carry.posts,2);assert.equal(carry.newPosts,1);
  const carryAgain=await ok(f.call('admin:review',{day,userId:2},f.owner));
  assert.equal(carryAgain.posts,2);assert.equal(carryAgain.newPosts,0);
});
