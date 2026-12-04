import {ECLIPSE_AREA,ECLIPSE_TICKET_ONE_IN_PER_KIND,ticketExpedition} from '../shared/legion-ticket-expeditions.mjs';
import {COW_AREA,COW_TICKET_ONE_IN_PER_KIND,cowTicketDropMultiplier} from '../shared/legion-cow-room.mjs?ticketRate=20261203';
import {legionHuntEnergyText,legionHuntEnergyView,legionDurationLabel,legionRechargeMs} from '../shared/legion-hunt-energy-v1.mjs?v=20261204-wall-clock';
import {CONTENT_ENERGY_RECHARGE_MS as LEGION_BASE} from '../shared/content-energy-v1.mjs';
import {jointAccountRequest} from './joint-account-transport.mjs';
import {equipmentEffectText} from '../shared/equipment-growth-text-v1.mjs';

const art='/preview/sustained-hunt-v2/assets/';
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const imagePath=value=>{
  const path=String(value||'').trim().replace(/^\//,'');
  if(/^https:\/\//i.test(path)){try{return new URL(path).href;}catch{return '';}}
  if(!/^(assets|preview)\//.test(path)||path.includes('..'))return '';
  return '/'+path;
};
const power=value=>Math.round(Number(value)||0).toLocaleString('ko-KR');
function huntDifficulties(data,regionId){
  const rows=(regionId?data?.regionExpansion?.difficulties:data?.difficulties)||[];
  const expedition=ticketExpedition(regionId);
  if(!expedition)return rows;
  if(regionId===ECLIPSE_AREA){
    const choice=data?.regionExpansion?.regions.find(r=>r.id===regionId)?.entryDifficulty;
    return choice?[choice]:[];
  }
  return rows.filter(d=>d.id===expedition.soloDifficulty);
}
function soloTickets(data,regionId){
  return (regionId===ECLIPSE_AREA?data?.eclipseTickets:data?.cowTickets)||0;
}
export function createHuntEntry({request=jointAccountRequest,render,enter,dispose}){
  let state={phase:'loading',difficulty:'normal',regionId:undefined,data:null,error:''},revision=0,serverOffset=0;
  const difficulties=()=>huntDifficulties(state.data,state.regionId);
  const selectDifficulty=(data,regionId,current)=>{
    const available=huntDifficulties(data,regionId);
    return available?.some(d=>d.id===current)?current:available?.[0]?.id||'normal';
  };
  const update=next=>{state={...state,...next};render(state);};
  return {
    get state(){return state;},
    serverNow(){return Date.now()+serverOffset;},
    energy(){const e=state.data?.entries;return e?.maximum?{...e,...legionHuntEnergyView(e,{at:Date.now()+serverOffset,maximum:e.maximum})}:e;},
    async refresh(priorRecovery=null){
      const token=++revision;update({phase:'loading',data:null,error:''});
      try{
        const data=await request('legion-hunt/bootstrap',{method:'POST',body:{}});
        if(token===revision){
          serverOffset=(data.entries?.serverNow??Date.now())-Date.now();
          const regions=data.regionExpansion?.regions||[];
          const regionId=state.regionId===undefined?regions[0]?.id||null:state.regionId&&regions.some(r=>r.id===state.regionId)?state.regionId:null;
          update({phase:'lobby',regionId,difficulty:selectDifficulty(data,regionId,state.difficulty),data:{...data,recovery:data.recovery||priorRecovery},error:data.loadoutError||''});
        }
      }
      catch(error){if(token===revision)update({phase:'lobby',error:error.message});}
    },
    select(id){if(state.phase==='lobby'&&state.difficulty!==id&&difficulties()?.some(d=>d.id===id))update({difficulty:id});},
    selectRegion(id){if(state.phase==='lobby'&&(id===null||state.data?.regionExpansion?.regions.some(r=>r.id===id)))update({regionId:id,difficulty:selectDifficulty(state.data,id,state.difficulty)});},
    enter(){
      if(state.phase!=='lobby'||!state.data?.loadout||state.error||(ticketExpedition(state.regionId)?!soloTickets(state.data,state.regionId):!state.data.entries?.unlimited&&this.energy()?.remaining===0))return;
      update({phase:'battle'});enter(state.difficulty,state.regionId);
    },
    close(){++revision;state={...state,phase:'closed'};dispose();}
  };
}

let active=null;
export function openLegionHunt(button){
  if(active)return;
  const dialog=document.createElement('dialog');dialog.className='legion-hunt-portal';dialog.setAttribute('aria-label','군단토벌 입장');
  dialog.innerHTML=`<header class="legion-portal-bar"><div class="legion-brand"><img src="/assets/ui/brand/reverse-call-20261016/logo-240.webp?v=20261018-transparent" alt="" width="31" height="31"><span>리버스콜<small>REVERSE CALL</small></span></div><nav class="legion-breadcrumb" aria-label="현재 위치"><span>모험</span><i aria-hidden="true">/</i><b>군단토벌</b></nav><button type="button" data-hunt-close><span aria-hidden="true">←</span> PVE로 돌아가기</button></header>
    <div class="legion-lobby"><button type="button" class="legion-party-gate" data-legion-citadel>2인 파티 원정 · 불타는 성채　→</button><div class="legion-lobby-layout">
      <nav class="legion-regions" aria-label="토벌 지역 선택" hidden></nav>
      <section class="legion-intro" aria-labelledby="legion-island-title">
        <div class="legion-hero-halo" aria-hidden="true"></div><img class="legion-guardian" alt="섬의 최종 보스 태고의 수호자">
        <div class="legion-intro-copy"><p class="legion-kicker"><span></span> LEGION HUNT · CHAPTER 01</p><h1 id="legion-island-title">잊혀진 섬</h1><p class="legion-intro-text">길은 끊겼다.<br>돌아갈 방법은, 끝까지 돌파하는 것.</p>
        <div class="legion-facts"><span><b>7분</b> 연속 토벌</span><span><b>1</b> 최종 보스</span><span><b data-hunt-entry-limit>—</b> 행동력 최대</span></div></div>
        <div class="legion-guardian-caption"><span>FINAL TARGET</span><strong>태고의 수호자</strong></div>
      </section>
      <nav class="legion-route" aria-label="토벌 진행 경로">
        <div><img alt=""><span><small>00:00 · 상륙</small><b>군단 조우</b></span></div>
        <div><img alt=""><span><small>02:00 · 교전</small><b>끊임없는 증원</b></span></div>
        <div><img alt=""><span><small>04:00 · 돌파</small><b>끝까지 생존</b></span></div>
        <div><img alt=""><span><small data-hunt-boss-at>마지막 구간 · 최종 보스</small><b>태고의 수호자</b></span></div>
      </nav>
      <section class="legion-squad"><div class="legion-section-heading"><div><span>YOUR EXPEDITION</span><h2>출전 원정대</h2></div><button type="button" data-hunt-refresh>편성 새로고침 <span aria-hidden="true">↻</span></button></div>
        <p class="legion-account"></p><div class="legion-loadout"><div class="legion-cards" aria-label="저장된 일반 카드 5장"></div><div class="legion-mercenary" aria-label="용병 전용 슬롯"></div></div><p class="legion-equipment"></p>
      </section>
      <section class="legion-region-loot" hidden aria-label="용병장비"></section>
      <aside class="legion-select"><div class="legion-section-heading"><div><span>SELECT DIFFICULTY</span><h2>난이도 선택</h2></div></div>
        <div class="legion-difficulties" role="group" aria-label="사냥 난이도"></div>
        <div class="legion-conditions"><span>토벌 진행 <strong class="legion-limit"></strong></span><span><b class="legion-entries"></b></span><span>판당 최대 코인 <strong data-hunt-coin-cap>—</strong></span></div>
        <p class="legion-coin-note" data-hunt-coin-note>몬스터를 잡을 때마다 코인을 자동 습득합니다. 보너스를 포함한 상한입니다.</p>
        <div class="legion-drop-guide"><div class="legion-pickup-symbol" aria-hidden="true"><i></i><svg viewBox="0 0 32 40"><path d="M6 2v28l7-7 7 12 5-3-7-12h11z"/></svg></div><div><b>전리품은 직접 눌러 획득</b><p>필드에 나타난 아이템을<br>사라지기 전에 챙기세요.</p></div></div>
        <button class="legion-cow-event-banner" data-hunt-cow-poster type="button" hidden><img alt="군단토벌 카우방 솔로·파티 입장권 드랍률 2.5배(250%) · 12월 3일까지"></button>
        <button class="legion-poster-link" data-hunt-poster type="button"><img alt="군단토벌 공식 포스터"><span><small>군단토벌 · 잊혀진 섬</small><b>콘텐츠 소개 보기</b></span><span aria-hidden="true">↗</span></button>
        <footer class="legion-entry-footer"><p class="legion-entry-status" role="status" aria-live="polite">저장된 편성을 불러오는 중입니다.</p><button type="button" class="legion-enter" data-hunt-enter disabled>편성 불러오는 중</button><small data-hunt-reward-mode></small></footer>
      </aside>
    </div></div><div class="legion-play" hidden></div><dialog class="legion-poster-view" aria-label="군단토벌 콘텐츠 소개"><button type="button" data-hunt-poster-close aria-label="소개 닫기">닫기 ×</button><img alt="군단토벌 · 잊혀진 섬 콘텐츠 소개 포스터"></dialog>`;
  const find=s=>dialog.querySelector(s);
  function setText(selector,value){const node=find(selector);if(node.textContent!==value)node.textContent=value;}
  let frame=null,session=null,rewardsChanged=false,recoveryWait=Promise.resolve(),energyTimer,displayRechargeMs;
  const clearFrame=()=>{
    if(session){recoveryWait=jointAccountRequest('legion-hunt/cancel',{method:'POST',body:{id:session}}).catch(()=>{});session=null;}
    if(frame){frame.src='about:blank';frame.remove();frame=null;}
    if(rewardsChanged){rewardsChanged=false;window.dispatchEvent(new Event('cnine:account-mutation'));}
    find('.legion-play').hidden=true;find('.legion-lobby').hidden=false;dialog.dataset.phase='lobby';
  };
  let drawnData,drawnRegion,drawnCowMultiplier;
  const render=state=>{
    dialog.dataset.phase=state.phase;
    if(state.phase==='battle')return;
    const data=state.data,loadout=data?.loadout,loading=state.phase==='loading';
    const expansion=data?.regionExpansion,region=expansion?.regions.find(r=>r.id===state.regionId);
    const cow=region?.id===COW_AREA,expedition=ticketExpedition(region?.id),tickets=soloTickets(data,region?.id);
    const choices=huntDifficulties(data,region?.id);
    const cowMultiplier=data?cowTicketDropMultiplier(controller.serverNow()):1;
    const redraw=data!==drawnData||state.regionId!==drawnRegion||cowMultiplier!==drawnCowMultiplier||!dialog.hasAttribute('data-difficulty');
    if(redraw){
      drawnData=data;drawnRegion=state.regionId;drawnCowMultiplier=cowMultiplier;
      dialog.classList.toggle('has-regions',!!expansion?.regions.length);
      find('.legion-regions').hidden=!expansion?.regions.length;
      find('.legion-regions').innerHTML=(expansion?.regions||[]).map((r,i)=>`<button type="button" data-hunt-region="${escape(r.id)}" aria-pressed="${r.id===state.regionId}" style="--region-art:url('${escape(imagePath(r.background))}');--region-accent:${escape(r.accent)}"><small>REGION 0${i+1}</small><strong>${escape(r.name)}</strong><span>${escape(r.setRole)}</span></button>`).join('')+(expansion?.regions.length?`<button type="button" data-hunt-region="legacy" aria-pressed="${!region}"><small>ORIGINAL</small><strong>잊혀진 섬</strong><span>기존 군단토벌</span></button>`:'');
      const boss=region?.boss||{name:'태고의 수호자',sprite:art+'monsters/ancient-forge-warden-boss-sd-v2.png'};
      find('#legion-island-title').textContent=region?.name||'잊혀진 섬';
      find('.legion-intro-text').textContent=region?.description||'길은 끊겼다. 돌아갈 방법은, 끝까지 돌파하는 것.';
      find('.legion-kicker').innerHTML='<span></span> '+escape(region?.english||'LEGION HUNT · CHAPTER 01');
      if(data)find('.legion-guardian').src=imagePath(boss.sprite);find('.legion-guardian').alt=boss.name;
      find('.legion-guardian-caption strong').textContent=boss.name;
      find('.legion-intro').style.backgroundImage=region?`linear-gradient(90deg,#081322f5,#0b1923a6 48%,#0b15252d 80%),url("${imagePath(region.background)}")`:'';
      find('.legion-intro').style.setProperty('--region-accent',region?.accent||'#c8ff6b');
      const oldNames=['군단 조우','끊임없는 증원','끝까지 생존','태고의 수호자'],oldSprites=['ember-mantis-sd-v2.png','mossback-tortoise-sd-v2.png','cobalt-bat-sd-v2.png','ancient-forge-warden-boss-sd-v2.png'];
      [...dialog.querySelectorAll('.legion-route>div')].forEach((el,i)=>{const m=region?(i===3?region.boss:region.monsters[i]):null;el.querySelector('b').textContent=m?.name||oldNames[i];if(data)el.querySelector('img').src=imagePath(m?.sprite||art+'monsters/'+oldSprites[i]);});
      find('[data-hunt-poster]').hidden=!data||!!region;
      const eventBanner=find('[data-hunt-cow-poster]'),eventImage=eventBanner.firstElementChild;
      eventBanner.hidden=cowMultiplier===1;
      if(cowMultiplier>1&&!eventImage.hasAttribute('src'))eventImage.src='/assets/ui/legion-cow-room/ticket-event-20261203.webp';
      const posterView=find('.legion-poster-view');
      if(eventBanner.hidden&&posterView.open&&find('.legion-poster-view img').src===eventImage.src)posterView.close();
      const posterThumbnail=find('[data-hunt-poster] img');
      if(data&&!region&&!posterThumbnail.hasAttribute('src'))posterThumbnail.src=art+'posters/legion-hunt-forgotten-island-v3.png';
      find('.legion-region-loot').hidden=!region;
      if(cow){
        const perTicketPercent=100*cowMultiplier/COW_TICKET_ONE_IN_PER_KIND;
        find('.legion-region-loot').innerHTML=`<h2>카우방 전리품</h2><p>활성 군단토벌 지역 한 곳의 재앙 전리품이 등장합니다. 아이템·장비 드랍률 150%, 판당 최대 5조 코인.</p><p>군단토벌과 PVE 전투 정산 시 카우방 입장권 획득 확률은 총 ${2*perTicketPercent}%입니다(솔로·파티 각각 ${perTicketPercent}%).</p>`;
      }else if(region?.id===ECLIPSE_AREA){
        find('.legion-region-loot').innerHTML='<h2>흑식 천문대 전리품</h2><p>개방된 지역 한 곳의 파멸 전리품을 추첨합니다. 아이템·장비 드랍률은 파멸의 250%입니다.</p><p>성주가 개기식으로 전원을 공격하면, 이어지는 광환 균열에 화력을 집중하세요.</p><p>기존 개인·파티 군단토벌 정산 시 개인권과 파티권이 각각 '+(100/ECLIPSE_TICKET_ONE_IN_PER_KIND)+'% 확률로 등장합니다.</p>';
      }else if(region){
        const gear=expansion.equipment.filter(i=>i.regionId===region.id);
        find('.legion-region-loot').innerHTML=`<div class="legion-section-heading"><div><span>REGION EXCLUSIVE</span><h2>용병장비 · ${escape(region.setName)}</h2></div><span class="legion-pve-tag">PVE 전용 효과</span></div><p class="legion-region-counter">${escape(region.counter)}</p><div class="legion-loot-grid">${gear.map(i=>`<figure class="${i.kind==='UNIQUE'?'unique':''}"><img src="${escape(imagePath(i.image))}" alt="${escape(i.name)}" loading="lazy"><figcaption><small>${i.kind==='UNIQUE'?'용병 고유장비':'용병 세트장비'}</small><strong>${escape(i.name)}</strong><span>${escape(i.kind==='UNIQUE'?i.description:'기본 전투력 '+power(i.totalPower))}</span></figcaption></figure>`).join('')}</div><div class="legion-set-effects"><p><b>2세트</b> ${escape(equipmentEffectText(region.two))}</p><p><b>4세트</b> ${escape(equipmentEffectText(region.four))}</p></div><p class="legion-stone-guide">보스 처치 시 연마석 <b></b> · 용병 장비 드랍률이 상향되었습니다.${expansion.ascendantAvailable?' 상위 1~10단계 장비도 보스에게서 획득할 수 있으며, 높은 단계일수록 더 희귀합니다. <a href="/mercenary-codex/equipment/">용병 장비 보기</a>':''}<br><small>확정 연마석은 원정 가방에 바로 보관됩니다. 용병장비는 직접 줍거나 자석 펫으로 수집하세요. </small></p>`;
      }
    }
    if(region){
      const stone=find('.legion-stone-guide b');
      const amount=choices.find(d=>d.id===state.difficulty)?.loot?.bossStones||0;
      if(stone&&stone.textContent!==amount+'개 확정')stone.textContent=amount+'개 확정';
    }
    const unlimited=data?.entries?.unlimited===true,exhausted=expedition?!tickets:!unlimited&&data?.entries?.remaining===0;
    find('[data-hunt-enter]').disabled=loading||!loadout||!!state.error||exhausted;
    find('[data-hunt-enter]').textContent=loading?'편성 불러오는 중':expedition?(exhausted?'개인 입장권 필요':'입장권 1장으로 출전'):exhausted?'행동력 충전 대기':'토벌 입장';
    find('[data-hunt-refresh]').disabled=loading;
    const recoveryNotice=data?.recovery?.kind==='SETTLED'?'이전 원정의 전리품 정산을 완료했습니다.':data?.recovery?.refunded?'중단된 원정의 행동력 1회를 복구했습니다.':'';
    displayRechargeMs=data?.entries?.rechargeMs??legionRechargeMs(LEGION_BASE,Date.now());
    const recharge=legionDurationLabel(displayRechargeMs);
    find('.legion-entry-status').textContent=state.error||recoveryNotice||(expedition?'입장권 '+tickets+'장 보유 · 전투 시작 시 1장 사용':loading?'저장된 편성을 불러오는 중입니다.':unlimited?'OWNER 계정 · 입장 횟수 제한 없음':exhausted?recharge+'마다 행동력이 1회 충전됩니다.':'코인 수급 후 중단 시 행동력 사용 · '+recharge+'마다 1회 충전');
    find('.legion-entry-status').classList.toggle('error',!!state.error);
    find('[data-hunt-reward-mode]').textContent=data?.access?.liveRewards&&(!region||expansion.mode==='ON')?(state.difficulty==='ruin'?'재앙 대비 재화·소모품·재료 ×2.5 · 코인 상한 750억':'코인은 사냥 중 자동 지급 · 아이템은 종료 정산'):data?.access?.mode==='TEST'||region&&expansion.mode==='TEST'?'TEST · 지정 참여자 검수 · 계정 보상 미지급':'';
    if(redraw){
      find('.legion-account').textContent=loadout?loadout.accountNickname+' · 편성 전투력 '+power(Object.values(loadout.power).reduce((a,b)=>a+Number(b||0),0)):'';
      find('.legion-cards').innerHTML=(loadout?.cards||[]).map((card,i)=>`<figure data-card-id="${escape(card.id)}" data-grade="${escape(card.rarity||card.grade)}"><span class="legion-card-slot">0${i+1}</span><img src="${escape(imagePath(card.originalCardArt||card.sourceArt||card.image_url||card.image||'/assets/ui/brand/reverse-call-20261016/icon-512.png'))}" alt="${escape(card.title||card.name)}"><figcaption><small>${escape(card.rarity||card.grade)}</small><strong>${escape(card.title||card.name)}</strong></figcaption></figure>`).join('');
      const merc=loadout?.mercenary;
      find('.legion-mercenary').innerHTML=merc?`<img src="${escape(imagePath(merc.sourceArt))}" alt="${escape(merc.name)}"><b class="legion-merc-rank">${escape(merc.rank)}</b><div><small>용병 전용 슬롯</small><strong>${escape(merc.name)}</strong><span>${escape((merc.skills||[]).map(s=>s.name).join(' · ')||merc.role||'편성된 용병')}</span></div>`:'<div><small>용병 전용 슬롯</small><strong>용병 미편성</strong><span>편성한 용병 1명이<br>원정대에 합류합니다.</span></div>';
      const eq=loadout?.characterBonus;
      if(loading)find('.legion-mercenary').innerHTML='<div><small>용병 전용 슬롯</small><strong>편성 불러오는 중</strong></div>';
      find('.legion-equipment').textContent=loadout?'장착 슈트 · '+(eq?.equippedBattleSuit?.name||eq?.equippedBattleSuit?.code||'없음')+' / 무기 · '+(eq?.equippedWeapon?.name||eq?.equippedWeapon?.code||'없음'):'';
      find('.legion-difficulties').innerHTML=choices.map((d,i)=>`<button type="button" data-hunt-difficulty="${escape(d.id)}" aria-pressed="${d.id===state.difficulty}"><span class="legion-difficulty-number">0${i+1}</span><span class="legion-difficulty-copy"><strong>${escape(d.name)}</strong><small>${escape(d.recommendation||d.description)}</small></span><span class="legion-threat-bars" aria-hidden="true">${choices.map((_,n)=>`<i class="${n<=i?'lit':''}"></i>`).join('')}</span><span class="legion-selection-dot" aria-hidden="true"></span></button>`).join('');
    }else{
      for(const choice of dialog.querySelectorAll('[data-hunt-difficulty]')){
        const pressed=String(choice.dataset.huntDifficulty===state.difficulty);
        if(choice.getAttribute('aria-pressed')!==pressed)choice.setAttribute('aria-pressed',pressed);
      }
    }
    const selected=choices.find(d=>d.id===state.difficulty);
    const coinCap=cow?data.cowCoinCap:data?.coinCaps?.[region?'regions':'island']?.[state.difficulty];
    find('[data-hunt-coin-cap]').textContent=cow?'5조 코인':coinCap?power(coinCap)+' 코인':'—';
    find('[data-hunt-coin-note]').textContent=cow?'처치 진행도에 따라 지급 · 보너스 포함 상한':data?.access?.liveRewards&&(!region||expansion.mode==='ON')?(data.coinEntries?.remaining===0?'코인 수급 행동력 충전 대기 · '+recharge+'마다 1회 충전':'처치 즉시 자동 습득 · 보너스 포함 상한'):'TEST · 실제 코인은 지급되지 않습니다.';
    find('.legion-limit').textContent=selected?'보스전 포함 총 7분':'';
    if(selected)find('[data-hunt-boss-at]').textContent=Math.floor(selected.huntDurationMs/60000)+':'+String(selected.huntDurationMs/1000%60).padStart(2,'0')+' · 최종 보스';
    find('.legion-entries').textContent=expedition?(cow?'솔로 입장권 ':'천문대 개인권 ')+tickets+'장':unlimited?'무제한':data?.entries?legionHuntEnergyText(data.entries,data.entries.serverNow):'';
    find('[data-hunt-entry-limit]').parentElement.hidden=!!expedition;
    find('[data-hunt-entry-limit]').textContent=unlimited?'무제한':data?.entries?data.entries.limit+'회':'—';
    dialog.dataset.difficulty=state.difficulty;
  };
  const controller=createHuntEntry({render,enter:async()=>{
    try{await window.ProjectVPixiBattle?.releaseBattle?.({onlyIfIdle:true});}
    catch(error){console.warn('[Legion Hunt] Previous battle resource release failed',error);}
    if(controller.state.phase!=='battle')return;
    find('.legion-lobby').hidden=true;find('.legion-play').hidden=false;
    frame=document.createElement('iframe');frame.title='군단토벌 전투';frame.src='/pve/legion-hunt/?eclipse=20261204&tiers=20261126&brand=20261110&v=20261120-cow-room&vehicleBuffs=20261125';frame.allow='autoplay; fullscreen';find('.legion-play').append(frame);
  },dispose:()=>{clearInterval(energyTimer);clearFrame();window.removeEventListener('message',onMessage);dialog.close();dialog.remove();active=null;button?.focus({preventScroll:true});}});
  energyTimer=setInterval(()=>{
    const state=controller.state;if(state.phase!=='lobby'||!state.data)return;
    if(cowTicketDropMultiplier(controller.serverNow())!==drawnCowMultiplier)render(state);
    if(ticketExpedition(state.regionId))return;
    const energy=controller.energy();if(!energy?.maximum)return;
    if(energy.rechargeMs!==displayRechargeMs)render({...state,data:{...state.data,entries:energy}});
    setText('.legion-entries',energy.unlimited?'OWNER 무제한 · 코인 '+energy.current+' / '+energy.maximum:legionHuntEnergyText(energy,energy.serverNow));
    const exhausted=!energy.unlimited&&energy.current===0;
    const button=find('[data-hunt-enter]'),disabled=!state.data.loadout||!!state.error||exhausted;
    if(button.disabled!==disabled)button.disabled=disabled;
    setText('[data-hunt-enter]',exhausted?'행동력 충전 대기':'토벌 입장');
    if(energy.current>0&&state.data.access?.liveRewards)setText('[data-hunt-coin-note]','처치 즉시 자동 습득 · 보너스 포함 상한');
  },1000);
  const onMessage=event=>{
    if(event.origin!==location.origin||event.source!==frame?.contentWindow)return;
    if(event.data?.type==='legion-hunt-ready')frame.contentWindow.postMessage({type:'legion-hunt-enter',difficulty:controller.state.difficulty,regionId:controller.state.regionId},location.origin);
    if(event.data?.type==='legion-hunt-session')session=event.data.id;
    if(event.data?.type==='legion-hunt-rewards-changed')rewardsChanged=true;
    if(event.data?.type==='legion-hunt-return'){clearFrame();void recoveryWait.then(result=>controller.refresh(result?.recovery));}
  };
  dialog.addEventListener('click',event=>{
    const target=event.target.closest('button');if(!target)return;
    if(target.hasAttribute('data-hunt-close'))controller.close();
    else if(target.hasAttribute('data-hunt-refresh'))void controller.refresh();
    else if(target.hasAttribute('data-hunt-enter'))controller.enter();
    else if(target.matches('[data-hunt-poster], [data-hunt-cow-poster]')){
      const source=target.querySelector('img'),viewer=find('.legion-poster-view'),image=viewer.querySelector('img');
      image.src=source.src;image.alt=source.alt;
      viewer.setAttribute('aria-label',source.alt);viewer.showModal();
    }
    else if(target.hasAttribute('data-hunt-poster-close'))find('.legion-poster-view').close();
    else if(target.dataset.huntDifficulty){const id=target.dataset.huntDifficulty;controller.select(id);dialog.querySelector('[data-hunt-difficulty="'+id+'"]')?.focus({preventScroll:true});}
    else if(target.dataset.huntRegion){const id=target.dataset.huntRegion;controller.selectRegion(id==='legacy'?null:id);dialog.querySelector('[data-hunt-region="'+id+'"]')?.focus({preventScroll:true});}
  });
  dialog.addEventListener('cancel',event=>{event.preventDefault();if(event.target===find('.legion-poster-view'))find('.legion-poster-view').close();else controller.close();});
  window.addEventListener('message',onMessage);active=controller;document.body.append(dialog);dialog.showModal();void controller.refresh();
}
const citadelSheet='/css/legion-citadel-v1.css?eclipse=20261204&tiers=20261126&zsWard=20261130&v=cow-renewal-20261120-vehicle-20261125&portraits=20261126';
let openingCitadel=null,citadelModule=null;
function loadCitadelShell(priority){
  if(!document.querySelector('link[href="'+citadelSheet+'"]')){
    const sheet=document.createElement('link');sheet.rel='stylesheet';sheet.href=citadelSheet;sheet.fetchPriority=priority;document.head.append(sheet);
  }
  if(!citadelModule)citadelModule=import('./legion-citadel-v1.mjs?eclipse=20261204&joksin=20261203-pve4&awakPrime=20261203-v3&odin=20261130&zsWard=20261130&serka=20261129&tiers=20261126&v=cow-hideout-growth-20261120-vehicle-20261125-hatsu-field&pveFormation=20261126&portraits=20261126&recovery=20261128-server-deadline&wallClock=20261204').catch(error=>{citadelModule=null;throw error;});
  return citadelModule;
}
function prepareCitadelFinder(){
  if(citadelModule||document.hidden||navigator.connection?.saveData||/^(slow-)?2g$/.test(navigator.connection?.effectiveType||''))return;
  void loadCitadelShell('low').catch(()=>{});
}
window.prepareCitadelFinder=prepareCitadelFinder;
async function openLegionCitadel(trigger=document.activeElement?.shadowRoot?.activeElement||document.activeElement){
  if(openingCitadel||document.querySelector('dialog.citadel[open]'))return openingCitadel;
  const shell=loadCitadelShell('high');
  // Start the selected viewport artwork on explicit entry while the live roster is in flight.
  const art=new Image();art.decoding='async';art.src='/assets/ui/legion-citadel/gate-'+(matchMedia('(max-width:700px)').matches?'720':'1440')+'.webp';
  const controller=new AbortController(),sentAt=performance.now();
  const lobby=jointAccountRequest('legion-party/lobby',{signal:controller.signal});
  // A failed response can arrive before the lazy module installs its error UI.
  void lobby.catch(()=>{});
  openingCitadel=shell
    .then(({openCitadel})=>openCitadel(trigger,{lobby,sentAt,controller}))
    .catch(error=>{controller.abort();throw error;})
    .finally(()=>{openingCitadel=null;});
  return openingCitadel;
}
window.openLegionCitadel=openLegionCitadel;
document.addEventListener('click',event=>{
  const party=event.target.closest('[data-legion-citadel]');
  if(party&&!party.hidden){event.preventDefault();void openLegionCitadel(party).catch(()=>{const detail=party.querySelector('small');if(detail)detail.textContent='연결 실패 · 다시 열기';});return;}
  const button=event.target.closest('[data-legion-hunt-entry]');if(!button||button.hidden)return;event.preventDefault();openLegionHunt(button);
});

// One small policy read per mounted PVE navigation. No account-wide polling or
// deck/catalog reads just to decide whether the content button is visible.
const checkedNavigation=new WeakSet();
export function syncLegionHuntNavigation(root=document,request=jointAccountRequest){
  for(const button of root.querySelectorAll('[data-legion-hunt-entry]')){
    if(checkedNavigation.has(button))continue;
    checkedNavigation.add(button);
    button.hidden=true;
    void request('legion-hunt/status').then(data=>{
      if(!button.isConnected)return;
      button.hidden=data.canEnter!==true;
      const party=button.parentElement?.querySelector('[data-legion-citadel]');if(party){party.hidden=button.hidden;if(!party.hidden)prepareCitadelFinder();}
      const detail=button.querySelector('small');if(detail)detail.textContent=data.access?.mode==='TEST'?'잊혀진 섬 · TEST':'잊혀진 섬';
    }).catch(()=>{button.hidden=true;checkedNavigation.delete(button);});
  }
}
window.openLegionHunt=openLegionHunt;
window.syncLegionHuntNavigation=syncLegionHuntNavigation;
syncLegionHuntNavigation();
