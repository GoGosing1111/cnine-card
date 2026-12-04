import {cowTicketAward} from './_legion_cow_tickets.js';
import {contentProgressionStatements as seasonAwardStatements} from './_content_progression.js';
import {readCollectionBonuses} from './_collection_bonuses.js';
import {rewardAmountWithBonus} from '../shared/collection-bonuses-v1.mjs';
import {POLICY,RANKS,rankForLevel,rankIconUrl} from '../shared/account-ranks-v1.mjs';
import {SHIRANUI_MIN_ACCOUNT_LEVEL} from '../shared/mercenary-shiranui-v1.mjs';
import {shiranuiRankRewardStatements,shiranuiRankRewardKey} from './_account_rank_shiranui.js';
import {rankAwardBoosts} from './_avatar_santa_rank.js';
import {MAX_RANK_TICKS,levelFromTicks,rankLevelTicks,rankNextTicks} from './_account_rank_curve.js';
import {upgradePostgresRankCap,upgradeSqliteRankCap} from './_account_rank_cap.js';
export {MAX_RANK_TICKS,RANK_XP_MULTIPLIER,levelFromTicks} from './_account_rank_curve.js';

const cowRankSources=new Set(['ESCORT','SEAL','RIFT','SCRAPYARD','RAID','CORE_RAID_WEEKLY','LICH_RAID_WEEKLY','MADARA_RAID_WEEKLY','BLACKWING_RAID_WEEKLY']);

// Server-only. Never return the curve, payout rules or receipt ledger to clients.
const PAYOUT = Object.freeze({HUNT:8,APOCALYPSE:24,RAID:20,ESCORT:30,SIEGE:120,SEAL:100,TOWER:10,SCRAPYARD:20,COW_ROOM:30,RIFT:30,
  CORE_RAID_WEEKLY:1000/3,LICH_RAID_WEEKLY:500/3,MADARA_RAID_WEEKLY:500/3,BLACKWING_RAID_WEEKLY:500/3});
