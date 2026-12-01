import assert from 'node:assert/strict';
import {extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readCommittedAsset} from './helpers/committed-asset-read.mjs';

const {chromium} = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : 'playwright');
const root = new URL('../', import.meta.url), origin = 'http://127.0.0.1:4197';
const mime = {'.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css', '.json':'application/json', '.webp':'image/webp', '.png':'image/png', '.svg':'image/svg+xml', '.woff2':'font/woff2'};
const art = '/assets/cards/ICON/oh-joeun-medic-art-approved-20261006.png';
const catalog = [
  ['CN-1C000001','ICON','ATTACK'], ['CN-1C000002','ICON','ATTACK'], ['CN-1C000004','ICON','HP'],
  ['fur1','FUR','DEFENSE'], ['fur2','FUR','ATTACK'], ['fur3','FUR','HP'],
  ['star1','SUPERSTAR','ATTACK'], ['star2','SUPERSTAR','ATTACK'], ['zenith','ZENITH','SPEED'],
  ['basic','C','ATTACK'], ['hidden','C','ATTACK'], ['unowned','C','ATTACK']
].map(([id,grade,powerType],i) => ({
  id, grade, powerType, basePower: i >= 10 ? 999999999 : 210000 - i * 1000,
  title: id === 'hidden' ? '조폭 감스트' : id, name:id, image:art
}));
const energy = {energy:5,maxEnergy:5,costPerBattle:1,rechargeMinutes:30};
const browser = await chromium.launch({channel:'chrome',headless:true});
const errors = [];
const files = new Map();
async function serveAsset(route, pathname) {
  const name = (pathname.endsWith('/') ? pathname + 'index.html' : pathname).slice(1);
  if (!files.has(name)) {
    const url = new URL(name,root);
    const bytes = await readCommittedAsset(url).catch(() => null);
    files.set(name,bytes);
  }
  const body = files.get(name);
  return body ? route.fulfill({body,contentType:mime[extname(name)]||'application/octet-stream'}) : route.fulfill({status:404,body:''});
}

