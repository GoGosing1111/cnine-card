import test from 'node:test';
import {sssCubeStockCode} from '../shared/sss-miracle-cube-stock-v1.mjs';
import assert from 'node:assert/strict';
import {mercenaryFixture} from './helpers/mercenary-db.mjs';
import {ensureLimitedPackSchema} from '../functions/_mercenary_limited_pack.js';
import {SSS_CUBE_TOTAL,emptySssCubePolicy,parseSssCubePercent,sssCubePercent,validateSssCubePolicy,pickSssCubeBatch,sssCubeReadiness} from '../shared/sss-miracle-cube-v1.mjs';
import {SSS_CUBE_KEY,ensureSssCubeCatalog,sssCubeState,saveSssCubePolicy,openSssCube,sssCubeReceipt,handleSssCube} from '../functions/_sss_miracle_cube.js';
import {readJokroPackOwners} from '../functions/_mercenary_jokro_access.js';
import {readJinmuPackOwners} from '../functions/_mercenary_jinmu_access.js';
import {prepareSssMiracleCube} from '../scripts/ops/sss-miracle-cube-prepare-20261021.mjs';
async function setup(t,postgres=false){
 const f=await mercenaryFixture(t,{postgres});await ensureLimitedPackSchema(f.env);await ensureSssCubeCatalog(f.env);
 f.document.mercenaries.find(c=>c.code==='V-021').rank='SSS';
 await f.p("UPDATE mercenary_cms_documents_v1 SET payload_json=? WHERE doc_key='config'",JSON.stringify(f.document)).run();
 await f.p("INSERT INTO cnine_user_inventory(user_id,item_code,quantity,unseen_quantity) VALUES(7,'SSS_MIRACLE_CUBE',13,13)").run();
 for(const [code,cap,issued] of [['V-996',15,14],['V-999',8,8],['V-989',4,0],['V-979',3,0]])await f.p('INSERT INTO mercenary_limited_stock_v1(code,stock_limit,issued) VALUES(?,?,?)',sssCubeStockCode(code),cap,issued).run();
 const state=await sssCubeState(f.env,f.user),normal=state.catalog.find(c=>!c.limited&&c.available),policy={...emptySssCubePolicy(),mode:'ON',cards:{[normal.code]:SSS_CUBE_TOTAL}};
 const save=(policy,revision=0)=>saveSssCubePolicy(f.env,f.user,{requestId:crypto.randomUUID(),revision,policy});
 const open=(options={})=>openSssCube(f.env,f.user,{requestId:crypto.randomUUID(),count:1,expectedRevision:1,...options},{randomInt:()=>0});
 const quantity=async()=>Number((await f.p("SELECT quantity FROM cnine_user_inventory WHERE user_id=7 AND item_code='SSS_MIRACLE_CUBE'").first()).quantity);
 return {...f,state,normal,policy,save,open,quantity};
}
test('SSS-only direct percentages preserve exact eight-decimal boundaries and explicit exclusions',()=>{
 assert.equal(parseSssCubePercent('0.00000001'),1);assert.equal(parseSssCubePercent('100'),SSS_CUBE_TOTAL);assert.equal(parseSssCubePercent(''),null);assert.equal(sssCubePercent(1),'0.00000001');
 assert.throws(()=>parseSssCubePercent('0.000000001'));assert.throws(()=>parseSssCubePercent('100.1'));
 const catalog=[{code:'V-001',rank:'SSS',available:true,limited:false},{code:'V-996',rank:'SSS',available:true,limited:true,remaining:1,stockLimit:15},{code:'V-990',rank:'SS',available:true}];
 const p={mode:'ON',cards:{'V-001':SSS_CUBE_TOTAL-1,'V-996':1},notes:''};
 assert.equal(pickSssCubeBatch(p,catalog,1,()=>SSS_CUBE_TOTAL-2)[0].mercenaryCode,'V-001');
 assert.equal(pickSssCubeBatch(p,catalog,1,()=>SSS_CUBE_TOTAL-1)[0].mercenaryCode,'V-996');
 assert.throws(()=>validateSssCubePolicy({...p,cards:{'V-990':SSS_CUBE_TOTAL}},catalog),/SSS/);
 const batch=pickSssCubeBatch(p,catalog,10,max=>max-1);assert.equal(batch.filter(c=>c.limited).length,10);
});
test('older CMS documents include released Azant/Kangyun without overriding acquisition OFF or writing defaults',async t=>{
 const f=await setup(t),codes=['V-056','V-057'],removed=new Set(f.document.assignments.filter(a=>codes.includes(a.code)).flatMap(a=>a.skillIds));
 const legacy={...f.document,mercenaries:f.document.mercenaries.filter(c=>!codes.includes(c.code)),assignments:f.document.assignments.filter(a=>!codes.includes(a.code)),skills:f.document.skills.filter(s=>!removed.has(s.id))};
 const raw=JSON.stringify(legacy);await f.p("UPDATE mercenary_cms_documents_v1 SET payload_json=? WHERE doc_key='config'",raw).run();
 const row=await f.p('SELECT payload_json FROM mercenary_draw_config_v1 WHERE id=1').first(),draw=JSON.parse(row.payload_json);draw.cardRules.cardWeights['V-057']=0;
 await f.p('UPDATE mercenary_draw_config_v1 SET payload_json=?,revision=revision+1 WHERE id=1',JSON.stringify(draw)).run();
 const state=await sssCubeState(f.env,f.user);assert.equal(state.catalog.find(c=>c.code==='V-056')?.available,true);assert.equal(state.catalog.find(c=>c.code==='V-057')?.available,false);
 assert.equal((await f.p("SELECT payload_json FROM mercenary_cms_documents_v1 WHERE doc_key='config'").first()).payload_json,raw);
 await assert.rejects(f.save({...f.policy,cards:{'V-057':SSS_CUBE_TOTAL}}),{code:'SSS_CUBE_NOT_READY'});
 await f.save({...f.policy,cards:{'V-056':SSS_CUBE_TOTAL}});assert.equal((await f.open()).draws[0].mercenaryCode,'V-056');
});

