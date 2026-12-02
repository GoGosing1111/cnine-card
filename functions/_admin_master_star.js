import { jointGuard, jointGuardEnd } from './_joint_atomic.js';
import { jointError } from './_joint_request.js';
import { runJointOperation } from './_joint_transactions.js';

export async function adjustAdminMasterStars(env, admin, target, { amount, reason, requestId }) {
  const db = env.DB;
  const userId = target.id;
  const statement = (sql, ...values) => db.prepare(sql).bind(...values);
  const stock = "FROM cnine_user_inventory WHERE user_id=? AND item_code='MASTER_STAR'";
  const readBalance = async () => Number((await statement('SELECT quantity ' + stock, userId).first())?.quantity || 0);
  const input = { adminId: admin.id, amount, reason };
  const result = await runJointOperation(env, target, {
    requestId, kind: 'ADMIN_MASTER_STAR_ADJUST', input,
    prepare: async () => {
      if (amount < 0) {
        const available = await readBalance();
        if (available < -amount) {
          throw jointError('JOINT_MASTER_STAR_BALANCE', `보유 마스터의 별 ${available.toLocaleString('ko-KR')}개보다 많이 회수할 수 없습니다.`, 409);
        }
      }
      return input;
    },
    statements: () => {
      const writes = [];
      if (amount > 0) {
        writes.push(statement(`INSERT INTO cnine_user_inventory(user_id,item_code,quantity,unseen_quantity,created_at,updated_at)
          VALUES(?,'MASTER_STAR',?,?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
          ON CONFLICT(user_id,item_code) DO UPDATE SET quantity=cnine_user_inventory.quantity+excluded.quantity,
          unseen_quantity=cnine_user_inventory.unseen_quantity+excluded.unseen_quantity,updated_at=CURRENT_TIMESTAMP`, userId, amount, amount));
      } else {
        const guard = crypto.randomUUID();
        if (db.dialect === 'postgres') writes.push(statement('SELECT quantity ' + stock + ' FOR UPDATE', userId));
        writes.push(
          jointGuard(db, guard, 'EXISTS(SELECT 1 ' + stock + ' AND quantity>=?)', [userId, -amount]),
          statement(`UPDATE cnine_user_inventory SET quantity=quantity+?,unseen_quantity=MIN(unseen_quantity,quantity+?),
            updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND item_code='MASTER_STAR'`, amount, amount, userId),
          jointGuardEnd(db, guard)
        );
      }
      writes.push(
        statement(`INSERT INTO inventory_logs(user_id,item_code,change_amount,balance_after,reason,reference_type,reference_id,admin_id)
          SELECT user_id,item_code,?,quantity,?,'ADMIN_ADJUST',?,? ` + stock,
          amount, reason, String(admin.id), admin.id, userId),
        statement(`INSERT INTO admin_logs(admin_id,action_type,target_type,target_id,before_data,after_data)
          SELECT ?,'MASTER_STAR_ADJUST','USER',?,json_object('nickname',CAST(? AS TEXT),'balance',quantity-CAST(? AS BIGINT)),
            json_object('nickname',CAST(? AS TEXT),'balance',quantity,'amount',CAST(? AS BIGINT),'reason',CAST(? AS TEXT)) ` + stock,
          admin.id, String(userId), target.nickname, amount, target.nickname, amount, reason, userId)
      );
      return writes;
    }
  });
  return { ok: true, user: { id: userId, nickname: target.nickname }, amount, balance: await readBalance(), requestId, replayed: result.replayed };
}
