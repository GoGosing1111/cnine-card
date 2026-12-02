import {jointError} from './_joint_request.js';
import {jointGuard,jointGuardEnd} from './_joint_atomic.js';

export const packageCoinKey=userId=>'support_package_coin_v1:'+Number(userId);
const GRANT='시즌패스 패키지 구매 ',BET='코인 승부예측 참여';
const safe=n=>Number.isSafeInteger(n)&&n>=0;
const MAX_COIN=9223372036854775807n;
const auctionIdPattern='(?:\\d+|U[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})';
const auctionReserveReason=new RegExp('^경매 (?:#(\\d+)|(U[0-9a-f-]{36})) 누적 입찰$');
const auctionRefundReason=new RegExp('^경매 (?:#(\\d+)|(U[0-9a-f-]{36})) (?:유찰·차순위 환급|운영자 무효 전액 환불)$');
function coinInteger(value,message,minimum=0n){
 const text=String(value??'');
 if(typeof value==='number'&&!Number.isSafeInteger(value)||!(/^-?\d+$/).test(text))throw Error(message);
 const amount=BigInt(text);if(amount<minimum||amount>MAX_COIN)throw Error(message);
 return amount;
}
const limitedCoins=(amount,limit)=>amount<BigInt(limit)?amount:BigInt(limit);
const exactValue=n=>n<=BigInt(Number.MAX_SAFE_INTEGER)?Number(n):n.toString();
const validCoins=n=>{try{coinInteger(n,'Invalid package coins');return true;}catch{return false;}};
const empty=()=>({version:1,revision:0,cursor:0,restricted:0,auctionReserved:{},precredited:null});
function validate(state){
 if(state.version!==1||!safe(state.revision)||!safe(state.cursor)||!validCoins(state.restricted)||!state.auctionReserved||typeof state.auctionReserved!=='object'||Array.isArray(state.auctionReserved)||Object.entries(state.auctionReserved).some(([id,n])=>!new RegExp('^'+auctionIdPattern+'$').test(id)||!validCoins(n)))throw Error('Invalid package coin accounting');
 return state;
}
// Coin logs are the existing authoritative debit ledger. Ordinary spending uses
// package coins first; prediction debits never reduce the restricted balance.
// Auction reservations retain their origin when a losing/cancelled bid is refunded.
export function reconcilePackageCoinLogs(before,logs){
 const state=structuredClone(validate(before));
 for(const row of logs){
  const amount=coinInteger(row.change_amount,'Invalid package coin log',-MAX_COIN-1n),id=Number(row.id),reason=String(row.reason||'');
  if(!safe(id)||id<=state.cursor)throw Error('Invalid package coin log');
  state.cursor=id;
  if(amount>0n&&reason.startsWith(GRANT)){
   if(reason.slice(GRANT.length)===state.precredited)state.precredited=null;
   else state.restricted=exactValue(coinInteger(state.restricted,'Invalid package balance')+amount);
  }else if(amount<0n&&reason!==BET){
   const consumed=limitedCoins(-amount,state.restricted);state.restricted=exactValue(BigInt(state.restricted)-consumed);
   const auction=reason.match(auctionReserveReason),key=auction?.[1]||auction?.[2];
   if(key&&consumed)state.auctionReserved[key]=exactValue(BigInt(state.auctionReserved[key]||0)+consumed);
  }else if(amount>0n){
   const refund=reason.match(auctionRefundReason),key=refund?.[1]||refund?.[2];
   if(key){const restored=limitedCoins(amount,state.auctionReserved[key]||0);state.restricted=exactValue(BigInt(state.restricted)+restored);const left=BigInt(state.auctionReserved[key]||0)-restored;if(left)state.auctionReserved[key]=exactValue(left);else delete state.auctionReserved[key];}
   const sale=reason.match(/^유저 경매 U[0-9a-f-]{36} 판매 정산 \(수수료 20%; 패키지 코인 (\d+)\)$/);
   if(sale){const restricted=coinInteger(sale[1],'Invalid auction source');if(restricted>amount)throw Error('Invalid auction source');state.restricted=exactValue(BigInt(state.restricted)+restricted);}
  }
  validate(state);
 }
 return state;
}
export async function readPackageCoinAccounting(env,userId){
 const key=packageCoinKey(userId),[stored,wallet]=await Promise.all([
  env.DB.prepare('SELECT value FROM app_meta WHERE key=?').bind(key).first(),
  env.DB.prepare('SELECT CAST(coin AS TEXT) AS coin,(SELECT COALESCE(MAX(id),0) FROM coin_logs WHERE user_id=users.id) AS last_log FROM users WHERE id=?').bind(userId).first()
 ]);
 // Preserve database bigint precision for guards and affordability checks.
 // The existing numeric API fields are display values only.
 const total=coinInteger(wallet?.coin,'Invalid coin wallet'),lastLog=Number(wallet?.last_log||0);if(!safe(lastLog))throw Error('Invalid coin wallet');
 const raw=stored?.value??null;let state=raw?validate(JSON.parse(raw)):empty(),tracked=raw!==null;
 if(!tracked){
  // Recover a package fulfilled by the preceding release without changing its grant.
  const orders=await env.DB.prepare("SELECT value FROM app_meta WHERE key LIKE ? ESCAPE '!'").bind('support_package_order_v1:'+Number(userId)+'!_%').all();
  tracked=orders.results.some(row=>{
   const order=JSON.parse(row.value);
   // Older receipts may omit amounts; they still require their original coin proof.
   return order.status==='FULFILLED'&&String(order.fulfillment?.coins??order.product?.coins)!=='0';
  });
  if(tracked){const first=await env.DB.prepare('SELECT MIN(id) AS id FROM coin_logs WHERE user_id=? AND reason LIKE ?').bind(userId,GRANT+'%').first();if(!first?.id)throw Error('Package grant proof missing');state.cursor=Number(first.id)-1;}
 }
 if(tracked){
  // Bounded pages avoid retaining a player's entire spending history in memory.
  let after=state.cursor;
  while(after<lastLog){
   // Ordinary credits do not change package restrictions. Always include the
   // snapshot's last row so a missing ledger endpoint still fails closed.
   const rows=await env.DB.prepare(`SELECT id,CAST(change_amount AS TEXT) AS change_amount,reason
    FROM coin_logs WHERE user_id=? AND id>? AND id<=?
    AND (id=? OR change_amount<=0 OR reason LIKE ? OR reason LIKE '경매 %' OR reason LIKE '유저 경매 %')
    ORDER BY id LIMIT 2000`).bind(userId,after,lastLog,lastLog,GRANT+'%').all();
   if(!rows.results.length)throw Error('Coin ledger checkpoint is unavailable');
   state=reconcilePackageCoinLogs(state,rows.results);after=state.cursor;
  }
 }
 state.cursor=lastLog;
 const restricted=limitedCoins(total,state.restricted),available=total-restricted;
 return {key,raw,state,tracked,total:Number(total),totalExact:total.toString(),lastLog,restricted:Number(restricted),restrictedExact:restricted.toString(),available:Number(available),availableExact:available.toString()};
}
export function packageCoinGuardStatements(env,userId,snapshot,{grant=0,orderId=null,token=crypto.randomUUID()}={}){
 if(!validCoins(grant)||BigInt(grant)>0n&&!orderId)throw Error('Invalid package coin grant');
 const DB=env.DB,p=(sql,...a)=>DB.prepare(sql).bind(...a),next={...snapshot.state,revision:snapshot.state.revision+1,restricted:exactValue(BigInt(snapshot.state.restricted)+BigInt(grant)),...(BigInt(grant)>0n?{precredited:orderId}:{})};validate(next);
 const statements=[
  ...(DB.dialect==='postgres'?[p('SELECT id FROM users WHERE id=? FOR UPDATE',userId)]:[]),
  jointGuard(DB,token,snapshot.raw===null?'NOT EXISTS(SELECT 1 FROM app_meta WHERE key=?)':'EXISTS(SELECT 1 FROM app_meta WHERE key=? AND value=?)',snapshot.raw===null?[snapshot.key]:[snapshot.key,snapshot.raw]),
  jointGuard(DB,token+'wallet','EXISTS(SELECT 1 FROM users WHERE id=? AND coin=CAST(? AS BIGINT)) AND (SELECT COALESCE(MAX(id),0) FROM coin_logs WHERE user_id=?)=?',[userId,snapshot.totalExact,userId,snapshot.lastLog])
 ];
 // Ordinary players do not acquire a package ledger just by visiting prediction.
 if(snapshot.tracked||BigInt(grant)>0n)statements.push(p('INSERT INTO app_meta(key,value,updated_at) VALUES(?,?,CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=CURRENT_TIMESTAMP',snapshot.key,JSON.stringify(next)));
 statements.push(jointGuardEnd(DB,token),jointGuardEnd(DB,token+'wallet'));
 return statements;
}
export function requirePredictionCoins(snapshot,amount){
 if(BigInt(amount)>BigInt(snapshot.availableExact))throw jointError('PREDICTION_PACKAGE_COIN',snapshot.restricted?'패키지 코인은 승부예측에 사용할 수 없습니다. 베팅 가능 코인은 '+BigInt(snapshot.availableExact).toLocaleString('ko-KR')+'코인입니다.':'승부예측에 사용할 수 있는 코인이 부족합니다.',409);
}
