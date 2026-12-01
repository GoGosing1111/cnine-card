import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {mercenaryPityFixture} from './helpers/mercenary-pity-fixture.mjs';
import {MERCENARY_LEVEL_KEY} from '../shared/mercenary-level-v1.mjs';
import {mercenaryGrowthLaunchPolicy} from '../shared/mercenary-growth-launch-20261016.mjs';

const {chromium}=await import(process.env.GROWTH_PLAYWRIGHT ? pathToFileURL(process.env.GROWTH_PLAYWRIGHT).href : 'playwright');
const root=process.cwd(), out=path.join(root,'docs/qa/mercenary-growth-autofill-20261201');
const roots=[root,...(process.env.GROWTH_STATIC_FALLBACK?[path.resolve(process.env.GROWTH_STATIC_FALLBACK)]:[])];
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{
  let relative=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(relative.endsWith('/'))relative+='index.html';
  const file=roots.map(dir=>path.resolve(dir,'.'+relative)).find((f,i)=>f.startsWith(roots[i]+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile());
  if(!file)return res.writeHead(relative==='/favicon.ico'?204:404).end();
  res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({channel:'chrome',headless:true});
let fixture;const report=[];
try {
  for(const width of [1440,1024,390,320]){
    fixture=await mercenaryPityFixture(null);
    await fixture.setting(MERCENARY_LEVEL_KEY,mercenaryGrowthLaunchPolicy({revision:1}));
    for(const [code,duplicates] of [['V-049',18],['V-055',3],['V-996',0]]){
      await fixture.p('UPDATE user_mercenary_cards_v1 SET total_copies=?,duplicate_count=? WHERE user_id=7 AND mercenary_code=?',duplicates+1,duplicates,code).run();
    }
    const context=await browser.newContext({viewport:{width,height:width<600?844:920},reducedMotion:'reduce',serviceWorkers:'block'});
    await context.addInitScript(()=>{localStorage.setItem('cnine_card_api_token','local-account-7');window.CNineAccountSync={epoch:0,revision:'0',accountId:7};});
    const errors=[],broken=[],posts=[];let loseTrainingResponse=width===390;
    await context.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin!==origin)return route.abort();
      if(!url.pathname.startsWith('/api/'))return route.continue();
      const endpoint=url.pathname.slice(5);
      if(!endpoint.startsWith('mercenaries/v3/leveling/'))return route.fulfill({json:{ok:true,revision:0,visible:false}});
      const action=endpoint.split('/').at(-1),body=req.method()==='POST'?req.postDataJSON():undefined;
      if(body)posts.push({action,id:body.requestId});
      const r=await fixture.call(action+url.search,body);
      if(loseTrainingResponse&&action==='train'&&r.status===200){loseTrainingResponse=false;return route.abort('failed');}
      return route.fulfill({status:r.status,json:r.body});
    });
    const page=await context.newPage();page.setDefaultTimeout(10000);
    page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&/\.(webp|png|mjs|css)(\?|$)/.test(r.url()))broken.push(r.url());});
    await page.goto(origin+'/mercenary-codex/leveling/?code=V-049');
    const auto=page.getByRole('button',{name:'자동 채우기',exact:true}),train=page.locator('#train');
    await auto.waitFor();await page.locator('.hero-card img').evaluate(img=>img.decode());
    assert.equal(await auto.getAttribute('aria-pressed'),'true');
    assert.match(await page.locator('.growth-console-heading').innerText(),/돌파 성공률 10%/);
    assert.match(await page.locator('.fill-materials').innerText(),/17장/);assert.match(await train.innerText(),/19장으로 경험치 100% 채우기/);
    const overflow=page.locator('#overflow');assert.equal(await train.isDisabled(),true);assert.match(await page.locator('.overflow-note').innerText(),/50 EXP/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
    if([1440,390].includes(width)){
      await page.screenshot({path:path.join(out,'growth-'+width+'.png')});
      if(width===390)await page.locator('.control-panel').screenshot({path:path.join(out,'fill-390.png')});
    }
    await page.locator('[data-target="V-996"]').click();
    assert.match(await page.locator('[data-auto-shortfall]').innerText(),/24,150 EXP/);assert.equal(await train.isDisabled(),true);
    await page.getByRole('button',{name:'직접 선택',exact:true}).click();
    await page.locator('[data-quantity="V-049"]').fill('1');assert.equal(await train.isEnabled(),true);
    await page.locator('[data-target="V-049"]').click();assert.equal(await overflow.isChecked(),false);assert.equal(posts.length,0);
    await overflow.focus();await overflow.press('Space');assert.equal(await train.isEnabled(),true);
    assert.equal(await overflow.evaluate(el=>el===document.activeElement),true);
    await train.click();
    if(width===390){await page.locator('#recover').waitFor();await page.reload();}
    const roll=page.getByRole('button',{name:'Lv.5 돌파 시작',exact:true});
    await roll.waitFor();assert.equal(await roll.isEnabled(),true);
    assert.equal(await page.locator('.xp-track').getAttribute('aria-valuenow'),'100');
    assert.match(await page.locator('.breakthrough-brief dd').first().innerText(),/^10%$/);
    assert.equal(posts.filter(p=>p.action==='train').length,1);assert.equal(posts.filter(p=>p.action==='breakthrough').length,0);
    let state=(await fixture.call('state')).body;
    assert.equal(state.cards.find(c=>c.code==='V-049').duplicates,1);assert.equal(state.cards.find(c=>c.code==='V-055').duplicates,1);
    if(width===390)await page.locator('.control-panel').screenshot({path:path.join(out,'ready-390.png')});
    await roll.click();await page.getByRole('button',{name:/바로 결과 보기/}).click();
    await page.getByRole('button',{name:/성장실로 돌아가기/}).click();
    await page.waitForFunction(()=>document.querySelector('#app')?.getAttribute('aria-busy')==='false');
    assert.equal(posts.filter(p=>p.action==='breakthrough').length,1);
    state=(await fixture.call('state')).body;assert.equal(state.cards.find(c=>c.code==='V-049').growth.revision,2);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
    assert.deepEqual(errors,[]);assert.deepEqual(broken,[]);
    report.push({width,fillCopies:19,insufficientXp:24150,overflowXp:50,rollChancePercent:10,lostResponseRecovered:width===390,trainRequests:1,rollRequests:1});
    await context.close();await fixture.close();fixture=null;
  }
  fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report));
}finally{await browser.close();await new Promise(r=>server.close(r));if(fixture)await fixture.close();}
