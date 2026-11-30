import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { PGlite } from '@electric-sql/pglite';
import { __postgresCompatTest } from '../functions/_postgres_d1_compat.js';
import { refreshNewUserGiftContents,NEW_USER_GIFT_UPDATE_KEY } from '../scripts/ops/new-user-gift-contents-20261020.mjs';
import {refreshGBodyGiftContents,OP as GBODY_OP} from '../scripts/ops/new-user-gift-gbody-20261022.mjs';
import {planIconBackfill,applyIconBackfill,OP as ICON_OP,hash as iconHash} from '../scripts/ops/new-user-gift-icons-20261116.mjs';
import { defaultMagicSettings } from '../functions/_magic.js';
import { giftEligibility, giftTimestamp, NEW_USER_GIFT_CODE, NEW_USER_GIFT_COIN, NEW_USER_GIFT_EQUIPMENT,
  ensureNewUserGift, newUserGiftStatus, issueNewUserGift, openNewUserGift, handleNewUserGift,
  completePlaydkVerificationWithGift, claimNewUserGiftMessage,NEW_USER_GIFT_MAGIC_LEVEL,NEW_USER_GIFT_ICONS,upgradeNewUserGiftReceipt } from '../functions/_new_user_gift.js';

const admin = { id: 99, role: 'OWNER' };
test('gift adds all eight cheap-tier ICONs at +0, excludes Zeus and tier two, and preserves existing ICON growth',async()=>{
 const f=await fixture();try{
  await f.pg.exec("INSERT INTO cards(id,title,rarity,is_active,card_status,member_id) VALUES('CN-1C000008','제우스 철구','ICON',1,'PUBLIC',1),('CN-1C000010','2단계','ICON',1,'PUBLIC',1)");
  await f.pg.query('INSERT INTO user_cards VALUES(1,$1,2,6,7,NULL)',[NEW_USER_GIFT_ICONS[0].id]);
  const grant=await f.issue();assert.equal(grant.rewards.icons.length,8);assert(grant.rewards.icons.every(c=>c.level===0&&c.grade==='ICON'));
  assert.deepEqual(grant.rewards.icons.map(c=>c.id).sort(),NEW_USER_GIFT_ICONS.map(c=>c.id).sort());
  const result=await f.open();assert.equal(result.summary.icon,8);assert.equal(result.cards.length,13);
  const existing=await f.row('SELECT quantity,breakthrough_level,breakthrough_fail_count FROM user_cards WHERE card_id=$1',[NEW_USER_GIFT_ICONS[0].id]);
  assert.deepEqual(Object.values(existing).map(Number),[3,6,7]);
  assert.equal(Number((await f.row("SELECT count(*) n FROM user_cards WHERE card_id IN ('CN-1C000008','CN-1C000010')")).n),0);
  for(const icon of NEW_USER_GIFT_ICONS.slice(1))assert.equal(Number((await f.row('SELECT breakthrough_level FROM user_cards WHERE card_id=$1',[icon.id])).breakthrough_level),0);
  assert((await f.open()).replayed);assert.equal(Number((await f.row('SELECT quantity FROM user_cards WHERE card_id=$1',[NEW_USER_GIFT_ICONS[0].id])).quantity),3);
 }finally{await f.close();}
});
const ayoonIcon = 'CN-1C000007';
const memberDeletionKey = 'ops:member-card-hard-delete:20261130:v1';

test('first verification grants all remaining tier-one ICONs once after the permanent deletion completes', async () => {
  const f = await autoFixture();
  try {
    await f.pg.query('DELETE FROM cards WHERE id=$1', [ayoonIcon]);
    await f.pg.query('INSERT INTO app_meta(key,value) VALUES($1,$2)', [
      memberDeletionKey, JSON.stringify({stage:'holdings', ids:[ayoonIcon]})
    ]);
    await assert.rejects(f.verify(), error => error.code === 'ICON_CATALOG_INVALID');
    assert.equal(await f.row('SELECT user_id FROM user_second_verifications'), undefined);
    assert.equal(await f.row('SELECT id FROM user_messages'), undefined);

    await f.pg.query('UPDATE app_meta SET value=$2 WHERE key=$1', [
      memberDeletionKey, JSON.stringify({stage:'completed', ids:[ayoonIcon]})
    ]);
    assert.equal((await f.verify()).giftMessage.sent, true);
    assert.equal((await f.verify()).newlyVerified, false);
    assert.equal((await f.claim()).credited, true);
    const opened = await f.open();
    assert.equal(opened.summary.icon, 7);
    assert.deepEqual(opened.rewards.icons.map(c=>c.id).sort(), NEW_USER_GIFT_ICONS.map(c=>c.id).filter(id=>id!==ayoonIcon).sort());
    assert.equal(opened.coin, NEW_USER_GIFT_COIN);
    assert.equal((await f.open()).replayed, true);
    assert.equal(Number((await f.row('SELECT count(*) n FROM user_messages')).n), 1);
  } finally { await f.close(); }
});

test('a pre-deletion unopened message keeps its contents and delivery identifiers except for permanently removed cards', async () => {
  const f = await autoFixture();
  try {
    await f.verify();
    const before = await f.status();
    const removedIds = [ayoonIcon, 'S2'];
    await f.pg.query('DELETE FROM cards WHERE id=ANY($1::text[])', [removedIds]);
    await f.pg.query('INSERT INTO app_meta(key,value) VALUES($1,$2)', [
      memberDeletionKey, JSON.stringify({stage:'completed', ids:removedIds})
    ]);
    await f.pg.exec("UPDATE cards SET card_status='PRIVATE' WHERE id='F2'");
    await f.claim();
    await assert.rejects(f.open(), error => error.code === 'REWARD_CHANGED');
    assert.equal(Number((await f.row('SELECT quantity FROM cnine_user_inventory')).quantity), 1);
    await f.pg.exec("UPDATE cards SET card_status='PUBLIC' WHERE id='F2'");
    const updated = await f.status();
    for (const key of ['messageId','rewardId','delivery','coin','equipment','magic']) {
      assert.deepEqual(updated.rewards[key], before.rewards[key]);
    }
    for (const key of ['icons','cards']) {
      assert.deepEqual(updated.rewards[key], before.rewards[key].filter(card => !removedIds.includes(card.id)));
    }
    assert.deepEqual((await f.status()).rewards, updated.rewards);
    assert.equal((await f.open()).summary.icon, 7);
    assert.equal((await f.open()).replayed, true);
    assert.equal(await f.row('SELECT card_id FROM user_cards WHERE card_id=ANY($1::text[])', [removedIds]), undefined);
  } finally { await f.close(); }
});