// Keep thirds exact in the ledger; displayed EXP may have recurring decimals.
const WEEKLY_PAYOUT_TICKS=Object.freeze({CORE_RAID_WEEKLY:200000,LICH_RAID_WEEKLY:100000,MADARA_RAID_WEEKLY:100000,BLACKWING_RAID_WEEKLY:100000});
export const LEGACY_MAX_RANK_TICKS=139440*600;
export const SHIRANUI_MIN_RANK_TICKS=rankLevelTicks(SHIRANUI_MIN_ACCOUNT_LEVEL);
const PROGRESS='account_rank_progress_v1',LEDGER='account_rank_receipts_v1';
export const ACCOUNT_RANK_SCHEMA=[
  `CREATE TABLE IF NOT EXISTS ${PROGRESS}(user_id INTEGER PRIMARY KEY,total_ticks INTEGER NOT NULL DEFAULT 0 CHECK(total_ticks>=0 AND total_ticks<=${MAX_RANK_TICKS}),updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS ${LEDGER}(user_id INTEGER NOT NULL,source TEXT NOT NULL,event_id TEXT NOT NULL,ticks INTEGER NOT NULL CHECK(ticks>0),token TEXT NOT NULL UNIQUE,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(user_id,source,event_id))`,
  `CREATE TABLE IF NOT EXISTS account_rank_presets_v1(user_id INTEGER NOT NULL,slot INTEGER NOT NULL CHECK(slot>=1 AND slot<=5),name TEXT NOT NULL,card_ids TEXT NOT NULL,mercenary_code TEXT,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(user_id,slot))`,
  `CREATE TABLE IF NOT EXISTS account_rank_idle_cursor_v1(user_id INTEGER PRIMARY KEY,settled_at TEXT NOT NULL)`
];
// This promise belongs to the request environment, not a worker-global connection.
const READY=Symbol('accountRankSchema');
const schemaScopes=new Set();
export async function ensureAccountRank(env){
  const scope=env.RUNTIME_DB_CACHE_SCOPE;
  if(scope&&schemaScopes.has(scope))return;
  if(!env[READY])env[READY]=(async()=>{
    if(typeof env.DB.execSchema==='function'){
      await env.DB.execSchema([...ACCOUNT_RANK_SCHEMA.map(s=>s.replaceAll('INTEGER','BIGINT').replaceAll('CURRENT_TIMESTAMP','sqlite_now()')),upgradePostgresRankCap]);
    }else{
      for(const s of ACCOUNT_RANK_SCHEMA)await env.DB.prepare(s).run();
      await upgradeSqliteRankCap(env.DB);
    }
    if(scope)schemaScopes.add(scope);
  })().catch(e=>{delete env[READY];throw e;});
  return env[READY];
}
export function publicAccountRank(ticks=0){
  const total=Math.max(0,Math.min(MAX_RANK_TICKS,Math.floor(Number(ticks)||0))),level=levelFromTicks(total),r=rankForLevel(level);
  const currentTicks=total-rankLevelTicks(level),requiredTicks=rankNextTicks(level),maxed=level===POLICY.maxLevel;
  // Only this level's progress is public; payout rules and the full curve stay server-side.
  const progress={current:maxed?0:Math.floor(currentTicks/600*1000)/1000,required:maxed?0:requiredTicks/600,percent:maxed?100:Math.floor(currentTicks/requiredTicks*10000)/100,maxed};
  return {level,code:r.code,name:r.name,icon:rankIconUrl(r.code),group:r.group,tone:r.tone,
    attackBp:r.attackBp,hpBp:r.hpBp,coinBp:r.coinBp,dropBp:r.dropBp,presetSlots:r.presetSlots,maxLevel:POLICY.maxLevel,progress};
}
export async function readAccountRank(env,userId){
  await ensureAccountRank(env);
  const row=await env.DB.prepare(`SELECT total_ticks FROM ${PROGRESS} WHERE user_id=?`).bind(userId).first();
  return publicAccountRank(row?.total_ticks);
}

