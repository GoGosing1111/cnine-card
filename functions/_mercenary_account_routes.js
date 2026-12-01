import {V3_JOINT_RELEASE_ENABLED} from '../shared/v3-joint-release-v1.mjs';
import {handleMercenaryAdvancement} from './_mercenary_advancement.js';
import {handleMercenaryFusion} from './_mercenary_fusion.js';
import {handleMercenaryLevel} from './_mercenary_level.js';
import {handleMercenaryEquipment} from './_mercenary_equipment.js';
import {handleEquipmentRecycling,RECYCLING_PATH} from './_mercenary_equipment_recycling.js';
import {MERCENARY_DEPLOYMENT_RELEASE_ENABLED} from '../shared/mercenary-public-release-v2097.mjs';
import {readJointBody,jointError,jointResponseError} from './_joint_request.js';
import {mercenaryAccountState,readMercenaryRuntime,saveMercenaryRuntime,openMercenaryCards,mercenaryOpeningReceipt,saveMercenaryLoadout,growMercenary} from './_mercenary_account.js';
import {handleHyperOpening,hyperOpeningFeature,hyperOpeningRuntime,hyperOpeningGuards,HYPER_OPEN_PATHS} from './_hyper_pack_opening.js';
export const isMercenaryAccountPath=path=>path.startsWith('mercenaries/v3/')||['mercenary-cards/open','mercenary-cards/open-batch','mercenary-cards/feature','hyper-pack/open'].includes(path);
export const mercenaryUsesInnerLock=path=>isMercenaryAccountPath(path);
export async function handleMercenaryAccount({path,request,env,deps}){
  if(path===RECYCLING_PATH||path.startsWith(RECYCLING_PATH+'/'))return handleEquipmentRecycling({path,request,env,deps});
  if(path.startsWith('mercenaries/v3/advancement/'))return handleMercenaryAdvancement({path,request,env,deps});
  const equipment=await handleMercenaryEquipment({path,request,env,deps});if(equipment)return equipment;
  const leveling=await handleMercenaryLevel({path,request,env,deps});if(leveling)return leveling;
  const fusion=await handleMercenaryFusion({path,request,env,deps});if(fusion)return fusion;
  if(path==='admin/mercenaries/opening')return handleHyperOpening({path,request,env,deps});
  if(!isMercenaryAccountPath(path)&&path!=='admin/mercenaries/runtime')return null;
  if(path==='mercenary-cards/feature'){
    try{return request.method==='GET'?deps.json(await hyperOpeningFeature(env)):deps.json({error:'GET 요청이 필요합니다.'},405);}catch(error){return jointResponseError(error,deps.json);}
  }
  const opening=HYPER_OPEN_PATHS.has(path),collection=['mercenaries/v3/state','mercenaries/v3/receipt'].includes(path);
  if(!V3_JOINT_RELEASE_ENABLED&&!opening&&!collection&&!(MERCENARY_DEPLOYMENT_RELEASE_ENABLED&&path==='mercenaries/v3/loadout')&&path!=='admin/mercenaries/runtime')return deps.json({code:'MERCENARY_OPENING_DISABLED',error:'용병 공동 업데이트를 준비 중입니다.',userOpeningEnabled:false},423);
  if(opening){try{if(!(await hyperOpeningFeature(env)).userOpeningEnabled)return deps.json({code:'MERCENARY_OPENING_DISABLED',error:'하이퍼팩 개봉은 현재 OFF입니다.',userOpeningEnabled:false},409);}catch(error){return jointResponseError(error,deps.json);}}
  if(opening||collection)return handleMercenaryAccountReady({path,request,env,deps,publicOpening:true});
  return handleMercenaryAccountReady({path,request,env,deps});
}
export async function handleMercenaryAccountReady({path,request,env,deps,publicOpening=false}){
  const {authenticate,json,withUserMutationLock}=deps;
  try{const user=await authenticate(request,env);if(!user)throw jointError('MERCENARY_AUTH','로그인이 필요합니다.',401);
    const admin=path==='admin/mercenaries/runtime';if(admin&&user.role!=='OWNER')throw jointError('MERCENARY_PERMISSION','OWNER만 관리할 수 있습니다.',403);
    if(request.method==='GET'){
      if(admin)return json({policy:await readMercenaryRuntime(env,{draft:true}),releaseEnabled:V3_JOINT_RELEASE_ENABLED});
      if(path==='mercenaries/v3/state'){const state=await mercenaryAccountState(env,user);if(publicOpening){state.available=MERCENARY_DEPLOYMENT_RELEASE_ENABLED||V3_JOINT_RELEASE_ENABLED&&state.available;state.openingAvailable=(await hyperOpeningFeature(env)).userOpeningEnabled;}return json(state);}
      if(path==='mercenaries/v3/receipt')return json(await mercenaryOpeningReceipt(env,user,new URL(request.url).searchParams.get('requestId')));
    }
    if(request.method!==(admin?'PATCH':'POST'))throw jointError('MERCENARY_METHOD','지원하지 않는 요청입니다.',405);
    const action=['mercenary-cards/open','mercenary-cards/open-batch','hyper-pack/open','mercenaries/v3/open'].includes(path)?'OPEN':path==='mercenaries/v3/loadout'?'LOADOUT':path==='mercenaries/v3/train'?'TRAIN':path==='mercenaries/v3/level-up'?'LEVEL':null;
    if(!admin&&!action)throw jointError('MERCENARY_PATH','용병 경로를 찾을 수 없습니다.',404);
    const fields=admin?['policy']:action==='OPEN'?['requestId','count']:action==='LOADOUT'?['requestId','mercenaryCode','mercenaryCodes','revision','mode']:['requestId','mercenaryCode','revision','quantity'];
    const body=await readJointBody(request,{fields});
    if(path==='mercenary-cards/open'&&body.count!==1)throw jointError('MERCENARY_SINGLE_COUNT','1회 개봉은 정확히 1장만 요청할 수 있습니다.',400);
    if(typeof withUserMutationLock!=='function')throw jointError('MERCENARY_LOCK','계정 잠금 서비스를 확인하세요.',503);
    return json(await withUserMutationLock(env,user.id,path,async()=>admin?{policy:await saveMercenaryRuntime(env,user,body.policy),releaseEnabled:false}:action==='OPEN'?openMercenaryCards(env,user,body,publicOpening?{readOpeningPolicy:hyperOpeningRuntime,openingGuards:hyperOpeningGuards}:{}):action==='LOADOUT'?saveMercenaryLoadout(env,user,body):growMercenary(env,user,body,action)));
  }catch(error){return jointResponseError(error,json);}
}
