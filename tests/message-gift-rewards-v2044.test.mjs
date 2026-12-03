import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
import {claimMessageRewardBatch,messageRewardBatchIds} from '../functions/_message_reward_batch.js';

const read=file=>readFileSync(new URL(`../${file}`,import.meta.url),'utf8');
const api=read('functions/api/[[path]].js'),app=read('js/app.js');
const specs=api.slice(api.indexOf('const VERIFIED_MESSAGE_REWARD_TYPES='),api.indexOf('const COUPON_REWARD_MAX='));
const claim=api.slice(api.indexOf('async function claimMessageRewardDirectV1222('),api.indexOf('async function canSafelyRecoverFailedMessageRewardV1222('));
const gifts=[['UNIQUE_ADVANCEMENT_PASS',1,'전직 패스권'],['STARLIGHT_ARMOR_CORE',30,'미스틱 에너지']];
const supernovaItems=[
  ['ARDEN_ENERGY',10,'아르덴 에너지'],
  ['RANK_EXP_POTION_3X_60M',1,'계급 경험치 3배 물약 (60분)'],
];

function fixture(t){
  const sqlite=new DatabaseSync(':memory:');t.after(()=>sqlite.close());
  sqlite.exec(`
    CREATE TABLE users(id INTEGER PRIMARY KEY,coin INTEGER,card_shards INTEGER);
    INSERT INTO users VALUES(1,10000000000,150),(2,500,200);
    CREATE TABLE user_messages(id INTEGER PRIMARY KEY,user_id INTEGER,title TEXT DEFAULT '기프트',is_read INTEGER DEFAULT 0,read_at TEXT,hidden_at TEXT);
    CREATE TABLE user_message_rewards(id INTEGER PRIMARY KEY,message_id INTEGER UNIQUE,user_id INTEGER,reward_type TEXT,reward_amount INTEGER,claimed_at TEXT);
    CREATE TABLE cnine_user_inventory(user_id INTEGER,item_code TEXT,quantity INTEGER,unseen_quantity INTEGER,created_at TEXT,updated_at TEXT,PRIMARY KEY(user_id,item_code));
    CREATE TABLE inventory_logs(user_id INTEGER,item_code TEXT,change_amount INTEGER,balance_after INTEGER,reason TEXT,reference_type TEXT,reference_id TEXT);
    CREATE TABLE coin_logs(user_id INTEGER,change_amount INTEGER,balance_after INTEGER,reason TEXT);
    CREATE TABLE user_message_reward_claim_receipts_v1222(reward_id INTEGER PRIMARY KEY,message_id INTEGER UNIQUE,user_id INTEGER,reward_type TEXT,reward_amount INTEGER,claim_token TEXT UNIQUE,balance_before INTEGER,balance_after INTEGER,source TEXT,credited_at TEXT);
  `);
  function prepare(sql,values=[]){return {sql,values,bind(...v){return prepare(sql,v)},async first(){return sqlite.prepare(sql).get(...values)||null},async all(){return {results:sqlite.prepare(sql).all(...values)}},async run(){return execute(this)}}}
  function execute(statement){
    if(DB.fail?.(statement.sql))throw new Error('injected inventory log failure');
    const result=sqlite.prepare(statement.sql).run(...statement.values);return {meta:{changes:Number(result.changes)}};
  }
  const DB={prepare,async batch(statements){sqlite.exec('BEGIN');try{const results=statements.map(execute);sqlite.exec('COMMIT');return results}catch(error){sqlite.exec('ROLLBACK');throw error}}};
  const context=vm.createContext({crypto:webcrypto,ensureVerifiedRewardMessageV1276:async()=>{},ensureForgeScrollCatalog:async()=>{},ensureTournamentGiftCatalog:async()=>{},ensureFundingGiftCatalog:async()=>{},ensureRecruitmentGiftCatalog:async()=>{},ensurePingduThanksGiftCatalog:async()=>{},ensureEmperorEnergyCatalog:async()=>{},ensureMercenarySssShardCatalog:async()=>{},ensureWormContestGiftCatalog:async()=>{},messageRewardClaimToken:()=>webcrypto.randomUUID()});
  context.ensureAwakeningMaterialPackCatalog = async () => {};
  context.ensureMercenaryEquipmentBoxCatalog = async () => {};
  vm.runInContext(`${specs}\n${claim}\nthis.claim=claimMessageRewardDirectV1222;this.spec=verifiedMessageRewardSpec;`,context);
  function reward(code,amount,id=1){
    sqlite.prepare('INSERT INTO user_messages(id,user_id) VALUES(?,1)').run(id);
    sqlite.prepare('INSERT INTO user_message_rewards(id,message_id,user_id,reward_type,reward_amount) VALUES(?,?,1,?,?)').run(id,id,code,amount);
    return sqlite.prepare('SELECT * FROM user_message_rewards WHERE id=?').get(id);
  }
  return {sqlite,DB,reward,context,claim:r=>context.claim({DB},{id:1},r,r.message_id)};
}

