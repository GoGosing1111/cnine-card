import {MONSTERS,BOSSES} from '../preview/sustained-hunt-v2/hunt-rules.mjs';
import {ECLIPSE_AREA,ECLIPSE_TICKET_ONE_IN_PER_KIND,ticketExpedition} from '../shared/legion-ticket-expeditions.mjs';
import {COW_AREA,COW_TICKET_ONE_IN_PER_KIND,cowTicketDropMultiplier} from '../shared/legion-cow-room.mjs?ticketRate=20261203';
import {legionHuntEnergyText,legionHuntEnergyView,legionDurationLabel,legionRechargeMs,legionRecoveryEventAt} from '../shared/legion-hunt-energy-v1.mjs?v=20261209-recovery';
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
const coinUnits=new Intl.NumberFormat('ko-KR',{notation:'compact',maximumSignificantDigits:15});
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
    selectRegion(id){if(state.phase==='lobby'&&state.regionId!==id&&(id===null||state.data?.regionExpansion?.regions.some(r=>r.id===id)))update({regionId:id,difficulty:selectDifficulty(state.data,id,state.difficulty)});},
    enter(){
      if(state.phase!=='lobby'||!state.data?.loadout||state.error||(ticketExpedition(state.regionId)?!soloTickets(state.data,state.regionId):!state.data.entries?.unlimited&&this.energy()?.remaining===0))return;
      update({phase:'battle'});enter(state.difficulty,state.regionId);
    },
    close(){++revision;state={...state,phase:'closed'};dispose();}
  };
}

let active=null;
const HUNT_MAP_POINTS=Object.freeze({
  legacy:[21,26],sky:[51,19],'eclipse-observatory':[82,25],coast:[18,56],
  theatre:[50,50],desert:[80,52],'cow-room':[27,80],viscera:[66,79]
});
// Four columns, two rows in atlas-guardians-v1.webp, in this order.
const HUNT_PORTRAITS=['legacy','coast','desert','theatre','viscera','sky',COW_AREA,ECLIPSE_AREA];
const ISLAND_ENCOUNTERS=[...MONSTERS,BOSSES.find(boss=>boss.id==='warden')];

