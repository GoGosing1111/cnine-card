import assert from 'node:assert/strict';
import {readFile, stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {startCodexUiServer} from './helpers/mercenary-codex-ui-server.mjs';
import {auctionLiveFixture} from './helpers/auction-live-fixture-20261103.mjs';
import {htmlForStore} from '../functions/_onestore_web.js';
import {windowsUserAgent} from '../packaging/windows-client/lib/user-agent.mjs';

// Use the seven files extracted from each shipped APK, including its original
// index, scripts and hashes. The public check reads static resources only.
const archive = process.env.ONESTORE_ARCHIVE_DIR, stage = process.env.ONESTORE_NATIVE_STAGE;
const live = process.argv.includes('--public');
if (!archive || (!stage && !live)) throw Error('Set ONESTORE_ARCHIVE_DIR and ONESTORE_NATIVE_STAGE (or use --public).');
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : 'playwright');
const root = fileURLToPath(new URL('..',import.meta.url));
const fixture = await startCodexUiServer();
const origin = live ? 'https://cnine-card.pages.dev' : fixture.origin;
const browser = await chromium.launch({channel:'chrome',headless:true});
const ua = 'Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Version/4.0 Chrome/137.0.0.0 Mobile Safari/537.36';
const user = {id:2,serverUserId:2,nickname:'경매 검수',role:'USER',coin:5e12,owned:[],quantities:{},breakthroughs:{},history:[],collectionRepairR6:true};
const types = {'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json'};

