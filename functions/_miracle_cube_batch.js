// Keep each roll fixed across retries. Bulk plans store shared artwork and card data once.
export function storeDraws(draws){
 if(draws.length<=10)return {draws};
 const cardsByCode={},drawOrder=[];
 for(const card of draws){
  cardsByCode[card.mercenaryCode]=card;
  drawOrder.push(card.mercenaryCode);
 }
 return {cardsByCode,drawOrder};
}
export function readDraws(plan){
 return plan.draws??plan.drawOrder.map(code=>plan.cardsByCode[code]);
}
export const receiptIdList=DB=>DB.dialect==='postgres'?'SELECT jsonb_array_elements_text(CAST(? AS JSONB))':'SELECT value FROM json_each(?)';

// One ownership update per mercenary. Each slot keeps its own acquisition ID,
// intermediate copy count and (for limited cards) serial inside the same transaction.
export function cardGrantStatements(DB,{userId,requestId,card,indices,time}){
 const p=(sql,...values)=>DB.prepare(sql).bind(...values);
 const size=indices.length,slots=JSON.stringify(indices),code=card.mercenaryCode;
 const postgres=DB.dialect==='postgres';
 const slotTable=postgres?'jsonb_array_elements_text(CAST(? AS JSONB)) WITH ORDINALITY AS slot(value,ordinal)':'json_each(?) AS slot';
 const ordinal=postgres?'CAST(slot.ordinal AS INTEGER)':'(CAST(slot.key AS INTEGER)+1)';
 const acquisitionId="(? || ':' || CAST(slot.value AS TEXT))";
 const list=[];
 if(card.limited){
  list.push(p(`INSERT INTO mercenary_limited_stock_v1(code,stock_limit,issued,revision,last_token) VALUES(?,NULL,?,1,?)
    ON CONFLICT(code) DO UPDATE SET stock_limit=NULL,issued=mercenary_limited_stock_v1.issued+excluded.issued,
      revision=mercenary_limited_stock_v1.revision+1,last_token=excluded.last_token`,card.stockCode,size,requestId),
   p(`INSERT INTO mercenary_limited_issues_v1(acquisition_id,request_id,user_id,code,serial,created_at)
     SELECT ${acquisitionId},?,?,s.code,s.issued-?+${ordinal},?
     FROM ${slotTable} CROSS JOIN mercenary_limited_stock_v1 s WHERE s.code=? AND s.last_token=?`,
    requestId,requestId,userId,size,time,slots,card.stockCode,requestId));
 }
 list.push(p(`INSERT INTO user_mercenary_cards_v1(user_id,mercenary_code,total_copies,duplicate_count,first_obtained_at,last_obtained_at)
   VALUES(?,?,?,?,?,?) ON CONFLICT(user_id,mercenary_code) DO UPDATE SET
     total_copies=user_mercenary_cards_v1.total_copies+excluded.total_copies,
     duplicate_count=user_mercenary_cards_v1.duplicate_count+excluded.total_copies,last_obtained_at=excluded.last_obtained_at`,
  userId,code,size,size-1,time,time),
  p(`INSERT INTO mercenary_card_acquisitions_v1(acquisition_id,user_id,mercenary_code,is_duplicate,total_copies_after,duplicate_count_after,created_at)
    SELECT acquisition_id,user_id,mercenary_code,CASE WHEN copies>1 THEN 1 ELSE 0 END,copies,copies-1,?
    FROM (SELECT ${acquisitionId} AS acquisition_id,c.user_id,c.mercenary_code,c.total_copies-?+${ordinal} AS copies
      FROM ${slotTable} CROSS JOIN user_mercenary_cards_v1 c WHERE c.user_id=? AND c.mercenary_code=?) AS granted`,
   time,requestId,size,slots,userId,code));
 return list;
}
