import {readCommittedAssetSync} from './helpers/sparse-media-fixture.mjs';
const sharpCommittedAsset=(input,...options)=>sharp(typeof input==='string'||input instanceof URL?readCommittedAssetSync(input):input,...options);
import test from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { __postgresCompatTest } from '../functions/_postgres_d1_compat.js';
import { handlePlayerCard, TROPHY_CATALOG } from '../functions/_player_card.js';
import {readDuoHonors} from '../functions/_ranked_duo_seasons.js';
import {readTrophyHonors} from '../functions/_trophy_honors.js';
import {parseTrophyManualGrants,trophyManualGrantsKey} from '../functions/_trophy_manual_grants.js';
import {grantPinkAllTrophies,OPERATION_KEY} from '../scripts/ops/pink-all-trophies-20261014.mjs';
import {readCollectionBonuses} from '../functions/_collection_bonuses.js';
import {emptyTrophyBonuses,TROPHY_BONUSES_KEY} from '../shared/trophy-bonuses-v1.mjs';
import { championsSchema } from '../functions/_clan_champions.js';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import sharp from 'sharp';

async function fixture() {
  const pg = new PGlite();
  await pg.exec(`
    CREATE FUNCTION sqlite_now() RETURNS text LANGUAGE SQL STABLE AS $$SELECT to_char(timezone('UTC',CURRENT_TIMESTAMP),'YYYY-MM-DD HH24:MI:SS')$$;
    CREATE FUNCTION sqlite_datetime(text) RETURNS text LANGUAGE SQL STABLE AS $$SELECT CASE WHEN $1='now' THEN sqlite_now() ELSE to_char(timezone('UTC',$1::timestamptz),'YYYY-MM-DD HH24:MI:SS') END$$;
    CREATE TABLE users(id bigint PRIMARY KEY,nickname text,status text,role text,banned_until text,coin bigint,password_hash text);
    INSERT INTO users VALUES(1,'OWNER','ACTIVE','OWNER',NULL,999,'secret'),(2,'기록유저','ACTIVE','USER',NULL,555,'secret'),(3,'다른유저','ACTIVE','USER',NULL,666,'secret'),(4,'정지유저','ACTIVE','USER','2099-01-01',777,'secret');
    CREATE TABLE pvp_profiles(user_id bigint,season_score int,wins int,losses int);
    CREATE TABLE app_meta(key text PRIMARY KEY,value text);
    CREATE TABLE user_mercenary_cards_v1(user_id bigint,mercenary_code text,total_copies int,first_obtained_at text);
    CREATE TABLE ranked_duo_trophies_v2(season_id text,user_id bigint,acquired_at text,PRIMARY KEY(season_id,user_id));
    INSERT INTO pvp_profiles VALUES(1,99999,999,0),(2,100,10,3),(3,100,9,2),(4,99998,998,0);
    CREATE TABLE pvp_season_settlements(id bigint PRIMARY KEY,season_key text,season_name text,status text,started_at text,completed_at text);
    CREATE TABLE pvp_season_settlement_ranks(settlement_id bigint,user_id bigint,final_rank int,tier_id text,tier_name text,season_score int,wins int,losses int);
    INSERT INTO pvp_season_settlements VALUES(1,'s1','시즌 1','COMPLETED','2026-07-01','2026-07-05'),(2,'s2','시즌 2','COMPLETED','2026-07-06','2026-07-10'),(3,'s3','시즌 3','COMPLETED','2026-07-11','2026-07-15');
    INSERT INTO pvp_season_settlement_ranks VALUES(1,2,3,'challenger','챌린저',3000,10,2),(2,2,1,'challenger','챌린저',3200,11,1),(3,2,10,'challenger','챌린저',2900,8,4);
    CREATE TABLE clan_seasons(id bigint,season_no int,phase text);
    INSERT INTO clan_seasons VALUES(1,1,'COMPLETE'),(2,2,'COMPLETE'),(3,3,'COMPLETE'),(4,4,'ACTIVE');
    CREATE TABLE clan_organizations(id bigint,name text,mark_key text,is_active int);
    INSERT INTO clan_organizations VALUES(8,'이전클랜','SHIELD',1),(9,'현재클랜','SHIELD',1);
    CREATE TABLE clan_members(season_id bigint,clan_id bigint,user_id bigint,member_role text,joined_at text);
    INSERT INTO clan_members VALUES(1,8,2,'MEMBER','2026-07-01'),(2,8,2,'MEMBER','2026-07-01'),(3,8,2,'MEMBER','2026-07-01'),(4,9,2,'MEMBER','2026-09-01'),(4,8,3,'MEMBER','2026-09-01');
    CREATE TABLE clan_season_settlements(season_id bigint,champion_clan_id bigint,status text,reward_status text,completed_at text);
    INSERT INTO clan_season_settlements VALUES(1,8,'COMPLETED','PAID','2026-08-01'),(2,8,'COMPLETED','DISABLED_TEST','2026-08-02'),(3,8,'PROCESSING','PAID',NULL);
    CREATE TABLE organization_rounds_v1(id text PRIMARY KEY,scope text,phase text,created_at bigint);
    CREATE TABLE organization_members_v1(round_id text,user_id bigint,organization_id int,PRIMARY KEY(round_id,user_id));
    CREATE TABLE organization_faction_state_v1(round_id text PRIMARY KEY,state_json text);
    INSERT INTO organization_rounds_v1 VALUES('live','LIVE','ASSIGNED',100);
    INSERT INTO organization_members_v1 VALUES('live',2,6);
    CREATE TABLE avatar_user_loadout_v1(user_id bigint,avatar_code text);
    CREATE TABLE avatar_user_ownership_v1(user_id bigint,avatar_code text,expires_at text);
    CREATE TABLE avatar_catalog_v1(code text,name text,lobby_image text,is_active int,is_public int);
    INSERT INTO avatar_user_loadout_v1 VALUES(2,'A'); INSERT INTO avatar_user_ownership_v1 VALUES(2,'A',NULL);
    INSERT INTO avatar_catalog_v1 VALUES('A','아바타','/assets/test.png',1,1);
    CREATE TABLE user_title_loadout(user_id bigint,title_id bigint);
    CREATE TABLE user_character_titles(user_id bigint,title_id bigint,expires_at text);
    CREATE TABLE character_titles(id bigint,name text,badge_text text,style_preset text,is_active int,is_public int);
    INSERT INTO user_title_loadout VALUES(2,1);INSERT INTO user_character_titles VALUES(2,1,NULL);INSERT INTO character_titles VALUES(1,'칭호','챌린저★★★★','challenger',1,1);
  `);
  await pg.exec(championsSchema(true).join(';'));
  const sql = [];
  const db = new __postgresCompatTest.PostgresD1Database({ async query(input) {
    const text = typeof input === 'string' ? input : input.text;
    sql.push(text); const r = await pg.query(text, typeof input === 'string' ? [] : input.values || []);
    return { ...r, rowCount: r.affectedRows ?? r.rows.length };
  } });
  const settings = { seasonName: '시즌 4', startsAt: '2026-07-16T00:00:00Z', endsAt: '2099-01-01T00:00:00Z' };
  const call = (query = 'userId=2', options = {}) => handlePlayerCard({ path: options.path || 'player-card', request: new Request('https://game.test/api/player-card?' + query, { method: options.method || 'GET' }), env: { DB: db }, now: Date.parse('2026-09-06T11:00:00Z'), deps: {
    authenticate: async () => options.anonymous ? null : { id: 1 }, json: (body, status = 200) => ({ body, status }), pvpSettings: async () => settings, pvpSeasonKey: () => 's4',readDuoHonors,
    resolvePvpTier: (score, _, rank) => rank >= 1 && rank <= 20 ? { id: 'challenger', name: '챌린저', color: '#79c8ef' } : { id: 'bronze', name: '브론즈' }
  } });
  return { pg, db, sql, call, settings, close: () => pg.close() };
}
const trophy = (r, code) => r.body.trophies.find(t => t.code === code);