test('1500억 COIN: claim and concurrent retry credit the full amount exactly once',async t=>{
  const f=fixture(t),r=f.reward('COIN',150_000_000_000);
  const results=await Promise.all([f.claim(r),f.claim(r)]);
  assert.equal(results.filter(result=>result.credited).length,1);
  assert.equal(f.sqlite.prepare('SELECT coin FROM users WHERE id=1').get().coin,160_000_000_000);
  assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM user_message_reward_claim_receipts_v1222').get().n,1);
  assert.ok(f.sqlite.prepare('SELECT claimed_at FROM user_message_rewards').get().claimed_at);
  assert.equal((await f.claim(r)).duplicate,true);
});

test('1500억 COIN: failed wallet write rolls back the claim and can retry',async t=>{
  const f=fixture(t),r=f.reward('COIN',150_000_000_000);
  f.DB.fail=sql=>sql.includes('UPDATE users');
  await assert.rejects(f.claim(r),/injected/);
  assert.equal(f.sqlite.prepare('SELECT coin FROM users WHERE id=1').get().coin,10_000_000_000);
  assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM user_message_reward_claim_receipts_v1222').get().n,0);
  assert.equal(f.sqlite.prepare('SELECT claimed_at FROM user_message_rewards').get().claimed_at,null);
  f.DB.fail=null;assert.equal((await f.claim(r)).credited,true);
  assert.equal(f.sqlite.prepare('SELECT coin FROM users WHERE id=1').get().coin,160_000_000_000);
});

test('대회 성황리 기념: 150만 MASTER_STAR claim and concurrent retries credit the full amount once',async t=>{
  const f=fixture(t),r=f.reward('MASTER_STAR',1_500_000);
  f.sqlite.exec("INSERT INTO cnine_user_inventory(user_id,item_code,quantity,unseen_quantity) VALUES(1,'MASTER_STAR',777,5)");
  const results=await Promise.all([f.claim(r),f.claim(r)]);
  assert.equal(results.filter(result=>result.credited).length,1);
  assert.deepEqual({...f.sqlite.prepare('SELECT quantity,unseen_quantity FROM cnine_user_inventory').get()},{quantity:1_500_777,unseen_quantity:1_500_005});
  assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM inventory_logs').get().n,1);
  assert.equal((await f.claim(r)).duplicate,true);
  assert.equal(f.sqlite.prepare('SELECT coin FROM users WHERE id=1').get().coin,10_000_000_000);
});

test('대회 성황리 기념: two-message bulk claim recovers failed stars without paying 1500억 COIN twice',async t=>{
  const f=fixture(t);f.reward('COIN',150_000_000_000,1);f.reward('MASTER_STAR',1_500_000,2);
  const deps={specFor:f.context.spec,canRecover:async()=>false,claim:f.context.claim};
  f.DB.fail=sql=>sql.includes('INSERT INTO inventory_logs');
  const first=await claimMessageRewardBatch({DB:f.DB},{id:1},[1,2],deps);
  assert.equal(first[0].ok,true);assert.equal(first[1].needsVerification,true);
  assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM cnine_user_inventory').get().n,0);
  assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM user_message_reward_claim_receipts_v1222').get().n,1);
  assert.equal(f.sqlite.prepare('SELECT claimed_at FROM user_message_rewards WHERE id=2').get().claimed_at,null);
  f.DB.fail=null;
  const second=await claimMessageRewardBatch({DB:f.DB},{id:1},[1,2],deps);
  assert.equal(second[0].alreadyClaimed,true);assert.equal(second[1].ok,true);
  assert.equal(f.sqlite.prepare('SELECT coin FROM users WHERE id=1').get().coin,160_000_000_000);
  assert.equal(f.sqlite.prepare("SELECT quantity FROM cnine_user_inventory WHERE item_code='MASTER_STAR'").get().quantity,1_500_000);
  assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM coin_logs').get().n,1);
  assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM inventory_logs').get().n,1);
});

