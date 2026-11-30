import {supportPackageOrderOffer,supportPackageOrderProduct,SUPPORT_PACKAGE_TRIPLE_EVENT,supportPackageQuantityValid,supportPackageSummary,supportPackageEventDeadline} from '../shared/support-package-v1.mjs?v=20261130-package-1plus2-v1';
import {supportPackageBonusTiers,supportPackageWithBonus,supportPackageItemQuantity,supportPackageCycleProgress} from '../shared/support-package-v1.mjs?v=20261130-package-1plus2-v1';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const starsLabel=quantity=>quantity===0?'0개':(quantity/100_000_000).toLocaleString('ko-KR')+'억';
function bonusSection(bonus,cycle,quoted){
  const paid=cycle.paidPurchases;
  const tiers=supportPackageBonusTiers(bonus.policyCode);
  const rows=tiers.map(tier=>`
    <div class="${paid>=tier.purchases?'is-earned':''}">
      <dt>${tier.purchases}회 달성${paid>=tier.purchases?' · 달성 완료':''}</dt>
      <dd>+${(BigInt(tier.coins)/1000000000000n).toLocaleString('ko-KR')}조 코인
        ${tier.masterStars?`<span class="spkg-cube-bonus" data-package-tier-stars>마스터의 별 ${starsLabel(tier.masterStars)}</span>`:''}
        ${tier.cubes?`<span class="spkg-cube-bonus" data-package-tier-cubes><img src="/assets/ui/sss-miracle-cube-20261021/cube-768.webp" alt="" loading="lazy" decoding="async"><span>SSS 미라클큐브 ${tier.cubes}개</span></span>`:''}
      </dd>
    </div>`).join('');
  return `<section class="spkg-bonus" aria-label="누적 구매 보너스"><h3>누적 구매 보너스</h3>
    <p>${cycle.repeats?`${cycle.cycle}번째 보상 주기 · 현재`:'누적 결제 완료'} <b data-package-paid-count>${paid}회</b>${cycle.repeats?' / 10회 · 10회 달성 후 자동으로 다음 주기 시작':' · 각 단계 달성 시 1회 지급'}</p>
    <dl>${rows}</dl>
    ${cycle.repeats?`<p>${bonus.masterStars!==undefined?'묶음패키지와 재화패키지의 구매 횟수는 합산합니다. ':''}49,800원 결제 1회가 누적 1회이며, 한 번에 여러 회분을 구매해도 달성한 단계마다 지급됩니다.<br>
    5회까지 코인 2경 · 큐브 90개${bonus.masterStars!==undefined?' · 마스터의 별 1,550억':''}<br>
    10회까지 코인 2경 8,000조 · 큐브 190개${bonus.masterStars!==undefined?' · 마스터의 별 2,550억':''}</p>`:''}
    <p class="spkg-bonus-total">이번 신청 보너스 <b data-package-bonus-coins>${(BigInt(bonus.coins)/1000000000000n).toLocaleString('ko-KR')}조</b>
    ${bonus.masterStars!==undefined?` + 마스터의 별 <b data-package-bonus-stars>${starsLabel(bonus.masterStars)}</b>`:''}
    ${bonus.cubes!==undefined?` + SSS 미라클큐브 <b data-package-bonus-cubes>${bonus.cubes}개</b>`:''}
    <br>기본 구성 + 보너스 총 <strong data-package-total-coins>${(BigInt(quoted.coins)/1000000000000n).toLocaleString('ko-KR')}조 코인</strong></p></section>`;
}
export function mountSupportPackage(root,{request,userId,onMessages=()=>{}}){
 let data=null,pending=null,result=null,busy=false,disposed=false,quantity=1,selectedCode=null,refreshTimer=0;
 const salesOpen=()=>data?.salesOpen!==false;
 const storageKey='cnine_support_package_pending_v1:'+userId;
 try{pending=JSON.parse(localStorage.getItem(storageKey)||'null');}catch{}
 const status=text=>{if(!disposed)root.querySelector('[data-package-status]').textContent=text;};
 function selectedProduct(){
  return supportPackageOrderOffer(data.pending)??data.products?.find(product=>product.code===(pending?.productCode??selectedCode))??data.product;
 }
 function render(){
  if(disposed)return;
  if(!data){root.innerHTML='<p data-package-status role="status">패키지 정보를 확인하고 있습니다.</p>';return;}
  if(!salesOpen()){root.innerHTML=`<section class="spkg"><h2>패키지 판매가 종료되었습니다.</h2><p class="spkg-note">기존 구매 신청은 운영자가 입금 확인 후 처리합니다.</p>${pending?`<div class="spkg-actions"><button type="button" data-package-apply ${busy?'disabled':''}>이전 신청 결과 확인</button></div>`:''}${result?.messageId?'<div class="spkg-actions"><button type="button" data-package-messages>메시지함에서 입금 안내 보기</button></div>':''}<p data-package-status role="status" aria-live="polite"></p></section>`;return;}
  const order=result?.order||data.pending,locked=Boolean(pending||data.pending),count=pending?.quantity??data.pending?.quantity??quantity,base=selectedProduct(),p=supportPackageOrderProduct({product:base,quantity:supportPackageQuantityValid(Number(count))?Number(count):1})||base,deadline=supportPackageEventDeadline(p);
  const cycle=supportPackageCycleProgress(data.bonusProgress??null),quoted=supportPackageWithBonus(p,data.bonusProgress??0),bonus=quoted.purchaseBonus;
  const bonusHtml=bonus?bonusSection(bonus,cycle,quoted):'';
  const choices=data.products?.length>1?`<fieldset class="spkg-quantity spkg-products" ${locked||busy?'disabled':''}>
    <legend>패키지 선택</legend><div class="spkg-quantity-controls">${data.products.map(offer=>`<button type="button" data-package-product="${esc(offer.code)}" aria-pressed="${base.code===offer.code}">${esc(offer.name)}</button>`).join('')}</div>
    </fieldset>`:'';
  root.innerHTML=`<section class="spkg">${choices}<header class="spkg-hero"><h2>${esc(p.name)}</h2>${p.eventLabel?`<p class="spkg-event"><b>${esc(p.eventLabel)}</b><span>${count}회 신청 · 기본 구성 총 ${p.coins/1000000000000}조</span>${deadline?`<span class="spkg-event-deadline">${deadline.endsAt?`<time datetime="${esc(deadline.endsAt)}">${esc(deadline.label)}</time><small>${esc(deadline.detail)}</small>`:esc(deadline.label)}</span>`:''}</p>`:''}<p>웹 · 윈도우 · 모바일 · PWA · 시즌패스 활성화 유저 전용 · 서버 개발과 새 엔진 도입에 활용됩니다.</p><strong>${p.priceWon.toLocaleString('ko-KR')}<small>원</small></strong></header><fieldset class="spkg-quantity" ${locked||busy?'disabled':''}><legend>신청 횟수 · 1회 49,800원</legend><div class="spkg-quantity-controls">${[1,5,10,100].map(n=>`<button type="button" data-package-quantity="${n}" aria-pressed="${Number(count)===n}">${n}회</button>`).join('')}<label>직접 입력<input type="number" data-package-quantity-input min="1" max="100" step="1" inputmode="numeric" value="${esc(count)}" aria-label="신청 횟수" required></label></div><p>한 번에 1~100회 신청 · 총 <b data-package-total-count>${p.packageQuantity}</b>개 지급</p></fieldset><div class="spkg-rewards" aria-label="패키지 총 지급 구성"><article><img src="/${esc(p.coinImage)}" alt=""><span>코인</span><b>${p.coins/1000000000000}조</b></article>${p.items.map(i=>`<article><img src="/${esc(i.image)}" alt="${esc(i.name)}"><span>${esc(i.name)}</span><b>${supportPackageItemQuantity(i.quantity)}개</b></article>`).join('')}</div>${bonusHtml}<p class="spkg-note">${esc(p.eventLabel||'')} · ${esc(supportPackageSummary(quoted))}<br>구매 신청 → 메시지함에서 입금 안내 확인 → 운영자 입금 확인 후 지급<br>시즌패스 이용 기간은 연장되지 않습니다.<br>패키지 코인은 승부예측에 사용할 수 없습니다. 일반 콘텐츠에서는 패키지 코인부터 사용됩니다.</p>${order?`<div class="spkg-receipt"><strong>${order.status==='PENDING'?'구매 신청 접수 · 입금 확인 대기':order.status==='FULFILLED'?`패키지 ${(order.fulfillment||order.product).packageQuantity||1}개 지급 완료`:'신청 반려'}</strong><span>신청 번호 ${esc(order.id)}</span>${result?`<p>${result.messageExpired?'계좌 안내 메시지가 만료되었습니다. 필요하면 다시 발급받아 주세요.':'계좌 안내가 메시지함으로 발송되었습니다. 안내 메시지는 5분 뒤 삭제됩니다.'}</p>`:'<p>이미 접수된 신청입니다. 계좌 안내를 다시 받아도 같은 신청으로 유지됩니다. 중복 입금하지 마세요.</p>'}</div>`:''}<div class="spkg-actions"><button type="button" data-package-apply ${busy?'disabled':''}>${pending?'이전 신청 결과 확인':data.pending?'계좌 안내 다시 받기':esc(p.name)+' · '+p.priceWon.toLocaleString('ko-KR')+'원 · '+count+'회 구매 신청'}</button>${result?.messageId?'<button type="button" data-package-messages>메시지함에서 입금 안내 보기</button>':''}</div><p data-package-status role="status" aria-live="polite"></p><p class="spkg-note">SSS 리미티드 조각은 별도 재료로 보관됩니다. 교환 방법과 필요 수량은 추후 안내됩니다.</p>${data.recent.some(o=>o.status!=='PENDING')?`<details class="spkg-history"><summary>최근 구매 내역</summary>${data.recent.filter(o=>o.status!=='PENDING').map(o=>`<p>${new Date(o.createdAt).toLocaleString('ko-KR')} · ${esc(o.product?.name)} · ${o.status==='FULFILLED'?'지급 완료':'반려'}</p>`).join('')}</details>`:''}</section>`;
 }
 async function load(){
  try{
   const next=await request('server-support/package');
   if(disposed)return;
   data=next;clearTimeout(refreshTimer);render();
   const boundary=[SUPPORT_PACKAGE_TRIPLE_EVENT.startsAt,SUPPORT_PACKAGE_TRIPLE_EVENT.endsAt].map(Date.parse).find(time=>time>data.serverNow);
   if(boundary&&boundary-data.serverNow<2147483647)refreshTimer=setTimeout(load,boundary-data.serverNow+50);
  }catch(e){status(e.message);}
 }
 async function apply(){
  if(busy||!data||disposed)return;
  if(!pending&&!salesOpen()){render();return;}
  if(!pending){
   const count=data.pending?.quantity??Number(quantity);
   if(!supportPackageQuantityValid(count)){status('신청 횟수는 1~100회 사이의 정수로 입력하세요.');root.querySelector('[data-package-quantity-input]')?.focus();return;}
   const product=selectedProduct();
   pending={requestId:crypto.randomUUID(),quantity:count,...(data.products?.some(offer=>offer.code===product.code)?{productCode:product.code,eventCode:product.eventCode}:{})};try{localStorage.setItem(storageKey,JSON.stringify(pending));}catch{pending=null;status('신청 요청을 저장하지 못했습니다. 브라우저 저장 공간을 확인하세요.');return;}}
  busy=true;render();status('구매 신청을 접수하고 있습니다.');
  try{result=await request('server-support/package/apply',{method:'POST',body:pending});if(disposed)return;localStorage.removeItem(storageKey);pending=null;data.pending=result.order.status==='PENDING'?result.order:null;busy=false;render();status(result.replayed?'저장된 신청 결과를 확인했습니다.':'구매 신청이 접수되었습니다.');}
  catch(e){if(disposed)return;if(!e.retryable&&e.status&&e.status<500&&![408,429].includes(e.status)){localStorage.removeItem(storageKey);pending=null;}busy=false;if(e.code==='SUPPORT_PACKAGE_CLOSED')data.salesOpen=false;if([401,403,404].includes(e.status))data=null;if(['SUPPORT_PACKAGE_OFFER_CHANGED','SUPPORT_PACKAGE_PRODUCT_CONFLICT','SUPPORT_PACKAGE_QUANTITY_CONFLICT','SUPPORT_PACKAGE_REVISION'].includes(e.code))await load();render();status(e.message);}
  finally{busy=false;}
 }
 const click=e=>{
  const choice=e.target.closest('[data-package-product]');
  if(choice&&!choice.disabled&&!busy&&!pending&&!data?.pending){selectedCode=choice.dataset.packageProduct;render();root.querySelector('[data-package-product][aria-pressed="true"]')?.focus({preventScroll:true});return;}
  const button=e.target.closest('[data-package-quantity]');if(button&&!button.disabled&&!pending&&!data?.pending){quantity=Number(button.dataset.packageQuantity);render();}if(e.target.closest('[data-package-apply]'))void apply();if(e.target.closest('[data-package-messages]'))onMessages();};
 const input=e=>{if(!e.target.matches('[data-package-quantity-input]')||pending||data?.pending)return;quantity=e.target.value;const focus=e.target===root.ownerDocument.activeElement||e.target===root.getRootNode().activeElement;render();const next=root.querySelector('[data-package-quantity-input]');if(focus)next?.focus();if(!supportPackageQuantityValid(Number(quantity)))status('신청 횟수는 1~100회 사이의 정수로 입력하세요.');};
 root.addEventListener('input',input);root.addEventListener('click',click);render();void load();
 return {dispose(){disposed=true;clearTimeout(refreshTimer);root.removeEventListener('click',click);root.removeEventListener('input',input);}};
}
