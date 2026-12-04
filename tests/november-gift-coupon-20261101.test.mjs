import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {forgeTicketFixture} from './helpers/admin-forge-ticket-fixture.mjs';
import {NOVEMBER_GIFT_COUPON as gift,LUCKY_SEVEN_COUPON as lucky,CNINE_CHEER_COUPON as cheer,REVERSECALL_FOUR_MONTH_COUPON as fourMonth,CNINE_BOWLING_COUPON as bowling,CNINE_STAR_COUPON as star,redeemNovemberGiftCoupon} from '../functions/_november_gift_coupon.js';
const source=readFileSync(new URL('../functions/api/[[path]].js',import.meta.url),'utf8');
const redeemSource=source.slice(source.indexOf("    if(path==='coupon/redeem'"),source.indexOf("    if(path==='admin/daily-quests')"));
const route=new (Object.getPrototypeOf(async()=>{}).constructor)('deps',`const {env,request,authenticate,readBody,redeemLandCoupon,json,profile,redeemNovemberGiftCoupon,isRandomDrawExcluded}=deps;const path='coupon/redeem';${redeemSource}`);
async function fixture(t){
 const f=await forgeTicketFixture(t);
 await f.pg.exec(`CREATE TABLE coupons(id bigserial PRIMARY KEY,code text UNIQUE,reward_coin bigint,reward_type text,reward_amount bigint,starts_at text,ends_at text,max_uses bigint,used_count bigint DEFAULT 0,is_active bigint DEFAULT 1,deleted_at text,updated_at text);
 CREATE TABLE coupon_redemptions(coupon_id bigint,user_id bigint,reward_coin bigint,reward_type text,reward_amount bigint,operation_key text,PRIMARY KEY(coupon_id,user_id));
 CREATE TABLE coin_logs(user_id bigint,change_amount bigint,balance_after bigint,reason text);
 INSERT INTO coupons(code,reward_coin,reward_type,reward_amount,max_uses) VALUES('${gift.code}',${gift.coin},'${gift.type}',1,100);
 INSERT INTO inventory_items(code,name,is_active) VALUES('RANK_EXP_POTION_3X_60M','3배 물약',1),('MASTER_STAR','마스터의 별',1);
 INSERT INTO app_meta(key,value) VALUES('account_rank_potion_v1:1','existing-buff-preserved');`);
 f.redeem=(userId=1,key='NOVEMBER_GIFT_QA_001',code=gift.code)=>route({env:f.env,request:new Request('http://qa.test/api/coupon/redeem',{method:'POST',body:JSON.stringify({code,operationKey:key})}),authenticate:async()=>userId?{id:userId}:null,readBody:r=>r.json(),redeemLandCoupon:async()=>null,json:(b,status=200)=>Response.json(b,{status}),profile:async(_e,u)=>({id:Number(u.id),coin:String(u.coin)}),redeemNovemberGiftCoupon,isRandomDrawExcluded:()=>false});
 f.count=async table=>Number((await f.one('SELECT COUNT(*) n FROM '+table)).n);
 f.snapshot=async()=>{const result={};for(const table of ['users','cnine_user_inventory','coin_logs','inventory_logs','coupons','coupon_redemptions','app_meta'])result[table]=(await f.pg.query('SELECT * FROM '+table)).rows;return result;};
 return f;
}
test('one code grants the exact three rewards once, preserves buff, and retries after response loss',async t=>{
 const f=await fixture(t);const before=await f.snapshot();
 assert.equal((await f.redeem(null)).status,401);
 assert.equal((await f.redeem(1,undefined,'NO-SUCH-COUPON')).status,404);
 assert.deepEqual(await f.snapshot(),before);
 f.fault({ack:true});await assert.rejects(f.redeem(),/lost commit response/);
 const response=await f.redeem();assert.equal(response.status,200);const body=await response.json();assert.equal(body.replayed,true);
 assert.deepEqual(body.rewards,[{type:'COIN',amount:30000000000000},{type:'RANK_EXP_POTION_3X_60M',amount:2},{type:'MASTER_STAR',amount:20000000}]);
 assert.equal(String((await f.one('SELECT coin FROM users WHERE id=1')).coin),'30000000001234');
 assert.equal(await f.quantity('RANK_EXP_POTION_3X_60M'),2);assert.equal(await f.quantity('MASTER_STAR'),20000000);
 assert.equal(await f.count('coin_logs'),1);assert.equal(await f.count('inventory_logs'),2);assert.equal(await f.count('coupon_redemptions'),1);
 assert.equal((await f.one("SELECT value FROM app_meta WHERE key='account_rank_potion_v1:1'")).value,'existing-buff-preserved');
 assert.equal((await f.redeem(1,'NOVEMBER_GIFT_OTHER')).status,409);
 await f.pg.exec('UPDATE coupons SET is_active=0');assert.equal((await (await f.redeem()).json()).replayed,true);
});
test('the hundredth recipient succeeds and the next account is refused without any reward',async t=>{
 const f=await fixture(t);await f.pg.exec('UPDATE coupons SET used_count=99');
 const results=await Promise.all([f.redeem(),f.redeem(2,'NOVEMBER_GIFT_QA_002')]);assert.deepEqual(results.map(r=>r.status),[200,409]);
 assert.equal(Number((await f.one('SELECT used_count FROM coupons')).used_count),100);
 assert.equal(Number((await f.one('SELECT coin FROM users WHERE id=2')).coin),200);assert.equal(await f.quantity('MASTER_STAR',2),0);assert.equal(await f.quantity('RANK_EXP_POTION_3X_60M',2),0);
});
test('each write failure rolls the entire reward, receipt and use counter back',async t=>{
 const f=await fixture(t);const before=await f.snapshot();
 for(const pattern of ['UPDATE users SET coin','INSERT INTO coin_logs','INSERT INTO cnine_user_inventory','INSERT INTO inventory_logs','UPDATE coupons SET used_count','INSERT INTO coupon_redemptions']){
  f.fault({pattern});await assert.rejects(f.redeem(),/QA injected/);assert.deepEqual(await f.snapshot(),before);
 }
});
test('inactive items/accounts, malformed bundle, duplicate code and overflowing inventory never partially pay',async t=>{
 const f=await fixture(t);
 for(const setup of ["UPDATE inventory_items SET is_active=0 WHERE code='MASTER_STAR'","UPDATE users SET status='BANNED' WHERE id=1","UPDATE coupons SET max_uses=101","UPDATE coupons SET reward_coin=1","UPDATE coupons SET is_active=0","UPDATE coupons SET code='OTHER-CODE'","UPDATE coupons SET deleted_at='2026-11-01 00:00:00'","INSERT INTO cnine_user_inventory VALUES(1,'MASTER_STAR',9007199254740991,0,NULL,NULL)"]){
  await f.pg.exec('BEGIN');await f.pg.exec(setup);await f.pg.exec('COMMIT');const before=await f.snapshot();
  const response=await f.redeem();assert(response.status>=400);assert.deepEqual(await f.snapshot(),before);
  await f.pg.exec(`UPDATE inventory_items SET is_active=1;UPDATE users SET status='ACTIVE';UPDATE coupons SET code='${gift.code}',max_uses=100,reward_coin=${gift.coin},is_active=1,deleted_at=NULL;DELETE FROM cnine_user_inventory`);
 }
});
test('regular CMS limits still reject the special bundle and 3X issuance',()=>{
 const specs=source.slice(source.indexOf('const VERIFIED_MESSAGE_REWARD_TYPES='),source.indexOf('let verifiedRewardMessageV1276ReadyPromise'));
 const spec=Function(specs+';return couponRewardSpec')();
 assert.equal(spec(gift.type),null);assert.equal(spec(lucky.type),null);assert.equal(spec('RANK_EXP_POTION_3X_60M'),null);assert.equal(spec('COIN').max,5000000000000);assert.equal(spec('MASTER_STAR').max,1000000);
 assert.equal(spec(cheer.type),null);assert.equal(spec(fourMonth.type),null);
 assert.equal(spec(bowling.type),null);
 assert.equal(spec(star.type),null);
});