test('unopened V4 adds only ICONs, keeps message identity and other rewards, and rejects corrupted/partial ICON bundles',async()=>{
 const f=await autoFixture();try{
  await f.verify();const old=await withoutIconBundle(f),status=await f.status();
  for(const key of Object.keys(old.rewards))if(key!=='coin'&&!key.startsWith('previousManifest'))assert.deepEqual(status.rewards[key],old.rewards[key]);assert.equal(status.rewards.coin,NEW_USER_GIFT_COIN);
  assert.equal(status.rewards.icons.length,8);assert.equal(status.rewards.previousManifestHash,old.hash);assert.equal(status.pendingMessageId,old.rewards.messageId);
  const once=await f.row('SELECT * FROM new_user_gift_receipts_v1 WHERE user_id=1');await f.status();assert.deepEqual(await f.row('SELECT * FROM new_user_gift_receipts_v1 WHERE user_id=1'),once);
  const bad=JSON.parse(once.manifest_json);bad.icons.pop();const body=JSON.stringify(bad);
  await f.pg.query('UPDATE new_user_gift_receipts_v1 SET manifest_json=$1,manifest_hash=$2',[body,iconHash(body)]);
  await assert.rejects(f.status(),e=>e.code==='RECEIPT_INVALID');
  await f.pg.query('UPDATE new_user_gift_receipts_v1 SET manifest_json=$1,manifest_hash=$2',[once.manifest_json,once.manifest_hash]);
  await f.claim();assert.equal((await f.open()).summary.icon,8);
 }finally{await f.close();}
});
test('missing public ICON and a skipped ICON insert roll back the box, conversion and all rewards',async()=>{
 const f=await fixture();try{
  await f.issue();const old=await withoutIconBundle(f),id=NEW_USER_GIFT_ICONS[0].id;
  await f.pg.query("UPDATE cards SET card_status='PRIVATE' WHERE id=$1",[id]);await assert.rejects(f.open(),e=>e.code==='ICON_CATALOG_INVALID');
  await f.pg.query("UPDATE cards SET card_status='PUBLIC' WHERE id=$1",[id]);
  await f.pg.exec(`CREATE FUNCTION qa_skip_icon() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN IF NEW.card_id='${id}' THEN RETURN NULL; END IF; RETURN NEW; END;$$; CREATE TRIGGER qa_skip_icon BEFORE INSERT ON user_cards FOR EACH ROW EXECUTE FUNCTION qa_skip_icon()`);
  await assert.rejects(f.open(),e=>e.code==='PARTIAL_GRANT');assert.equal((await f.row('SELECT manifest_hash FROM new_user_gift_receipts_v1')).manifest_hash,old.hash);
  assert.equal(Number((await f.row('SELECT count(*) n FROM user_cards')).n),0);assert.equal(Number((await f.row('SELECT coin FROM users WHERE id=1')).coin),3000);
  assert.equal(Number((await f.row('SELECT quantity FROM cnine_user_inventory')).quantity),1);
  await f.pg.exec('DROP TRIGGER qa_skip_icon ON user_cards');assert.equal((await f.open()).summary.icon,8);
 }finally{await f.close();}
});
test('November ICON backfill is atomic and once-only, preserves old opened receipt, and never grants unopened boxes twice',async()=>{
 let f=await fixture();try{
  await f.issue();const old=await withoutIconBundle(f),historical={ok:true,replayed:false,rewards:old.rewards};
  await f.pg.query("UPDATE new_user_gift_receipts_v1 SET status='OPENED',opened_at='2026-11-02 01:00:00',result_json=$1 WHERE user_id=1",[JSON.stringify(historical)]);
  await f.pg.query('INSERT INTO user_cards VALUES(1,$1,1,5,9,NULL)',[NEW_USER_GIFT_ICONS[0].id]);
  const q=async(text,values=[])=>(await f.env.DB.client.query({text,values})).rows,plan=await planIconBackfill(q,Date.parse('2026-11-16T23:00:00+09:00'));
  assert.equal(plan.grants.length,1);assert.equal(plan.cardCount,8);const original=await f.row('SELECT * FROM new_user_gift_receipts_v1');
  await f.pg.exec('BEGIN');f.setFault('INSERT INTO admin_logs');await assert.rejects(applyIconBackfill(q,{plan,actorId:99}),/injected/);await f.pg.exec('ROLLBACK');f.setFault(null);
  assert.equal(Number((await f.row('SELECT quantity FROM user_cards')).quantity),1);assert.equal(await f.row('SELECT value FROM app_meta WHERE key=$1',[ICON_OP]),undefined);
  await f.pg.exec('BEGIN');const result=await applyIconBackfill(q,{plan,actorId:99});await f.pg.exec('COMMIT');
  assert.equal(result.cardCount,8);assert.equal(result.recipientCount,1);assert.equal(result.coinTotal,'999700000000000');assert.equal(result.messagesSent,1);assert.deepEqual(await f.row('SELECT * FROM new_user_gift_receipts_v1'),original);
  assert.equal(BigInt((await f.row('SELECT coin FROM users WHERE id=1')).coin),999700000003000n);assert.equal(Number((await f.row('SELECT count(*) n FROM user_messages')).n),1);
  assert.match((await f.row('SELECT body FROM user_messages')).body,/999조 7,000억.*추가 지급/);assert.match((await f.row('SELECT body FROM user_messages')).body,/총 1,000조/);
  const existing=await f.row('SELECT quantity,breakthrough_level,breakthrough_fail_count FROM user_cards WHERE card_id=$1',[NEW_USER_GIFT_ICONS[0].id]);assert.deepEqual(Object.values(existing).map(Number),[2,5,9]);
  const replay=await applyIconBackfill(async(sql,args)=>{assert.match(sql,/^SELECT\b/);return q(sql,args);},{plan,actorId:99});assert(replay.replayed);assert.equal(replay.cardCount,8);
  assert.deepEqual(await f.open(),{...historical,replayed:true});
 }finally{await f.close();}
 f=await fixture();try{
  await f.issue();await withoutIconBundle(f);const q=async(text,values=[])=>(await f.env.DB.client.query({text,values})).rows,plan=await planIconBackfill(q);
  assert.equal(plan.grants.length,0);assert.equal(plan.upgrades.length,1);await f.pg.exec('BEGIN');const r=await applyIconBackfill(q,{plan,actorId:99});await f.pg.exec('COMMIT');assert.equal(r.cardCount,0);assert.equal(r.messagesSent,0);
  assert.equal(Number((await f.row('SELECT count(*) n FROM user_cards')).n),0);assert.equal((await f.open()).summary.icon,8);
 }finally{await f.close();}
});
test('November backfill cutoff uses KST and completed bundles or earlier openings are excluded',async()=>{
 const f=await fixture();try{
  await f.issue();const old=await withoutIconBundle(f),q=async(text,values=[])=>(await f.env.DB.client.query({text,values})).rows;
  await f.pg.query("UPDATE new_user_gift_receipts_v1 SET status='OPENED',opened_at='2026-10-31 14:59:59',result_json=$1",[JSON.stringify({ok:true,rewards:old.rewards})]);
  assert.equal((await planIconBackfill(q)).grants.length,0);
  await f.pg.exec("UPDATE new_user_gift_receipts_v1 SET opened_at='2026-10-31 15:00:00'");assert.equal((await planIconBackfill(q)).cardCount,8);
  await f.pg.query('UPDATE new_user_gift_receipts_v1 SET result_json=$1',[JSON.stringify({ok:true,rewards:{...old.rewards,icons:NEW_USER_GIFT_ICONS}})]);assert.equal((await planIconBackfill(q)).cardCount,0);
 }finally{await f.close();}
});
test('player and CMS show the exact ICON bundle and do not invent it for historical opened receipts',()=>{
 const context={window:{}};runInNewContext(readFileSync(new URL('../js/new-user-gift-v2075.js',import.meta.url),'utf8'),context);
 const rewards={version:4,coin:NEW_USER_GIFT_COIN,cards:[],magic:[],equipment:[],magicLevel:9,icons:NEW_USER_GIFT_ICONS.map(c=>({id:c.id,title:c.name,grade:'ICON',level:0}))};
 const html=context.window.NewUserGiftV2075.rewardsHtml(rewards);assert.match(html,/1,000조/);assert.match(html,/아이콘 1단계 8종/);for(const c of NEW_USER_GIFT_ICONS)assert(html.includes('[ICON] '+c.name+' +0'));assert(!html.includes('undefined'));
 assert.doesNotMatch(context.window.NewUserGiftV2075.rewardsHtml({...rewards,icons:undefined}),/아이콘 1단계/);
});
async function withoutIconBundle(f){
 const row=await f.row('SELECT * FROM new_user_gift_receipts_v1 WHERE user_id=1'),rewards=JSON.parse(row.manifest_json);
 delete rewards.icons;delete rewards.iconBundleVersion;
 rewards.coin=300000000000;
 const manifest=JSON.stringify(rewards),hash=iconHash(manifest);
 await f.pg.query('UPDATE new_user_gift_receipts_v1 SET manifest_json=$1,manifest_hash=$2 WHERE user_id=1',[manifest,hash]);return {rewards,manifest,hash};
}
async function autoFixture() {
  const f=await fixture();
  await ensureNewUserGift(f.env);
  await f.pg.exec(`
    ALTER TABLE user_second_verifications ADD COLUMN provider_name TEXT;
    ALTER TABLE user_second_verifications ADD COLUMN updated_at TEXT;
    DELETE FROM user_second_verifications;
    CREATE TABLE wago_verifications(user_id BIGINT,status TEXT);
    CREATE TABLE IF NOT EXISTS user_messages(id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,user_id BIGINT,sender_type TEXT,title TEXT,body TEXT,message_type TEXT,campaign_key TEXT,is_read BIGINT DEFAULT 0,read_at TEXT,hidden_at TEXT,UNIQUE(user_id,campaign_key));
    CREATE TABLE user_message_rewards(id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,message_id BIGINT UNIQUE,user_id BIGINT,reward_type TEXT,reward_amount BIGINT,claimed_at TEXT);
    CREATE TABLE user_message_reward_claim_receipts_v1222(reward_id BIGINT PRIMARY KEY,message_id BIGINT UNIQUE,user_id BIGINT,reward_type TEXT,reward_amount BIGINT,claim_token TEXT UNIQUE,balance_before BIGINT,balance_after BIGINT,source TEXT);
  `);
  return {...f, verify:(id=1,uuid='uuid-1')=>completePlaydkVerificationWithGift(f.env,id,{uuid,name:'인증QA'}),
    claim:async(id=1)=>{const reward=await f.row('SELECT * FROM user_message_rewards WHERE user_id=$1',[id]);return claimNewUserGiftMessage(f.env,{id},reward,reward.message_id);}};
}