export function openLegionHunt(button){
  if(active)return;
  const dialog=document.createElement('dialog');dialog.className='legion-hunt-portal';dialog.setAttribute('aria-label','군단토벌 입장');
  dialog.innerHTML=`<header class="legion-portal-bar">
  <div class="legion-brand"><img src="/assets/ui/brand/reverse-call-20261016/logo-240.webp?v=20261018-transparent" alt="" width="32" height="32"><b>리버스콜</b></div>
  <nav class="legion-breadcrumb" aria-label="현재 위치">모험 <i aria-hidden="true">/</i> <b>개인 군단토벌</b></nav>
  <button class="legion-party-gate" type="button" data-legion-citadel>2인 파티 원정 <span aria-hidden="true">↗</span></button>
  <button class="legion-back" type="button" data-hunt-close aria-label="PVE로 돌아가기"><span aria-hidden="true">←</span> 돌아가기</button>
</header>
<div class="legion-lobby"><main class="legion-lobby-layout">
  <section class="legion-atlas" aria-labelledby="legion-atlas-title">
    <header class="legion-map-heading"><div><p class="legion-eyebrow">개인 군단토벌</p><h1 id="legion-atlas-title" tabindex="-1" autofocus>원정 지도</h1></div><div class="legion-map-legend"><span><i></i> 일반 지역</span><span><i class="ticket-mark"></i> 입장권 지역</span></div></header>
    <div class="legion-map-frame">
      <picture><source media="(max-width: 680px)" data-map-source="/assets/ui/legion-regions-v1/atlas-640-v1.webp"><img class="legion-map-art" data-map-source="/assets/ui/legion-regions-v1/atlas-1280-v1.webp" width="1280" height="853" alt="" fetchpriority="high" decoding="async"></picture>
      <span class="legion-compass" aria-hidden="true"><b>N</b><i></i></span>
      <nav class="legion-regions" aria-label="지도에서 토벌 지역 선택" aria-busy="true"></nav>
    </div>
    <div class="legion-extra-regions" hidden></div>
    <div class="legion-map-caption"><span data-hunt-map-status role="status">개방 지역 확인 중</span><span>지역을 선택해 원정을 준비하세요.</span></div>
  </section>
  <aside class="legion-select" aria-label="선택 지역과 출전 설정">
    <section class="legion-intro" aria-labelledby="legion-island-title">
      <p class="legion-eyebrow">선택 지역</p><h2 id="legion-island-title">지역 확인 중</h2><p class="legion-intro-text"></p>
      <div class="legion-target"><span class="legion-target-picture" aria-hidden="true"><img class="legion-guardian" alt="" decoding="async"></span><div><small>최종 보스</small><strong data-hunt-target>—</strong></div></div>
    </section>
    <div class="legion-settings"><div class="legion-settings-title"><h3>난이도</h3><span class="legion-limit"></span></div>
      <div class="legion-difficulties" role="group" aria-label="사냥 난이도"></div>
      <p class="legion-recommendation"></p>
      <dl class="legion-conditions"><div><dt>보스 출현</dt><dd data-hunt-boss-at>—</dd></div><div><dt>판당 최대 코인</dt><dd data-hunt-coin-cap>—</dd></div></dl>
      <p class="legion-coin-note" data-hunt-coin-note></p>
    </div>
    <footer class="legion-entry-footer"><p class="legion-entries"></p><div><p class="legion-entry-status" role="status"></p><button type="button" data-hunt-retry hidden>다시 불러오기</button></div><button class="legion-enter" type="button" data-hunt-enter disabled>편성 불러오는 중</button><small data-hunt-reward-mode></small></footer>
  </aside>
  <section class="legion-journal" aria-label="원정 정보">
    <details class="legion-squad"><summary><span>출전 원정대</span><small class="legion-account"></small></summary><div class="legion-disclosure"><button type="button" data-hunt-refresh>편성 새로고침</button><div class="legion-cards" aria-label="저장된 일반 카드"></div><div class="legion-mercenary"></div><p class="legion-equipment"></p></div></details>
    <details class="legion-intel"><summary><span>출현 몬스터</span><small data-hunt-monster-count></small></summary><div class="legion-disclosure legion-route"></div></details>
    <details class="legion-rewards"><summary><span>전리품 정보</span><small data-hunt-loot-summary></small></summary><div class="legion-disclosure"><section class="legion-region-loot" aria-label="지역 전리품"></section><p class="legion-drop-guide">필드에 떨어진 아이템은 사라지기 전에 눌러 획득하세요.</p></div></details>
    <div class="legion-posters">
      <button type="button" data-poster-kind="recovery" hidden>행동력 회복 이벤트 보기 ↗</button>
      <button type="button" data-hunt-cow-poster data-poster-kind="cow" data-poster-src="/assets/ui/legion-cow-room/ticket-event-20261203.webp" data-poster-alt="카우방 입장권 확률 이벤트" hidden>카우방 입장권 이벤트 보기 ↗</button>
      <button type="button" data-hunt-poster data-poster-kind="island" data-poster-src="${art}posters/legion-hunt-forgotten-island-v3.png" data-poster-alt="잊혀진 섬 콘텐츠 소개" hidden>잊혀진 섬 공식 포스터 보기 ↗</button>
    </div>
  </section>
</main></div><div class="legion-play" hidden></div>
<dialog class="legion-poster-view" aria-label="군단토벌 콘텐츠 소개"><button type="button" data-hunt-poster-close>닫기 ×</button><img alt=""></dialog>`;
  const find=selector=>dialog.querySelector(selector);
  function setText(selector,value){
    const node=find(selector);
    if(node.textContent!==value)node.textContent=value;
  }
  let frame=null,session=null,rewardsChanged=false,recoveryWait=Promise.resolve(),energyTimer;
  const clearFrame=()=>{
    if(session){recoveryWait=jointAccountRequest('legion-hunt/cancel',{method:'POST',body:{id:session}}).catch(()=>{});session=null;}
    if(frame){frame.src='about:blank';frame.remove();frame=null;}
    if(rewardsChanged){rewardsChanged=false;window.dispatchEvent(new Event('cnine:account-mutation'));}
    find('.legion-play').hidden=true;find('.legion-lobby').hidden=false;dialog.dataset.phase='lobby';
  };

  const map=find('.legion-regions'),extra=find('.legion-extra-regions');
  const pins=new Map();
  const legacy={id:'legacy',name:'잊혀진 섬'};
  let drawnData,drawnRegion,drawnCowMultiplier,drawnRecoveryEvent;
  let squadData,monsterRegion,lootRegion,lootData,lootRate;

  function drawMap(data){
    const locations=data?[legacy,...(data.regionExpansion?.regions||[])]:[];
    const placed=document.createDocumentFragment(),unplaced=document.createDocumentFragment();
    pins.clear();
    for(const location of locations){
      const id=location.id,spot=Object.hasOwn(HUNT_MAP_POINTS,id)?HUNT_MAP_POINTS[id]:null,ticket=!!ticketExpedition(id);
      const pin=document.createElement('button');
      pin.type='button';pin.className='legion-map-pin';pin.dataset.huntRegion=id;
      pin.setAttribute('aria-label',location.name+(ticket?' · 입장권 지역':''));
      const mark=document.createElement('i');mark.className='legion-pin-mark';mark.setAttribute('aria-hidden','true');
      const name=document.createElement('span');name.textContent=location.name;
      pin.classList.toggle('ticket',ticket);pin.append(mark,name);pins.set(id,pin);
      if(spot){pin.style.setProperty('--x',spot[0]+'%');pin.style.setProperty('--y',spot[1]+'%');placed.append(pin);}
      else unplaced.append(pin);
    }
    extra.hidden=!unplaced.childNodes.length;map.replaceChildren(placed);extra.replaceChildren(unplaced);
    if(data)setText('[data-hunt-map-status]','개방 지역 '+locations.length+'곳');
  }
  function drawSquad(state){
    const data=state.data;
    if(!find('.legion-squad').open||squadData===data)return;
    squadData=data;
    const loadout=data?.loadout;
    find('.legion-cards').innerHTML=(loadout?.cards||[]).map(card=>`<figure data-card-id="${escape(card.id)}"><img src="${escape(imagePath(card.originalCardArt||card.sourceArt||card.image_url||card.image||'/assets/ui/brand/reverse-call-20261016/icon-512.png'))}" decoding="async" alt=""><figcaption><small>${escape(card.rarity||card.grade)}</small><b>${escape(card.title||card.name)}</b></figcaption></figure>`).join('');
    const merc=loadout?.mercenary;
    find('.legion-mercenary').innerHTML=merc?`<img src="${escape(imagePath(merc.sourceArt))}" decoding="async" alt=""><div><small>용병 · ${escape(merc.rank)}</small><b>${escape(merc.name)}</b><span>${escape((merc.skills||[]).map(s=>s.name).join(' · ')||merc.role||'')}</span></div>`:'<span>용병 미편성</span>';
    const eq=loadout?.characterBonus;
    setText('.legion-equipment',loadout?'장착 슈트 · '+(eq?.equippedBattleSuit?.name||eq?.equippedBattleSuit?.code||'없음')+' / 무기 · '+(eq?.equippedWeapon?.name||eq?.equippedWeapon?.code||'없음'):'');
  }
  function drawIntel(state,region){
    if(!state.data||!find('.legion-intel').open||monsterRegion===region)return;
    monsterRegion=region;
    const enemies=region?[...region.monsters,region.boss]:ISLAND_ENCOUNTERS;
    find('.legion-route').innerHTML=enemies.map((m,i)=>`<figure><img src="${escape(imagePath(m.sprite))}" decoding="async" alt=""><figcaption><small>${i===enemies.length-1?'최종 보스':'일반 몬스터'}</small><b>${escape(m.name)}</b></figcaption></figure>`).join('');
  }
  function drawLoot(state,region,choices,cowMultiplier){
    const data=state.data;
    if(!data||!find('.legion-rewards').open)return;
    if(lootRegion!==region||lootData!==data||lootRate!==cowMultiplier){
      lootRegion=region;lootData=data;lootRate=cowMultiplier;
      const node=find('.legion-region-loot'),expansion=data.regionExpansion;
      if(region?.id===COW_AREA){
        const rate=100*cowMultiplier/COW_TICKET_ONE_IN_PER_KIND;
        node.innerHTML=`<h3>카우방 전리품</h3><p>활성 지역 한 곳의 재앙 전리품을 추첨합니다. 아이템·장비 드랍률 150%, 판당 최대 5조 코인.</p><p>군단토벌과 PVE 전투 정산 시 카우방 입장권 획득 확률은 총 ${2*rate}%입니다(솔로·파티 각각 ${rate}%).</p>`;
      }else if(region?.id===ECLIPSE_AREA){
        node.innerHTML=`<h3>흑식 천문대 전리품</h3><p>개방된 지역 한 곳의 파멸 전리품을 추첨합니다. 아이템·장비 드랍률은 파멸의 250%입니다.</p><p>기존 개인·파티 군단토벌 정산 시 개인권과 파티권이 각각 ${100/ECLIPSE_TICKET_ONE_IN_PER_KIND}% 확률로 등장합니다.</p>`;
      }else if(region){
        const gear=(expansion.equipment||[]).filter(i=>i.regionId===region.id);
        node.innerHTML=`<h3>용병장비 · ${escape(region.setName)}</h3><p>${escape(region.counter)}</p><div class="legion-loot-grid">${gear.map(i=>`<figure><img src="${escape(imagePath(i.image))}" alt="" loading="lazy" decoding="async"><figcaption><small>${i.kind==='UNIQUE'?'고유장비':'세트장비'}</small><b>${escape(i.name)}</b><span>${escape(i.kind==='UNIQUE'?i.description:'기본 전투력 '+power(i.totalPower))}</span></figcaption></figure>`).join('')}</div><p><b>2세트</b> ${escape(equipmentEffectText(region.two))}</p><p><b>4세트</b> ${escape(equipmentEffectText(region.four))}</p><p class="legion-stone-guide">보스 처치 시 연마석 <b></b> · 용병 장비 드랍률이 상향되었습니다. ${expansion.ascendantAvailable?'상위 1~10단계 장비도 보스에게서 획득할 수 있으며, 높은 단계일수록 더 희귀합니다. <a href="/mercenary-codex/equipment/">용병 장비 보기</a>':''}</p><p>확정 연마석은 원정 가방에 바로 보관됩니다. 용병장비는 직접 줍거나 자석 펫으로 수집하세요.</p>`;
      }else node.innerHTML='<h3>잊혀진 섬 전리품</h3><p>선택한 난이도로 몬스터와 최종 보스를 처치해 코인과 전리품을 획득하세요.</p>';
    }
    const stone=find('.legion-stone-guide b');
    if(stone)stone.textContent=(choices.find(d=>d.id===state.difficulty)?.loot?.bossStones||0)+'개 확정';
  }
  function renderEnergy(state){
    const data=state.data,expedition=ticketExpedition(state.regionId),tickets=soloTickets(data,state.regionId);
    const loading=state.phase==='loading',energy=controller.energy(),unlimited=energy?.unlimited===true;
    const exhausted=expedition?!tickets:!unlimited&&(energy?.remaining??energy?.current)===0;
    const enter=find('[data-hunt-enter]');
    const disabled=loading||!data?.loadout||!!state.error||exhausted;
    if(enter.disabled!==disabled)enter.disabled=disabled;
    setText('[data-hunt-enter]',loading?'편성 불러오는 중':expedition?(tickets?'입장권 1장으로 출전':'개인 입장권 필요'):exhausted?'행동력 충전 대기':'토벌 입장');
    const displayRechargeMs=energy?.rechargeMs??legionRechargeMs(LEGION_BASE,controller.serverNow());
    const recharge=legionDurationLabel(displayRechargeMs);
    const recovery=data?.recovery?.kind==='SETTLED'?'이전 원정의 전리품 정산을 완료했습니다.':data?.recovery?.refunded?'중단된 원정의 행동력 1회를 복구했습니다.':'';
    setText('.legion-entry-status',state.error||recovery||(loading?'저장된 편성을 불러오는 중입니다.':expedition?'전투를 시작하면 개인 입장권 1장을 사용합니다.':unlimited?'OWNER 계정 · 입장 횟수 제한 없음':'코인 수급 후 중단 시 행동력 1회 사용'));
    find('.legion-entry-status').classList.toggle('error',!!state.error);
    find('[data-hunt-retry]').hidden=!state.error;
    const label=state.regionId===COW_AREA?'카우방 개인권':'천문대 개인권';
    setText('.legion-entries',expedition?label+' '+tickets+'장 보유':energy?.maximum?legionHuntEnergyText(energy,energy.serverNow):unlimited?'무제한':energy?'행동력 '+energy.remaining+' / '+energy.limit:'');
    const live=data?.access?.liveRewards&&(!state.regionId||data.regionExpansion?.mode==='ON');
    const coinStock=data?.coinEntries?.maximum?legionHuntEnergyView(data.coinEntries,{at:controller.serverNow(),maximum:data.coinEntries.maximum}):data?.coinEntries;
    setText('[data-hunt-coin-note]',!data?'':state.regionId===COW_AREA?'처치 진행도에 따라 지급 · 보너스 포함 상한':!live?'TEST · 실제 코인은 지급되지 않습니다.':coinStock?.remaining===0?'코인 수급 행동력 충전 대기 · '+recharge+'마다 1회 충전':'처치 즉시 자동 습득 · 보너스 포함 상한');
  }
  const render=state=>{
    dialog.dataset.phase=state.phase;
    if(state.phase==='battle')return;
    const data=state.data,region=data?.regionExpansion?.regions.find(r=>r.id===state.regionId)||null;
    const choices=huntDifficulties(data,state.regionId),cowMultiplier=cowTicketDropMultiplier(controller.serverNow());
    const dataChanged=drawnData!==data,regionChanged=dataChanged||drawnRegion!==state.regionId;
    map.setAttribute('aria-busy',String(state.phase==='loading'));
    if(dataChanged){drawMap(data);find('.legion-journal').hidden=!data;}
    if(!data)setText('[data-hunt-map-status]',state.error?'지역 정보를 불러오지 못했습니다.':'개방 지역 확인 중');
    if(regionChanged){
      for(const [id,pin] of pins)pin.setAttribute('aria-pressed',String(id===(state.regionId||'legacy')));
      const boss=region?.boss||ISLAND_ENCOUNTERS.at(-1);
      setText('#legion-island-title',data?(region?.name||legacy.name):'지역 확인 중');
      setText('.legion-intro-text',data?(region?.description||'태고의 수호자가 지키는 섬. 군단을 돌파하고 최종 보스를 처치하세요.'):'');
      const portrait=find('.legion-guardian'),picture=portrait.parentElement;
      picture.hidden=!data;
      if(data){
        const cell=HUNT_PORTRAITS.indexOf(region?.id||'legacy');
        const source=cell<0?imagePath(boss.sprite):'/assets/ui/legion-regions-v1/atlas-guardians-v1.webp';
        picture.classList.toggle('sheet',cell>=0);
        picture.style.setProperty('--portrait-x',-(cell%4)*25+'%');
        picture.style.setProperty('--portrait-y',-Math.floor(cell/4)*50+'%');
        if(portrait.getAttribute('src')!==source)portrait.src=source;
      }
      setText('[data-hunt-target]',data?boss.name:'—');
      setText('[data-hunt-loot-summary]',!data?'':region?.id===ECLIPSE_AREA?'파멸 드랍률 250%':region?.id===COW_AREA?'재앙 드랍률 150%':region?.setName||'코인 · 일반 전리품');
      setText('[data-hunt-monster-count]',data?(region?region.monsters.length:ISLAND_ENCOUNTERS.length-1)+'종 · 보스 1종':'');
      find('[data-hunt-poster]').hidden=!data||!!region;
      find('.legion-difficulties').innerHTML=choices.map(d=>`<button type="button" data-hunt-difficulty="${escape(d.id)}">${escape(d.name)}</button>`).join('');
    }
    if(dataChanged){
      const loadout=data?.loadout;
      setText('.legion-account',loadout?loadout.accountNickname+' · 편성 전투력 '+power(Object.values(loadout.power||{}).reduce((a,b)=>a+Number(b||0),0)):'');
      find('[data-hunt-refresh]').disabled=state.phase==='loading';
    }
    const eventButton=find('[data-hunt-cow-poster]');eventButton.hidden=!data||cowMultiplier===1;
    const viewer=find('.legion-poster-view');
    if(eventButton.hidden&&viewer.open&&viewer.dataset.event==='cow')viewer.close();
    drawnRecoveryEvent=legionRecoveryEventAt(controller.serverNow());
    const recoveryButton=find('[data-poster-kind="recovery"]');
    recoveryButton.hidden=!data||!drawnRecoveryEvent?.poster;
    if(!recoveryButton.hidden){
      recoveryButton.dataset.posterSrc=drawnRecoveryEvent.poster;
      recoveryButton.dataset.posterAlt='군단토벌 행동력 '+drawnRecoveryEvent.label+' (한국시간). 일반 1시간 30분, 파티 3시간마다 회복.';
    }else if(viewer.open&&viewer.dataset.event==='recovery')viewer.close();
    for(const choice of dialog.querySelectorAll('[data-hunt-difficulty]'))choice.setAttribute('aria-pressed',String(choice.dataset.huntDifficulty===state.difficulty));
    const selected=choices.find(d=>d.id===state.difficulty);
    setText('.legion-limit',selected?'토벌 7분':'');
    setText('.legion-recommendation',selected?.recommendation||selected?.description||'');
    const seconds=Math.floor((selected?.huntDurationMs||0)/1000);
    setText('[data-hunt-boss-at]',seconds?Math.floor(seconds/60)+'분 '+String(seconds%60).padStart(2,'0')+'초':'—');
    const cow=state.regionId===COW_AREA,cap=cow?data?.cowCoinCap:data?.coinCaps?.[region?'regions':'island']?.[state.difficulty];
    setText('[data-hunt-coin-cap]',cow?'5조 코인':cap?coinUnits.format(cap)+' 코인':'—');
    const live=data?.access?.liveRewards&&(!region||data.regionExpansion.mode==='ON');
    setText('[data-hunt-reward-mode]',!data?'':live?(state.difficulty==='ruin'&&!ticketExpedition(state.regionId)?'재앙 대비 재화·소모품·재료 ×2.5 · 코인 상한 750억':'코인은 사냥 중 자동 지급 · 아이템은 종료 정산'):'TEST · 지정 참여자 검수 · 계정 보상 미지급');
    drawSquad(state);drawIntel(state,region);drawLoot(state,region,choices,cowMultiplier);
    drawnData=data;drawnRegion=state.regionId;drawnCowMultiplier=cowMultiplier;
    dialog.dataset.difficulty=state.difficulty;renderEnergy(state);
  };
  const controller=createHuntEntry({render,enter:async()=>{
    try{await window.ProjectVPixiBattle?.releaseBattle?.({onlyIfIdle:true});}
    catch(error){console.warn('[Legion Hunt] Previous battle resource release failed',error);}
    if(controller.state.phase!=='battle')return;
    find('.legion-lobby').hidden=true;find('.legion-play').hidden=false;
    frame=document.createElement('iframe');frame.title='군단토벌 전투';frame.src='/pve/legion-hunt/?eclipse=20261204&tiers=20261126&brand=20261110&v=20261120-cow-room&vehicleBuffs=20261125';frame.allow='autoplay; fullscreen';find('.legion-play').append(frame);
  },dispose:()=>{clearInterval(energyTimer);document.removeEventListener('visibilitychange',updateClock);clearFrame();window.removeEventListener('message',onMessage);dialog.close();dialog.remove();active=null;button?.focus({preventScroll:true});}});
  const updateClock=()=>{
    const state=controller.state;
    if(document.hidden||state.phase!=='lobby'||!state.data)return;
    const now=controller.serverNow();
    if(cowTicketDropMultiplier(now)!==drawnCowMultiplier||legionRecoveryEventAt(now)!==drawnRecoveryEvent){render(state);return;}
    if(!ticketExpedition(state.regionId))renderEnergy(state);
  };
  energyTimer=setInterval(updateClock,1000);
  document.addEventListener('visibilitychange',updateClock);
  function toggleDetails(){
    const state=controller.state;
    if(state.phase!=='lobby'||!state.data)return;
    const region=state.data.regionExpansion?.regions.find(r=>r.id===state.regionId)||null;
    drawSquad(state);drawIntel(state,region);drawLoot(state,region,huntDifficulties(state.data,state.regionId),drawnCowMultiplier);
  }
  for(const section of dialog.querySelectorAll('.legion-journal details'))section.addEventListener('toggle',toggleDetails);
  map.addEventListener('keydown',event=>{
    const pin=event.target.closest('[data-hunt-region]');
    if(!pin)return;
    const direction={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
    if(!direction)return;
    event.preventDefault();
    const bounds=pin.getBoundingClientRect(),x=bounds.x+bounds.width/2,y=bounds.y+bounds.height/2;
    let closest=null,best=Infinity;
    for(const other of map.querySelectorAll('button')){
      if(other===pin)continue;
      const box=other.getBoundingClientRect(),dx=box.x+box.width/2-x,dy=box.y+box.height/2-y;
      const forward=dx*direction[0]+dy*direction[1],side=Math.abs(dx*direction[1]-dy*direction[0]);
      if(forward<=0||side>forward)continue;
      const distance=forward+side*2;
      if(distance<best){best=distance;closest=other;}
    }
    if(closest){closest.focus({preventScroll:true});closest.click();}
  });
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
    else if(target.matches('[data-hunt-refresh], [data-hunt-retry]'))void controller.refresh();
    else if(target.hasAttribute('data-hunt-enter'))controller.enter();
    else if(target.dataset.posterKind&&!target.hidden){
      const viewer=find('.legion-poster-view'),image=viewer.querySelector('img');
      image.src=target.dataset.posterSrc;image.alt=target.dataset.posterAlt;
      viewer.dataset.event=target.dataset.posterKind;viewer.setAttribute('aria-label',image.alt);viewer.showModal();
    }
    else if(target.hasAttribute('data-hunt-poster-close'))find('.legion-poster-view').close();
    else if(target.dataset.huntDifficulty){const id=target.dataset.huntDifficulty;controller.select(id);dialog.querySelector('[data-hunt-difficulty="'+id+'"]')?.focus({preventScroll:true});}
    else if(target.dataset.huntRegion){const id=target.dataset.huntRegion;controller.selectRegion(id==='legacy'?null:id);}
  });
  dialog.addEventListener('cancel',event=>{event.preventDefault();if(event.target===find('.legion-poster-view'))find('.legion-poster-view').close();else controller.close();});
  window.addEventListener('message',onMessage);active=controller;document.body.append(dialog);dialog.showModal();
  // Start account recovery before the chart competes for the same connection.
  void controller.refresh();
  const mobileMap=find('.legion-map-frame source'),mapArt=find('.legion-map-art');
  mobileMap.srcset=mobileMap.dataset.mapSource;mapArt.src=mapArt.dataset.mapSource;
}
const citadelSheet='/css/legion-citadel-v1.css?eclipse=20261204&tiers=20261126&zsWard=20261130&v=cow-renewal-20261120-vehicle-20261125&portraits=20261126';
let openingCitadel=null,citadelModule=null;
function loadCitadelShell(priority){
  if(!document.querySelector('link[href="'+citadelSheet+'"]')){
    const sheet=document.createElement('link');sheet.rel='stylesheet';sheet.href=citadelSheet;sheet.fetchPriority=priority;document.head.append(sheet);
  }
  if(!citadelModule)citadelModule=import('./legion-citadel-v1.mjs?eclipse=20261204&joksin=20261203-pve4&awakPrime=20261203-v3&seoryeong=20261205&odin=20261130&zsWard=20261130&serka=20261205-balance&tiers=20261126&v=cow-hideout-growth-20261120-vehicle-20261125-hatsu-field&pveFormation=20261126&portraits=20261126&recovery=20261209&wallClock=20261204&petGrowth=20261205-opening-v1').catch(error=>{citadelModule=null;throw error;});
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
      const detail=button.querySelector('small');if(detail)detail.textContent=data.access?.mode==='TEST'?'원정 지도 · TEST':'원정 지도';
    }).catch(()=>{button.hidden=true;checkedNavigation.delete(button);});
  }
}
window.openLegionHunt=openLegionHunt;
window.syncLegionHuntNavigation=syncLegionHuntNavigation;
syncLegionHuntNavigation();
