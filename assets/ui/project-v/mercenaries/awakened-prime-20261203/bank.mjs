import {field} from './field.mjs?field=20261203-v2';
export {field};

async function decode(blob){
  if(typeof createImageBitmap==='function'){
    try{return await createImageBitmap(blob);}catch{/* Safari can decode through its image element. */}
  }
  const url=URL.createObjectURL(blob);
  try{const image=new Image();image.src=url;await image.decode();return image;}
  finally{URL.revokeObjectURL(url);}
}

export async function openBank(compact){
  const edition=compact?'compact':'desktop',controller=new AbortController(),options={signal:controller.signal};
  async function get(name){
    const response=await fetch(new URL(name,import.meta.url),options);
    if(!response.ok)throw Error('각성 프라임 리소스 '+name+' '+response.status);
    return response;
  }
  const manifest=await (await get('textures.json?field=20261203-v2')).json(),index=manifest.editions[edition];
  const chunks=new Map(),surfaces=new Map(),limit=(compact?24:72)*1024*1024;
  let used=0,stamp=0,disposed=false;
  function chunk(n){
    if(!chunks.has(n))chunks.set(n,get(edition+'-'+n+'.bin').then(r=>r.blob()).catch(e=>{chunks.delete(n);throw e;}));
    return chunks.get(n);
  }
  function prefetch(id){
    if(disposed)return;
    const parts=new Set(manifest.clips[id].map(key=>{
      const [kind,i]=key.split('/');return index[kind][i][0];
    }));
    for(const part of parts)void chunk(part).catch(()=>{});
  }
  function retain(key){
    let item=surfaces.get(key);
    if(!item){
      const [kind,i]=key.split('/'),[n,start,length]=index[kind][i];
      item={refs:0,stamp:0,image:null,bytes:0,promise:null};
      item.promise=chunk(n).then(async blob=>{
        if(blob.size<start+length)throw Error('각성 프라임 이미지 묶음이 불완전합니다.');
        const image=await decode(blob.slice(start,start+length,'image/webp'));
        if(disposed){image.close?.();throw Error('전장이 종료되었습니다.');}
        item.image=image;item.bytes=image.width*image.height*4;used+=item.bytes;return image;
      }).catch(e=>{if(surfaces.get(key)===item)surfaces.delete(key);throw e;});
      surfaces.set(key,item);
    }
    item.refs++;item.stamp=++stamp;return item;
  }
  function trim(){
    if(used<=limit)return;
    for(const [key,item] of [...surfaces].filter(([,v])=>!v.refs&&v.image).sort((a,b)=>a[1].stamp-b[1].stamp)){
      surfaces.delete(key);item.image.close?.();used-=item.bytes;if(used<=limit)break;
    }
  }
  async function prepare(id){
    if(disposed)throw Error('전장이 종료되었습니다.');
    const keys=manifest.clips[id],items=keys.map(retain);
    let released=false;
    function release(){if(!released){released=true;for(const item of items)item.refs--;trim();}}
    try{
      const images=await Promise.all(items.map(item=>item.promise));
      const art={art:[],echo:[],ink:[],pages:[],pageSizes:manifest.sizes.pages,registration:field.registration,plateScale:compact?.5:1};
      keys.forEach((key,i)=>{const [kind,n]=key.split('/');if(kind==='idle')art.idle=images[i];else art[kind][n]=images[i];});
      return {art,release};
    }catch(error){release();throw error;}
  }
  function destroy(){
    disposed=true;controller.abort();for(const item of surfaces.values())item.image?.close?.();
    surfaces.clear();chunks.clear();used=0;
  }
  return {field,prepare,prefetch,destroy,edition};
}
