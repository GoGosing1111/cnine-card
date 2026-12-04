import test from 'node:test';
import assert from 'node:assert/strict';
import {jointFixture} from './helpers/joint-db.mjs';
import {accountRankAward,accountRankBenefits,accountRankIdleSettlement,ensureAccountRank,readAccountRank,publicAccountRank,levelFromTicks,MAX_RANK_TICKS,rankCards,rankCoin,settleRankedHunt,handleAccountRank} from '../functions/_account_rank.js';
import {buildFighter} from '../functions/_battle_v2_preview.js';
import {RANKS} from '../shared/account-ranks-v1.mjs';
import {rankLevelTicks,rankNextTicks,MARSHAL_RANK_TICKS} from '../functions/_account_rank_curve.js';
import {onRequest as docsPrivacy} from '../functions/docs/_middleware.js';
import {onRequest as scriptsPrivacy} from '../functions/scripts/_middleware.js';
import {onRequest as testsPrivacy} from '../functions/tests/_middleware.js';
import {onRequest as previewPrivacy} from '../functions/preview/account-rank-v1/_middleware.js';

test('growth documents and settlement code are private; rank art remains public',async()=>{
  for(const [handler,paths] of [[docsPrivacy,['docs/account-level-rank-proposal-20260916.md','docs/account-rank-live-20260916.md']],[scriptsPrivacy,['scripts/internal/account-rank-growth-v1.mjs']],[testsPrivacy,['tests/account-rank-live-v1.test.mjs']],[previewPrivacy,['preview/account-rank-v1/README.md','preview/account-rank-v1/assets/prompts.json']]]){
    for(const path of paths)assert.equal((await handler({request:new Request('https://local/'+path),next:()=>new Response('asset')})).status,404);
  }
  for(const path of ['','index.html','model.mjs','assets/trainee-v1.png'])assert.equal((await previewPrivacy({request:new Request('https://local/preview/account-rank-v1/'+path),next:()=>new Response('asset')})).status,200);
});

test('all 253 levels have one rank; boundaries, max and defaults are exact',()=>{
  for(let l=1;l<=253;l++){
    const ticks=rankLevelTicks(l);
    assert.equal(levelFromTicks(ticks),l);
    if(l>1)assert.equal(levelFromTicks(ticks-1),l-1);
    assert.equal(RANKS.filter(r=>r.min<=l&&r.max>=l).length,1);
  }
  assert.equal(publicAccountRank().level,1);assert.equal(publicAccountRank(Infinity).level,253);
  assert.equal(publicAccountRank(MAX_RANK_TICKS*2).code,'IMPERIAL_MARSHAL');
  assert.equal(publicAccountRank(MAX_RANK_TICKS).presetSlots,5);
  for(const k of ['xp','totalXp','nextXp','ticks','sources','growth'])assert.equal(k in publicAccountRank(100000),false);
});

test('public EXP progress resets at level-up, preserves fractions and ends at MAX',()=>{
  assert.deepEqual(publicAccountRank().progress,{current:0,required:512,percent:0,maxed:false});
  assert.deepEqual(publicAccountRank(8*600).progress,{current:8,required:512,percent:1.56,maxed:false});
  assert.deepEqual(publicAccountRank(512*600).progress,{current:0,required:544,percent:0,maxed:false});
  assert.equal(publicAccountRank(301).progress.current,0.501);
  for(let l=1;l<253;l++){
    const start=rankLevelTicks(l),end=rankLevelTicks(l+1);
    assert.equal(publicAccountRank(start).progress.percent,0);
    assert.ok(publicAccountRank(end-1).progress.percent<100);
    assert.equal(publicAccountRank(end).level,l+1);
  }
  for(const ticks of [MAX_RANK_TICKS,MAX_RANK_TICKS*2,Infinity])assert.deepEqual(publicAccountRank(ticks).progress,{current:0,required:0,percent:100,maxed:true});
});

