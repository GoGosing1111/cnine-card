import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {legionFixture} from './helpers/legion-hunt-fixture.mjs';
import {seedRegionalCatalog} from './helpers/legion-regions-fixture.mjs';
import {legionRegionDefaults,LEGION_REGIONS_KEY} from '../shared/legion-regions-v1.mjs';
import {ECLIPSE_AREA,ECLIPSE_TICKETS} from '../shared/legion-ticket-expeditions.mjs';

const root=fileURLToPath(new URL('../',import.meta.url)),out=process.env.ATLAS_QA_OUTPUT;
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const f=await legionFixture({regions:true,withMercenary:true,inventoryBigInt:true});
await seedRegionalCatalog(f);
const regional=legionRegionDefaults();regional.mode='ON';
await f.DB.prepare('INSERT INTO app_meta(key,value) VALUES(?,?)').bind(LEGION_REGIONS_KEY,JSON.stringify(regional)).run();
const base=await f.configure();base.mode='ON';
await f.call('admin/legion-hunt',{policy:base},{method:'PATCH'});f.setUser(f.player);f.deps.now=Date.now;
await f.DB.prepare('INSERT INTO cnine_user_inventory(user_id,item_code,quantity) VALUES(?,?,3)').bind(2,ECLIPSE_TICKETS.solo.code).run();
const types={'.html':'text/html;charset=utf-8','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.jpg':'image/jpeg','.avif':'image/avif','.woff2':'font/woff2'};
const index=await readFile(path.join(root,'index.html'),'utf8');
const boot=index.match(/<link rel="stylesheet" href="css\/legion-hunt-entry-v2\.css[^>]*><script type="module" src="js\/legion-hunt-entry-v1\.mjs[^>]*><\/script>/)[0];
const api=[];let scenario='';
const server=createServer(async(req,res)=>{
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  try{
    if(pathname==='/atlas-test'){
      res.writeHead(200,{'content-type':types['.html']});
      return res.end('<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base href="/">'+boot+'<button data-legion-hunt-entry>군단토벌</button></html>');
    }
    if(pathname.startsWith('/api/')){
      let raw='';for await(const part of req)raw+=part;
      const name=pathname.slice(5),body=raw?JSON.parse(raw):undefined;
      const result=name.startsWith('legion-hunt/')?await f.call(name,body,{method:req.method}):{status:200,body:{ok:true}};
      api.push({name,body,status:result.status});
      if(name==='legion-hunt/bootstrap'){
        if(scenario==='error'){result.status=503;result.body={error:'검수용 연결 오류'};}
        else if(scenario==='classic')result.body.regionExpansion=null;
        else if(scenario==='partial')result.body.regionExpansion.regions=result.body.regionExpansion.regions.filter(r=>['desert','sky'].includes(r.id));
        else if(scenario==='no-ticket')result.body.eclipseTickets=0;
      }
      res.writeHead(result.status,{'content-type':'application/json'});return res.end(JSON.stringify(result.body));
    }
    const file=path.resolve(root,'.'+pathname+(pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(path.resolve(root)+path.sep))throw Error('path');
    const data=await readFile(file);res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream'});res.end(data);
  }catch{res.writeHead(404);res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port,results=[];
if(out)await mkdir(out,{recursive:true});
async function profile(engine,name,width,height,combat=false){
  const browser=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});let ctx;
  try{
    ctx=await browser.newContext({viewport:{width,height},hasTouch:width<800,isMobile:width<600,deviceScaleFactor:1,serviceWorkers:'block'});
    const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route(/^https:\/\//,route=>route.abort());page.setDefaultTimeout(15000);
    const pins=page.locator('[data-hunt-region]'),pick=id=>page.locator('[data-hunt-region="'+id+'"]');
    async function open(){
      await page.locator('[data-legion-hunt-entry]').click();
      await page.locator('.legion-regions[aria-busy="false"] [aria-pressed="true"]').waitFor();
    }
    const close=()=>page.locator('[data-hunt-close]').click();
    await page.goto(origin+'/atlas-test');await open();assert.equal(await pins.count(),8);
    const dots=await pins.evaluateAll(nodes=>nodes.map(node=>{
      const r=node.getBoundingClientRect(),frame=node.closest('.legion-map-frame').getBoundingClientRect();
      const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button');
      return {id:node.dataset.huntRegion,onMap:r.left>=frame.left&&r.right<=frame.right&&r.top>=frame.top&&r.bottom<=frame.bottom,hit:hit===node,w:r.width,h:r.height};
    }));
    for(const dot of dots)assert(dot.onMap&&dot.hit&&dot.w>=44&&dot.h>=44,JSON.stringify({name,dot}));
    assert.equal(await page.locator('.legion-cards img,.legion-route img,.legion-loot-grid img').count(),0);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await pick('coast').focus();await page.keyboard.press('ArrowRight');
    assert.equal(await pick('theatre').getAttribute('aria-pressed'),'true');
    await page.locator('.legion-squad summary').click();await page.locator('.legion-cards img').first().waitFor();
    const firstCard=await page.locator('.legion-cards img').first().elementHandle();
    await pick('desert').click();assert(await firstCard.evaluate(el=>el.isConnected));
    await page.locator('.legion-squad summary').click();
    await page.locator('.legion-rewards summary').click();await page.locator('.legion-loot-grid img').first().waitFor({state:'attached'});
    assert.equal(await page.locator('.legion-loot-grid img').count(),6);
    await pick(ECLIPSE_AREA).click();assert.equal(await page.locator('[data-hunt-difficulty]').count(),1);
    assert.match(await page.locator('.legion-region-loot').innerText(),/250%/);
    await page.locator('.legion-rewards summary').click();await page.locator('.legion-intel summary').click();
    await page.locator('.legion-route figure').first().waitFor({state:'attached'});
    assert.equal(await page.locator('.legion-route figure').count(),5);
    await page.locator('.legion-intel summary').click();
    await page.locator('.legion-lobby').evaluate(el=>el.scrollTop=0);
    await page.locator('.legion-map-art').evaluate(img=>img.decode());await page.locator('.legion-guardian').evaluate(img=>img.decode());
    if(out)await page.screenshot({path:path.join(out,name+'.png')});
    await close();
    scenario='partial';await open();assert.equal(await pins.count(),3);assert.equal(await pick('theatre').count(),0);await close();
    scenario='classic';await open();assert.equal(await pins.count(),1);assert.equal(await pick('legacy').getAttribute('aria-pressed'),'true');await close();
    scenario='no-ticket';await open();await pick(ECLIPSE_AREA).click();assert(await page.locator('[data-hunt-enter]').isDisabled());await close();
    scenario='error';await page.locator('[data-legion-hunt-entry]').click();await page.locator('[data-hunt-retry]').waitFor();
    scenario='';await page.locator('[data-hunt-retry]').click();await pick(ECLIPSE_AREA).click();
    const before=api.filter(r=>r.name==='legion-hunt/start').length;
    if(combat){
      await page.locator('[data-hunt-enter]').click();
      const frame=page.frameLocator('.legion-play iframe');
      await frame.locator('canvas').first().waitFor({timeout:75000});
      const battle=page.frames().find(f=>f.url().includes('/pve/legion-hunt/'));
      await battle.waitForFunction(()=>window.HuntPreviewV2?.diagnostics().playing,undefined,{timeout:75000});
      const entries=api.filter(r=>r.name==='legion-hunt/start');
      assert.equal(entries.length,before+1);assert.equal(entries.at(-1).body.regionId,ECLIPSE_AREA);
      assert.equal(entries.at(-1).body.difficulty,'ruin');assert.equal(entries.at(-1).status,200);
      await frame.locator('#hunt-return').click();await pick(ECLIPSE_AREA).waitFor();
      assert.equal(await pick(ECLIPSE_AREA).getAttribute('aria-pressed'),'true');
    }
    await close();await page.locator('[data-legion-hunt-entry]:focus').waitFor();
    const atClose=api.length;await page.waitForTimeout(1100);assert.equal(api.length,atClose);
    assert.deepEqual(errors,[]);results.push({name,width,height,pins:dots.length,combat,errors,requestsAfterClose:api.length-atClose});console.log('PASS',name);
  }catch(error){
    if(out&&ctx?.pages()[0])await ctx.pages()[0].screenshot({path:path.join(out,name+'-failure.png')});
    throw error;
  }finally{scenario='';await ctx?.close();await browser.close();}
}
try{
  await profile(chromium,'desktop',1440,900,true);
  await profile(chromium,'mobile',390,844,true);
  await profile(chromium,'small-phone',320,690);
  await profile(webkit,'webkit-phone',390,844);
  if(out)await writeFile(path.join(out,'flows.json'),JSON.stringify(results,null,2));
}finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await f.close();}
