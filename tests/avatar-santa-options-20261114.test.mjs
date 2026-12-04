import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {__postgresCompatTest} from '../functions/_postgres_d1_compat.js';
import {JointSQLiteDB,jointFixtureSchema} from './helpers/joint-db.mjs';
import {ensureSantaAvatars,SANTA_AVATAR_KEY,SANTA_ROSTER_KEY,SANTA_CODES} from '../functions/_avatar_santa.js';
import {avatarBattlePowerPercents} from '../functions/_avatar_power.js';
import {avatarDropIncreasePercent,applyAvatarDropRate} from '../functions/_avatar_drop.js';
import {accountRankAward} from '../functions/_account_rank.js';
import {rankAwardBoosts} from '../functions/_avatar_santa_rank.js';
import {rankPotionKey} from '../functions/_rank_exp_potion.js';
import {nextRankPotion} from '../shared/rank-exp-potion-v1.mjs';
import {publishSantaDiim} from '../scripts/ops/publish-santa-diim-20261204.mjs';
const expected=[['DROP_RATE_PERCENT',50],['COIN_GAIN_PERCENT',175],['RAID_EXTRA_ENTRY',15],['BATTLE_POWER_PERCENT',7.7],['ACCOUNT_RANK_XP_PERCENT',30]].map(([type,value])=>({type,value}));
const legacy=[['DROP_RATE_PERCENT',45],['COIN_GAIN_PERCENT',150],['RAID_EXTRA_ENTRY',15],['BATTLE_POWER_PERCENT',4.5]].map(([type,value])=>({type,value}));
async function fixture(t,postgres){
 const ddl=["CREATE TABLE users(id INTEGER PRIMARY KEY,nickname TEXT,role TEXT,status TEXT,coin INTEGER DEFAULT 0)",...jointFixtureSchema.filter(s=>/^CREATE TABLE (app_meta\(|user_messages\(|user_message_rewards\(|user_mercenary_cards_v1\()/.test(s))];
 let DB;
 if(postgres){const pg=new PGlite();t.after(()=>pg.close());await pg.exec("CREATE FUNCTION sqlite_now() RETURNS text LANGUAGE SQL STABLE AS $$SELECT to_char(timezone('UTC',CURRENT_TIMESTAMP),'YYYY-MM-DD HH24:MI:SS')$$;"+ddl.map(s=>s.replaceAll('INTEGER PRIMARY KEY AUTOINCREMENT','BIGSERIAL PRIMARY KEY').replaceAll('INTEGER','BIGINT').replaceAll('CURRENT_TIMESTAMP','sqlite_now()')).join(';'));DB=new __postgresCompatTest.PostgresD1Database({async query(input,values){const r=await pg.query(typeof input==='string'?input:input.text,typeof input==='string'?values||[]:input.values||[]);return {...r,rowCount:r.affectedRows??r.rows.length};}});}
 else{DB=new JointSQLiteDB();DB.sql.exec(ddl.join(';'));t.after(()=>DB.sql.close());}
 const env={DB},p=(sql,...args)=>DB.prepare(sql).bind(...args);
 await p("INSERT INTO users(id,nickname,role,status) VALUES(1,'owner','OWNER','ACTIVE'),(2,'member','USER','ACTIVE')").run();
 const set=(key,value)=>p('INSERT INTO app_meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',key,JSON.stringify(value)).run();
 await set('avatar_settings_v1',{mode:'ON',shopEnabled:false,version:2});
 const api=await import('../functions/_avatar.js?scope='+crypto.randomUUID());await api.ensureAvatarFoundation(env);
 const call=(path,body)=>api.handleAvatar({env,path,deps:{authenticate:async()=>({id:2,role:'USER'}),requirePermission:async()=>({id:1,role:'OWNER'}),writeAdminLog:async()=>{},readBody:r=>r.json(),json:(body,status=200)=>({body,status})},request:new Request('https://qa.test/api/'+path,body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
 return {env,p,set,api,call};
}
for (const postgres of [false, true]) {
  test((postgres ? 'PostgreSQL' : 'SQLite') + ' · owned avatars can be equipped back to back', async t => {
    const { p, call } = await fixture(t, postgres);
    const first = 'AZURE_FROST_STRATEGIST', second = 'CRIMSON_SIEGE_MARSHAL';
    const unowned = 'SOLAR_VANGUARD';
    await p('UPDATE avatar_catalog_v1 SET is_active=1,is_public=1 WHERE code IN (?,?,?)', first, second, unowned).run();
    await p('INSERT INTO avatar_user_ownership_v1(user_id,avatar_code) VALUES(2,?),(2,?)', first, second).run();
    const equip = avatarCode => call('avatar/equip', { avatarCode });
    const ready = { durationMs: 0, locked: false, remainingMs: 0, nextEquipAt: null };

    // A loadout saved just before this release would still have its full wait.
    await p('INSERT INTO avatar_user_loadout_v1(user_id,avatar_code,updated_at) VALUES(2,?,CURRENT_TIMESTAMP)', first).run();
    for (const code of [second, first, second]) {
      const response = await equip(code);
      assert.equal(response.status, 200);
      assert.equal(response.body.equippedAvatarCode, code);
      assert.deepEqual(response.body.equipCooldown, ready);
      const catalog = (await call('avatar/catalog')).body;
      assert.deepEqual(catalog.equipCooldown, ready);
      assert.deepEqual(catalog.avatars.filter(item => item.equipped).map(item => item.code), [code]);
    }

    await p("UPDATE avatar_user_loadout_v1 SET updated_at='2020-01-01 00:00:00' WHERE user_id=2").run();
    assert.equal((await equip(second)).body.unchanged, true);
    assert.equal((await p('SELECT updated_at FROM avatar_user_loadout_v1 WHERE user_id=2').first()).updated_at, '2020-01-01 00:00:00');

    await p('DELETE FROM avatar_user_loadout_v1 WHERE user_id=2').run();
    const concurrent = await Promise.all([equip(first), equip(second)]);
    assert.deepEqual(concurrent.map(response => response.status), [200, 200]);
    const equipped = (await call('avatar/catalog')).body.avatars.filter(item => item.equipped);
    assert.equal(equipped.length, 1);
    assert.ok([first, second].includes(equipped[0].code));
    assert.equal((await equip(second)).status, 200);

    await p("UPDATE avatar_user_ownership_v1 SET expires_at='2000-01-01 00:00:00' WHERE user_id=2 AND avatar_code=?", first).run();
    assert.equal((await equip(first)).status, 404);
    assert.equal((await equip(unowned)).status, 404);
    assert.equal((await p('SELECT avatar_code FROM avatar_user_loadout_v1 WHERE user_id=2').first()).avatar_code, second);
  });
}
for(const pg of [false,true])test((pg?'PostgreSQL':'SQLite')+' · Santa Diim matches Joeun through catalog, equipment, rewards and expiry',async t=>{
 const {env,p,set,api,call}=await fixture(t,pg),catalog=async()=>(await call('admin/avatars')).body.avatars;
 const rows=await catalog(),before=rows.find(x=>x.code==='IYEJUN');assert.deepEqual(before.effects,legacy);
 assert.equal((await call('avatar/catalog')).body.avatars.filter(x=>SANTA_CODES.includes(x.code)).length,0);
 for(const code of SANTA_CODES){const a=rows.find(i=>i.code===code);assert.deepEqual(a.effects,expected);assert.deepEqual([a.active,a.public,a.saleEnabled,a.coinGainCap,a.rankXpAllowed],[true,false,false,175,true]);const data=await call('admin/avatars',{action:'SAVE_AVATAR',...a,effects:expected});assert.equal(data.status,200);assert.deepEqual(data.body.avatar.effects,expected);}
 assert.equal((await call('admin/avatars',{action:'SAVE_AVATAR',...before,effects:expected})).status,400);
 const code='SANTA_DIIM';let a=(await catalog()).find(x=>x.code===code);
 assert.deepEqual([a.serial,a.name,a.effects],['A-41','산타걸 디임',rows.find(x=>x.code==='SANTA_JOEUN').effects]);
 assert.equal((await call('admin/avatars',{action:'SAVE_AVATAR',...a,effects:expected,public:true})).status,200);
 await p("INSERT INTO avatar_user_ownership_v1(user_id,avatar_code,source_type) VALUES(2,?,'TEST')",code).run();
 let result=await call('avatar/equip',{avatarCode:code});assert.equal(result.status,200);
 const equipped=await api.equippedAvatarEffect(env,2);assert.deepEqual(equipped.effects,expected);
 assert.deepEqual(api.applyAvatarCoinGain(100,equipped),{base:100,percent:175,bonus:175,total:275});
 assert.equal(api.applyAvatarRaidEntryBonus(2,equipped).limit,17);
 assert.equal(applyAvatarDropRate(10,await avatarDropIncreasePercent(env,2)).total,15);
 assert.equal((await avatarBattlePowerPercents(env,[1,2])).get(2),7.7);
 const award=async event=>{const writes=await accountRankAward(env,2,'HUNT',event);await env.DB.batch(writes);return Number((await p('SELECT ticks FROM account_rank_receipts_v1 WHERE user_id=2 AND event_id=?',event).first()).ticks);};
 assert.equal(await award('first'),6240);assert.equal(await award('first'),6240);
 assert.equal(Number((await p('SELECT total_ticks FROM account_rank_progress_v1 WHERE user_id=2').first()).total_ticks),6240);
 await set(rankPotionKey(2),nextRankPotion(null,2,Date.now()));assert.equal(await award('with-potion'),12480);
 await set('avatar_settings_v1',{mode:'TEST',shopEnabled:false,version:3});assert.equal((await rankAwardBoosts(env,2)).avatarPercent,0);assert.equal(await api.equippedAvatarEffect(env,2),null);
 await set('avatar_settings_v1',{mode:'ON',shopEnabled:false,version:4});
 await p("UPDATE avatar_user_ownership_v1 SET expires_at='2001-01-01 00:00:00' WHERE user_id=2").run();assert.equal((await rankAwardBoosts(env,2)).avatarPercent,0);assert.equal((await avatarBattlePowerPercents(env,[2])).has(2),false);assert.equal(await api.equippedAvatarEffect(env,2),null);
 await p('DELETE FROM avatar_user_loadout_v1 WHERE user_id=2').run();assert.equal(await award('potion-alone'),9600);
 const second=SANTA_CODES[1],existing=(await catalog()).find(x=>x.code===second);
 const edited=expected.map(e=>e.type==='ACCOUNT_RANK_XP_PERCENT'?{...e,value:28}:e);assert.equal((await call('admin/avatars',{action:'SAVE_AVATAR',...existing,effects:edited})).status,200);
 await p('DELETE FROM app_meta WHERE key=?',SANTA_ROSTER_KEY).run();await ensureSantaAvatars(env);
 const refreshed=await catalog();assert.deepEqual(refreshed.find(x=>x.code===second).effects,edited);assert.deepEqual(refreshed.find(x=>x.code==='IYEJUN'),before);
});
for(const pg of [false,true])test((pg?'PostgreSQL':'SQLite')+' · legacy Santa registration gains Diim once and preserves existing CMS edits',async t=>{
 const {env,p,call}=await fixture(t,pg);
 await p("UPDATE avatar_catalog_v1 SET name='딜러 남수댕' WHERE code='SANTA_SUDAENG'").run();
 await p("DELETE FROM avatar_effect_options_v1 WHERE avatar_code='SANTA_DIIM'").run();
 await p("DELETE FROM avatar_catalog_v1 WHERE code='SANTA_DIIM'").run();
 await p('DELETE FROM app_meta WHERE key=?',SANTA_ROSTER_KEY).run();
 assert.equal((await p('SELECT value FROM app_meta WHERE key=?',SANTA_AVATAR_KEY).first()).value,'1');
 await ensureSantaAvatars(env);
 await ensureSantaAvatars(env);
 const {avatars}=(await call('admin/avatars')).body;
 const diim=avatars.find(a=>a.code==='SANTA_DIIM'),joeun=avatars.find(a=>a.code==='SANTA_JOEUN');
 assert.deepEqual(diim.effects,joeun.effects);
 assert.equal(avatars.find(a=>a.code==='SANTA_SUDAENG').name,'딜러 남수댕');
 assert.equal(Number((await p("SELECT COUNT(*) n FROM avatar_user_ownership_v1 WHERE avatar_code='SANTA_DIIM'").first()).n),0);
 assert.equal((await p('SELECT value FROM app_meta WHERE key=?',SANTA_ROSTER_KEY).first()).value,'1');
});
test('publishing Diim copies the current Joeun options, rolls back a rehearsal and records one release',async t=>{
 const {env,p,call}=await fixture(t,true);
 const db=env.DB.client, commit='a'.repeat(40);
 await db.query('CREATE TABLE admin_logs(id BIGSERIAL PRIMARY KEY,admin_id BIGINT,action_type TEXT,target_type TEXT,target_id TEXT,before_data TEXT,after_data TEXT)');
 await p("UPDATE avatar_catalog_v1 SET is_public=1 WHERE code='SANTA_JOEUN'").run();
 // CMS edits can leave the physical row order different from the saved display order.
 for(const order of [0,1]){
   const {rows:[row]}=await db.query("DELETE FROM avatar_effect_options_v1 WHERE avatar_code='SANTA_JOEUN' AND option_order=$1 RETURNING effect_type,effect_value",[order]);
   await db.query("INSERT INTO avatar_effect_options_v1(avatar_code,option_order,effect_type,effect_value) VALUES('SANTA_JOEUN',$1,$2,$3)",[order,row.effect_type,row.effect_value]);
 }
 await p("UPDATE avatar_effect_options_v1 SET effect_value=27 WHERE avatar_code='SANTA_JOEUN' AND effect_type='ACCOUNT_RANK_XP_PERCENT'").run();
 const findDiim=async()=>(await call('avatar/catalog')).body.avatars.find(a=>a.code==='SANTA_DIIM');
 assert.equal((await publishSantaDiim(db,{commit,dryRun:true})).dryRun,true);
 assert.equal(await findDiim(),undefined);
 const applied=await publishSantaDiim(db,{commit});
 const avatar=await findDiim();
 const joeun=(await call('avatar/catalog')).body.avatars.find(a=>a.code==='SANTA_JOEUN');
 assert.deepEqual(avatar.effects,joeun.effects);
 assert.deepEqual(avatar.effects.map(option=>option.type),expected.map(option=>option.type));
 assert.deepEqual([avatar.public,avatar.active,avatar.saleEnabled,avatar.owned],[true,true,false,false]);
 assert.equal(avatar.effects.find(e=>e.type==='ACCOUNT_RANK_XP_PERCENT').value,27);
 const replay=await publishSantaDiim(db,{commit});
 assert.equal(replay.replayed,true);
 assert.deepEqual(replay.receipt,applied.receipt);
 assert.equal(Number((await p('SELECT COUNT(*) n FROM admin_logs').first()).n),1);
});
test('only site-ready responsive Santa files are public; cap fits the deployment budget',async()=>{
 const {isProductionFile}=await import('../scripts/prepare-production-assets.mjs');const {readFileSync}=await import('node:fs');const {execFileSync}=await import('node:child_process');const sharp=(await import('sharp')).default;
 const cwd=new URL('..',import.meta.url);for(const id of ['hiheeya','bongsoon','joeun','sudaeng','diim'])for(const [kind,w] of [['equipment-640',640],['lobby-640',640],['lobby-1024',1024]]){const path='assets/ui/avatars-v1/santa-20261114/'+id+'-'+kind+'.webp';assert(isProductionFile(path));const m=await sharp(readFileSync(new URL(path,cwd))).metadata();
  // Dealer Namsudaeng keeps the user-approved portrait's native aspect ratio;
  // the full image must not be stretched or upscaled to the legacy 2:3 canvas.
  const size=id==='sudaeng'?({'equipment-640':[640,1280],'lobby-640':[640,1259],'lobby-1024':[894,1759]})[kind]:[w,w*1.5];
  assert.deepEqual([m.width,m.height],size);assert.equal(m.hasAlpha,kind==='equipment-640');}
 assert.equal(isProductionFile('preview/avatar-iyejun-suit-20261018-v1/README.md'),false);const list=execFileSync('git',['ls-files','-z'],{cwd,maxBuffer:40e6}).toString().split('\0').filter(Boolean);const count=list.filter(f=>isProductionFile(f)&&!f.startsWith('functions/')&&!['_headers','_redirects','_routes.json','_worker.js'].includes(f)).length+2;assert.ok(count<=20000,'Public file count '+count);
});