test('CNINE VIP is shared by the public card and honor service, accepts dealer identity and never writes on viewing',async()=>{
 const f=await fixture();try{
  const codes=['SANTA_HIHEEYA','SANTA_BONGSOON','SANTA_JOEUN','SANTA_SUDAENG'];
  assert.equal(trophy(await f.call(),'CNINE_VIP').owned,false);
  for(const code of codes.slice(0,3))await f.pg.query('INSERT INTO avatar_user_ownership_v1 VALUES(2,$1,NULL)',[code]);
  const partial=trophy(await f.call(),'CNINE_VIP');assert.deepEqual([partial.count,partial.progress,partial.goal],[0,3,4]);
  await f.pg.query('INSERT INTO avatar_user_ownership_v1 VALUES(2,$1,NULL)',[codes[3]]);
  await f.pg.query("INSERT INTO avatar_catalog_v1 VALUES($1,'딜러 남수댕','/dealer.webp',0,0)",[codes[3]]);
  f.sql.length=0;const result=await f.call(),vip=trophy(result,'CNINE_VIP'),honors=await readTrophyHonors({DB:f.db},2);assert.equal(result.status,200);assert.deepEqual([vip.count,vip.progress,vip.goal,vip.owned],[1,4,4,true]);assert.equal(vip.name,'씨나인 VIP');assert.equal(vip.art,'/assets/ui/player-card/cnine-vip-20261118/cnine-vip-v2.webp');assert.equal(honors.CNINE_VIP.count,1);assert(f.sql.every(sql=>/^\s*(SELECT|WITH|BEGIN|COMMIT)\b/i.test(sql)));assert.equal(trophy(await f.call('userId=3'),'CNINE_VIP').owned,false);
  await f.pg.query("UPDATE avatar_user_ownership_v1 SET expires_at='2000-01-01' WHERE user_id=2 AND avatar_code=$1",[codes[3]]);assert.equal(trophy(await f.call(),'CNINE_VIP').owned,false);
  await f.pg.query("INSERT INTO avatar_user_ownership_v1 VALUES(2,'SANTA_DIIM',NULL)");
  const withDiim=trophy(await f.call(),'CNINE_VIP');
  assert.deepEqual([withDiim.owned,withDiim.progress,withDiim.goal],[true,4,4]);
  assert.match(withDiim.rule,/산타걸 디임/);
  assert.equal((await readTrophyHonors({DB:f.db},2)).CNINE_VIP.count,1);
 }finally{await f.close();}
});

async function grantFixture(){
 const f=await fixture();
 await f.pg.exec("UPDATE users SET nickname='핑크빛유두' WHERE id=1; CREATE TABLE admin_logs(id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,admin_id BIGINT,action_type TEXT,target_type TEXT,target_id TEXT,before_data TEXT,after_data TEXT,created_at TEXT)");
 return {...f,opsDb:{async query(input,values=[]){
  const r=await f.pg.query(typeof input==='string'?input:input.text,typeof input==='string'?values:input.values||[]);
  return {...r,rowCount:r.affectedRows??r.rows.length};
 }}};
}

