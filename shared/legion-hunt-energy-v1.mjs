import {contentEnergy,CONTENT_ENERGY_RECHARGE_MS as BASE} from './content-energy-v1.mjs';
const november25Event=Object.freeze({
  startsAt:Date.parse('2026-11-16T11:16:00+09:00'),
  endsAt:Date.parse('2026-11-26T00:00:00+09:00'),
  label:'회복시간 50% 단축 · 11월 25일 23:59까지'
});
const november29Event=Object.freeze({
  startsAt:Date.parse('2026-11-27T18:20:00+09:00'),
  endsAt:Date.parse('2026-11-30T00:00:00+09:00'),
  label:'회복시간 50% 단축 · 11월 29일 23:59까지'
});
export const LEGION_RECOVERY_EVENT=Object.freeze({
  startsAt:Date.parse('2026-12-02T13:10:00+09:00'),
  endsAt:Date.parse('2026-12-10T00:00:00+09:00'),
  label:'회복시간 50% 단축 · 12월 9일 23:59까지',
  poster:'/assets/ui/legion-regions-v1/recovery-event-20261209.webp'
});
// Chronological, non-overlapping windows. Stored progress can span the gap.
const recoveryEvents=[november25Event,november29Event,LEGION_RECOVERY_EVENT];
export const LEGION_PARTY_BASE_RECHARGE_MS=6*60*60*1000;
export const legionRecoveryEventAt=at=>recoveryEvents.find(event=>at>=event.startsAt&&at<event.endsAt)??null;
export const legionRecoveryActive=at=>legionRecoveryEventAt(at)!==null;
const eventBoundaries=recoveryEvents.flatMap(event=>[event.startsAt,event.endsAt]);
// 252 units per baseline millisecond keeps the rates for all five clock levels exact.
const WORK_UNITS=252;
function rechargeRate(at,clockUpgrades){
  const level=legionRecoveryActive(at)?5:Math.min(5,clockUpgrades.filter(t=>t<=at).length);
  return WORK_UNITS*10/(10-level);
}
function* rechargePeriods(from,clockUpgrades){
  const boundaries=clockUpgrades.length?[...eventBoundaries,...clockUpgrades].sort((a,b)=>a-b):eventBoundaries;
  let start=from;
  for(const end of boundaries){
    if(end<=start)continue;
    yield {start,end,rate:rechargeRate(start,clockUpgrades)};
    start=end;
  }
  yield {start,end:Infinity,rate:rechargeRate(start,clockUpgrades)};
}
export const legionRechargeMs=(base,at,clockUpgrades=[])=>base*WORK_UNITS/rechargeRate(at,clockUpgrades);
export const legionRecoveryNotice=at=>legionRecoveryEventAt(at)?.label??'';
export function legionDurationLabel(milliseconds){
  const minutes=Math.round(milliseconds/60000),hours=Math.floor(minutes/60),rest=minutes%60;
  return (hours?hours+'시간':'')+(rest?(hours?' ':'')+rest+'분':'');
}
export const legionRechargeLabel=(base,at,clockUpgrades)=>legionDurationLabel(legionRechargeMs(base,at,clockUpgrades));
export function legionRechargeWork(from,to,clockUpgrades=[]){
  if(to<=from)return 0;
  let units=0;
  for(const {start,end,rate} of rechargePeriods(from,clockUpgrades)){
    units+=(Math.min(end,to)-start)*rate;
    if(to<=end)break;
  }
  return Math.floor(units/WORK_UNITS);
}
export function legionRechargeAt(from,work,clockUpgrades=[]){
  if(!Number.isSafeInteger(from)||from<0||!Number.isSafeInteger(work)||work<0)throw Error('Invalid legion recharge progress');
  let remaining=work*WORK_UNITS;
  for(const {start,end,rate} of rechargePeriods(from,clockUpgrades)){
    const available=(end-start)*rate;
    if(remaining<=available)return start+Math.ceil(remaining/rate);
    remaining-=available;
  }
}


const DAY=24*60*60*1000,KST=9*60*60*1000;

export function legionHuntEnergyBalance(record,{at=Date.now(),clockUpgrades=[],...options}={}){
  // Validate the persisted state before applying the daily reset.
  const valid=contentEnergy(record,{...options,at}),maximum=valid.maximum;
  const midnight=Math.floor((at+KST)/DAY)*DAY-KST;
  if(record&&record.updatedAt<midnight)return contentEnergy(null,{at,maximum});
  const source=record??valid,now=Math.max(at,source.updatedAt);
  const steps=Math.floor(legionRechargeWork(source.updatedAt,now,clockUpgrades)/BASE);
  const current=Math.min(maximum,Math.min(maximum,source.current)+steps);
  return {version:1,current,maximum,updatedAt:current===maximum?now:legionRechargeAt(source.updatedAt,steps*BASE,clockUpgrades)};
}
export function legionHuntEnergyView(record,{at=Date.now(),clockUpgrades=record?.clockUpgrades??[],...options}={}){
  const milliseconds=typeof at==='number'?Math.floor(at):at;
  const energy=legionHuntEnergyBalance(record,{...options,at:milliseconds,clockUpgrades});
  return {...energy,...(clockUpgrades.length?{clockUpgrades}:{}),remaining:energy.current,limit:energy.maximum,rechargeMs:legionRechargeMs(BASE,milliseconds,clockUpgrades),
    nextRechargeAt:energy.current<energy.maximum?legionRechargeAt(energy.updatedAt,BASE,clockUpgrades):null,serverNow:milliseconds,
    recoveryEvent:legionRecoveryEventAt(milliseconds)};
}

export function legionHuntEnergyText(view,at=Date.now()){
  if(!view)return '';
  const energy=legionHuntEnergyView(view,{at,maximum:view.maximum});
  const seconds=energy.nextRechargeAt===null?0:Math.max(0,Math.ceil((energy.nextRechargeAt-energy.serverNow)/1000));
  const time=[Math.floor(seconds/3600),Math.floor(seconds%3600/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
  const notice=legionRecoveryNotice(energy.serverNow);
  return `행동력 ${energy.current} / ${energy.maximum} · ${seconds?'다음 충전 '+time:'충전 완료'} · ${legionDurationLabel(energy.rechargeMs)}마다 1회 · 매일 0시 최대 회복${notice?' · '+notice:''}`;
}
