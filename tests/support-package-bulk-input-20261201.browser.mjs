import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
import test from 'node:test';
import {pathToFileURL} from 'node:url';
import {packageFixture} from './helpers/support-package-fixture.mjs';

const playwright=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const origin='http://127.0.0.1:4197';
const fixturePage=`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<div id="lobby"></div><script type="module">
import {mountServerSupportNavigation} from '/js/server-support-v1.mjs';
const root=document.querySelector('#lobby').attachShadow({mode:'open'});
root.innerHTML='<dialog id="menu-dialog" data-menu-category="all"><h2>전체 메뉴</h2></dialog>';
localStorage.setItem('cnine_card_api_token','qa-2');
const request=async(path,{body}={})=>{
  const response=await window.packageApi(path,body);
  if(response.status!==200)throw Error(response.body.error);
  return response.body;
};
mountServerSupportNavigation({root,getUser:()=>({id:2}),request});
root.getElementById('menu-dialog').showModal();
</script></html>`;
const types={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};

test('package menu keeps the typing cursor and submits the quoted paid count on desktop and mobile',async()=>{
  const engine=process.env.PLAYWRIGHT_BROWSER||'chromium';
  const browser=await playwright[engine].launch({headless:true,...(process.env.PLAYWRIGHT_CHANNEL?{channel:process.env.PLAYWRIGHT_CHANNEL}:{})});
  const f=await packageFixture();
  try{
    f.clock.now=Date.parse('2026-12-01T12:00:00+09:00');
    await f.activate();
    const profiles=[
      {width:1440,height:900,mobile:false,offerIndex:0,quantity:30,before:0,price:'1,494,000',afterWon:'1,494,000원'},
      {width:390,height:844,mobile:true,offerIndex:1,quantity:50,before:30,price:'2,490,000',afterWon:'3,984,000원'},
      {width:1440,height:900,mobile:false,offerIndex:2,quantity:1,before:80,price:'49,800',afterWon:'4,033,800원',totalCubes:505},
      {width:390,height:844,mobile:true,offerIndex:2,quantity:2,before:81,price:'99,600',afterWon:'4,133,400원',totalCubes:1025}
    ];
    for(const {width,height,mobile,offerIndex,quantity,before,price,afterWon,totalCubes} of profiles){
      if(totalCubes)f.clock.now=Date.parse('2026-12-03T12:00:00+09:00');
      const context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
      const page=await context.newPage(),errors=[],orders=[];
      page.on('pageerror',error=>errors.push(error.message));
      await page.exposeFunction('packageApi',async(path,body)=>{
        const response=await f.call(path,{user:2,body});
        if(path==='server-support/package/apply')orders.push(response.body.order);
        return {status:response.status,body:response.body};
      });
      await page.route('**/*',async route=>{
        const url=new URL(route.request().url());
        if(url.origin!==origin)return route.abort();
        if(url.pathname==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:fixturePage});
        if(url.pathname==='/favicon.ico')return route.fulfill({status:204});
        const file=new URL('..'+url.pathname,import.meta.url);
        await route.fulfill({contentType:types[extname(file.pathname)]||'application/octet-stream',body:await readFile(file)});
      });
      await page.goto(origin);
      await page.getByRole('button',{name:'서버 안내',exact:true}).click();
      const entry=page.getByRole('button',{name:'패키지 구매',exact:true});
      if(totalCubes)assert.match(await entry.innerText(),/SSS 미라클큐브 패키지/);
      await entry.click();
      if(totalCubes)await page.getByRole('button',{name:'SSS 미라클큐브 패키지',exact:true}).click();
      else await page.locator('[data-package-product]').nth(offerIndex).click();
      const input=page.getByRole('spinbutton',{name:'신청 횟수'}),apply=page.locator('[data-package-apply]');
      for(const preset of [30,50]){
        const button=page.getByRole('button',{name:preset+'회',exact:true});
        await button.click();
        assert.equal(await input.inputValue(),String(preset));
        assert.equal(await button.getAttribute('aria-pressed'),'true');
      }
      for(const invalid of ['', '0','101','1.5']){
        await input.fill(invalid);
        assert.equal(await apply.isDisabled(),true);
        assert.equal(await input.getAttribute('aria-invalid'),'true');
        assert.equal(await page.locator('[data-package-price]').innerText(),'—');
      }
      await input.focus();
      await input.evaluate(element=>{window.originalQuantityInput=element;});
      for(const typed of [quantity===30?50:30,quantity]){
        await input.press('ControlOrMeta+A');
        await page.keyboard.type(String(typed));
        assert.equal(await input.inputValue(),String(typed));
        assert.equal(await input.evaluate(element=>element===window.originalQuantityInput&&element===element.getRootNode().activeElement),true);
        assert.equal(await page.locator('[data-package-price]').innerText(),(typed*49800).toLocaleString('ko-KR'));
      }
      assert.equal(await page.locator('[data-package-price]').innerText(),price);
      assert.equal(await page.locator('[data-package-total-count]').innerText(),String(totalCubes?quantity:quantity*3));
      if(totalCubes){
        assert.match(await page.locator('.spkg-event').innerText(),/1\+1 미적용/);
        assert.equal(await page.locator('.spkg-rewards article').count(),1);
        assert.equal(await page.locator('.spkg-rewards b').innerText(),(quantity*500).toLocaleString('ko-KR')+'개');
        assert.equal(await page.locator('[data-package-total-cubes]').innerText(),'SSS 미라클큐브 '+totalCubes.toLocaleString('ko-KR')+'개');
      }
      assert.equal(await page.locator('[data-package-paid-before]').innerText(),before+'회');
      assert.equal(await page.locator('[data-package-paid-after]').innerText(),(before+quantity)+'회');
      assert.equal(await page.locator('[data-package-paid-won]').innerText(),afterWon);
      assert.equal(await page.locator('.spkg').evaluate(element=>element.scrollWidth<=element.clientWidth+1),true);
      await apply.click();
      await page.getByText('구매 신청이 접수되었습니다.',{exact:true}).waitFor();
      assert.equal(orders.length,1);
      assert.equal(orders[0].quantity,quantity);
      assert.equal(await input.isDisabled(),true);
      const paid=await f.process(orders[0]);
      assert.equal(paid.status,200);
      if(totalCubes)assert.equal(paid.body.order.fulfillment.items.find(item=>item.code==='SSS_MIRACLE_CUBE').quantity,totalCubes);
      assert.deepEqual(errors,[]);
      await context.close();
    }
  }finally{await browser.close();await f.close();}
});