test('first verification atomically sends one claimable box, claims once then opens the unchanged full contents',async()=>{
  const f=await autoFixture();try{
    await f.pg.exec("UPDATE users SET created_at=to_char(timezone('UTC',CURRENT_TIMESTAMP-INTERVAL '13 days'),'YYYY-MM-DD HH24:MI:SS') WHERE id=1");
    const result=await f.verify();assert.equal(result.newlyVerified,true);assert.equal(result.giftMessage.sent,true);
    assert.equal(Number((await f.row('SELECT COUNT(*) n FROM cnine_user_inventory')).n),0);
    assert.equal(Number((await f.row('SELECT coin FROM users WHERE id=1')).coin),3000);
    assert.equal((await f.status()).pendingMessageId,result.giftMessage.messageId);
    assert.equal((await f.status()).canOpen,false);assert.equal((await f.status()).canIssue,false);
    const repeat=await f.verify();assert.equal(repeat.newlyVerified,false);
    await assert.rejects(f.verify(1,'other-uuid'),e=>e.code==='SECONDARY_VERIFICATION_RACE');
    await assert.rejects(f.verify(2),e=>e.code==='SECONDARY_VERIFICATION_RACE');
    assert.equal(Number((await f.row('SELECT COUNT(*) n FROM user_messages')).n),1);
    const claims=await Promise.all([f.claim(),f.claim()]);assert.equal(claims.filter(x=>x.credited).length,1);
    assert.equal(Number((await f.row('SELECT quantity FROM cnine_user_inventory')).quantity),1);
    assert.equal(Number((await f.row('SELECT COUNT(*) n FROM inventory_logs')).n),1);
    assert.equal((await f.status()).canOpen,true);
    const opened=await f.open();assert.equal(opened.coin,NEW_USER_GIFT_COIN);
    assert.deepEqual(opened.rewards.cardLevels,{SUPERSTAR:13,FUR:13,ZENITH:13});
    assert.equal((await f.claim()).duplicate,true);assert.equal((await f.open()).replayed,true);
    assert.equal(Number((await f.row('SELECT quantity FROM cnine_user_inventory')).quantity),0);
  }finally{await f.close();}
});

test('over 14 days and invalid/future signup still verify successfully without sending a box',async()=>{
  for(const joined of ["to_char(timezone('UTC',CURRENT_TIMESTAMP-INTERVAL '14 days 1 second'),'YYYY-MM-DD HH24:MI:SS')","'2026-02-30 00:00:00'","to_char(timezone('UTC',CURRENT_TIMESTAMP+INTERVAL '1 day'),'YYYY-MM-DD HH24:MI:SS')"]){
    const f=await autoFixture();try{
      await f.pg.exec(`UPDATE users SET created_at=${joined} WHERE id=1`);
      const result=await f.verify();assert.equal(result.newlyVerified,true);assert.equal(result.giftMessage.sent,false);
      assert.equal(Number((await f.row('SELECT COUNT(*) n FROM user_second_verifications')).n),1);
      assert.equal(Number((await f.row('SELECT COUNT(*) n FROM user_messages')).n),0);
      assert.equal(Number((await f.row('SELECT COUNT(*) n FROM new_user_gift_receipts_v1')).n),0);
    }finally{await f.close();}
  }
});

test('catalog/message/audit failure rolls back verification and entitlement together and permits retry',async()=>{
  for(const fault of ['INSERT INTO user_messages','INSERT INTO user_message_rewards','INSERT INTO new_user_gift_receipts_v1','INSERT INTO admin_logs']){
    const f=await autoFixture();try{
      f.setFault(fault);await assert.rejects(f.verify(),/injected/);
      for(const table of ['user_second_verifications','user_messages','user_message_rewards','new_user_gift_receipts_v1']) assert.equal(Number((await f.row(`SELECT COUNT(*) n FROM ${table}`)).n),0);
      f.setFault(null);assert.equal((await f.verify()).giftMessage.sent,true);
    }finally{await f.close();}
  }
});

test('same identity, unlink/relink, concurrent first verification and old manual grants never issue a second box',async()=>{
  const f=await autoFixture();try{
    const results=await Promise.all([f.verify(),f.verify()]);assert.equal(results.filter(x=>x.giftMessage.sent).length,1);
    await f.pg.exec('DELETE FROM user_second_verifications WHERE user_id=1');
    assert.equal((await f.verify(2)).giftMessage.code,'ALREADY_ISSUED');
    await f.pg.exec('DELETE FROM user_second_verifications WHERE user_id=2');
    assert.equal((await f.verify(1,'different-uuid')).giftMessage.code,'ALREADY_ISSUED');
    assert.equal(Number((await f.row('SELECT COUNT(*) n FROM user_messages')).n),1);
    await assert.rejects(f.claim(),e=>e.code==='SECOND_VERIFICATION_REQUIRED');
  }finally{await f.close();}
  const m=await autoFixture();try{
    await m.pg.exec("INSERT INTO user_second_verifications(user_id,provider,provider_user_id,verified_at) VALUES(1,'PLAYDK','manual-id',sqlite_now())");
    await m.issue();await m.pg.exec('DELETE FROM user_second_verifications WHERE user_id=1');
    assert.equal((await m.verify(1,'manual-id')).giftMessage.code,'ALREADY_ISSUED');
    assert.equal(Number((await m.row('SELECT COUNT(*) n FROM user_messages')).n),0);
  }finally{await m.close();}
});

test('failed or forged message claims cannot create extra boxes and genuine claim can retry',async()=>{
  const f=await autoFixture();try{
    await f.verify();
    const reward=await f.row('SELECT * FROM user_message_rewards');
    await assert.rejects(claimNewUserGiftMessage(f.env,{id:2},reward,reward.message_id),e=>e.code==='RECEIPT_INVALID');
    await f.pg.exec("UPDATE user_message_rewards SET reward_amount=2");
    await assert.rejects(f.claim(),e=>e.code==='RECEIPT_INVALID');
    await f.pg.exec('UPDATE user_message_rewards SET reward_amount=1');
    f.setFault('INSERT INTO inventory_logs');await assert.rejects(f.claim(),/injected/);
    assert.equal(Number((await f.row('SELECT COUNT(*) n FROM cnine_user_inventory')).n),0);
    assert.equal(Number((await f.row('SELECT COUNT(*) n FROM user_message_reward_claim_receipts_v1222')).n),0);
    assert.equal((await f.row('SELECT claimed_at FROM user_message_rewards')).claimed_at,null);
    assert.equal((await f.row('SELECT hidden_at FROM user_messages')).hidden_at,null);
    f.setFault(null);assert.equal((await f.claim()).credited,true);
  }finally{await f.close();}
});

test('disabled gift preserves verification; preexisting verification is not retroactively mailed',async()=>{
  const f=await autoFixture();try{
    await f.pg.exec('UPDATE inventory_items SET is_active=0');
    assert.equal((await f.verify()).giftMessage.code,'GIFT_DISABLED');
    await f.pg.exec('UPDATE inventory_items SET is_active=1');
    assert.equal((await f.verify()).giftMessage.code,'ALREADY_VERIFIED');
    assert.equal(Number((await f.row('SELECT COUNT(*) n FROM user_messages')).n),0);
    await f.pg.exec("INSERT INTO user_second_verifications(user_id,provider,provider_user_id,verified_at) VALUES(2,'PLAYDK','old-id',sqlite_now())");
    assert.equal((await f.verify(2,'old-id')).giftMessage.code,'ALREADY_VERIFIED');
  }finally{await f.close();}
});