async function bowlingFixture(t) {
 const f = await fixture(t);
 await f.pg.exec("INSERT INTO inventory_items(code,name,is_active) VALUES('ARDEN_ENERGY','아르덴 에너지',1)");
 await f.pg.query('INSERT INTO coupons(code,reward_type,reward_coin,reward_amount,max_uses) VALUES($1,$2,$3,1,150)',
  [bowling.code,bowling.type,'1000000000000000']);
 return f;
}

test('COWPARTY1500 gives coins, two party tickets and a bottled 3X potion to 100 distinct accounts', async t => {
 const f=await fixture(t);
 const code='COWPARTY1500',type='NOVEMBER_GIFT_COW_PARTY_20261204';
 const ticket='LEGION_COW_PARTY_TICKET',potion='RANK_EXP_POTION_3X_60M';
 await f.pg.query('INSERT INTO coupons(code,reward_type,reward_coin,reward_amount,max_uses) VALUES($1,$2,$3,1,100)',[code,'COIN','1500000000000000']);
 const claim=(user,key)=>f.redeem(user,key,' cowparty1500 ');
 assert.equal((await claim(1,'COW_WRONG_TYPE')).status,409);
 await f.pg.query('UPDATE coupons SET reward_type=$2 WHERE code=$1',[code,type]);
 const before=await f.snapshot();
 assert.equal((await claim(1,'COW_MISSING_TICKET')).status,409);
 assert.deepEqual(await f.snapshot(),before);
 await f.pg.query("INSERT INTO inventory_items(code,name,is_active) VALUES($1,'군단토벌 파티 카우방 입장권',1)",[ticket]);
 f.fault({ack:true});
 await assert.rejects(claim(1,'COW_FIRST_CLAIM'),/lost commit response/);
 const repeat=await (await claim(1,'COW_FIRST_CLAIM')).json();
 assert.equal(repeat.replayed,true);
 assert.deepEqual(repeat.rewards,[{type:'COIN',amount:1_500_000_000_000_000},{type:ticket,amount:2},{type:potion,amount:1}]);
 assert.equal((await f.one('SELECT coin::text FROM users WHERE id=1')).coin,'1500000000001234');
 assert.equal(await f.quantity(ticket),2);
 assert.equal(await f.quantity('LEGION_COW_SOLO_TICKET'),0);
 assert.equal(await f.quantity(potion),1);
 assert.equal((await f.one("SELECT value FROM app_meta WHERE key='account_rank_potion_v1:1'")).value,'existing-buff-preserved');
 assert.equal((await claim(1,'COW_REPEAT_CLAIM')).status,409);
 await f.pg.exec("INSERT INTO users(id,nickname,status,coin) SELECT n,'Cow party '||n,'ACTIVE',0 FROM generate_series(20,118) n");
 for(let id=20;id<118;id++)assert.equal((await claim(id,'COW_ACCOUNT_'+id)).status,200);
 const last=await Promise.all([claim(2,'COW_FINAL_002'),claim(118,'COW_FINAL_118')]);
 assert.deepEqual(last.map(r=>r.status).sort(),[200,409]);
 const rejected=last[0].ok?118:2;
 assert.equal(await f.quantity(ticket,rejected),0);
 assert.equal(await f.quantity(potion,rejected),0);
 assert.deepEqual(await f.one('SELECT count(*)::int AS claims,count(DISTINCT user_id)::int AS players FROM coupon_redemptions'),{claims:100,players:100});
 assert.equal((await f.one('SELECT used_count::int FROM coupons WHERE code=$1',[code])).used_count,100);
 assert.equal(await f.count('coin_logs'),100);
 assert.equal(await f.count('inventory_logs'),200);
});

