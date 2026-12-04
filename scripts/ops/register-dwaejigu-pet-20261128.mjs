import {fileURLToPath} from 'node:url';
import {petDraftFromArt,validatePetCmsDocument} from '../../shared/pet-cms-v1.mjs';

// Use the same revision check, audit and request receipt as an OWNER saving the CMS.
export async function registerDwaejiguPet(request){
  const current=await request('admin/pets');
  const code='PET-DWAEJIGU';
  const existing=current.document.pets.find(pet=>pet.code===code);
  if(existing)return {added:false,revision:current.revision,pet:existing};

  const art=current.artCatalog.find(row=>row.code===code);
  if(!art)throw new Error('펫 CMS에서 돼지구 원화를 찾을 수 없습니다.');
  const pet=petDraftFromArt(art);
  const document=validatePetCmsDocument({...current.document,pets:[...current.document.pets,pet]});
  const saved=await request('admin/pets',{method:'PATCH',body:{
    document,expectedRevision:current.revision,requestId:'register-dwaejigu-pet-20261128-v1',
  }});
  return {added:!saved.replayed,revision:saved.savedRevision,pet:saved.document.pets.find(row=>row.code===code)};
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const origin=new URL(process.argv[2]);
  const token=process.env.REVERSECALL_ADMIN_TOKEN;
  if(!token||origin.protocol!=='https:'&&!['localhost','127.0.0.1','[::1]'].includes(origin.hostname)){
    throw new Error('게임 서버 주소와 REVERSECALL_ADMIN_TOKEN이 필요합니다. 원격 서버에는 HTTPS를 사용하세요.');
  }
  const result=await registerDwaejiguPet(async(path,options={})=>{
    const response=await fetch(new URL('/api/'+path,origin),{
      method:options.method||'GET',redirect:'error',
      headers:{authorization:'Bearer '+token,'content-type':'application/json',origin:origin.origin},
      body:options.body&&JSON.stringify(options.body),
    });
    const body=await response.json();
    if(!response.ok)throw new Error(body.error||'펫 CMS 등록 실패 ('+response.status+')');
    return body;
  });
  console.log(JSON.stringify(result));
}