async function fixture() {
  const pg = new PGlite();
  await pg.exec(`
    CREATE FUNCTION sqlite_now() RETURNS text LANGUAGE SQL STABLE AS $$SELECT to_char(timezone('UTC',CURRENT_TIMESTAMP),'YYYY-MM-DD HH24:MI:SS')$$;
    CREATE TABLE users(id BIGINT PRIMARY KEY,nickname TEXT,status TEXT,role TEXT,coin BIGINT,created_at TEXT);
    CREATE TABLE app_meta(key TEXT PRIMARY KEY,value TEXT,updated_at TEXT);
    INSERT INTO users VALUES(1,'신규QA','ACTIVE','USER',3000,sqlite_now()),(2,'다른QA','ACTIVE','USER',0,sqlite_now()),(99,'운영자','ACTIVE','OWNER',0,'2020-01-01 00:00:00');
    CREATE TABLE user_second_verifications(user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,provider TEXT,provider_user_id TEXT,verified_at TEXT,UNIQUE(provider,provider_user_id));
    INSERT INTO user_second_verifications VALUES(1,'PLAYDK','uuid-1',sqlite_now());
    CREATE TABLE inventory_items(code TEXT PRIMARY KEY,name TEXT,subtitle TEXT,description TEXT,category TEXT,rarity TEXT,image_url TEXT,sort_order BIGINT,is_active BIGINT);
    CREATE TABLE cnine_user_inventory(user_id BIGINT,item_code TEXT,quantity BIGINT,unseen_quantity BIGINT,updated_at TEXT,PRIMARY KEY(user_id,item_code));
    CREATE TABLE inventory_logs(id BIGINT GENERATED ALWAYS AS IDENTITY,user_id BIGINT,item_code TEXT,change_amount BIGINT,balance_after BIGINT,reason TEXT,reference_type TEXT,reference_id TEXT,admin_id BIGINT);
    CREATE TABLE admin_logs(id BIGINT GENERATED ALWAYS AS IDENTITY,admin_id BIGINT,action_type TEXT,target_type TEXT,target_id TEXT,before_data TEXT,after_data TEXT);
    CREATE TABLE coin_logs(id BIGINT GENERATED ALWAYS AS IDENTITY,user_id BIGINT,change_amount BIGINT,balance_after BIGINT,reason TEXT,admin_id BIGINT);
    CREATE TABLE user_messages(id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,user_id BIGINT,sender_type TEXT,title TEXT,body TEXT,message_type TEXT,campaign_key TEXT,is_read BIGINT DEFAULT 0,read_at TEXT,hidden_at TEXT,UNIQUE(user_id,campaign_key));
    CREATE TABLE members(id BIGINT PRIMARY KEY,name TEXT,is_active BIGINT);
    INSERT INTO members VALUES(1,'활성',1),(2,'비활성',0),(111,'이예준',1);
    CREATE TABLE cards(id TEXT PRIMARY KEY,title TEXT,rarity TEXT,is_active BIGINT,card_status TEXT,member_id BIGINT,limited_total BIGINT,issued_count BIGINT DEFAULT 0);
    INSERT INTO cards(id,title,rarity,is_active,card_status,member_id) VALUES
      ('S1','슈퍼스타 A','SUPERSTAR',1,'PUBLIC',1),('S2','슈퍼스타 B','SUPERSTAR',1,'PUBLIC',1),
      ('F1','FUR A','FUR',1,'PUBLIC',111),('F2','철구','FUR',1,'PUBLIC',1),('Z1','제니스 A','ZENITH',1,'PUBLIC',1),
      ('retired','삭제카드','FUR',0,'RETIRED',1),('hidden','비공개','ZENITH',1,'PRIVATE',1),('offmember','비활성멤버','FUR',1,'PUBLIC',2),('limited','제외등급','LIMITED',1,'PUBLIC',1);
    CREATE VIEW cards_effective_v1210 AS SELECT * FROM cards;
    CREATE TABLE user_cards(user_id BIGINT,card_id TEXT,quantity BIGINT,breakthrough_level BIGINT,breakthrough_fail_count BIGINT,last_obtained_at TEXT,PRIMARY KEY(user_id,card_id));
    CREATE TABLE magic_cards(id BIGINT PRIMARY KEY,code TEXT,name TEXT,is_active BIGINT);
    INSERT INTO magic_cards VALUES(1,'M1','마법1',1),(2,'M2','마법2',1),(3,'M3','폐기마법',0);
    CREATE TABLE user_magic_cards(user_id BIGINT,magic_card_id BIGINT,quantity BIGINT,enhancement_level BIGINT,updated_at TEXT,PRIMARY KEY(user_id,magic_card_id));
    CREATE TABLE character_equipment_items(id BIGINT PRIMARY KEY,code TEXT,name TEXT,slot TEXT,subtype TEXT,is_active BIGINT,is_public BIGINT);
    CREATE TABLE user_equipment_instances(id BIGINT GENERATED ALWAYS AS IDENTITY,user_id BIGINT,equipment_id BIGINT,source_type TEXT,source_id TEXT,request_id TEXT UNIQUE);
    CREATE TABLE user_equipment_loadout(user_id BIGINT,slot TEXT,instance_id BIGINT);
    CREATE TABLE decks(user_id BIGINT,card_ids TEXT);
    INSERT INTO user_equipment_loadout VALUES(1,'WEAPON',77);
    INSERT INTO decks VALUES(1,'old deck unchanged');
  `);
  for (const [index,e] of NEW_USER_GIFT_EQUIPMENT.entries()) await pg.query('INSERT INTO character_equipment_items VALUES($1,$2,$3,$4,$5,1,1)', [index+1,e.code,e.name,e.slot,e.subtype]);
  for(const c of NEW_USER_GIFT_ICONS)await pg.query("INSERT INTO cards(id,title,rarity,is_active,card_status,member_id) VALUES($1,$2,'ICON',1,'PUBLIC',1)",[c.id,c.name]);
  let fault = null;
  const client = { async query(input) {
    const sql = typeof input === 'string' ? input : input.text, values = typeof input === 'string' ? [] : input.values || [];
    if (fault && sql.includes(fault)) throw new Error('QA injected failure');
    const result = await pg.query(sql, values);
    return { ...result, rows: result.rows.map(row => Object.fromEntries(Object.entries(row).map(([key,value]) => [key, typeof value === 'bigint' ? Number(value) : value]))), rowCount: result.affectedRows ?? result.rows.length };
  } };
  const DB = new __postgresCompatTest.PostgresD1Database(client), env = { DB };
  const issue = (userId=1, extra={}) => issueNewUserGift(env, { userId, requestId: crypto.randomUUID(), reason: 'QA 신규 기프트', ...extra }, admin);
  const row = async (sql, args=[]) => (await pg.query(sql,args)).rows[0];
  return { pg, env, issue, row, open: (id=1)=>openNewUserGift(env,id), status:(id=1)=>newUserGiftStatus(env,id,admin), setFault(value){fault=value;}, close:()=>pg.close() };
}

test('14 days uses the real UTC signup timestamp, accepts exactly 336 hours and rejects one second over', () => {
  const now = '2026-09-09T10:00:00Z', user = {status:'ACTIVE',created_at:'2026-08-26 10:00:00'}, verification={provider:'PLAYDK',provider_user_id:'uuid',verified_at:'2026-09-09 09:00:00'};
  assert.equal(giftEligibility(user,verification,now).eligible,true);
  assert.equal(giftEligibility(user,verification,now).days,14);
  assert.equal(giftEligibility({...user,created_at:'2026-08-26 09:59:59'},verification,now).code,'EXPIRED');
  for(const created_at of ['', '2026-02-30 10:00:00','2026-09-09','2026-09-10T00:00:00Z']) assert.equal(giftEligibility({...user,created_at},verification,now).code,'JOIN_DATE_INVALID');
  assert(Number.isNaN(giftTimestamp('2026-02-30T10:00:00Z')));
  assert.equal(giftTimestamp('2026-09-09T19:00:00+09:00'),Date.parse(now));
  assert.equal(giftEligibility(user,null,now).code,'SECOND_VERIFICATION_REQUIRED');
  assert.equal(giftEligibility(user,{...verification,provider:'UNTRUSTED'},now).eligible,false);
  assert.equal(giftEligibility(user,{...verification,provider:'WAGO'},now).eligible,true);
});