test('C9DEC150 gives the three December rewards to the first 150 distinct accounts', async t => {
 const f = await bowlingFixture(t);
 const code = 'C9DEC150', type = 'NOVEMBER_GIFT_DECEMBER_RELIEF_20261203';
 await f.pg.query('INSERT INTO coupons(code,reward_type,reward_coin,reward_amount,max_uses) VALUES($1,$2,$3,1,150)',
  [code,'COIN','1000000000000000']);
 const claim = (id,key) => f.redeem(id,key,' c9dec150 ');
 const misconfigured = await f.snapshot();
 assert.equal((await claim(1,'DECEMBER_BAD_TYPE')).status,409);
 assert.deepEqual(await f.snapshot(),misconfigured);
 await f.pg.query('UPDATE coupons SET reward_type=$1 WHERE code=$2',[type,code]);
 const before = await f.snapshot();
 f.fault({pattern:'INSERT INTO inventory_logs'});
 await assert.rejects(claim(1,'DECEMBER_FIRST'),/QA injected/);
 assert.deepEqual(await f.snapshot(),before);
 f.fault({ack:true});
 await assert.rejects(claim(1,'DECEMBER_FIRST'),/lost commit response/);
 const replay = await (await claim(1,'DECEMBER_FIRST')).json();
 assert.equal(replay.replayed,true);
 assert.equal(replay.rewardLabel,'12월 민생쿠폰');
 assert.deepEqual(replay.rewards,[{type:'COIN',amount:1_000_000_000_000_000},
  {type:'MASTER_STAR',amount:10_000_000_000},{type:'ARDEN_ENERGY',amount:25}]);
 assert.equal((await f.one('SELECT coin::text FROM users WHERE id=1')).coin,'1000000000001234');
 assert.equal(await f.quantity('MASTER_STAR'),10_000_000_000);
 assert.equal(await f.quantity('ARDEN_ENERGY'),25);
 assert.equal((await claim(1,'DECEMBER_SECOND')).status,409);
 await f.pg.exec("INSERT INTO users(id,nickname,status,coin) SELECT id,'December '||id,'ACTIVE',0 FROM generate_series(20,168) id");
 for (let id=20; id<168; id++) assert.equal((await claim(id,'DECEMBER_USER_'+id)).status,200);
 const last = await Promise.all([claim(2,'DECEMBER_LAST_002'),claim(168,'DECEMBER_LAST_168')]);
 assert.deepEqual(last.map(response=>response.status).sort(),[200,409]);
 const rejected = last[0].ok ? 168 : 2;
 assert.equal(await f.quantity('MASTER_STAR',rejected),0);
 assert.equal(await f.quantity('ARDEN_ENERGY',rejected),0);
 assert.deepEqual(await f.one('SELECT count(*)::int AS uses,count(DISTINCT user_id)::int AS accounts FROM coupon_redemptions'),{uses:150,accounts:150});
 assert.equal((await f.one('SELECT used_count::int AS uses FROM coupons WHERE code=$1',[code])).uses,150);
 assert.equal(await f.count('coin_logs'),150);
 assert.equal(await f.count('inventory_logs'),300);
});

test('GARAGE150 grants the four renewal rewards atomically to exactly 150 accounts', async t => {
 const f = await bowlingFixture(t);
 const code = 'GARAGE150', type = 'NOVEMBER_GIFT_GARAGE_RENEWAL_20261127';
 await f.pg.query('INSERT INTO coupons(code,reward_type,reward_coin,reward_amount,max_uses) VALUES($1,$2,$3,1,150)',
  [code,type,'2000000000000000']);
 const claim = (userId, key) => f.redeem(userId,key,' garage150 ');
 await f.pg.query("UPDATE coupons SET reward_type='COIN' WHERE code=$1",[code]);
 assert.equal((await claim(1,'GARAGE_WRONG_TYPE')).status,409);
 await f.pg.query('UPDATE coupons SET reward_type=$2 WHERE code=$1',[code,type]);
 const before = await f.snapshot();
 f.fault({pattern:'INSERT INTO inventory_logs'});
 await assert.rejects(claim(1,'GARAGE_FIRST_1'),/QA injected/);
 assert.deepEqual(await f.snapshot(),before);
 f.fault({ack:true});
 await assert.rejects(claim(1,'GARAGE_FIRST_1'),/lost commit response/);
 const response = await claim(1,'GARAGE_FIRST_1');
 assert.equal(response.status,200);
 const result = await response.json();
 assert.equal(result.replayed,true);
 assert.equal(result.rewardLabel,'이동수단 리뉴얼 기념 쿠폰');
 assert.deepEqual(result.rewards,[
  {type:'COIN',amount:2_000_000_000_000_000}, {type:'ARDEN_ENERGY',amount:25},
  {type:'MASTER_STAR',amount:10_000_000_000}, {type:'RANK_EXP_POTION_3X_60M',amount:1}
 ]);
 assert.equal((await f.one('SELECT coin::text FROM users WHERE id=1')).coin,'2000000000001234');
 for (const item of result.rewards.slice(1)) assert.equal(await f.quantity(item.type,1),item.amount);
 assert.equal((await claim(1,'GARAGE_DUPLICATE_1')).status,409);
 assert.equal((await f.one("SELECT value FROM app_meta WHERE key='account_rank_potion_v1:1'")).value,'existing-buff-preserved');
 await f.pg.exec("INSERT INTO users(id,nickname,status,coin) SELECT id,'Garage '||id,'ACTIVE',0 FROM generate_series(20,168) id");
 for (let id=20; id<168; id++) assert.equal((await claim(id,'GARAGE_USER_'+id)).status,200);
 const last = await Promise.all([claim(2,'GARAGE_LAST_002'),claim(168,'GARAGE_LAST_168')]);
 assert.deepEqual(last.map(r=>r.status).sort(),[200,409]);
 assert.equal((await f.one('SELECT used_count::int AS used FROM coupons WHERE code=$1',[code])).used,150);
 assert.deepEqual(await f.one('SELECT count(*)::int AS claims,count(DISTINCT user_id)::int AS users FROM coupon_redemptions'),{claims:150,users:150});
 assert.equal(await f.count('coin_logs'),150);
 assert.equal(await f.count('inventory_logs'),450);
 const blockedAccount = last[0].ok ? 168 : 2;
 for (const item of result.rewards.slice(1)) assert.equal(await f.quantity(item.type,blockedAccount),0);
});

