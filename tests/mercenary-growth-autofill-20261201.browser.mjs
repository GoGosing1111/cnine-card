import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {mercenaryPityFixture} from './helpers/mercenary-pity-fixture.mjs';
import {MERCENARY_LEVEL_KEY} from '../shared/mercenary-level-v1.mjs';
import {mercenaryGrowthLaunchPolicy} from '../shared/mercenary-growth-launch-20261016.mjs';

const {chromium}=await import(process.env.GROWTH_PLAYWRIGHT ? pathToFileURL(process.env.GROWTH_PLAYWRIGHT).href : 'playwright');
const root=process.cwd(), out=path.resolve(process.env.GROWTH_QA_OUT || 'docs/qa/mercenary-sss-autofill-20261204');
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
async function checkButtonLabel(button){
  const geometry=await button.evaluate(async el=>{
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const box=el.getBoundingClientRect(),range=document.createRange();
    range.selectNodeContents(el);
    const text=range.getBoundingClientRect();
    return {width:box.width,height:box.height,x:box.x,y:box.y,lines:range.getClientRects().length,
      dx:text.x+text.width/2-box.x-box.width/2,dy:text.y+text.height/2-box.y-box.height/2,
      color:getComputedStyle(el).webkitTextFillColor};
  });
  assert.equal(geometry.lines,1);
  assert.ok(Math.abs(geometry.dx)<=1&&Math.abs(geometry.dy)<=2,JSON.stringify(geometry));
  return geometry;
}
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
      if(body)posts.push({action,id:body.requestId,review:body.confirmedPowerReview});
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
    const manualButton=await checkButtonLabel(train);
    assert.equal(manualButton.color,'rgb(255, 255, 255)');assert.ok(manualButton.width>=108&&manualButton.width<130);
    await page.locator('[data-target="V-049"]').click();assert.equal(await overflow.isChecked(),false);assert.equal(posts.length,0);
    await overflow.focus();await overflow.press('Space');assert.equal(await train.isEnabled(),true);
    const fillButton=await checkButtonLabel(train);
    assert.equal(fillButton.color,'rgb(255, 255, 255)');assert.ok(fillButton.width<250);
    assert.equal(await overflow.evaluate(el=>el===document.activeElement),true);
    await train.click();
    const dialog=page.getByRole('dialog',{name:'전수 재료를 확인하세요'});
    await dialog.waitFor();
    assert.match(await dialog.locator('#material-review-target').innerText(),/크라이베른.*180,000/);
    const equalRows=dialog.getByRole('listitem');
    assert.equal(await equalRows.count(),2);
    assert.match(await equalRows.nth(0).innerText(),/크라이베른[\s\S]*대상과 전투력 같음[\s\S]*17장/);
    assert.match(await equalRows.nth(1).innerText(),/베르칸[\s\S]*대상과 전투력 같음[\s\S]*2장/);
    assert.equal(await dialog.getByRole('button',{name:'취소'}).evaluate(el=>el===document.activeElement),true);
    const cancel=await checkButtonLabel(dialog.getByRole('button',{name:'취소'}));
    const confirm=await checkButtonLabel(dialog.getByRole('button',{name:'소모 후 전수'}));
    assert.equal(confirm.color,'rgb(255, 255, 255)');
    assert.equal(confirm.width,108);assert.equal(cancel.width,confirm.width);
    assert.equal(cancel.y,confirm.y);assert.equal(cancel.height,confirm.height);
    assert.equal(confirm.height,width<900?44:40);
    assert.ok(Math.abs((cancel.x+confirm.x+confirm.width)/2-width/2)<=1);
    assert.equal(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
    if([1440,390].includes(width))await dialog.screenshot({path:path.join(out,'power-review-'+width+'.png')});
    if(width<600)await dialog.getByRole('button',{name:'취소'}).click();
    else await page.keyboard.press('Escape');
    await dialog.waitFor({state:'detached'});
    assert.equal(posts.length,0);
    assert.equal((await fixture.call('state')).body.cards.find(c=>c.code==='V-049').duplicates,18);
    await train.click();await dialog.getByRole('button',{name:'소모 후 전수'}).click();
    if(width===390){await page.locator('#recover').waitFor();await page.reload();}
    const roll=page.getByRole('button',{name:'Lv.5 돌파 시작',exact:true});
    await roll.waitFor();assert.equal(await roll.isEnabled(),true);
    assert.equal(await page.locator('.xp-track').getAttribute('aria-valuenow'),'100');
    assert.match(await page.locator('.breakthrough-brief dd').first().innerText(),/^10%$/);
    assert.equal(posts.filter(p=>p.action==='train').length,1);assert.equal(posts.filter(p=>p.action==='breakthrough').length,0);
    assert.match(await page.locator('#notice').innerText(),/소모한 카드 크라이베른 17장, 베르칸 2장/);
    let state=(await fixture.call('state')).body;
    assert.equal(state.cards.find(c=>c.code==='V-049').duplicates,1);assert.equal(state.cards.find(c=>c.code==='V-055').duplicates,1);
    if(width===390)await page.locator('.control-panel').screenshot({path:path.join(out,'ready-390.png')});
    await roll.click();await page.getByRole('button',{name:/바로 결과 보기/}).click();
    await page.getByRole('button',{name:/성장실로 돌아가기/}).click();
    await page.waitForFunction(()=>document.querySelector('#app')?.getAttribute('aria-busy')==='false');
    assert.equal(posts.filter(p=>p.action==='breakthrough').length,1);
    state=(await fixture.call('state')).body;assert.equal(state.cards.find(c=>c.code==='V-049').growth.revision,2);
    const firstSeal=state.policy.levels[4].requiredXp;
    await fixture.setState('V-996',{level:5,experience:firstSeal*5-100,breakthroughMask:0,revision:1});
    await page.goto(origin+'/mercenary-codex/leveling/?code=V-996');
    await train.click();await roll.waitFor();
    assert.equal(posts.filter(p=>p.action==='train').length,2);
    assert.equal(posts.at(-1).review,undefined);
    await fixture.p("UPDATE user_mercenary_cards_v1 SET total_copies=1,duplicate_count=0 WHERE user_id=7 AND mercenary_code IN ('V-049','V-055')").run();
    await fixture.p("UPDATE user_mercenary_cards_v1 SET total_copies=3,duplicate_count=2 WHERE user_id=7 AND mercenary_code='V-996'").run();
    await fixture.setState('V-049',{level:5,experience:firstSeal-200,breakthroughMask:0,revision:3});
    await page.goto(origin+'/mercenary-codex/leveling/?code=V-049');
    await train.click();await dialog.waitFor();
    assert.match(await dialog.getByRole('listitem').innerText(),/발테르[\s\S]*1,950,000[\s\S]*대상보다 강함[\s\S]*2장/);
    await dialog.getByRole('button',{name:'소모 후 전수'}).click();await roll.waitFor();
    assert.match(await page.locator('#notice').innerText(),/소모한 카드 발테르 2장/);
    assert.equal(posts.filter(p=>p.action==='train').length,3);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
    assert.deepEqual(errors,[]);assert.deepEqual(broken,[]);
    report.push({width,fillCopies:19,insufficientXp:24150,overflowXp:50,rollChancePercent:10,lostResponseRecovered:width===390,equalReviewed:true,strongerReviewed:true,weakerOnlyDirect:true,cancelRequests:0,trainRequests:3,rollRequests:1});
    await context.close();await fixture.close();fixture=null;
  }
  fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report));
}finally{await browser.close();await new Promise(r=>server.close(r));if(fixture)await fixture.close();}
