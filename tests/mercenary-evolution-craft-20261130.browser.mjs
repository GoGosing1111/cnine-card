import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {evolutionFixture,user} from './helpers/mercenary-evolution-craft-fixture.mjs';
import {executeEvolutionCraft} from '../functions/_workshop_evolution.js';
import {__workshopReadTest} from '../functions/_workshop.js';
import {EVOLUTION_CRAFT as C,EVOLUTION_RECIPES} from '../shared/mercenary-evolution-craft-v1.mjs';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
const root=new URL('../',import.meta.url),origin='http://workshop.test',errors=[];
const html=`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  ${['workshop-v1676','workshop-v1881','workshop-workbench-v1','command-ui-v1','mercenary-craft-reveal-v1'].map(x=>`<link rel="stylesheet" href="/css/${x}.css">`).join('')}
  <style>*{box-sizing:border-box}body{margin:0;background:#08111c;color:white}.modal{display:none}.modal.show{display:flex}</style>
  <main id="view"></main><div id="modal" class="modal"></div><script>localStorage.setItem('cnine_card_api_token','fixture');window.loadUser=()=>({id:2});
  window.apiRequest=async(p,o={})=>{const r=await fetch('/api/'+p,o),data=await r.json();if(!r.ok)throw new Error(data.error);return data};</script>
  ${['workshop-recipes-v1','mercenary-craft-reveal-v1','workshop-v1881'].map(x=>`<script src="/js/${x}.js"></script>`).join('')}
  <script>document.getElementById('view').innerHTML=workshopView();bindWorkshopView()</script></html>`;