test('CNINESTAR has its own 150 spots and pays a prior bowling recipient exactly once', async t => {
 const f = await bowlingFixture(t);
 await f.pg.query('INSERT INTO coupons(code,reward_type,reward_coin,reward_amount,max_uses) VALUES($1,$2,$3,1,150)',
  ['CNINESTAR',star.type,'1000000000000000']);
 const claim = (id, key) => f.redeem(id,key,' cninestar ');
 assert.equal((await f.redeem(1,'BOWLING_INDEPENDENT',bowling.code)).status,200);
 const before = await f.snapshot();
 for (const pattern of ['UPDATE users SET coin','INSERT INTO coin_logs','INSERT INTO cnine_user_inventory','INSERT INTO inventory_logs','UPDATE coupons SET used_count','INSERT INTO coupon_redemptions']) {
  f.fault({pattern});
  await assert.rejects(claim(1,'STAR_REPLAY_FIRST'),/QA injected/);
  assert.deepEqual(await f.snapshot(),before);
 }
 await f.pg.query("UPDATE coupons SET reward_type='COIN' WHERE code=$1",[star.code]);
 const misconfigured = await f.snapshot();
 assert.equal((await claim(1,'STAR_BAD_BUNDLE')).status,409);
 assert.deepEqual(await f.snapshot(),misconfigured);
 await f.pg.query('UPDATE coupons SET reward_type=$1 WHERE code=$2',[star.type,star.code]);
 f.fault({ack:true});
 await assert.rejects(claim(1,'STAR_REPLAY_FIRST'),/lost commit response/);
 const replay = await (await claim(1,'STAR_REPLAY_FIRST')).json();
 assert.equal(replay.replayed,true);
 assert.equal(replay.rewardLabel,'씨나인 스타대회 출정기념 쿠폰');
 assert.deepEqual(replay.rewards,[{type:'COIN',amount:1_000_000_000_000_000},{type:'MASTER_STAR',amount:1_000_000_000},{type:'ARDEN_ENERGY',amount:10}]);
 assert.equal((await claim(1,'STAR_SECOND_ATTEMPT')).status,409);
 assert.equal((await f.one('SELECT coin::text FROM users WHERE id=1')).coin,'2000000000001234');
 assert.equal(await f.quantity('MASTER_STAR',1),2_000_000_000);
 assert.equal(await f.quantity('ARDEN_ENERGY',1),20);
 await f.pg.exec("INSERT INTO users(id,nickname,status,coin) SELECT n,'Star '||n,'ACTIVE',0 FROM generate_series(20,168) n");
 for (let id = 20; id < 168; id++) assert.equal((await claim(id,'STAR_USER_'+id)).status,200);
 const last = await Promise.all([claim(2,'STAR_LAST_002'),claim(168,'STAR_LAST_168')]);
 assert.deepEqual(last.map(r=>r.status).sort(),[200,409]);
 assert.deepEqual((await f.pg.query('SELECT c.code,c.used_count::int AS used,COUNT(DISTINCT r.user_id)::int AS recipients FROM coupons c LEFT JOIN coupon_redemptions r ON r.coupon_id=c.id WHERE c.code=ANY($1::text[]) GROUP BY c.id ORDER BY c.code',[[bowling.code,star.code]])).rows,[
  {code:'CNINEBOWL150',used:1,recipients:1},{code:'CNINESTAR',used:150,recipients:150}
 ]);
 assert.equal(await f.count('coin_logs'),151);
 assert.equal(await f.count('inventory_logs'),302);
});

test('bowling coupon credits 1,000조, 10억 stars and ten Arden energy once even after a lost response', async t => {
 const f = await bowlingFixture(t);
 await f.pg.exec("UPDATE users SET coin=100000000000000001 WHERE id=1; INSERT INTO cnine_user_inventory VALUES(1,'MASTER_STAR',31,2,NULL,NULL),(1,'ARDEN_ENERGY',7,1,NULL,NULL)");
 const request = () => f.redeem(1,'BOWLING_FIRST_USER',' cnineBowl150 ');
 f.fault({ack:true});
 await assert.rejects(request(),/lost commit response/);
 const response = await request();
 assert.equal(response.status,200);
 const result = await response.json();
 assert.equal(result.replayed,true);
 assert.equal(result.rewardLabel,'씨나인 볼링대회 기념 쿠폰');
 assert.deepEqual(result.rewards,[{type:'COIN',amount:1_000_000_000_000_000},{type:'MASTER_STAR',amount:1_000_000_000},{type:'ARDEN_ENERGY',amount:10}]);
 assert.equal((await f.one('SELECT coin::text FROM users WHERE id=1')).coin,'101000000000000001');
 assert.deepEqual(await f.one('SELECT change_amount::text, balance_after::text FROM coin_logs'),
  {change_amount:'1000000000000000',balance_after:'101000000000000001'});
 assert.deepEqual((await f.pg.query('SELECT item_code,quantity::text,unseen_quantity::text FROM cnine_user_inventory ORDER BY item_code')).rows,[
  {item_code:'ARDEN_ENERGY',quantity:'17',unseen_quantity:'11'},
  {item_code:'MASTER_STAR',quantity:'1000000031',unseen_quantity:'1000000002'}
 ]);
 assert.equal(await f.count('coupon_redemptions'),1);
 assert.equal(await f.count('inventory_logs'),2);
 assert.equal(await f.count('coin_logs'),1);
 const claimed = await f.snapshot();
 assert.equal((await f.redeem(1,'BOWLING_REPEAT_USER',bowling.code)).status,409);
 assert.deepEqual(await f.snapshot(),claimed);
});

test('the bowling coupon stops at 150 distinct accounts including two callers for the last place', async t => {
 const f = await bowlingFixture(t);
 await f.pg.exec("INSERT INTO users(id,nickname,status,coin) SELECT n,'Bowler '||n,'ACTIVE',0 FROM generate_series(20,168) n");
 for (let id = 20; id <= 168; id++) {
  assert.equal((await f.redeem(id,'BOWLING_USER_'+id,bowling.code)).status,200);
 }
 const final = await Promise.all([f.redeem(1,'BOWLING_LAST_1',bowling.code),f.redeem(2,'BOWLING_LAST_2',bowling.code)]);
 assert.deepEqual(final.map(r=>r.status).sort(),[200,409]);
 assert.deepEqual(await f.one('SELECT count(*)::int AS claims,count(DISTINCT user_id)::int AS users FROM coupon_redemptions'),{claims:150,users:150});
 assert.equal((await f.one('SELECT used_count FROM coupons WHERE code=$1',[bowling.code])).used_count,150);
 assert.equal((await f.one('SELECT used_count FROM coupons WHERE code=$1',[gift.code])).used_count,0);
 assert.equal(await f.count('coin_logs'),150);
 assert.equal(await f.count('inventory_logs'),300);
 const loser = final[0].ok ? 2 : 1;
 assert.equal(await f.quantity('MASTER_STAR',loser),0);
 assert.equal(await f.quantity('ARDEN_ENERGY',loser),0);
 assert.equal((await f.one('SELECT coin FROM users WHERE id=$1',[loser])).coin,loser===1?1234:200);
});