const LEVEL_RANKING_PAGE_SIZE = 30;
async function levelRanking(env, viewerId, page) {
  await ensureAccountRank(env);
  // The level curve is monotonic. Raw ticks order both level and progress
  // without rounding fractional EXP. The id only stabilizes pagination of ties.
  const {results} = await env.DB.prepare(`WITH eligible AS (
      SELECT u.id,u.nickname,COALESCE(p.total_ticks,0) AS ticks
      FROM users u LEFT JOIN account_rank_progress_v1 p ON p.user_id=u.id
      WHERE u.status='ACTIVE' AND (u.banned_until IS NULL OR u.banned_until<=CURRENT_TIMESTAMP)
        AND UPPER(TRIM(COALESCE(u.role,'USER'))) NOT IN ('OWNER','ADMIN')
    ), ranked AS (
      SELECT id,nickname,ticks,RANK() OVER (ORDER BY ticks DESC) AS place,
        ROW_NUMBER() OVER (ORDER BY ticks DESC,id) AS position,COUNT(*) OVER () AS population FROM eligible
    ), pages AS (
      SELECT ranked.*,1+(position-1)/${LEVEL_RANKING_PAGE_SIZE} AS page_no,
        1+(population-1)/${LEVEL_RANKING_PAGE_SIZE} AS last_page FROM ranked
    ), target AS (
      SELECT CASE WHEN ?=0 THEN COALESCE((SELECT page_no FROM pages WHERE id=?),1) ELSE CAST(? AS INTEGER) END AS wanted
    ) SELECT id,nickname,ticks,place,population,page_no FROM pages CROSS JOIN target
      WHERE page_no=wanted OR (last_page<wanted AND page_no=last_page) OR id=?
      ORDER BY position`).bind(page,viewerId,page,viewerId).all();
  const total = Number(results[0]?.population || 0);
  const pages = Math.max(1, Math.ceil(total / LEVEL_RANKING_PAGE_SIZE));
  const currentPage = page === 0 ? Number(results.find(row => String(row.id)===String(viewerId))?.page_no || 1) : Math.min(page, pages);
  const entries = [];
  let me = null;
  for (const row of results) {
    const {level,code,name,progress} = publicAccountRank(row.ticks);
    const entry = {place:Number(row.place), nickname:row.nickname, level, code, name,
      experience:progress.current, maxed:progress.maxed, isMe:String(row.id)===String(viewerId)};
    if (entry.isMe) me = {...entry, page:Number(row.page_no)};
    if (Number(row.page_no)===currentPage) entries.push(entry);
  }
  return {page:currentPage,pages,total,entries,me};
}
export async function accountRankAward(env,userId,source,eventId,{quantity=1,ticks,guard='1=1',values=[]}={}){
  if(!Number.isSafeInteger(Number(userId))||Number(userId)<=0||typeof eventId!=='string'||!eventId||eventId.length>200)throw new Error('Invalid account rank event');
  const base=source==='IDLE'?ticks:(WEEKLY_PAYOUT_TICKS[source]??(PAYOUT[source]||0)*600)*quantity;
  if(!Number.isSafeInteger(base)||base<=0||base>MAX_RANK_TICKS)throw new Error('Invalid account rank award');
  const [collection,{potion,avatarPercent}]=await Promise.all([readCollectionBonuses(env,userId),rankAwardBoosts(env,userId)]);
  const amount=Math.min(MAX_RANK_TICKS,rewardAmountWithBonus(base,collection.totals.accountXpPercent+avatarPercent,MAX_RANK_TICKS)*(potion.active?potion.multiplier:1));
  if(!Number.isSafeInteger(amount)||amount<=0||amount>MAX_RANK_TICKS)throw new Error('Invalid account rank award');
  await ensureAccountRank(env);
  const token=crypto.randomUUID();
  const statements=[
    env.DB.prepare(`INSERT INTO ${PROGRESS}(user_id) VALUES(?) ON CONFLICT(user_id) DO NOTHING`).bind(userId),
    env.DB.prepare(`INSERT INTO ${LEDGER}(user_id,source,event_id,ticks,token) SELECT ?,?,?,?,? WHERE ${guard} ON CONFLICT(user_id,source,event_id) DO NOTHING`).bind(userId,source,eventId,amount,token,...values),
    env.DB.prepare(`UPDATE ${PROGRESS} SET total_ticks=MIN(?,total_ticks+?),updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND EXISTS(SELECT 1 FROM ${LEDGER} WHERE token=?)`).bind(MAX_RANK_TICKS,amount,userId,token),
    ...shiranuiRankRewardStatements(env.DB,userId,SHIRANUI_MIN_RANK_TICKS,{guard:`EXISTS(SELECT 1 FROM ${LEDGER} WHERE token=?)`,values:[token]})
  ];
  if(cowRankSources.has(source))statements.push(...(await cowTicketAward(env,userId,source,eventId,{guard:`EXISTS(SELECT 1 FROM ${LEDGER} WHERE token=?)`,values:[token]})).statements);
  statements.token=token;
  return statements;
}
// Catch up already-qualified accounts or rank changes made outside XP settlement.
export async function ensureShiranuiRankReward(env,userId){
 await ensureAccountRank(env);
 const due=await env.DB.prepare(`SELECT user_id FROM ${PROGRESS} WHERE user_id=? AND total_ticks>=? AND NOT EXISTS(SELECT 1 FROM app_meta WHERE key=?)`).bind(userId,SHIRANUI_MIN_RANK_TICKS,shiranuiRankRewardKey(userId)).first();
 if(due)await env.DB.batch(shiranuiRankRewardStatements(env.DB,userId,SHIRANUI_MIN_RANK_TICKS));
}
const PERSONAL=new Set(['HUNT','APOCALYPSE','SCRAPYARD','COW_ROOM','ESCORT','IDLE','RIFT']);
export async function accountRankBenefits(env,userId,scope){
  if(!PERSONAL.has(scope))return {attackBp:0,hpBp:0,coinBp:0,dropBp:0};
  const [r,collection]=await Promise.all([readAccountRank(env,userId),readCollectionBonuses(env,userId)]);
  return {attackBp:r.attackBp,hpBp:r.hpBp,coinBp:r.coinBp,dropBp:r.dropBp,...(collection.totals.coinPercent?{collectionCoinPercent:collection.totals.coinPercent}:{})};
}
export function rankCoin(base,benefits){return rewardAmountWithBonus(Math.max(0,Math.floor(Number(base||0)*(10000+Number(benefits?.coinBp||0))/10000)),Number(benefits?.collectionCoinPercent||0));}
// Only trusted server snapshots call this; raw browser deck data never reaches it.
export function rankCards(cards,benefits){return cards.map(c=>({...c,accountRankBonus:{attackBp:Number(benefits?.attackBp||0),hpBp:Number(benefits?.hpBp||0)}}));}

