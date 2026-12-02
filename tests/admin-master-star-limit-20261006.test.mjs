import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {__postgresCompatTest} from '../functions/_postgres_d1_compat.js';
import {adjustAdminMasterStars} from '../functions/_admin_master_star.js';
import {jointResponseError} from '../functions/_joint_request.js';
import {JOINT_ATOMIC_SCHEMA} from '../functions/_joint_atomic.js';
import {JOINT_TRANSACTION_SCHEMA} from '../functions/_joint_transactions.js';

const api=readFileSync(new URL('../functions/api/[[path]].js',import.meta.url),'utf8');
const source=api.slice(api.indexOf("    if(path==='admin/users/master-star'"),api.indexOf("    if(path==='admin/users/action'"));
const route=new (Object.getPrototypeOf(async()=>{}).constructor)('path','request','env','requirePermission','readBody','json','adjustAdminMasterStars','jointResponseError','withJointUserMutationLock',source);
const permissionSource=api.slice(api.indexOf('async function requirePermission('),api.indexOf('function restrictedAdminPathAllowed('));
const permissionFor=new Function('authenticate',permissionSource+'\nreturn requirePermission;');
const owner={id:9,role:'OWNER',permissions:['USER_MANAGE']};

async function fixture(t){
  const pg=new PGlite();t.after(()=>pg.close());
  await pg.exec([...JOINT_ATOMIC_SCHEMA,...JOINT_TRANSACTION_SCHEMA].join(';'));
  await pg.exec(`CREATE FUNCTION sqlite_now() RETURNS text LANGUAGE SQL STABLE AS $$SELECT to_char(timezone('UTC',CURRENT_TIMESTAMP),'YYYY-MM-DD HH24:MI:SS')$$;
    CREATE TABLE users(id BIGINT PRIMARY KEY,nickname TEXT,role TEXT,magic_crystals BIGINT DEFAULT 0);
    INSERT INTO users(id,nickname,role) VALUES(1,'지급 검수 계정','USER'),(2,'다른 계정','USER'),(9,'검수 운영자','OWNER');
    CREATE TABLE admin_permissions(admin_user_id BIGINT,permission_key TEXT,is_allowed BIGINT);
    INSERT INTO admin_permissions VALUES(8,'USER_MANAGE',1);
    CREATE TABLE cnine_user_inventory(user_id BIGINT,item_code TEXT,quantity BIGINT,unseen_quantity BIGINT,created_at TEXT,updated_at TEXT,PRIMARY KEY(user_id,item_code));
    INSERT INTO cnine_user_inventory(user_id,item_code,quantity,unseen_quantity) VALUES(1,'MASTER_STAR',123,23),(2,'MASTER_STAR',456,0),(1,'MINE_ELECTRIC_DRILL',7,0);
    CREATE TABLE inventory_logs(user_id BIGINT,item_code TEXT,change_amount BIGINT,balance_after BIGINT,reason TEXT,reference_type TEXT,reference_id TEXT,admin_id BIGINT);
    CREATE TABLE admin_logs(admin_id BIGINT,action_type TEXT,target_type TEXT,target_id TEXT,before_data TEXT,after_data TEXT);`);
  let failWrite=false;
  const db=new __postgresCompatTest.PostgresD1Database({async query(input){
    const sql=typeof input==='string'?input:input.text,values=typeof input==='string'?[]:input.values||[];
    if(failWrite&&sql.startsWith('INSERT INTO admin_logs')){failWrite=false;throw Error('injected audit failure');}
    const result=await pg.query(sql,values),rows=result.rows.map(convert);
    return {...result,rows,rowCount:result.affectedRows??rows.length};
  }});
  const one=async sql=>convert((await pg.query(sql)).rows[0]);
  const balance=()=>one("SELECT quantity,unseen_quantity FROM cnine_user_inventory WHERE user_id=1 AND item_code='MASTER_STAR'");
  const call=(amount,{admin=owner,userId=1,reason='수량 검수',requestId,path='admin/users/master-star'}={})=>route(path,
    new Request('http://localhost/api/'+path,{method:'POST',body:JSON.stringify({userId,amount,reason,requestId})}),{DB:db},
    permissionFor(async()=>admin),
    request=>request.json(),(body,status=200)=>Response.json(body,{status}),adjustAdminMasterStars,jointResponseError,
    async(_env,lockedUserId,action,work)=>{assert.equal(lockedUserId,userId);assert.equal(action,path);return work();});
  return {pg,one,balance,call,failNextWrite:()=>{failWrite=true;}};
}
function convert(row){return Object.fromEntries(Object.entries(row).map(([key,value])=>[key,typeof value==='bigint'?Number(value):value]));}