test('bowling coupon keeps all three rewards and the slot intact on failure or a mismatched item or type', async t => {
 const f = await bowlingFixture(t);
 const claim = () => f.redeem(1,'BOWLING_ROLLBACK',bowling.code);
 const before = await f.snapshot();
 for (const pattern of ['UPDATE users SET coin','INSERT INTO coin_logs','INSERT INTO cnine_user_inventory','INSERT INTO inventory_logs','UPDATE coupons SET used_count','INSERT INTO coupon_redemptions']) {
  f.fault({pattern});
  await assert.rejects(claim(),/QA injected/);
  assert.deepEqual(await f.snapshot(),before);
 }
 await f.pg.exec("UPDATE inventory_items SET is_active=0 WHERE code='ARDEN_ENERGY'");
 assert.equal((await claim()).status,409);
 assert.deepEqual(await f.snapshot(),before);
 await f.pg.exec("UPDATE inventory_items SET is_active=1 WHERE code='ARDEN_ENERGY'");
 await f.pg.query("UPDATE coupons SET reward_type='COIN' WHERE code=$1",[bowling.code]);
 const mismatch = await f.snapshot();
 assert.equal((await claim()).status,409);
 assert.deepEqual(await f.snapshot(),mismatch);
});

async function fourMonthFixture(t){
 const f=await cheerFixture(t);
 await f.pg.exec("INSERT INTO inventory_items(code,name,is_active) VALUES('WEAPON_ENHANCEMENT_SCROLL','무기 강화주문서',1),('ARMOR_ENHANCEMENT_SCROLL','방어구 강화주문서',1)");
 await f.pg.query('INSERT INTO coupons(code,reward_type,reward_coin,reward_amount,max_uses) VALUES($1,$2,$3,1,200)',[fourMonth.code,fourMonth.type,String(fourMonth.coin)]);
 return f;
}

test('four-month coupon pays all six exact rewards once and preserves large balances through lost-response replay',async t=>{
 const f=await fourMonthFixture(t);
 await f.pg.exec("UPDATE users SET coin=100000000000000001 WHERE id=1;INSERT INTO cnine_user_inventory VALUES(1,'MASTER_STAR',21,2,NULL,NULL),(1,'PET_ESSENCE',7,3,NULL,NULL),(1,'PET_SEAL_ORB',4,1,NULL,NULL),(1,'WEAPON_ENHANCEMENT_SCROLL',11,2,NULL,NULL),(1,'ARMOR_ENHANCEMENT_SCROLL',13,3,NULL,NULL)");
 f.fault({ack:true});await assert.rejects(f.redeem(1,'REVERSE4M_CLAIM_1',' reverse4m200 '),/lost commit response/);
 const r=await f.redeem(1,'REVERSE4M_CLAIM_1',fourMonth.code);assert.equal(r.status,200);const body=await r.json();
 assert.equal(body.replayed,true);assert.equal(body.rewardLabel,'리버스콜 4개월 기념');
 assert.deepEqual(body.rewards,[{type:'COIN',amount:500000000000000},{type:'MASTER_STAR',amount:300000000},{type:'PET_ESSENCE',amount:100},{type:'PET_SEAL_ORB',amount:10},{type:'WEAPON_ENHANCEMENT_SCROLL',amount:5},{type:'ARMOR_ENHANCEMENT_SCROLL',amount:5}]);
 assert.equal((await f.one('SELECT coin::text FROM users WHERE id=1')).coin,'100500000000000001');
 for(const [code,expected]of[['MASTER_STAR',300000021],['PET_ESSENCE',107],['PET_SEAL_ORB',14],['WEAPON_ENHANCEMENT_SCROLL',16],['ARMOR_ENHANCEMENT_SCROLL',18]])assert.equal(await f.quantity(code),expected);
 assert.deepEqual((await f.pg.query('SELECT item_code,unseen_quantity::text AS unseen FROM cnine_user_inventory ORDER BY item_code')).rows,[{item_code:'ARMOR_ENHANCEMENT_SCROLL',unseen:'8'},{item_code:'MASTER_STAR',unseen:'300000002'},{item_code:'PET_ESSENCE',unseen:'103'},{item_code:'PET_SEAL_ORB',unseen:'11'},{item_code:'WEAPON_ENHANCEMENT_SCROLL',unseen:'7'}]);
 assert.equal(await f.count('coin_logs'),1);assert.equal(await f.count('inventory_logs'),5);assert.equal(await f.count('coupon_redemptions'),1);
 const done=await f.snapshot();assert.equal((await f.redeem(1,'REVERSE4M_DIFFERENT',fourMonth.code)).status,409);assert.deepEqual(await f.snapshot(),done);
 for(const old of [gift,cheer])assert.equal((await f.one('SELECT used_count FROM coupons WHERE code=$1',[old.code])).used_count,0);
});

test('four-month coupon rolls back every settlement write and rejects unusable scroll rewards without partial payment',async t=>{
 const f=await fourMonthFixture(t),before=await f.snapshot();
 for(const pattern of ['UPDATE users SET coin','INSERT INTO coin_logs','INSERT INTO cnine_user_inventory','INSERT INTO inventory_logs','UPDATE coupons SET used_count','INSERT INTO coupon_redemptions']){
  f.fault({pattern});await assert.rejects(f.redeem(1,'REVERSE4M_FAIL',fourMonth.code),/QA injected/);assert.deepEqual(await f.snapshot(),before);
 }
 for(const item of ['WEAPON_ENHANCEMENT_SCROLL','ARMOR_ENHANCEMENT_SCROLL']){
  await f.pg.query('UPDATE inventory_items SET is_active=0 WHERE code=$1',[item]);const inactive=await f.snapshot();assert.equal((await f.redeem(1,'REVERSE4M_FAIL',fourMonth.code)).status,409);assert.deepEqual(await f.snapshot(),inactive);
  await f.pg.query('UPDATE inventory_items SET is_active=1 WHERE code=$1',[item]);
  for(const column of ['quantity','unseen_quantity']){
   await f.pg.query('INSERT INTO cnine_user_inventory VALUES(1,$1,0,0,NULL,NULL)',[item]);await f.pg.exec('UPDATE cnine_user_inventory SET '+column+'=9007199254740991');const overflow=await f.snapshot();
   assert.equal((await f.redeem(1,'REVERSE4M_FAIL',fourMonth.code)).status,409);assert.deepEqual(await f.snapshot(),overflow);await f.pg.exec('DELETE FROM cnine_user_inventory');
  }
 }
});

