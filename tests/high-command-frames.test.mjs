import assert from 'node:assert/strict';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {rankIconUrl} from '../shared/account-ranks-v1.mjs';

const directory=new URL('../assets/ui/account-ranks-v2/',import.meta.url);
const codes=['GRAND_MARSHAL','COMMANDER_IN_CHIEF','IMPERIAL_MARSHAL'];

for(const code of codes)for(const size of [96,384]){
  test(`${code} at ${size}px has a moving light on all four frame edges`,async()=>{
    const icon=new URL(rankIconUrl(code,size),'https://game.test');
    const still=new URL(rankIconUrl(code,size,true),icon);
    assert.ok(icon.searchParams.has('v'));
    assert.equal(still.search,'');
    const file=url=>fileURLToPath(new URL(url.pathname.split('/').pop(),directory));
    const motion=sharp(file(icon),{animated:true}),rest=sharp(file(still),{animated:true});
    const meta=await motion.metadata(),stillMeta=await rest.metadata();
    assert.deepEqual([meta.width,meta.pageHeight,meta.pages,meta.loop],[size,size,100,0]);
    assert.deepEqual(meta.delay,Array(100).fill(60));
    assert.deepEqual([stillMeta.width,stillMeta.height,stillMeta.pages??1],[size,size,1]);
    const data=await motion.removeAlpha().raw().toBuffer(),base=await rest.removeAlpha().raw().toBuffer();
    const stride=size*size*3,step=size/96;
    const sides=[(x,d)=>[x,d],(x,d)=>[95-d,x],(x,d)=>[95-x,95-d],(x,d)=>[d,95-x]];
    for(const side of sides)for(const start of [18,38,58]){
      let sampled=0,moving=0;
      for(let along=start;along<start+20;along++)for(let depth=2;depth<=9;depth++){
        const [x,y]=side(along,depth);
        const green=(y*step*size+x*step)*3+1;
        // The metal sweep alone hardly changes these dark pixels beside the rim.
        if(base[green]>90)continue;
        let min=255,max=0;
        for(let frame=0;frame<meta.pages;frame+=2){
          const value=data[frame*stride+green];
          min=Math.min(min,value);max=Math.max(max,value);
        }
        sampled++;
        if(max-min>75)moving++;
      }
      assert.ok(sampled>0&&moving/sampled>.25,'Light must traverse every third of the four edges');
    }
  });
}
