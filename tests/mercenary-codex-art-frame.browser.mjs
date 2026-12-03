import assert from 'node:assert/strict';
import test from 'node:test';
import {startCodexUiServer} from './helpers/mercenary-codex-ui-server.mjs';

const {chromium,webkit}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');

test('the codex frame follows tall, wide and standard illustrations on desktop and mobile',async()=>{
  const server=await startCodexUiServer();
  try{
    for(const [engine,width] of [[chromium,1360],[webkit,390]]){
      const mobile=width===390;
      const browser=await engine.launch(mobile?{headless:true}:{channel:'chrome',headless:true,args:['--mute-audio']});
      try{
        const page=await browser.newPage({viewport:{width,height:900},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'});
        await page.route('**/*',route=>new URL(route.request().url()).origin===server.origin?route.continue():route.abort());
        await page.goto(server.origin+'/mercenary-codex/?view=all');
        for(const code of ['V-948','V-974','V-966','V-987','V-957','V-001']){
          await page.locator('.roster-row[data-code="'+code+'"]').click();
          const button=page.locator('#portraitDisplay [data-art-code="'+code+'"]');
          const canvas=await button.evaluate(async card=>{
            const art=card.querySelector('.source-art'),frame=card.querySelector('.card-frame');
            await Promise.all([art.decode(),frame.decode()]);
            const a=art.getBoundingClientRect(),f=frame.getBoundingClientRect();
            return {naturalRatio:art.naturalWidth/art.naturalHeight,renderedRatio:a.width/a.height,
              width:f.width,height:f.height,left:a.left-f.left,top:a.top-f.top,artWidth:a.width,artHeight:a.height};
          });
          const label=code+' at '+width+'px';
          assert(canvas.width>0&&canvas.height>0,label+' displays the frame');
          assert(Math.abs(canvas.renderedRatio/canvas.naturalRatio-1)<.003,label+' preserves the full illustration');
          const card=server.catalog.cards.find(c=>c.code===code);
          const opening=card.artWindow||{left:4,top:4,width:92,height:92};
          const expected=[canvas.width*opening.left/100,canvas.height*opening.top/100,canvas.width*opening.width/100,canvas.height*opening.height/100];
          const actual=[canvas.left,canvas.top,canvas.artWidth,canvas.artHeight];
          actual.forEach((value,index)=>assert(Math.abs(value-expected[index])<1,label+' fills its artwork window'));
          if(mobile)await page.locator('#closeInspection').click();
        }
      }finally{await browser.close();}
    }
  }finally{
    await server.close();
  }
});