test('only one account receives the two-hundredth four-month bundle; the next gets no reward',async t=>{
 const f=await fourMonthFixture(t);await f.pg.query('UPDATE coupons SET used_count=199 WHERE code=$1',[fourMonth.code]);
 const pair=await Promise.all([f.redeem(1,'REVERSE4M_LAST_1',fourMonth.code),f.redeem(2,'REVERSE4M_LAST_2',fourMonth.code)]);assert.deepEqual(pair.map(r=>r.status).sort(),[200,409]);
 const loser=pair[0].ok?2:1;for(const item of fourMonth.items)assert.equal(await f.quantity(item.code,loser),0);
 assert.equal((await f.one('SELECT coin::text FROM users WHERE id=$1',[loser])).coin,loser===1?'1234':'200');
 assert.equal((await f.one('SELECT used_count FROM coupons WHERE code=$1',[fourMonth.code])).used_count,200);
 assert.equal(await f.count('coin_logs'),1);assert.equal(await f.count('inventory_logs'),5);assert.equal(await f.count('coupon_redemptions'),1);
});

test('four-month code cannot fall back to ordinary coin payout when its type, amount or limit is corrupted',async t=>{
 const f=await fourMonthFixture(t);
 for(const [field,value]of[['reward_type','COIN'],['reward_coin',1],['reward_amount',2],['max_uses',201]]){
  await f.pg.query('UPDATE coupons SET '+field+'=$1 WHERE code=$2',[value,fourMonth.code]);const before=await f.snapshot();
  assert.equal((await f.redeem(1,'REVERSE4M_BAD_CONFIG',fourMonth.code)).status,409);assert.deepEqual(await f.snapshot(),before);
  await f.pg.query('UPDATE coupons SET reward_type=$1,reward_coin=$2,reward_amount=1,max_uses=200 WHERE code=$3',[fourMonth.type,String(fourMonth.coin),fourMonth.code]);
 }
});

async function cheerFixture(t){
 const f=await fixture(t);
 await f.pg.exec("INSERT INTO inventory_items(code,name,is_active) VALUES('PET_ESSENCE','펫 정수',1),('PET_SEAL_ORB','펫 봉인구',1)");
 await f.pg.query('INSERT INTO coupons(code,reward_type,reward_coin,reward_amount,max_uses) VALUES($1,$2,$3,1,100)',[cheer.code,cheer.type,String(cheer.coin)]);
 return f;
}
test('CNINE cheer pays all four rewards once and recovers a lost response without changing existing pet inventory',async t=>{
 const f=await cheerFixture(t);
 await f.pg.exec("UPDATE users SET coin=100000000000000001 WHERE id=1;INSERT INTO cnine_user_inventory VALUES(1,'MASTER_STAR',21,2,NULL,NULL),(1,'PET_ESSENCE',7,3,NULL,NULL),(1,'PET_SEAL_ORB',4,1,NULL,NULL)");
 f.fault({ack:true});await assert.rejects(f.redeem(1,'CNINE_CHEER_QA_1',' cninecheer100 '),/lost commit response/);
 const r=await f.redeem(1,'CNINE_CHEER_QA_1',cheer.code);assert.equal(r.status,200);const body=await r.json();assert.equal(body.replayed,true);assert.equal(body.rewardLabel,'씨나인 힘내라');
 assert.deepEqual(body.rewards,[{type:'COIN',amount:250000000000000},{type:'MASTER_STAR',amount:100000000},{type:'PET_ESSENCE',amount:100},{type:'PET_SEAL_ORB',amount:10}]);
 assert.equal((await f.one('SELECT coin::text FROM users WHERE id=1')).coin,'100250000000000001');
 assert.equal(await f.quantity('MASTER_STAR'),100000021);assert.equal(await f.quantity('PET_ESSENCE'),107);assert.equal(await f.quantity('PET_SEAL_ORB'),14);
 assert.deepEqual((await f.pg.query('SELECT item_code,unseen_quantity::text AS unseen FROM cnine_user_inventory ORDER BY item_code')).rows,[{item_code:'MASTER_STAR',unseen:'100000002'},{item_code:'PET_ESSENCE',unseen:'103'},{item_code:'PET_SEAL_ORB',unseen:'11'}]);
 assert.equal(await f.count('coin_logs'),1);assert.equal(await f.count('inventory_logs'),3);assert.equal(await f.count('coupon_redemptions'),1);
 assert.equal((await f.one('SELECT used_count FROM coupons WHERE code=$1',[gift.code])).used_count,0);
 const done=await f.snapshot();assert.equal((await f.redeem(1,'CNINE_CHEER_QA_2',cheer.code)).status,409);assert.deepEqual(await f.snapshot(),done);
});
test('CNINE cheer rolls back every write failure and refuses an inactive or overflowing final pet reward',async t=>{
 const f=await cheerFixture(t),before=await f.snapshot();
 for(const pattern of ['UPDATE users SET coin','INSERT INTO coin_logs','INSERT INTO cnine_user_inventory','INSERT INTO inventory_logs','UPDATE coupons SET used_count','INSERT INTO coupon_redemptions']){
  f.fault({pattern});await assert.rejects(f.redeem(1,'CNINE_CHEER_FAIL',cheer.code),/QA injected/);assert.deepEqual(await f.snapshot(),before);
 }
 for(const item of ['PET_ESSENCE','PET_SEAL_ORB']){
  await f.pg.query('UPDATE inventory_items SET is_active=0 WHERE code=$1',[item]);const inactive=await f.snapshot();assert.equal((await f.redeem(1,'CNINE_CHEER_FAIL',cheer.code)).status,409);assert.deepEqual(await f.snapshot(),inactive);
  await f.pg.query('UPDATE inventory_items SET is_active=1 WHERE code=$1',[item]);
  for(const column of ['quantity','unseen_quantity']){
   await f.pg.query('INSERT INTO cnine_user_inventory VALUES(1,$1,0,0,NULL,NULL)',[item]);await f.pg.exec('UPDATE cnine_user_inventory SET '+column+'=9007199254740991');const overflowing=await f.snapshot();
   assert.equal((await f.redeem(1,'CNINE_CHEER_FAIL',cheer.code)).status,409);assert.deepEqual(await f.snapshot(),overflowing);await f.pg.exec('DELETE FROM cnine_user_inventory');
  }
 }
});
test('CNINE cheer last place is awarded to one account, with no fallback payout for a corrupted reward type',async t=>{
 const f=await cheerFixture(t);await f.pg.query('UPDATE coupons SET used_count=99 WHERE code=$1',[cheer.code]);
 const pair=await Promise.all([f.redeem(1,'CNINE_CHEER_LAST1',cheer.code),f.redeem(2,'CNINE_CHEER_LAST2',cheer.code)]);assert.deepEqual(pair.map(r=>r.status).sort(),[200,409]);
 const loser=pair[0].ok?2:1;for(const item of ['MASTER_STAR','PET_ESSENCE','PET_SEAL_ORB'])assert.equal(await f.quantity(item,loser),0);
 assert.equal((await f.one('SELECT used_count FROM coupons WHERE code=$1',[cheer.code])).used_count,100);assert.equal(await f.count('inventory_logs'),3);
 await f.pg.query("UPDATE coupons SET reward_type='COIN',used_count=0 WHERE code=$1",[cheer.code]);const bad=await f.snapshot();assert.equal((await f.redeem(loser,'CNINE_CHEER_BAD_TYPE',cheer.code)).status,409);assert.deepEqual(await f.snapshot(),bad);
});