try {
  for (const version of (process.env.ONESTORE_CASES || '1.0.1,1.0.2,1.0.3,h5,web').split(',')) {
    const desktop = version==='windows', native = desktop || version.startsWith('1.');
    const bundle = desktop ? process.env.ONESTORE_WINDOWS_BUNDLE : path.join(archive,version);
    const pinned = native ? new Set(JSON.parse(await readFile(path.join(bundle,'manifest.json'),'utf8')).files.map(x=>x.path)) : new Set();
    const userAgent = desktop ? windowsUserAgent({chrome:'136.0.7103.0',electron:'36.0.0'})+' ReverseCallStore/onestore/1.0.1' :
      ua+(native?' ReverseCallAndroid/'+version+' ReverseCallStore/onestore/'+version:'');
    const ctx = await browser.newContext({viewport:{width:desktop?1440:390,height:844},isMobile:!desktop,hasTouch:!desktop,serviceWorkers:'block',userAgent});
    const f = await auctionLiveFixture(), calls = [], docs = [], errors = [];
    try {
      await ctx.routeWebSocket('**/*',socket=>socket.close());
      await ctx.addInitScript(u=>{
        localStorage.setItem('cnine_card_api_token','fixture-token');
        localStorage.setItem('cnine_card_user_v10',JSON.stringify(u));
        localStorage.setItem('cnine_soop_watch_notice:20261026-v1:2','shown');
      },user);
      await ctx.route('**/*',async route=>{
        const req=route.request(), url=new URL(req.url()), key=url.pathname.slice(5);
        if (url.origin!==origin) return route.abort();
        if (url.pathname.startsWith('/api/')) {
          calls.push(key);
          if (key==='auction/user/lobby') return route.fulfill({json:{active:null}});
          if (key.startsWith('auction/user/')) {
            const result=await f.route(2,key.slice('auction/user/'.length)+url.search,req.method()==='POST'?req.postDataJSON():undefined);
            return route.fulfill({status:result.status,json:result.body});
          }
          const data={'service/status':{maintenance:{active:false}},'me/summary':{user,prison:{incarcerated:false}},me:{user},
            cards:{cards:[]},packs:{packs:[]},messages:{messages:[],unread:0},'chief/status':{chief:{active:false}},
            'shell/summary':{inventory:{},messages:{unread:0},avatarFeature:{visible:true},alchemyFeature:{visible:false}},
            'live-operations':{serverNow:new Date().toISOString(),items:[]},'burning-event/status':{enabled:false},
            'mercenary-codex':fixture.fixture.catalog,'mercenaries/v3/state':fixture.fixture.account};
          return route.fulfill({json:data[key]||{visible:false,enabled:false,items:[],profiles:[],cards:[],loadouts:[],settings:{},members:[],users:[],logs:[],rankings:[]}});
        }
        if (req.method()!=='GET' && req.method()!=='HEAD') return route.abort();
        const file = url.pathname.endsWith('/') ? url.pathname+'index.html' : url.pathname;
        if (req.isNavigationRequest()) docs.push(url.pathname);
        const sendFile = async (dir,name) => route.fulfill({body:await readFile(path.join(dir,name)),contentType:types[path.extname(name)]});
        if (pinned.has(file)) return sendFile(bundle,file);
        if (!live && version==='h5' && url.pathname==='/onestore/')
          return route.fulfill({contentType:'text/html',body:htmlForStore(await readFile(path.join(root,'onestore/index.html'),'utf8'),'/')});
        if (!live && (await stat(path.join(stage,file)).catch(()=>null))?.isFile()) return sendFile(stage,file);
        return route.continue();
      });
      const page = await ctx.newPage();
      page.on('pageerror',e=>errors.push(e.message));
      const source = desktop?'windows-client':'android';
      const entry = origin+(version==='h5'?'/onestore/':'/')+(native?'?source='+source+'&distribution=onestore':'');
      await page.goto(entry,{waitUntil:'commit'});
      const menu = page.locator('soop-adventure-lobby');
      async function enterAuction() {
        await menu.locator((desktop?'.sidebar':'.mobile-dock')+' [data-category="all"]').click({timeout:30000});
        await menu.locator('.menu-result[data-route="auction"]').click();
        await page.getByRole('heading',{name:'유저 경매장',exact:true}).waitFor();
        await page.locator('.auc-tabs [data-tab="QUEUE"]').click();
        await page.getByRole('heading',{name:'예약된 경매'}).waitFor();
      }
      await enterAuction();
      await page.locator('[data-lobby]').click();
      await enterAuction();
      assert.ok(calls.filter(key=>key==='auction/user/state').length>=2);
      assert.ok(!calls.some(key=>/^auction\/(?:state|events|bid)\b/.test(key)));
      assert.equal(await page.locator('.auction-house-v1553').count(),0);
      assert.equal(docs.filter(p=>p==='/ui/onestore-native-lobby.html').length,native?1:0);
      if (native) {
        assert.equal(new URL(page.url()).searchParams.get('source'),source);
        assert.equal(await page.evaluate(()=>CNineStorePolicy.allowsRoute('seasonPass')),false);
        await page.evaluate(()=>ensureFeatureResources('battleV2'));
        assert.ok(await page.evaluate(()=>FEATURE_RESOURCE_MANIFEST.battleV2.ready()));
        await page.goto(origin+'/mercenary-codex/',{waitUntil:'commit'});
        await page.locator('[data-select-mode="PVP"]').click();
        await page.locator('[data-code="V-013"]').click();
        if (!desktop) await page.locator('#inspectionSheet[open]').waitFor();
        assert.equal(await page.locator('meta[name="onestore-native-shell"]').count(),1);
        assert.equal(await menu.getAttribute('data-route'),'mercenaryDex');
        assert.equal(await page.evaluate(()=>CNineStorePolicy.allowsRoute('prediction')),false);
        await page.goto(entry+'&screen=auction',{waitUntil:'commit'});
        await page.getByRole('heading',{name:'유저 경매장',exact:true}).waitFor();
        assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('cnine_card_user_v10')).serverUserId),2);
      }
      const unexpected=errors.filter(e=>!e.includes('ResizeObserver loop'));
      assert.deepEqual(unexpected,[]);
      console.log(JSON.stringify({version,live,documents:docs,auctionReads:calls.filter(k=>k==='auction/user/state').length}));
    } catch(error) {
      console.error(JSON.stringify({version,documents:docs,errors,auction:calls.filter(k=>k.startsWith('auction/'))}));
      throw error;
    } finally {await ctx.close();f.close();}
  }
} finally {await browser.close();await fixture.close();}