test('OFF/null defaults, SS exclusion, formerly exhausted and uninitialized cube counters, OWNER authorization and version checks',async t=>{
 const f=await setup(t);assert.equal(f.state.mode,'OFF');assert.equal(f.state.ready,false);assert.deepEqual(f.state.policy.cards,{});
 assert.ok(f.state.catalog.every(c=>c.rank==='SSS'&&c.units===null));
 assert.equal(f.state.catalog.find(c=>c.code==='V-999').available,true);
 assert.ok(f.state.catalog.filter(c=>c.limited&&!['V-996','V-999','V-989','V-979'].includes(c.code)).every(c=>c.available&&c.units===null));
 await assert.rejects(f.open(),{code:'SSS_CUBE_CLOSED'});assert.equal(await f.quantity(),13);
 await assert.rejects(saveSssCubePolicy(f.env,{id:8,role:'MEMBER'},{revision:0,policy:f.policy}),{code:'SSS_CUBE_PERMISSION'});
 await assert.rejects(f.save({...f.policy,cards:{'V-999':1}}),{code:'SSS_CUBE_NOT_READY'});
 await f.save({...emptySssCubePolicy(),notes:'private note'});assert.equal((await sssCubeState(f.env,{id:8,role:'MEMBER'})).policy.notes,'');
 await assert.rejects(f.save(f.policy),{code:'SSS_CUBE_REVISION_CONFLICT'});
 const request=new Request('https://game.test/api/admin/sss-miracle-cube',{method:'PATCH',headers:{'content-type':'application/json',authorization:'Bearer local-account-7',origin:'https://evil.test'},body:JSON.stringify({requestId:crypto.randomUUID(),revision:1,policy:f.policy})});
 assert.equal((await handleSssCube({path:'admin/sss-miracle-cube',request,env:f.env,deps:f.deps})).status,403);
});
for(const postgres of [false,true])test(`normal/limited debit, independent serial progression, duplicate and replay accounting (${postgres?'Postgres':'SQLite'})`,async t=>{
 const f=await setup(t,postgres);await f.save(f.policy);
 const input={requestId:crypto.randomUUID(),count:10,expectedRevision:1};
 const normal=await openSssCube(f.env,f.user,input,{randomInt:()=>0});assert.equal(normal.draws.length,10);assert.equal(normal.balance,3);assert.equal(normal.draws[9].duplicateCount,9);
 const repeated=await openSssCube(f.env,f.user,input,{randomInt:()=>{throw Error('reroll');}});assert.deepEqual(repeated.draws,normal.draws);assert.equal(repeated.balance,3);
 await assert.rejects(sssCubeReceipt(f.env,{id:8},input.requestId),{code:'JOINT_NOT_FOUND'});
 await assert.rejects(openSssCube(f.env,f.user,{...input,count:1}),{code:'JOINT_REQUEST_CONFLICT'});
 await f.save({...f.policy,cards:{'V-996':SSS_CUBE_TOTAL}},1);
 const limited=await f.open({expectedRevision:2});assert.equal(limited.balance,2);assert.equal(limited.draws[0].serial,15);assert.equal(limited.draws[0].limited,true);
 assert.equal(Number((await f.p("SELECT issued FROM mercenary_limited_stock_v1 WHERE code='SSS_MIRACLE_CUBE:V-996'").first()).issued),15);
 assert.equal((await sssCubeState(f.env,f.user)).openingEnabled,true);
 assert.equal((await f.open({expectedRevision:2})).draws[0].serial,16);
 assert.equal(await f.quantity(),1);
 await assert.rejects(f.open({expectedRevision:2,count:10}),{code:'SSS_CUBE_BALANCE'});
 assert.equal(await f.quantity(),1);
});
test('failed payment/grant rolls back, retry reuses draw; changed settings cancel without debit',async t=>{
 const f=await setup(t,true);await f.save({...f.policy,cards:{'V-996':SSS_CUBE_TOTAL}});const input={requestId:crypto.randomUUID(),count:1,expectedRevision:1};let rolls=0;
 f.fail('INSERT INTO mercenary_card_acquisitions_v1');await assert.rejects(openSssCube(f.env,f.user,input,{randomInt:()=>{rolls++;return 0;}}));f.fail('');
 assert.equal(await f.quantity(),13);assert.equal(Number((await f.p("SELECT issued FROM mercenary_limited_stock_v1 WHERE code='SSS_MIRACLE_CUBE:V-996'").first()).issued),14);
 const result=await openSssCube(f.env,f.user,input,{randomInt:()=>{throw Error('reroll');}});assert.equal(rolls,1);assert.equal(result.draws[0].serial,15);
 await f.save(f.policy,1);const pending={requestId:crypto.randomUUID(),count:1,expectedRevision:2};
 f.fail('INSERT INTO mercenary_card_acquisitions_v1');await assert.rejects(openSssCube(f.env,f.user,pending,{randomInt:()=>0}));f.fail('');
 await f.save({...f.policy,mode:'OFF'},2);await assert.rejects(openSssCube(f.env,f.user,pending),{code:'SSS_CUBE_POLICY_CHANGED'});assert.equal(await f.quantity(),12);
});
test('an issuance between planning and commit advances the next serial exactly once',async t=>{
 const f=await setup(t);await f.save({...f.policy,cards:{'V-996':SSS_CUBE_TOTAL}});
 const db=f.env.DB,batch=db.batch.bind(db);let raced=false;
 db.batch=async statements=>{
  if(!raced&&statements.some(s=>s.source.startsWith('INSERT INTO mercenary_limited_stock_v1'))){raced=true;await f.p("UPDATE mercenary_limited_stock_v1 SET issued=15,revision=revision+1 WHERE code='SSS_MIRACLE_CUBE:V-996'").run();}
  return batch(statements);
 };
 const result=await f.open();
 assert.equal(raced,true);assert.equal(result.draws[0].serial,16);assert.equal(await f.quantity(),12);
 assert.equal(Number((await f.p('SELECT COUNT(*) n FROM mercenary_limited_issues_v1').first()).n),1);
});
test('Jinmu/Jokro entitlement requires a completed cube receipt, acquisition and a valid serial from the cube counter',async t=>{
 const f=await setup(t,true);
 await f.p("UPDATE mercenary_limited_stock_v1 SET issued=4 WHERE code='SSS_MIRACLE_CUBE:V-989'").run();
 await f.save({...f.policy,cards:{'V-989':SSS_CUBE_TOTAL}});const jinmu=await f.open();assert.equal(jinmu.draws[0].serial,5);assert.equal((await readJinmuPackOwners(f.env,[7])).has(7),true);
 await f.save({...f.policy,cards:{'V-979':SSS_CUBE_TOTAL}},1);await f.open({expectedRevision:2});assert.equal((await readJokroPackOwners(f.env,[7])).has(7),true);
 await f.p("UPDATE joint_operations_v1 SET status='PENDING' WHERE kind='SSS_MIRACLE_CUBE_OPEN'").run();
 assert.equal((await readJinmuPackOwners(f.env,[7])).size,0);assert.equal((await readJokroPackOwners(f.env,[7])).size,0);
});
test('preparation is OFF, no grants or stock changes, dry-run-safe and preserves later CMS settings',async t=>{
 const f=await mercenaryFixture(t,{postgres:true});await ensureLimitedPackSchema(f.env);await f.pg.query("ALTER TABLE users ADD COLUMN status TEXT DEFAULT 'ACTIVE'");
 const dry=await prepareSssMiracleCube(f.pg);assert.equal(dry.dryRun,true);assert.equal(dry.mode,'OFF');assert.equal((await f.pg.query('SELECT value FROM app_meta WHERE key=$1',[SSS_CUBE_KEY])).rows.length,0);
 const broken={query:async(sql,args)=>{if(sql.startsWith('INSERT INTO admin_logs'))throw Error('AUDIT_FAILURE');return f.pg.query(sql,args);}};
 await assert.rejects(prepareSssMiracleCube(broken,{apply:true}),/AUDIT_FAILURE/);assert.equal((await f.pg.query("SELECT code FROM inventory_items WHERE code='SSS_MIRACLE_CUBE'")).rows.length,0);
 const saved=await prepareSssMiracleCube(f.pg,{apply:true});assert.equal(saved.createdPolicy,true);assert.equal(saved.configuredCards,0);assert.equal(saved.granted,0);assert.equal(saved.stockChanges,0);
 await f.pg.query('UPDATE app_meta SET value=$1 WHERE key=$2',[JSON.stringify({revision:4,policy:{mode:'OFF',cards:{'V-021':100},notes:'operator changed'}}),SSS_CUBE_KEY]);
 const repeat=await prepareSssMiracleCube(f.pg,{apply:true});assert.equal(repeat.createdPolicy,false);assert.equal(repeat.revision,4);assert.equal(repeat.configuredCards,1);assert.equal(repeat.auditId,undefined);
 assert.equal((await f.pg.query("SELECT user_id FROM cnine_user_inventory WHERE item_code='SSS_MIRACLE_CUBE'")).rows.length,0);
});