test('large-wallet coupon records every coin and retains one redemption after response loss',async t=>{
 const f=await fixture(t);await f.pg.exec('UPDATE users SET coin=100000000000000001 WHERE id=1');
 f.fault({ack:true});await assert.rejects(f.redeem(),/lost commit response/);
 assert.equal((await (await f.redeem()).json()).replayed,true);
 const expected=(100000000000000001n+BigInt(gift.coin)).toString();
 assert.equal((await f.one('SELECT CAST(coin AS TEXT) coin FROM users WHERE id=1')).coin,expected);
 assert.equal((await f.one('SELECT CAST(balance_after AS TEXT) coin FROM coin_logs')).coin,expected);
 assert.equal(await f.count('coupon_redemptions'),1);assert.equal(await f.count('coin_logs'),1);
});

test('large-wallet coupon rollback and signed BIGINT ceiling preserve unused coupon',async t=>{
 const f=await fixture(t);await f.pg.exec('UPDATE users SET coin=100000000000000001 WHERE id=1');
 const before=await f.snapshot();f.fault({pattern:'INSERT INTO coin_logs'});await assert.rejects(f.redeem(),/QA injected/);assert.deepEqual(await f.snapshot(),before);
 await f.pg.exec('UPDATE users SET coin=9223372036854775807 WHERE id=1');const ceiling=await f.snapshot();assert.equal((await f.redeem()).status,409);assert.deepEqual(await f.snapshot(),ceiling);
});

async function luckyFixture(t){
 const f=await fixture(t);
 await f.pg.query('INSERT INTO coupons(code,reward_coin,reward_type,reward_amount,max_uses) VALUES($1,$2,$3,1,100)',['CNINE7LUCK','250000000000000','NOVEMBER_GIFT_20261107']);
 return f;
}
test('7일의 행운 pays 250조, 1억 stars and one 60 min potion once, including after a lost response',async t=>{
 const f=await luckyFixture(t);
 await f.pg.exec("UPDATE users SET coin=100000000000000001 WHERE id=1; INSERT INTO cnine_user_inventory VALUES(1,'MASTER_STAR',21,0,NULL,NULL),(1,'RANK_EXP_POTION_3X_60M',3,0,NULL,NULL)");
 f.fault({ack:true});await assert.rejects(f.redeem(1,'LUCKY_SEVEN_1',' cnine7luck '),/lost commit response/);
 const r=await f.redeem(1,'LUCKY_SEVEN_1',lucky.code);assert.equal(r.status,200);const body=await r.json();
 assert(body.replayed);assert.equal(body.rewardLabel,'7일의 행운');
 assert.deepEqual(body.rewards,[{type:'COIN',amount:250000000000000},{type:'MASTER_STAR',amount:100000000},{type:'RANK_EXP_POTION_3X_60M',amount:1}]);
 assert.match(body.message,/코인 250조, 마스터의 별 1억 개, 계급 경험치 3배 물약 \(60분\) 1개/);
 assert.equal((await f.one('SELECT coin::text FROM users WHERE id=1')).coin,'100250000000000001');
 assert.equal((await f.one('SELECT balance_after::text FROM coin_logs')).balance_after,'100250000000000001');
 assert.equal(await f.quantity('MASTER_STAR'),100000021);assert.equal(await f.quantity('RANK_EXP_POTION_3X_60M'),4);
 assert.equal(await f.count('inventory_logs'),2);assert.equal(await f.count('coin_logs'),1);assert.equal(await f.count('coupon_redemptions'),1);
 assert.equal((await f.one("SELECT value FROM app_meta WHERE key='account_rank_potion_v1:1'")).value,'existing-buff-preserved');
 assert.equal((await f.redeem(1,'LUCKY_SEVEN_DIFFERENT',lucky.code)).status,409);
 assert.equal((await f.one('SELECT used_count FROM coupons WHERE code=$1',[lucky.code])).used_count,1);
 assert.equal((await f.one('SELECT used_count FROM coupons WHERE code=$1',[gift.code])).used_count,0);
 assert.equal((await f.redeem(1,'OLD_CAMPAIGN_1',gift.code)).status,200);assert.equal(await f.quantity('RANK_EXP_POTION_3X_60M'),6);
});
test('a single spot at 99/100 belongs to just one account; exhaustion does not consume the old coupon',async t=>{
 const f=await luckyFixture(t);await f.pg.query('UPDATE coupons SET used_count=99 WHERE code=$1',[lucky.code]);
 const pair=await Promise.all([f.redeem(1,'LUCKY_LAST_001',lucky.code),f.redeem(2,'LUCKY_LAST_002',lucky.code)]);
 assert.deepEqual(pair.map(x=>x.status).sort(),[200,409]);const loser=pair[0].ok?2:1;
 assert.equal(await f.quantity('MASTER_STAR',loser),0);assert.equal(await f.quantity('RANK_EXP_POTION_3X_60M',loser),0);
 assert.equal((await f.one('SELECT used_count FROM coupons WHERE code=$1',[lucky.code])).used_count,100);
 assert.equal(await f.count('coupon_redemptions'),1);assert.equal(await f.count('coin_logs'),1);assert.equal(await f.count('inventory_logs'),2);
 assert.equal((await f.redeem(loser,'OLD_LAST_003',gift.code)).status,200);
});
test('a blocked final potion or a mismatched reward definition rolls back the entire lucky coupon',async t=>{
 const f=await luckyFixture(t);
 await f.pg.exec("INSERT INTO cnine_user_inventory VALUES(1,'RANK_EXP_POTION_3X_60M',9007199254740991,0,NULL,NULL)");
 let before=await f.snapshot();assert.equal((await f.redeem(1,'LUCKY_ATOMIC_1',lucky.code)).status,409);assert.deepEqual(await f.snapshot(),before);
 await f.pg.query("UPDATE coupons SET reward_type='COIN' WHERE code=$1",[lucky.code]);
 before=await f.snapshot();assert.equal((await f.redeem(1,'LUCKY_ATOMIC_1',lucky.code)).status,409);assert.deepEqual(await f.snapshot(),before);
});