export async function handleAccountRank({path,request,env,deps}){
  if(!path.startsWith('account-rank/'))return null;
  const user=await deps.authenticate(request,env);if(!user)return deps.json({error:'로그인이 필요합니다.'},401);
  if(path==='account-rank/ranking'){
    if(request.method!=='GET')return deps.json({error:'조회만 가능합니다.'},405);
    const value=new URL(request.url).searchParams.get('page')??'1';
    if(value!=='me'&&!/^[1-9]\d{0,8}$/.test(value))return deps.json({error:'페이지 번호를 확인해 주세요.'},400);
    return deps.json(await levelRanking(env,user.id,value==='me'?0:Number(value)));
  }
  const rank=await readAccountRank(env,user.id);
  if(path==='account-rank/status'&&request.method==='GET')return deps.json({accountRank:rank,ranks:RANKS});
  if(path==='account-rank/presets'&&request.method==='GET'){
    const rows=(await env.DB.prepare('SELECT slot,name,card_ids,mercenary_code FROM account_rank_presets_v1 WHERE user_id=? ORDER BY slot').bind(user.id).all()).results||[];
    return deps.json({slots:rank.presetSlots,presets:rows.filter(r=>Number(r.slot)<=rank.presetSlots).map(r=>({slot:Number(r.slot),name:r.name,cardIds:JSON.parse(r.card_ids),mercenaryCode:r.mercenary_code||null}))});
  }
  if(path==='account-rank/presets'&&request.method==='POST'){
    const body=await deps.readBody(request),slot=Number(body.slot),name=String(body.name||`편성 ${slot}`).trim().slice(0,24);
    if(!Number.isInteger(slot)||slot<1||slot>rank.presetSlots)return deps.json({error:'아직 사용할 수 없는 편성 슬롯입니다.'},403);
    // Save the authenticated account's current validated deck, never supplied IDs.
    const cards=await deps.pveDeckCards(env,user.id);
    if(cards.length!==5||new Set(cards.map(String)).size!==5)return deps.json({error:'PVE 덱 5장을 먼저 저장하세요.'},400);
    await env.DB.prepare('INSERT INTO account_rank_presets_v1(user_id,slot,name,card_ids,mercenary_code) VALUES(?,?,?,?,?) ON CONFLICT(user_id,slot) DO UPDATE SET name=excluded.name,card_ids=excluded.card_ids,mercenary_code=excluded.mercenary_code,updated_at=CURRENT_TIMESTAMP').bind(user.id,slot,name,JSON.stringify(cards),null).run();
    return deps.json({ok:true});
  }
  if(path==='account-rank/presets/apply'&&request.method==='POST'){
    const body=await deps.readBody(request),slot=Number(body.slot);
    if(!Number.isInteger(slot)||slot<1||slot>rank.presetSlots)return deps.json({error:'아직 사용할 수 없는 편성 슬롯입니다.'},403);
    const row=await env.DB.prepare('SELECT card_ids FROM account_rank_presets_v1 WHERE user_id=? AND slot=?').bind(user.id,slot).first();
    if(!row)return deps.json({error:'저장된 편성이 없습니다.'},404);
    const ids=JSON.parse(row.card_ids);
    if(!Array.isArray(ids)||ids.length!==5||new Set(ids.map(String)).size!==5)return deps.json({error:'편성을 다시 저장하세요.'},409);
    const owned=await env.DB.prepare(`SELECT card_id FROM user_cards WHERE user_id=? AND quantity>0 AND card_id IN (${ids.map(()=>'?').join(',')})`).bind(user.id,...ids).all();
    if(owned.results.length!==5)return deps.json({error:'현재 보유하지 않은 카드가 있습니다. 편성을 다시 저장하세요.'},409);
    await deps.validateDeckGradeLimits(env,ids,'PVE 덱');
    await env.DB.prepare('INSERT INTO pve_decks(user_id,card_ids,updated_at) VALUES(?,?,CURRENT_TIMESTAMP) ON CONFLICT(user_id) DO UPDATE SET card_ids=excluded.card_ids,updated_at=CURRENT_TIMESTAMP').bind(user.id,JSON.stringify(ids)).run();
    return deps.json({ok:true,cardIds:ids});
  }
  return deps.json({error:'지원하지 않는 요청입니다.'},404);
}