test('former stock levels leave all configured probability intervals intact',()=>{
 const catalog=[{code:'A',rank:'SSS',available:true},{code:'B',rank:'SSS',available:true},
  {code:'C',rank:'SSS',limited:true,cubeEligible:true,available:true,stockLimit:5,issued:5,remaining:0}];
 const policy={mode:'ON',cards:{A:3800000000,B:5700000000,C:500000000},notes:''};
 const ready=sssCubeReadiness(policy,catalog);assert.equal(ready.ready,true);assert.equal(ready.availableTotal,SSS_CUBE_TOTAL);
 for(const [ticket,expected] of [[0,'A'],[3799999999,'A'],[3800000000,'B'],[9499999999,'B'],[9500000000,'C'],[9999999999,'C']]){
  assert.equal(pickSssCubeBatch(policy,catalog,1,max=>{assert.equal(max,SSS_CUBE_TOTAL);return ticket;})[0].mercenaryCode,expected);
 }
 assert.throws(()=>pickSssCubeBatch(policy,catalog,1,max=>max),/Invalid/);
 assert.equal(sssCubeReadiness({...policy,cards:{A:1}},catalog).ready,false);
 assert.equal(sssCubeReadiness(policy,[...catalog.slice(0,2),{...catalog[2],available:false}]).ready,false);
});

