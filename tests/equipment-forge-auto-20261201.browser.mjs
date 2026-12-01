import assert from 'node:assert/strict';
import {after,before,test} from 'node:test';
import {mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {extname,join,resolve,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {forgeFixture} from './helpers/forge-db.mjs';
import {handleForgeRuntime} from '../functions/_equipment_forge_routes.js';
import {ensureForgeRepairCatalog,FORGE_REPAIR_ITEM} from '../functions/_forge_repair_catalog.js';
import {ensureForgeScrollCatalog} from '../functions/_forge_scroll_catalog.js';
import {FORGE_ADVANCED_KEY,forgeAdvancedDraft,FORGE_SCROLL_ITEMS,GUARANTEED_SCROLL} from '../shared/equipment-forge-advanced-v1.mjs';

const root=fileURLToPath(new URL('..',import.meta.url));
const origin='http://127.0.0.1:8917',output=process.env.FORGE_AUTO_QA_DIR||join(tmpdir(),'reversecall-forge-auto-20261201');
const weapon=FORGE_SCROLL_ITEMS[0].code,armor=FORGE_SCROLL_ITEMS[1].code,coupon=FORGE_REPAIR_ITEM.code;
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2'};
let browser;
before(async()=>{
 const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--mute-audio']});
 await mkdir(output,{recursive:true});
});
after(async()=>browser?.close());

async function openForge(t,{width=1440,level=10,scrolls=10,coupons=2,rolls=[],slot='WEAPON',afterCommit,coins=9000000000000}={}){
 const f=await forgeFixture(t);
 await ensureForgeRepairCatalog(f.env);await ensureForgeScrollCatalog(f.env);
 await f.setting('equipment_forge_public_settings_v1',{schemaVersion:1,revision:2,publicVisible:true,executionMode:'ON',notice:'로컬 검수'});
 const advanced=forgeAdvancedDraft();
 for(const [i,step] of advanced.steps.entries())Object.assign(step,{successPpm:500000,maintainPpm:250000,destroyPpm:250000,coinCost:100,itemQuantity:2,scrollQuantity:2,protectionQuantity:1,powerBonusPercent:160+40*i});
 await f.setting(FORGE_ADVANCED_KEY,advanced);
 await f.p('UPDATE users SET coin=? WHERE id=7',coins).run();
 await f.p("UPDATE cnine_user_inventory SET quantity=5000000 WHERE user_id=7 AND item_code='MASTER_STAR'").run();
 const scroll=slot==='WEAPON'?weapon:armor,other=slot==='WEAPON'?armor:weapon;
 for(const [code,quantity] of [[scroll,scrolls],[other,99],[coupon,coupons]])await f.p('INSERT INTO cnine_user_inventory(user_id,item_code,quantity) VALUES(7,?,?)',code,quantity).run();
 await f.p("UPDATE character_equipment_items SET name='인피니티 M200',slot=?,image_url='assets/ui/project-v/account-battle-suits/weapons/infinity-m200-v1.png' WHERE id=1",slot).run();
 await f.p('INSERT INTO equipment_forge_states_v1(instance_id,user_id,level,revision) VALUES(?,7,?,1)',f.instanceId,level).run();
 // Another copy of the same catalog item must never become an automatic fallback.
 await f.p("INSERT INTO user_equipment_instances(user_id,equipment_id,source_type,request_id) VALUES(7,1,'TEST','untouched-copy')").run();
 f.deps.forgeRandomInt=()=>{assert.ok(rolls.length,'unexpected enhancement');return rolls.shift();};
 const context=await browser.newContext({viewport:{width,height:width<600?844:940},isMobile:width<600,hasTouch:width<600,serviceWorkers:'block',reducedMotion:'reduce'});
 t.after(()=>context.close());
 const page=await context.newPage(),calls=[],errors=[];
 page.setDefaultTimeout(10000);
 page.on('pageerror',e=>errors.push(e.message));
 await context.addInitScript(()=>{localStorage.setItem('cnine_card_api_token','local-account-7');localStorage.setItem('cnine_battle_sound','OFF');});
 await context.route(origin+'/**',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.pathname.startsWith('/api/character/equipment/forge/')){
   const action=url.pathname.split('/').at(-1),body=request.postData();
   const response=await handleForgeRuntime({path:url.pathname.slice(5),request:new Request(url,{method:request.method(),headers:request.headers(),body}),env:f.env,deps:f.deps});
   const payload=await response.json();
   calls.push({action,body:body&&JSON.parse(body),result:payload});
   if(afterCommit&&['enhance','restore'].includes(action)&&await afterCommit(action,payload))return route.abort('failed');
   return route.fulfill({status:response.status,json:payload});
  }
  if(url.pathname.startsWith('/api/'))return route.fulfill({json:{}});
  const pathname=url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname;
  const file=resolve(root,'.'+decodeURIComponent(pathname));
  assert.ok(file.startsWith(resolve(root)+sep));
  try{await route.fulfill({path:file,contentType:mime[extname(file)]});}
  catch(error){if(error.code!=='ENOENT')throw error;await route.fulfill({status:404,body:''});}
 });
 await page.goto(origin+'/equipment-forge/?focusId='+f.instanceId,{waitUntil:'domcontentloaded'});
 try{await page.waitForFunction(()=>!document.getElementById('enhance-button').disabled);}
 catch(error){throw Error([error.message,...errors,await page.locator('#inventory-note').innerText(),await page.locator('#forge-connection').innerText(),JSON.stringify(calls.map(c=>[c.action,c.result.error]))].join('\n'));}
 const start=page.locator('#auto-start'),target=page.getByLabel('목표 단계',{exact:true}),result=page.locator('#auto-result');
 const mutations=()=>calls.filter(c=>['enhance','restore'].includes(c.action));
 async function choose(n){
  assert.equal(await start.isDisabled(),true);assert.equal(await target.inputValue(),'');
  await target.selectOption(String(n));assert.equal(await start.isEnabled(),true);
  assert.equal(mutations().length,0,'choosing a target must never spend');
 }
 async function done(pattern){
  await page.waitForFunction(()=>document.getElementById('auto-start').dataset.running==='false'&&Boolean(document.getElementById('auto-result').textContent));
  assert.match(await result.innerText(),pattern);
  assert.equal(await f.qty(other),99);assert.deepEqual(errors,[]);
  assert.equal((await f.p("SELECT COUNT(*) AS n FROM equipment_forge_states_v1 s JOIN user_equipment_instances x ON x.id=s.instance_id WHERE x.request_id='untouched-copy'").first()).n,0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 }
 return {f,page,context,choose,start,target,done,result,calls,mutations,scroll};
}

test('desktop: choose target first, maintain, destroy, recover lost repair reply and reach goal on replacement',async t=>{
 const h=await openForge(t,{rolls:[600000,999999,0,0],afterCommit:action=>action==='restore'});
 await h.choose(12);await h.page.locator('#forge-auto').screenshot({path:join(output,'desktop-target.png')});
 await h.start.focus();await h.page.keyboard.press('Enter');await h.done(/목표 \+12 달성.*\n.*강화 4회 · 복구 1회/);
 assert.deepEqual(h.mutations().map(c=>c.action),['enhance','enhance','restore','enhance','enhance']);
 const restored=h.mutations()[2].result.instanceId;
 assert.notEqual(restored,h.f.instanceId);
 assert.equal(new URL(h.page.url()).searchParams.get('focusId'),restored);
 assert.equal(h.mutations()[3].result.item.instanceId,restored);
 assert.equal(h.calls.filter(c=>c.action==='receipt').length,1);
 assert.equal(await h.f.qty(weapon),2);assert.equal(await h.f.qty(coupon),1);
 assert.equal(await h.f.coin(),9000000000000-100000000000-400);
 assert.equal(await h.page.evaluate(()=>localStorage.getItem('cnine.forge.pending:7')),null);
});
test('mobile: repair even on final armor scrolls, then stop before another charge',async t=>{
 const h=await openForge(t,{width:390,slot:'TOP',scrolls:3,rolls:[999999]});
 await h.choose(12);await h.start.tap();await h.done(/방어구 강화주문서 부족/);
 assert.deepEqual(h.mutations().map(c=>c.action),['enhance','restore']);
 assert.equal(await h.f.qty(armor),1);assert.equal(await h.f.qty(coupon),1);
 await h.page.locator('#forge-auto').screenshot({path:join(output,'mobile-result.png')});
});
test('no repair coupon: leave the exact destruction record accessible and stop',async t=>{
 const h=await openForge(t,{width:320,coupons:0,rolls:[999999]});
 await h.choose(11);await h.start.tap();await h.done(/핑두 리페어 쿠폰 부족/);
 assert.equal(h.mutations().length,1);assert.equal(await h.f.qty(weapon),8);
 await h.page.locator('#auto-record').tap();
 assert.equal(await h.page.locator('#inventory-list [aria-pressed=true]').getAttribute('data-id'),h.mutations()[0].result.recordId);
});
test('insufficient repair coins: retain coupon and destruction record',async t=>{
 const h=await openForge(t,{coins:150,rolls:[999999]});
 await h.choose(11);await h.start.click();await h.done(/코인 부족/);
 assert.equal(h.mutations().length,1);assert.equal(await h.f.coin(),50);assert.equal(await h.f.qty(coupon),2);
});
test('the +10 step uses the ordinary materials; a missing +11 scroll stops the next step',async t=>{
 const h=await openForge(t,{level:9,scrolls:0,rolls:[0]});
 await h.choose(11);await h.start.click();await h.done(/무기 강화주문서 부족/);
 assert.equal(h.mutations().length,1);assert.equal(h.mutations()[0].result.level,10);
 assert.equal(await h.f.qty(weapon),0);assert.equal(await h.f.qty(coupon),2);
});
test('selected guaranteed scrolls run out without falling back to an ordinary roll',async t=>{
 const h=await openForge(t);
 await h.f.p('INSERT INTO inventory_items(code,name,rarity,image_url,is_active) VALUES(?,?,?,?,1)',GUARANTEED_SCROLL.code,GUARANTEED_SCROLL.name,'SPECIAL',GUARANTEED_SCROLL.image).run();
 await h.f.p('INSERT INTO cnine_user_inventory(user_id,item_code,quantity) VALUES(7,?,1)',GUARANTEED_SCROLL.code).run();
 await h.page.locator('#refresh-equipment').click();await h.page.locator('#guarantee-toggle').check();
 await h.page.waitForFunction(()=>document.getElementById('success-rate').textContent==='100%');
 await h.choose(12);await h.start.click();await h.done(/확정 강화권 부족/);
 assert.equal(h.mutations().length,1);assert.equal(h.mutations()[0].result.level,11);
 assert.equal(await h.f.qty(GUARANTEED_SCROLL.code),0);assert.equal(await h.f.qty(weapon),8);
});
test('stop during a submitted attempt: settle exactly once and make no next attempt',async t=>{
 let arrived,release;
 const submitted=new Promise(r=>arrived=r),reply=new Promise(r=>release=r);
 const h=await openForge(t,{rolls:[600000],afterCommit:async()=>{arrived();await reply;return false;}});
 await h.choose(12);await h.start.click();await submitted;
 try{await h.start.click();assert.equal(await h.start.isDisabled(),true);}
 finally{release();}
 await h.done(/중지했습니다/);assert.equal(h.mutations().length,1);assert.equal(await h.f.qty(weapon),8);
});
