// Fixed event bundles. CMS issuance limits do not apply to these definitions and are unchanged.
export const NOVEMBER_GIFT_COUPON=Object.freeze({
 code:'CNINE1101GIFT100',type:'NOVEMBER_GIFT_20261101',maxUses:100,coin:30000000000000,
 label:'11월 선물 묶음',message:'계급 경험치 3배 물약 (60분) 2개, 코인 30조, 마스터의 별 2,000만 개를 받았습니다. 물약은 인벤토리에서 사용하세요.',
 items:Object.freeze([
  Object.freeze({code:'RANK_EXP_POTION_3X_60M',name:'계급 경험치 3배 물약 (60분)',amount:2}),
  Object.freeze({code:'MASTER_STAR',name:'마스터의 별',amount:20000000})
 ])
});
export const LUCKY_SEVEN_COUPON=Object.freeze({
 code:'CNINE7LUCK',type:'NOVEMBER_GIFT_20261107',maxUses:100,coin:250_000_000_000_000,
 label:'7일의 행운',message:'코인 250조, 마스터의 별 1억 개, 계급 경험치 3배 물약 (60분) 1개를 받았습니다. 물약은 인벤토리에서 사용하세요.',
 items:Object.freeze([
  Object.freeze({code:'MASTER_STAR',name:'마스터의 별',amount:100_000_000}),
  Object.freeze({code:'RANK_EXP_POTION_3X_60M',name:'계급 경험치 3배 물약 (60분)',amount:1})
 ])
});
export const SUWON_K1_COUPON=Object.freeze({
 ...LUCKY_SEVEN_COUPON,
 code:'SUWONK1UP',type:'NOVEMBER_GIFT_SUWON_K1_20261108',label:'수원삼성 K1 승격 기념'
});
export const BONGSOON_ICON_COUPON=Object.freeze({
 code:'BONGSOON1000',type:'NOVEMBER_GIFT_BONGSOON_20261109',maxUses:150,coin:1_000_000_000_000_000,
 label:'나무늘봉순 · 귀환 서약',message:'코인 1,000조, 마스터의 별 4억 개, 계급 경험치 3배 물약 (60분) 4개를 받았습니다. 물약은 인벤토리에서 사용하세요.',
 items:Object.freeze([
  Object.freeze({code:'MASTER_STAR',name:'마스터의 별',amount:400_000_000}),
  Object.freeze({code:'RANK_EXP_POTION_3X_60M',name:'계급 경험치 3배 물약 (60분)',amount:4})
 ])
});
export const CNINE_CHEER_COUPON=Object.freeze({
 code:'CNINECHEER100',type:'NOVEMBER_GIFT_CNINE_CHEER_20261114',maxUses:100,coin:250_000_000_000_000,
 label:'씨나인 힘내라',message:'코인 250조, 마스터의 별 1억 개, 펫 정수 100개, 펫 봉인구 10개를 받았습니다.',
 items:Object.freeze([
  Object.freeze({code:'MASTER_STAR',name:'마스터의 별',amount:100_000_000}),
  Object.freeze({code:'PET_ESSENCE',name:'펫 정수',amount:100}),
  Object.freeze({code:'PET_SEAL_ORB',name:'펫 봉인구',amount:10})
 ])
});
export const REVERSECALL_FOUR_MONTH_COUPON=Object.freeze({
 code:'REVERSE4M200',type:'NOVEMBER_GIFT_REVERSECALL_FOUR_MONTH_20261116',maxUses:200,coin:500_000_000_000_000,
 label:'리버스콜 4개월 기념',message:'코인 500조, 마스터의 별 3억 개, 펫 정수 100개, 펫 봉인구 10개, 무기 강화주문서 5개, 방어구 강화주문서 5개를 받았습니다.',
 items:Object.freeze([
  Object.freeze({code:'MASTER_STAR',name:'마스터의 별',amount:300_000_000}),
  Object.freeze({code:'PET_ESSENCE',name:'펫 정수',amount:100}),
  Object.freeze({code:'PET_SEAL_ORB',name:'펫 봉인구',amount:10}),
  Object.freeze({code:'WEAPON_ENHANCEMENT_SCROLL',name:'무기 강화주문서',amount:5}),
  Object.freeze({code:'ARMOR_ENHANCEMENT_SCROLL',name:'방어구 강화주문서',amount:5})
 ])
});
export const CNINE_BOWLING_COUPON=Object.freeze({
 code:'CNINEBOWL150',type:'NOVEMBER_GIFT_CNINE_BOWLING_20261121',maxUses:150,coin:1_000_000_000_000_000,
 label:'씨나인 볼링대회 기념 쿠폰',message:'코인 1,000조, 마스터의 별 10억 개, 아르덴 에너지 10개를 받았습니다.',
 items:Object.freeze([
  Object.freeze({code:'MASTER_STAR',name:'마스터의 별',amount:1_000_000_000}),
  Object.freeze({code:'ARDEN_ENERGY',name:'아르덴 에너지',amount:10})
 ])
});
export const CNINE_STAR_COUPON=Object.freeze({
 ...CNINE_BOWLING_COUPON,
 code:'CNINESTAR',type:'NOVEMBER_GIFT_CNINE_STAR_20261122',label:'씨나인 스타대회 출정기념 쿠폰'
});
export const GARAGE_RENEWAL_COUPON=Object.freeze({
 code:'GARAGE150',type:'NOVEMBER_GIFT_GARAGE_RENEWAL_20261127',maxUses:150,coin:2_000_000_000_000_000,
 label:'이동수단 리뉴얼 기념 쿠폰',
 message:'코인 2,000조, 아르덴 에너지 25개, 마스터의 별 100억 개, 계급 경험치 3배 물약 (60분) 1개를 받았습니다. 물약은 인벤토리에서 사용하세요.',
 items:Object.freeze([
  Object.freeze({code:'ARDEN_ENERGY',name:'아르덴 에너지',amount:25}),
  Object.freeze({code:'MASTER_STAR',name:'마스터의 별',amount:10_000_000_000}),
  Object.freeze({code:'RANK_EXP_POTION_3X_60M',name:'계급 경험치 3배 물약 (60분)',amount:1})
 ])
});
export const DECEMBER_RELIEF_COUPON=Object.freeze({
 code:'C9DEC150',type:'NOVEMBER_GIFT_DECEMBER_RELIEF_20261203',maxUses:150,coin:1_000_000_000_000_000,
 label:'12월 민생쿠폰',message:'코인 1,000조, 마스터의 별 100억 개, 아르덴 에너지 25개를 받았습니다.',
 items:Object.freeze([
  Object.freeze({code:'MASTER_STAR',name:'마스터의 별',amount:10_000_000_000}),
  Object.freeze({code:'ARDEN_ENERGY',name:'아르덴 에너지',amount:25})
 ])
});
export const COW_PARTY_COUPON=Object.freeze({
 code:'COWPARTY1500',type:'NOVEMBER_GIFT_COW_PARTY_20261204',maxUses:100,coin:1_500_000_000_000_000,
 label:'카우방 파티 출정 쿠폰',
 message:'코인 1,500조, 군단토벌 파티 카우방 입장권 2장, 계급 경험치 3배 물약(60분) 1개를 받았습니다. 물약은 인벤토리에서 사용하세요.',
 items:Object.freeze([
  Object.freeze({code:'LEGION_COW_PARTY_TICKET',name:'군단토벌 파티 카우방 입장권',amount:2}),
  Object.freeze({code:'RANK_EXP_POTION_3X_60M',name:'계급 경험치 3배 물약 (60분)',amount:1})
 ])
});
const gifts=new Map([NOVEMBER_GIFT_COUPON,LUCKY_SEVEN_COUPON,SUWON_K1_COUPON,BONGSOON_ICON_COUPON,CNINE_CHEER_COUPON,REVERSECALL_FOUR_MONTH_COUPON,CNINE_BOWLING_COUPON,CNINE_STAR_COUPON,GARAGE_RENEWAL_COUPON,DECEMBER_RELIEF_COUPON,COW_PARTY_COUPON].map(gift=>[gift.code,gift]));
class GiftCouponError extends Error{constructor(message,status=409){super(message);this.status=status;}}
const fail=(message,status)=>{throw new GiftCouponError(message,status);};
const changed=(rows,message)=>{if(rows.length!==1)fail(message);return rows[0];};