test('CMS checks actual signup and verified status; request fields cannot alter reward contents',async()=>{
  const f=await fixture();try{
    const s=await f.status();assert.equal(s.canIssue,true);assert.equal(s.rewards.cards.length,5);assert.equal(s.rewards.magic.length,2);assert.equal(s.rewards.equipment.length,6);
    const granted=await f.issue(1,{coin:999999999999999,cardLevel:99,days:999});
    assert.equal(granted.rewards.coin,NEW_USER_GIFT_COIN);assert.deepEqual(granted.rewards.cardLevels,{SUPERSTAR:13,FUR:13,ZENITH:13});
    assert.deepEqual(granted.rewards.equipment.map(e=>e.name).sort(),['미스틱 슈트','미스틱 레깅스','미스틱 슈즈','미스틱 듀얼디스크','소버린 SKS','G-BODY'].sort());
    assert.equal(Number((await f.row('SELECT coin FROM users WHERE id=1')).coin),3000);
    assert.equal(Number((await f.row('SELECT quantity FROM cnine_user_inventory')).quantity),1);
    const state=await f.status();assert.equal(state.canIssue,false);assert.equal(state.canOpen,true);
    assert.equal(Number((await f.row('SELECT COUNT(*) n FROM admin_logs')).n),1);
    assert.equal(state.eligibility.code,'ALREADY_ISSUED');
  }finally{await f.close();}
});

test('whole box grants 1000 trillion, eight first-tier ICONs and the existing enhanced rewards atomically',async()=>{
  const f=await fixture();try{
    await f.pg.exec("INSERT INTO user_cards VALUES(1,'F1',2,17,6,NULL),(1,'F2',1,4,3,NULL),(1,'S1',1,13,4,NULL),(1,'S2',0,13,4,NULL); INSERT INTO user_magic_cards VALUES(1,1,2,9,NULL),(1,2,0,9,NULL)");
    await f.issue();const r=await f.open();
    assert.equal(r.coin,NEW_USER_GIFT_COIN);assert.equal(r.coinAfter,NEW_USER_GIFT_COIN+3000);assert.deepEqual(r.summary,{superstar:2,fur:2,zenith:1,icon:8,magic:2,equipment:6});
    assert.equal(Number((await f.row("SELECT breakthrough_level FROM user_cards WHERE card_id='F1'")).breakthrough_level),17);
    assert.equal(Number((await f.row("SELECT breakthrough_fail_count FROM user_cards WHERE card_id='F1'")).breakthrough_fail_count),6);
    assert.equal(Number((await f.row("SELECT quantity FROM user_cards WHERE card_id='F1'")).quantity),3);
    for(const cardId of ['F2','Z1','S1'])assert.equal(Number((await f.row('SELECT breakthrough_level FROM user_cards WHERE card_id=$1',[cardId])).breakthrough_level),13);
    assert.equal(Number((await f.row("SELECT breakthrough_fail_count FROM user_cards WHERE card_id='S1'")).breakthrough_fail_count),4);
    assert.equal(Number((await f.row("SELECT breakthrough_level FROM user_cards WHERE card_id='S2'")).breakthrough_level),13);
    assert.equal(Number((await f.row("SELECT breakthrough_fail_count FROM user_cards WHERE card_id='S2'")).breakthrough_fail_count),0);
    assert.equal(Number((await f.row("SELECT breakthrough_fail_count FROM user_cards WHERE card_id='F2'")).breakthrough_fail_count),0);
    assert.equal(Number((await f.row('SELECT enhancement_level FROM user_magic_cards WHERE magic_card_id=1')).enhancement_level),9);
    assert.equal(Number((await f.row('SELECT enhancement_level FROM user_magic_cards WHERE magic_card_id=2')).enhancement_level),9);
    assert.equal(Number((await f.row('SELECT COUNT(*) n FROM user_equipment_instances')).n),6);
    assert.equal(Number((await f.row('SELECT instance_id FROM user_equipment_loadout')).instance_id),77);
    assert.equal((await f.row('SELECT card_ids FROM decks')).card_ids,'old deck unchanged');
    assert.equal(Number((await f.row('SELECT change_amount FROM coin_logs')).change_amount),NEW_USER_GIFT_COIN);
    assert.equal((await f.row('SELECT status FROM new_user_gift_receipts_v1')).status,'OPENED');
    assert.equal((await f.status()).canOpen,false);
  }finally{await f.close();}
});

test('rapid duplicate issue/open requests and lost responses replay one persisted entitlement',async()=>{
  const f=await fixture();try{
    const issues=await Promise.all([f.issue(),f.issue(),f.issue()]);assert.equal(issues.filter(r=>!r.replayed).length,1);
    const opens=await Promise.all([f.open(),f.open(),f.open()]);assert.equal(opens.filter(r=>!r.replayed).length,1);
    assert.equal(Number((await f.row('SELECT COUNT(*) n FROM coin_logs')).n),1);
    assert.equal(Number((await f.row('SELECT COUNT(*) n FROM user_equipment_instances')).n),6);
    assert.equal(Number((await f.row('SELECT COUNT(*) n FROM admin_logs')).n),1);
    assert.equal((await f.issue()).replayed,true);
  }finally{await f.close();}
});

test('unverified, old, disabled and forged boxes cannot be issued/opened',async()=>{
  const f=await fixture();try{
    assert.equal((await f.status(2)).canIssue,false);await assert.rejects(f.issue(2),e=>e.code==='SECOND_VERIFICATION_REQUIRED');
    await f.pg.exec("UPDATE users SET created_at='2020-01-01 00:00:00' WHERE id=1");
    await assert.rejects(f.issue(),e=>e.code==='EXPIRED');
    await f.pg.exec("INSERT INTO cnine_user_inventory VALUES(2,'NEW_USER_GIFT_BOX',1,1,NULL)");
    await assert.rejects(f.open(2),e=>e.code==='NOT_ISSUED');
    await f.pg.exec("UPDATE users SET created_at=sqlite_now() WHERE id=1;UPDATE inventory_items SET is_active=0");
    await assert.rejects(f.issue(),e=>e.code==='GIFT_DISABLED');
    await ensureNewUserGift(f.env);assert.equal(Number((await f.row('SELECT is_active FROM inventory_items')).is_active),0);
    await ensureNewUserGift({DB:new __postgresCompatTest.PostgresD1Database(f.env.DB.client)});
    assert.equal(Number((await f.row('SELECT is_active FROM inventory_items')).is_active),0);
    assert.match((await f.row('SELECT description FROM inventory_items')).description,/1,000조.*슈퍼스타 전체 각 1장 \+13.*이예준 관련 FUR \+15.*미스틱 장비 4종.*소버린 SKS.*G바디.*최고 강화 \+9/);
    assert.equal(Number((await f.row('SELECT COUNT(*) n FROM new_user_gift_receipts_v1')).n),0);
  }finally{await f.close();}
});

test('verification unlink/account deletion/relink cannot reset once-only identity entitlement',async()=>{
  const f=await fixture();try{
    await f.issue();await f.pg.exec('DELETE FROM user_second_verifications WHERE user_id=1');
    await assert.rejects(f.open(),e=>e.code==='SECOND_VERIFICATION_REQUIRED');
    await f.pg.exec("INSERT INTO user_second_verifications VALUES(2,'PLAYDK','uuid-1',sqlite_now()); DELETE FROM users WHERE id=1");
    assert.equal((await f.status(2)).eligibility.code,'IDENTITY_ALREADY_ISSUED');
    await assert.rejects(f.issue(2),e=>e.code==='IDENTITY_ALREADY_ISSUED');
    assert.equal(Number((await f.row('SELECT COUNT(*) n FROM new_user_gift_receipts_v1')).n),1);
  }finally{await f.close();}
});

test('issued box is not silently expired after day 7; new catalog additions do not change its snapshot',async()=>{
  const f=await fixture();try{
    await f.issue();await f.pg.exec("UPDATE users SET created_at='2020-01-01 00:00:00' WHERE id=1; INSERT INTO magic_cards VALUES(4,'M4','후속 신규',1)");
    const r=await f.open();assert.equal(r.summary.magic,2);
  }finally{await f.close();}
});

async function makeLegacyReceipt(f) {
  const {rewards}=await f.issue();
  const legacy={version:1,coin:10000000000,cardLevel:10,magicLevel:5,
    cards:rewards.cards.filter(c=>c.grade!=='SUPERSTAR').map(({level,...c})=>c),magic:rewards.magic,
    equipment:['EQ_1785961398598','EQ_1785961420255','EQ_1785961440314','EQ_1786908918550','EQ_1785961300455'].map((code,i)=>({id:101+i,code,name:'이전 장비'}))};
  const manifest=JSON.stringify(legacy),hash=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(manifest))).toString('hex');
  await f.pg.query('UPDATE new_user_gift_receipts_v1 SET manifest_json=$1,manifest_hash=$2',[manifest,hash]);
  return {legacy,manifest,hash};
}

