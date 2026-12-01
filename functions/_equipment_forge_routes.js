import {FORGE_RUNTIME_RELEASE_ENABLED,EQUIPMENT_FORGE_RELEASE_ENABLED} from '../shared/equipment-forge-release-v1.mjs';
import {readForgeSettings,readForgePublicStatus} from './_equipment_forge_public.js';
import {readJointBody,jointError,jointResponseError} from './_joint_request.js';
import {readForgeRuntime,saveForgeRuntime,forgeAccountState,forgeQuote,executeForge,forgeReceipt,readForgeWallet} from './_equipment_forge_transactions.js';
import {forgeAdminState} from './_equipment_forge_cms.js';
import {forgeAdvancedAdminState,saveForgeAdvancedPolicy} from './_equipment_forge_advanced.js';
export const isForgeRuntimePath=path=>path.startsWith('character/equipment/forge/')||['admin/equipment-forge/runtime','admin/equipment-forge/advanced'].includes(path);
export async function handleForgeRuntime({path,request,env,deps}){
 if(!isForgeRuntimePath(path))return null;
 // Preserve the approved public inventory/notice during the joint release hold.
 if(!FORGE_RUNTIME_RELEASE_ENABLED&&!path.startsWith('admin/equipment-forge/'))return null;
 return handleForgeRuntimeReady({path,request,env,deps});
}
export async function handleForgeRuntimeReady({path,request,env,deps}){
 const {authenticate,json,withUserMutationLock}=deps;
 try{
  if(path==='character/equipment/forge/status'){
   if(request.method!=='GET')throw jointError('FORGE_METHOD','지원하지 않는 요청입니다.',405);
   return json(await readForgePublicStatus(env));
  }
  const user=await authenticate(request,env);if(!user)throw jointError('FORGE_AUTH','로그인이 필요합니다.',401);const advancedAdmin=path==='admin/equipment-forge/advanced',admin=advancedAdmin||path==='admin/equipment-forge/runtime';
  if(admin&&user.role!=='OWNER')throw jointError('FORGE_PERMISSION','OWNER만 정책을 관리할 수 있습니다.',403);
  if(!admin&&EQUIPMENT_FORGE_RELEASE_ENABLED&&!(await readForgeSettings(env)).settings.publicVisible)throw jointError('FORGE_NOT_PUBLIC','강화 센터를 준비하고 있습니다.',403);
  const action=path.split('/').at(-1),url=new URL(request.url);
  if(request.method==='GET'){
   if(advancedAdmin)return json(await forgeAdvancedAdminState(env));
   if(admin)return json(await forgeAdminState(env,await readForgeRuntime(env,{draft:true})));
   if(action==='state')return json(await forgeAccountState(env,user,{group:url.searchParams.get('group')||'all',beforeId:url.searchParams.get('beforeId'),focusId:url.searchParams.get('focusId'),limit:40}));
   if(action==='receipt')return json(await forgeReceipt(env,user,url.searchParams.get('requestId'),url.searchParams.get('kind')));
  }
  if(request.method!==(admin?'PATCH':'POST'))throw jointError('FORGE_METHOD','지원하지 않는 요청입니다.',405);
  if(!admin&&!['quote','enhance','restore'].includes(action))throw jointError('FORGE_PATH','강화 경로를 찾을 수 없습니다.',404);
  const fields=admin?['policy']:action==='quote'?['requestId','kind','instanceId','recordId','useProtection','useGuaranteedScroll']:['requestId','quoteId'],body=await readJointBody(request,{fields,maxBytes:24000});
  // A quote is only an expiring snapshot. It never charges or changes equipment.
  // Do not contend with enhancement / other game actions for the account lock.
  // Execution still owns the shared mutation lock and revalidates the snapshot.
  if(!admin&&action==='quote'){
   const quote=await forgeQuote(env,user,body);
   if(url.searchParams.get('wallet')==='1')quote.wallet=await readForgeWallet(env.DB,user.id,quote.protection.itemCode);
   return json(quote);
  }
  if(typeof withUserMutationLock!=='function')throw jointError('FORGE_LOCK','계정 잠금 서비스를 확인하세요.',503);
  return json(await withUserMutationLock(env,user.id,path,async()=>advancedAdmin?saveForgeAdvancedPolicy(env,user,body.policy):admin?forgeAdminState(env,await saveForgeRuntime(env,user,body.policy)):executeForge(env,user,body,action==='enhance'?'ENHANCE':'RESTORE',{randomInt:deps.forgeRandomInt})));
 }catch(error){return jointResponseError(error,json);}
}