for(const postgres of [false,true])test(`mixed ten-open samples unchanged odds on all ten draws and replays once (${postgres?'Postgres':'SQLite'})`,async t=>{
 const f=await setup(t,postgres),policy={...f.policy,cards:{[f.normal.code]:9500000000,'V-996':500000000}};
 await f.save(policy);const raw=(await f.p('SELECT value FROM app_meta WHERE key=?',SSS_CUBE_KEY).first()).value;
 const request={requestId:crypto.randomUUID(),count:10,expectedRevision:1},bounds=[];
 const result=await openSssCube(f.env,f.user,request,{randomInt:max=>{bounds.push(max);return max-1;}});
 assert.deepEqual(bounds,Array(10).fill(SSS_CUBE_TOTAL));
 assert.ok(result.draws.every(d=>d.mercenaryCode==='V-996'));assert.deepEqual(result.draws.map(d=>d.serial),Array.from({length:10},(_,i)=>15+i));
 assert.equal(result.balance,3);
 const replay=await openSssCube(f.env,f.user,request,{randomInt:()=>{throw Error('reroll');}});assert.deepEqual(replay.draws,result.draws);assert.equal(await f.quantity(),3);
 const state=await sssCubeState(f.env,f.user);assert.equal(state.mode,'ON');assert.equal(state.openingEnabled,true);assert.equal(state.soldOutPolicy,'UNLIMITED');
 assert.equal(state.catalog.find(c=>c.code===f.normal.code).percent,'95');assert.equal(state.catalog.find(c=>c.code==='V-996').percent,'5');assert.equal(state.catalog.find(c=>c.code==='V-996').soldOut,false);
 assert.equal((await f.p('SELECT value FROM app_meta WHERE key=?',SSS_CUBE_KEY).first()).value,raw);
 assert.equal((await f.open()).draws[0].mercenaryCode,f.normal.code);assert.equal(await f.quantity(),2);
});