const types={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'};
try{
  for(const width of [390,1440]){
    const f=await evolutionFixture(),page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
    try{
      let at=C.opensAt-2000,pendingSnapshot;
      const requestIds=[];
      await page.clock.install({time:new Date(at-1000)});await page.clock.pauseAt(new Date(at));
      const state=async()=>({...await __workshopReadTest.userWorkshopState(f.env,user),serverNow:new Date(at).toISOString()});
      await page.route(origin+'/**',async route=>{
        const key=new URL(route.request().url()).pathname.slice(1);
        if(!key)return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
        if(key==='api/workshop')return route.fulfill({json:await state()});
        if(key==='api/workshop/evolution-craft'){
          const body=route.request().postDataJSON();
          requestIds.push(body.requestId);
          if(requestIds.length===1)pendingSnapshot=await page.evaluate(()=>sessionStorage.getItem('cnine_pending_workshop_requests_v1881'));
          const result=await executeEvolutionCraft(f.env,user,body,{now:()=>at,randomInt:()=>new Set(requestIds).size===1?9999:0});
          return route.fulfill({json:{...result,state:await state()}});
        }
        if(!/^(assets|css|js)\/[\w./-]+$/.test(key)||key.includes('..'))return route.fulfill({status:404});
        let body;try{body=await readFile(new URL(key,root));}catch{
          try{body=execFileSync('git',['show','HEAD:'+key],{maxBuffer:12e6,stdio:['ignore','pipe','ignore']});}
          catch{return route.fulfill({status:404});}
        }
        return route.fulfill({contentType:types[extname(key)],body});
      });
      page.on('pageerror',e=>errors.push(e.message));
      await page.goto(origin);await page.locator('[data-ws-section="MERCENARY_CRAFT"]').click();
      const select=async r=>{
        const catalog=page.locator('#wsRecipeCatalog');
        if(!await catalog.evaluate(node=>node.open))await catalog.locator('summary').click();
        await catalog.locator('[data-material-recipe="'+f.ids[r.code]+'"]').click();
      };
      for(const r of EVOLUTION_RECIPES){
        await select(r);
        const panel=page.locator('.ws-omega-forge');
        assert.match(await panel.innerText(),/2,000조/);assert.match(await panel.innerText(),/100억/);
        assert.match(await panel.innerText(),new RegExp('21레벨 '+r.inputName));assert.match(await panel.innerText(),/경매장 등록 불가/);
        assert(await page.locator('#wsMaterialCraft').isDisabled());
      }
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
      at=C.opensAt;await page.clock.fastForward(2100);
      const action=page.locator('#wsMaterialCraft');assert(await action.isEnabled());
      const clickCraft=async(expectedCount,cancelAt=0)=>{
        const messages=[];
        const onDialog=async dialog=>{
          messages.push(dialog.message());
          if(messages.length===cancelAt)await dialog.dismiss();else await dialog.accept();
        };
        page.on('dialog',onDialog);
        try{
          await action.click();
          const ticket=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('cnine_pending_workshop_requests_v1881')||'{}').material);
          if(cancelAt)assert(!ticket,'canceling must not create a pending craft');
        }finally{page.off('dialog',onDialog);}
        assert.equal(messages.length,expectedCount);
        return messages;
      };
      const [firstPrompt]=await clickCraft(1,1);
      assert.match(firstPrompt,/두 카드가 모두 소모/);
      for(const r of EVOLUTION_RECIPES){
        await select(r);
        const name=await page.locator('.ws-omega-forge h2').innerText();
        const [cost,warning]=await clickCraft(2,2);
        assert.match(cost,/두 카드가 모두 소모/);
        assert.match(cost,/마스터의 별 100억/);
        assert(warning.includes('최종 확인 · '+name));
        assert.match(warning,/흑무, 헬리오스 킹, 진 족로/);
        assert.match(warning,/실패하면 같은 용병은 즉시 재도전/);
        assert.match(warning,/성공하면 세 용병 모두 성공일로부터 4주/);
        assert(await action.isEnabled());
      }
      assert.deepEqual(requestIds,[]);
      await clickCraft(2);await page.locator('.mc-skip').click();await page.locator('.mc-result:not([hidden])').waitFor();
      assert.match(await page.locator('.mc-result').innerText(),/21레벨 족로 보존/);
      assert.match(await page.locator('.mc-result').innerText(),/같은 용병은 재료를 갖추면 즉시 재도전/);
      await page.locator('.mc-done').click();
      for(const r of EVOLUTION_RECIPES){
        await select(r);
        assert(await action.isDisabled());
        const reason=await page.locator('.ws-kairon-lock').innerText();
        if(r===EVOLUTION_RECIPES.at(-1))assert.doesNotMatch(reason,/12월 28일/);
        else assert.match(reason,/12월 28일/);
        assert.equal(await page.locator('.ws28-forge-pity strong').innerText(),'1 / 10회');
      }
      assert.equal(requestIds.length,1);
      // Reopen with the original ticket, as when a player misses the response.
      await page.evaluate(saved=>sessionStorage.setItem('cnine_pending_workshop_requests_v1881',saved),pendingSnapshot);
      await page.reload();await page.locator('[data-ws-section="MERCENARY_CRAFT"]').click();await select(EVOLUTION_RECIPES.at(-1));
      assert.match(await action.innerText(),/이전 제작 결과 확인/);
      await page.evaluate(()=>{window.MercenaryCraftReveal=undefined;});
      const [recovery]=await clickCraft(1);assert.match(recovery,/동일 요청번호/);
      const fallback=page.locator('#modal.ws81-material-result');
      await fallback.waitFor();
      assert.match(await fallback.innerText(),/같은 용병은 재료를 갖추면 즉시 재도전/);
      assert.doesNotMatch(await fallback.innerText(),/다음 제작 ·/);
      assert.deepEqual(requestIds,[requestIds[0],requestIds[0]]);
      assert.equal(await f.coin(user.id),17);
      await fallback.locator('button').click();
      await f.fund();await page.reload();await page.locator('[data-ws-section="MERCENARY_CRAFT"]').click();
      await select(EVOLUTION_RECIPES.at(-1));assert(await action.isEnabled());
      await clickCraft(2);await page.locator('.mc-skip').click();await page.locator('.mc-result:not([hidden])').waitFor();
      assert.match(await page.locator('.mc-result').innerText(),/진 족로 1장 획득/);
      await page.locator('.mc-done').click();
      for(const r of EVOLUTION_RECIPES){
        await select(r);assert(await action.isDisabled());assert.match(await page.locator('.ws-kairon-lock').innerText(),/12월 28일/);
      }
      assert.equal(new Set(requestIds).size,2);assert.equal(await f.cards(EVOLUTION_RECIPES.at(-1).code),1);
      console.log(`${width}px: failure, replay, immediate same-recipe retry and shared cooldown after success passed`);
    }finally{await page.close();await f.close();}
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