test('combat applies attack/HP separately, preserves defense/speed and completely excludes PVP',()=>{
  const card={id:'1',power:100000,power_type:'ATTACK'};
  const [buffed]=rankCards([card],{attackBp:1000,hpBp:1500});
  const base=buildFighter(card,0,'A',null,'PVE'),rank=buildFighter(buffed,0,'A',null,'PVE');
  assert.equal(rank.attack,Math.round(base.attack*1.1));assert.equal(rank.maxHp,Math.round(base.maxHp*1.15));
  assert.equal(rank.defense,base.defense);assert.equal(rank.speed,base.speed);
  assert.deepEqual(buildFighter(buffed,0,'A',null,'PVP'),buildFighter(card,0,'A',null,'PVP'));
  assert.deepEqual(buildFighter(buffed,0,'B',null,'PVE'),buildFighter(card,0,'B',null,'PVE'));
});

for(const postgres of [false,true]){
  const label=postgres?'PostgreSQL':'SQLite';
  test(`${label}: the level ranking excludes staff before ranking players by exact EXP across pages`,async t=>{
    const f=await jointFixture(t,{postgres});
    const columns=["ALTER TABLE users ADD COLUMN status TEXT DEFAULT 'ACTIVE'","ALTER TABLE users ADD COLUMN banned_until TEXT"];
    if(postgres)await f.env.DB.execSchema(columns);
    else for(const sql of columns)await f.p(sql).run();
    await ensureAccountRank(f.env);
    const baseline=rankLevelTicks(120);
    await f.p("UPDATE users SET role='USER' WHERE id IN (7,8)").run();
    await f.p('UPDATE users SET nickname=? WHERE id=7','내 계정').run();
    await f.p('INSERT INTO account_rank_progress_v1(user_id,total_ticks) VALUES(7,?),(8,?)',baseline+300,baseline+301).run();
    for(let id=20;id<=51;id++){
      await f.p("INSERT INTO users(id,nickname,role) VALUES(?,?,'USER')",id,'공동 '+id).run();
      await f.p('INSERT INTO account_rank_progress_v1(user_id,total_ticks) VALUES(?,?)',id,rankLevelTicks(121)).run();
    }
    await f.p(`INSERT INTO users(id,nickname,role,status,banned_until) VALUES
      (60,'새 계정','USER','ACTIVE',NULL),(61,'정지','USER','BANNED',NULL),(62,'기간 정지','USER','ACTIVE','2099-01-01 00:00:00'),
      (63,'운영자','OWNER','ACTIVE',NULL),(64,'관리자',' admin ','ACTIVE',NULL)`).run();
    await f.p('INSERT INTO account_rank_progress_v1(user_id,total_ticks) VALUES(63,?),(64,?)',MAX_RANK_TICKS,rankLevelTicks(121)).run();
    const deps={authenticate:async()=>({...f.user,role:'USER'}),json:(body,status=200)=>Response.json(body,{status})};
    const request=(page,method='GET',auth=deps)=>handleAccountRank({path:'account-rank/ranking',
      request:new Request('https://local/api/account-rank/ranking?page='+page,{method}),env:f.env,deps:auth});
    assert.equal((await request('1','GET',{...deps,authenticate:async()=>null})).status,401);
    assert.equal((await request('1','POST')).status,405);
    assert.equal((await request('-1')).status,400);
    const first=await (await request('1')).json(),second=await (await request('me')).json();
    assert.deepEqual([first.total,first.pages,first.entries.length,first.me.place,first.me.page],[35,2,30,34,2]);
    assert(first.entries.every(row=>row.place===1&&row.level===121));
    assert.deepEqual(second.entries.map(row=>row.place),[1,1,33,34,35]);
    assert.deepEqual(second.entries.map(row=>row.experience),[0,0,0.501,0.5,0]);
    assert.equal(second.entries.at(-1).level,1);
    assert.deepEqual(second.entries.filter(row=>row.isMe).map(row=>row.nickname),['내 계정']);
    assert.equal(new Set([...first.entries,...second.entries].map(row=>row.nickname)).size,35);
    assert.deepEqual(await (await request('999')).json(),second);
    for(const id of [63,64]){
      const staffView=await (await request('me','GET',{...deps,authenticate:async()=>({id})})).json();
      assert.deepEqual(staffView,{...first,me:null});
    }
    await f.p("UPDATE users SET role='ADMIN' WHERE id=7").run();
    const promoted=await (await request('2')).json();
    assert.equal(promoted.me,null);
    assert.equal(promoted.total,34);
    assert.deepEqual(promoted.entries.map(row=>row.place),[1,1,33,34]);
  });
  test(`${label}: existing Marshal cap widens and each promotion settles once with its combat bonus`,async t=>{
    const f=await jointFixture(t,{postgres});
    const oldTable=`CREATE TABLE account_rank_progress_v1(user_id INTEGER PRIMARY KEY,total_ticks INTEGER NOT NULL DEFAULT 0 CHECK(total_ticks>=0 AND total_ticks<=${MARSHAL_RANK_TICKS}),updated_at TEXT NOT NULL DEFAULT 'original')`;
    if(postgres)await f.env.DB.execSchema(oldTable);
    else await f.p(oldTable).run();
    await f.p('INSERT INTO account_rank_progress_v1(user_id,total_ticks) VALUES(7,?)',MARSHAL_RANK_TICKS).run();
    const original=await f.p('SELECT * FROM account_rank_progress_v1 WHERE user_id=7').first();
    await ensureAccountRank(f.env);
    await ensureAccountRank({DB:f.env.DB});
    assert.deepEqual(await f.p('SELECT * FROM account_rank_progress_v1 WHERE user_id=7').first(),original);
    const card={id:'1',power:100000,power_type:'ATTACK'};
    const base=buildFighter(card,0,'A',null,'PVE');
    const promotions=[
      [251,'GRAND_MARSHAL',1795200,2000,3000],
      [252,'COMMANDER_IN_CHIEF',3590400,3000,4500],
      [253,'IMPERIAL_MARSHAL',7180800,5000,7500]
    ];
    for(const [level,code,xp,attackBp,hpBp] of promotions){
      assert.equal(rankNextTicks(level-1),xp*600);
      assert.equal(publicAccountRank(rankLevelTicks(level-1)).progress.required,xp);
      await f.p('UPDATE account_rank_progress_v1 SET total_ticks=? WHERE user_id=7',rankLevelTicks(level)-4800).run();
      const event='promotion-'+level;
      await f.env.DB.batch(await accountRankAward(f.env,7,'HUNT',event));
      await f.env.DB.batch(await accountRankAward(f.env,7,'HUNT',event));
      const rank=await readAccountRank(f.env,7);
      assert.deepEqual([rank.level,rank.code,rank.attackBp,rank.hpBp],[level,code,attackBp,hpBp]);
      assert.equal(rank.progress.current,0);assert.equal(rank.progress.maxed,level===253);
      const benefits=await accountRankBenefits(f.env,7,'HUNT');
      const [buffed]=rankCards([card],benefits);
      const fighter=buildFighter(buffed,0,'A',null,'PVE');
      assert.equal(fighter.attack,Math.round(base.attack*(1+attackBp/10000)));
      assert.equal(fighter.maxHp,Math.round(base.maxHp*(1+hpBp/10000)));
      assert.deepEqual(buildFighter(buffed,0,'A',null,'PVP'),buildFighter(card,0,'A',null,'PVP'));
    }
    await assert.rejects(()=>f.p('UPDATE account_rank_progress_v1 SET total_ticks=? WHERE user_id=7',MAX_RANK_TICKS+1).run());
    assert.equal(Number((await f.p('SELECT COUNT(*) n FROM account_rank_receipts_v1 WHERE user_id=7').first()).n),3);
  });
  test(`${label}: Lv.1 baseline, every source payout, replay, failed transaction and cap`,async t=>{
    const f=await jointFixture(t,{postgres});await ensureAccountRank(f.env);
    assert.equal((await readAccountRank(f.env,7)).level,1);
    assert.equal(Number((await f.p('SELECT COUNT(*) n FROM account_rank_progress_v1').first()).n),0,'reads do not create account progress');
    const sources={HUNT:8,APOCALYPSE:24,RAID:20,ESCORT:30,SIEGE:120,SEAL:100,TOWER:10,SCRAPYARD:20,COW_ROOM:30,RIFT:30,
      CORE_RAID_WEEKLY:1000/3,LICH_RAID_WEEKLY:500/3,MADARA_RAID_WEEKLY:500/3};
    let expected=0;
    for(const [source,xp] of Object.entries(sources)){
      await f.env.DB.batch(await accountRankAward(f.env,7,source,'one'));expected+=xp*600;
      await f.env.DB.batch(await accountRankAward(f.env,7,source,'one'));
      assert.equal(Number((await f.p('SELECT total_ticks FROM account_rank_progress_v1 WHERE user_id=7').first()).total_ticks),expected);
    }
    const writes=await accountRankAward(f.env,7,'SEAL','rollback');f.fail('UPDATE account_rank_progress_v1');
    await assert.rejects(()=>f.env.DB.batch(writes));f.fail('');
    assert.equal(Number((await f.p("SELECT COUNT(*) n FROM account_rank_receipts_v1 WHERE event_id='rollback'").first()).n),0);
    await f.env.DB.batch(await accountRankAward(f.env,7,'HUNT','invalid-settlement',{guard:'1=0'}));
    assert.equal(Number((await f.p("SELECT COUNT(*) n FROM account_rank_receipts_v1 WHERE event_id='invalid-settlement'").first()).n),0);
    await f.p('UPDATE account_rank_progress_v1 SET total_ticks=? WHERE user_id=7',MAX_RANK_TICKS-1).run();
    await f.env.DB.batch(await accountRankAward(f.env,7,'SEAL','max'));
    assert.equal((await readAccountRank(f.env,7)).level,253);
    for(const scope of ['PVP','RAID','SEAL','SIEGE','TOWER','CLAN','TERRITORY','unknown'])assert.deepEqual(await accountRankBenefits(f.env,7,scope),{attackBp:0,hpBp:0,coinBp:0,dropBp:0});
    assert.equal(rankCoin(10000,await accountRankBenefits(f.env,7,'HUNT')),10750);
    assert.equal((await readAccountRank(f.env,8)).level,1,'another account is isolated');
    await assert.rejects(()=>accountRankAward(f.env,7,'PVP','bad'));
  });
  test(`${label}: hunt coin and XP are atomic and replay-safe`,async t=>{
    const f=await jointFixture(t,{postgres}),before=await f.coin();
    await settleRankedHunt(f.env,7,'HUNT','hunt-one',100,'QA');
    await settleRankedHunt(f.env,7,'HUNT','hunt-one',100,'QA');
    assert.deepEqual((await readAccountRank(f.env,7)).progress,{current:8,required:512,percent:1.56,maxed:false});
    assert.equal(await f.coin(),before+100);
    f.fail('INSERT INTO coin_logs');await assert.rejects(()=>settleRankedHunt(f.env,7,'HUNT','hunt-fail',100,'QA'));f.fail('');
    assert.equal(await f.coin(),before+100);
    assert.equal(Number((await f.p('SELECT COUNT(*) n FROM account_rank_receipts_v1').first()).n),1);
  });
  test(`${label}: retired idle never awards XP or changes its historic cursor`,async t=>{
    const f=await jointFixture(t,{postgres});
    await readAccountRank(f.env,7);
    await f.p('INSERT INTO account_rank_idle_cursor_v1(user_id,settled_at) VALUES(?,?)',7,'2026-09-16T00:00:00Z').run();
    const before=await f.p('SELECT * FROM account_rank_idle_cursor_v1 WHERE user_id=7').first();
    for(const now of [Date.now(),Date.now()+86400000])assert.deepEqual(await accountRankIdleSettlement(f.env,7,{run_started_at:before.settled_at},{last_settled_at:new Date(now).toISOString()},now),[]);
    assert.deepEqual(await f.p('SELECT * FROM account_rank_idle_cursor_v1 WHERE user_id=7').first(),before);
    assert.equal(Number((await f.p('SELECT COUNT(*) n FROM account_rank_receipts_v1').first()).n),0);
  });
  test(`${label}: status authenticates, contains no growth details, locked presets cannot write`,async t=>{
    const f=await jointFixture(t,{postgres}),deps={authenticate:async()=>f.user,json:(body,status=200)=>Response.json(body,{status}),readBody:r=>r.json()};
    const request=new Request('https://local/api/account-rank/status');
    assert.equal((await handleAccountRank({path:'account-rank/status',request,env:f.env,deps:{...deps,authenticate:async()=>null}})).status,401);
    const body=await (await handleAccountRank({path:'account-rank/status',request,env:f.env,deps})).json();
    assert.equal(body.accountRank.level,1);assert.equal(body.ranks.length,24);assert.doesNotMatch(JSON.stringify(body),/total_ticks|139440|referenceDailyXp|XP_SOURCES/);
    const locked=await handleAccountRank({path:'account-rank/presets',request:new Request(request.url,{method:'POST',body:JSON.stringify({slot:2})}),env:f.env,deps});assert.equal(locked.status,403);
  });
  test(`${label}: presets use saved owned cards, revalidate ownership/rules and isolate accounts`,async t=>{
    const f=await jointFixture(t,{postgres});
    const ddl=['CREATE TABLE user_cards(user_id INTEGER,card_id TEXT,quantity INTEGER)','CREATE TABLE pve_decks(user_id INTEGER PRIMARY KEY,card_ids TEXT,updated_at TEXT)'];
    if(postgres)await f.env.DB.execSchema(ddl);else for(const sql of ddl)await f.p(sql).run();
    const ids=['a','b','c','d','e'];let validates=0,rejectRules=false;
    for(const id of ids)await f.p('INSERT INTO user_cards VALUES(7,?,1)',id).run();
    const deps={authenticate:async()=>f.user,json:(b,status=200)=>Response.json(b,{status}),readBody:r=>r.json(),pveDeckCards:async()=>ids,validateDeckGradeLimits:async(_env,cards)=>{assert.deepEqual(cards,ids);validates++;if(rejectRules)throw Error('GRADE_LIMIT');}};
    const call=(path,body,uid=7)=>handleAccountRank({path:'account-rank/'+path,request:new Request('https://local/api/account-rank/'+path,{method:'POST',body:JSON.stringify(body)}),env:f.env,deps:{...deps,authenticate:async()=>({id:uid})}});
    assert.equal((await call('presets',{slot:1,cardIds:['forged']})).status,200);
    assert.equal((await call('presets/apply',{slot:1},8)).status,404);
    assert.equal((await call('presets/apply',{slot:1})).status,200);assert.equal(validates,1);
    assert.deepEqual(JSON.parse((await f.p('SELECT card_ids FROM pve_decks WHERE user_id=7').first()).card_ids),ids);
    await f.p("UPDATE user_cards SET quantity=0 WHERE card_id='a'").run();assert.equal((await call('presets/apply',{slot:1})).status,409);
    await f.p("UPDATE user_cards SET quantity=1 WHERE card_id='a'").run();rejectRules=true;await assert.rejects(()=>call('presets/apply',{slot:1}),/GRADE_LIMIT/);
    await f.p('INSERT INTO account_rank_progress_v1(user_id,total_ticks) VALUES(7,?)',MAX_RANK_TICKS).run();assert.equal((await call('presets',{slot:5})).status,200);
  });
  test(`${label}: retired idle internal calls do not even read the database`,async()=>{
    const env=new Proxy({},{get(){throw Error('retired idle DB access');}});
    assert.deepEqual(await accountRankIdleSettlement(env,7,{run_started_at:null},{last_settled_at:new Date().toISOString()},Date.now()),[]);
  });
}
