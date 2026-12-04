import assert from 'node:assert/strict';
import {__postgresCompatTest} from '../../functions/_postgres_d1_compat.js';
import {ensureSantaAvatars} from '../../functions/_avatar_santa.js';

const code = 'SANTA_DIIM';
const reference = 'SANTA_JOEUN';
const operation = 'ops:publish-santa-diim:20261204:v1';
const masterSha256 = '57c61323f490014ce5564dfc357493bd8a8ef9ebbfa30a11fcb56431b0fe5bbf';

export async function publishSantaDiim(db, {commit, dryRun = false}) {
  assert.match(commit, /^[a-f0-9]{40}$/);
  await db.query('BEGIN');
  try {
    await db.query('SELECT pg_advisory_xact_lock(hashtext($1))', [operation]);
    const {rows:[prior]} = await db.query('SELECT value FROM app_meta WHERE key=$1', [operation]);
    if (prior) {
      await db.query('ROLLBACK');
      return {replayed:true, receipt:JSON.parse(prior.value)};
    }

    // The catalog initializer and the release audit share this outer transaction.
    const adapter = new __postgresCompatTest.PostgresD1Database(db);
    await ensureSantaAvatars({DB:{
      prepare: sql => adapter.prepare(sql),
      async batch(statements) { for (const statement of statements) await statement.run(); }
    }});
    const {rows} = await db.query(`SELECT code,serial,name,is_active,is_public,sale_enabled,version,effect_type,effect_value
      FROM avatar_catalog_v1 WHERE code IN ($1,$2) ORDER BY code FOR UPDATE`, [code, reference]);
    const diim = rows.find(row => row.code === code);
    const joeun = rows.find(row => row.code === reference);
    assert.equal(diim?.serial,'A-41');
    assert.equal(joeun?.serial,'A-39');
    assert.equal(Number(diim.sale_enabled),0);
    const options = async avatar => (await db.query(`SELECT option_order,effect_type,effect_value
      FROM avatar_effect_options_v1 WHERE avatar_code=$1 ORDER BY option_order`, [avatar])).rows;
    const effects = await options(reference);
    assert.equal(effects.length,5);
    await db.query('DELETE FROM avatar_effect_options_v1 WHERE avatar_code=$1', [code]);
    await db.query(`INSERT INTO avatar_effect_options_v1 (avatar_code,option_order,effect_type,effect_value)
      SELECT $1,option_order,effect_type,effect_value FROM avatar_effect_options_v1 WHERE avatar_code=$2`, [code, reference]);
    const {rowCount} = await db.query(`UPDATE avatar_catalog_v1 SET is_active=1,is_public=1,
      effect_type=$1,effect_value=$2,version=version+1,updated_at=CURRENT_TIMESTAMP::text WHERE code=$3 AND version=$4`,
      [joeun.effect_type, joeun.effect_value, code, diim.version]);
    assert.equal(rowCount,1);
    assert.deepEqual(await options(code),effects);

    const {rows:[actor]} = await db.query("SELECT id FROM users WHERE role='OWNER' AND status='ACTIVE' ORDER BY id LIMIT 1");
    assert(actor);
    const receipt = {operation, code, reference, serial:diim.serial, commit, masterSha256,
      publishedAt:new Date().toISOString(), public:true, saleEnabled:false, effects};
    const {rows:[audit]} = await db.query(`INSERT INTO admin_logs(admin_id,action_type,target_type,target_id,before_data,after_data)
      VALUES($1,'SANTA_AVATAR_PUBLISH','AVATAR_CATALOG',$2,$3,$4) RETURNING id`,
      [actor.id, code, JSON.stringify(diim), JSON.stringify(receipt)]);
    receipt.auditId = String(audit.id);
    await db.query('INSERT INTO app_meta(key,value) VALUES($1,$2)', [operation, JSON.stringify(receipt)]);
    await db.query(dryRun ? 'ROLLBACK' : 'COMMIT');
    return {dryRun, replayed:false, receipt};
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  }
}
