import {emptyRenewedHonors,readTrophyRenewalHonors} from './_trophy_renewal.js';
import {readCnineVipHonor,emptyCnineVipHonor,CNINE_VIP_GOAL} from './_cnine_vip_trophy.js';
import {readNewTrophyMilestones} from './_trophy_milestones.js';
import { readDuoHonors } from './_ranked_duo_honors.js';
import { readPredictionStakeHonors, PREDICTION_TROPHY_GOAL } from './_prediction_trophy.js';
import {readPlayerMilestoneHonors,LICH_CLEAR_GOAL,NOX_CLEAR_GOAL,NOX_HELL_CLEAR_GOAL} from './_milestone_trophies.js';
import {readTrophyManualGrants,applyTrophyManualGrants} from './_trophy_manual_grants.js';
import {readWorldRaidClearHonors,WORLD_RAID_CLEAR_GOAL} from './_world_raid_trophy.js';

const QUALIFIED = "tier_id='challenger' AND final_rank BETWEEN 1 AND 20";
// Include EVERY completed season before marking streaks. An absent player breaks the chain.
export const OFFICIAL = `WITH official AS (
  SELECT s.id,s.season_name,s.completed_at,r.tier_id,r.tier_name,r.final_rank,r.season_score,r.wins,r.losses,
    ROW_NUMBER() OVER (ORDER BY s.started_at,s.id) ordinal
  FROM pvp_season_settlements s LEFT JOIN pvp_season_settlement_ranks r ON r.settlement_id=s.id AND r.user_id=?
  WHERE s.status='COMPLETED' AND s.completed_at IS NOT NULL
)`;
export const RANKED_HONORS_SQL = `${OFFICIAL}, marked AS (
  SELECT *,SUM(CASE WHEN ${QUALIFIED} THEN 0 ELSE 1 END) OVER (ORDER BY ordinal) gap FROM official
), runs AS (
  SELECT gap,COUNT(*) span,MIN(ordinal) start_order,MAX(ordinal) end_order FROM marked WHERE ${QUALIFIED} GROUP BY gap
)
SELECT (SELECT COUNT(*) FROM official WHERE final_rank IS NOT NULL) seasons,
  (SELECT MIN(final_rank) FROM official WHERE final_rank>0) best_rank,
  (SELECT COUNT(*) FROM official WHERE final_rank=1) champion_count,
  (SELECT MIN(completed_at) FROM official WHERE final_rank=1) champion_at,
  COALESCE(MAX(span),0) longest_streak,
  COALESCE(MAX(CASE WHEN end_order=(SELECT MAX(ordinal) FROM official) THEN span ELSE 0 END),0) current_streak,
  (SELECT MIN(o.completed_at) FROM runs r JOIN official o ON o.ordinal=r.start_order+2 WHERE r.span>=3) streak_at
FROM runs`;

export const CLAN_HONORS = `FROM clan_season_settlements x
  JOIN clan_seasons s ON s.id=x.season_id
  JOIN clan_members m ON m.season_id=x.season_id AND m.clan_id=x.champion_clan_id AND m.user_id=?
  JOIN clan_organizations o ON o.id=x.champion_clan_id
  WHERE x.status='COMPLETED' AND x.completed_at IS NOT NULL AND x.reward_status<>'DISABLED_TEST'
    AND s.phase IN ('COMPLETE','CHAMPIONS') AND datetime(m.joined_at)<=datetime(x.completed_at)`;
const n = value => Math.max(0, Number(value) || 0);

export const CHAMPIONS_HONORS_SQL = `SELECT COUNT(DISTINCT r.season_id) wins,MIN(r.completed_at) first_at
        FROM clan_championship_rewards r JOIN clan_championships c ON c.season_id=r.season_id
        JOIN clan_championship_members m ON m.season_id=r.season_id AND m.user_id=r.user_id AND m.clan_id=c.winner_clan_id
        WHERE r.user_id=? AND r.reward_type='CLAN_CHAMPIONS_TROPHY' AND r.reward_amount=1 AND r.status='SENT'
          AND c.status='COMPLETED' AND c.completed_at IS NOT NULL AND c.reward_status<>'DISABLED_TEST'`;