async function player({id=41, width=390, owned=catalog.filter(c=>c.id!=='unowned').map(c=>c.id), signedIn=true, saved=[], initialStorage={}}={}) {
  const ctx = await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});
  const user = {id,serverUserId:id,nickname:'튜토리얼 검수'+id,role:'USER',coin:1000,owned,quantities:Object.fromEntries(owned.map(c=>[c,1])),breakthroughs:{fur1:13},history:[],attendance:{totalDays:0},testCoinGrantedV13:true,collectionRepairR6:true};
  const saves = [];
  const page = await ctx.newPage();
  page.setDefaultTimeout(12000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => d.accept());
  await page.addInitScript(({signedIn,user,initialStorage})=>{
    if (sessionStorage.getItem('starter-fixture')) return;
    sessionStorage.setItem('starter-fixture','1');
    if (signedIn) {
      localStorage.setItem('cnine_card_user_v10',JSON.stringify(user));
      localStorage.setItem('cnine_card_api_token','local-test-token');
    }
    for (const [key,value] of Object.entries(initialStorage)) localStorage.setItem(key,value);
  },{signedIn,user,initialStorage});
  // Route every request inside the browser. The real shell never reaches a live account.
  await ctx.route('**/*', async route=>{
    const url = new URL(route.request().url());
    if (url.origin!==origin) return route.fulfill({status:204,body:''});
    if (!url.pathname.startsWith('/api/')) return serveAsset(route,url.pathname);
    const key=url.pathname.slice(5);
    if (key==='battle/deck' && route.request().method()==='POST') {
      saved=route.request().postDataJSON().cardIds;
      assert.equal(new Set(saved).size,5);
      assert(saved.every(id=>owned.includes(id)));
      saves.push(saved);
    }
    const data={
      'service/status':{maintenance:{active:false}}, 'auth/register':{user,token:'local-test-token',privateKey:'LOCAL-TEST'},
      'me/summary':{user,prison:{incarcerated:false}}, me:{user}, 'me/collection':{collection:user},
      cards:{cards:catalog}, packs:{packs:[]}, messages:{messages:[],unread:0}, 'shell/summary':{messages:{unread:0},inventory:{}},
      'live-operations':{items:[],serverNow:new Date().toISOString()}, 'chief/status':{chief:{active:false}},
      'battle/config':{deck:saved,deckRules:{gradeLimits:{FUR:1,ZENITH:0}},settings:{enabled:true},energy,
        monsters:[{id:1,name:'연습 상대',pveTab:'NORMAL',battlePower:100,recommendedPower:100,rewardCoin:10}],serverNow:new Date().toISOString()},
      'battle/deck':{ok:true,deck:saved}
    }[key] || {visible:false,enabled:false,items:[],profiles:[],cards:[],settings:{},favorites:[]};
    return route.fulfill({json:data});
  });
  const lobby=page.locator('soop-adventure-lobby'), guide=lobby.frameLocator('#guide-frame');
  return {ctx,page,lobby,guide,saves};
}
const state = page => page.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([k])=>k.startsWith('cnine.growth-guide.'))));
async function register(page, nickname) {
  await page.goto(origin+'/index.html');
  await page.locator('[data-v21-auth-mode="nickname"]').click();
  await page.locator('#nickname').fill(nickname);
  await page.locator('#start').click();
  await page.locator('#go').click();
}
try {
  const {page,lobby,guide,saves} = await player({signedIn:false});
  await register(page,'튜토리얼 검수41');
  await lobby.locator('#guide-welcome[open]').waitFor();
  assert.equal(await lobby.locator('#guide-frame').getAttribute('src'),null);
  await lobby.getByRole('checkbox',{name:'다시 보지 않기'}).check();
  await lobby.getByRole('button',{name:'튜토리얼 읽기'}).click();
  await guide.getByRole('heading',{name:'메시지함에서 첫 보급을 받으세요'}).waitFor();
  await guide.locator('#read-check').check();
  await guide.locator('[data-next]').click();
  await guide.locator('[data-next]').click();
  await guide.locator('[data-route="deck"]').click();
  await page.locator('#pveAutoFill').click();
  const picked=()=>page.locator('#battleDeck [data-remove]').evaluateAll(nodes=>nodes.map(n=>n.dataset.remove));
  const draft=await picked();
  assert.equal(draft.length,5);
  assert.equal(new Set(draft).size,5);
  assert.equal(draft.filter(id=>id.startsWith('CN-')).length,2);
  assert.equal(draft.filter(id=>id.startsWith('star')).length,1);
  assert.equal(draft.filter(id=>id.startsWith('fur')).length,1);
  assert.equal(draft[0],'fur1');
  assert(!draft.some(id=>['hidden','unowned','zenith'].includes(id)));
  assert.deepEqual(saves,[]);
  await page.locator('#battleDeck [data-remove]').nth(2).click();
  await page.locator('#pveAutoFill').click();
  assert.deepEqual(await picked(),draft);
  await page.locator('#saveBattleDeck').click();
  await page.waitForFunction(()=>!document.querySelector('#saveBattleDeck')?.disabled);
  assert.deepEqual(saves,[draft]);
  await page.locator('#pveV2GoHunt').click();
  await page.locator('#battleStart:not([disabled])').waitFor();
  await lobby.locator('#start-tutorial').click();
  assert.match(await guide.locator('#step-title').innerText(),/다섯 칸/);
  await guide.locator('[data-next]').click();
  await guide.locator('[data-next]').click();
  await guide.getByText('첫 전투에서 졌어요',{exact:true}).click();
  assert(await guide.locator('[data-route="character"]').isVisible());
  await guide.locator('[data-next]').click();
  await guide.getByText('가이드 마치기',{exact:true}).click();
  const preference=await state(page);
  const later=await player({initialStorage:preference});
  await later.page.goto(origin+'/index.html?screen=home');
  await later.lobby.locator('#start-tutorial').waitFor();
  assert.equal(await later.lobby.locator('#guide-welcome').evaluate(d=>d.open),false);
  await later.lobby.locator('#start-tutorial').click();
  assert.match(await later.guide.locator('#step-title').innerText(),/출석 보상/);

  const deferred=await player({id:42,width:1440,signedIn:false});
  await register(deferred.page,'튜토리얼 검수42');
  await deferred.lobby.getByRole('button',{name:'나중에'}).click();
  const pending=await state(deferred.page);
  await deferred.page.reload();
  await deferred.lobby.locator('#start-tutorial').waitFor();
  assert.equal(await deferred.lobby.locator('#guide-welcome').evaluate(d=>d.open),false);
  const nextVisit=await player({id:42,initialStorage:pending});
  await nextVisit.page.goto(origin+'/index.html?screen=home');
  await nextVisit.lobby.locator('#guide-welcome[open]').waitFor();
  await nextVisit.page.keyboard.press('Escape');

  const existing=await player({id:43,width:320,owned:['fur1','fur2','star1'],saved:['fur2'],initialStorage:pending});
  await existing.page.goto(origin+'/index.html?screen=home');
  await existing.lobby.locator('#start-tutorial').waitFor();
  assert.equal(await existing.lobby.locator('#guide-welcome').evaluate(d=>d.open),false);
  await existing.page.goto(origin+'/index.html?screen=deck');
  await existing.page.locator('#pveAutoFill').click();
  assert.match(await existing.page.locator('#pveFillStatus').innerText(),/3장 더 필요/);
  assert.deepEqual(await existing.page.evaluate(()=>battleState.deck),['fur2']);
  assert.deepEqual(existing.saves,[]);

  for (const width of [320,390,1440]) {
    await page.setViewportSize({width,height:850});
    await page.goto(origin+'/preview/lobby-clarity-v1/tutorial/?account=standalone-'+width);
    await page.locator('#step-title').waitFor();
    assert.match(page.url(),/ui\/growth-guide/);
    assert.match(await page.locator('#step-title').innerText(),/첫 보급/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await page.getByText('선물 메시지가 없어요',{exact:true}).click();
    await page.getByRole('button',{name:'보유 카드로 덱 편성하기'}).click();
    assert.match(await page.locator('#step-title').innerText(),/다섯 칸/);
    await page.reload();
    assert.match(await page.locator('#step-title').innerText(),/다섯 칸/);
  }
  assert.deepEqual(errors,[]);
  console.log('Passed registration, invite choices, account isolation, guide routes, deck fill, save, retry, hunt entry and 320/390/1440px standalone checks.');
} finally { await browser.close(); }