async function makeV2Receipt(f) {
  const row=await f.row('SELECT * FROM new_user_gift_receipts_v1 WHERE user_id=1'),current=JSON.parse(row.manifest_json);
  const levels={SUPERSTAR:11,FUR:13,ZENITH:13};
  const previous={...current,version:2,coin:10000000000,cardLevels:levels,magicLevel:5,
    cards:current.cards.map(({memberId,...c})=>({...c,level:levels[c.grade]})),equipment:current.equipment.filter(e=>e.code!=='BATTLE_SUIT_03')};
  const manifest=JSON.stringify(previous),hash=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(manifest))).toString('hex');
  await f.pg.query('UPDATE new_user_gift_receipts_v1 SET manifest_json=$1,manifest_hash=$2 WHERE user_id=1',[manifest,hash]);
  return {previous,manifest,hash};
}

async function makeV3Receipt(f,userId=1) {
  const row=await f.row('SELECT * FROM new_user_gift_receipts_v1 WHERE user_id=$1',[userId]),current=JSON.parse(row.manifest_json);
  const previous={...current,version:3,equipment:current.equipment.filter(e=>e.code!=='BATTLE_SUIT_03')};
  const manifest=JSON.stringify(previous),hash=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(manifest))).toString('hex');
  await f.pg.query('UPDATE new_user_gift_receipts_v1 SET manifest_json=$1,manifest_hash=$2 WHERE user_id=$3',[manifest,hash,userId]);
  return {previous,manifest,hash};
}

test('V3 upgrade adds exactly one G-BODY while preserving every other snapshotted reward and message identity',async()=>{
  const f=await autoFixture();try{
    await f.verify();const old=await makeV3Receipt(f);
    await f.pg.exec("INSERT INTO magic_cards VALUES(4,'M4','후속 신규',1); INSERT INTO cards(id,title,rarity,is_active,card_status,member_id) VALUES('S3','추가 카드','SUPERSTAR',1,'PUBLIC',1)");
    const status=await f.status(),next=status.rewards;assert.equal(next.version,4);assert.equal(next.previousManifestHash,old.hash);
    for(const key of ['coin','cardLevels','magicLevel','cards','magic','delivery','messageId','rewardId'])assert.deepEqual(next[key],old.previous[key]);
    assert.deepEqual(next.equipment.filter(e=>e.code!=='BATTLE_SUIT_03'),old.previous.equipment);assert.equal(next.equipment.filter(e=>e.code==='BATTLE_SUIT_03').length,1);
    assert.equal(status.pendingMessageId,old.previous.messageId);assert.equal((await f.claim()).credited,true);
    const opened=await f.open();assert.equal(opened.summary.equipment,6);assert.equal(opened.summary.magic,2);assert.equal(opened.summary.superstar,2);
    assert.equal((await f.open()).replayed,true);assert.equal((await f.claim()).duplicate,true);
    assert.equal(Number((await f.row("SELECT COUNT(*) n FROM user_equipment_instances i JOIN character_equipment_items e ON e.id=i.equipment_id WHERE e.code='BATTLE_SUIT_03'")).n),1);
    assert.equal(Number((await f.row('SELECT instance_id FROM user_equipment_loadout')).instance_id),77);
  }finally{await f.close();}
});

test('missing or zero-row G-BODY alone rolls back the entire box and V3 conversion, then retry credits it once',async()=>{
  const f=await fixture();try{
    await f.issue();const old=await makeV3Receipt(f);
    await f.pg.exec("UPDATE character_equipment_items SET is_public=0 WHERE code='BATTLE_SUIT_03'");
    await assert.rejects(f.open(),e=>e.code==='EQUIPMENT_INVALID');
    await f.pg.exec("UPDATE character_equipment_items SET is_public=1 WHERE code='BATTLE_SUIT_03'; CREATE FUNCTION qa_skip_gbody() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN IF NEW.equipment_id=(SELECT id FROM character_equipment_items WHERE code='BATTLE_SUIT_03') THEN RETURN NULL; END IF; RETURN NEW; END;$$; CREATE TRIGGER qa_skip_gbody BEFORE INSERT ON user_equipment_instances FOR EACH ROW EXECUTE FUNCTION qa_skip_gbody()");
    await assert.rejects(f.open(),e=>e.code==='PARTIAL_GRANT');
    assert.equal((await f.row('SELECT manifest_hash FROM new_user_gift_receipts_v1')).manifest_hash,old.hash);
    assert.equal(Number((await f.row('SELECT coin FROM users WHERE id=1')).coin),3000);assert.equal(Number((await f.row('SELECT quantity FROM cnine_user_inventory')).quantity),1);
    for(const table of ['user_cards','user_magic_cards','user_equipment_instances','coin_logs'])assert.equal(Number((await f.row(`SELECT COUNT(*) n FROM ${table}`)).n),0);
    await f.pg.exec('DROP TRIGGER qa_skip_gbody ON user_equipment_instances');
    const opened=await f.open();assert.equal(opened.summary.equipment,6);assert.equal((await f.open()).replayed,true);
    assert.equal(Number((await f.row("SELECT COUNT(*) n FROM user_equipment_instances i JOIN character_equipment_items e ON e.id=i.equipment_id WHERE e.code='BATTLE_SUIT_03'")).n),1);
  }finally{await f.close();}
});

test('V4 bulk upgrade changes unopened V3 only, archives the original receipt and is atomic and idempotent',async()=>{
  const f=await fixture();try{
    await f.issue();const old=await makeV3Receipt(f),before=await f.row('SELECT * FROM new_user_gift_receipts_v1');
    const run=dryRun=>refreshGBodyGiftContents(f.env.DB.client,{actorId:99,dryRun});
    assert.equal((await run(true)).updated,1);assert.deepEqual(await f.row('SELECT * FROM new_user_gift_receipts_v1'),before);
    f.setFault('INSERT INTO admin_logs');await assert.rejects(run(false),/injected/);f.setFault(null);assert.deepEqual(await f.row('SELECT * FROM new_user_gift_receipts_v1'),before);
    const result=await run(false);assert.equal(result.updated,1);assert.equal(result.changes[0].beforeHash,old.hash);assert.deepEqual(result.beforeReceipts,[before]);
    assert.equal(result.equipmentGranted,0);assert.equal(Number((await f.row('SELECT quantity FROM cnine_user_inventory')).quantity),1);assert.equal(Number((await f.row('SELECT COUNT(*) n FROM user_equipment_instances')).n),0);
    const next=await f.row('SELECT * FROM new_user_gift_receipts_v1');assert.equal((await run(false)).replayed,true);assert.deepEqual(await f.row('SELECT * FROM new_user_gift_receipts_v1'),next);
    assert(await f.row('SELECT value FROM app_meta WHERE key=$1',[GBODY_OP]));
  }finally{await f.close();}
  const f2=await fixture();try{
    await f2.issue();const old=await makeV3Receipt(f2),historical={ok:true,replayed:false,coin:old.previous.coin,rewards:old.previous};
    await f2.pg.query("UPDATE new_user_gift_receipts_v1 SET status='OPENED',result_json=$1",[JSON.stringify(historical)]);
    const before=await f2.row('SELECT * FROM new_user_gift_receipts_v1');assert.equal((await refreshGBodyGiftContents(f2.env.DB.client,{actorId:99,dryRun:false})).updated,0);
    assert.deepEqual(await f2.open(),{...historical,replayed:true});assert.deepEqual(await f2.row('SELECT * FROM new_user_gift_receipts_v1'),before);
    assert.equal((await f2.status()).rewards.equipment.length,5);
  }finally{await f2.close();}
});

test('every public Iyejun FUR uses +15 by member identity, while same-title other-member and future cards stay scoped',async()=>{
  const f=await fixture();try{
    await f.pg.exec("INSERT INTO cards(id,title,rarity,is_active,card_status,member_id) VALUES('IY2','아이젠 족스케','FUR',1,'PUBLIC',111),('IY3','치타구','FUR',1,'PUBLIC',111),('IYH','비공개 이예준','FUR',1,'PRIVATE',111)");
    const issued=await f.issue();
    assert.deepEqual(issued.rewards.cards.filter(c=>c.grade==='FUR'&&c.level===15).map(c=>c.id).sort(),['F1','IY2','IY3']);
    assert.equal(issued.rewards.cards.find(c=>c.id==='F2').level,13);assert.ok(!issued.rewards.cards.some(c=>c.id==='IYH'));
    assert.equal(issued.rewards.magicLevel,defaultMagicSettings().enhancement.maxLevel);
    assert.equal(NEW_USER_GIFT_MAGIC_LEVEL,9);
    const result=await f.open();
    assert.equal(result.cards.find(c=>c.card_id==='F1').breakthrough_level,15);
    assert.equal(result.cards.find(c=>c.card_id==='IY2').breakthrough_level,15);
    assert.equal(result.cards.find(c=>c.card_id==='IY3').breakthrough_level,15);
    assert.equal(result.cards.find(c=>c.card_id==='F2').breakthrough_level,13);
  }finally{await f.close();}
});