test('주간 보상 일괄 수령은 코인, 아르덴 에너지와 미개봉 각성 재료 팩을 한 번씩 지급한다',async t=>{
  const f=fixture(t);
  f.reward('AWAKENING_MATERIAL_PACK',1,1);
  f.reward('COIN',1_500_000_000_000_000,2);
  f.reward('ARDEN_ENERGY',20,3);
  const claimAll=()=>claimMessageRewardBatch({DB:f.DB},{id:1},[1,2,3],{
    specFor:f.context.spec, canRecover:async()=>false, claim:f.context.claim
  });
  assert.equal(f.context.spec('AWAKENING_MATERIAL_PACK').label,'각성 재료 팩');
  assert.ok((await claimAll()).every(entry=>entry.ok));
  assert.ok((await claimAll()).every(entry=>entry.alreadyClaimed));
  const items=f.sqlite.prepare('SELECT item_code,quantity,unseen_quantity FROM cnine_user_inventory WHERE user_id=1 ORDER BY item_code').all();
  assert.deepEqual(items.map(row=>Object.values(row)),[['ARDEN_ENERGY',20,20],['AWAKENING_MATERIAL_PACK',1,1]]);
  assert.equal(f.sqlite.prepare('SELECT coin FROM users WHERE id=1').get().coin,1_500_010_000_000_000);
  assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM user_message_reward_claim_receipts_v1222').get().n,3);
});

test('11월 펀딩 보상은 개별·일괄 수령을 섞어 재시도해도 원래 수량으로 한 번씩 들어온다', async t => {
  const f = fixture(t);
  const box = 'MERCENARY_GENESIS_TIER10_CHOICE_BOX';
  const chestReward = f.reward(box, 1, 1);
  f.reward('COIN', 3_000_000_000_000_000, 2);
  f.reward('ARDEN_ENERGY', 50, 3);
  f.reward('MASTER_STAR', 10_000_000_000, 4);
  assert.equal(f.context.spec(box).label, '유니크 10단계 창세 장비 선택상자');
  assert.equal((await f.claim(chestReward)).itemCode, box);
  const deps = {specFor: f.context.spec, canRecover: async () => false, claim: f.context.claim};
  const claimAll = () => claimMessageRewardBatch({DB: f.DB}, {id: 1}, [1, 2, 3, 4], deps);
  const result = await claimAll();
  assert.equal(result[0].alreadyClaimed, true);
  assert.ok(result.slice(1).every(entry => entry.ok));
  assert.ok((await claimAll()).every(entry => entry.alreadyClaimed));
  const inventory = f.sqlite.prepare('SELECT item_code,quantity,unseen_quantity FROM cnine_user_inventory WHERE user_id=1 ORDER BY item_code').all();
  assert.deepEqual(inventory.map(row => Object.values(row)), [
    ['ARDEN_ENERGY', 50, 50],
    ['MASTER_STAR', 10_000_000_000, 10_000_000_000],
    [box, 1, 1],
  ]);
  assert.equal(f.sqlite.prepare('SELECT coin FROM users WHERE id=1').get().coin, 3_000_010_000_000_000);
  assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM user_message_reward_claim_receipts_v1222').get().n, 4);
});

test('초신성 플디 기념 보상 세 통을 일괄 수령하고 재시도해도 한 번씩만 지급한다',async t=>{
  const f=fixture(t);
  f.reward('COIN',1_000_000_000_000_000,1);
  supernovaItems.forEach(([code,amount],index)=>f.reward(code,amount,index+2));
  const deps={specFor:f.context.spec,canRecover:async()=>false,claim:f.context.claim};
  const claimAll=()=>claimMessageRewardBatch({DB:f.DB},{id:1},[1,2,3],deps);
  const first=await claimAll();
  assert.equal(first.filter(r=>r.ok).length,3);
  const retry=await claimAll();
  assert.equal(retry.filter(r=>r.alreadyClaimed).length,3);
  assert.equal(f.sqlite.prepare('SELECT coin FROM users WHERE id=1').get().coin,1_000_010_000_000_000);
  for(const [code,amount] of supernovaItems){
    const item=f.sqlite.prepare('SELECT quantity,unseen_quantity FROM cnine_user_inventory WHERE user_id=1 AND item_code=?').get(code);
    assert.deepEqual({...item},{quantity:amount,unseen_quantity:amount});
  }
});

