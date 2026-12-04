import {COW_TICKETS} from '../shared/legion-cow-room.mjs';
import {mercenaryRandomInt} from './_mercenary_draw_accounting.js';
import {ECLIPSE_TICKETS,ECLIPSE_TICKET_ONE_IN_PER_KIND} from '../shared/legion-ticket-expeditions.mjs';
import {jointError} from './_joint_request.js';
import {jointGuard,jointGuardEnd} from './_joint_atomic.js';

const sql=(db,query,...args)=>db.prepare(query).bind(...args);
// Roll privately when combat begins. The run/room snapshot retains the result through settlement retries.
export async function rollEclipseTicket(db,randomInt=mercenaryRandomInt){
  const rank=randomInt(ECLIPSE_TICKET_ONE_IN_PER_KIND);
  const ticket=rank===0?ECLIPSE_TICKETS.solo:rank===1?ECLIPSE_TICKETS.party:null;
  if(!ticket)return null;
  const active=await sql(db,'SELECT 1 FROM inventory_items WHERE code=? AND is_active=1',ticket.code).first();
  return active?ticket:null;
}
export async function entryTicketBalances(db,userId,kind){
  const cow=COW_TICKETS[kind].code,eclipse=ECLIPSE_TICKETS[kind].code;
  const {results}=await sql(db,'SELECT item_code,quantity FROM cnine_user_inventory WHERE user_id=? AND item_code IN (?,?)',userId,cow,eclipse).all();
  const balances=new Map(results.map(row=>[row.item_code,Number(row.quantity)]));
  return {cowTickets:balances.get(cow)||0,eclipseTickets:balances.get(eclipse)||0};
}
export async function entryTicketCount(db,userId,ticket){
  const row=await sql(db,'SELECT quantity FROM cnine_user_inventory WHERE user_id=? AND item_code=?',userId,ticket.code).first();
  return Number(row?.quantity||0);
}
export async function requireEntryTicket(db,userId,expedition,kind){
  const ticket=expedition.tickets[kind];
  if(await entryTicketCount(db,userId,ticket)<1)throw jointError(expedition.ticketError,ticket.name+' 1장이 필요합니다.',409);
}
// The caller commits these statements together with the transition into battle.
export function spendEntryTicket(db,userId,expedition,kind,runId){
  const {code}=expedition.tickets[kind],token=crypto.randomUUID();
  return [
    jointGuard(db,token,'EXISTS(SELECT 1 FROM cnine_user_inventory WHERE user_id=? AND item_code=? AND quantity>=1)',[userId,code]),
    sql(db,'UPDATE cnine_user_inventory SET quantity=quantity-1,unseen_quantity=MIN(unseen_quantity,quantity-1),updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND item_code=? AND quantity>=1',userId,code),
    sql(db,'INSERT INTO inventory_logs(user_id,item_code,change_amount,balance_after,reason,reference_type,reference_id) SELECT user_id,item_code,-1,quantity,?,?,? FROM cnine_user_inventory WHERE user_id=? AND item_code=?',expedition.region.name+' 출전',expedition.ledgerType,runId,userId,code),
    jointGuardEnd(db,token)
  ];
}