export function trophyHonors({ stats = {}, clanStats = {}, champions = {}, duo = {}, prediction = {}, lichClear = {}, noxClear = {}, noxHellClear = {}, worldRaid = {}, blueEmpire = {}, limitedEdition = {}, loyalServicePost = {}, cnineVip = {} }) {
  return {
      ...emptyRenewedHonors(),
      CNINE_VIP: {count:n(cnineVip.count),progress:n(cnineVip.progress),goal:CNINE_VIP_GOAL,acquiredAt:null},
      DUO_CHALLENGER: { count: n(duo.count), acquiredAt: duo.acquiredAt, progress: n(duo.count), goal: 1 },
      CLAN_CHAMPION: { count: n(clanStats.wins), acquiredAt: clanStats.first_at || null, progress: n(clanStats.wins), goal: 1 },
      CHALLENGER_STREAK_3: { count: n(stats.longest_streak) >= 3 ? 1 : 0, acquiredAt: stats.streak_at || null, progress: n(stats.current_streak), goal: 3 },
      RANKED_CHAMPION: { count: n(stats.champion_count), acquiredAt: stats.champion_at || null, progress: n(stats.champion_count), goal: 1 },
      CLAN_CHAMPIONS_TROPHY: { count: n(champions.wins), acquiredAt: champions.first_at || null, progress: n(champions.wins), goal: 1 },
      PREDICTION_STAKE_300T: { count: n(prediction.count), acquiredAt: prediction.acquiredAt || null, progress: n(prediction.progress), goal: PREDICTION_TROPHY_GOAL },
      LICH_KING_CLEAR_1000: {count:n(lichClear.count),acquiredAt:lichClear.acquiredAt||null,progress:n(lichClear.progress),goal:LICH_CLEAR_GOAL},
      NOX_CLEAR_30: {count:n(noxClear.count),acquiredAt:noxClear.acquiredAt||null,progress:n(noxClear.progress),goal:NOX_CLEAR_GOAL},
      NOX_HELL_CLEAR_3: {count:n(noxHellClear.count),acquiredAt:noxHellClear.acquiredAt||null,progress:n(noxHellClear.progress),goal:NOX_HELL_CLEAR_GOAL},
      BLUE_EMPIRE_20: {count:n(blueEmpire.count),acquiredAt:blueEmpire.acquiredAt||null,progress:n(blueEmpire.progress),goal:20},
      LIMITED_EDITION_80: {count:n(limitedEdition.count),acquiredAt:null,progress:n(limitedEdition.progress),goal:n(limitedEdition.goal),total:n(limitedEdition.total)},
      LOYAL_SERVICE_POST_20: {count:n(loyalServicePost.count),acquiredAt:loyalServicePost.acquiredAt||null,progress:n(loyalServicePost.progress),goal:20},
      WORLD_RAID_CLEAR_5000: {count:n(worldRaid.count),acquiredAt:worldRaid.acquiredAt||null,progress:n(worldRaid.progress),goal:WORLD_RAID_CLEAR_GOAL}
    };
}

export async function readTrophyHonors(env, userId, {newMilestoneCodes,newTrophyCodes} = {}) {
  const [stats, clanStats, champions, duo, prediction, playerMilestones, worldRaid, manualGrants, milestones, renewal, cnineVip] = await Promise.all([
    env.DB.prepare(RANKED_HONORS_SQL).bind(userId).first(),
    env.DB.prepare(`SELECT COUNT(*) wins,MIN(x.completed_at) first_at ${CLAN_HONORS}`).bind(userId).first(),
    env.DB.prepare(CHAMPIONS_HONORS_SQL).bind(userId).first(),
    readDuoHonors(env, userId),
    readPredictionStakeHonors(env, userId),readPlayerMilestoneHonors(env,userId),readWorldRaidClearHonors(env,userId),readTrophyManualGrants(env,userId),readNewTrophyMilestones(env,userId,{codes:newMilestoneCodes}),readRenewedTrophyHonors(env,userId,{newCodes:newTrophyCodes}),
    newTrophyCodes===undefined||newTrophyCodes.includes('CNINE_VIP')?readCnineVipHonor(env,userId):emptyCnineVipHonor()
  ]);
  return applyTrophyManualGrants({...trophyHonors({ stats: stats || {}, clanStats: clanStats || {}, champions: champions || {}, duo, prediction, ...playerMilestones, worldRaid, ...milestones, cnineVip }),...renewal},manualGrants);
}

export const readRenewedTrophyHonors=(env,userId,options={})=>readTrophyRenewalHonors(env,userId,{rankedSql:RANKED_HONORS_SQL,clanSql:CLAN_HONORS,championsSql:CHAMPIONS_HONORS_SQL,...options});