for(const [code,amount,label] of [...gifts,...supernovaItems,['WEAPON_ENHANCEMENT_SCROLL',10,'무기 강화주문서'],['ARMOR_ENHANCEMENT_SCROLL',10,'방어구 강화주문서'],['WORM_CONTEST_GIFT_BOX',1,'지렁이대회 사은품'],['MERCENARY_SSS_CARD_SHARD',1,'SSS 용병 카드 조각'],['EMPEROR_ENERGY',5,'엠퍼러 에너지'],['TOURNAMENT_GIFT_BOX',1,'대회 사은품'],['FUNDING_GIFT_BOX',1,'펀딩 사은품'],['RECRUITMENT_GIFT_BOX',1,'영입전 사은품'],['PINGDU_THANKS_GIFT_BOX',1,'핑두의 감사 선물']]){
  test(`${code}: supported inventory reward credits exactly once and never spends it`,async t=>{
    const f=fixture(t),r=f.reward(code,amount);
    assert.equal(f.context.spec(code).label,label);assert.equal(f.context.spec(code).inventory,true);
    const first=await f.claim(r);assert.equal(first.credited,true);assert.equal(first.itemCode,code);assert.equal(first.balanceAfter,amount);
    const replay=await f.claim(r);assert.equal(replay.duplicate,true);
    const item=f.sqlite.prepare('SELECT quantity,unseen_quantity FROM cnine_user_inventory').get();
    assert.equal(item.quantity,amount);assert.equal(item.unseen_quantity,amount);
    assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM inventory_logs').get().n,1);
    assert.equal(f.sqlite.prepare('SELECT coin FROM users WHERE id=1').get().coin,10000000000);
    assert.ok(f.sqlite.prepare('SELECT claimed_at FROM user_message_rewards').get().claimed_at);
    assert.ok(f.sqlite.prepare('SELECT hidden_at FROM user_messages').get().hidden_at);
  });
  test(`${code}: failed write rolls back reward, receipt, and message then can retry`,async t=>{
    const f=fixture(t),r=f.reward(code,amount);f.DB.fail=sql=>sql.includes('INSERT INTO inventory_logs');
    await assert.rejects(f.claim(r),/injected/);
    for(const table of ['cnine_user_inventory','inventory_logs','user_message_reward_claim_receipts_v1222'])assert.equal(f.sqlite.prepare(`SELECT COUNT(*) n FROM ${table}`).get().n,0);
    assert.equal(f.sqlite.prepare('SELECT claimed_at FROM user_message_rewards').get().claimed_at,null);
    assert.equal(f.sqlite.prepare('SELECT hidden_at FROM user_messages').get().hidden_at,null);
    f.DB.fail=null;assert.equal((await f.claim(r)).balanceAfter,amount);
  });
  test(`${code}: concurrent retries only grant one reward`,async t=>{
    const f=fixture(t),r=f.reward(code,amount);
    const results=await Promise.all([f.claim(r),f.claim(r)]);
    assert.equal(results.filter(result=>result.credited).length,1);
    assert.equal(f.sqlite.prepare('SELECT quantity FROM cnine_user_inventory').get().quantity,amount);
    assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM inventory_logs').get().n,1);
  });
}

test('separate gift messages both enter serialized bulk claim with correct labels and cache refresh',async()=>{
  const messages=gifts.map(([reward_type,reward_amount],i)=>({id:i+1,reward_type,reward_amount}));
  const sent=[],alerts=[],cache=[];let active=0;
  const context=vm.createContext({document:{querySelectorAll:()=>[],getElementById:()=>null},apiRequest:async(path,{body})=>{
    assert.equal(path,'messages/claim-batch');assert.equal(active,0);active++;const ids=JSON.parse(body).messageIds;sent.push(...ids);await Promise.resolve();active--;
    return {results:ids.map(id=>{const m=messages.find(x=>x.id===id);return {ok:true,rewardType:m.reward_type,rewardAmount:m.reward_amount}}),user:{}};
  },apiUserToLocal:value=>value,saveUser:()=>{},clearApiCache:key=>cache.push(key),alert:message=>alerts.push(message),renderShell:()=>{}});
  vm.runInContext(app.slice(app.indexOf('const MESSAGE_REWARD_META='),app.indexOf('async function loadMessages()'))+'\nthis.claimAll=claimAllMessageRewards;this.claimable=claimableMessageRewards;',context);
  assert.equal(context.claimable([...messages,{id:3,reward_type:'NOT_SUPPORTED',reward_amount:1},{...messages[0],claimed_at:'done'}]).length,2);
  await context.claimAll(messages,{});assert.deepEqual(sent,[1,2]);
  for(const [,amount,label] of gifts)assert.ok(alerts[0].includes(`${label} ${amount}개`));
  assert.ok(cache.includes('inventory'));
});

