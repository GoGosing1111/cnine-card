import {MARSHAL_RANK_TICKS,MAX_RANK_TICKS} from './_account_rank_curve.js';

// The old upper bound is embedded in existing tables. Widen only that check,
// keeping all progress rows, timestamps and award receipts intact.
const oldPgCheck=`conrelid='account_rank_progress_v1'::regclass AND contype='c'
  AND position('total_ticks' in pg_get_constraintdef(oid))>0
  AND position('${MARSHAL_RANK_TICKS}' in pg_get_constraintdef(oid))>0`;
export const upgradePostgresRankCap=`DO $rank_cap$
DECLARE old_name text;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE ${oldPgCheck}) THEN
    LOCK TABLE account_rank_progress_v1 IN ACCESS EXCLUSIVE MODE;
    SELECT conname INTO old_name FROM pg_constraint WHERE ${oldPgCheck};
    IF old_name IS NULL THEN RETURN; END IF; -- another migrator finished first
    IF (SELECT atttypid FROM pg_attribute WHERE attrelid='account_rank_progress_v1'::regclass
        AND attname='total_ticks')='integer'::regtype THEN
      ALTER TABLE account_rank_progress_v1 ALTER COLUMN total_ticks TYPE bigint;
    END IF;
    EXECUTE format('ALTER TABLE account_rank_progress_v1 DROP CONSTRAINT %I,
      ADD CONSTRAINT account_rank_progress_v1_total_ticks_check CHECK(total_ticks>=0 AND total_ticks<=${MAX_RANK_TICKS})',old_name);
  END IF;
END $rank_cap$`;

export async function upgradeSqliteRankCap(db){
  const row=await db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='account_rank_progress_v1'").first();
  const oldBound=new RegExp('(total_ticks\\s*<=\\s*)'+MARSHAL_RANK_TICKS+'\\b','i');
  if(!row?.sql||!oldBound.test(row.sql))return;
  const shadow='account_rank_progress_high_command_migration';
  const create=row.sql.replace(/^(CREATE TABLE\s+(?:IF NOT EXISTS\s+)?)(?:"account_rank_progress_v1"|account_rank_progress_v1)/i,'$1'+shadow)
    .replace(oldBound,(_,prefix)=>prefix+MAX_RANK_TICKS);
  const objects=await db.prepare("SELECT sql FROM sqlite_master WHERE tbl_name='account_rank_progress_v1' AND type IN ('index','trigger') AND sql IS NOT NULL").all();
  // D1 batches are transactional. A second migrator copies the latest committed
  // rows under the same write lock and any failed copy restores the old table.
  await db.batch([create,`INSERT INTO ${shadow} SELECT * FROM account_rank_progress_v1`,
    'DROP TABLE account_rank_progress_v1',`ALTER TABLE ${shadow} RENAME TO account_rank_progress_v1`,
    ...objects.results.map(object=>object.sql)].map(sql=>db.prepare(sql)));
}