test('mixed-pool grant failure rolls back all ten and retry uses the original plan',async t=>{
 const f=await setup(t,true);await f.save({...f.policy,cards:{[f.normal.code]:9500000000,'V-996':500000000}});
 const request={requestId:crypto.randomUUID(),count:10,expectedRevision:1};let rolls=0;
 f.fail('INSERT INTO mercenary_card_acquisitions_v1');await assert.rejects(openSssCube(f.env,f.user,request,{randomInt:max=>{rolls++;return max-1;}}));f.fail('');
 assert.equal(await f.quantity(),13);assert.equal((await f.p('SELECT COUNT(*) n FROM mercenary_limited_issues_v1').first()).n,0);
 assert.equal(Number((await f.p('SELECT issued FROM mercenary_limited_stock_v1 WHERE code=?',sssCubeStockCode('V-996')).first()).issued),14);
 const result=await openSssCube(f.env,f.user,request,{randomInt:()=>{throw Error('reroll');}});assert.equal(rolls,10);assert.equal(result.balance,3);assert.equal(result.draws.filter(d=>d.limited).length,10);
});

for(const postgres of [false,true])test(`100 and 1,000 cubes keep every roll, debit and serial atomic (${postgres?'Postgres':'SQLite'})`,async t=>{
 const f=await setup(t,postgres);
 await f.save({...f.policy,cards:{[f.normal.code]:SSS_CUBE_TOTAL/2,'V-996':SSS_CUBE_TOTAL/2}});
 assert.deepEqual((await sssCubeState(f.env,f.user)).item.counts,[1,10,100,1000]);
 const setBalance=n=>f.p("UPDATE cnine_user_inventory SET quantity=?,unseen_quantity=? WHERE user_id=7 AND item_code='SSS_MIRACLE_CUBE'",n,n).run();
 for(const count of [100,1000]){
  await setBalance(count-1);
  await assert.rejects(f.open({count}),{code:'SSS_CUBE_BALANCE'});
  assert.equal(await f.quantity(),count-1);
 }
 await assert.rejects(f.open({count:999}),{code:'SSS_CUBE_INPUT'});
 await setBalance(1100);
 const copies=new Map();let lastSerial=14;
 for(const count of [100,1000]){
  const before=await f.quantity(),request={count,expectedRevision:1,requestId:crypto.randomUUID()};
  let rolls=0;
  const draw={randomInt:max=>{assert.equal(max,SSS_CUBE_TOTAL);return rolls++%2?max-1:0;}};
  const replayOnly={randomInt:()=>assert.fail('stored draws must not be sampled again')};
  if(count===1000){
   f.fail('INSERT INTO mercenary_limited_issues_v1');
   await assert.rejects(openSssCube(f.env,f.user,request,draw));
   f.fail('');
   assert.equal(await f.quantity(),before);
   const acquired=await f.p('SELECT COUNT(*) n FROM mercenary_card_acquisitions_v1 WHERE user_id=7').first();
   const counter=await f.p('SELECT issued FROM mercenary_limited_stock_v1 WHERE code=?',sssCubeStockCode('V-996')).first();
   assert.equal(Number(acquired.n),100);assert.equal(Number(counter.issued),lastSerial);
   assert.equal((await sssCubeReceipt(f.env,f.user,request.requestId)).status,'PENDING');
  }
  const result=await openSssCube(f.env,f.user,request,count===1000?replayOnly:draw);
  assert.equal(rolls,count);assert.equal(result.balance,before-count);assert.equal(result.draws.length,count);
  for(const [index,card] of result.draws.entries()){
   assert.equal(card.mercenaryCode,index%2?'V-996':f.normal.code);
   const held=(copies.get(card.mercenaryCode)??0)+1;copies.set(card.mercenaryCode,held);
   assert.equal(card.totalCopies,held);assert.equal(card.duplicate,held>1);assert.equal(card.duplicateCount,held-1);
   if(card.limited)assert.equal(card.serial,++lastSerial);
  }
  const receipt=await sssCubeReceipt(f.env,f.user,request.requestId);
  assert.deepEqual(receipt.draws,result.draws);
  const replay=await openSssCube(f.env,f.user,request,replayOnly);
  assert.equal(replay.replayed,true);assert.deepEqual(replay.draws,result.draws);assert.equal(await f.quantity(),before-count);
  const stored=await f.p('SELECT plan_json FROM joint_operations_v1 WHERE request_id=?',request.requestId).first();
  assert.ok(stored.plan_json.length<250000);
 }
 const acquired=await f.p('SELECT COUNT(*) n FROM mercenary_card_acquisitions_v1 WHERE user_id=7').first();
 const issued=await f.p('SELECT COUNT(*) n FROM mercenary_limited_issues_v1 WHERE user_id=7').first();
 assert.equal(Number(acquired.n),1100);assert.equal(Number(issued.n),550);
});