test('unclaimed V2 message keeps its identifiers through upgrade, claims once, and opens V4',async()=>{
  const f=await autoFixture();try{
    await f.verify();const before=await makeV2Receipt(f);
    const status=await f.status();
    assert.equal(status.rewards.version,4);assert.equal(status.rewards.previousManifestHash,before.hash);
    assert.equal(status.pendingMessageId,before.previous.messageId);assert.equal(status.rewards.rewardId,before.previous.rewardId);
    assert.equal(status.rewards.delivery,'MESSAGE');assert.equal(status.canOpen,false);
    assert.equal((await f.claim()).credited,true);assert.equal((await f.claim()).duplicate,true);
    const result=await f.open();assert.equal(result.coin,NEW_USER_GIFT_COIN);assert.equal(result.rewards.magicLevel,9);
    assert.equal(result.cards.find(c=>c.card_id==='F1').breakthrough_level,15);
    assert.equal((await f.open()).replayed,true);
  }finally{await f.close();}
});

test('V2 migration rejects changed hash and rolls back conversion when opening fails',async()=>{
  const f=await fixture();try{
    await f.issue();const old=await makeV2Receipt(f);
    await f.pg.exec("UPDATE new_user_gift_receipts_v1 SET manifest_hash='bad'");await assert.rejects(f.status(),e=>e.code==='RECEIPT_INVALID');
    await f.pg.query('UPDATE new_user_gift_receipts_v1 SET manifest_hash=$1',[old.hash]);
    f.setFault('INSERT INTO coin_logs');await assert.rejects(f.open(),/injected/);f.setFault(null);
    assert.equal((await f.row('SELECT manifest_hash FROM new_user_gift_receipts_v1')).manifest_hash,old.hash);
    assert.equal(Number((await f.row('SELECT coin FROM users WHERE id=1')).coin),3000);
    assert.equal(Number((await f.row('SELECT quantity FROM cnine_user_inventory')).quantity),1);
    assert.equal(Number((await f.row('SELECT COUNT(*) n FROM user_cards')).n),0);
  }finally{await f.close();}
});

test('bulk V2 upgrade dry run, audit failure and apply are atomic; replay preserves later operator settings',async()=>{
  const f=await fixture();try{
    await f.issue();const old=await makeV2Receipt(f);
    await f.pg.exec("UPDATE inventory_items SET is_active=0,description='prior description' WHERE code='NEW_USER_GIFT_BOX'");
    const run=dryRun=>refreshNewUserGiftContents(f.env.DB.client,{actorId:99,dryRun});
    const before=await f.row('SELECT * FROM new_user_gift_receipts_v1');
    assert.equal((await run(true)).updated,1);assert.deepEqual(await f.row('SELECT * FROM new_user_gift_receipts_v1'),before);
    assert.equal((await f.row('SELECT description FROM inventory_items')).description,'prior description');
    assert.equal(Number((await f.row('SELECT COUNT(*) n FROM app_meta')).n),0);
    f.setFault('INSERT INTO admin_logs');await assert.rejects(run(false),/injected/);f.setFault(null);
    assert.deepEqual(await f.row('SELECT * FROM new_user_gift_receipts_v1'),before);
    const applied=await run(false);assert.equal(applied.updated,1);assert.equal(applied.changes[0].beforeHash,old.hash);
    assert.equal(applied.active,0);assert.equal((await f.row('SELECT status FROM new_user_gift_receipts_v1')).status,'ISSUED');
    assert.equal(Number((await f.row('SELECT coin FROM users WHERE id=1')).coin),3000);assert.equal(Number((await f.row('SELECT quantity FROM cnine_user_inventory')).quantity),1);
    for(const table of ['user_cards','user_magic_cards','user_equipment_instances','coin_logs'])assert.equal(Number((await f.row(`SELECT COUNT(*) n FROM ${table}`)).n),0);
    assert.ok(await f.row('SELECT value FROM app_meta WHERE key=$1',[NEW_USER_GIFT_UPDATE_KEY]));
    await f.pg.exec("UPDATE inventory_items SET description='later operator copy'");
    const replay=await run(false);assert.equal(replay.replayed,true);assert.equal(replay.auditId,applied.auditId);
    assert.equal((await f.row('SELECT description FROM inventory_items')).description,'later operator copy');
  }finally{await f.close();}
});

test('completed V2 results and their historical 100-eok reward stay immutable',async()=>{
  const f=await fixture();try{
    await f.issue();const old=await makeV2Receipt(f),historical={ok:true,replayed:false,coin:10000000000,rewards:old.previous};
    await f.pg.query("UPDATE new_user_gift_receipts_v1 SET status='OPENED',result_json=$1",[JSON.stringify(historical)]);
    const before=await f.row('SELECT * FROM new_user_gift_receipts_v1');
    assert.equal((await refreshNewUserGiftContents(f.env.DB.client,{actorId:99,dryRun:false})).updated,0);
    assert.equal((await f.status()).rewards.version,2);assert.deepEqual(await f.open(),{...historical,replayed:true});
    assert.deepEqual(await f.row('SELECT * FROM new_user_gift_receipts_v1'),before);
  }finally{await f.close();}
});

test('unopened legacy box upgrades once, snapshots new contents and replays without duplicate grants',async()=>{
  const f=await fixture();try{
    const old=await makeLegacyReceipt(f);
    assert.equal((await refreshNewUserGiftContents(f.env.DB.client,{actorId:99,dryRun:false})).updated,1);
    assert.equal((await refreshNewUserGiftContents(f.env.DB.client,{actorId:99,dryRun:false})).replayed,true);
    const status=await f.status();
    assert.equal(status.rewards.version,4);assert.equal(status.rewards.previousManifestHash,old.hash);
    assert.equal(status.rewards.cards.length,5);assert.equal(status.canOpen,true);
    const upgraded=await f.row('SELECT manifest_json,manifest_hash,issued_at,request_id FROM new_user_gift_receipts_v1');
    await f.pg.exec("INSERT INTO cards(id,title,rarity,is_active,card_status,member_id) VALUES('S3','나중 추가','SUPERSTAR',1,'PUBLIC',1)");
    assert.equal((await f.issue()).rewards.cards.length,5);
    const r=await f.open();assert.equal(r.summary.superstar,2);
    assert.deepEqual(await f.row('SELECT manifest_json,manifest_hash,issued_at,request_id FROM new_user_gift_receipts_v1'),upgraded);
    assert.equal((await f.open()).replayed,true);
    assert.equal(Number((await f.row('SELECT COUNT(*) n FROM user_equipment_instances')).n),6);
  }finally{await f.close();}
});

test('direct legacy opening rolls back contents upgrade on failure; completed old boxes stay unchanged',async()=>{
  const f=await fixture();try{
    const old=await makeLegacyReceipt(f);
    f.setFault('INSERT INTO coin_logs');await assert.rejects(f.open());f.setFault(null);
    assert.equal((await f.row('SELECT manifest_hash FROM new_user_gift_receipts_v1')).manifest_hash,old.hash);
    assert.equal(Number((await f.row('SELECT quantity FROM cnine_user_inventory')).quantity),1);
    assert.equal(Number((await f.row('SELECT COUNT(*) n FROM user_cards')).n),0);
    const historical={ok:true,replayed:false,coin:NEW_USER_GIFT_COIN,rewards:old.legacy};
    await f.pg.query("UPDATE new_user_gift_receipts_v1 SET status='OPENED',result_json=$1",[JSON.stringify(historical)]);
    assert.equal((await f.status()).rewards.version,1);
    assert.equal((await f.issue()).rewards.version,1);
    assert.deepEqual(await f.open(),{...historical,replayed:true});
    assert.equal((await f.row('SELECT manifest_hash FROM new_user_gift_receipts_v1')).manifest_hash,old.hash);
  }finally{await f.close();}
});