export const __accountRankTest={PAYOUT,PROGRESS,LEDGER,PERSONAL};

export async function settleRankedHunt(env,userId,source,eventId,coin,reason,season={}){
  const writes=await accountRankAward(env,userId,source,eventId);
  const guard=`EXISTS(SELECT 1 FROM account_rank_receipts_v1 WHERE token=?)`;
  writes.push(env.DB.prepare(`UPDATE users SET coin=coin+CAST(? AS BIGINT) WHERE id=? AND ${guard}`).bind(coin,userId,writes.token),
    env.DB.prepare(`INSERT INTO coin_logs(user_id,change_amount,balance_after,reason) SELECT id,?,coin,? FROM users WHERE id=? AND ${guard}`).bind(coin,reason,userId,writes.token));
  const progression=await seasonAwardStatements(env,{userId,eventId,source:season.source||'HUNT',won:true,monsterId:season.monsterId},{guard,values:[writes.token]});
  writes.push(...progression);
  const cow=await cowTicketAward(env,userId,season.sweep?'PVE_SWEEP':'PVE_HUNT',eventId,{guard,values:[writes.token]});
  const results=await env.DB.batch([...writes,...cow.statements]);
  let cowTicket=cow.ticket,hideoutReward=progression.hideoutAward||null;
  const checkTicket=cowTicket&&cow.statements.length>0&&Number(results[writes.length]?.meta?.changes)===0;
  // The last progression statement seals the salvage receipt. Only replays need a read.
  const checkParts=hideoutReward&&Number(results[writes.length-1]?.meta?.changes)===0;
  if(checkTicket||checkParts){
    const rows=await env.DB.prepare('SELECT key,value FROM app_meta WHERE key IN (?,?)')
      .bind(checkTicket?cowTicket.acquisitionId:null,checkParts?progression.hideoutReceipt:null).all();
    const receipts=new Map(rows.results.map(row=>[row.key,row.value]));
    if(checkTicket&&!receipts.get(cowTicket.acquisitionId)?.startsWith(cowTicket.code+'/'))cowTicket=null;
    if(checkParts){
      const saved=JSON.parse(receipts.get(progression.hideoutReceipt)||'null');
      hideoutReward=saved?.applied?saved.gains:null;
    }
  }
  return {cowTicket,hideoutReward};
}

export async function accountRankIdleSettlement(){
  // Retired expedition cannot award XP, including through stale internal callers.
  return [];
}
