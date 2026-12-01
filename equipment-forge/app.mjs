import {ForgeFX} from '/preview/equipment-forge-v1/source/fx.mjs';
import {forgePower} from '/shared/equipment-forge-policy-v1.mjs?v=20261012-scrolls';
import {forgeQuoteShortages,FORGE_REPAIR_COUPON} from '/shared/equipment-forge-resources-v1.mjs?v=20261201-auto';
import {forgeScrollForSlot,forgeAdvancedReadiness} from '/shared/equipment-forge-advanced-v1.mjs?v=20261012-scrolls';
import {createForgeTransport,createForgeQuoteQueue,readForgePending,terminalForgeErrors,runAutoForge} from './requests.mjs?v=20261201-auto';
import {polishDisplay,polishMarkHtml,polishDetailsHtml} from '/shared/equipment-polish-display-v1.mjs?v=20261118';
const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const guarantee=$('guarantee-toggle'),guaranteeCode='GUARANTEED_ENHANCEMENT_SCROLL';
const entryParams=new URLSearchParams(location.search),groupNames={all:'보유 장비',mercenary:'용병 장비',weapon:'무기',armor:'방어구',accessory:'장신구'};
guarantee.checked=entryParams.get('guaranteed')==='1';
const slots={WEAPON:'무기',TOP:'상의',BOTTOM:'하의',SHOES:'신발',ACCESSORY:'장신구'};
const token=()=>localStorage.getItem('cnine_card_api_token')||sessionStorage.getItem('cnine_card_api_token')||'';
function imageUrl(raw){try{const u=new URL(raw,location.origin+'/');return ((u.origin===location.origin&&u.pathname.startsWith('/assets/'))||u.protocol==='https:')&&!u.username&&!u.password?u.href:'';}catch{return '';}}
const number=v=>{try{return BigInt(v).toLocaleString('ko-KR');}catch{return '—';}};
const coin=v=>{try{const n=BigInt(v);if(n<100000000n)return number(n);const fraction=(n%100000000n).toString().padStart(8,'0').replace(/0+$/,'');return `${number(n/100000000n)}${fraction?'.'+fraction:''}억`;}catch{return '—';}};
let data=null,items=[],cursor=null,group=Object.hasOwn(groupNames,entryParams.get('group'))?entryParams.get('group'):'all',focusId=/^[1-9]\d{0,18}$/.test(entryParams.get('focusId')||'')?entryParams.get('focusId'):null,loadError='',mode='enhance',selected=null,loading=false,generation=0,controller=null,fx=null,activeToken=token(),lastLoad=0,quote=null,quoteGeneration=0,executing=false;
let lifetime=new AbortController(),recovering=false,quoteRetry=null,checkedPending='',fxGeneration=0,pendingSubmit=false;
let autoRun=null,autoResult=null;
const targetSelect=$('auto-target'),autoStart=$('auto-start');
const busy=()=>executing||recovering||Boolean(autoRun);
const request=createForgeTransport();
const quoteQueue=createForgeQuoteQueue((body,options)=>request('quote',{...options,body,retries:2}));
const outcomeNames={SUCCESS:'강화 성공',MAINTAIN:'강화 유지',DESTROY:'장비 파괴',PROTECTED:'장비 보호 성공',RESTORED:'장비 복구 완료'};
const recordLabel=item=>item?.destructionSource==='WORKSHOP_EQUIPMENT_CRAFT'?'제작 실패 · 리페어 복구':'파괴 기록';
const visibleItems=()=>mode==='restore'?(data?.records||[]).filter(r=>!r.restoredInstanceId).map(r=>({...r,selectionId:r.recordId})):items.map(r=>({...r,selectionId:r.instanceId}));
const pendingKey=()=>`cnine.forge.pending:${data?.accountId||''}`;
class EquipmentPresentation extends ForgeFX{
  layout(){super.layout();if(this.texture&&this.item?.slot!=='WEAPON'){
    this.weaponWidth=Math.min(this.w*.62,this.h*.35*this.texture.width/this.texture.height);this.weaponHeight=this.weaponWidth*this.texture.height/this.texture.width;this.center.y=this.h*.5;
    this.weapon.width=this.weaponWidth;this.weapon.height=this.weaponHeight;this.makeFragments();this.render();
  }}
}
const api=(path,signal,body,options={})=>request(path,{signal:signal||lifetime.signal,body,token:activeToken,...options});
const scrollCost=document.createElement('div');scrollCost.className='forge-scroll-cost';scrollCost.hidden=true;document.querySelector('.material-list').after(scrollCost);
const polishDetail=document.createElement('div');polishDetail.id='forge-polish-detail';document.querySelector('.power-preview').after(polishDetail);
const connection=document.createElement('section');connection.className='forge-connection';connection.id='forge-connection';connection.hidden=true;connection.setAttribute('role','status');
connection.innerHTML='<p></p><button type="button" class="text-button" id="forge-retry">다시 시도</button>';document.querySelector('.control-panel').prepend(connection);
function connectionNotice(text='',retry=null,label='다시 시도'){
 connection.hidden=!text;connection.querySelector('p').textContent=text;const b=$('forge-retry');b.hidden=!retry;b.disabled=executing||recovering;b.textContent=label;b.onclick=retry;
}
function getPending(){return data?.accountId?readForgePending(localStorage,pendingKey()):null;}
function safePending(){try{return getPending();}catch(error){connectionNotice(error.message);return {invalid:true};}}
function removePending(key,requestId){try{if(readForgePending(localStorage,key)?.requestId===requestId)localStorage.removeItem(key);}catch{}}
function pendingButtons(pending){
 for(const id of ['enhance-button','restore-button']){const button=$(id);button.disabled=executing||recovering||!pending||pending.invalid===true;button.querySelector('span').textContent=executing?'요청 처리 중':recovering?'이전 결과 확인 중':pending?.invalid?'이전 결과 확인 필요':pendingSubmit?'같은 요청 이어서 확인':'이전 결과 확인';}
}
function pendingNotice(){
 const label=pendingSubmit?'같은 요청 이어서 확인':'이전 결과 확인';
 connectionNotice(pendingSubmit?'완료된 결과가 아직 없습니다. 같은 요청을 이어서 확인하면 중복 차감 없이 재개합니다.':'이전 강화·복구 결과를 확인해야 합니다. 아래 버튼으로 결과를 확인하세요.',()=>void recoverPending(pendingSubmit),label);
 $('rate-level').textContent='결과 확인';$('stage-status').textContent='이전 결과 확인 필요';$('power-after').textContent='결과 확인';
 document.querySelector('.material-heading span').textContent='결과 확인 대기';document.querySelector('.material-list').textContent='이전 요청의 결과를 확인하면 다음 강화의 확률과 비용을 표시합니다.';
 document.querySelector('.risk-note p').textContent='이전 결과 조회만으로는 재료가 소모되지 않습니다. 미완료 요청은 기존 요청 그대로 이어서 처리합니다.';recover.hidden=false;
}
function reconcileCompletedPending(){
 let pending;try{pending=getPending();}catch{return;}
 // The authenticated state already contains an authoritative terminal result.
 // Match both identifiers; unrelated history must never discard an unknown request.
 if(pending&&(data.history||[]).some(row=>row.requestId===pending.requestId&&row.kind===`FORGE_${pending.kind}`&&row.status==='COMPLETED')){
  removePending(pendingKey(),pending.requestId);pendingSubmit=false;toast('이전 요청은 정상 완료됐습니다. 최신 장비를 확인하세요.');
 }
}
function toast(text){$('toast').textContent=text;$('toast').hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').hidden=true,3500);}
function protectionHint(item,{pending=false}={}){
 const control=$('protection-toggle'),status=$('protection-status'),card=document.querySelector('.protection-card');
 const level=item?.enhancement?.level,quantity=data?.policy?.steps?.[level]?.protectionQuantity,owned=data?.wallet?.protection;
 let text,state='unavailable';
 if(pending)text='이전 강화 결과를 확인한 뒤 보호권을 선택할 수 있습니다.';
 else if(executing||recovering)text='강화 결과를 확인하고 있습니다. 처리 중에는 보호권 선택을 바꿀 수 없습니다.';
 else if(!activeToken)text='로그인 후 장비를 선택하면 보호권 사용 조건을 확인할 수 있습니다.';
 else if(!item||mode!=='enhance')text='강화할 장비를 선택하면 보호권 사용 조건을 확인할 수 있습니다.';
 else if(!data?.canEnhance)text='현재 강화가 중지되어 보호권을 사용할 수 없습니다.';
 else if(guarantee.checked&&level<(data.policy.maxLevel||15))text='확정 강화는 파괴되지 않아 보호권이 필요하지 않습니다.';
 else if(level>=(data.policy.maxLevel||15))text='최대 강화 단계입니다. 추가 강화와 보호권 사용이 불가능합니다.';
 else if(!data.policy.protection?.itemCode||quantity==null)text=`+${level+1} 도전의 보호권 설정을 준비 중입니다.`;
 else if(quantity===0){
  const first=data.policy.steps.findIndex(step=>step.protectionQuantity>0)+1;
  text=`현재 +${level} → +${level+1} 도전은 보호권 사용 불가입니다.${first>level+1?' +'+first+' 도전부터 사용할 수 있습니다.':''}`;
 }else{
  const missing=Math.max(0,quantity-Number(owned||0));state=missing?'shortage':control.checked?'selected':'available';
  text=`${control.checked?'사용 선택됨':missing?'보호권 부족':'사용 가능'} · +${level+1} 도전 ${number(quantity)}장 필요 / 보유 ${number(owned)}장${missing?' / '+number(missing)+'장 부족':''}`;
 }
 status.textContent=text;status.dataset.state=state;card.title=text;control.title=text;
 control.setAttribute('aria-describedby','protection-status');
}
function maxAutoTarget(level){
 const max=data?.policy?.maxLevel||15,advanced=data?.policy?.advanced;
 if(!advanced)return max;
 const locked=forgeAdvancedReadiness(advanced).find(step=>step.targetLevel>level&&!step.ready);
 return locked?Math.min(locked.targetLevel-1,max):max;
}
function renderAuto(){
 $('forge-auto').hidden=mode!=='enhance';
 if(mode!=='enhance')return;
 const item=autoRun?.item||items.find(row=>row.instanceId===selected);
 const level=autoRun?.level??item?.enhancement?.level;
 const max=maxAutoTarget(level),wallet=autoRun?.wallet||data?.wallet;
 const key=JSON.stringify([data?.accountId,selected,level,max]);
 if(!autoRun&&targetSelect.dataset.key!==key){
  targetSelect.dataset.key=key;
  const options=['<option value="">목표 선택</option>'];
  for(let n=level+1;n<=max;n++)options.push(`<option value="${n}">+${n}강</option>`);
  targetSelect.innerHTML=options.join('');targetSelect.value='';
 }
 const available=data?.canEnhance&&Number.isInteger(level)&&level<max;
 targetSelect.disabled=busy()||loading||!available;
 const target=Number(targetSelect.value);
 const ready=available&&target>level&&target<=max&&quote?.kind==='ENHANCE'&&quote.item.instanceId===selected&&!forgeQuoteShortages(quote,wallet).length;
 autoStart.disabled=autoRun?Boolean(autoRun.stopReason):!ready||loading||busy()||Boolean(loadError);
 autoStart.dataset.running=String(Boolean(autoRun));
 autoStart.textContent=autoRun?(autoRun.stopReason?'중지 처리 중':'자동 강화 중지'):(target?`+${target}까지 자동 강화`:'자동 강화 시작');
 $('auto-level').textContent=Number.isInteger(level)?(autoRun?.recordId?`파괴 당시 +${level}`:`현재 +${level}`):'';
 $('auto-stock').hidden=!item||!wallet;
 if(item&&wallet){
  const scroll=forgeScrollForSlot(item.slot);
  $('auto-scroll-image').src='/'+scroll.image;
  $('auto-scroll-name').textContent=scroll.name;
  $('auto-scroll-count').textContent=number(wallet.scrolls?.[scroll.code]??0)+'장';
  $('auto-coupon-count').textContent=wallet.repairCoupons==null?'—':number(wallet.repairCoupons)+'장';
 }
 const repair=data?.policy?.restoration;
 let policyText='강화할 장비를 선택하세요.';
 if(item){
  if(!data?.canEnhance)policyText='현재 장비 강화를 이용할 수 없습니다.';
  else if(level>=max&&!autoRun)policyText=level>=(data.policy.maxLevel||15)?'최대 강화 단계에 도달했습니다.':'다음 강화 단계는 아직 열리지 않았습니다.';
  else{
   let repairText='파괴 시 자동 복구를 사용할 수 없습니다.';
   if(data.canRestore&&repair?.itemCode===FORGE_REPAIR_COUPON){
    repairText=wallet?.repairCoupons<repair.itemQuantity?'쿠폰이 부족해 파괴되면 중지합니다.':
     `마지막 주문서로 파괴돼도 쿠폰 ${number(repair.itemQuantity)}장과 ${coin(repair.coinCost)} 코인이 있으면 복구합니다.`;
   }
   policyText=`매회 코인과 마스터의 별을 사용하며, +11 도전부터 주문서도 소모합니다. ${repairText}`;
   if(guarantee.checked)policyText+=' 매 시도에 확정 강화권도 1장 사용합니다.';
   if($('protection-toggle').checked)policyText+=' 선택한 보호권을 사용합니다.';
  }
 }
 $('auto-policy').textContent=policyText;
 const report=autoRun||autoResult;
 const status=autoRun?(autoRun.stopReason|| (autoRun.recordId?'파괴 장비 복구 중':`+${autoRun.target}까지 강화 중`)):autoResult?.reason;
 $('auto-result').textContent=report?`${status}\n${report.item.name} · +${report.level} · 강화 ${report.attempts}회 · 복구 ${report.restores}회`:'';
 $('auto-result').dataset.success=String(Boolean(autoResult&&!autoRun&&autoResult.level>=autoResult.target&&!autoResult.recordId));
 $('auto-record').hidden=Boolean(autoRun)||!autoResult?.recordId;
}
function renderList(){
  const list=$('inventory-list'),viewport=$('inventory-scroll'),scrollTop=viewport.scrollTop;
  document.querySelectorAll('[data-filter]').forEach(b=>{b.disabled=busy();b.setAttribute('aria-pressed',String(b.dataset.filter===group));});
  document.querySelectorAll('[data-mode]').forEach(b=>b.disabled=loading||busy());refresh.disabled=loading||busy();
  $('inventory-heading').textContent=mode==='restore'?'파괴 기록':groupNames[group];
  const focusedId=list.contains(document.activeElement)?document.activeElement.closest('[data-id]')?.dataset.id:null;
  $('inventory-count').textContent=String(visibleItems().length).padStart(2,'0')+(mode==='enhance'&&cursor?'+':'');
  $('inventory-more').hidden=!cursor||mode==='restore';$('inventory-more').disabled=loading||busy();
  list.innerHTML=visibleItems().map(item=>{
    const equipped=mode==='enhance'&&item.equipped===true;
    const power=item.enhancement?.power?.total??(mode==='restore'?forgePower(item.basePower.total,item.level,data?.policy?.advanced).total:item.basePower?.total);
    return `<button class="equipment-row" data-id="${esc(item.selectionId)}" data-grade="${esc(item.grade)}" data-equipped="${equipped}" aria-pressed="${item.selectionId===selected}" aria-label="${esc(item.name)}, ${slots[item.slot]}, 전투력 ${number(power)}, ${mode==='restore'?recordLabel(item):equipped?'장착 중':'보유 장비'}, #${esc(item.instanceId)}${mode==='enhance'?', '+esc(polishDisplay(item).text):''}" ${loading||busy()?'disabled':''}><span class="equipment-thumb"><img src="${esc(imageUrl(item.image))}" alt="" loading="lazy">${equipped?'<span class="equipment-equipped-badge"><svg aria-hidden="true"><use href="#i-shield"/></svg>장착 중</span>':''}</span><span class="equipment-copy"><small>${esc(item.grade)} · ${slots[item.slot]}</small><b>${esc(item.name)}</b>${mode==='enhance'?polishMarkHtml(item):''}<em>전투력 ${number(power)}</em><em>${mode==='restore'?recordLabel(item):equipped?'장착 중':'보유 장비'} · #${esc(item.instanceId)}</em></span><span class="equipment-level">${item.enhancement?`+${item.enhancement.level}`:mode==='restore'?`+${item.level}`:'—'}</span></button>`;
  }).join('')||`<div class="empty-inventory">${loading?'장비를 불러오는 중…':loadError?'목록을 불러오지 못했습니다. 다시 불러오기를 눌러 주세요.':!activeToken?'로그인하면 보유한 무기와 방어구를 확인할 수 있습니다.':data?.publicVisible===false?'강화 센터를 준비하고 있습니다.':mode==='restore'?'복구할 파괴 기록이 없습니다.':focusId?'선택한 장비를 찾을 수 없습니다. 분류를 눌러 보유 목록을 확인하세요.':'이 종류의 보유 장비가 없습니다.'}${!activeToken?'<a class="public-login" href="/">게임 로그인 ↗</a>':''}</div>`;
  list.querySelectorAll('img').forEach(img=>img.onerror=()=>{img.hidden=true;});
  viewport.scrollTop=scrollTop;
  if(focusedId)Array.from(list.querySelectorAll('[data-id]')).find(row=>row.dataset.id===focusedId)?.focus({preventScroll:true});
  renderAuto();
}
async function select(id){
  if(busy())return;selected=id;quote=null;quoteRetry=null;renderList();void updateQuote();const item=visibleItems().find(r=>r.selectionId===selected),stamp=generation;
  polishDetail.innerHTML=item&&mode==='enhance'?polishDetailsHtml(item,{mercenary:item.polishModes?.includes('PVP')}):'';
  $('stage-empty').hidden=!!item;$('weapon-fallback').hidden=true;
  if(!item){$('stage-item-sub').dataset.equipped='false';$('stage-item-name').textContent=mode==='restore'?'파괴 기록 보관소':'장비를 선택하세요';$('stage-item-sub').textContent='무기 · 상의 · 하의 · 신발 · 장신구';$('stage-grade').textContent='EQUIPMENT ARCHIVE';$('power-before').textContent='—';$('stage-code').textContent='EQUIPMENT ARCHIVE';$('stage-rule').textContent='무기 · 방어구 · 장신구';if(fx?.weapon){fx.loadGeneration++;fx.weapon.visible=false;fx.texture=null;}return;}
  $('stage-item-sub').dataset.equipped=String(mode==='enhance'&&item.equipped===true);$('stage-item-name').textContent=item.name;$('stage-grade').textContent=item.grade+' EQUIPMENT';$('stage-item-sub').textContent=slots[item.slot]+(mode==='restore'?' · '+recordLabel(item):item.equipped===true?' · 장착 중':' · 보유 장비');$('stage-code').textContent='EQUIPMENT / #'+item.instanceId;
  const currentPower=item.enhancement?.power||(mode==='restore'?forgePower(item.basePower.total,item.level,data?.policy?.advanced):item.basePower);$('power-before').textContent=number(Math.max(0,Math.trunc(currentPower.total)));$('stage-rule').textContent=`PVE ${number(currentPower.pve)} · PVP ${number(currentPower.pvp)}`;$('stage-level').textContent=item.enhancement?`+${item.enhancement.level}`:mode==='restore'?`${item.destructionSource==='WORKSHOP_EQUIPMENT_CRAFT'?'소모':'파괴'} 당시 +${item.level}`:'강화 대기';
  const image=imageUrl(item.image);$('weapon-fallback').src=image;$('weapon-fallback').classList.toggle('is-armor',item.slot!=='WEAPON');
  if(fx){try{await fx.setItem({...item,image});if(stamp!==generation||selected!==id)return;fx.weapon.visible=true;$('weapon-fallback').hidden=true;return;}catch{}}
  if(stamp===generation&&selected===id)$('weapon-fallback').hidden=!image;
}
async function load(more=false,{replace=false,preferredId}={}){
  if(busy()||lifetime.signal.aborted&&activeToken===token()||loading&&!replace&&activeToken===token())return;controller?.abort();const loadController=new AbortController();controller=loadController;const current=++generation,nextToken=token();
  if(activeToken!==nextToken){lifetime.abort();lifetime=new AbortController();autoResult=null;data=null;items=[];selected=null;checkedPending='';pendingSubmit=false;}
  activeToken=nextToken;loading=true;loadError='';quoteGeneration++;quoteQueue.invalidate();quote=null;quoteRetry=null;for(const id of ['enhance-button','restore-button'])$(id).disabled=true;
  if(!more){cursor=null;$('inventory-scroll').scrollTop=0;}if(replace){items=[];selected=null;void select(null);}$('inventory-note').textContent='장비를 불러오는 중…';renderList();
  try{
    if(!activeToken){data=await api('status',loadController.signal);if(current!==generation)return;items=[];selected=null;$('wallet-coins').textContent='—';$('opening-notice').textContent=data.notice;$('opening-title').textContent=data.canEnhance?'장비 강화 센터':'강화 센터 준비 중';document.querySelector('.forge-opening > strong').textContent=data.canEnhance?'강화 OPEN':'강화 OFF';void select(null);return;}
    const result=await api('state?group='+group+(focusId?'&focusId='+encodeURIComponent(focusId):'')+(more&&cursor?'&beforeId='+encodeURIComponent(cursor):''),loadController.signal);
    if(current!==generation||activeToken!==token())return;
    if(preferredId&&!focusId&&!result.items.some(row=>row.instanceId===preferredId)){
     const focused=await api('state?group='+group+'&focusId='+encodeURIComponent(preferredId),loadController.signal);
     if(current!==generation||activeToken!==token())return;
     result.items.unshift(...focused.items);
    }
    data=result;
    if(more){const listed=new Set(items.map(row=>row.instanceId));items.push(...result.items.filter(row=>!listed.has(row.instanceId)));}
    else items=result.items;
    cursor=result.nextCursor;
    $('wallet-coins').textContent=number(result.wallet.coins);$('inventory-note').textContent=focusId?'선택한 장비 · 분류를 누르면 전체 목록':'강화 전투력 높은 순 · 같은 장비도 개별 선택';connectionNotice();
    $('opening-title').textContent=result.canEnhance?'장비 강화 센터':result.publicVisible?'강화 오픈 준비 중':'강화 센터 준비 중';$('opening-notice').textContent=result.notice;document.querySelector('.forge-opening > strong').textContent=result.canEnhance?(result.executionMode==='TEST'?'검수 모드':'강화 OPEN'):'강화 OFF';
    $('record-count').textContent=String((result.records||[]).filter(r=>!r.restoredInstanceId).length);
    $('stage-status').textContent=result.canEnhance?'확률·비용 확인':'현재 이용 불가';
    if(result.canEnhance){document.querySelector('.success-label p').textContent='장비를 선택하면 현재 단계의 확률을 확인합니다.';document.querySelector('.risk-note p').textContent='확률·비용 확인 후 강화할 수 있습니다. 견적 조회만으로는 재료가 소모되지 않습니다.';}
    document.querySelector('.history-list').innerHTML=(result.history||[]).map(r=>`<p>${esc(outcomeNames[r.outcome]||'결과 확인 중')} · ${esc(new Date(r.createdAt).toLocaleString('ko-KR'))}</p>`).join('')||'<p class="empty-history">아직 강화 기록이 없습니다.</p>';
    $('protection-toggle').disabled=!result.canEnhance||!result.policy.protection?.itemCode||executing;$('protection-toggle').setAttribute('aria-label','장비보호권 사용');
    document.querySelector('.protection-card small').textContent=result.wallet.protection===null?'출시 예정':`보유 ${number(result.wallet.protection)}장`;
    reconcileCompletedPending();const rows=visibleItems(),candidates=guarantee.checked?items.filter(r=>r.enhancement?.level<(data.policy.maxLevel||15)):items;void select(preferredId!==undefined?(rows.some(r=>r.selectionId===preferredId)?preferredId:null):rows.some(r=>r.selectionId===selected)?selected:mode==='enhance'?candidates.find(r=>r.equipped)?.instanceId||candidates[0]?.instanceId||items[0]?.instanceId||null:rows[0]?.selectionId||null);lastLoad=Date.now();
    const pending=safePending();recover.hidden=!pending;if(pending&&!pending.invalid&&checkedPending!==pending.requestId){checkedPending=pending.requestId;void recoverPending(false);}
  }catch(e){if(current!==generation)return;if(e.status===401){data=null;items=[];activeToken='';$('wallet-coins').textContent='—';void select(null);}if(e.name!=='AbortError'){loadError=e.message;$('inventory-note').textContent=e.message;connectionNotice(e.message,()=>void load(),'목록 다시 불러오기');toast(e.message);}}
  finally{if(current===generation){loading=false;renderList();}}
}
async function switchMode(next,recordId=null){if(busy())return;autoResult=null;mode=next;$('inventory-scroll').scrollTop=0;for(const b of document.querySelectorAll('[data-mode]')){const active=b.dataset.mode===mode;b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1;}$('workspace').setAttribute('aria-labelledby','tab-'+mode);$('inventory-heading').textContent=mode==='enhance'?'보유 장비':'파괴 기록';$('inventory-filters').hidden=mode==='restore';$('enhance-options').hidden=mode==='restore';$('restore-options').hidden=mode==='enhance';renderList();const rows=visibleItems();await select(recordId?(rows.some(r=>r.selectionId===recordId)?recordId:null):rows[0]?.selectionId||null);if(recordId&&!selected)connectionNotice('해당 복구 기록이 없거나 이미 복구되었습니다. 목록에서 확인하세요.');}
$('inventory-list').addEventListener('click',e=>{const row=e.target.closest('[data-id]');if(row&&!busy()){autoResult=null;void select(row.dataset.id);}});
document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{
 if(busy())return;autoResult=null;group=b.dataset.filter;focusId=null;
 const url=new URL(location.href);url.searchParams.set('group',group);url.searchParams.delete('focusId');history.replaceState(history.state,'',url);
 void load(false,{replace:true});
});
document.querySelectorAll('[data-mode]').forEach(b=>{b.onclick=()=>void switchMode(b.dataset.mode);b.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();const next=mode==='enhance'?'restore':'enhance';void switchMode(next);$('tab-'+next).focus();}};});
$('inventory-more').onclick=()=>void load(true);$('archive-button').onclick=()=>void switchMode('restore');
$('rules-button').onclick=()=>$('rules-dialog').showModal();document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$('rules-dialog').close());
async function updateQuote(){
 if(autoRun)return;
 scrollCost.hidden=true;
 guarantee.disabled=true;
 const stamp=++quoteGeneration;quote=null;renderAuto();for(const id of ['enhance-button','restore-button'])$(id).disabled=true;
 const pending=safePending();if(pending){$('protection-toggle').disabled=true;protectionHint(null,{pending:true});if(!pending.invalid)pendingNotice();pendingButtons(pending);return;}
 if(mode==='enhance'){
  $('success-rate').textContent='—';$('rate-level').textContent='견적 확인';$('power-after').textContent='—';
  document.querySelectorAll('.rate-legend b').forEach(b=>b.textContent='—');document.querySelector('.probability-bar').style.background='';
  document.querySelector('.material-list').textContent='장비를 선택하면 확정 비용을 확인합니다.';
 }else{document.querySelector('.restore-snapshot').textContent='복구할 파괴 기록을 선택하세요.';document.querySelector('.restore-policy').textContent='선택 후 복구 비용을 확인합니다.';}
 const item=visibleItems().find(r=>r.selectionId===selected),protection=$('protection-toggle');
 const level=item?.enhancement?.level,stock=data?.wallet?.scrolls?.[guaranteeCode]??0,canUse=mode==='enhance'&&data?.canEnhance&&Number.isInteger(level)&&level<(data.policy.maxLevel||15);
 guarantee.disabled=executing||recovering||!canUse||(!stock&&!guarantee.checked);
 $('guarantee-status').textContent=!item?'장비를 선택하세요':!canUse?'이 장비에는 사용할 수 없습니다':`보유 ${number(stock)}장 · ${guarantee.checked?'1장 + 단계별 비용 소모':'기존 강화 비용과 함께 1장 사용'}`;
 const protectionQuantity=data?.policy?.steps?.[item?.enhancement?.level]?.protectionQuantity;
 protection.disabled=guarantee.checked||executing||recovering||mode!=='enhance'||!data?.canEnhance||!data?.policy?.protection?.itemCode||!(protectionQuantity>0);
 if(protection.disabled&&!executing)protection.checked=false;
 protectionHint(item);
 if(executing||recovering)return;
 if(!item||!(mode==='enhance'?data?.canEnhance:data?.canRestore)){connectionNotice();$(mode+'-button').querySelector('span').textContent=!activeToken?'로그인 필요':!item?'장비를 선택하세요':'현재 이용 불가';return;}
 const button=$(mode+'-button');button.querySelector('span').textContent='확률·비용 확인 중';
 const body={requestId:crypto.randomUUID(),kind:mode.toUpperCase(),...(mode==='enhance'?{instanceId:item.instanceId,useProtection:protection.checked,...(guarantee.checked?{useGuaranteedScroll:true}:{})}:{recordId:item.recordId})};
 const key=JSON.stringify([activeToken,body.kind,item.selectionId,item.enhancement?.revision,data.policy?.revision,body.useProtection,body.useGuaranteedScroll]);
 connectionNotice('확률과 비용을 확인하고 있습니다.');
 try{const q=await quoteQueue.select(key,body,{token:activeToken,signal:lifetime.signal,onRetry:()=>{if(stamp===quoteGeneration)connectionNotice('연결을 다시 확인 중입니다. 재료는 소모되지 않았습니다.');}});if(!q||stamp!==quoteGeneration||activeToken!==token())return;if(Boolean(q.cost.guaranteedScroll)!==Boolean(body.useGuaranteedScroll))throw Error('강화 방식을 다시 확인하세요.');quote=q;quoteRetry=null;connectionNotice();
  if(mode==='enhance'){$('success-rate').textContent=`${q.cost.successPpm/10000}%`;$('rate-level').textContent=`+${q.item.level} → +${q.item.level+1}`;$('power-after').textContent=number((q.powerAfter||forgePower(q.item.basePower.total,q.item.level+1,data?.policy?.advanced)).total);
   const success=q.cost.successPpm/10000,maintain=(q.cost.successPpm+q.cost.maintainPpm)/10000;document.querySelector('.probability-bar').style.background=`linear-gradient(to right,#cbff66 0 ${success}%,#8499b4 ${success}% ${maintain}%,#fc7382 ${maintain}% 100%)`;
   for(const [key,label]of[['success','successPpm'],['maintain','maintainPpm'],['destroy','destroyPpm']])document.querySelector(`.rate-legend .${key} b`).textContent=`${q.cost[label]/10000}%`;
   document.querySelector('.material-heading span').textContent=`마스터의 별 보유 ${number(data.wallet.masterStars)}개`;document.querySelector('.success-label p').textContent=q.cost.guaranteedScroll?'확정 강화권 사용 · 유지와 파괴 없음':'현재 장비 단계의 확정된 견적입니다.';document.querySelector('.material-list').textContent=`${coin(q.cost.coinCost)} 코인${q.cost.itemCode?` · ${q.cost.itemCode==='MASTER_STAR'?'마스터의 별':q.cost.itemName||q.cost.itemCode} ${number(q.cost.itemQuantity)}개`:''}`;
   document.querySelector('.consumption-note').textContent=q.cost.guaranteedScroll?'+1 확정 강화권 1장 소모':q.protectedAttempt?`+${q.item.level+1} 도전 · 보호권 ${q.cost.protectionQuantity}장 필요 · ${q.protection.consume==='ON_DESTROY'?'파괴 결과일 때만 소모':'강화 시도 시 소모'}`:'보호권 미사용';
   document.querySelector('.risk-note p').textContent=q.cost.guaranteedScroll?`강화권 1장과 표시된 재료를 소모해 +${q.item.level+1} 강화에 100% 성공합니다.`:q.protectedAttempt?'파괴 결과가 나오면 보호권으로 장비를 보존합니다.':'파괴 시 장착이 해제되며 장비는 파괴 기록에 보관됩니다.';
  }else{document.querySelector('.restore-coupon').hidden=!q.cost.itemCode;const couponImage=document.querySelector('.restore-coupon img'),source=q.cost.itemImage?imageUrl(q.cost.itemImage):'';couponImage.hidden=!source;if(source)couponImage.src=source;document.querySelector('.restore-coupon b').textContent=q.cost.itemName||'복구 재료';document.querySelector('.restore-coupon div span').textContent=`${q.cost.itemQuantity||0}개 사용`;document.querySelector('.restore-snapshot').textContent=`${q.item.name} · +${q.cost.levelMode==='PREVIOUS'?q.item.level:0} 복구`;document.querySelector('.restore-policy').textContent=`${coin(q.cost.coinCost)} 코인${q.cost.itemCode?` · ${q.cost.itemCode==='MASTER_STAR'?'마스터의 별':q.cost.itemName||q.cost.itemCode} ${q.cost.itemQuantity}개`:''} · ${q.cost.expiresHours?`${q.cost.expiresHours}시간 이내`:'기간 제한 없음'}`;}
  const scrollMaterials=[q.cost.guaranteedScroll,q.cost.scroll].filter(Boolean);
  if(scrollMaterials.length){scrollCost.hidden=false;scrollCost.innerHTML=scrollMaterials.map(s=>`<div class="forge-scroll-line"><img src="${esc(imageUrl(s.image))}" alt=""><div><b>${esc(s.name)} ${number(s.quantity)}장</b><small>보유 ${number(data.wallet.scrolls?.[s.code]??0)}장 · 강화 시 소모</small></div></div>`).join('');}
  const shortages=forgeQuoteShortages(q,data.wallet);
  if(shortages.length)connectionNotice(shortages.join('\n'),()=>void load(),'보유 수량 새로고침');
  button.querySelector('span').textContent=shortages.length?'재료 수량 확인 필요':q.cost.guaranteedScroll?`강화권 1장 사용 · +${q.item.level+1} 확정`:mode==='enhance'?`+${q.item.level+1} 강화 시도`:'선택 장비 복구';button.disabled=executing||shortages.length>0;
 }catch(e){if(stamp===quoteGeneration&&e.name!=='AbortError'){const locked=['FORGE_ADVANCED_PENDING','FORGE_MAX_LEVEL'].includes(e.code);quoteRetry=locked?null:()=>void updateQuote();button.querySelector('span').textContent=locked?(e.code==='FORGE_MAX_LEVEL'?'최대 강화 달성':'강화 준비 중'):'견적 다시 확인';button.disabled=locked;connectionNotice(e.message,quoteRetry,'견적 다시 확인');toast(e.message);}}finally{if(stamp===quoteGeneration)renderAuto();}
}
async function showReceipt(receipt,{animate=true}={}){
 const renderer=fx,stamp=++fxGeneration;
 if(animate&&renderer&&!document.hidden){let timer;try{
  await Promise.race([(async()=>{if(receipt.item)await renderer.setItem({...receipt.item,image:imageUrl(receipt.item.image)});if(stamp!==fxGeneration)return;await renderer.sound.enable(localStorage.getItem('cnine_battle_sound')!=='OFF');if(stamp!==fxGeneration)return;await renderer.play(receipt.outcome==='RESTORED'?'restore':receipt.outcome.toLowerCase());})(),new Promise(resolve=>{timer=setTimeout(()=>{fxGeneration++;renderer.loadGeneration++;renderer.cancel();resolve();},8500);})]);
 }catch{toast('확정된 결과를 갱신합니다.');}finally{clearTimeout(timer);}}
 toast(`${receipt.guaranteedScroll?'확정 강화 성공 · 강화권 1장 사용':outcomeNames[receipt.outcome]}${receipt.outcome==='DESTROY'?'':` · +${receipt.level}`}`);$('stage-status').textContent=outcomeNames[receipt.outcome];
}
async function recoverPending(submit=false){
 if(busy())return;const pending=safePending();if(!pending||pending.invalid)return;
 const key=pendingKey(),auth=activeToken;recovering=true;guarantee.disabled=true;pendingSubmit=false;quoteGeneration++;quoteQueue.invalidate();quote=null;recover.disabled=true;pendingButtons(pending);renderList();
 connectionNotice('이전 요청의 서버 영수증을 확인하고 있습니다.');let refreshNeeded=false;
 try{
  let receipt;try{receipt=await api('receipt?requestId='+encodeURIComponent(pending.requestId)+'&kind='+pending.kind,undefined,undefined,{token:auth});}catch(error){if(error.code!=='JOINT_NOT_FOUND')throw error;}
  if(receipt?.status!=='COMPLETED'&&submit){recovering=false;return await submitPending(pending,key,auth);}
  if(receipt?.status==='COMPLETED'){removePending(key,pending.requestId);if(auth===token()){connectionNotice();await showReceipt(receipt,{animate:false});refreshNeeded=true;}}
  else if(auth===token()){pendingSubmit=true;pendingNotice();}
 }catch(error){if(auth===token()){if(terminalForgeErrors.has(error.code)){removePending(key,pending.requestId);toast(error.message);refreshNeeded=true;}else connectionNotice(error.message,()=>void recoverPending(false),'결과 다시 확인');}}
 finally{recovering=false;recover.disabled=false;$('forge-retry').disabled=false;const remaining=safePending();recover.hidden=!remaining;if(remaining)pendingButtons(remaining);renderList();if(refreshNeeded||auth!==token())await load();}
}
function savePending(q,key){
 if(readForgePending(localStorage,key))throw Error('이전 요청의 결과를 먼저 확인하세요.');
 const pending={requestId:crypto.randomUUID(),quoteId:q.quoteId,kind:q.kind};
 try{localStorage.setItem(key,JSON.stringify(pending));}
 catch{throw Error('요청 기록을 저장할 수 없습니다. 브라우저 저장 공간을 확인하세요.');}
 return pending;
}
async function sendPending(pending,key,auth,onRetry,expected){
 try{
  let receipt;
  try{
   receipt=await api(pending.kind==='ENHANCE'?'enhance':'restore',undefined,{requestId:pending.requestId,quoteId:pending.quoteId},{token:auth,retries:2,lockOnly:true,onRetry});
  }catch(error){
   if(!expected||terminalForgeErrors.has(error.code)||auth!==token()||lifetime.signal.aborted)throw error;
   // A lost POST reply may already have committed. Look up that operation without sending it again.
   try{receipt=await api('receipt?requestId='+encodeURIComponent(pending.requestId)+'&kind='+pending.kind,undefined,undefined,{token:auth});}
   catch{throw error;}
  }
  if(receipt.status!=='COMPLETED'||receipt.requestId!==pending.requestId||receipt.kind!==pending.kind)throw Error('서버 영수증을 확인하지 못했습니다. 이전 결과를 확인하세요.');
  if(expected){
   const restore=pending.kind==='RESTORE';
   const validItem=String(receipt.item?.instanceId)===String(expected.item.instanceId);
   const validOutcome=restore?receipt.outcome==='RESTORED'&&receipt.recordId===expected.recordId&&/^[1-9]\d*$/.test(receipt.instanceId):
    ['SUCCESS','MAINTAIN','PROTECTED','DESTROY'].includes(receipt.outcome)&&String(receipt.instanceId)===String(expected.item.instanceId)&&(receipt.outcome!=='DESTROY'||receipt.recordId===pending.requestId);
   if(!validItem||!validOutcome||!Number.isInteger(receipt.level))throw Error('장비의 처리 결과를 다시 확인하세요.');
  }
  removePending(key,pending.requestId);
  return receipt;
 }catch(error){
  if(terminalForgeErrors.has(error.code))removePending(key,pending.requestId);
  throw error;
 }
}
function withForgeLock(key,work){
 const locks=globalThis.navigator?.locks;
 if(!locks)return work();
 return locks.request(key+':execute',{ifAvailable:true},lock=>{
  if(!lock)throw Error('다른 창에서 장비 강화를 진행 중입니다.');
  return work();
 });
}
async function submitPending(pending,key,auth){
 executing=true;pendingSubmit=false;quoteGeneration++;quoteQueue.invalidate();quote=null;renderList();for(const id of ['enhance-button','restore-button'])$(id).disabled=true;$('protection-toggle').disabled=true;guarantee.disabled=true;protectionHint(null);recover.disabled=true;
 connectionNotice('강화 요청을 처리하고 있습니다. 결과가 확정될 때까지 중복 요청을 막습니다.');let refreshNeeded=false;
 try{
  const receipt=await sendPending(pending,key,auth,()=>connectionNotice('같은 계정의 작업이 끝나기를 잠시 기다린 뒤 재확인합니다. 새 요청은 만들지 않습니다.'));
  if(auth===token()){connectionNotice();await showReceipt(receipt);refreshNeeded=true;}
 }catch(error){if(auth===token()){toast(error.message);if(terminalForgeErrors.has(error.code))refreshNeeded=true;else connectionNotice(error.message,()=>void recoverPending(false),'결과 다시 확인');}}
 finally{executing=false;recover.disabled=false;const remaining=safePending();recover.hidden=!remaining;if(remaining)pendingButtons(remaining);$('forge-retry').disabled=false;renderList();if(refreshNeeded||auth!==token())await load();else if(!remaining)void updateQuote();}
}
async function execute(){
 if(busy())return;if(safePending())return recoverPending(pendingSubmit);if(quoteRetry)return quoteRetry();if(!quote)return;
 if(forgeQuoteShortages(quote,data?.wallet).length)return;
 if(Date.parse(quote.expiresAt)<=Date.now()+1000){quoteQueue.invalidate();return updateQuote();}
 const q=quote,key=pendingKey(),auth=activeToken;
 try{await withForgeLock(key,()=>{
  if(busy()||q!==quote||auth!==token())return;
  return submitPending(savePending(q,key),key,auth);
 });}catch(error){connectionNotice(error.message);}
}
function stopAuto(reason='자동 강화를 중지했습니다.'){
 if(!autoRun)return;
 autoRun.stopReason=reason;
 renderAuto();
}
async function startAuto(){
 if(autoRun){stopAuto();return;}
 const item=items.find(row=>row.instanceId===selected),target=Number(targetSelect.value),q=quote;
 if(mode!=='enhance'||busy()||loading||loadError||activeToken!==token()||safePending()||!data?.canEnhance||
    !item||q?.kind!=='ENHANCE'||q.item.instanceId!==item.instanceId||forgeQuoteShortages(q,data.wallet).length||
    !Number.isInteger(target)||target<=q.item.level||target>maxAutoTarget(q.item.level))return;
 const auth=activeToken,key=pendingKey();
 const run={item,instanceId:item.instanceId,recordId:null,level:q.item.level,target,attempts:0,restores:0,
  useProtection:Boolean(q.protectedAttempt),useGuaranteedScroll:Boolean(q.cost.guaranteedScroll),wallet:data.wallet};
 autoRun=run;autoResult=null;quote=null;quoteRetry=null;quoteGeneration++;quoteQueue.invalidate();connectionNotice();
 $('enhance-options').hidden=true;guarantee.disabled=true;$('protection-toggle').disabled=true;
 $('enhance-button').disabled=true;$('restore-button').disabled=true;renderList();
 const sameAccount=()=>auth===token()&&!lifetime.signal.aborted;
 try{
  run.reason=await withForgeLock(key,()=>runAutoForge(run,{
   stopped:()=>Boolean(run.stopReason)||!sameAccount(),
   getQuote:body=>api('quote?wallet=1',undefined,{...body,requestId:crypto.randomUUID()},{token:auth,retries:2}),
   submit:plan=>sendPending(savePending(plan,key),key,auth,undefined,plan),
   onUpdate:()=>{
    if(!sameAccount())return;
    $('stage-level').textContent=run.recordId?`파괴 당시 +${run.level}`:`+${run.level}`;
    $('stage-status').textContent=run.outcome?outcomeNames[run.outcome]:'자동 강화 중';
    renderAuto();
   }
  }));
 }catch(error){run.reason=error.message||'강화 결과를 확인하세요.';}
 finally{
  autoRun=null;$('enhance-options').hidden=false;targetSelect.dataset.key='';
  if(!lifetime.signal.aborted){
   autoResult=sameAccount()?run:null;
   if(sameAccount()&&focusId&&run.instanceId!==focusId){
    focusId=run.instanceId;const url=new URL(location.href);url.searchParams.set('focusId',focusId);history.replaceState(history.state,'',url);
   }
   await load(false,{preferredId:sameAccount()?(run.recordId?null:run.instanceId):undefined});
  }
 }
}
targetSelect.onchange=()=>{autoResult=null;renderAuto();};
autoStart.onclick=()=>void startAuto();
$('auto-record').onclick=()=>{if(autoResult?.recordId)void switchMode('restore',autoResult.recordId);};
guarantee.onchange=()=>{if(guarantee.checked)$('protection-toggle').checked=false;void updateQuote();};
$('enhance-button').onclick=execute;$('restore-button').onclick=execute;$('protection-toggle').onchange=()=>void updateQuote();
document.querySelector('.protection-card').onclick=event=>{if($('protection-toggle').disabled){event.preventDefault();toast($('protection-status').textContent);}};
const recover=document.createElement('button');recover.className='text-button';recover.textContent='결과 다시 확인';recover.hidden=true;recover.onclick=()=>void recoverPending(false);document.querySelector('.inventory-footer').append(recover);
document.addEventListener('visibilitychange',()=>{fx?.suspend(document.hidden);if(!document.hidden&&fx?.running)fx.pause(false);});
$('weapon-fallback').onerror=()=>{$('weapon-fallback').hidden=true;$('stage-empty').hidden=false;};
const refresh=document.createElement('button');refresh.className='text-button';refresh.id='refresh-equipment';refresh.textContent='다시 불러오기';refresh.onclick=()=>void load();document.querySelector('.inventory-footer').append(refresh);
window.addEventListener('storage',e=>{
 if(e.key==='cnine_card_api_token'||e.key===null){if(autoRun)stopAuto('로그인 상태가 바뀌어 중지했습니다.');void load();}
 else if(e.key===pendingKey()){
  if(autoRun){stopAuto('다른 창에서 장비를 변경해 중지했습니다.');return;}
  quoteGeneration++;quoteQueue.invalidate();quote=null;if(safePending())void updateQuote();else void load();
 }
});window.addEventListener('focus',()=>{if(activeToken!==token()||Date.now()-lastLoad>60000)void load();});
window.addEventListener('pagehide',()=>{if(autoRun)autoRun.stopReason='화면을 닫아 중지했습니다.';controller?.abort();lifetime.abort();quoteQueue.invalidate();fxGeneration++;fx?.destroy();fx=null;});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
void (async()=>{const renderer=new EquipmentPresentation($('fx-host'));let timer;try{await Promise.race([renderer.init(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('FX_INIT_TIMEOUT')),10000);})]);if(lifetime.signal.aborted){renderer.destroy();return;}fx=renderer;fx.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;fx.suspend(document.hidden);if(selected&&!busy())void select(selected);}catch{renderer.destroy();}finally{clearTimeout(timer);}})();
await load();
const requestedRecord=new URLSearchParams(location.search).get('restoreRecord');
if(requestedRecord&&/^[A-Za-z0-9_-]{16,100}$/.test(requestedRecord))await switchMode('restore',requestedRecord);