async function suwonFixture(t){
 const f=await luckyFixture(t);
 await f.pg.query('INSERT INTO coupons(code,reward_coin,reward_type,reward_amount,max_uses) VALUES($1,$2,$3,1,100)',['SUWONK1UP','250000000000000','NOVEMBER_GIFT_SUWON_K1_20261108']);
 return f;
}
test('Suwon fans can claim after Lucky Seven with an independent limit, exact rewards and safe replay',async t=>{
 const f=await suwonFixture(t);await f.pg.exec('UPDATE users SET coin=100000000000000001 WHERE id=1');
 assert.equal((await f.redeem(1,'LASTLUCK_ALREADY_USED',lucky.code)).status,200);
 await f.pg.query('UPDATE coupons SET used_count=99 WHERE code=$1',['SUWONK1UP']);
 f.fault({ack:true});await assert.rejects(f.redeem(1,'SUWON_TEST_LAST',' suwonk1up '),/lost commit response/);
 const r=await f.redeem(1,'SUWON_TEST_LAST','SUWONK1UP');assert.equal(r.status,200);const data=await r.json();
 assert.equal(data.rewardLabel,'수원삼성 K1 승격 기념');assert.equal(data.replayed,true);
 assert.deepEqual(data.rewards,[{type:'COIN',amount:250000000000000},{type:'MASTER_STAR',amount:100000000},{type:'RANK_EXP_POTION_3X_60M',amount:1}]);
 assert.equal((await f.one('SELECT coin::text FROM users WHERE id=1')).coin,'100500000000000001');
 assert.equal(await f.quantity('MASTER_STAR'),200000000);assert.equal(await f.quantity('RANK_EXP_POTION_3X_60M'),2);
 const before=await f.snapshot();
 assert.equal((await f.redeem(1,'SUWON_DIFF_KEY','SUWONK1UP')).status,409);
 assert.equal((await f.redeem(2,'SUWON_ACCOUNT_101','SUWONK1UP')).status,409);
 assert.deepEqual(await f.snapshot(),before);
 assert.equal((await f.one('SELECT used_count FROM coupons WHERE code=$1',[lucky.code])).used_count,1);
 assert.equal((await f.one('SELECT used_count FROM coupons WHERE code=$1',['SUWONK1UP'])).used_count,100);
 assert.equal(await f.count('coupon_redemptions'),2);assert.equal(await f.count('coin_logs'),2);assert.equal(await f.count('inventory_logs'),4);
});
test('Suwon coupon cannot pay a partial bundle or fall back to an ordinary coupon if its type changes',async t=>{
 const f=await suwonFixture(t);
 const before=await f.snapshot();f.fault({pattern:'INSERT INTO coupon_redemptions'});
 await assert.rejects(f.redeem(1,'SUWON_ROLLBACK','SUWONK1UP'),/QA injected/);assert.deepEqual(await f.snapshot(),before);
 await f.pg.query('UPDATE coupons SET reward_type=$1 WHERE code=$2',['COIN','SUWONK1UP']);
 const mismatched=await f.snapshot();assert.equal((await f.redeem(1,'SUWON_INVALID','SUWONK1UP')).status,409);assert.deepEqual(await f.snapshot(),mismatched);
});

test('Bongsoon ICON coupon settles the full bundle exactly once at the last available place',async t=>{
 const f=await suwonFixture(t),code='BONGSOON1000';
 await f.pg.query('INSERT INTO coupons(code,reward_type,reward_coin,reward_amount,max_uses,used_count) VALUES($1,$2,$3,1,150,149)',[code,'NOVEMBER_GIFT_BONGSOON_20261109','1000000000000000']);
 await f.pg.exec('UPDATE users SET coin=100000000000000001 WHERE id=1');
 const before=await f.snapshot();
 f.fault({pattern:'INSERT INTO coupon_redemptions'});
 await assert.rejects(f.redeem(1,'BONGSOON_CLAIM_1',code),/QA injected/);
 assert.deepEqual(await f.snapshot(),before);
 f.fault({ack:true});
 await assert.rejects(f.redeem(1,'BONGSOON_CLAIM_1',' bongsoon1000 '),/lost commit response/);
 const response=await f.redeem(1,'BONGSOON_CLAIM_1',code);
 assert.equal(response.status,200);
 const result=await response.json();assert.equal(result.replayed,true);
 assert.deepEqual(result.rewards,[{type:'COIN',amount:1_000_000_000_000_000},{type:'MASTER_STAR',amount:400_000_000},{type:'RANK_EXP_POTION_3X_60M',amount:4}]);
 assert.equal(result.rewardLabel,'나무늘봉순 · 귀환 서약');
 assert.equal((await f.one('SELECT coin::text FROM users WHERE id=1')).coin,'101000000000000001');
 assert.equal(await f.quantity('MASTER_STAR'),400_000_000);assert.equal(await f.quantity('RANK_EXP_POTION_3X_60M'),4);
 assert.equal(await f.count('coupon_redemptions'),1);assert.equal(await f.count('coin_logs'),1);assert.equal(await f.count('inventory_logs'),2);
 assert.equal((await f.one("SELECT value FROM app_meta WHERE key='account_rank_potion_v1:1'")).value,'existing-buff-preserved');
 const completed=await f.snapshot();
 assert.equal((await f.redeem(1,'BONGSOON_DIFFERENT',code)).status,409);
 assert.equal((await f.redeem(2,'BONGSOON_LAST_SPOT',code)).status,409);
 assert.deepEqual(await f.snapshot(),completed);
 assert.equal((await f.one('SELECT used_count FROM coupons WHERE code=$1',[code])).used_count,150);
 assert.equal((await f.one('SELECT used_count FROM coupons WHERE code=$1',['SUWONK1UP'])).used_count,0);
 await f.pg.query("UPDATE coupons SET reward_type='COIN',used_count=0 WHERE code=$1",[code]);
 const malformed=await f.snapshot();
 assert.equal((await f.redeem(2,'BONGSOON_BAD_TYPE',code)).status,409);
 assert.deepEqual(await f.snapshot(),malformed);
});