for(const postgres of [false,true])test('two accounts opening beyond one million receive disjoint serials '+postgres,async t=>{
 const f=await setup(t,postgres);
 await f.p('UPDATE mercenary_limited_stock_v1 SET stock_limit=1000000,issued=1000000 WHERE code=?',sssCubeStockCode('V-996')).run();
 await f.p("INSERT INTO cnine_user_inventory(user_id,item_code,quantity,unseen_quantity) VALUES(8,'SSS_MIRACLE_CUBE',10,10)").run();
 await f.save({...f.policy,cards:{'V-996':SSS_CUBE_TOTAL}});
 const open=user=>openSssCube(f.env,user,{requestId:crypto.randomUUID(),count:10,expectedRevision:1},{randomInt:()=>0});
 const [first,second]=await Promise.all([open(f.user),open({id:8})]);
 assert.deepEqual([first.balance,second.balance],[3,0]);
 const serials=[...first.draws,...second.draws].map(d=>d.serial).sort((a,b)=>a-b);
 assert.deepEqual(serials,Array.from({length:20},(_,i)=>1000001+i));
 const counter=await f.p('SELECT stock_limit,issued FROM mercenary_limited_stock_v1 WHERE code=?',sssCubeStockCode('V-996')).first();
 assert.equal(counter.stock_limit,null);assert.equal(Number(counter.issued),1000020);
});