test('CMS master-star grants through 100 billion and recoveries through 100 million preserve exact balances and both ledgers',async t=>{
  const f=await fixture(t);let expected=123,unseen=23;
  const amounts=[1,100_000_000,100_000_001,2_147_483_648,99_999_999_999,100_000_000_000,-100_000_000];
  for(const amount of amounts){
    const response=await f.call(amount),data=await response.json();assert.equal(response.status,200,JSON.stringify(data));
    expected+=amount;unseen=amount>0?unseen+amount:Math.min(unseen,expected);
    assert.equal(data.amount,amount);assert.equal(data.balance,expected);assert.deepEqual(await f.balance(),{quantity:expected,unseen_quantity:unseen});
    const inventory=await f.one('SELECT * FROM inventory_logs ORDER BY ctid DESC LIMIT 1');
    assert.equal(inventory.change_amount,amount);assert.equal(inventory.balance_after,expected);assert.equal(inventory.admin_id,9);
    const audit=await f.one('SELECT * FROM admin_logs ORDER BY ctid DESC LIMIT 1');
    assert.equal(audit.action_type,'MASTER_STAR_ADJUST');assert.equal(audit.admin_id,9);
    assert.deepEqual(JSON.parse(audit.before_data),{nickname:'지급 검수 계정',balance:expected-amount});
    assert.deepEqual(JSON.parse(audit.after_data),{nickname:'지급 검수 계정',balance:expected,amount,reason:'수량 검수'});
  }
  assert.equal((await f.one('SELECT COUNT(*) n FROM inventory_logs')).n,amounts.length);assert.equal((await f.one('SELECT COUNT(*) n FROM admin_logs')).n,amounts.length);
  assert.equal((await f.one("SELECT quantity FROM cnine_user_inventory WHERE user_id=2 AND item_code='MASTER_STAR'")).quantity,456);
  assert.equal((await f.one("SELECT quantity FROM cnine_user_inventory WHERE user_id=1 AND item_code='MINE_ELECTRIC_DRILL'")).quantity,7);
});

test('invalid amounts, excessive recovery and unauthorized requests do not change inventory or logs; crystal cap stays one million',async t=>{
  const f=await fixture(t),before=await f.balance();
  for(const amount of [0,0.5,100_000_000_001,-100_000_001,Number.MAX_SAFE_INTEGER,'invalid',true,[1],null])assert.equal((await f.call(amount)).status,400);
  assert.equal((await f.call(-124)).status,409);assert.deepEqual(await f.balance(),before);
  for(const admin of [null,{id:2,role:'USER',permissions:['USER_MANAGE']},{id:2,role:'SUPPORT',permissions:[]},{id:2,role:'ADMIN',permissions:['COIN_PREDICTION_MANAGE']}])assert.equal((await f.call(100_000_000_000,{admin})).status,403);
  assert.equal((await f.call(100_000_000_000,{admin:{id:8,role:'SUPPORT'},userId:9})).status,403);
  assert.equal((await f.call(50000000,{userId:999})).status,404);assert.equal((await f.call(50000000,{reason:' '})).status,400);
  const crystal=await f.call(1000001,{path:'admin/users/magic-crystal'});assert.equal(crystal.status,400);assert.match((await crystal.json()).error,/1,000,000/);
  assert.deepEqual(await f.balance(),before);assert.equal((await f.one('SELECT COUNT(*) n FROM inventory_logs')).n,0);
  assert.equal((await f.one('SELECT COUNT(*) n FROM admin_logs')).n,0);
});

test('an audit failure rolls back a 100 billion grant and retrying the confirmed request pays exactly once',async t=>{
  const f=await fixture(t),before=await f.balance(),options={requestId:crypto.randomUUID(),admin:{id:8,role:'SUPPORT'}};f.failNextWrite();
  assert.equal((await f.call(100_000_000_000,options)).status,503);assert.deepEqual(await f.balance(),before);
  assert.equal((await f.one('SELECT COUNT(*) n FROM inventory_logs')).n,0);
  const retried=await f.call(100_000_000_000,options);assert.equal(retried.status,200);assert.equal((await retried.json()).balance,100_000_000_123);
  const duplicate=await f.call(100_000_000_000,options);assert.equal(duplicate.status,200);assert.equal((await duplicate.json()).replayed,true);
  assert.equal((await f.call(99_999_999_999,options)).status,409);
  assert.equal((await f.balance()).quantity,100_000_000_123);
  assert.equal((await f.one('SELECT COUNT(*) n FROM inventory_logs')).n,1);assert.equal((await f.one('SELECT COUNT(*) n FROM admin_logs')).n,1);
});

test('concurrent submissions credit each distinct request once when the user has no inventory row yet',async t=>{
  const f=await fixture(t);
  await f.pg.query("DELETE FROM cnine_user_inventory WHERE user_id=1 AND item_code='MASTER_STAR'");
  const first={requestId:crypto.randomUUID()},second={requestId:crypto.randomUUID()};
  const responses=await Promise.all([first,first,second].map(options=>f.call(100_000_000_000,options)));
  for(const response of responses)assert.equal(response.status,200);
  assert.deepEqual(await f.balance(),{quantity:200_000_000_000,unseen_quantity:200_000_000_000});
  const rows=(await f.pg.query('SELECT balance_after FROM inventory_logs ORDER BY balance_after')).rows;
  assert.deepEqual(rows.map(row=>Number(row.balance_after)),[100_000_000_000,200_000_000_000]);
  assert.equal((await f.one('SELECT COUNT(*) n FROM admin_logs')).n,2);
});
