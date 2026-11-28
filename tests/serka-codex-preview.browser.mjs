import assert from 'node:assert/strict';
import {startCodexUiServer} from './helpers/mercenary-codex-ui-server.mjs';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const server=await startCodexUiServer();
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
  for(const width of [1360,390]){
    const page=await browser.newPage({viewport:{width,height:844},serviceWorkers:'block'});
    const stylesheet=await page.request.get(server.origin+'/mercenary-codex/command.css');
    assert.equal(stylesheet.status(),200,'check the actual responsive stylesheet');
    await page.goto(server.origin+'/mercenary-codex/?view=limited&q='+encodeURIComponent('세르카')+'#V-956');
    const row=page.getByRole('button',{name:'세르카 SSS 리미티드 선택'});
    await row.waitFor();if(width===390)await row.click();
    assert.equal(await page.locator('#selectionName').innerText(),'세르카');
    const preview=page.getByRole('link',{name:'스킬 미리보기'});
    await preview.click();await page.waitForFunction(()=>document.querySelector('#skill')?.disabled===false);
    assert.equal(await page.locator('#skill option').count(),18);
    await page.close();
  }
}finally{await browser.close();await server.close();}
