import {randomInt} from 'node:crypto';
import {COW_AREA,COW_REGION,COW_SOLO_CAP} from '../shared/legion-cow-room.mjs';
import {ECLIPSE_EXPEDITION,ECLIPSE_POWER_FACTOR,ECLIPSE_ATTACK_FACTOR,ticketExpedition} from '../shared/legion-ticket-expeditions.mjs';
import {entryTicketBalances,requireEntryTicket,spendEntryTicket,rollEclipseTicket} from './_legion_entry_tickets.js';
import {jointGuard,jointGuardEnd} from './_joint_atomic.js';
import {readCollectionBonuses} from './_collection_bonuses.js';
import {createHuntSession,restoreHuntSession,DIFFICULTIES} from '../preview/sustained-hunt-v2/session.mjs';
import {loadScrapyardV3Snapshot} from './_scrapyard_v3.js';
import {LEGION_HUNT_SETTINGS_KEY,legionHuntAccess,canAccessLegionHunt,legionHuntCatalog,legionHuntTestUsers,searchLegionHuntTestUsers,readLegionHuntPolicy,saveLegionHuntPolicy} from './_legion_hunt_settings.js';
import {claimLegionHuntReward,settleLegionHuntRewards} from './_legion_hunt_rewards.js';
import {readJointBody,jointError,jointResponseError} from './_joint_request.js';
import {LEGION_ENERGY_MAXIMUM} from '../shared/content-energy-v1.mjs';
import {legionHuntEnergyView,legionHuntEnergyBalance as contentEnergy,legionDurationLabel} from '../shared/legion-hunt-energy-v1.mjs';
import {readMiracleDropPercent} from './_miracle_burning.js';
import {readGarageTuningDropParts,legionTuningDropTiers} from './_garage_tuning.js';
import {additionalChallengerResources} from './_challenger_pve_resources.js';
import {readRegionPolicy,saveRegionPolicy,regionAccess,regionBootstrap,regionRewardCatalog,publicRegionHuntPayload,ascendantBossPercent,legionDropPercent} from './_legion_regions.js';
import {LEGION_REGIONS_KEY,regionalDifficulty,regionById} from '../shared/legion-regions-v1.mjs';
import {readSupportBenefits} from './_supporter_benefits.js';
import {SUPPORT_PLAN} from '../shared/server-support-v1.mjs';
import {CHALLENGER_REWARD_MULTIPLIER} from '../shared/challenger-pve-rewards-v1.mjs';
import {LEGION_COIN_CAPS,createLegionCoins,legionCoinSummary} from '../shared/legion-hunt-coins-v1.mjs';
import {saveLegionCoinProgress} from './_legion_hunt_coins.js';
import {EXTREME_PULSE_KEY} from '../shared/extreme-burning-v1.mjs';
const TTL=30*60*1000;
const ACTIONS={start:['difficulty','version','regionId'],begin:['id'],reveal:['id','seq','seqs'],claim:['id','dropId','token','x','y'],finish:['id','seq'],cancel:['id'],recover:[]};
// Five-row CMS documents predate Ruin. Inherit their live loot without adding a public difficulty to those maps.
function eclipseSoloDifficulty(difficulties){
  const ruin=regionalDifficulty('ruin'),configured=difficulties.find(d=>d.id===ruin.id);
  const calamity=difficulties.find(d=>d.id==='calamity');
  const base={...ruin,...configured};
  return {...base,name:'개기식 · 최상위',recommendation:'파멸 돌파 편성 권장 · 마지막 30초 보스전',
    power:Math.round(base.power*ECLIPSE_POWER_FACTOR),bossPower:Math.round(base.bossPower*ECLIPSE_POWER_FACTOR),
    attack:Math.round(base.attack*ECLIPSE_ATTACK_FACTOR),
    loot:configured?.loot||{...calamity.loot,bossStones:calamity.loot.bossStones*CHALLENGER_REWARD_MULTIPLIER}};
}
export function legionHuntEnergy(run,at,support=null,user=null){
  const bonus=support?.active&&support.startsAt<=at&&support.endsAt>at?SUPPORT_PLAN.extraLegionEntries:0,maximum=LEGION_ENERGY_MAXIMUM+bonus+(support?.hideout?.legionEnergy||0);
  const day=new Date(at+9*3600000).toISOString().slice(0,10),legacy=user?.role==='OWNER'?run?.coinDaily:run?.daily;
  const used=legacy?.day===day?Number(legacy.used):0;
  if(!Number.isSafeInteger(used)||used<0||used>LEGION_ENERGY_MAXIMUM+SUPPORT_PLAN.extraLegionEntries+6)throw jointError('HUNT_ENTRIES_UNAVAILABLE','행동력 기록을 확인할 수 없습니다.',503);
  return legionHuntEnergyView(run?.energy,{at,maximum,initial:Math.max(0,maximum-used),clockUpgrades:support?.hideout?.clockUpgrades??[]});
}
// Apply missed activations at their original times, before later recharge or entry debits.
export function restoreExtremeLegionEnergy(run,pulses,at,support,user){
  const last=Number(run?.extremeEnergyGeneration||0);
  const pending=pulses.filter(p=>p.generation>last&&p.at<=at);
  if(!pending.length)return run;
  let next={...run};
  for(const pulse of pending){
    const balance=legionHuntEnergy(next,pulse.at,support,user);
    const current=Math.min(balance.maximum,balance.current+1);
    next.energy={version:1,current,maximum:balance.maximum,updatedAt:current===balance.maximum?balance.serverNow:balance.updatedAt};
    next.extremeEnergyGeneration=pulse.generation;
  }
  return next;
}
export function legionHuntEntries(run,at,user,support=null){
  const energy=legionHuntEnergy(run,at,support,user),unlimited=user?.role==='OWNER';
  return {...energy,unlimited,limit:unlimited?null:energy.maximum,remaining:unlimited?null:energy.current,hideoutBonus:support?.hideout?.legionEnergy||0,...(support?.active?{supporterBonus:SUPPORT_PLAN.extraLegionEntries}:{})};
}
function requireEntry(entries){
  if(!entries.unlimited&&entries.current<=0)throw jointError('HUNT_ENERGY_EMPTY','행동력이 부족합니다. '+legionDurationLabel(entries.rechargeMs)+'마다 1회 충전됩니다.',409);
}
function coinEntries(run,at,support,user){return legionHuntEnergy(run,at,support,user);}
function requireAccess(policy,user){
  const access=legionHuntAccess(policy);
  if(!access.ownerEnabled)throw jointError('HUNT_CLOSED','군단토벌은 현재 운영하지 않습니다.',423);
  if(!canAccessLegionHunt(policy,user))throw jointError('HUNT_TEST_ONLY','군단토벌은 지정된 테스트 참여자만 이용할 수 있습니다.',403);
  return access;
}
async function accountSnapshot(env,user,deps){
  try{return await loadScrapyardV3Snapshot(env,user,deps);}
  catch(error){
    if(error.code==='SCRAPYARD_V3_DECK'||/덱|보유하지 않은/.test(error.message||''))throw jointError('HUNT_DECK','저장된 PVE 덱 5장을 확인해 주세요. 편성을 저장한 뒤 다시 불러오세요.',409);
    throw error;
  }
}
const idValid=id=>typeof id==='string'&&/^[0-9a-f-]{36}$/.test(id);
async function loadRun(env,key){
  const row=await env.DB.prepare('SELECT (SELECT value FROM app_meta WHERE key=?) AS value,(SELECT value FROM app_meta WHERE key=?) AS pulses').bind(key,EXTREME_PULSE_KEY).first();
  try{return {raw:row?.value??null,run:row?.value?JSON.parse(row.value):null,pulses:JSON.parse(row?.pulses||'[]'),pulseRaw:row?.pulses??null};}catch{throw jointError('HUNT_SESSION_UNAVAILABLE','원정 기록을 읽을 수 없습니다. 다시 출전하세요.',503);}
}
async function saveRun(env,key,before,run,expectedPulses){
  const raw=JSON.stringify(run);
  const check=expectedPulses===undefined?'':' AND (SELECT value FROM app_meta WHERE key=?) IS NOT DISTINCT FROM ?';
  const checkArgs=expectedPulses===undefined?[]:[EXTREME_PULSE_KEY,expectedPulses];
  const statement=before===null?env.DB.prepare('INSERT INTO app_meta(key,value,updated_at) VALUES(?,?,CURRENT_TIMESTAMP) ON CONFLICT(key) DO NOTHING').bind(key,raw):
    env.DB.prepare('UPDATE app_meta SET value=?,updated_at=CURRENT_TIMESTAMP WHERE key=? AND value=?'+check).bind(raw,key,before,...checkArgs);
  if(Number((await statement.run()).meta?.changes)!==1)throw jointError('HUNT_SESSION_CONFLICT','다른 요청을 처리 중입니다. 같은 요청으로 다시 시도하세요.',409);
  return {raw,run};
}
async function settleRun(env,user,{key,before,policyRaw,access}){
  if(!before.run.liveRewards){
    const saved=await saveRun(env,key,before.raw,{...before.run,rewardStatus:'SETTLED'});
    return {saved,result:saved.run.state.receipt};
  }
  if(!access.liveRewards)throw jointError('HUNT_REWARD_PAUSED','보상 지급이 일시 중지됐습니다. 종료 기록은 보관되며 재개 후 정산됩니다.',423);
  let regionPolicyRaw=null;
  if(before.run.state.policy.regionId){const current=await readRegionPolicy(env);if(current.policy.mode!=='ON')throw jointError('HUNT_REWARD_PAUSED','지역 보상 지급이 일시 중지됐습니다. 원정 기록은 보관됩니다.',423);regionPolicyRaw=current.raw;}
  const result=await settleLegionHuntRewards(env,user,{key,before:before.raw,run:before.run,policyRaw,regionPolicyRaw});
  return {saved:await loadRun(env,key),result};
}
// Plan the same interrupted-run transition for a personal return and a confirmed
// party departure. The caller commits it with its own compare-and-swap.
export function interruptedLegionRun(run,user,at,support,{keepCollected=false}={}){
  const state=run?.state;
  if(!state||state.receipt)return run;
  const hasCoins=Number(run.coins?.paid||0)>0;
  const acknowledgedResult=keepCollected&&state.timeline?.[state.lastAck-1]?.type==='RESULT';
  const consumeEntry=hasCoins||(keepCollected&&state.inventory?.length>0)||acknowledgedResult;
  if(consumeEntry&&run.rewardTiming==='FINISH'&&state.startedAt!=null){
    // Freeze only acknowledged progress. Settlement may run later without
    // rolling unseen drops or crediting coins already paid by reveal.
    const session=restoreHuntSession({...state,ended:false},{now:()=>at});
    Object.assign(session.finish(state.lastAck,{collectedOnly:true}),{
      previewOnly:run.liveRewards!==true,liveRewards:false,
      entries:legionHuntEntries(run,at,user,support),...legionCoinSummary(run.coins)
    });
    return {...run,entry:{...run.entry,status:'CONSUMED'},rewardStatus:'PENDING',finishRequestedAt:at,state:session.exportState()};
  }
  if(run.interruption)return run;
  const charged=run.entry?run.entry.charged:state.startedAt!=null&&user.role!=='OWNER';
  const day=run.entry?.day||(state.startedAt!=null?new Date(state.startedAt+9*3600000).toISOString().slice(0,10):null);
  const refund=!consumeEntry&&charged&&run.daily?.day===day&&Number(run.daily.used)>0;
  const daily=refund?{...run.daily,used:run.daily.used-1}:run.daily;
  const coinRefund=!consumeEntry&&run.entry?.coinCharged&&run.coinDaily?.day===run.entry.coinDay&&run.coinDaily.used>0;
  const coinDaily=coinRefund?{...run.coinDaily,used:run.coinDaily.used-1}:run.coinDaily;
  const balance=legionHuntEnergy(run,at,support,user);
  const energyRefund=!consumeEntry&&(run.entry?.energyCharged??(charged||run.entry?.coinCharged));
  const energy=contentEnergy({...balance,current:Math.min(balance.maximum,balance.current+(energyRefund?1:0))},{at,maximum:balance.maximum,clockUpgrades:balance.clockUpgrades});
  const interruption={id:state.id,kind:'INTERRUPTED',at,refunded:!!energyRefund,day,...legionCoinSummary(run.coins)};
  return {...run,daily,coinDaily,energy,entry:{...run.entry,charged:!!charged,day,status:consumeEntry||run.entry?.cowTicket||run.entry?.ticketCode?'CONSUMED':'REFUNDED'},interruption,state:{...state,ended:true}};
}
async function recoverRun(env,user,{key,before,policyRaw,access,at,support}){
  const run=interruptedLegionRun(before.run,user,at,support);
  const saved=run===before.run?before:await saveRun(env,key,before.raw,run);
  if(run?.rewardTiming==='FINISH'&&run.state?.receipt&&run.rewardStatus!=='SETTLED'){
    const settled=await settleRun(env,user,{key,before:saved,policyRaw,access});
    return {...settled,recovery:{kind:'SETTLED',receipt:settled.result}};
  }
  return {saved,recovery:saved===before?null:run.interruption};
}
export async function handleLegionHunt({path,request,env,deps}){
  if(!path.startsWith('legion-hunt/')&&!['admin/legion-hunt','admin/legion-hunt/test-users','admin/legion-hunt/regions'].includes(path))return null;
  const json=deps.json;
  try{
    const user=await deps.authenticate(request,env);
    if(!user)throw jointError('JOINT_AUTH','로그인이 필요합니다.',401);
    if(path==='admin/legion-hunt'||path==='admin/legion-hunt/test-users'||path==='admin/legion-hunt/regions'){
      if(user.role!=='OWNER')throw jointError('JOINT_PERMISSION','운영 설정은 OWNER만 변경할 수 있습니다.',403);
      if(path==='admin/legion-hunt/regions'){
        if(request.method==='GET'){const [{policy},catalog]=await Promise.all([readRegionPolicy(env),legionHuntCatalog(env)]);return json({ok:true,policy,catalog,...regionBootstrap({...policy,mode:'TEST'},user),mode:policy.mode});}
        if(request.method!=='PATCH')return json({error:'지원하지 않는 요청입니다.'},405);
        const body=await readJointBody(request,{maxBytes:655360,fields:['policy']});
        return json({ok:true,policy:await deps.withUserMutationLock(env,user.id,path,()=>saveRegionPolicy(env,user,body.policy))});
      }
      if(path==='admin/legion-hunt/test-users'){
        if(request.method!=='GET')return json({error:'지원하지 않는 요청입니다.'},405);
        return json({ok:true,users:await searchLegionHuntTestUsers(env,new URL(request.url).searchParams.get('q'))});
      }
      if(request.method==='GET'){
        const [{policy},catalog]=await Promise.all([readLegionHuntPolicy(env),legionHuntCatalog(env)]);
        return json({ok:true,access:legionHuntAccess(policy),policy,catalog,coinCaps:LEGION_COIN_CAPS,testUsers:await legionHuntTestUsers(env,policy.testUserIds)});
      }
      if(request.method!=='PATCH')return json({error:'지원하지 않는 요청입니다.'},405);
      const body=await readJointBody(request,{maxBytes:131072,fields:['policy']});
      const policy=await deps.withUserMutationLock(env,user.id,path,()=>saveLegionHuntPolicy(env,user,body.policy));
      return json({ok:true,access:legionHuntAccess(policy),policy});
    }
    const action=path.slice('legion-hunt/'.length);
    const now=deps.now||Date.now,key='legion_hunt_owner_session_v1:'+Number(user.id);
    if(action==='status'&&request.method==='GET'){
      const {policy}=await readLegionHuntPolicy(env);
      return json({ok:true,access:legionHuntAccess(policy),canEnter:canAccessLegionHunt(policy,user)});
    }
    if(action==='bootstrap'&&['GET','POST'].includes(request.method)){
      const recovering=request.method==='POST';
      if(recovering)await readJointBody(request,{maxBytes:4096,fields:[]});
      const {policy,access,support,saved,recovery}=await deps.withUserMutationLock(env,user.id,path,async()=>{
        const {policy,raw:policyRaw}=await readLegionHuntPolicy(env);
        const access=recovering?legionHuntAccess(policy):requireAccess(policy,user);
        const [support,loaded]=await Promise.all([readSupportBenefits(env,user.id,now()),loadRun(env,key)]);
        let saved=loaded,recovery=null;
        const restored=restoreExtremeLegionEnergy(saved.run,saved.pulses,now(),support,user);
        if(restored!==saved.run)saved=await saveRun(env,key,saved.raw,restored);
        if(recovering){
          const result=await recoverRun(env,user,{key,before:saved,policyRaw,access,at:now(),support});
          saved=result.saved;recovery=result.recovery;
        }
        if(!saved.run?.energy)saved=await saveRun(env,key,saved.raw,{...saved.run,energy:legionHuntEnergy(saved.run,now(),support,user)});
        return {policy,access,support,saved,recovery};
      });
      if(recovering)requireAccess(policy,user);
      const [squad,expansion,ticketBalances]=await Promise.all([
        accountSnapshot(env,user,deps).then(loadout=>({loadout,loadoutError:null})).catch(error=>{
          if(error.code!=='HUNT_DECK')throw error;
          return {loadout:null,loadoutError:error.message};
        }),
        readRegionPolicy(env).then(async ({policy:regional})=>{
          const expansion=regionBootstrap(regional,user,regionAccess(regional,user)?await regionRewardCatalog(env):[]);
          if(expansion?.regions.length&&access.liveRewards&&regional.mode==='ON'){
            expansion.regions.push(COW_REGION);
            const {id,name,recommendation,huntDurationMs}=eclipseSoloDifficulty(regional.difficulties);
            expansion.regions.push({...ECLIPSE_EXPEDITION.region,entryDifficulty:{id,name,recommendation,huntDurationMs}});
          }
          return expansion;
        }),
        entryTicketBalances(env.DB,user.id,'solo')
      ]);
      return json({ok:true,access,difficulties:DIFFICULTIES,regionExpansion:expansion,...ticketBalances,cowCoinCap:COW_SOLO_CAP,entries:legionHuntEntries(saved.run,now(),user,support),coinEntries:coinEntries(saved.run,now(),support,user),coinCaps:LEGION_COIN_CAPS,...squad,revision:policy.revision,activeItems:policy.items.filter(i=>i.enabled&&i.weight>0).length,...(recovering?{recovery}:{})});
    }
    if(!Object.hasOwn(ACTIONS,action))return json({error:'군단토벌 경로를 확인하세요.'},404);
    if(request.method!=='POST')return json({error:'지원하지 않는 요청입니다.'},405);
    const body=await readJointBody(request,{maxBytes:4096,fields:ACTIONS[action]});
    const expedition=ticketExpedition(body.regionId);
    if(action==='start'&&!(expedition?body.difficulty===expedition.soloDifficulty:body.regionId?regionById(body.regionId)&&regionalDifficulty(body.difficulty):DIFFICULTIES.some(d=>d.id===body.difficulty)))throw jointError('HUNT_SELECTION','지역과 난이도를 선택하세요.');
    if(action==='start'&&!(body.regionId?body.version===5:[4,5].includes(body.version)))throw jointError('HUNT_CLIENT_UPDATE','군단토벌이 개선됐습니다. 게임을 새로고침한 뒤 입장하세요.',409);
    if(!['start','recover'].includes(action)&&!idValid(body.id))throw jointError('HUNT_SESSION','원정 번호를 확인하세요.');
    return json(await deps.withUserMutationLock(env,user.id,path,async()=>{
      const {policy,raw:policyRaw}=await readLegionHuntPolicy(env),access=action==='recover'?legionHuntAccess(policy):requireAccess(policy,user);
      let before=await loadRun(env,key),recovery=null;
      const pulseRaw=before.pulseRaw;
      const support=['start','begin','recover','cancel','finish'].includes(action)?await readSupportBenefits(env,user.id,now()):null;
      if(['start','begin','recover','cancel','finish'].includes(action)){
        const restored=restoreExtremeLegionEnergy(before.run,before.pulses,now(),support,user);
        if(restored!==before.run)before=await saveRun(env,key,before.raw,restored);
      }
      if(action==='recover'||action==='start'){
        const recovered=await recoverRun(env,user,{key,before,policyRaw,access,at:now(),support});before=recovered.saved;recovery=recovered.recovery;
      }
      if(!before.run?.energy&&['start','begin','recover','cancel','finish'].includes(action))before=await saveRun(env,key,before.raw,{...before.run,energy:legionHuntEnergy(before.run,now(),support,user)});
      const entries=legionHuntEntries(before.run,now(),user,support);
      if(action==='recover')return {ok:true,recovery,entries};
      if(action==='start'){
        if(expedition)await requireEntryTicket(env.DB,user.id,expedition,'solo');else requireEntry(entries);
        let regionPolicy=null,regionDifficulty=null,sourceRegionId=body.regionId;
        if(body.regionId){
          regionPolicy=(await readRegionPolicy(env)).policy;
          const enabled=regionPolicy.regions.filter(r=>r.enabled);
          if(expedition&&enabled.length)sourceRegionId=enabled[randomInt(enabled.length)].id;
          if(!regionAccess(regionPolicy,user)||!enabled.some(r=>r.id===sourceRegionId)||expedition&&(!access.liveRewards||regionPolicy.mode!=='ON'))
            throw jointError('HUNT_REGION_CLOSED','선택한 지역은 현재 이용할 수 없습니다.',403);
          regionDifficulty=expedition===ECLIPSE_EXPEDITION?eclipseSoloDifficulty(regionPolicy.difficulties):regionPolicy.difficulties.find(d=>d.id===body.difficulty);
          if(!regionDifficulty)throw jointError('HUNT_SELECTION','아직 개방되지 않은 지역 난이도입니다.',400);
        }
        const d=regionDifficulty||policy.difficulties.find(r=>r.id===body.difficulty);
        if(!d)throw jointError('HUNT_POLICY_UNAVAILABLE','난이도별 드랍 설정을 확인하세요.',503);
        const snapshot=await accountSnapshot(env,user,deps);
        const [miracleDropPercent,collection]=await Promise.all([readMiracleDropPercent(env),readCollectionBonuses(env,user.id)]);
        const collectionPercent=collection.totals.dropPercent;
        const scale=pct=>expedition?Math.min(100,pct*expedition.dropFactor):pct;
        const boosted=(base,equipment=false)=>scale(legionDropPercent(base,miracleDropPercent,collectionPercent+(equipment?(collection.hideout?.mercenaryEquipmentPercent||0):0)));
        const paying=access.liveRewards&&(!regionPolicy||regionPolicy.mode==='ON');
        const coins=createLegionCoins(sourceRegionId,body.difficulty,{live:paying,bonusPercent:collection.totals.coinPercent});
        if(body.regionId===COW_AREA)coins.cap=COW_SOLO_CAP;
        const regionLoot=regionDifficulty?{...regionDifficulty.loot}:null;
        if(regionLoot)for(const key of ['stonePercent','eliteStonePercent','eliteSetPercent','bossSetPercent','bossUniquePercent'])regionLoot[key]=boosted(regionLoot[key],['eliteSetPercent','bossSetPercent','bossUniquePercent'].includes(key));
        const ascendant=regionPolicy?.ascendantDrops?.enabled===true;
        const [items,tuningParts]=await Promise.all([
          regionPolicy?regionRewardCatalog(env,{live:paying,ascendant}):policy.items,
          ascendant?readGarageTuningDropParts(env):[]
        ]);
        const dropPolicy=regionPolicy?{regionLoot,dropLifeMs:regionLoot.lifetimeSeconds*1000,items}:{dropChance:boosted(d.dropPercent)/100,bossDropChance:boosted(d.bossDropPercent)/100,dropLifeMs:d.lifetimeSeconds*1000,items};
        if(ascendant){
          const tiers=regionPolicy.ascendantDrops.tiers.map(row=>({tier:row.tier,bossPercent:ascendantBossPercent(row.expectedRuns,miracleDropPercent,collectionPercent+(collection.hideout?.mercenaryEquipmentPercent||0))}));
          dropPolicy.ascendantDrops=tiers.map(row=>({...row,bossPercent:scale(row.bossPercent)}));
          const tier10=tiers.find(row=>row.tier===10).bossPercent;
          dropPolicy.tuningDrops=expedition===ECLIPSE_EXPEDITION?legionTuningDropTiers(tuningParts,tier10,expedition.dropFactor):legionTuningDropTiers(tuningParts,scale(tier10));
        }
        if(expedition)dropPolicy.sourceRegionId=sourceRegionId;
        const fieldDrops=regionPolicy?.regions.find(r=>r.id===sourceRegionId)?.fieldDrops;
        if(fieldDrops){
          const field=fieldDrops.difficulties.find(r=>r.id===body.difficulty)||
            (expedition===ECLIPSE_EXPEDITION&&fieldDrops.difficulties.find(r=>r.id==='calamity'));
          dropPolicy.fieldDrops={items:fieldDrops.items,dropChance:boosted(field.dropPercent)/100,bossDropChance:boosted(field.bossDropPercent)/100};
          if(body.difficulty==='ruin')dropPolicy.challengerResourceCodes=await additionalChallengerResources(env.DB,fieldDrops.items.filter(i=>i.type==='INVENTORY_ITEM').map(i=>i.ref));
          dropPolicy.dropLifeMs=field.lifetimeSeconds*1000;
        }
        dropPolicy.coinCap=coins.cap;
        const session=(deps.createSession||createHuntSession)({snapshot,...body,regionDifficulty,now,dropPolicy});
        await saveRun(env,key,before.raw,{extremeEnergyGeneration:before.run?.extremeEnergyGeneration||0,daily:before.run?.daily||null,coinDaily:before.run?.coinDaily||null,energy:legionHuntEnergy(before.run,now(),support,user),coins,expiresAt:now()+TTL,configRevision:policy.revision,regionRevision:regionPolicy?.revision??null,liveRewards:paying,rewardTiming:'FINISH',entry:{charged:false,status:'READY'},state:session.exportState()});
        return {ok:true,id:session.id,payload:publicRegionHuntPayload(session.payload),entries,...legionCoinSummary(coins),access:{...access,liveRewards:paying,...(regionPolicy&&!paying?{mode:'TEST'}:{})},recovery,configRevision:policy.revision};
      }
      if(!before.run||before.run.state?.id!==body.id)throw jointError('HUNT_SESSION_EXPIRED','원정이 만료됐습니다. 입장 화면에서 복구 후 다시 출전하세요.',409);
      if(action==='cancel'){
        const recovered=await recoverRun(env,user,{key,before,policyRaw,access,at:now(),support});
        return {cancelled:!recovered.saved.run.state.receipt,recovery:recovered.recovery,entries:legionHuntEntries(recovered.saved.run,now(),user,support)};
      }
      if(before.run.state.receipt){
        if(action==='finish')return before.run.rewardTiming==='FINISH'&&before.run.rewardStatus!=='SETTLED'?(await settleRun(env,user,{key,before,policyRaw,access})).result:before.run.state.receipt;
        throw jointError('HUNT_ENDED','이미 종료된 원정입니다.',409);
      }
      if(before.run.interruption||before.run.expiresAt<=now())throw jointError('HUNT_SESSION_EXPIRED','원정이 중단됐습니다. 입장 화면에서 행동력을 복구해 주세요.',409);
      const session=restoreHuntSession(before.run.state,{now});
      let result,entryExpedition=null,entryRegionRaw;
      if(action==='begin'){
        if(before.run.state.startedAt===null&&!before.run.state.ended){
          entryExpedition=ticketExpedition(before.run.state.policy.regionId);
          if(entryExpedition){
            const paused=entryExpedition.region.name+' 입장이 일시 중지됐습니다.';
            if(!access.liveRewards||!before.run.liveRewards)throw jointError('HUNT_REGION_CLOSED',paused,423);
            const [regional]=await Promise.all([readRegionPolicy(env),requireEntryTicket(env.DB,user.id,entryExpedition,'solo')]);
            if(regional.policy.mode!=='ON'||!regional.policy.regions.some(r=>r.enabled&&r.id===before.run.state.policy.sourceRegionId)||
              entryExpedition!==ECLIPSE_EXPEDITION&&!regional.policy.difficulties.some(d=>d.id===entryExpedition.soloDifficulty))throw jointError('HUNT_REGION_CLOSED',paused,423);
            entryRegionRaw=regional.raw;
          }else requireEntry(entries);
          const balance=legionHuntEnergy(before.run,now(),support,user);
          const coinEligible=!!(before.run.coins?.live&&access.liveRewards&&(entryExpedition||balance.current>0));
          const charged=!entryExpedition&&(!entries.unlimited||coinEligible);
          before.run.energy=contentEnergy({...balance,current:balance.current-(charged?1:0)},{at:now(),maximum:balance.maximum,clockUpgrades:balance.clockUpgrades});
          before.run.entry={charged:!entryExpedition&&!entries.unlimited,energyCharged:charged,status:'RESERVED',...(entryExpedition?{ticketCode:entryExpedition.tickets.solo.code}:{})};
          if(before.run.liveRewards&&access.liveRewards&&entryExpedition!==ECLIPSE_EXPEDITION){
            const ticket=await rollEclipseTicket(env.DB);
            if(ticket)before.run.entry.eclipseTicket=ticket;
          }
          if(before.run.coins)before.run.coins.eligible=coinEligible;
        }
        result={...session.begin(),entries:legionHuntEntries(before.run,now(),user,support),...legionCoinSummary(before.run.coins)};
      }
      if(action==='reveal'){
        if(body.seqs!==undefined&&body.seq!==undefined)throw jointError('HUNT_DROP_BATCH','드랍 확인 요청을 다시 확인하세요.');
        if(before.run.state.magnet&&before.run.liveRewards&&!access.liveRewards)throw jointError('HUNT_REWARD_PAUSED','실계정 보상 지급이 중지됐습니다. 운영 모드를 확인해 주세요.',423);
        result=body.seqs!==undefined?session.revealMany(body.seqs):session.reveal(body.seq);
        if(before.run.state.magnet){result.pendingRewards=before.run.liveRewards===true;result.liveRewards=false;}
      }
      if(action==='claim'){
        result=session.claim(body);
        if(before.run.state.claims?.some(([id])=>id===body.dropId))return result;
        // TEST sessions never become paying sessions after an operator mode change.
        if(before.run.liveRewards===true){
          if(!access.liveRewards)throw jointError('HUNT_REWARD_PAUSED','실계정 보상 지급이 중지됐습니다. 운영 모드를 확인해 주세요.',423);
          if(before.run.rewardTiming!=='FINISH')return claimLegionHuntReward(env,user,{key,before:before.raw,run:{...before.run,state:session.exportState()},policyRaw,result});
          result.pendingRewards=true;
        }
        result.liveRewards=false;
      }
      if(action==='finish'){
        result=Object.assign(session.finish(body.seq),{previewOnly:before.run.liveRewards!==true,liveRewards:false,entries});
        if(before.run.rewardTiming==='FINISH'){
          const finished={...before.run,entry:{...before.run.entry,status:'CONSUMED'},rewardStatus:'PENDING',finishRequestedAt:now(),state:session.exportState()};
          before=(await saveLegionCoinProgress(env,user,{key,before:before.raw,run:finished,policyRaw,access,saveRun})).saved;
          return (await settleRun(env,user,{key,before,policyRaw,access})).result;
        }
        result.liveRewards=before.run.liveRewards===true;
      }
      const next={...before.run,state:session.exportState()};
      if(action==='reveal'||action==='finish'){
        const credited=await saveLegionCoinProgress(env,user,{key,before:before.raw,run:next,policyRaw,access,saveRun});
        Object.assign(result,credited.summary);
      }else if(entryExpedition){
        const db=env.DB,tag=crypto.randomUUID(),raw=JSON.stringify({...next,writeToken:tag});
        try{await db.batch([
          ...(db.dialect==='postgres'?[db.prepare('SELECT id FROM users WHERE id=? FOR UPDATE').bind(user.id)]:[]),
          db.prepare('UPDATE app_meta SET value=?,updated_at=CURRENT_TIMESTAMP WHERE key=? AND value=?').bind(raw,key,before.raw),
          jointGuard(db,tag,'EXISTS(SELECT 1 FROM app_meta WHERE key=? AND value=?) AND EXISTS(SELECT 1 FROM app_meta WHERE key=? AND value=?) AND EXISTS(SELECT 1 FROM app_meta WHERE key=? AND value=?)',[key,raw,LEGION_HUNT_SETTINGS_KEY,policyRaw,LEGION_REGIONS_KEY,entryRegionRaw]),
          ...spendEntryTicket(db,user.id,entryExpedition,'solo',body.id),jointGuardEnd(db,tag)
        ]);}catch{throw jointError(entryExpedition.region.id===COW_AREA?'HUNT_COW_ENTRY_RETRY':'HUNT_ECLIPSE_ENTRY_RETRY','입장 상태를 다시 확인해 주세요.',409);}
      }else await saveRun(env,key,before.raw,next,action==='begin'?pulseRaw:undefined);
      return result;
    }));
  }catch(error){
    if(error.code?.startsWith('HUNT_'))return json({ok:false,code:error.code,error:error.message},error.status||400);
    if(/^(?:HUNT_|INVALID_HUNT_|INVALID_DROP_|DROP_)[A-Z_]+$/.test(error.message||''))return json({ok:false,code:error.message,error:error.message},409);
    return jointResponseError(error,json);
  }
}