test('explicit trophy grant appears in the card and bonuses without changing records; replay and other users stay unchanged',async()=>{
 const f=await grantFixture();try{
  const before=await f.call('userId=1'),other=await f.call('userId=3'),users=(await f.pg.query('SELECT * FROM users ORDER BY id')).rows;
  const bonus=emptyTrophyBonuses();for(const t of bonus.trophies)t.rewardBonuses={coinPercent:1,accountXpPercent:2,dropPercent:3};
  await f.pg.query('INSERT INTO app_meta VALUES($1,$2)',[TROPHY_BONUSES_KEY,JSON.stringify({revision:1,audit:[],document:bonus})]);
  const result=await grantPinkAllTrophies(f.opsDb);assert.equal(result.added.length,7);
  const card=await f.call('userId=1'),honors=await readTrophyHonors({DB:f.db},1),effects=await readCollectionBonuses({DB:f.db},1);
  assert.equal(card.status,200);assert.ok(card.body.trophies.filter(t=>['DUO_CHALLENGER','CLAN_CHAMPION','CHALLENGER_STREAK_3','RANKED_CHAMPION','CLAN_CHAMPIONS_TROPHY','PREDICTION_STAKE_300T','LICH_KING_CLEAR_1000'].includes(t.code)).every(t=>t.owned&&t.count===1&&t.adminGranted&&t.officialCount===0));
  for(const code of ['WORLD_RAID_CLEAR_5000','BLUE_EMPIRE_20','LIMITED_EDITION_80','LOYAL_SERVICE_POST_20'])assert.equal(trophy(card,code).owned,false,'Historical eight-trophy authorization never grants future additions');
  assert.deepEqual(card.body.ranked,before.body.ranked);assert.deepEqual(card.body.clanHistory,before.body.clanHistory);
  assert.deepEqual(card.body.trophyBonuses,{coinPercent:7,accountXpPercent:14,dropPercent:21});assert.deepEqual(effects.totals,card.body.trophyBonuses);
  for(const t of card.body.trophies){assert.equal(t.count,honors[t.code].count);assert.equal(t.progress,before.body.trophies.find(b=>b.code===t.code).progress);}
  assert.equal((await f.call('userId=3')).body.trophies.filter(t=>t.owned).length,other.body.trophies.filter(t=>t.owned).length);
  assert.deepEqual((await f.pg.query('SELECT * FROM users ORDER BY id')).rows,users);
  const replay=await grantPinkAllTrophies(f.opsDb);assert.equal(replay.replayed,true);assert.equal(replay.adminLogId,result.adminLogId);
  assert.equal((await f.pg.query('SELECT * FROM admin_logs')).rows.length,1);
  const window={location:{origin:'https://game.test'}};vm.runInNewContext(read('js/player-card-v2052.js'),{window,URL,Intl,AbortController});
  const html=window.PlayerCallingCard.render(card.body);assert.equal((html.match(/pc-trophy-status">운영 지급/g)||[]).length,7);assert.doesNotMatch(html,/1<\/b>회 우승/);
  assert.doesNotMatch(window.PlayerCallingCard.detail(trophy(card,'LICH_KING_CLEAR_1000')),/달성 완료/);
 }finally{await f.close();}
});

test('manual grant dry run, audit failure, and receipt failure roll back; identity and corrupt records fail closed',async()=>{
 const f=await grantFixture();try{
  const count=async()=>Number((await f.pg.query("SELECT COUNT(*) n FROM app_meta WHERE key=$1 OR key=$2",[OPERATION_KEY,trophyManualGrantsKey(1)])).rows[0].n);
  const preview=await grantPinkAllTrophies(f.opsDb,{dryRun:true});assert.equal(preview.added.length,7);assert.equal(await count(),0);assert.equal((await f.pg.query('SELECT * FROM admin_logs')).rows.length,0);
  await f.pg.exec("ALTER TABLE admin_logs ADD CONSTRAINT fail_audit CHECK(action_type<>'TROPHY_MANUAL_GRANT')");
  await assert.rejects(grantPinkAllTrophies(f.opsDb));assert.equal(await count(),0);
  await f.pg.exec("ALTER TABLE admin_logs DROP CONSTRAINT fail_audit; ALTER TABLE app_meta ADD CONSTRAINT fail_receipt CHECK(key NOT LIKE 'ops:all-trophies:%')");
  await assert.rejects(grantPinkAllTrophies(f.opsDb));assert.equal(await count(),0);assert.equal((await f.pg.query('SELECT * FROM admin_logs')).rows.length,0);
  await f.pg.exec("ALTER TABLE app_meta DROP CONSTRAINT fail_receipt; UPDATE users SET nickname='다른닉네임' WHERE id=1");
  await assert.rejects(grantPinkAllTrophies(f.opsDb),/nickname/);assert.equal(await count(),0);
  await f.pg.query('INSERT INTO app_meta VALUES($1,$2)',[trophyManualGrantsKey(1),JSON.stringify({version:1,userId:3,grants:[]})]);
  assert.equal((await f.call('userId=1')).status,503);
 }finally{await f.close();}
});

test('existing trophies and first dates are preserved; manual grants validate only known unique trophy kinds',async()=>{
 const f=await grantFixture();try{
  await f.pg.exec('UPDATE pvp_season_settlement_ranks SET user_id=1 WHERE user_id=2');
  const before=await f.call('userId=1'),result=await grantPinkAllTrophies(f.opsDb),after=await f.call('userId=1');
  assert.equal(result.added.length,5);assert.deepEqual(trophy(after,'RANKED_CHAMPION'),trophy(before,'RANKED_CHAMPION'));assert.deepEqual(trophy(after,'CHALLENGER_STREAK_3'),trophy(before,'CHALLENGER_STREAK_3'));
  const grant={code:'DUO_CHALLENGER',grantedAt:'2026-10-14T00:00:00Z',operationKey:'test'};
  assert.deepEqual(parseTrophyManualGrants(JSON.stringify({version:1,userId:1,grants:[{...grant,code:'CITY_TOP_25'},grant]}),1).grants,[grant]);
  for(const grants of [[{...grant,code:'UNKNOWN'}],[grant,grant],[{...grant,grantedAt:'bad'}],[{...grant,operationKey:''}]])assert.throws(()=>parseTrophyManualGrants(JSON.stringify({version:1,userId:1,grants}),1));
 }finally{await f.close();}
});

test('retired city progress is ignored and Lich honors remain read-only',async()=>{
 const f=await fixture();try{
  const at='2026-10-11T03:00:00.000Z';
  await f.pg.query('INSERT INTO app_meta(key,value) VALUES($1,$2),($3,$4)',['trophy_city_top_v1:2',JSON.stringify({count:25,acquiredAt:at}),'trophy_lich_clear_v1:2',JSON.stringify({count:199,acquiredAt:null})]);
  const before=await f.call();assert.equal(trophy(before,'CITY_TOP_25'),undefined);assert.equal(trophy(before,'LICH_KING_CLEAR_1000').owned,false);assert.equal(trophy(before,'LICH_KING_CLEAR_1000').progress,199);
  await f.pg.query('UPDATE app_meta SET value=$1 WHERE key=$2',[JSON.stringify({count:275,acquiredAt:null}),'trophy_lich_clear_v1:2']);
  const retro=trophy(await f.call(),'LICH_KING_CLEAR_1000');
  assert.deepEqual([retro.owned,retro.progress,retro.goal,retro.acquiredAt],[true,275,200,null]);
  await f.pg.query('INSERT INTO app_meta(key,value) VALUES($1,$2)',['trophy_nox_clear_v1:2',JSON.stringify({count:30,acquiredAt:at})]);
  await f.pg.query('UPDATE app_meta SET value=$1 WHERE key=$2',[JSON.stringify({count:1001,acquiredAt:at}),'trophy_lich_clear_v1:2']);
  const after=await f.call(),honors=await readTrophyHonors({DB:f.db},2);assert.equal(trophy(after,'LICH_KING_CLEAR_1000').count,1);assert.equal(honors.LICH_KING_CLEAR_1000.progress,1001);assert.equal(honors.CITY_TOP_25,undefined);
  assert.equal(trophy(after,'LICH_KING_CLEAR_1000').acquiredAt,at);
  assert.deepEqual(honors.NOX_CLEAR_30,{count:1,progress:30,goal:30,acquiredAt:at});
  assert.equal(trophy(after,'NOX_CLEAR_30').owned,true);assert.equal(trophy(await f.call('userId=3'),'NOX_CLEAR_30').owned,false);
  assert.ok(f.sql.every(s=>/^\s*(SELECT|WITH)\b/i.test(s)));
 }finally{await f.close();}
});

test('the Hell trophy shelf and collection use the separate three-clear record and upgrade existing CMS settings with zero bonuses',async t=>{
 const f=await fixture();t.after(()=>f.close());
 const code='NOX_HELL_CLEAR_3',at='2026-12-04T00:04:00.000Z';
 const legacy=emptyTrophyBonuses();
 legacy.trophies=legacy.trophies.filter(row=>row.code!==code);
 legacy.trophies.find(row=>row.code==='NOX_CLEAR_30').rewardBonuses.coinPercent=2;
 await f.pg.query('INSERT INTO app_meta(key,value) VALUES($1,$2),($3,$4),($5,$6)',[
   TROPHY_BONUSES_KEY,JSON.stringify({revision:1,audit:[],document:legacy}),
   'trophy_nox_clear_v1:2',JSON.stringify({count:30,acquiredAt:at}),
   'trophy_nox_hell_clear_v1:2',JSON.stringify({count:2,acquiredAt:null})
 ]);
 const before=await f.call(),locked=trophy(before,code);
 assert.deepEqual([locked.owned,locked.progress,locked.goal,locked.acquiredAt],[false,2,3,null]);
 assert.equal(trophy(before,'NOX_CLEAR_30').rewardBonuses.coinPercent,2);
 await f.pg.query('UPDATE app_meta SET value=$1 WHERE key=$2',[JSON.stringify({count:3,acquiredAt:at}),'trophy_nox_hell_clear_v1:2']);
 const earned=trophy(await f.call(),code),honors=await readTrophyHonors({DB:f.db},2);
 assert.deepEqual([earned.name,earned.owned,earned.progress,earned.goal,earned.acquiredAt],['종언의 삼중주',true,3,3,at]);
 assert.deepEqual(earned.rewardBonuses,{coinPercent:0,accountXpPercent:0,dropPercent:0});
 assert.deepEqual(honors[code],{count:1,progress:3,goal:3,acquiredAt:at});
 assert.equal(trophy(await f.call('userId=3'),code).progress,0);
});

test('Dragon Slayer appears at 1250 clears with the same progress in public card and collection honors, without read-time writes',async()=>{
 const f=await fixture();try{
  const key='trophy_world_raid_clear_v1:2';
  await f.pg.query('INSERT INTO app_meta VALUES($1,$2)',[key,JSON.stringify({count:1249,acquiredAt:null})]);
  const before=await f.call();assert.equal(trophy(before,'WORLD_RAID_CLEAR_5000').owned,false);assert.equal(trophy(before,'WORLD_RAID_CLEAR_5000').progress,1249);
  await f.pg.query('UPDATE app_meta SET value=$1 WHERE key=$2',[JSON.stringify({count:1250,acquiredAt:null}),key]);
  f.sql.length=0;const after=await f.call(),honors=await readTrophyHonors({DB:f.db},2),earned=trophy(after,'WORLD_RAID_CLEAR_5000');
  assert.equal(after.status,200);assert.equal(earned.owned,true);assert.equal(earned.progress,1250);assert.equal(earned.goal,1250);assert.equal(earned.acquiredAt,null);
  assert.equal(honors.WORLD_RAID_CLEAR_5000.count,1);assert.equal(trophy(await f.call('userId=3'),'WORLD_RAID_CLEAR_5000').count,0);
  assert.equal(f.sql.some(sql=>/^\s*(?:INSERT|UPDATE|DELETE)/i.test(sql)),false);
  const window={location:{origin:'https://game.test'}};vm.runInNewContext(read('js/player-card-v2052.js'),{window,URL,Intl,AbortController});
  assert.match(window.PlayerCallingCard.render(after.body),/누적 <b>1,250<\/b> \/ 1,250회/);
  assert.match(window.PlayerCallingCard.detail(earned),/달성 조건 충족/);
  assert.match(window.PlayerCallingCard.detail(earned),/드래곤 슬레이어[\s\S]*월드레이드[\s\S]*1,250/);
 }finally{await f.close();}
});

test('prediction appreciation trophy is the same settled milestone in the public card and collection honors', async () => {
  const f = await fixture(); try {
    await f.pg.exec(`SET TIME ZONE 'UTC'; CREATE TABLE coin_prediction_events(id bigint PRIMARY KEY,status text,settled_at text);
      CREATE TABLE coin_prediction_bets(event_id bigint,user_id bigint,amount bigint,status text,PRIMARY KEY(event_id,user_id));
      INSERT INTO app_meta VALUES('coin_prediction_settings_v1','{}');
      INSERT INTO coin_prediction_events VALUES(1,'SETTLED','2026-10-08 03:00:00');
      INSERT INTO coin_prediction_bets VALUES(1,2,300000000000000,'SETTLED')`);
    const response = await f.call(), award = trophy(response, 'PREDICTION_STAKE_300T');
    assert.equal(response.status, 200); assert.equal(award.owned, true); assert.equal(award.count, 1);
    assert.equal(award.acquiredAt, '2026-10-08 03:00:00'); assert.equal(award.effect.enabled, false);
    const honors = await readTrophyHonors({ DB: f.db }, 2);
    assert.equal(honors.PREDICTION_STAKE_300T.count, 1);
    assert.equal(Object.values(honors).filter(t => t.count > 0).length, 4, 'new milestone joins the existing four-kind collection');
    assert.equal(trophy(await f.call('userId=3'), 'PREDICTION_STAKE_300T').owned, false);
    const window = { location: { origin: 'https://game.test' } };
    vm.runInNewContext(read('js/player-card-v2052.js'), { window, URL, Intl, AbortController });
    const html = window.PlayerCallingCard.render(response.body);
    assert.match(html, /누적 베팅액 300조 달성/);
    assert.match(window.PlayerCallingCard.detail(award), /2026\. 10\. 08\./);
    assert.match(window.PlayerCallingCard.detail(award), /적중 여부 무관/);
    assert.ok(f.sql.every(s => /^\s*(SELECT|WITH)\b/i.test(s)));
    await f.pg.exec('DROP TABLE coin_prediction_bets');
    assert.equal((await f.call()).status, 503);
  } finally { await f.close(); }
});

test('duo challenger trophy is projected only from each owner’s permanent season receipts',async()=>{
 const f=await fixture();try{
  assert.equal(trophy(await f.call(),'DUO_CHALLENGER').owned,false);
  await f.pg.exec("INSERT INTO app_meta VALUES('ranked_duo_auto_schema_v2','20260925-24h'); INSERT INTO ranked_duo_trophies_v2 VALUES('s1',2,'2026-09-25'),('s1',3,'2026-09-25'),('s2',2,'2026-09-30')");
  const result=await f.call(),award=trophy(result,'DUO_CHALLENGER');
  assert.equal(award.owned,true);assert.equal(award.count,2);assert.equal(award.acquiredAt,'2026-09-25');assert.equal(award.effect.enabled,false);
  assert.equal(trophy(await f.call('userId=3'),'DUO_CHALLENGER').count,1);
 }finally{await f.close();}
});

test('official records: historical clan affiliation, all three trophies, public-only read with no side effects', async () => {
  const f = await fixture(); try {
    const r = await f.call(); assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.player.clan.name, '롯데'); assert.equal(r.body.clanHistory[0].clan, '이전클랜');
    assert.equal(trophy(r, 'CLAN_CHAMPION').count, 1); assert.equal(trophy(r, 'CHALLENGER_STREAK_3').owned, true); assert.equal(trophy(r, 'RANKED_CHAMPION').count, 1);
    assert.equal(r.body.ranked.rank, 1); assert.equal(r.body.ranked.tier.id, 'challenger'); assert.equal(r.body.ranked.longestStreak, 3);
    assert.equal(r.body.ranked.bestRank, 1); assert.equal(r.body.player.avatar.name, '아바타');
    assert.equal(r.body.effects.enabled, false); assert.deepEqual(r.body.effects.modifiers, []); assert.equal(r.body.frame.enhancement.enabled, false);
    assert.ok(f.sql.every(s => /^\s*(SELECT|WITH)\b/i.test(s)), f.sql.join('\n'));
    assert.doesNotMatch(JSON.stringify(r.body), /password_hash|secret|"coin"|card_ids|"role":"OWNER"/);
    const other = await f.call('userId=3'); assert.equal(trophy(other, 'CLAN_CHAMPION').owned, false, 'joining an old champion now never grants that past trophy');
    await f.pg.exec("UPDATE clan_members SET joined_at='2026-08-01 20:00:00' WHERE season_id=1 AND user_id=2;UPDATE clan_season_settlements SET completed_at='2026-08-01T10:00:00Z' WHERE season_id=1");
    assert.equal(trophy(await f.call(),'CLAN_CHAMPION').owned,false,'mixed timestamp formats cannot count a member admitted after settlement');
  } finally { await f.close(); }
});
test('current LIVE clan replaces retired affiliation for the requested player while preserving historical honors',async()=>{
  const f=await fixture();try{
    const before=await f.call();
    await f.pg.exec(`INSERT INTO app_meta VALUES('clan_retirement_20261012_v1:completed','retained');
      INSERT INTO organization_members_v1 VALUES('live',3,3)`);
    const current=await f.call();assert.equal(current.status,200);
    assert.deepEqual(current.body.player.clan,{id:6,name:'롯데',markKey:'LOTTE',role:'클랜원',season:null});
    assert.deepEqual(current.body.clanHistory,before.body.clanHistory);assert.equal(current.body.clanHistory[0].clan,'이전클랜');
    assert.deepEqual(current.body.trophies,before.body.trophies);
    const other=await f.call('userId=3'),byName=await f.call('nickname='+encodeURIComponent('다른유저'));
    assert.deepEqual(other.body.player.clan,{id:3,name:'T1',markKey:'T1',role:'클랜원',season:null});
    assert.deepEqual(byName.body.player.clan,other.body.player.clan);
    assert.equal((await f.call('userId=1')).body.player.clan,null,'viewer membership never substitutes for the requested player');
    assert.equal((await f.pg.query("SELECT value FROM app_meta WHERE key='clan_retirement_20261012_v1:completed'")).rows[0].value,'retained');
    assert.ok(f.sql.every(s=>/^\s*(SELECT|WITH)\b/i.test(s)),f.sql.join('\n'));
  }finally{await f.close();}
});

test('current LIVE clan excludes TEST, previous rounds, non-assigned rounds and former members without a legacy fallback',async()=>{
  const f=await fixture();try{
    await f.pg.exec(`INSERT INTO organization_rounds_v1 VALUES('older','LIVE','ASSIGNED',10),('test','TEST','ASSIGNED',1000);
      INSERT INTO organization_members_v1 VALUES('older',2,1),('test',2,2),('test',3,3)`);
    assert.equal((await f.call()).body.player.clan.name,'롯데','newer TEST assignments never replace LIVE');
    assert.equal((await f.call('userId=3')).body.player.clan,null,'TEST and old clan membership are not public current affiliation');
    await f.pg.exec("DELETE FROM organization_members_v1 WHERE round_id='live' AND user_id=2");
    assert.equal((await f.call()).body.player.clan,null,'leaving the current roster never falls back to a prior round');
    await f.pg.exec("INSERT INTO organization_members_v1 VALUES('live',2,6)");
    for(const phase of ['PREPARATION','SURVEY','CLOSED']){
      await f.pg.query("UPDATE organization_rounds_v1 SET phase=$1 WHERE id='live'",[phase]);
      assert.equal((await f.call()).body.player.clan,null,'latest LIVE '+phase+' cannot fall back to older ASSIGNED');
    }
    await f.pg.exec("UPDATE organization_rounds_v1 SET phase='ASSIGNED' WHERE id='live'; UPDATE organization_members_v1 SET organization_id=999 WHERE round_id='live' AND user_id=2");
    assert.equal((await f.call()).body.player.clan,null,'unsupported identities outside the current roster are not displayed');
    await f.pg.exec("DELETE FROM organization_rounds_v1 WHERE scope='LIVE'");
    assert.equal((await f.call()).body.player.clan,null,'TEST alone cannot supply current affiliation');
    assert.ok(f.sql.every(s=>/^\s*(SELECT|WITH)\b/i.test(s)),f.sql.join('\n'));
  }finally{await f.close();}
});

test('current LIVE clan roles follow current canonical elders and attack captains without changing stored state',async()=>{
  const f=await fixture();try{
    await f.pg.exec(`INSERT INTO users(id,nickname,status,role) VALUES(5,'휴면원로','INACTIVE','USER'),(6,'다른클랜원','ACTIVE','USER'),(7,'세번째원로','ACTIVE','USER');
      INSERT INTO organization_members_v1 VALUES('live',1,6),('live',3,6),('live',5,6),('live',6,1),('live',7,6);
      INSERT INTO organization_faction_state_v1 VALUES('live','{}')`);
    const checkRole=async(state,role)=>{
      const stored=JSON.stringify(state);
      await f.pg.query("UPDATE organization_faction_state_v1 SET state_json=$1 WHERE round_id='live'",[stored]);
      const byId=await f.call(),byName=await f.call('nickname='+encodeURIComponent('기록유저'));
      assert.equal(byId.status,200);assert.equal(byId.body.player.clan.role,role);assert.equal(byName.body.player.clan.role,role);
      assert.equal((await f.pg.query("SELECT state_json FROM organization_faction_state_v1 WHERE round_id='live'")).rows[0].state_json,stored);
    };
    await checkRole({elders:{6:[5,6,1,3,2]},captains:{6:{attack1:2}}},'원로');
    await checkRole({elders:{6:[1,3,7,2]}},'클랜원'); // The fourth valid member is not an elder.
    await checkRole({commanders:{6:2}},'원로');
    await checkRole({commanders:{6:2},elders:{6:[]},captains:{6:{attack5:2}}},'행동대장');
    await checkRole({commanders:{6:2},elders:{6:[]},captains:{6:{defense1:2},1:{attack1:2}}},'클랜원');
    await checkRole({elders:{6:['2'],1:[2]},captains:{6:{attack1:'2'}}},'클랜원');
    await f.pg.exec("DELETE FROM organization_faction_state_v1 WHERE round_id='live'");
    assert.equal((await f.call()).body.player.clan.role,'클랜원','uninitialized faction state does not create or assign a role');
    assert.equal((await f.pg.query('SELECT COUNT(*) AS count FROM organization_faction_state_v1')).rows[0].count,0);
    assert.ok(f.sql.every(s=>/^\s*(SELECT|WITH)\b/i.test(s)),f.sql.join('\n'));
  }finally{await f.close();}
});

test('missing participation, non-challenger final tier and rank 21 all break consecutive official seasons', async () => {
  const f = await fixture(); try {
    await f.pg.exec('DELETE FROM pvp_season_settlement_ranks WHERE settlement_id=2');
    let r = await f.call(); assert.equal(trophy(r, 'CHALLENGER_STREAK_3').owned, false); assert.equal(r.body.ranked.longestStreak, 1);
    await f.pg.exec("INSERT INTO pvp_season_settlement_ranks VALUES(2,2,1,'grandmaster','그랜드마스터',3200,11,1)");
    assert.equal(trophy(await f.call(), 'CHALLENGER_STREAK_3').owned, false);
    await f.pg.exec("UPDATE pvp_season_settlement_ranks SET tier_id='challenger',final_rank=21 WHERE settlement_id=2");
    assert.equal(trophy(await f.call(), 'CHALLENGER_STREAK_3').owned, false);
    await f.pg.exec("UPDATE pvp_season_settlement_ranks SET final_rank=1 WHERE settlement_id=2;INSERT INTO pvp_season_settlements VALUES(4,'old4','시즌 4','COMPLETED','2026-07-16','2026-07-20')");
    r = await f.call(); assert.equal(trophy(r, 'CHALLENGER_STREAK_3').owned, true); assert.equal(r.body.ranked.currentStreak, 0); assert.equal(r.body.ranked.longestStreak, 3);
    assert.equal(trophy(r, 'CHALLENGER_STREAK_3').acquiredAt, '2026-07-15');
  } finally { await f.close(); }
});
test('rank first-place trophy is only one per completed season, never for another player or a live first place', async () => {
  const f=await fixture();try{
    const other=await f.call('userId=3');assert.equal(trophy(other,'RANKED_CHAMPION').count,0);assert.equal(trophy(other,'RANKED_CHAMPION').owned,false);
    await f.pg.exec("UPDATE pvp_season_settlement_ranks SET final_rank=2 WHERE settlement_id=2");
    const leader=await f.call();assert.equal(leader.body.ranked.rank,1);assert.equal(trophy(leader,'RANKED_CHAMPION').count,0);
    await f.pg.exec("UPDATE pvp_season_settlement_ranks SET final_rank=1 WHERE settlement_id=2;UPDATE pvp_season_settlements SET status='PREPARING' WHERE id=2");
    assert.equal(trophy(await f.call(),'RANKED_CHAMPION').owned,false);
    await f.pg.exec("UPDATE pvp_season_settlements SET status='COMPLETED' WHERE id=2");
    for(let i=0;i<3;i++)assert.equal(trophy(await f.call(),'RANKED_CHAMPION').count,1);
  }finally{await f.close()}
});
test('champions trophy requires a delivered receipt and frozen winner membership, distinct from regular first place',async()=>{
  const f=await fixture();try{
    await f.pg.exec(`INSERT INTO clan_championships(season_id,status,seeds_json,settings_json,creation_token,semifinal_starts_at,final_starts_at,winner_clan_id,reward_status,completed_at)
      VALUES(4,'COMPLETED','[]','{}','cup','2026-08-01','2026-08-02',9,'SENT','2026-08-02');
      INSERT INTO clan_championship_members VALUES(4,2,9),(4,3,8);
      INSERT INTO clan_championship_rewards(season_id,user_id,reward_type,reward_amount,processing_token,status,completed_at)
      VALUES(4,2,'CLAN_CHAMPIONS_TROPHY',1,'a','SENT','2026-08-02'),(4,3,'CLAN_CHAMPIONS_TROPHY',1,'b','SENT','2026-08-02')`);
    assert.equal(trophy(await f.call(),'CLAN_CHAMPIONS_TROPHY').count,1);
    assert.equal(trophy(await f.call('userId=3'),'CLAN_CHAMPIONS_TROPHY').owned,false);
    await f.pg.exec("UPDATE clan_championships SET reward_status='DISABLED_TEST'");
    assert.equal(trophy(await f.call(),'CLAN_CHAMPIONS_TROPHY').owned,false);
    await f.pg.exec("UPDATE clan_seasons SET phase='CHAMPIONS' WHERE id=1");
    assert.equal(trophy(await f.call(),'CLAN_CHAMPION').count,1,'regular settlement remains final during postseason');
  }finally{await f.close()}
});
test('unfinished settlements and expired season never claim current challenger; hidden/expired appearance stays private', async () => {
  const f = await fixture(); try {
    await f.pg.exec("UPDATE pvp_season_settlements SET status='MESSAGES_READY',completed_at=NULL WHERE id=3;UPDATE avatar_catalog_v1 SET is_public=0;UPDATE user_character_titles SET expires_at='2000-01-01'");
    let r = await f.call(); assert.equal(trophy(r, 'CHALLENGER_STREAK_3').owned, false); assert.equal(r.body.player.avatar, null); assert.equal(r.body.player.title, null);
    f.settings.endsAt = '2026-08-01T00:00:00Z'; r = await f.call(); assert.equal(r.body.ranked.state, 'SETTLING'); assert.equal(r.body.ranked.tier, null);
    f.settings.endsAt = '2099-01-01T00:00:00Z'; await f.pg.exec("INSERT INTO pvp_season_settlements VALUES(4,'s4','시즌 4','PREPARING','2026-07-16',NULL)");
    assert.equal((await f.call()).body.ranked.state, 'SETTLING');
  } finally { await f.close(); }
});
test('GET/auth/identity validation and inactive target guards fail closed', async () => {
  const f = await fixture(); try {
    assert.equal((await f.call('', { method: 'POST' })).status, 405);
    assert.equal((await f.call('userId=2', { anonymous: true })).status, 401);
    for (const q of ['', 'userId=-1', 'userId=NaN', 'userId=1%20OR%201=1', 'userId=9007199254740999']) assert.equal((await f.call(q)).status, 400);
    assert.equal((await f.call('userId=4')).status, 404);
    assert.equal((await f.call('nickname=' + encodeURIComponent('기록유저'))).body.player.id, 2);
    assert.equal((await f.call('nickname=' + encodeURIComponent("' OR 1=1 --"))).status, 404);
    assert.equal(await f.call('', { path: 'other' }), null);
  } finally { await f.close(); }
});
test('history is bounded but all-time honors survive outside the displayed 12 seasons', async () => {
  const f = await fixture(); try {
    for (let i=4;i<=18;i++) await f.pg.query("INSERT INTO pvp_season_settlements VALUES($1,$2,$3,'COMPLETED',$4,$4)", [i, 'past'+i, '시즌 '+i, '2026-08-'+String(i).padStart(2,'0')]);
    for (let i=4;i<=18;i++) await f.pg.query("INSERT INTO pvp_season_settlement_ranks VALUES($1,2,20,'master','마스터',2000,5,5)", [i]);
    const r=await f.call(); assert.equal(r.body.ranked.history.length,12); assert.equal(r.body.ranked.completedSeasons,18); assert.equal(r.body.ranked.bestRank,1); assert.equal(trophy(r,'CHALLENGER_STREAK_3').owned,true); assert.equal(r.body.ranked.currentStreak,0);
  } finally { await f.close(); }
});
test('unavailable source records return a retryable error, not invented zero awards', async () => {
  const f = await fixture(); try { await f.pg.exec('DROP TABLE clan_season_settlements'); assert.equal((await f.call()).status,503); } finally { await f.close(); }
});
const read = file => readCommittedAssetSync(new URL('../'+file,import.meta.url),'utf8');
test('nickname renderer escapes text and attributes; only local asset images allowed', () => {
  const window = { location:{origin:'https://game.test'} }; vm.runInNewContext(read('js/player-card-v2052.js'),{window,URL,Intl,AbortController});
  const ui=window.PlayerCallingCard,html=ui.nameHtml('<img onerror="bad">',0);
  assert.doesNotMatch(html,/<img/); assert.match(html,/&lt;img/); assert.match(ui.nameHtml('닉',42),/data-player-id="42"/);
  assert.equal(ui.asset('javascript:alert(1)'), ''); assert.equal(ui.asset('https://evil.test/track'), ''); assert.equal(ui.asset('/api/private'), ''); assert.equal(ui.asset('/assets/safe.webp'),'/assets/safe.webp');
});
test('live Hi Heeya and Cheon portrait paths render without widening trophy image access', async () => {
  const f=await fixture();
  try {
    const window={location:{origin:'https://game.test'}};
    vm.runInNewContext(read('js/player-card-v2052.js'),{window,URL,Intl,AbortController});
    const ui=window.PlayerCallingCard;
    for(const [code,name,path] of [
      ['HI_HEEYA','하이희야','preview/avatar-hi-heeya-v1/assets/avatar-hi-heeya-lobby-v1-1024.webp'],
      ['CHEON','체온','preview/avatar-cheon-v1/assets/avatar-cheon-lobby-v1-1024.webp']
    ]) {
      await pgAvatar(code,name,path);
      const response=await f.call(),profile=response.body;
      assert.equal(response.status,200);
      assert.equal(profile.player.avatar.image,path);
      assert.equal(ui.asset(path),'','preview art remains disallowed for trophies');
      for(const input of [path,'/'+path,'https://game.test/'+path,path+'?v=2078']) {
        assert.equal(ui.asset(input,true),'/'+path+(input.includes('?')?'?v=2078':''));
        const html=ui.render({...profile,player:{...profile.player,avatar:{name,image:input}}});
        assert.match(html,/class="pc-portrait"/);assert.doesNotMatch(html,/class="pc-monogram"/);
        assert.ok(html.includes(`src="/${path}`),name);
      }
      const metadata=await sharpCommittedAsset(new URL('../'+path,import.meta.url)).metadata();
      assert.equal(metadata.format,'webp');assert.ok(metadata.width>=640);
    }
    async function pgAvatar(code,name,path) {
      await f.pg.query('UPDATE avatar_catalog_v1 SET code=$1,name=$2,lobby_image=$3',[code,name,path]);
      await f.pg.query('UPDATE avatar_user_loadout_v1 SET avatar_code=$1',[code]);
      await f.pg.query('UPDATE avatar_user_ownership_v1 SET avatar_code=$1',[code]);
    }
    await f.pg.exec('DELETE FROM avatar_user_loadout_v1');
    const unequipped=await f.call();
    assert.equal(unequipped.body.player.avatar,null,'ownership alone never auto-equips an avatar');
    assert.match(ui.render(unequipped.body),/class="pc-monogram"/);
    assert.match(read('index.html'),/player-card-v2052\.js\?v=2122-account-rank/,'new URL bypasses the old service-worker script cache');
  } finally {await f.close();}
});
test('portrait preview exception rejects foreign origins, credentials, documents, APIs and traversal', () => {
  const window={location:{origin:'https://game.test'}};
  vm.runInNewContext(read('js/player-card-v2052.js'),{window,URL,Intl,AbortController});
  const ui=window.PlayerCallingCard;
  for(const path of [
    'https://evil.test/preview/avatar-hi-heeya-v1/assets/art.webp',
    '//evil.test/preview/avatar-hi-heeya-v1/assets/art.webp',
    'https://user:password@game.test/preview/avatar-hi-heeya-v1/assets/art.webp',
    'http://game.test/preview/avatar-hi-heeya-v1/assets/art.webp',
    'javascript:alert(1)','data:image/png;base64,AA==','blob:https://game.test/id',
    '/api/player-card','/preview/avatar-hi-heeya-v1/index.html',
    '/preview/avatar-hi-heeya-v1/assets/page.html','/preview/avatar-hi-heeya-v1/assets/script.js',
    '/preview/avatar-hi-heeya-v1/assets/art.svg','/preview/other-content/assets/art.webp',
    '/preview/avatar-hi-heeya-v1/assets/../../../private.webp',
    '/preview/avatar-hi-heeya-v1/assets/%2e%2e%2fprivate.webp',
    '/preview/avatar-hi-heeya-v1/assets/subfolder/art.webp'
  ]) assert.equal(ui.asset(path,true),'',path);
  assert.equal(ui.asset('/assets/ui/avatar.webp',true),'/assets/ui/avatar.webp');
});
test('live connections use exact user IDs; FX remains lazy, cancellable and non-blocking', () => {
  const ui=read('js/player-card-v2052.js'),fx=read('js/player-card-fx-v2052.src.js'),app=read('js/app.js'),index=read('index.html');
  assert.match(ui,/modal\.showModal/); assert.match(ui,/run !== serial/); assert.match(ui,/controller\?\.abort/); assert.match(ui,/timeoutMs: 12000/); assert.match(ui,/addEventListener\('close'/); assert.match(ui,/if \(!modal.open\) cleanup/);
  assert.match(fx,/prefers-reduced-motion/); assert.match(fx,/visibilitychange/); assert.match(fx,/observer\?\.disconnect/); assert.match(fx,/app\.destroy/); assert.match(fx,/gsap/);
  assert.match(app,/playerIdentityHtml\(r.nickname,r.user_id\|\|r.id\)/); assert.match(read('js/clan-v1.js'),/nameHtml\(m.nickname,m.userId\)/); assert.match(read('js/territory-war-v1811.js'),/nameHtml\(row.nickname,row.user_id\)/);
  assert.match(index,/player-card-v2052.js/); assert.doesNotMatch(index,/<script[^>]+player-card-fx/); assert.match(app,/playerCardFx:\{/);
  assert.match(read('functions/api/[[path]].js'),/handlePlayerCard\(\{path,request,env,deps:\{authenticate,json,pvpSettings,resolvePvpTier,pvpSeasonKey,readAccountRank,readDuoHonors\}\}\)/);
});
test('all trophy assets are real transparent production assets with preserved high-resolution originals', async () => {
  for(const t of TROPHY_CATALOG) {
    const path=new URL('..'+t.art,import.meta.url),meta=await sharpCommittedAsset(path).metadata();
    assert.equal(meta.width,512); assert.equal(meta.height,512); assert.equal(meta.hasAlpha,true);
    const file=new URL('..'+t.art.replace('.webp','.png'),import.meta.url),src=sharpCommittedAsset(file);
    const original=await src.metadata(); assert.ok(original.width>=1024); const {data}=await src.ensureAlpha().raw().toBuffer({resolveWithObject:true});
    let transparent=0,opaque=0;for(let i=3;i<data.length;i+=4){if(data[i]===0)transparent++;if(data[i]>=250)opaque++;}assert.ok(transparent>100000);assert.ok(opaque>100000,'at least 98% opacity through the trophy body');
  }
});

function uiFixture(timers = {setTimeout,clearTimeout}) {
  const events = {}, pending = [], focus = { isConnected: true, calls: 0, focus() { this.calls++; } };
  const closeButton = { focus() {} }, host = { isConnected: true }, card = {};
  const modal = { open: false, innerHTML: '', setAttribute() {}, addEventListener(name, fn) { events[name] = fn; }, showModal() { this.open = true; }, close() { this.open = false; }, querySelector(sel) { return sel === '.pc-fx' ? host : sel === '.pc-card' ? card : closeButton; } };
  const document = { activeElement: focus, body: { style: { overflow: 'auto' }, appendChild() {} }, createElement() { return modal; }, addEventListener() {} };
  const window = { document, location: { origin: 'https://game.test' }, apiRequest(path, options) { return new Promise((resolve, reject) => pending.push({ path, options, resolve, reject })); } };
  vm.runInNewContext(read('js/player-card-v2052.js'), { window, URL, Intl, AbortController, ...timers });
  const profile = name => ({ player: { nickname: name }, ranked: { history: [] }, trophies: [], frame: { level: 0 } });
  return { window, modal, document, events, pending, focus, profile, ui: window.PlayerCallingCard };
}
test('rapid user switching ignores stale responses and closing restores focus/scroll without late-close races', async () => {
  const f = uiFixture(); const a = f.ui.open({userId:1}), b = f.ui.open({userId:2});
  assert.equal(f.pending[0].options.signal.aborted,true);
  f.pending[1].resolve(f.profile('새 유저')); await b;
  f.pending[0].resolve(f.profile('이전 유저')); await a;
  assert.match(f.modal.innerHTML,/새 유저/); assert.doesNotMatch(f.modal.innerHTML,/이전 유저/);
  f.ui.close(); assert.equal(f.document.body.style.overflow,'auto'); assert.equal(f.focus.calls,1);
  const c=f.ui.open({userId:3}); f.events.close(); assert.equal(f.pending[2].options.signal.aborted,false,'queued close event cannot abort a newly opened card');
  f.ui.close(); assert.equal(f.pending[2].options.signal.aborted,true); f.pending[2].resolve(f.profile('닫힌 유저')); await c; assert.doesNotMatch(f.modal.innerHTML,/닫힌 유저/);
});
test('WebGL startup failure does not hide the card and a late renderer is destroyed after close', async () => {
  const f=uiFixture(); let resolveFx, destroyed=0;
  f.window.PlayerCardFX={mount:()=>new Promise(resolve=>{resolveFx=resolve;})};
  await f.ui.open({previewData:f.profile('보이는 명함')}); await new Promise(resolve=>setImmediate(resolve));
  assert.match(f.modal.innerHTML,/보이는 명함/); assert.equal(f.modal.open,true);
  f.ui.close(); resolveFx({destroy(){destroyed++;}}); await new Promise(resolve=>setImmediate(resolve)); assert.equal(destroyed,1);
  f.window.PlayerCardFX={mount:async()=>{throw Error('WebGL unavailable');}};
  await f.ui.open({previewData:f.profile('WebGL 없이 표시')}); await new Promise(resolve=>setImmediate(resolve)); assert.match(f.modal.innerHTML,/WebGL 없이 표시/); f.ui.close();
});
test('request error has retry and close controls, not an infinite loader', async () => {
  const f=uiFixture(),p=f.ui.open({userId:2}); f.pending[0].reject(Error('연결 실패')); await p;
  assert.match(f.modal.innerHTML,/data-pc-retry/); assert.match(f.modal.innerHTML,/data-pc-close/); assert.match(f.modal.innerHTML,/연결 실패/); f.ui.close();
});

test('a request stuck in the read queue has a total deadline, retry and stale-response protection',async()=>{
 let deadline;const f=uiFixture({setTimeout:fn=>{deadline=fn;return 1;},clearTimeout(){}});
 const first=f.ui.open({userId:2});deadline();await first;
 assert.equal(f.pending[0].options.signal.aborted,true);assert.match(f.modal.innerHTML,/연결이 지연/);assert.match(f.modal.innerHTML,/data-pc-retry/);
 const retry=f.ui.open({userId:2});f.pending[1].resolve(f.profile('빠른 명함'));await retry;
 f.pending[0].resolve(f.profile('지연된 명함'));await new Promise(r=>setImmediate(r));assert.match(f.modal.innerHTML,/빠른 명함/);assert.doesNotMatch(f.modal.innerHTML,/지연된 명함/);f.ui.close();
});

test('empty trophy shelves keep border FX without creating an empty GSAP tween', async () => {
  for (const owned of [false, true]) {
    let tweens=0, destroyed=0;
    const button={addEventListener(){},removeEventListener(){}};
    const target={style:{},closest(){return button;}};
    class Application {
      screen={width:600,height:800}; ticker={add(){}}; stage={addChild(){}}; renderer={resize(){}}; canvas={};
      async init(){} start(){} stop(){} destroy(){destroyed++;}
    }
    class Graphics { clear(){return this;} circle(){return this;} fill(){return this;} }
    const context={Application,Graphics,devicePixelRatio:1,ResizeObserver:class{observe(){}disconnect(){}},
      matchMedia:()=>({matches:false,addEventListener(){},removeEventListener(){}}),
      document:{hidden:false,hasFocus:()=>true,addEventListener(){},removeEventListener(){}},
      window:{addEventListener(){},removeEventListener(){}},
      gsap:{killTweensOf(){},to(){},fromTo(targets){assert.ok(targets.length);tweens++;return {kill(){},pause(){},resume(){}};}}
    };
    vm.runInNewContext(read('js/player-card-fx-v2052.src.js').replace(/^import .*;\r?\n/gm,''),context);
    const controller=new AbortController();
    const renderer=await context.PlayerCardFX.mount({isConnected:true,clientWidth:600,clientHeight:800,appendChild(){}},{querySelectorAll:()=>owned?[target]:[]},controller.signal);
    assert.ok(renderer,'border renderer must mount for both new and decorated players');
    assert.equal(tweens,owned?1:0);
    controller.abort(); assert.equal(destroyed,1); renderer.destroy(); assert.equal(destroyed,1);
  }
});


test('public card and common honors agree after launch while previous trophies stay owned and new records start at zero',async()=>{
 const f=await fixture();try{
  const before=await f.call(),at='2026-11-01T03:00:00.000Z';
  await f.pg.exec(read('scripts/postgres-runtime-compat.sql').match(/CREATE OR REPLACE FUNCTION sqlite_json_extract[\s\S]*?\$\$;/)[0]);
  await f.pg.exec('CREATE TABLE raid_blackwing_rooms_v1(room_id text PRIMARY KEY,status text,state_json text)');
  await f.pg.query('INSERT INTO app_meta VALUES($1,$2)',['trophy_renewal_20261101_v1',JSON.stringify({version:1,launchedAt:at})]);
  let card=await f.call();assert.equal(card.status,200);
  for(const code of ['CHALLENGER_STREAK_3','CLAN_CHAMPIONS_TROPHY','CLAN_CHAMPION'])assert.equal(trophy(card,code).count,trophy(before,code).count);
  for(const code of ['BLACKWING_CLEAR_15','CHALLENGER_STREAK_3_V2','CLAN_CHAMPIONS_TROPHY_V2','CLAN_CHAMPION_V2'])assert.equal(trophy(card,code).owned,false);
  for(let i=1;i<=3;i++){
   const date='2026-11-0'+i;
   await f.pg.query("INSERT INTO pvp_season_settlements VALUES($1,$2,$2,'COMPLETED',$3,$4)",[100+i,'new'+i,date,i===1?at:date]);
   await f.pg.query("INSERT INTO pvp_season_settlement_ranks VALUES($1,2,20,'challenger','챌린저',3000,1,0)",[100+i]);
  }
  f.sql.length=0;card=await f.call();assert.equal(card.status,200);assert.equal(trophy(card,'CHALLENGER_STREAK_3_V2').owned,true);assert.equal(trophy(card,'CHALLENGER_STREAK_3').acquiredAt,trophy(before,'CHALLENGER_STREAK_3').acquiredAt);
  const honors=await readTrophyHonors({DB:f.db},2);for(const row of card.body.trophies){assert.equal(row.count,honors[row.code].count,row.code);assert.equal(row.progress,honors[row.code].progress,row.code);}
  assert(f.sql.every(q=>/^\s*(SELECT|WITH)\b/i.test(q)));assert.deepEqual(card.body.trophyBonuses,before.body.trophyBonuses);
 }finally{await f.close();}
});

test('new milestones show season, distinct-type percentage, and post-only receipt progress without invented dates', () => {
  const window={location:{origin:'https://game.test'}};
  vm.runInNewContext(read('js/player-card-v2052.js'),{window,URL,Intl,AbortController});
  const ui=window.PlayerCallingCard;
  const rows=TROPHY_CATALOG.filter(t=>['BLUE_EMPIRE_20','LIMITED_EDITION_80','LOYAL_SERVICE_POST_20'].includes(t.code));
  assert.deepEqual(rows.map(t=>t.name),['푸른제국','리미티드 에디션','충신 무공훈장']);
  const trophy=code=>rows.find(t=>t.code===code);
  const empire=ui.detail({...trophy('BLUE_EMPIRE_20'),progress:19,goal:20,owned:false});
  assert.match(empire,/공식 챌린저 19 \/ 20시즌/);
  const limited=ui.detail({...trophy('LIMITED_EDITION_80'),progress:9,goal:9,total:11,owned:true,acquiredAt:null});
  assert.match(limited,/보유 9 \/ 11종 · 81\.8%/);assert.match(limited,/목표 80% · 9종/);assert.match(limited,/달성 조건 충족/);assert.doesNotMatch(limited,/기록 없음 달성/);
  const empty=ui.detail({...trophy('LIMITED_EDITION_80'),progress:0,goal:0,total:0,owned:false});
  assert.match(empty,/도감에 등록된 종류 없음/);assert.doesNotMatch(empty,/NaN|Infinity/);
  const loyal=ui.detail({...trophy('LOYAL_SERVICE_POST_20'),progress:20,goal:20,owned:true,acquiredAt:'2026-10-23T00:00:00Z'});
  assert.match(loyal,/글 작성 퀘스트 20 \/ 20회/);assert.match(loyal,/다른 주간 퀘스트 제외/);
});