export async function redeemNovemberGiftCoupon({env,user,coupon,body,deps}){
 const gift=gifts.get(coupon?.code);
 if(!gift||gift.type!==coupon.reward_type)return deps.json({error:'선물 쿠폰 설정을 확인하세요.'},409);
 try{
  const requestedKey=String(body.operationKey||'').trim();
  const operationKey=/^[A-Za-z0-9:_-]{8,120}$/.test(requestedKey)?requestedKey:`COUPON:${coupon.id}:${user.id}:${crypto.randomUUID()}`;
  const result=await env.DB.enqueue(async()=>{
   const q=async(text,values=[])=>(await env.DB.client.query({text,values})).rows;
   await q('BEGIN');
   try{
    await q("SELECT set_config('lock_timeout','4s',true),set_config('statement_timeout','15s',true)");
    const [account]=await q("SELECT id FROM users WHERE id=$1 AND status='ACTIVE' AND (banned_until IS NULL OR banned_until<=sqlite_now()) FOR UPDATE",[user.id]);
    if(!account)fail('사용 가능한 계정이 아닙니다.',403);
    const [current]=await q('SELECT * FROM coupons WHERE id=$1 AND code=$2 FOR UPDATE',[coupon.id,gift.code]);
    if(!current||current.reward_type!==gift.type)fail('존재하지 않거나 삭제된 쿠폰입니다.',404);
    const [prior]=await q('SELECT reward_type,reward_amount,reward_coin,operation_key FROM coupon_redemptions WHERE coupon_id=$1 AND user_id=$2',[current.id,user.id]);
    let replayed=false;
    if(prior){
     if(prior.operation_key!==operationKey)fail('이미 사용한 쿠폰입니다.');
     if(prior.reward_type!==gift.type||Number(prior.reward_amount)!==1||String(prior.reward_coin)!==String(gift.coin))fail('쿠폰 지급 기록을 확인해야 합니다.',500);
     replayed=true;
    }else{
     if(Number(current.is_active)!==1||current.deleted_at)fail('존재하지 않거나 중지된 쿠폰입니다.',404);
     if(Number(current.used_count)>=Number(current.max_uses))fail('쿠폰 사용 한도가 모두 소진되었습니다.');
     if(Number(current.reward_amount)!==1||String(current.reward_coin)!==String(gift.coin)||Number(current.max_uses)!==gift.maxUses||Number(current.used_count)<0||current.starts_at||current.ends_at)fail('선물 쿠폰 설정을 확인하세요.',409);
     const catalog=await q('SELECT code,is_active FROM inventory_items WHERE code=ANY($1::text[]) ORDER BY code FOR SHARE',[gift.items.map(item=>item.code)]);
     if(catalog.length!==gift.items.length||catalog.some(item=>Number(item.is_active)!==1))fail('보상 아이템 지급이 중지되어 있습니다. 쿠폰은 사용되지 않았습니다.');
     const balance=changed(await q('UPDATE users SET coin=coin+$1::bigint WHERE id=$2 AND coin BETWEEN 0 AND $3::bigint RETURNING CAST(coin AS TEXT) AS coin',[String(gift.coin),user.id,(9223372036854775807n-BigInt(gift.coin)).toString()]),'코인 보유량을 확인하세요. 쿠폰은 사용되지 않았습니다.');
     changed(await q("INSERT INTO coin_logs(user_id,change_amount,balance_after,reason) VALUES($1,$2,$3,'COUPON') RETURNING user_id",[user.id,String(gift.coin),String(balance.coin)]),'코인 지급 기록 저장에 실패했습니다.');
     const codes=gift.items.map(item=>item.code),amounts=gift.items.map(item=>item.amount);
     const inventories=await q(`INSERT INTO cnine_user_inventory(user_id,item_code,quantity,unseen_quantity,created_at,updated_at)
      SELECT $1,item.code,item.amount,item.amount,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP
      FROM UNNEST($2::text[],$3::bigint[]) AS item(code,amount) ORDER BY item.code
      ON CONFLICT(user_id,item_code) DO UPDATE
      SET quantity=cnine_user_inventory.quantity+EXCLUDED.quantity,unseen_quantity=cnine_user_inventory.unseen_quantity+EXCLUDED.unseen_quantity,updated_at=CURRENT_TIMESTAMP
      WHERE cnine_user_inventory.quantity BETWEEN 0 AND $4::bigint-EXCLUDED.quantity
       AND cnine_user_inventory.unseen_quantity BETWEEN 0 AND $4::bigint-EXCLUDED.unseen_quantity
      RETURNING item_code,CAST(quantity AS TEXT) AS quantity`,[user.id,codes,amounts,String(Number.MAX_SAFE_INTEGER)]);
     if(inventories.length!==gift.items.length)fail('보상 보유 수량을 확인하세요. 쿠폰은 사용되지 않았습니다.');
     const balances=new Map(inventories.map(item=>[item.item_code,item.quantity]));
     const logs=await q(`INSERT INTO inventory_logs(user_id,item_code,change_amount,balance_after,reason,reference_type,reference_id)
      SELECT $1,item.code,item.amount,item.balance,'COUPON','COUPON',$5
      FROM UNNEST($2::text[],$3::bigint[],$4::bigint[]) AS item(code,amount,balance) RETURNING user_id`,
      [user.id,codes,amounts,codes.map(code=>balances.get(code)),String(current.id)]);
     if(logs.length!==gift.items.length)fail('아이템 지급 기록 저장에 실패했습니다.');
     changed(await q('UPDATE coupons SET used_count=used_count+1,updated_at=CURRENT_TIMESTAMP WHERE id=$1 AND is_active=1 AND deleted_at IS NULL AND used_count<max_uses RETURNING id',[current.id]),'쿠폰 사용 한도가 모두 소진되었거나 쿠폰이 중지되었습니다.');
     changed(await q('INSERT INTO coupon_redemptions(coupon_id,user_id,reward_coin,reward_type,reward_amount,operation_key) VALUES($1,$2,$3,$4,1,$5) RETURNING user_id',[current.id,user.id,String(gift.coin),gift.type,operationKey]),'쿠폰 사용 기록 저장에 실패했습니다.');
    }
    await q('COMMIT');
    return {ok:true,replayed,rewardType:gift.type,rewardAmount:1,rewardCoin:gift.coin,rewardLabel:gift.label,
     rewards:[{type:'COIN',amount:gift.coin},...gift.items.map(item=>({type:item.code,amount:item.amount}))],
     message:gift.message};
   }catch(error){try{await q('ROLLBACK');}catch{}throw error;}
  });
  const fresh=await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(user.id).first();
  return deps.json({...result,user:await deps.profile(env,fresh)});
 }catch(error){if(error instanceof GiftCouponError)return deps.json({error:error.message},error.status);throw error;}
}