test('batch retains atomic receipts, isolates another account and resumes failed items',async t=>{
  const f=fixture(t);gifts.forEach(([code,amount],i)=>f.reward(code,amount,i+1));
  const deps={specFor:f.context.spec,canRecover:async()=>false,claim:f.context.claim};
  f.DB.fail=sql=>sql.includes('INSERT INTO inventory_logs');
  const failed=await claimMessageRewardBatch({DB:f.DB},{id:1},[1,2],deps);
  assert.equal(failed.filter(row=>row.needsVerification).length,2);
  assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM user_message_reward_claim_receipts_v1222').get().n,0);
  f.DB.fail=null;
  const stranger=await claimMessageRewardBatch({DB:f.DB},{id:2},[1,2],deps);
  assert.equal(stranger.filter(row=>row.error).length,2);
  const first=await claimMessageRewardBatch({DB:f.DB},{id:1},[1,2],deps);
  assert.equal(first.filter(row=>row.ok).length,2);
  const replay=await claimMessageRewardBatch({DB:f.DB},{id:1},[1,2],deps);
  assert.equal(replay.filter(row=>row.alreadyClaimed).length,2);
  assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM inventory_logs').get().n,2);
  assert.deepEqual(messageRewardBatchIds([1,1,2]),[1,2]);
  for(const value of [[],[0],['1'],[1.5],Array(21).fill(1)])assert.equal(messageRewardBatchIds(value),null);
});

test('오리꿍 사은품: 5000억 coin, 500만 stars and 5 emperor energy resume a failed energy claim without duplicates',async t=>{
  const f=fixture(t);f.reward('COIN',500_000_000_000,1);f.reward('MASTER_STAR',5_000_000,2);f.reward('EMPEROR_ENERGY',5,3);
  const deps={specFor:f.context.spec,canRecover:async()=>false,claim:f.context.claim};
  f.DB.fail=sql=>sql.includes('INSERT INTO inventory_logs')&&f.sqlite.prepare("SELECT quantity FROM cnine_user_inventory WHERE item_code='EMPEROR_ENERGY'").get();
  const first=await claimMessageRewardBatch({DB:f.DB},{id:1},[1,2,3],deps);
  assert.equal(first[0].ok,true);assert.equal(first[1].ok,true);assert.equal(first[2].needsVerification,true);
  f.DB.fail=null;
  const retry=await claimMessageRewardBatch({DB:f.DB},{id:1},[1,2,3],deps);
  assert.equal(retry[0].alreadyClaimed,true);assert.equal(retry[1].alreadyClaimed,true);assert.equal(retry[2].ok,true);
  assert.equal(f.sqlite.prepare('SELECT coin FROM users WHERE id=1').get().coin,510_000_000_000);
  assert.equal(f.sqlite.prepare("SELECT quantity FROM cnine_user_inventory WHERE item_code='MASTER_STAR'").get().quantity,5_000_000);
  assert.equal(f.sqlite.prepare("SELECT quantity FROM cnine_user_inventory WHERE item_code='EMPEROR_ENERGY'").get().quantity,5);
  assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM inventory_logs').get().n,2);
});

test('gift rewards are allowed by verified sending route and use a fresh paired client cache',()=>{
  const route=api.slice(api.indexOf("if((path==='admin/verified-reward-message-send'"),api.indexOf("if(path==='admin/verified-coupon-send'"));
  for(const [code] of gifts)assert.ok(route.includes(`'${code}'`));
  assert.match(read('index.html'),/js\/app\.js\?v=[A-Za-z0-9][A-Za-z0-9-]+/);
  assert.match(read('service-worker.js'),/soop-card-shell-v[A-Za-z0-9][A-Za-z0-9-]+/);
});