test('missing superstar catalog and tampered legacy receipts cannot be silently upgraded',async()=>{
  const f=await fixture();try{
    await makeLegacyReceipt(f);
    await f.pg.exec("UPDATE cards SET is_active=0 WHERE rarity='SUPERSTAR'");
    await assert.rejects(f.status(),e=>e.code==='CATALOG_INVALID');
    await f.pg.exec("UPDATE cards SET is_active=1 WHERE rarity='SUPERSTAR'; UPDATE new_user_gift_receipts_v1 SET manifest_hash='invalid'");
    await assert.rejects(f.status(),e=>e.code==='RECEIPT_INVALID');
    assert.equal(Number((await f.row('SELECT quantity FROM cnine_user_inventory')).quantity),1);
  }finally{await f.close();}
});

test('shared player/CMS reward view matches the issued manifest including historical +10 boxes',()=>{
  const context={window:{}};runInNewContext(readFileSync(new URL('../js/new-user-gift-v2075.js',import.meta.url),'utf8'),context);
  const rewardsHtml=context.window.NewUserGiftV2075.rewardsHtml;
  const cards=[{grade:'SUPERSTAR',title:'별',level:11},{grade:'FUR',title:'불',level:13},{grade:'ZENITH',title:'빛',level:13}];
  const html=rewardsHtml({version:2,coin:NEW_USER_GIFT_COIN,cardLevels:{SUPERSTAR:11,FUR:13,ZENITH:13},magicLevel:5,cards,magic:[{name:'마법'}],equipment:NEW_USER_GIFT_EQUIPMENT.filter(e=>e.code!=='BATTLE_SUIT_03')});
  assert.match(html,/슈퍼스타 전체 1종.*각 1장 · \+11/);assert.match(html,/제니스 전체 1종.*각 1장 · \+13/);
  assert.match(html,/미스틱 장비 4종 \+ 소버린 SKS/);assert.match(html,/\[FUR\] 불 \+13/);assert.doesNotMatch(html,/\+10|프라임|M200/);
  const old=rewardsHtml({version:1,coin:NEW_USER_GIFT_COIN,cardLevel:10,magicLevel:5,cards:cards.slice(1).map(({level,...c})=>c),magic:[],equipment:[]});
  assert.match(old,/프라임 방어구 4종 \+ M200/);assert.match(old,/\[FUR\] 불 \+10/);assert.doesNotMatch(old,/슈퍼스타|undefined/);
  const latest=rewardsHtml({version:4,coin:300000000000,cardLevels:{SUPERSTAR:13,FUR:13,ZENITH:13},magicLevel:9,
    cards:[{grade:'SUPERSTAR',title:'별',level:13},{grade:'FUR',title:'철구',level:15,memberId:111},{grade:'FUR',title:'다른 FUR',level:13,memberId:1},{grade:'ZENITH',title:'빛',level:13}],magic:[{name:'마법'}],equipment:NEW_USER_GIFT_EQUIPMENT});
  assert.match(latest,/G바디/); assert.match(latest,/3,000억/);assert.match(latest,/슈퍼스타 전체 1종.*각 1장 · \+13/);
  assert.match(latest,/이예준 FUR 1종.*각 1장 · \+15/);assert.match(latest,/그 외 FUR 1종.*각 1장 · \+13/);assert.match(latest,/마법카드 전체 1종.*각 1장 · \+9/);
});

test('missing/private/retired reward, depleted limited stock and corrupt manifest fail without consumption',async()=>{
  for(const mutation of ["UPDATE character_equipment_items SET is_public=0 WHERE id=1", "UPDATE cards SET is_active=0 WHERE id='F1'", "UPDATE magic_cards SET is_active=0 WHERE id=1", "UPDATE cards SET limited_total=0 WHERE id='F1'", "UPDATE new_user_gift_receipts_v1 SET manifest_json='{}'"]){
    const f=await fixture();try{
      await f.issue();await f.pg.exec(mutation);await assert.rejects(f.open());
      assert.equal(Number((await f.row('SELECT coin FROM users WHERE id=1')).coin),3000);
      assert.equal(Number((await f.row('SELECT quantity FROM cnine_user_inventory')).quantity),1);
      assert.equal((await f.row('SELECT status FROM new_user_gift_receipts_v1')).status,'ISSUED');
      for(const table of ['user_cards','user_magic_cards','user_equipment_instances','coin_logs'])assert.equal(Number((await f.row(`SELECT COUNT(*) n FROM ${table}`)).n),0);
    }finally{await f.close();}
  }
});

test('audit failures, zero-row equipment grants and final receipt failures roll back every write',async()=>{
  for(const fault of ['INSERT INTO admin_logs','INSERT INTO coin_logs',"SET status='OPENED'",'zero-equipment']){
    const f=await fixture();try{
      if(fault==='INSERT INTO admin_logs'){
        f.setFault(fault);await assert.rejects(f.issue());
        assert.equal(Number((await f.row('SELECT COUNT(*) n FROM new_user_gift_receipts_v1')).n),0);
        assert.equal(Number((await f.row('SELECT COUNT(*) n FROM cnine_user_inventory')).n),0);
      }else{
        await f.issue();
        if(fault==='zero-equipment')await f.pg.exec('CREATE FUNCTION qa_drop_instance() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN RETURN NULL; END;$$; CREATE TRIGGER qa_drop BEFORE INSERT ON user_equipment_instances FOR EACH ROW EXECUTE FUNCTION qa_drop_instance()');
        else f.setFault(fault);
        await assert.rejects(f.open());
        assert.equal(Number((await f.row('SELECT quantity FROM cnine_user_inventory')).quantity),1);
        assert.equal((await f.row('SELECT status FROM new_user_gift_receipts_v1')).status,'ISSUED');
        for(const table of ['user_cards','user_magic_cards','user_equipment_instances','coin_logs'])assert.equal(Number((await f.row(`SELECT COUNT(*) n FROM ${table}`)).n),0);
      }
      assert.equal(Number((await f.row('SELECT coin FROM users WHERE id=1')).coin),3000);
    }finally{await f.close();}
  }
});

test('route permissions block anonymous/users before schema work and reject unsupported methods',async()=>{
  const request=new Request('https://qa.test/api/admin/users/new-user-gift?userId=1');
  const denied=await handleNewUserGift({path:'admin/users/new-user-gift',request,env:{},deps:{requirePermission:async()=>null,json:(body,status)=>({body,status})}});
  assert.equal(denied.status,403);
  const f=await fixture();try{
    const deps={authenticate:async()=>({id:1}),requirePermission:async()=>admin,json:(body,status=200)=>({body,status}),readBody:r=>r.json(),ensureSecondVerificationFoundation:async()=>{}};
    const status=await handleNewUserGift({path:'admin/users/new-user-gift',request,env:f.env,deps});assert.equal(status.status,200);assert.equal(status.body.canIssue,true);
    const wrong=await handleNewUserGift({path:'new-user-gift/open',request,env:f.env,deps});assert.equal(wrong.status,405);
  }finally{await f.close();}
});

test('client/CMS integrations load versioned assets and generic inventory grant cannot bypass the dedicated route',()=>{
  const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
  assert.match(read('index.html'),/js\/new-user-gift-v2075\.js\?v=20261116-gift-icons-coin1000t-v1/);
  assert.match(read('admin/index.html'),/\.\.\/js\/new-user-gift-v2075\.js\?v=20261116-gift-icons-coin1000t-v1/);
  assert.match(read('js/app.js'),/itemCode==='NEW_USER_GIFT_BOX'.*NewUserGiftV2075.open/);
  assert.match(read('functions/api/[[path]].js'),/if\(itemCode===NEW_USER_GIFT_CODE\)return json/);
  assert.match(read('admin/new-user-gift-v2075.js'),/USER|userDialog/);
  assert.match(read('js/new-user-gift-v2075.js'),/new-user-gift\/open/);
});

test('new-user gift opens at 10경 plus one with exact balance and no duplicate',async()=>{
 const f=await fixture();try{
  await f.issue();await f.pg.exec('UPDATE users SET coin=100000000000000001 WHERE id=1');
  const first=await f.open();assert.equal(String(first.coinAfter),(100000000000000001n+BigInt(NEW_USER_GIFT_COIN)).toString());
  await f.open();assert.equal(Number((await f.row('SELECT COUNT(*) n FROM coin_logs')).n),1);
 }finally{await f.close();}
});
