const app = document.getElementById('app');
let pendingPlaydkVerificationToken='';
try{
  const startupUrl=new URL(location.href),token=String(startupUrl.searchParams.get('token')||'').trim();
  if(token){
    pendingPlaydkVerificationToken=token.slice(0,2048);
    startupUrl.searchParams.delete('token');
    history.replaceState(history.state,'',`${startupUrl.pathname}${startupUrl.search}${startupUrl.hash}`);
  }
}catch(_){pendingPlaydkVerificationToken=''}
const STORAGE_KEY = 'cnine_card_user_v10';
const LEGACY_STORAGE_KEYS = ['cnine_card_user_v08', 'cnine_card_user'];
const TEST_COIN = 5000;
let cards = [];
// V1797: 다른 스크립트(전투 로스터 등)가 "도감에 보이는 그대로의 카드"를 찾아 쓸 수 있게 노출한다.
// 전투 페이로드의 card.image 는 전투 아트 어댑터가 SD 스프라이트로 바꿔치기하므로 그대로 쓰면 안 된다.
window.cnineCardCatalog = () => cards;
let selectedPackId = 'advanced';
let burningEventState={mode:'NONE',theme:'RED',enabled:false,generation:0,activatedAt:null,updatedAt:null,endsAt:null,title:'리버스콜 버닝이 발동 되었습니다',packDiscountPercent:0,equipmentBoxDiscountPercent:0,duplicateShardMultiplier:1,battleRewardMultiplier:1.5,pve:{maxEnergy:15,rechargeMinutes:2},pvp:{maxEnergy:15,rechargeMinutes:2}};
// 마법카드 연구소는 상시 노출한다. 서버 상태 조회는 기능/잔액을 보정할 뿐 진입 UI를 늦추지 않는다.
let magicSystemState={visible:true,enabled:true,ownerTest:false,magicCrystals:0,settings:{drawEnabled:false,drawCost:100},cards:[],loadouts:[]};
const magicUiState={deckType:'PVE',selectedSlot:1};

const gradeOrder = { ICON:14, SUPERSTAR:13, ZENITH:12, FUR: 11, PRESTIGE: 10, LIMITED: 9, MA: 8, SSR: 7, UR: 6, HR: 5, SR: 4, R: 3, U: 2, C: 1 };
const ZENITH_DECK_LIMIT = 2;
const PVP_ALLOWED_GRADES = Object.freeze(['FUR','ZENITH','SUPERSTAR','ICON']);
const PVP_MINIMUM_GRADE_MESSAGE = 'PVP 덱에는 FUR 등급 이상만 출전할 수 있습니다. 하위 등급 카드를 교체하고 저장하세요.';
const pvpCardGradeAllowed = card => PVP_ALLOWED_GRADES.includes(String(card?.grade??card?.rarity??'').trim().toUpperCase());
const ICON_DECK_LIMIT = 2;
const SUPERSTAR_DECK_LIMIT = 1;
const DEFAULT_DECK_GRADE_LIMITS = Object.freeze({ PRESTIGE: 2, FUR: 2, ZENITH: ZENITH_DECK_LIMIT, SUPERSTAR: SUPERSTAR_DECK_LIMIT, ICON: ICON_DECK_LIMIT });
const DEFAULT_HEALER_PENALTIES = Object.freeze({ 2: 60, 3: 75, 4: 85, 5: 90 });
const FAKER_CHAMPIONSHIP_CARD_ID = 'CN-0B48C6FF8F9B4AC5';
const FAKER_FLAT_POWER_BONUS = 3000;
const gradeScore = { SUPERSTAR:12000, ZENITH:8000, FUR: 5000, PRESTIGE:3100, LIMITED:3000, MA:1500, SSR:500, UR:200, HR:100, SR:50, R:20, U:5, C:1 };
const baseRates = { FUR: 0, MA: 0, SSR: 1, UR: 4, HR: 7, SR: 13, R: 20, U: 25, C: 30 };
const shardReward = { SUPERSTAR:600, ZENITH:400, FUR:250, PRESTIGE:220, LIMITED:180, MA:120, SSR:60, UR:30, HR:15, SR:8, R:4, U:2, C:1 };
const breakthroughCosts = [50,100,200,350,550,800,1100,1450,1850,2300,3000,3800,4800];
const breakthroughRates = [100,100,100,80,65,50,35,25,15,8,5,3,1];
const breakthroughMinGrade = 'SR';

let PACKS = [
  {
    id: 'advanced', name: '고급 카드팩', subtitle: 'ADVANCED PACK', theme: 'advanced',
    description: '커먼을 제외한 U 이상 카드팩', range: 'U ~ FUR', price: 25,
    allowed: ['U','R','SR','HR','UR','SSR','MA','FUR'], guarantee10: 'SR', guarantee20: 'HR'
  },
  {
    id: 'pickup', name: '리미티드팩', subtitle: 'LIMITED PACK', theme: 'pickup',
    description: '별도 확률로 한정판 카드 등장', range: 'C ~ FUR + LIMITED', price: 30,
    allowed: ['C','U','R','SR','HR','UR','SSR','MA','FUR','LIMITED'], guarantee10: 'R', guarantee20: 'SR', limitedRate: 1
  },
  {
    id: 'superstar', name: '슈퍼스타팩', subtitle: 'SUPERSTAR CHAMPIONSHIP PACK', theme: 'superstar',
    description: '1회 1장 판정 · SUPERSTAR 10% · 꽝 90%', range: 'SUPERSTAR 10% · 꽝 90%', price: 300000000,
    allowed: ['SUPERSTAR'], guarantee10: null, guarantee20: null, drawMode: 'SUPERSTAR_CHANCE', drawEnabled: false,
    ownerDrawEnabled: true, maxDrawCount: 10000, bulkDrawCounts: [1000,10000], successRate: 10, missRate: 90, imageUrl: 'assets/ui/packs/reverse-call-20261016/superstar-768.webp', revealMode: 'SWIPE'
  }
];

function packRangeFromAllowed(allowed = []) {
  const ordered = ['C','U','R','SR','HR','UR','SSR','MA','FUR','ZENITH','SUPERSTAR'];
  const normal = ordered.filter(g => allowed.includes(g));
  if (!normal.length) return allowed.includes('LIMITED') ? 'LIMITED' : '-';
  const base = normal.length === 1 ? normal[0] : `${normal[0]} ~ ${normal.at(-1)}`;
  return allowed.includes('LIMITED') ? `${base} + LIMITED` : base;
}

const HALLOWEEN_RERUN_PACK_ID='mercenary-halloween-ss-limited';
const HALLOWEEN_RERUN_OPENS_AT='2026-11-24T15:00:00.000Z';
const isHalloweenRerunRow=row=>row?.id===HALLOWEEN_RERUN_PACK_ID&&row.saleOpensAt===HALLOWEEN_RERUN_OPENS_AT;
let halloweenCatalogTimer=0;

function scheduleHalloweenCatalogRefresh(){
  clearTimeout(halloweenCatalogTimer);
  const preview=PACKS.find(pack=>pack.id===HALLOWEEN_RERUN_PACK_ID);
  if(!API_MODE||preview?.drawEnabled)return;
  const opensAt=Date.parse(HALLOWEEN_RERUN_OPENS_AT);
  const delay=preview?Math.max(0,opensAt-burningClientNow()):0;
  halloweenCatalogTimer=setTimeout(async()=>{
    if(!document.querySelector('#app .pack-selector'))return;
    try{
      const result=await apiRequest('packs',{}, {ttl:0,microcache:false,replaceInflight:true});
      syncBurningServerClock(result.serverNow);
      if(!Array.isArray(result.packs))return;
      const current=PACKS.find(pack=>pack.id===HALLOWEEN_RERUN_PACK_ID);
      const latest=result.packs.find(isHalloweenRerunRow);
      if(current?.drawEnabled!==latest?.drawEnabled){
        applyServerPacks(result.packs);
        if(document.querySelector('#app .pack-selector'))refreshBuyShellAfterStartup(startupRunId);
      }
      if(latest&&!latest.drawEnabled&&burningClientNow()<opensAt&&document.querySelector('#app .pack-selector'))scheduleHalloweenCatalogRefresh();
    }catch(error){console.warn('할로윈팩 판매 상태 확인 실패:',error);}
  },delay);
}

function applyServerPacks(rows = []) {
  if (!Array.isArray(rows) || !rows.length) return;
  PACKS = rows.filter(row => row&&!['basic','premium','hyper','halloween'].includes(String(row.id))&&(row.id!==HALLOWEEN_RERUN_PACK_ID||isHalloweenRerunRow(row))).map(row => {
    let allowed = row.allowed;
    if (!Array.isArray(allowed)) {
      try { allowed = JSON.parse(row.allowed_rarities || '[]'); } catch { allowed = []; }
    }
    return {
      id: String(row.id),
      name: row.name || '카드팩',
      subtitle: row.subtitle || 'CARD PACK',
      theme: row.theme || 'basic',
      description: row.description || '',
      range: row.range || packRangeFromAllowed(allowed),
      price: Math.max(0, Number(row.originalPrice??row.price) || 0),
      prices: row.prices || null,
      saleLabel: isHalloweenRerunRow(row)?row.saleLabel:null,
      originalPrice: Math.max(0, Number(row.originalPrice??row.price) || 0),
      burningDiscountPercent:0,
      allowed,
      guarantee10: row.guarantee10 || row.guarantee_10 || 'R',
      guarantee20: row.guarantee20 || row.guarantee_20 || 'SR',
      limitedRate: Number(row.limitedRate || row.limited_rate || 0) || 0,
      drawMode: row.drawMode || row.draw_mode || 'STANDARD',
      drawEnabled: row.drawEnabled === undefined ? Number(row.draw_enabled ?? 1) !== 0 : row.drawEnabled === true,
      ownerDrawEnabled: row.ownerDrawEnabled === undefined ? row.owner_draw_enabled === true : row.ownerDrawEnabled === true,
      maxDrawCount: Math.max(1, Number(row.maxDrawCount || row.max_draw_count || 100)),
      bulkDrawCounts: String(row.id)==='superstar'&&Array.isArray(row.bulkDrawCounts)?[1000,10000].filter(count=>row.bulkDrawCounts.includes(count)):[],
      successRate: Number(row.successRate || row.success_rate || 0),
      missRate: Number(row.missRate || row.miss_rate || 0),
      imageUrl: row.imageUrl || row.image_url || '',
      previewCards: Array.isArray(row.previewCards) ? row.previewCards : [],
      revealMode: row.revealMode || row.reveal_mode || 'STANDARD'
    };
  });
  const order = ['advanced','pickup','ultimate','superstar'];
  PACKS.sort((a,b)=>(order.includes(a.id)?order.indexOf(a.id):order.length)-(order.includes(b.id)?order.indexOf(b.id):order.length));
  if (!PACKS.some(pack => pack.id === selectedPackId)) selectedPackId = PACKS[0].id;
}


const BURNING_EVENT_SYNC_KEY='cnine:burning-event-sync-v1310';
let burningEventRefreshPromise=null,burningEventLastRefreshAt=0,burningEventWatchTimer=null,burningCountdownTimer=null,burningExpiryRefreshPending=false,burningServerOffsetMs=0;
function burningEventFingerprint(state={}){
  return JSON.stringify([String(state.mode||'NONE'),String(state.theme||''),state.enabled===true,Number(state.generation||0),String(state.activatedAt||''),String(state.updatedAt||''),String(state.endsAt||''),String(state.title||''),Number(state.pve?.maxEnergy||0),Number(state.pve?.rechargeMinutes||0),Number(state.pvp?.maxEnergy||0),Number(state.pvp?.rechargeMinutes||0),1,Number(state.packDiscountPercent||0),Number(state.equipmentBoxDiscountPercent||0),Number(state.battleRewardMultiplier||0)]);
}
function syncBurningServerClock(value){const serverTime=Date.parse(String(value||''));if(Number.isFinite(serverTime))burningServerOffsetMs=serverTime-Date.now()}
function burningClientNow(){return Date.now()+burningServerOffsetMs}
function burningRemainingMs(state=burningEventState){const end=Date.parse(String(state?.endsAt||''));return Number.isFinite(end)?end-burningClientNow():NaN}
function burningEventIsActive(state=burningEventState){return state?.enabled===true&&Number.isFinite(burningRemainingMs(state))&&burningRemainingMs(state)>0}
function burningMode(){return burningEventIsActive()?String(burningEventState.mode||'BURNING').toUpperCase():'NONE'}
function burningEventNumbers(){
  return{pve:Math.max(0,Number(burningEventState.pve?.maxEnergy||0)),pvp:Math.max(0,Number(burningEventState.pvp?.maxEnergy||0)),minutes:Math.max(0,Number(burningEventState.pve?.rechargeMinutes||0)),coins:Math.max(1,Number(burningEventState.battleRewardMultiplier||1))};
}
function burningMultiplierText(value){const number=Number(value||1);return Number.isInteger(number)?String(number):number.toFixed(2).replace(/0+$/,'').replace(/\.$/,'')}
function burningRemainingText(){
  const remain=burningRemainingMs();if(!Number.isFinite(remain)||remain<=0)return '종료 확인 중';
  const total=Math.max(0,Math.ceil(remain/1000)),hours=Math.floor(total/3600),minutes=Math.floor(total%3600/60),seconds=total%60;
  return `${String(hours).padStart(2,'0')}:${String(minutes).padStart(2,'0')}:${String(seconds).padStart(2,'0')} 남음`;
}
function burningEventHudMarkup(){
  if(!burningEventIsActive())return '';
  const extreme=burningMode()==='EXTREME',miracle=burningMode()==='MIRACLE',hyper=burningMode()==='HYPER',{pve,pvp,minutes,coins}=burningEventNumbers(),modeLabel=extreme?'EXTREME BURNING':miracle?'MIRACLE BURNING':hyper?'HYPER BURNING':'BURNING';
  return `<section id="burningEventHud" class="burning-event-hud ${extreme?'is-extreme':miracle?'is-miracle':hyper?'is-hyper':'is-burning'}" aria-label="${modeLabel} 이벤트 진행 중"><button type="button" class="burning-event-hud-trigger" data-burning-event-details aria-haspopup="dialog"><span class="burning-event-hud-ident"><i aria-hidden="true">${extreme?'EX':miracle?'MB':hyper?'HB':'B'}</i><span><small>LIVE EVENT</small><strong>${modeLabel}</strong></span></span><span class="burning-event-hud-boost"><small>COIN BOOST</small><b>×${burningMultiplierText(coins)}</b></span><span class="burning-event-hud-stats">${extreme?'<em><small>드랍 확률</small><b>×2</b></em><em><small>토벌 회복</small><b>+1</b></em>':`<em><small>PVE</small><b>${pve}</b></em><em><small>PVP</small><b>${pvp}</b></em><em><small>RECHARGE</small><b>${minutes}<i>분</i></b></em>`}</span><span class="burning-event-hud-open"><small data-burning-countdown>${burningRemainingText()}</small><b>상세보기 <i aria-hidden="true">›</i></b></span></button></section>`;
}
function stopBurningCountdownWatch(){if(burningCountdownTimer){clearInterval(burningCountdownTimer);burningCountdownTimer=null}}
function syncBurningCountdownUi(){
  const active=burningEventIsActive(),label=burningRemainingText();
  document.querySelectorAll('[data-burning-countdown]').forEach(node=>{node.textContent=node.hasAttribute('data-burning-countdown-compact')?label.replace(/ 남음$/,''):label});
  if(active)return;
  stopBurningCountdownWatch();
  if(!burningEventState.enabled)return;
  applyBurningEventState({...burningEventState,enabled:false,mode:'NONE'},{announce:false,rerender:true});
  if(API_MODE&&!burningExpiryRefreshPending){burningExpiryRefreshPending=true;void refreshBurningEventState({forceFresh:true,rerender:true}).finally(()=>{burningExpiryRefreshPending=false})}
}
function startBurningCountdownWatch(){stopBurningCountdownWatch();syncBurningCountdownUi();if(burningEventIsActive()&&!document.hidden)burningCountdownTimer=setInterval(syncBurningCountdownUi,1000)}
function ensureBurningEventHudVisible(){
  const page=document.querySelector('.page');
  if(!page)return;
  page.querySelectorAll('.burning-event-strip').forEach(node=>node.remove());
  const existingHuds=[...page.querySelectorAll('.burning-event-hud')],existing=existingHuds.shift()||null;
  existingHuds.forEach(node=>node.remove());
  if(!burningEventIsActive()||runtimeCommandContext!=='buy'){existing?.remove();return;}
  const markup=burningEventHudMarkup();
  if(!markup)return;
  const holder=document.createElement('div');holder.innerHTML=markup;const next=holder.firstElementChild;if(!next)return;
  const header=page.querySelector(':scope > .top-hud'),mount=header||page;
  if(existing?.parentElement===mount)existing.replaceWith(next);
  else{
    existing?.remove();
    if(header)header.insertBefore(next,header.querySelector(':scope > .resource-rail')||header.lastElementChild);
    else page.prepend(next);
  }
}
window.ensureBurningEventHudVisible=ensureBurningEventHudVisible;
document.addEventListener('click',event=>{const trigger=event.target.closest?.('[data-burning-event-details]');if(!trigger)return;event.preventDefault();showBurningActivationNotice({manual:true})});
function syncBurningEventVisibleUi(){
  ensureBurningEventHudVisible();
  if(runtimeCommandContext!=='buy'||!document.querySelector('.page')||document.querySelector('#modal.show'))return;
  const y=window.scrollY;renderShell('buy');requestAnimationFrame(()=>{window.scrollTo(0,y);ensureBurningEventHudVisible()});
}
function applyBurningEventState(next={},options={}){
  const before=burningEventFingerprint(burningEventState),currentUpdated=Date.parse(String(burningEventState.updatedAt||burningEventState.activatedAt||''))||0,incomingUpdated=Date.parse(String(next.updatedAt||next.activatedAt||''))||0;
  if(currentUpdated&&(!incomingUpdated||incomingUpdated<currentUpdated)){
    PACKS=PACKS.map(pack=>{const original=Math.max(0,Number(pack.originalPrice??pack.price)||0);return {...pack,originalPrice:original,price:original,burningDiscountPercent:0}});
    return false;
  }
  burningEventState={...burningEventState,...next};
  if(!burningEventIsActive(burningEventState))burningEventState={...burningEventState,enabled:false,mode:'NONE'};
  PACKS=PACKS.map(pack=>{const original=Math.max(0,Number(pack.originalPrice??pack.price)||0);return {...pack,originalPrice:original,price:original,burningDiscountPercent:0}});
  const mode=burningMode(),normalActive=burningEventState.enabled===true&&mode==='BURNING',hyperActive=burningEventState.enabled===true&&mode==='HYPER';
  document.documentElement.classList.toggle('burning-event-active',normalActive);
  document.documentElement.classList.toggle('hyper-burning-event-active',hyperActive);
  document.documentElement.classList.toggle('miracle-burning-event-active',burningEventState.enabled===true&&mode==='MIRACLE');
  const changed=before!==burningEventFingerprint(burningEventState);
  if(changed)queueMicrotask(()=>{renderLiveOperations();invalidateBattleViewConfig();clearApiCache('pvp/config');if(document.getElementById('battleEnergyCount'))void loadBattleEnergyOnly();if(document.getElementById('pvpEnergyCount'))void loadPvpEnergyOnly();});
  if(changed){clearApiCache('equipment/supply-box/config');clearApiCache('equipment/supply-box/config?fresh=1')}
  if(!burningEventIsActive()){stopBurningCountdownWatch();const notice=document.getElementById('burningActivationNotice');if(notice){try{notice.__burningCleanup?.()}catch(_){}notice.remove()}document.documentElement.classList.remove('burning-notice-open','burning-event-active','hyper-burning-event-active','miracle-burning-event-active');document.body.classList.remove('burning-notice-open');document.querySelectorAll('.burning-event-strip,#burningEventHud').forEach(node=>node.remove());if(changed&&options.rerender===true)queueMicrotask(syncBurningEventVisibleUi);return changed;}
  startBurningCountdownWatch();
  queueMicrotask(ensureBurningEventHudVisible);
  const activationToken=String(burningEventState.activatedAt||burningEventState.updatedAt||'').replace(/[^0-9TZ:+.-]/g,'').slice(0,48);
  const key=`cnine:burning-announced-v1871:${mode}:${Number(burningEventState.generation||0)}:${activationToken}`;
  if(options.announce!==false&&runtimeCommandContext==='buy'&&Number(burningEventState.generation||0)>0&&!localStorage.getItem(key)){
    localStorage.setItem(key,'1');
    setTimeout(()=>{if(burningEventIsActive())showBurningActivationNotice()},300);
  }
  if(changed&&options.rerender===true)queueMicrotask(syncBurningEventVisibleUi);
  return changed;
}
function showBurningActivationNotice({manual=false}={}){
  if(!burningEventIsActive()||runtimeCommandContext!=='buy')return;
  if(burningMode()==='EXTREME')return window.CNineExtremeBurning?.show({state:burningEventState,now:burningClientNow});
  if(burningMode()==='MIRACLE'&&window.CNineMiracleBurning)return window.CNineMiracleBurning.show({state:burningEventState,remainingText:burningRemainingText,manual});
  const previous=document.getElementById('burningActivationNotice');
  if(previous){try{previous.__burningCleanup?.()}catch(_){}previous.remove()}
  const hyper=burningMode()==='HYPER',{pve,pvp,minutes,coins}=burningEventNumbers();
  const modeLabel=hyper?'HYPER BURNING':'BURNING',protocol=hyper?'OVERDRIVE PROTOCOL':'COMBAT ACCELERATION';
  const headline=hyper?'하이퍼 드라이브 전면 개방':'전장 가속 프로토콜 발동';
  const el=document.createElement('div');el.id='burningActivationNotice';el.className=`burning-activation-notice burning-command-notice ${hyper?'is-hyper':'is-burning'}${manual?' is-manual':''}`;
  let embedded=false;
  try{embedded=window.self!==window.top}catch(_){embedded=true}
  const mobileViewport=window.matchMedia?.('(max-width:820px)')?.matches===true||/Android|iPhone|iPad|iPod/i.test(String(navigator.userAgent||''));
  const startLabel=embedded&&mobileViewport?'전체화면으로 시작':'확인';
  const supportingCopy=escapeHtml(String(burningEventState.title||`${modeLabel} 이벤트가 시작되었습니다`).replaceAll('\uC528\uCF13\uBAAC','리버스콜'));
  el.innerHTML=`<article class="burning-briefing-panel" role="dialog" aria-modal="true" aria-labelledby="burningNoticeTitle" aria-describedby="burningNoticeCopy" tabindex="-1"><div class="burning-briefing-art" aria-hidden="true"></div><div class="burning-briefing-grid" aria-hidden="true"></div><button type="button" class="burning-briefing-close" data-burning-close aria-label="버닝 이벤트 안내 닫기">×</button><header class="burning-briefing-header"><span class="burning-briefing-kicker"><i>LIVE EVENT</i><b>${modeLabel}</b></span><small>${protocol}</small><h2 id="burningNoticeTitle">${headline}</h2><p id="burningNoticeCopy">${supportingCopy}</p></header><section class="burning-briefing-stats" aria-label="이벤트 효과"><article><small>COIN REWARD</small><b>×${burningMultiplierText(coins)}</b><span>전투 코인 보상</span></article><article><small>PVE ENERGY</small><b>${pve}<i>회</i></b><span>최대 행동력</span></article><article><small>RANKED PVP</small><b>기존 유지</b><span>횟수·충전 보너스 제외</span></article><article><small>RECHARGE</small><b>${minutes}<i>분</i></b><span>PVE 행동력 충전 주기</span></article></section><footer class="burning-briefing-footer"><span><small>EVENT STATUS</small><b data-burning-countdown>${escapeHtml(burningRemainingText())}</b></span><button type="button" class="burning-briefing-primary">${startLabel}<i aria-hidden="true">›</i></button></footer></article>`;
  const root=document.documentElement;
  const previousFocus=document.activeElement;
  const syncViewport=()=>{
    const viewport=window.visualViewport;
    const width=Math.max(1,Math.round(viewport?.width||window.innerWidth||document.documentElement.clientWidth||1));
    const height=Math.max(1,Math.round(viewport?.height||window.innerHeight||document.documentElement.clientHeight||1));
    el.style.setProperty('--burning-vv-left',`${Math.round(viewport?.offsetLeft||0)}px`);
    el.style.setProperty('--burning-vv-top',`${Math.round(viewport?.offsetTop||0)}px`);
    el.style.setProperty('--burning-vv-width',`${width}px`);
    el.style.setProperty('--burning-vv-height',`${height}px`);
  };
  const onKeydown=event=>{if(event.key==='Escape')close()};
  const unlock=()=>{root.classList.remove('burning-notice-open');document.body.classList.remove('burning-notice-open');window.visualViewport?.removeEventListener('resize',syncViewport);window.visualViewport?.removeEventListener('scroll',syncViewport);window.removeEventListener('orientationchange',syncViewport);document.removeEventListener('keydown',onKeydown)};
  const close=()=>{if(!el.isConnected){unlock();return}el.classList.remove('show');unlock();setTimeout(()=>{el.remove();if(previousFocus?.isConnected)previousFocus.focus?.({preventScroll:true})},260)};
  el.__burningCleanup=unlock;
  syncViewport();root.classList.add('burning-notice-open');document.body.classList.add('burning-notice-open');
  window.visualViewport?.addEventListener('resize',syncViewport,{passive:true});
  window.visualViewport?.addEventListener('scroll',syncViewport,{passive:true});
  window.addEventListener('orientationchange',syncViewport,{passive:true});
  document.addEventListener('keydown',onKeydown);
  document.body.appendChild(el);requestAnimationFrame(()=>{el.classList.add('show');el.querySelector('.burning-briefing-panel')?.focus?.({preventScroll:true})});
  el.querySelector('[data-burning-close]').onclick=close;
  el.addEventListener('click',event=>{if(event.target===el)close()});
  el.querySelector('.burning-briefing-primary').onclick=async()=>{
    if(embedded&&mobileViewport){
      const url='https://cnine-card.pages.dev/';
      try{window.top.location.href=url;return}catch(_){}
      try{const opened=window.open(url,'_top');if(opened)return}catch(_){}
    }
    if(mobileViewport&&!document.fullscreenElement){
      const target=document.documentElement;
      try{await (target.requestFullscreen?.({navigationUI:'hide'})||target.webkitRequestFullscreen?.())}catch(_){}
    }
    close();
  };
}
function stopBurningEventWatch(){if(burningEventWatchTimer){clearTimeout(burningEventWatchTimer);burningEventWatchTimer=null}}
function pollJitter(delay,ratio=.2){const base=Math.max(1000,Number(delay)||1000),spread=base*Math.max(0,Math.min(.5,Number(ratio)||0));return Math.round(base-spread+Math.random()*spread*2)}
function scheduleBurningEventWatch(delay=burningEventIsActive()?15000:30000){
  stopBurningEventWatch();
  if(!API_MODE||!loadUser()||document.hidden)return;
  burningEventWatchTimer=setTimeout(async()=>{await refreshBurningEventState({rerender:true});scheduleBurningEventWatch()},pollJitter(Math.max(10000,Number(delay)||15000)));
}
async function refreshBurningEventState({forceFresh=false,rerender=true}={}){
  if(!API_MODE)return false;
  const now=Date.now();if(!forceFresh&&now-burningEventLastRefreshAt<2500)return false;
  if(burningEventRefreshPromise)return burningEventRefreshPromise;
  burningEventLastRefreshAt=now;
  burningEventRefreshPromise=(async()=>{
    try{
      const path=forceFresh?'burning-event/status?fresh=1':'burning-event/status';
      const d=await apiRequest(path,{}, {ttl:0,timeoutMs:12000}),next=d.burningEvent||{};
      syncBurningServerClock(d.serverNow);
      const changed=applyBurningEventState(next,{rerender});
      if(changed)try{writeStartupSnapshot({burningEvent:next})}catch(_){}
      return changed;
    }catch(error){console.warn('버닝 상태 갱신 실패:',error);return false}
    finally{burningEventRefreshPromise=null}
  })();
  return burningEventRefreshPromise;
}

function migrateLegacyUser() {
  if (localStorage.getItem(STORAGE_KEY)) return;
  for (const key of LEGACY_STORAGE_KEYS) {
    const value = localStorage.getItem(key);
    if (value) { localStorage.setItem(STORAGE_KEY, value); return; }
  }
}

async function legacyStaticInit() {
  migrateLegacyUser();
  renderLoading();
  try {
    const response = await fetch('data/cards.json', { cache: 'no-store' });
    if (!response.ok) throw new Error('cards.json load failed');
    cards = (await response.json()).map(normalizeClientCard);
  } catch (error) {
    console.error(error);
    cards = [];
  }
  setTimeout(() => loadUser() ? renderShell('buy') : renderLogin(), 350);
}

function renderLoading() {
  app.innerHTML = `<div class="loading-screen"><div class="loading-orbit"></div>${responsiveLogoImage('loading-logo')}<strong>리버스콜 카드뽑기</strong><div class="loading-bar"><i></i></div></div>`;
}

function generateKey() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const part = () => Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `CN-${part()}-${part()}-${part()}`;
}

const HIGH_ENHANCEMENT_LOCAL_VERSION=4;
const MA_HIGH_ENHANCEMENT_FALLBACK={enabled:true,steps:[{cost:1,duplicateCards:0,rate:85,retirementShardRefund:3000},{cost:3,duplicateCards:0,rate:50,retirementShardRefund:4000},{cost:5,duplicateCards:0,rate:25,retirementShardRefund:5000}]};
const LIMITED_HIGH_ENHANCEMENT_FALLBACK={enabled:true,steps:[{cost:5,duplicateCards:0,rate:50,retirementShardRefund:3000},{cost:10,duplicateCards:0,rate:30,retirementShardRefund:4000},{cost:15,duplicateCards:0,rate:20,retirementShardRefund:5000}]};
// V1802/V1940: FUR / ZENITH / SUPERSTAR +11~+13. SUPERSTAR는 ZENITH 설정을 공유한다.
const FUR_HIGH_ENHANCEMENT_FALLBACK={enabled:false,steps:[{cost:100,duplicateCards:1,rate:35,pityThreshold:3,uniqueBoostPercent:30,retirementShardRefund:6000},{cost:150,duplicateCards:1,rate:25,pityThreshold:4,uniqueBoostPercent:60,retirementShardRefund:8000},{cost:200,duplicateCards:1,rate:15,pityThreshold:6,uniqueBoostPercent:100,retirementShardRefund:10000}]};
const ZENITH_HIGH_ENHANCEMENT_FALLBACK={enabled:false,steps:[{cost:2800,duplicateCards:0,rate:35,pityThreshold:3,uniqueBoostPercent:20,retirementShardRefund:6000},{cost:3400,duplicateCards:0,rate:25,pityThreshold:4,uniqueBoostPercent:40,retirementShardRefund:8000},{cost:4100,duplicateCards:0,rate:15,pityThreshold:6,uniqueBoostPercent:60,retirementShardRefund:10000}]};
const HIGH_BREAKTHROUGH_GRADES=['MA','LIMITED','FUR','ZENITH','SUPERSTAR'];
const FUR_EXTENDED_COSTS=[{cost:20000,duplicateCards:5,rate:15,pityThreshold:10},{cost:30000,duplicateCards:8,rate:10,pityThreshold:20}];
function furClientHighConfig(raw){
  const base=raw||FUR_HIGH_ENHANCEMENT_FALLBACK;
  return {...base,extendedEnabled:base.extendedEnabled===true,steps:[...(base.steps||FUR_HIGH_ENHANCEMENT_FALLBACK.steps).slice(0,3),...FUR_EXTENDED_COSTS.map((defaults,i)=>({...defaults,powerBonusPercent:null,uniqueBoostPercent:null,retirementShardRefund:null,...base.steps?.[i+3]}))]};
}
function furClientExtendedAvailable(config,level){
  return level<13||(config?.extendedEnabled===true&&config.steps?.length===5&&config.steps.slice(3).every(step=>Number.isFinite(step.powerBonusPercent)&&step.powerBonusPercent>0&&Number.isFinite(step.uniqueBoostPercent)&&step.uniqueBoostPercent>=0&&Number.isInteger(step.retirementShardRefund)&&step.retirementShardRefund>0));
}
// 2026-10-02: approved historical +14/+15 designs use verified transparent overlays.
//
//  ⚠️ 프레임 PNG(1024x1536, RGBA, 사진창 투명)를 assets/ui/card-frames/ 에 넣은 뒤
//     아래 경로만 채우면 즉시 적용됩니다. 빈 문자열이면 이미지 없이 오라 효과만 나갑니다.
//     (없는 파일을 가리키면 카드에 엑스박스가 뜨므로 비워둔 채로 둡니다)
const TIER_FRAME_ASSETS={
  FUR:{
    11:'assets/ui/card-frames/fur-tier-frame-11.png',
    12:'assets/ui/card-frames/fur-tier-frame-12.png',
    13:'assets/ui/card-frames/fur-tier-frame-13.png',
    14:'assets/ui/card-frames/fur-tier-frame-14-v20261002.png',
    15:'assets/ui/card-frames/fur-tier-frame-15-v20261002.png'
  },
  ZENITH:{11:'',12:'',13:''},
  SUPERSTAR:{11:'',12:'',13:''}
};
const TIER_RANK_LABELS={11:'MASTER',12:'GRAND',13:'TRANSCEND',14:'14강',15:'15강'};
const TIER_FRAME_GRADES=['FUR','ZENITH','SUPERSTAR'];
function tierFrameLevel(grade,level){
  const key=String(grade||'').trim().toUpperCase(),value=Number(level);
  if(!TIER_FRAME_GRADES.includes(key)||!Number.isFinite(value)||value<11)return 0;
  return Math.min(key==='FUR'?15:13,Math.floor(value));
}
function tierFrameSource(grade,level){
  const key=String(grade||'').trim().toUpperCase();
  return String(TIER_FRAME_ASSETS[key]?.[tierFrameLevel(key,level)]||'').trim();
}
const HIGH_BREAKTHROUGH_BONUS_FALLBACK={FUR:[1400,1900,2500],ZENITH:[709,973,1275]};
// V1802-fix: 서버가 폴링 응답으로 내려주는 고급 강화 설정을 저장값에 반영한다.
// 이게 없으면 전체 프로필을 다시 받은 계정만 11강이 열려서 유저마다 화면이 달라진다.
function applyHighBreakthroughConfig(incoming){
  if(!incoming||typeof incoming!=='object')return false;
  const user=loadUser();if(!user)return false;
  let changed=false;
  for(const [grade,key] of [['FUR','furHighBreakthrough'],['ZENITH','zenithHighBreakthrough']]){
    const next=incoming[grade];
    if(!next||typeof next!=='object')continue;
    if(JSON.stringify(user[key]||null)===JSON.stringify(next))continue;
    user[key]=next;changed=true;
  }
  if(!changed)return false;
  saveUser(user);
  // 카드 상세가 열려 있으면 즉시 다시 그려 "준비 중" 문구가 남지 않게 한다.
  try{
    const open=document.getElementById('breakthroughBtn')?.dataset.breakthroughCard
      ||document.querySelector('.card-profile-modal .card-profile-v2')?.dataset.cardId;
    if(open&&document.getElementById('modal')?.classList.contains('show'))showDetail(String(open),'info');
  }catch(_){}
  return true;
}
function highBreakthroughConfigForGrade(user,grade){
  const key=String(grade||'').trim().toUpperCase();
  if(key==='LIMITED')return user?.limitedHighBreakthrough||LIMITED_HIGH_ENHANCEMENT_FALLBACK;
  if(key==='MA')return user?.maHighBreakthrough||MA_HIGH_ENHANCEMENT_FALLBACK;
  if(key==='FUR')return furClientHighConfig(user?.furHighBreakthrough);
  if(key==='ZENITH')return user?.zenithHighBreakthrough||ZENITH_HIGH_ENHANCEMENT_FALLBACK;
  if(key==='SUPERSTAR')return user?.zenithHighBreakthrough||ZENITH_HIGH_ENHANCEMENT_FALLBACK;
  return null;
}
// FUR/ZENITH/SUPERSTAR 는 11강부터 전용 표를 쓴다. SUPERSTAR는 ZENITH 표를 항상 공유한다.
function clientBreakthroughBonusPercent(grade,lv,settings){
  const key=String(grade||'').trim().toUpperCase(),sharedKey=key==='SUPERSTAR'?'ZENITH':key,table=settings?.highBreakthroughBonus?.[sharedKey]||HIGH_BREAKTHROUGH_BONUS_FALLBACK[sharedKey];
  if(lv>=11&&Array.isArray(table)){const value=Number(table[Math.min(table.length-1,lv-11)]);if(Number.isFinite(value)&&value>0)return value}
  return Number(settings?.breakthroughBonus?.[lv]||0);
}
function loadUser() {
  try {
    const user = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!user) return null;
    user.coin ??= TEST_COIN;
    user.owned ??= [];
    user.history ??= [];
    user.attendance ??= { lastClaimDate: null, totalDays: 0 };
    user.cardShards ??= 0;
    user.magicCrystals ??= 0;
    user.breakthroughs ??= {};
    user.quantities ??= {};
    if(Number(user.highEnhancementConfigVersion||0)<HIGH_ENHANCEMENT_LOCAL_VERSION){user.maHighBreakthrough||=JSON.parse(JSON.stringify(MA_HIGH_ENHANCEMENT_FALLBACK));user.limitedHighBreakthrough=JSON.parse(JSON.stringify(LIMITED_HIGH_ENHANCEMENT_FALLBACK));user.furHighBreakthrough=JSON.parse(JSON.stringify(FUR_HIGH_ENHANCEMENT_FALLBACK));user.zenithHighBreakthrough=JSON.parse(JSON.stringify(ZENITH_HIGH_ENHANCEMENT_FALLBACK));user.highEnhancementConfigVersion=HIGH_ENHANCEMENT_LOCAL_VERSION;saveUser(user)}
    if (!user.testCoinGrantedV13) {
      user.coin = Math.max(user.coin, TEST_COIN);
      user.testCoinGrantedV13 = true;
      saveUser(user);
    }
    return user;
  } catch { return null; }
}
function saveUser(user, detail) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
  // PERF-0919: detail.source 로 뽑기 저장을 구분한다. 돼지코인 HUD 는 뽑기 뒤에는 잔액을 강제로 다시 읽지 않는다.
  try { window.dispatchEvent(new CustomEvent('cnine:player-updated', detail ? { detail } : undefined)); } catch (_) {}
}
function ownedIds(user) { return new Set((user?.owned || []).map(id=>String(id))); }
function normalizeClientCard(card={}){return {...card,id:String(card.id??card.card_id??''),grade:String(card.grade||card.rarity||'C').toUpperCase(),focusX:Number(card.focusX??card.focus_x??50),focusY:Number(card.focusY??card.focus_y??50)};}
function collectionSurfaceCardHidden(card,user=loadUser()){
  const policy=globalThis.CNineCardVisibilityV1908;
  if(typeof policy?.isHidden==='function')return policy.isHidden(card,user);
  return String(user?.nickname||'').normalize('NFC').replace(/\u00a0/g,' ').trim()==='조은';
}
function collectionSurfaceCards(list=cards,user=loadUser()){
  const rows=Array.isArray(list)?list:[];
  const policy=globalThis.CNineCardVisibilityV1908;
  if(typeof policy?.filterCollectionCards==='function')return policy.filterCollectionCards(rows,user);
  return String(user?.nickname||'').normalize('NFC').replace(/\u00a0/g,' ').trim()==='조은'?[]:rows;
}
function deckGradeCount(deckIds=[],grade=''){const wanted=String(grade||'').toUpperCase();return (Array.isArray(deckIds)?deckIds:[]).reduce((count,id)=>{const card=cards.find(item=>String(item.id)===String(id));return count+(String(card?.grade||card?.rarity||'').toUpperCase()===wanted?1:0)},0)}
function normalizeDeckRules(value={}){
  const rawLimits=value?.gradeLimits||value?.grade_limits||{};
  const gradeLimits={...DEFAULT_DECK_GRADE_LIMITS};
  Object.entries(rawLimits).forEach(([grade,limit])=>{const key=String(grade||'').toUpperCase(),numeric=Number(limit);if(key&&Number.isFinite(numeric)&&numeric>=0)gradeLimits[key]=numeric});
  // 이전 서버/로컬 캐시의 설정으로 슈퍼스타 1장 제한을 풀 수 없다.
  gradeLimits.SUPERSTAR=SUPERSTAR_DECK_LIMIT;
  gradeLimits.ICON=ICON_DECK_LIMIT;
  const rawPenalties=value?.healerPenalties||value?.healerDuplicatePenalty||value?.healer_penalties||DEFAULT_HEALER_PENALTIES;
  const healerPenalties={...DEFAULT_HEALER_PENALTIES};
  Object.entries(rawPenalties||{}).forEach(([count,reduction])=>{const amount=Math.max(0,Math.min(100,Number(reduction)||0));if(Number(count)>=2&&amount)healerPenalties[Number(count)]=amount});
  const rawFormation=value?.formation||{};
  const formation={front:Math.max(0,Number(rawFormation.front??rawFormation.frontSlots??2)),back:Math.max(0,Number(rawFormation.back??rawFormation.backSlots??3)),slots:Array.isArray(rawFormation.slots)?rawFormation.slots:['FRONT','FRONT','BACK','BACK','BACK']};
  return {scope:value?.scope||'PVE',minimumGrade:value?.scope==='PVP'?'FUR':null,deckSize:Math.max(1,Number(value?.deckSize||value?.deck_size||5)),gradeLimits,healerPenalties,formation,healerIndomitableDisabledAt:Math.max(2,Number(value?.healerIndomitableDisabledAt||value?.healer_indomitable_disabled_at||2))};
}
function deckGradeLimitViolation(deckIds=[],rules={}){
  const normalized=normalizeDeckRules(rules);
  if(normalized.scope==='PVP'){const blocked=deckIds.filter(id=>id&&!pvpCardGradeAllowed(cards.find(card=>String(card.id)===String(id))));if(blocked.length)return {grade:'FUR',count:blocked.length,limit:0,minimum:true};}
  for(const [grade,limit] of Object.entries(normalized.gradeLimits)){const count=deckGradeCount(deckIds,grade);if(count>limit)return {grade,count,limit};}
  return null;
}
function deckGradeRuleLabel(grade){return ({PRESTIGE:'PRESTIGE',FUR:'FUR',ZENITH:'ZENITH'})[String(grade||'').toUpperCase()]||String(grade||'').toUpperCase()}
function deckGradeRuleSummaryHtml(deckIds=[],rules={},className=''){
  const normalized=normalizeDeckRules(rules),items=Object.entries(normalized.gradeLimits).filter(([grade])=>normalized.scope!=='PVP'||PVP_ALLOWED_GRADES.includes(grade)).map(([grade,limit])=>{const count=deckGradeCount(deckIds,grade),blocked=count>limit,full=count===limit;return `<span class="${blocked?'blocked':full?'full':''}"><b>${deckGradeRuleLabel(grade)}</b><em>${count} / ${limit}</em></span>`}).join('');
  return `<div class="deck-grade-rule-summary ${className}" aria-label="등급별 편성 제한">${items}</div>`;
}
async function refreshCardCatalogForCurrentViewer(){
  if(!API_MODE||!API_TOKEN)return false;
  try{clearApiCache('cards');const data=await apiRequest('cards',{}, {ttl:0,timeoutMs:10000});if(!Array.isArray(data?.cards))return false;cards=data.cards.map(normalizeClientCard);writeStartupSnapshot({cards:data.cards});viewerCatalogWasRefreshed=true;return true}catch(error){console.warn('로그인 후 카드 고유 능력 카탈로그 갱신 실패:',error);return false}
}
function resetUniqueAdvancementFeatureState(){return globalThis.CNineCardUniqueAdvancementV1937?.resetFeatureStatus?.()||null}
async function syncUniqueAdvancementFeatureState(){
  const advancementUi=globalThis.CNineCardUniqueAdvancementV1937;
  if(typeof advancementUi?.syncFeatureStatus!=='function')return false;
  if(!API_MODE||!API_TOKEN||!loadUser()){advancementUi.resetFeatureStatus?.();return false}
  const status=await advancementUi.syncFeatureStatus(apiRequest);
  return status?.ready===true&&status?.enabledForUser===true;
}
function mergeClientCards(incoming=[]){for(const raw of incoming||[]){const card=normalizeClientCard(raw?.card||raw);if(!card.id)continue;const index=cards.findIndex(x=>String(x.id)===card.id);if(index>=0)cards[index]={...cards[index],...card};else cards.push(card);}}
function progress(user) { return cards.length ? Math.round((ownedIds(user).size / cards.length) * 1000) / 10 : 0; }
function escapeHtml(value = '') { return String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;'); }

// ===== V1950 / V2031 행정부 감옥 =====
const PRISON_DEFAULT_HIT_COOLDOWN_SECONDS=60;
const PRISON_MAX_RELEASE_PRICE=5_000_000_000_000;
const prisonUiState={incarcerated:false,reason:'',jailedAt:null,jailedUntil:null,jailedByNickname:null,remainingSeconds:0,inmates:[],messages:[],recentHits:[],recentContributions:[],prisonCommunity:{hitCooldownSeconds:PRISON_DEFAULT_HIT_COOLDOWN_SECONDS,donationsRefundable:false},access:{canSetReleasePrice:false},viewer:null,selectedInmateId:0,loaded:false,serverOffsetMs:0};
let prisonPollTimer=null,prisonCountdownTimer=null,prisonHitResetTimer=null,prisonRoomBusy=false,prisonChatBusy=false,prisonCommunityBusy=false;
function prisonTimestampMs(value){if(!value)return 0;const raw=String(value),normalized=raw.includes('T')?raw:raw.replace(' ','T')+'Z',parsed=Date.parse(normalized);return Number.isFinite(parsed)?parsed:0}
function applyPrisonStatus(prison={},room={}){
  if(prison.facility==='CLAN_CAMP')prison={incarcerated:false};
  if(room.serverNow){const serverTime=Date.parse(String(room.serverNow));if(Number.isFinite(serverTime))prisonUiState.serverOffsetMs=serverTime-Date.now()}
  prisonUiState.incarcerated=prison?.incarcerated===true;
  prisonUiState.facility=prison?.facility||'PRISON';
  prisonUiState.reason=String(prison?.reason||'');
  prisonUiState.jailedAt=prison?.jailedAt||null;
  prisonUiState.jailedUntil=prison?.jailedUntil||null;
  prisonUiState.jailedByNickname=prison?.jailedByNickname||null;
  prisonUiState.remainingSeconds=Math.max(0,Number(prison?.remainingSeconds||0));
  if(Array.isArray(room.inmates))prisonUiState.inmates=room.inmates;
  if(Array.isArray(room.messages))prisonUiState.messages=room.messages;
  if(Array.isArray(room.recentHits))prisonUiState.recentHits=room.recentHits;
  if(Array.isArray(room.recentContributions))prisonUiState.recentContributions=room.recentContributions;
  if(room.prisonCommunity)prisonUiState.prisonCommunity={...prisonUiState.prisonCommunity,...room.prisonCommunity};
  if(room.access)prisonUiState.access={...prisonUiState.access,...room.access};
  if(Object.prototype.hasOwnProperty.call(room,'hunger'))prisonUiState.hunger=room.hunger;
  if(room.hungerRules)prisonUiState.hungerRules=room.hungerRules;
  if(Object.prototype.hasOwnProperty.call(room,'canSendMeal'))prisonUiState.canSendMeal=room.canSendMeal;
  if(!prisonUiState.incarcerated||prisonUiState.facility!=='PRISON')prisonUiState.hunger=null;
  if(room.viewer){prisonUiState.viewer=room.viewer;const local=loadUser();if(local)saveUser(mergeApiUserSummary(room.viewer,local))}
  const ownId=Number(loadUser()?.serverUserId||0),selectedStillExists=prisonUiState.inmates.some(inmate=>Number(inmate.userId)===Number(prisonUiState.selectedInmateId));
  if(!selectedStillExists)prisonUiState.selectedInmateId=Number((prisonUiState.inmates.find(inmate=>Number(inmate.userId)===ownId)||prisonUiState.inmates[0])?.userId||0);
  if(room.inmates||room.messages)prisonUiState.loaded=true;
  document.body.classList.toggle('prison-locked',prisonUiState.incarcerated);
  return prisonUiState;
}
function isPrisonLocked(){return prisonUiState.incarcerated===true&&prisonTimestampMs(prisonUiState.jailedUntil)>Date.now()+prisonUiState.serverOffsetMs}
function prisonChatEnabled(){return isPrisonLocked()||prisonUiState.inmates.length>0}
function prisonRemainingSeconds(){const end=prisonTimestampMs(prisonUiState.jailedUntil);return end?Math.max(0,Math.ceil((end-(Date.now()+prisonUiState.serverOffsetMs))/1000)):0}
function prisonDurationLabel(seconds=prisonRemainingSeconds()){
  const total=Math.max(0,Math.floor(Number(seconds)||0)),hours=Math.floor(total/3600),minutes=Math.floor(total%3600/60),secs=total%60;
  return `${String(hours).padStart(2,'0')}:${String(minutes).padStart(2,'0')}:${String(secs).padStart(2,'0')}`;
}
function prisonTimeLabel(value){const ms=prisonTimestampMs(value);if(!ms)return '-';return new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(ms))}
function prisonCoin(value){
  const amount=Math.max(0,Math.floor(Number(value)||0));
  for(const [unit,label] of [[1e12,'조'],[1e8,'억'],[1e4,'만']])if(amount>=unit)return `${(Math.floor(amount/(unit/100))/100).toLocaleString('ko-KR',{maximumFractionDigits:2})}${label}`;
  return amount.toLocaleString('ko-KR');
}
function isOwnPrisonFund(inmate=selectedPrisonInmate()){
  const viewer=prisonUiState.viewer||loadUser()||{};
  return Number(viewer.id||viewer.serverUserId||loadUser()?.serverUserId||0)===Number(inmate?.userId||0);
}
function selectedPrisonInmate(){return prisonUiState.inmates.find(inmate=>Number(inmate.userId)===Number(prisonUiState.selectedInmateId))||prisonUiState.inmates[0]||null}
function prisonTitleBadgeHtml(person){return person?.title?.code==='SECRET_POLICE'?publicTitleBadgeHtml(person.title):''}
function prisonSceneInmate(user){
  const selected=selectedPrisonInmate();if(selected)return selected;
  if(isPrisonLocked())return {id:Number(user?.serverUserId||user?.id||0),nickname:String(user?.nickname||'수감자'),reason:prisonUiState.reason,jailedUntil:prisonUiState.jailedUntil,title:prisonUiState.viewer?.title||null};
  return null;
}
function prisonInmateRows(){
  if(!prisonUiState.inmates.length)return '<li class="prison-empty"><b>현재 수감자 없음</b><span>행정부 감방이 비어 있습니다.</span></li>';
  return prisonUiState.inmates.map(inmate=>`<li class="${Number(inmate.userId)===Number(prisonUiState.selectedInmateId)?'is-selected':''}"><button type="button" data-prison-inmate="${Number(inmate.userId||0)}"><span class="prison-inmate-index">#${String(Number(inmate.userId||0)).padStart(4,'0')}</span><span class="prison-inmate-copy"><b>${escapeHtml(inmate.nickname||'수감자')}</b>${prisonTitleBadgeHtml(inmate)}<small>${escapeHtml(inmate.reason||'운영 정책 위반')}</small></span><time>${escapeHtml(prisonTimeLabel(inmate.jailedUntil))} 석방</time></button></li>`).join('');
}
function prisonChatRows(){
  const myId=Number(loadUser()?.serverUserId||0);
  if(!prisonUiState.messages.length)return prisonChatEnabled()?'<div class="prison-chat-empty"><b>아직 채팅이 없습니다.</b><span>수감자와 방문객 모두 대화할 수 있습니다.</span></div>':'<div class="prison-chat-empty"><b>채팅 대기 중</b><span>수감자가 있을 때만 채팅이 열립니다.</span></div>';
  return prisonUiState.messages.map(message=>`<article class="prison-chat-message ${Number(message.userId)===myId?'is-mine':''}"><header><b>${escapeHtml(message.nickname||'알 수 없음')}</b>${prisonTitleBadgeHtml(message)}<em class="${message.senderWasIncarcerated?'is-inmate':'is-visitor'}">${message.senderWasIncarcerated?'수감자':'방문객'}</em><time>${escapeHtml(prisonTimeLabel(message.createdAt))}</time></header><p>${escapeHtml(message.body||'')}</p></article>`).join('');
}
function prisonBarsMarkup(){return `<div class="prison-bars" aria-hidden="true">${Array.from({length:11},()=>'<i></i>').join('')}<span></span><span></span></div>`}
function prisonCommunityPanelHtml(){
  const inmate=selectedPrisonInmate(),viewer=prisonUiState.viewer||loadUser()||{},canSet=prisonUiState.access?.canSetReleasePrice===true;
  if(!inmate)return `<section class="prison-community" id="prisonCommunityPanel"><div class="prison-community-empty"><small>RELEASE FUND</small><b>모금 대기 중</b><span>수감자가 들어오면 영치금 모금이 열립니다.</span></div></section>`;
  const price=Math.max(0,Number(inmate.releasePrice||0)),collected=Math.max(0,Number(inmate.collectedCoin||0)),remaining=Math.max(0,Number(inmate.remainingCoin||0)),progress=Math.max(0,Math.min(100,Number(inmate.progressPercent||0)));
  const viewerCoin=Math.max(0,Number(viewer.coin||0)),self=isOwnPrisonFund(inmate);
  const latestContribution=prisonUiState.recentContributions.find(row=>Number(row.inmateUserId)===Number(inmate.userId));
  return `<section class="prison-community" id="prisonCommunityPanel">
    <header><div><small>RELEASE FUND</small><h2>${escapeHtml(inmate.nickname||'수감자')} 영치금</h2></div><span>${price?`${progress.toFixed(progress%1?2:0)}%`:'설정 대기'}</span></header>
    <div class="prison-release-progress ${price?'is-open':'is-waiting'}"><div><span>모금액 <b title="${collected.toLocaleString('ko-KR')}코인">${prisonCoin(collected)}</b></span><span>석방금 <b title="${price.toLocaleString('ko-KR')}코인">${price?prisonCoin(price):'OWNER 설정 대기'}</b></span></div><i><em style="width:${progress}%"></em></i><p>${price?`남은 금액 <span title="${remaining.toLocaleString('ko-KR')}코인">${prisonCoin(remaining)}코인</span> · ${Number(inmate.contributionCount||0).toLocaleString()}회 참여`:'석방금이 설정되면 다른 유저가 코인을 보탤 수 있습니다.'}</p></div>
    ${self?'<p class="prison-latest-fund">본인의 영치금은 직접 납부할 수 없습니다.<br>다른 유저의 모금 참여로 석방될 수 있습니다.</p>':price?`<div class="prison-fund-form"><label><span>영치금 납부</span><input id="prisonFundAmount" type="number" min="1" max="${remaining}" step="1" inputmode="numeric" placeholder="보유 ${prisonCoin(viewerCoin)}"></label><div class="prison-fund-presets"><button type="button" data-prison-fund-preset="10000">1만</button><button type="button" data-prison-fund-preset="1000000">100만</button><button type="button" data-prison-fund-preset="MAX">가능 전액</button></div><button type="button" class="prison-fund-submit" data-prison-fund ${remaining<1||viewerCoin<1||prisonCommunityBusy?'disabled':''}>모금 참여</button><small>납부 즉시 차감되며 반환되지 않습니다.</small></div>`:''}
    ${canSet?`<div class="prison-owner-price"><label><span>OWNER 석방금 설정</span><input id="prisonReleasePriceInput" type="number" min="0" max="${PRISON_MAX_RELEASE_PRICE}" step="1" inputmode="numeric" value="${price}" aria-label="석방금"></label><button type="button" data-prison-price ${prisonCommunityBusy?'disabled':''}>${price?'변경':'설정'}</button><small>최대 5조 코인 · 0코인은 모금 비활성화입니다.</small></div>`:''}
    ${latestContribution?`<p class="prison-latest-fund"><b>${escapeHtml(latestContribution.contributorNickname)}</b>님이 ${prisonCoin(latestContribution.amount)}코인을 보탰습니다.</p>`:''}
  </section>`;
}
function prisonHitPanelHtml(){
  const inmate=selectedPrisonInmate(),viewer=prisonUiState.viewer||loadUser()||{};
  if(!inmate)return '<section class="prison-hit-panel" id="prisonHitPanel" hidden></section>';
  const self=Number(viewer.id||viewer.serverUserId||loadUser()?.serverUserId||0)===Number(inmate.userId),cooldown=Math.max(0,Number(inmate.hitCooldownRemainingSeconds||0));
  const latestHit=prisonUiState.recentHits.find(row=>Number(row.inmateUserId)===Number(inmate.userId));
  return `<section class="prison-hit-panel" id="prisonHitPanel" aria-label="${escapeHtml(inmate.nickname||'수감자')} 면회 행동"><div class="prison-hit-copy"><small>CELL INTERACTION</small><h2>${escapeHtml(inmate.nickname||'수감자')} <span>면회 행동</span></h2><p id="prisonHitToast">${latestHit?`${escapeHtml(latestHit.hitterNickname)} → ${escapeHtml(inmate.nickname)}`:'아직 맞은 기록이 없습니다.'}</p></div><div class="prison-hit-action"><button type="button" data-prison-hit ${self||cooldown>0||prisonCommunityBusy?'disabled':''}><b>${self?'본인은 때릴 수 없음':cooldown>0?`${cooldown}초 후 가능`:'한 대 때리기'}</b><span>${Number(inmate.hitCount||0).toLocaleString()}대 · 수감자별 ${Number(prisonUiState.prisonCommunity?.hitCooldownSeconds||PRISON_DEFAULT_HIT_COOLDOWN_SECONDS)}초 쿨타임</span></button></div></section>`;
}
function prisonView(user,locked=isPrisonLocked()){
  const scene=prisonSceneInmate(user),sceneName=scene?.nickname||'빈 감방',sceneUntil=scene?.jailedUntil||null,chatEnabled=prisonChatEnabled();
  return `<section class="prison-v1 prison-command-v2 prison-layout-v3 ${locked?'is-locked':'is-visitor'}" id="prisonView" aria-label="행정부 감옥">
    <div class="prison-atmosphere" aria-hidden="true"></div>
    <header class="prison-command-head"><div class="prison-authority"><img src="assets/ui/chief/general-insignia-v1.svg" alt=""><div><small>DETENTION COMMAND / 출입 통제</small><h1>행정부 감옥</h1><p>${locked?'철문이 닫혔습니다. 형기와 다음 식사 시간을 확인하세요.':'수감 현황 확인 · 사식 전달 · 공개 면회 통신'}</p></div></div><div class="prison-head-actions"><span class="prison-title-slot" id="prisonViewerTitle" aria-label="내 장착 칭호">${prisonTitleBadgeHtml(prisonUiState.viewer)}</span>${locked?'':`<button type="button" id="prisonExitBtn">← 로비로 돌아가기</button>`}<button type="button" id="prisonLogoutBtn" class="ghost">로그아웃</button></div></header>
    <div class="prison-layout">
      <section class="prison-chat"><header><div><small>PUBLIC CELL CHAT</small><h2>감옥 공개 채팅</h2></div><span>수감자·방문객 공용</span></header><div class="prison-chat-log" id="prisonChatLog" aria-live="polite">${prisonChatRows()}</div><form id="prisonChatForm"><input id="prisonChatInput" maxlength="200" autocomplete="off" placeholder="${chatEnabled?'메시지를 입력하세요 (최대 200자)':'수감자가 있을 때만 채팅할 수 있습니다.'}" ${chatEnabled?'':'disabled'}><button type="submit" ${chatEnabled?'':'disabled'}>전송</button></form></section>
      <div class="prison-cell-column"><section class="prison-cell-stage" aria-label="무장 경비가 지키는 감옥">
        <div class="prison-watch-status"><i></i> 무장 경비 배치 <span>외부 출입 통제</span></div>
        <div class="prison-nameplate"><small>${scene?'INMATE ACCOUNT':'CELL STATUS'}</small><strong id="prisonSceneName">${escapeHtml(sceneName)}</strong><span class="prison-title-slot" id="prisonSceneTitle">${prisonTitleBadgeHtml(scene)}</span><span id="prisonSceneUntil">${sceneUntil?`${escapeHtml(prisonTimeLabel(sceneUntil))} 석방`:'현재 수감자 없음'}</span></div>
        <img class="prison-character prison-character-realistic" id="prisonCharacter" src="assets/ui/prison/prisoner-guarded-hall-20261006.png" alt="쇠사슬 수갑을 찬 수감자" ${scene?'':'hidden'}>
        <div class="prison-impact-flash" id="prisonImpactFlash" aria-hidden="true"></div>
        <div class="prison-sentence ${locked?'':'visitor'}">
          <small>${locked?'REMAINING SENTENCE':'CURRENT OCCUPANCY'}</small>
          <strong id="prisonCountdown">${locked?prisonDurationLabel():`${prisonUiState.inmates.length}명 수감 중`}</strong>
          <p id="prisonReason">${locked?escapeHtml(prisonUiState.reason||'운영 정책 위반'):'감옥은 누구나 방문할 수 있습니다.'}</p>
        </div>
      </section>${window.PrisonHunger?.panel(scene,prisonUiState)||''}${prisonHitPanelHtml()}</div>
      <aside class="prison-side">
        <section class="prison-roster"><header><div><small>INMATE ROSTER</small><h2>수감자 명단</h2></div><b id="prisonInmateCount">${prisonUiState.inmates.length}</b></header><ul id="prisonInmateList">${prisonInmateRows()}</ul></section>
        ${prisonCommunityPanelHtml()}
      </aside>
    </div>
  </section>`;
}
function stopPrisonWatch(){window.ClanPrisonCamp?.stop();window.PrisonHunger?.stop();if(prisonPollTimer){clearTimeout(prisonPollTimer);prisonPollTimer=null}if(prisonCountdownTimer){clearInterval(prisonCountdownTimer);prisonCountdownTimer=null}if(prisonHitResetTimer){clearTimeout(prisonHitResetTimer);prisonHitResetTimer=null}}
function syncPrisonDom({forceChatBottom=false}={}){
  const focused=document.activeElement?.matches?.('#prisonFundAmount,#prisonReleasePriceInput')?document.activeElement:null,focusedState=focused?{id:focused.id,value:focused.value,start:focused.selectionStart,end:focused.selectionEnd}:null;
  const user=loadUser(),scene=prisonSceneInmate(user),locked=isPrisonLocked();
  const sceneName=document.getElementById('prisonSceneName'),sceneUntil=document.getElementById('prisonSceneUntil'),character=document.getElementById('prisonCharacter');
  if(sceneName)sceneName.textContent=scene?.nickname||'빈 감방';
  const sceneTitle=document.getElementById('prisonSceneTitle'),viewerTitle=document.getElementById('prisonViewerTitle');if(sceneTitle)sceneTitle.innerHTML=prisonTitleBadgeHtml(scene);if(viewerTitle)viewerTitle.innerHTML=prisonTitleBadgeHtml(prisonUiState.viewer);
  const sceneLabel=document.querySelector('.prison-nameplate>small');if(sceneLabel)sceneLabel.textContent=scene?'INMATE ACCOUNT':'CELL STATUS';
  if(sceneUntil)sceneUntil.textContent=scene?.jailedUntil?`${prisonTimeLabel(scene.jailedUntil)} 석방`:'현재 수감자 없음';
  if(character)character.hidden=!scene;
  const count=document.getElementById('prisonInmateCount'),list=document.getElementById('prisonInmateList');if(count)count.textContent=String(prisonUiState.inmates.length);if(list)list.innerHTML=prisonInmateRows();
  const hitPanel=document.getElementById('prisonHitPanel');if(hitPanel)hitPanel.outerHTML=prisonHitPanelHtml();
  const community=document.getElementById('prisonCommunityPanel');if(community)community.outerHTML=prisonCommunityPanelHtml();if(focusedState){const restored=document.getElementById(focusedState.id);if(restored){restored.value=focusedState.value;restored.focus({preventScroll:true});try{restored.setSelectionRange(focusedState.start,focusedState.end)}catch(_){}}}
  const log=document.getElementById('prisonChatLog');if(log){const nearBottom=log.scrollHeight-log.scrollTop-log.clientHeight<80;log.innerHTML=prisonChatRows();if(forceChatBottom||nearBottom)log.scrollTop=log.scrollHeight}
  const chatEnabled=prisonChatEnabled(),chatInput=document.getElementById('prisonChatInput'),chatButton=document.querySelector('#prisonChatForm button');if(chatInput){chatInput.disabled=!chatEnabled;chatInput.placeholder=chatEnabled?'메시지를 입력하세요 (최대 200자)':'수감자가 있을 때만 채팅할 수 있습니다.'}if(chatButton)chatButton.disabled=!chatEnabled||prisonChatBusy;
  const countdown=document.getElementById('prisonCountdown'),reason=document.getElementById('prisonReason');if(countdown)countdown.textContent=locked?prisonDurationLabel():`${prisonUiState.inmates.length}명 수감 중`;if(reason)reason.textContent=locked?(prisonUiState.reason||'운영 정책 위반'):'감옥은 누구나 방문할 수 있습니다.';
  window.PrisonHunger?.paint(prisonUiState);
}
function prisonRequestId(prefix){return `${prefix}:${globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`}`}
function playPrisonHitEffect(inmateUserId){
  if(Number(selectedPrisonInmate()?.userId)!==Number(inmateUserId))return;
  const character=document.getElementById('prisonCharacter'),flash=document.getElementById('prisonImpactFlash');if(!character||character.hidden)return;
  if(prisonHitResetTimer)clearTimeout(prisonHitResetTimer);character.classList.remove('is-hit');void character.offsetWidth;character.classList.add('is-hit');flash?.classList.add('is-active');
  prisonHitResetTimer=setTimeout(()=>{character.classList.remove('is-hit');flash?.classList.remove('is-active');prisonHitResetTimer=null},620);
}
async function setPrisonReleasePrice(){
  if(prisonCommunityBusy)return;const inmate=selectedPrisonInmate(),input=document.getElementById('prisonReleasePriceInput'),releasePrice=Number(input?.value);
  if(!inmate)return alert('수감자를 다시 선택해 주세요.');if(!Number.isSafeInteger(releasePrice)||releasePrice<0||releasePrice>PRISON_MAX_RELEASE_PRICE)return alert('석방금은 0~5조 코인 사이의 정수로 입력하세요.');
  if(!confirm(`${inmate.nickname}의 석방금을 ${releasePrice?`${prisonCoin(releasePrice)}코인`:'모금 비활성화'}으로 설정할까요?`))return;
  prisonCommunityBusy=true;syncPrisonDom();try{const data=await apiRequest('prison/release-price',{method:'POST',body:JSON.stringify({inmateUserId:Number(inmate.userId),releasePrice})});applyPrisonStatus(data.state?.prison||{},data.state||{});if(data.released)alert('설정 금액이 기존 모금액 이하라 즉시 석방되었습니다.');syncPrisonDom()}catch(error){alert(error.message||'석방금 설정에 실패했습니다.')}finally{prisonCommunityBusy=false;syncPrisonDom()}
}
async function contributePrisonFund(){
  if(prisonCommunityBusy)return;const inmate=selectedPrisonInmate(),input=document.getElementById('prisonFundAmount'),amount=Number(input?.value);
  if(inmate&&isOwnPrisonFund(inmate))return alert('본인의 영치금은 직접 납부할 수 없습니다.');
  if(!inmate)return alert('수감자를 다시 선택해 주세요.');if(!Number.isSafeInteger(amount)||amount<1)return alert('납부할 코인을 정수로 입력하세요.');if(amount>Number(inmate.remainingCoin||0))return alert(`남은 석방금은 ${prisonCoin(inmate.remainingCoin)}코인입니다.`);
  if(!confirm(`${inmate.nickname} 석방 모금에 ${prisonCoin(amount)}코인을 납부할까요?\n납부한 코인은 반환되지 않습니다.`))return;
  const wasLocked=isPrisonLocked();prisonCommunityBusy=true;syncPrisonDom();try{const data=await apiRequest('prison/fund',{method:'POST',body:JSON.stringify({inmateUserId:Number(inmate.userId),amount,requestId:prisonRequestId('PRISON_FUND')})});if(data.user){const local=loadUser();if(local)saveUser(mergeApiUserSummary(data.user,local))}applyPrisonStatus(data.state?.prison||{},data.state||{});if(data.released)alert(`${inmate.nickname}의 영치금 모금이 완료되어 석방되었습니다.`);if(wasLocked&&!isPrisonLocked()){stopPrisonWatch();renderShell('buy');return}syncPrisonDom()}catch(error){alert(error.message||'영치금 납부에 실패했습니다.')}finally{prisonCommunityBusy=false;if(document.getElementById('prisonView'))syncPrisonDom()}
}
async function hitPrisonInmate(){
  if(prisonCommunityBusy)return;const inmate=selectedPrisonInmate();if(!inmate)return alert('때릴 수감자를 다시 선택해 주세요.');
  prisonCommunityBusy=true;syncPrisonDom();try{const data=await apiRequest('prison/hit',{method:'POST',body:JSON.stringify({inmateUserId:Number(inmate.userId),requestId:prisonRequestId('PRISON_HIT')})});applyPrisonStatus(data.state?.prison||{},data.state||{});playPrisonHitEffect(inmate.userId);syncPrisonDom()}catch(error){alert(error.message||'때리기에 실패했습니다.')}finally{prisonCommunityBusy=false;syncPrisonDom()}
}
async function loadPrisonRoom(){
  if(prisonRoomBusy||!API_MODE||!API_TOKEN)return;
  prisonRoomBusy=true;const wasLocked=prisonUiState.incarcerated===true||Boolean(document.querySelector('[data-cnine-prison-lock="1"]'));
  try{
    const data=await apiRequest('prison/status',{}, {ttl:0,timeoutMs:10000,replaceInflight:true});
    applyPrisonStatus(data.prison||{},data);
    const nowLocked=isPrisonLocked();
    if(wasLocked&&!nowLocked){stopPrisonWatch();alert('형기가 종료되어 석방되었습니다.');renderShell('buy');return}
    if(nowLocked&&(!wasLocked||prisonUiState.facility==='CLAN_CAMP')){renderLockedPrison();return}
    syncPrisonDom();
  }catch(error){console.warn('감옥 상태 조회 실패:',error)}finally{prisonRoomBusy=false;if(document.getElementById('prisonView'))prisonPollTimer=setTimeout(loadPrisonRoom,5000)}
}
function startPrisonWatch(){
  stopPrisonWatch();
  prisonCountdownTimer=setInterval(()=>{const countdown=document.getElementById('prisonCountdown');if(countdown&&isPrisonLocked())countdown.textContent=prisonDurationLabel();for(const inmate of prisonUiState.inmates)inmate.hitCooldownRemainingSeconds=Math.max(0,Math.ceil((Number(inmate.nextHitAtMs||0)-Date.now())/1000));const hitButton=document.querySelector('[data-prison-hit]'),selected=selectedPrisonInmate(),self=Number(prisonUiState.viewer?.id||loadUser()?.serverUserId||0)===Number(selected?.userId||0),cooldown=Math.max(0,Number(selected?.hitCooldownRemainingSeconds||0));if(hitButton){hitButton.disabled=self||cooldown>0||prisonCommunityBusy;const label=hitButton.querySelector('b');if(label)label.textContent=self?'본인은 때릴 수 없음':cooldown>0?`${cooldown}초 후 가능`:'한 대 때리기'}if(prisonUiState.incarcerated&&prisonRemainingSeconds()<=0)void loadPrisonRoom()},1000);
  void loadPrisonRoom();
}
async function prisonLogout(){
  if(!confirm('로그아웃하시겠습니까?\n다시 접속하려면 개인키가 필요합니다.'))return;
  try{if(API_MODE&&API_TOKEN)await apiRequest('auth/logout',{method:'POST'},{allowEmpty:true})}catch(error){console.warn('감옥 로그아웃 요청 실패:',error)}
  finally{stopPrisonWatch();stopRuntimeCommandPoll();applyPrisonStatus({incarcerated:false});clearPlayerLogin();renderLogin()}
}
function bindPrisonView(){
  document.getElementById('prisonExitBtn')?.addEventListener('click',()=>renderShell('buy'));
  document.getElementById('prisonLogoutBtn')?.addEventListener('click',prisonLogout);
  const form=document.getElementById('prisonChatForm');if(form)form.onsubmit=async event=>{event.preventDefault();if(prisonChatBusy||!prisonChatEnabled())return;const input=document.getElementById('prisonChatInput'),body=String(input?.value||'').trim();if(!body)return;if(Array.from(body).length>200)return alert('채팅은 200자 이하로 입력하세요.');prisonChatBusy=true;const button=form.querySelector('button');if(button)button.disabled=true;try{const data=await apiRequest('prison/chat',{method:'POST',body:JSON.stringify({body})});if(input)input.value='';if(data.message)prisonUiState.messages.push(data.message);syncPrisonDom({forceChatBottom:true})}catch(error){alert(error.message||'채팅 전송에 실패했습니다.')}finally{prisonChatBusy=false;if(button)button.disabled=!prisonChatEnabled()}};
  const root=document.getElementById('prisonView');if(root)root.addEventListener('click',event=>{const inmateButton=event.target.closest?.('[data-prison-inmate]');if(inmateButton){prisonUiState.selectedInmateId=Number(inmateButton.dataset.prisonInmate||0);syncPrisonDom();return}const preset=event.target.closest?.('[data-prison-fund-preset]');if(preset){const inmate=selectedPrisonInmate(),viewerCoin=Number(prisonUiState.viewer?.coin||loadUser()?.coin||0),remaining=Number(inmate?.remainingCoin||0),raw=String(preset.dataset.prisonFundPreset||''),amount=raw==='MAX'?Math.min(viewerCoin,remaining):Math.min(Number(raw)||0,viewerCoin,remaining),input=document.getElementById('prisonFundAmount');if(input)input.value=String(Math.max(0,amount));return}if(event.target.closest?.('[data-prison-price]'))void setPrisonReleasePrice();else if(event.target.closest?.('[data-prison-fund]'))void contributePrisonFund();else if(event.target.closest?.('[data-prison-hit]'))void hitPrisonInmate()});
  const log=document.getElementById('prisonChatLog');if(log)log.scrollTop=log.scrollHeight;
  root?.addEventListener('click',event=>{if(event.target.closest?.('[data-prison-meal]'))void window.PrisonHunger?.send(selectedPrisonInmate(),prisonUiState)});
  startPrisonWatch();
  window.PrisonHunger?.bind(prisonUiState);
}
function renderLockedPrison(prison=null){
  window.PersonalHideout?.destroy();
  if(prison)applyPrisonStatus(prison);
  if(!isPrisonLocked())return renderShell('battle');
  const user=loadUser();if(!user)return renderLogin();
  // Background reads may return the same 423 while a camp game is in progress.
  // Keep its DOM, focus and input handlers until the account/facility/sentence changes.
  const lockKey=JSON.stringify([Number(user.serverUserId||user.id||0),prisonUiState.facility,prisonTimestampMs(prisonUiState.jailedAt),prisonTimestampMs(prisonUiState.jailedUntil)]);
  if(app.querySelector('[data-cnine-prison-lock="1"]')?.dataset.prisonLockKey===lockKey)return;
  stopPrisonWatch();
  try{invalidateRaidUiState({clearSelection:true,stopClaimRetry:true})}catch(_){}
  try{stopBattleEnergyTimer()}catch(_){}try{stopPvpEnergyTimer()}catch(_){}try{window.stopAuctionHouseView?.()}catch(_){}try{window.stopCoinPredictionView?.()}catch(_){}try{window.lobbyBgm?.stop()}catch(_){}
  stopRuntimeCommandPoll();runtimeCommandContext='prison';document.body.classList.remove('battle-running','raid-running','modal-open','mobile-menu-open');document.body.classList.add('prison-locked','v21-ui-ready');document.documentElement.dataset.v21UiReady='1';document.body.dataset.contentScope='system';
  if(window.CNineStorePolicy?.restricted()&&['CLAN_CAMP','DEATH_GAME'].includes(prisonUiState.facility)){
    // Omit the camp UI without releasing or changing a shared server account.
    window.ClanPrisonCamp?.stop();
    app.innerHTML=`<main class="prison-lock-shell" data-cnine-prison-lock="1"><section class="game-panel"><h1>계정 이용 제한</h1><p>현재 계정에 서버 이용 제한이 적용되어 있습니다. 제한이 종료된 뒤 다시 접속해 주세요.</p><button type="button" class="btn" id="storeRestrictionRefresh">상태 다시 확인</button><button type="button" class="btn" id="prisonLogoutBtn">로그아웃</button></section></main>`;
    app.querySelector('[data-cnine-prison-lock="1"]').dataset.prisonLockKey=lockKey;
    document.getElementById('storeRestrictionRefresh').onclick=()=>location.reload();
    document.getElementById('prisonLogoutBtn').onclick=prisonLogout;
    return;
  }
  if(prisonUiState.facility==='DEATH_GAME'&&window.PrisonDeathGame){
    window.ClanPrisonCamp?.stop();
    app.innerHTML=`<main data-cnine-prison-lock="1">${window.PrisonDeathGame.lockView()}</main><div id="modal" class="modal"></div>`;
    app.querySelector('[data-cnine-prison-lock="1"]').dataset.prisonLockKey=lockKey;
    window.PrisonDeathGame.bindLock(prisonUiState);return;
  }
  const camp=prisonUiState.facility==='CLAN_CAMP'&&window.ClanPrisonCamp;
  app.innerHTML=`<main class="prison-lock-shell" data-cnine-prison-lock="1">${camp?camp.view(user,true):prisonView(user,true)}</main><div id="modal" class="modal"></div>`;
  app.querySelector('[data-cnine-prison-lock="1"]').dataset.prisonLockKey=lockKey;
  if(camp)camp.bind(user,true);else bindPrisonView();
  if(!camp)void window.ChiefPrison?.checkArrestNotice(prisonUiState);
}
window.PrisonV1=Object.freeze({isLocked:isPrisonLocked,apply:applyPrisonStatus,renderLocked:renderLockedPrison,view:prisonView,bind:bindPrisonView});
const illustratedTitlePlates = new Map([
  ['champions_ruler', { image: '/assets/ui/titles/champions-ruler-nameplate-v2.webp', name: '챔스의 지배자' }],
  ['special_ops_commander', { image: '/assets/ui/titles/special-ops-commander-red-v1.webp', name: '특공사령관' }]
]);
function publicTitleBadgeHtml(title, {compact = true} = {}) {
  if (!title) return '';
  const style = String(title.stylePreset || 'DEFAULT').toLowerCase().replace(/[^a-z0-9_-]/g, '');
  const font = String(title.fontPreset || 'DEFAULT').toLowerCase().replace(/[^a-z0-9_-]/g, '');
  const code = String(title.code || '').toLowerCase().replace(/[^a-z0-9_-]/g, '');
  const classes = compact ? 'public-title-badge compact' : 'public-title-badge';
  if (code === 'common_s1_title' || style === 'immortal_heir') {
    return `<span class="${classes} title-style-immortal_heir"><img src="/assets/ui/titles/immortal-heir-${compact?'compact':'nameplate'}-v2.webp" alt="불멸의 계승자" width="${compact?640:1040}" height="${compact?153:308}"></span>`;
  }
  const codeStyle = code === 'clan_champions_ruler' ? 'champions_ruler' : code;
  const plateStyle = illustratedTitlePlates.has(codeStyle) ? codeStyle : style;
  const plate = illustratedTitlePlates.get(plateStyle);
  if (plate) {
    return `<span class="${classes} title-style-${plateStyle}"><img src="${plate.image}" alt="${plate.name}" width="960" height="320" decoding="async"></span>`;
  }
  const label = title.badgeText || title.name || '';
  if (!label) return '';
  const challenger = style === 'challenger' && label === '챌린저★★★★';
  const content = challenger ? '<span class="challenger-title-name">챌린저</span><span class="challenger-title-stars">★★★★</span>' : `[${escapeHtml(label)}]`;
  return `<span class="${classes} title-style-${style} title-font-${font}${code?` title-code-${code}`:''}">${content}</span>`;
}
function playerIdentityHtml(nickname,userId){return (window.AccountRank?.identityHtml(userId)||'')+(window.PlayerCallingCard?.nameHtml(nickname,userId)||escapeHtml(nickname||'-'))}
function publicNameHtml(nickname,title,{tag='b',compact=true,userId}={}){const safeTag=['b','strong','span','h3'].includes(tag)?tag:'b';return `<span class="public-name-stack">${publicTitleBadgeHtml(title,{compact})}<${safeTag}>${playerIdentityHtml(nickname,userId)}</${safeTag}></span>`;}
window.publicTitleBadgeHtml=publicTitleBadgeHtml;window.publicNameHtml=publicNameHtml;
function powerTypeIndicator(card){const grade=String(card?.grade||card?.rarity||'').toUpperCase();if(grade==='FUR')return '';const type=String(card?.powerType||card?.power_type||'').toUpperCase();return type==='NORMAL'?'⚡':type==='HIGH'?'⚡⚡':type==='TOP'?'⚡⚡⚡':'';}
function powerTypeIndicatorHtml(card,classes=''){const icon=powerTypeIndicator(card);if(!icon)return '';const type=String(card?.powerType||card?.power_type||'').toUpperCase();const tone=type==='NORMAL'?'normal':type==='HIGH'?'advanced':type==='TOP'?'top':'';return `<i class="power-type-indicator power-type-${tone} ${classes}" aria-label="전투력 유형">${icon}</i>`;}
function getPack(id) {
  if(id==='premium')return {id,name:'프리미엄 카드팩 (판매 종료)',theme:'premium',imageUrl:'assets/ui/packs/reverse-call-20261016/premium-768.webp',allowed:[],price:0,drawEnabled:false};
  return PACKS.find(p => p.id === id) || PACKS[0];
}
function kstDateKey(date = new Date()) { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year:'numeric', month:'2-digit', day:'2-digit' }).format(date); }
function formatKstDateTime(value) {
  const raw = String(value || '').trim();
  if (!raw) return '-';
  const hasTimeZone = /(?:z|[+-]\d{2}:?\d{2})$/i.test(raw);
  const date = new Date(hasTimeZone ? raw : `${raw.replace(' ', 'T')}Z`);
  if (!Number.isFinite(date.getTime())) return raw;
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(date).map(part => [part.type, part.value]));
  return `${parts.year}.${parts.month}.${parts.day} ${parts.hour}:${parts.minute}`;
}
function canClaimAttendance(user) { return user.attendance?.lastClaimDate !== kstDateKey(); }
function cardScore(user) { const owned = ownedIds(user); return cards.reduce((sum, card) => { if(!owned.has(card.id)) return sum; const level=Number(user.breakthroughs?.[card.id]||0); return sum + gradeScore[card.grade] + Math.round(gradeScore[card.grade] * level * 0.12); }, 0); }
function scoreBreakdown(user) {
  const owned = ownedIds(user);
  return ['ICON','SUPERSTAR','ZENITH','FUR','PRESTIGE','LIMITED','MA','SSR','UR','HR','SR','R','U','C'].map(grade => ({ grade, count: cards.filter(c => c.grade === grade && owned.has(c.id)).length, score: gradeScore[grade]||0 }));
}

function pickGrade(allowedGrades) {
  const filtered = allowedGrades.map(grade => ({ grade, rate: baseRates[grade] || 0 })).filter(x => x.rate > 0);
  let roll = Math.random() * filtered.reduce((sum, x) => sum + x.rate, 0);
  for (const item of filtered) { roll -= item.rate; if (roll < 0) return item.grade; }
  return filtered.at(-1)?.grade || 'C';
}

function pickCard(pack, guaranteed = null) {
  if (pack.id === 'pickup' && !guaranteed && Math.random() * 100 < (pack.limitedRate || 0)) {
    const limitedPool = cards.filter(c => c.limitedTotal !== null && c.limitedTotal !== undefined);
    if (limitedPool.length) return limitedPool[Math.floor(Math.random() * limitedPool.length)];
  }
  let allowed = [...pack.allowed].filter(g => g !== 'LIMITED');
  if (guaranteed) allowed = allowed.filter(g => gradeOrder[g] >= gradeOrder[guaranteed]);
  const grade = pickGrade(allowed);
  let pool = cards.filter(c => c.grade === grade);
  if (!pool.length) pool = cards.filter(c => allowed.includes(c.grade));
  if (pack.pickupMember && pool.some(c => c.name === pack.pickupMember)) {
    const weighted = [];
    pool.forEach(card => {
      const weight = card.name === pack.pickupMember ? pack.pickupMultiplier : 1;
      for (let i = 0; i < weight; i++) weighted.push(card);
    });
    pool = weighted;
  }
  return pool[Math.floor(Math.random() * pool.length)];
}

function legacyRenderLogin() {
  app.innerHTML = `<div class="login-wrap"><div class="login-box game-panel"><img src="assets/ui/brand/reverse-call-20261016/icon-512.png" class="login-logo" alt="리버스콜"><p class="eyebrow">REVERSE CALL COLLECTION GAME</p><h1>리버스콜 카드뽑기</h1><p>씨나인 멤버들의 순간을 카드로 수집하세요.</p><div class="field"><label for="nickname">PLAY DK 닉네임</label><input id="nickname" maxlength="20" placeholder="닉네임을 입력하세요"></div><button class="btn" id="start">처음 시작하기</button><div class="login-divider"></div><div class="field"><label for="key">개인키 로그인</label><input id="key" placeholder="CN-XXXX-XXXX-XXXX"></div><button class="btn secondary" id="login">개인키로 로그인</button><p class="login-help">개인키는 최초 생성과 로그인 화면에서만 사용됩니다.</p></div></div>`;
  document.getElementById('start').onclick = () => {
    const nickname = document.getElementById('nickname').value.trim();
    if (!nickname) return alert('닉네임을 입력해주세요.');
    const user = { nickname, key: generateKey(), coin: TEST_COIN, owned: [], history: [], attendance: { lastClaimDate: null, totalDays: 0 }, testCoinGrantedV13: true, createdAt: new Date().toISOString() };
    saveUser(user); renderCreated(user);
  };
  document.getElementById('login').onclick = () => {
    const user = loadUser();
    if (!user || user.key !== document.getElementById('key').value.trim()) return alert('저장된 개인키와 일치하지 않습니다.');
    renderShell('buy');
  };
}

function renderCreated(user) {
  app.innerHTML = `<div class="login-wrap"><div class="login-box game-panel"><img src="assets/ui/brand/reverse-call-20261016/icon-512.png" class="login-logo" alt="리버스콜"><p class="eyebrow">PLAYER CREATED</p><h1>생성 완료</h1><p>개인키는 로그인 복구용입니다. 안전한 곳에 보관하세요.</p><div class="field"><label>닉네임</label><input value="${escapeHtml(user.nickname)}" readonly></div><div class="field"><label>개인키</label><input id="copyKey" value="${user.key}" readonly></div><button class="btn" id="copy">개인키 복사</button><button class="btn secondary" id="go">게임 시작</button></div></div>`;
  document.getElementById('copy').onclick = async () => { await navigator.clipboard.writeText(user.key); alert('개인키가 복사되었습니다.'); };
  document.getElementById('go').onclick = () => renderShell('buy');
}

const CLAN_FEATURE_MODE='ON';
function clanFeatureVisible(){return CLAN_FEATURE_MODE==='ON'||(CLAN_FEATURE_MODE==='TEST'&&String(loadUser()?.role||'').toUpperCase()==='OWNER')}
let avatarFeatureState={mode:'OFF',visible:false,ownerTest:false,shopEnabled:false,version:1};
function avatarFeatureVisible(){return avatarFeatureState.visible===true}
function applyAvatarFeatureState(value){
  if(!value||typeof value!=='object')return avatarFeatureState;
  avatarFeatureState={mode:String(value.mode||'OFF').toUpperCase(),visible:value.visible===true,ownerTest:value.ownerTest===true,shopEnabled:value.shopEnabled===true,version:Math.max(1,Number(value.version)||1)};
  return avatarFeatureState;
}
let alchemyFeatureState={mode:'OFF',visible:false,ownerTest:false,version:1};
function alchemyFeatureVisible(){return alchemyFeatureState.visible===true}
function applyAlchemyFeatureState(value){
  if(!value||typeof value!=='object')return alchemyFeatureState;
  alchemyFeatureState={mode:String(value.mode||'OFF').toUpperCase(),visible:value.visible===true,ownerTest:value.ownerTest===true,version:Math.max(1,Number(value.version)||1)};
  return alchemyFeatureState;
}
window.alchemyFeatureVisible=alchemyFeatureVisible;
window.applyAlchemyFeatureState=applyAlchemyFeatureState;
function navGroupForTab(tab){
  if(['battle','scrapyard','pvp','duo','rank','clan'].includes(tab))return 'battle';
  if(['hideout','attendance','dailyquest','comeback','messages','mineral'].includes(tab))return 'rewards';
  if(['magic','upgrade'].includes(tab))return 'dex';
  if(['character','workshop','alchemy','avatar'].includes(tab))return 'character';
  if(['auction'].includes(tab))return 'market';
  if(['prison','soopketland','coup'].includes(tab))return 'administration';
  if(['dex','evolution'].includes(tab))return 'dex';
  return 'buy';
}

function renderMainNavigation(tab){
  const group=navGroupForTab(tab);
  const primary=[
    {id:'buy',label:'카드·상점'},
    {id:'dex',label:'도감·강화',tab:group==='dex'?tab:'dex'},
    {id:'battle',label:'전투',tab:group==='battle'?tab:'battle'},
    {id:'character',label:'성장·제작',tab:group==='character'?tab:'character'},
    {id:'rewards',label:'보상',tab:group==='rewards'?tab:'attendance'},
    {id:'market',label:'경매장',tab:'auction'},
    {id:'administration',label:'행정부',tab:group==='administration'?tab:'coup'}
  ];
  const primaryHtml=`<nav class="tabs primary-tabs" aria-label="메인 메뉴">${primary.map(item=>`<button class="tab ${((item.id===group)||(item.id===tab))?'active':''}" data-tab="${item.tab||item.id}">${item.label}</button>`).join('')}</nav>`;
  if(group==='dex')return `${primaryHtml}<nav class="sub-tabs" aria-label="도감과 강화 메뉴"><button class="tab ${tab==='dex'?'active':''}" data-tab="dex">카드 도감</button><button class="tab" data-tab="mercenaryDex">용병도감</button><button class="tab ${tab==='upgrade'?'active':''}" data-tab="upgrade">일괄 강화</button><button class="tab ${tab==='evolution'?'active':''}" data-tab="evolution">카드 진화</button>${magicSystemState.visible?`<button class="tab ${tab==='magic'?'active':''}" data-tab="magic">마법카드</button>`:''}</nav>`;
  if(group==='battle')return `${primaryHtml}<nav class="sub-tabs" aria-label="전투 메뉴"><button class="tab ${tab==='duo'?'active':''}" data-tab="duo">랭크 듀오</button><button class="tab ${tab==='battle'?'active':''}" data-tab="battle">PVE 전투</button><button class="tab ${tab==='scrapyard'?'active':''}" data-tab="scrapyard">폐차장 원정</button>${pvpFeatureEnabled?`<button class="tab ${tab==='pvp'?'active':''}" data-tab="pvp">PVP·경쟁</button><button class="tab ${tab==='rank'?'active':''}" data-tab="rank">시즌 랭킹</button>`:''}${clanFeatureVisible()?`<button class="tab ${tab==='clan'?'active':''}" data-tab="clan">클랜</button>`:''}</nav>`;
  if(group==='character')return `${primaryHtml}<nav class="sub-tabs" aria-label="장비와 제작 메뉴"><button class="tab ${tab==='character'?'active':''}" data-tab="character">장비·칭호·차고</button><button class="tab ${tab==='workshop'?'active':''}" data-tab="workshop">제작소</button>${alchemyFeatureVisible()?`<button class="tab ${tab==='alchemy'?'active':''}" data-tab="alchemy">연금술</button>`:''}${avatarFeatureVisible()?`<button class="tab ${tab==='avatar'?'active':''}" data-tab="avatar">아바타</button>`:''}</nav>`;
  if(group==='market')return `${primaryHtml}<nav class="sub-tabs" aria-label="경매장 메뉴"><button class="tab ${tab==='auction'?'active':''}" data-tab="auction">경매장</button></nav>`;
  if(group==='rewards')return `${primaryHtml}<nav class="sub-tabs" aria-label="보상 메뉴"><button class="tab ${tab==='attendance'?'active':''}" data-tab="attendance">접속보상</button><button class="tab ${tab==='dailyquest'?'active':''}" data-tab="dailyquest">일일·주간 퀘스트</button><button class="tab ${tab==='comeback'?'active':''}" data-tab="comeback">컴백 유저</button><button class="tab ${tab==='messages'?'active':''}" data-tab="messages">메시지함</button><button class="tab ${tab==='mineral'?'active':''}" data-tab="mineral">교환소</button></nav>`;
  if(group==='administration')return `${primaryHtml}<nav class="sub-tabs" aria-label="행정부 메뉴"><button class="tab ${tab==='soopketland'?'active':''}" data-tab="soopketland">리버스랜드</button><button class="tab ${tab==='prison'?'active':''}" data-tab="prison">감옥</button></nav>`;
  return `${primaryHtml}<div class="sub-tabs sub-tabs-placeholder" aria-hidden="true"></div>`;
}


let messageUnreadCount=0;
function messageBadgeMarkup(){return `<strong class="message-new-badge" data-message-new-badge ${messageUnreadCount?'':'hidden'}>${messageUnreadCount>99?'99+':`NEW ${messageUnreadCount}`}</strong>`}
function updateMessageNewBadges(count){messageUnreadCount=Math.max(0,Number(count)||0);document.querySelectorAll('[data-message-new-badge]').forEach(badge=>{badge.hidden=!messageUnreadCount;badge.textContent=messageUnreadCount>99?'99+':`NEW ${messageUnreadCount}`});try{window.dispatchEvent(new CustomEvent('cnine:messages-updated',{detail:{count:messageUnreadCount}}));}catch(_){}}

function mobileNavigationHtml(tab){
  const group=navGroupForTab(tab);
  const moreActive=['attendance','dailyquest','comeback','messages','auction','mineral','inventory','character','workshop','alchemy','avatar','prison'].includes(tab);
  return `<nav class="mobile-bottom-nav" aria-label="모바일 주요 메뉴">
    <button class="mobile-bottom-item ${tab==='buy'?'active':''}" type="button" data-mobile-tab="buy"><span>▣</span><b>카드·상점</b></button>
    <button class="mobile-bottom-item ${group==='dex'?'active':''}" type="button" data-mobile-open-sheet="collection"><span>▤</span><b>도감·강화</b></button>
    <button class="mobile-bottom-item mobile-bottom-primary ${group==='battle'?'active':''}" type="button" data-mobile-open-sheet="battle"><span>⚔</span><b>전투</b></button>
    <button class="mobile-bottom-item ${moreActive?'active':''}" type="button" data-mobile-open-sheet="more"><span>•••</span><b>더보기</b>${messageBadgeMarkup()}</button>
  </nav>
  <div class="mobile-nav-sheet-layer" id="mobileNavSheetLayer" hidden>
    <button type="button" class="mobile-nav-sheet-backdrop" data-mobile-sheet-close aria-label="메뉴 닫기"></button>
    <section class="mobile-nav-sheet" data-mobile-sheet="collection" aria-label="도감과 강화 메뉴 선택">
      <header><div><small>COLLECTION & UPGRADE</small><h2>도감·강화</h2><p>카드 수집 현황과 일괄 강화·진화·마법카드 편성을 한곳에서 관리합니다.</p></div><button type="button" data-mobile-sheet-close aria-label="닫기">×</button></header>
      <div class="mobile-sheet-action-list">
        <button type="button" data-mobile-tab="dex"><i>▤</i><span><b>카드 도감</b><small>멤버별 수집 카드 확인</small></span><em>열기</em></button>
        <button type="button" data-mobile-tab="mercenaryDex"><i>V</i><span><b>용병도감</b><small>용병 원화 · 전투 모습 · 상세 정보</small></span><em>열기</em></button>
        <button type="button" data-mobile-tab="upgrade"><i>★</i><span><b>일괄 강화</b><small>여러 카드 선택 · 목표 단계 자동 강화</small></span><em>입장</em></button>
        <button type="button" data-mobile-tab="evolution"><i>+</i><span><b>카드 진화</b><small>SSR → MA · MA +13 → PRESTIGE · LIMITED +13 → ZENITH</small></span><em>입장</em></button>
        ${magicSystemState.visible?'<button type="button" data-mobile-tab="magic"><i>M</i><span><b>마법카드</b><small>PVE·PVP 마법카드 편성</small></span><em>입장</em></button>':''}
      </div>
    </section>
    <section class="mobile-nav-sheet" data-mobile-sheet="battle" aria-label="전투 콘텐츠 선택">
      <header><div><small>BATTLE CONTENTS</small><h2>전투 콘텐츠</h2><p>진입할 전투를 선택하세요.</p></div><button type="button" data-mobile-sheet-close aria-label="닫기">×</button></header>
      <div class="mobile-sheet-action-list">
        <button type="button" data-mobile-tab="duo"><i>2</i><span><b>랭크 듀오</b><small>두 명이 함께하는 시즌 대전</small></span><em>입장</em></button><button type="button" data-mobile-tab="battle"><i>P</i><span><b>PVE 전투</b><small>덱 편성 · 토벌 · 레이드 · 특수전</small></span><em>입장</em></button>
        <button type="button" data-mobile-tab="escort"><i>▰</i><span><b>호송작전</b><small>V3 장갑 수송차 호위전</small></span><em>입장</em></button>
        <button type="button" data-v21-route="scrapyard"><i>W</i><span><b>폐차장 원정</b><small>PVE 전용 원정과 보상</small></span><em>입장</em></button>
        ${pvpFeatureEnabled?'<button type="button" data-mobile-tab="pvp"><i>V</i><span><b>PVP·경쟁</b><small>랭크전 자동 균형 매칭</small></span><em>입장</em></button><button type="button" data-mobile-tab="rank"><i>R</i><span><b>시즌 랭킹</b><small>현재 시즌 순위와 보상</small></span><em>확인</em></button>':''}
        ${clanFeatureVisible()?'<button type="button" data-mobile-tab="clan"><i>C</i><span><b>클랜</b><small>클랜 본부 · 아지트</small></span><em>입장</em></button>':''}
        <button type="button" data-mobile-territory-war><i>♜</i><span><b>영토전</b><small>실시간 진영 공성전</small></span><em>입장</em></button>
      </div>
    </section>
    <section class="mobile-nav-sheet" data-mobile-sheet="more" aria-label="더보기 메뉴">
      <header><div><small>MORE MENU</small><h2>더보기</h2><p>보상과 편의 기능을 모았습니다.</p></div><button type="button" data-mobile-sheet-close aria-label="닫기">×</button></header>
      <button type="button" class="mobile-reward-hub-button" data-mobile-switch-sheet="rewards"><i>✓</i><span><b>보상 허브</b><small>접속 보상 · 일일 퀘스트 · 메시지함</small></span><em>열기</em>${messageBadgeMarkup()}</button>
      <div class="mobile-more-grid">
        <button type="button" data-mobile-switch-sheet="market"><i>V</i><b>경매장</b></button>
        <button type="button" data-mobile-tab="inventory"><i>▱</i><b>인벤토리</b></button>
        <button type="button" data-mobile-switch-sheet="character"><i>⚙</i><b>성장·제작</b></button>
        <button type="button" data-mobile-tab="coup"><i>₵</i><b>행정부</b></button>
        <button type="button" data-mobile-account><i>●</i><b>내 정보</b></button>
      </div>
    </section>
    <section class="mobile-nav-sheet" data-mobile-sheet="character" aria-label="장비와 제작 메뉴">
      <header><div><small>GEAR & WORKSHOP</small><h2>성장·제작</h2><p>장비·칭호·차고를 관리하거나 제작과 합성을 진행하세요.</p></div><button type="button" data-mobile-sheet-close aria-label="닫기">×</button></header>
      <div class="mobile-sheet-action-list">
        <button type="button" data-mobile-tab="character"><i>G</i><span><b>장비·칭호·차고</b><small>착용 장비와 이동수단 관리</small></span><em>입장</em></button>
        <button type="button" data-mobile-tab="workshop"><i>⚙</i><span><b>제작소</b><small>차량 제작 · 장비 합성</small></span><em>입장</em></button>
        ${alchemyFeatureVisible()?'<button type="button" data-mobile-tab="alchemy"><i>◉</i><span><b>연금술</b><small>중복 카드 · 미장착 장비 · 허용 아이템 연성</small></span><em>입장</em></button>':''}
        ${avatarFeatureVisible()?'<button type="button" data-mobile-tab="avatar"><i>♙</i><span><b>아바타</b><small>아바타 아카이브 · 적용</small></span><em>입장</em></button>':''}
      </div>
      <button type="button" class="mobile-sheet-back" data-mobile-switch-sheet="more">← 더보기로 돌아가기</button>
    </section>
    <section class="mobile-nav-sheet" data-mobile-sheet="market" aria-label="경매장 메뉴">
      <header><div><small>AUCTION</small><h2>경매장</h2><p>실시간 경매장에 입장하세요.</p></div><button type="button" data-mobile-sheet-close aria-label="닫기">×</button></header>
      <div class="mobile-sheet-action-list">

        <button type="button" data-mobile-tab="auction"><i>A</i><span><b>경매장</b><small>실시간 입찰과 낙찰</small></span><em>입장</em></button>
      </div>
      <button type="button" class="mobile-sheet-back" data-mobile-switch-sheet="more">← 더보기로 돌아가기</button>
    </section>
    <section class="mobile-nav-sheet" data-mobile-sheet="rewards" aria-label="보상 허브">
      <header><div><small>REWARD HUB</small><h2>보상 허브</h2><p>받을 수 있는 보상을 확인하세요.</p></div><button type="button" data-mobile-sheet-close aria-label="닫기">×</button></header>
      <div class="mobile-sheet-action-list">
        <button type="button" data-mobile-tab="attendance"><i>✓</i><span><b>접속 보상</b><small>매일 접속하고 보상 받기</small></span><em>확인</em></button>
        <button type="button" data-mobile-tab="comeback"><i>↩</i><span><b>컴백 유저</b><small>복귀 보급품과 카미시로 합류 임무</small></span><em>입장</em></button>
        <button type="button" data-mobile-tab="dailyquest"><i>✓</i><span><b>일일·주간 퀘스트</b><small>매일·매주 달성하는 목표</small></span><em>확인</em></button>
        <button type="button" data-mobile-tab="messages"><i>✉</i><span><b>메시지함</b><small>운영 메시지와 지급 내역</small></span><em>확인</em>${messageBadgeMarkup()}</button>
        <button type="button" data-mobile-tab="mineral"><i>E</i><span><b>교환소</b><small>미네랄 기부 교환 신청</small></span><em>열기</em></button>
      </div>
      <button type="button" class="mobile-sheet-back" data-mobile-switch-sheet="more">← 더보기로 돌아가기</button>
    </section>
  </div>`;
}

function openCaptainFromMobile(){
  renderShell('pvp');
  let attempts=0;
  const timer=setInterval(()=>{
    attempts+=1;
    const button=document.querySelector('[data-captain-v3],[data-captain]');
    if(button){clearInterval(timer);button.click();return;}
    if(attempts>=30)clearInterval(timer);
  },100);
}

function bindMobileNavigation(){
  const layer=document.getElementById('mobileNavSheetLayer');
  if(!layer)return;
  const sheets=[...layer.querySelectorAll('[data-mobile-sheet]')];
  const close=()=>{
    layer.classList.remove('open');
    document.body.classList.remove('mobile-menu-open');
    setTimeout(()=>{if(!layer.classList.contains('open'))layer.hidden=true},180);
  };
  const open=name=>{
    sheets.forEach(sheet=>sheet.classList.toggle('active',sheet.dataset.mobileSheet===name));
    layer.hidden=false;
    document.body.classList.add('mobile-menu-open');
    requestAnimationFrame(()=>layer.classList.add('open'));
  };
  document.querySelectorAll('[data-mobile-open-sheet]').forEach(button=>button.onclick=()=>open(button.dataset.mobileOpenSheet));
  layer.querySelectorAll('[data-mobile-sheet-close]').forEach(button=>button.onclick=close);
  layer.querySelectorAll('[data-mobile-switch-sheet]').forEach(button=>button.onclick=()=>open(button.dataset.mobileSwitchSheet));
  document.querySelectorAll('[data-mobile-tab]').forEach(button=>button.onclick=()=>{const next=button.dataset.mobileTab;warmFeatureForTab(next);close();if(next!==runtimeCommandContext)renderShell(next)});
  layer.querySelector('[data-mobile-account]')?.addEventListener('click',()=>{close();document.getElementById('playerAccountBtn')?.click()});
}


const STANDALONE_GAME_URL='https://cnine-card.pages.dev/';
function bindFullscreenPlayLink(header){
  const link=header?.querySelector('[data-fullscreen-play]');
  if(!link)return;
  const fullscreenElement=()=>document.fullscreenElement||document.webkitFullscreenElement||null;
  const sync=()=>{const active=Boolean(fullscreenElement());link.classList.toggle('active',active);link.setAttribute('aria-pressed',String(active));link.setAttribute('aria-label',active?'전체화면 해제':'전체화면 모드');link.title=active?'전체화면 해제':'전체화면 모드';link.innerHTML=active?'<span>×</span><b>전체화면 해제</b>':'<span>⛶</span><b>전체화면</b>'};
  link.addEventListener('click',async()=>{
    try{
      if(fullscreenElement())await (document.exitFullscreen?.()||document.webkitExitFullscreen?.());
      else await (document.documentElement.requestFullscreen?.({navigationUI:'hide'})||document.documentElement.webkitRequestFullscreen?.());
    }catch(_){
      let embedded=false;try{embedded=window.self!==window.top}catch(_error){embedded=true}
      if(embedded){try{window.top.location.href=STANDALONE_GAME_URL}catch(_error){window.open(STANDALONE_GAME_URL,'_blank','noopener,noreferrer')}}
    }
    sync();
  });
  document.addEventListener('fullscreenchange',sync);
  document.addEventListener('webkitfullscreenchange',sync);
  sync();
}

const FEATURE_RESOURCE_MANIFEST={
  hideout:{parallelStyles:true,styles:['css/personal-hideout-v1.css?v=20261204-rc-display','css/hideout-plunder-v2.css?v=20261129-reward-icons'],scripts:['js/personal-hideout-v1.js?v=20261204-wall-clock'],ready:()=>typeof window.PersonalHideout?.openRaid==='function'},
  season:{parallelStyles:true,styles:['css/season-s1.css?v=20261107-v3-materials1&s1=shared-five-v1&heir=20261107-paced-v3&screen=20261108-1'],scripts:['js/season-s1.bundle.js?v=20261107-royal-v4&s1=shared-five-v1&heir=20261107-paced-v3&screen=20261108-duo-v1'],ready:()=>typeof window.SeasonS1?.view==='function'},
  sigHunterBox:{
    styles:['css/sig-hunter-box-v1.css?v=20261022-v1'],
    scripts:['js/sig-hunter-box-v1.js?v=20261022-v1'],
    ready:()=>typeof window.SigHunterBoxV1?.open==='function'
  },
  reversecallStreamerGift:{
    styles:['css/reversecall-streamer-gift-v1.css?v=20261021-v1'],
    scripts:['js/reversecall-streamer-gift-v1.js?v=20261021-v1'],
    ready:()=>typeof window.ReversecallStreamerGiftV1?.open==='function'
  },
  cnineStreamerBox:{
    styles:['css/reversecall-streamer-gift-v1.css?v=20261125-winter-v1'],
    scripts:['js/cnine-streamer-box-v1.js?v=20261125-winter-v1'],
    ready:()=>typeof window.CnineStreamerBoxV1?.open==='function'
  },
  pingduThanksGift:{
    styles:['css/pingdu-thanks-gift-v1.css?v=20261002-open-fix'],
    scripts:['js/pingdu-thanks-gift-v1.js?v=20261002-open-fix'],
    ready:()=>typeof window.PingduThanksGiftV1?.open==='function'
  },
  character:{
    styles:['css/character-rune-socket.css?v=20261107-frame-fit1&s1=shared-five-v1','css/equipment-forge-entry-v1.css?v=2084&loading=20260918','css/equipment-v1264.css?v=1497-load-control','css/character-loadout-v2.css?v=20261018-iyejun&zsCatalog=20261130&enhanceGlow=20261019-original-rollback&advancedGlow=20261101-v1&polishHeader=20261114&lgHeeya=20260930&lgAyoon=20261003&garageTuning=20261123-v5','css/character-skill-chips-v2046.css?v=1','css/achievement-titles-20260927.css?v=2-gambling-king&asura=20261007&supporterBlueBeast=20261003-title-copy-v2&busDriver=20261005&secretPolice=20261011&administrationTitle=20261012-staff-v4&flagBrigade=20261013&chatSquad=20261029&heir=20261107-coronation-v2&championsRuler=20261112-plate-v2&specialOps=20261113-red-v1'],
    scripts:['js/item-rune-vfx.js?v=20261107-fire-v3','js/character-rune-socket.js?v=20261107-frame-fit1&s1=shared-five-v1','js/season-s1-rune-source.js?v=20261107-item-v2&s1=shared-five-v1','js/equipment-thumbnails-v1.js?v=20260918','js/equipment-v1274.js?v=2032-challenger-title&achievementTitles=20260927&gamblingKing=20260928&asura=20261007&supporterBlueBeast=20261003-title-copy-v2&busDriver=20261005&secretPolice=20261011&administrationTitle=20261012-staff-v4&flagBrigade=20261013&chatSquad=20261029&heir=20261107-coronation-v2&championsRuler=20261112-plate-v2&specialOps=20261113-red-v1','js/character-loadout-v2.js?v=defense15-20261008-growth&zsCatalog=20261130&loading=20260923-forge&enhanceGlow=20261019-original-rollback&achievementTitles=20260927&gamblingKing=20260928&asura=20261007&supporterBlueBeast=20261003-title-copy-v2&busDriver=20261005&lgHeeya=20260930&secretPolice=20261011&administrationTitle=20261012-staff-v4&flagBrigade=20261013&chatSquad=20261029&advancedGlow=20261101-v1&runeSocket=20261107-royal-v4&s1=shared-five-v1&heir=20261107-paced-v3&championsRuler=20261112-plate-v2&specialOps=20261113-red-v1&polishHeader=20261114&garageTuning=20261123-v4&bombardment=20261125','js/character-loadout-v2-live.js?v=2084-forge-public&runeSocket=20261107-item-v3&loading=20260923-forge&achievementTitles=20260927&garageTuning=20261123-v4'],
    ready:()=>Boolean(window.CharacterLoadoutV2Live?.bind)&&typeof window.characterView==='function'&&typeof window.bindCharacterView==='function'
  },
  avatar:{
    styles:['css/avatar-shop-v1.css?v=8-instant-equip'],
    scripts:['js/avatar-shop-v1.js?v=8-instant-equip','js/avatar-shop-v1-live.js?v=2-avatar-cache-sync'],
    ready:()=>Boolean(window.AvatarShopV1Live?.bind)&&typeof window.avatarShopView==='function'&&typeof window.bindAvatarShopView==='function'
  },
  workshop:{
    parallelStyles:true,
    prepare:()=>{if(runtimeCommandContext==='workshop'&&!workshopEntryRead)prepareWorkshopEntryRead()},
    styles:['css/workshop-v1676.css?v=1933-workshop-no-ddl-hotfix','css/workshop-v1881.css?kairon=20261014-craft-v1&v=2009-material-label&sBodyPayment=20260930&kaironStock=20261018&jokroCraft=20261021&primeMaterial=20261026-craft-open-v1&selectorUI=20261026-v1','css/workshop-workbench-v1.css?v=20260922&loading=20260927&batch=20260928&equipmentCraft=20260928&workshopUI=20261106-v2&seasonS1=20261107-v2','css/workshop-assembly-live-v2073.css?v=20261018-vehicle-compact-v2','css/equipment-craft-reveal-v1.css?v=20261004-repair','css/mercenary-craft-reveal-v1.css?v=20261025-v6','css/mercenary-shard-craft-v1.css?v=20261025'],
    scripts:['js/workshop-thumbnails-v1.js?v=20260926','js/workshop-recipes-v1.js?easternP90=20261119-v1&kairon=20261014-craft-v1&v=20260926&batch=20260928&equipmentCraft=20260928&amounts=20261007&ardenCraft=20261029-v1&workshopUI=20261106-v2&evolutionCraft=20261130-v1','js/workshop-assembly-live-v2073.bundle.js?v=20261117-sx-suit-assembly-v1&amounts=20261007','js/equipment-craft-reveal-v1.js?v=20261004-repair&ardenCraft=20261029-v1','js/mercenary-craft-reveal-v1.js?omegaCraft=20261029-v1&v=20261025-v6&evolutionCraft=20261130-v3','js/workshop-v1881.js?fieldOp=20261128-v3-daily5&freeEntry=20261120&salvage=20261128&easternP90=20261119-public-v2&shiranui=20261117-brigadier&busDriver=20261108&mercenaryPower=20261108&omegaCraft=20261029-v1&deployment=20261025-eunseol-bloodmoon&kairon=20261014-craft-v1&v=2098-hyper-codex&joint=2090&workbench=20260922&scrapRecovery=20260923&workshopLoading=20260927&batch=20260928&equipmentCraft=20261004-repair&sBodyPayment=20260930&amounts=20261007&pveReform=20261008&suitCoreBatch=20261013&kaironStock=20261018&jokroCraft=20261021&primeMaterial=20261026-craft-open-v1&mercenaryReveal=20261025-v6&limitedShardCraft=20261025-v1&selectorUI=20261026-v1&ardenCraft=20261029-v1&workshopUI=20261106-v2&seasonS1=20261107-v2&evolutionCraft=20261130-v3&ryujinCraft=20261204'],
    ready:()=>Boolean(window.SoopketmonWorkshopThumbnails)&&Boolean(window.WorkshopRecipes)&&Boolean(window.WorkshopAssemblyLive)&&Boolean(window.EquipmentCraftReveal)&&Boolean(window.MercenaryCraftReveal)&&typeof window.workshopView==='function'&&typeof window.bindWorkshopView==='function'
  },
  workshopAssemblyFx:{
    scripts:['js/ui-fx-vendor-v2045.bundle.js?v=2045','js/workshop-assembly-fx-v2073.bundle.js?v=20261117-sx-suit-assembly-v1'],
    ready:()=>typeof window.WorkshopAssemblyFilm==='function'
  },
  alchemy:{
    styles:['css/card.css?v=1973-alchemy-live','css/alchemy-v1.css?v=6-reward-pool-1979'],
    scripts:['js/alchemy-v1.js?v=6-reward-pool-1979','js/alchemy-v1-live.js?v=1-live-mount'],
    ready:()=>Boolean(window.AlchemyV1Live?.bind)&&typeof window.alchemyView==='function'&&typeof window.bindAlchemyView==='function'
  },
  scrapyard:{
    styles:['css/workshop-v1676.css?v=1933-workshop-no-ddl-hotfix','css/workshop-v1881.css?kairon=20261014-craft-v1&v=2009-material-label&sBodyPayment=20260930&kaironStock=20261018&jokroCraft=20261021&primeMaterial=20261026-craft-open-v1&selectorUI=20261026-v1','css/scrapyard-battle-v1698.css?v=20261128-salvage'],
    scripts:['js/workshop-recipes-v1.js?easternP90=20261119-v1&kairon=20261014-craft-v1&v=20260926&batch=20260928&equipmentCraft=20260928&amounts=20261007&ardenCraft=20261029-v1&workshopUI=20261106-v2&evolutionCraft=20261130-v1','js/workshop-v1881.js?fieldOp=20261128-v3-daily5&freeEntry=20261120&salvage=20261128&easternP90=20261119-public-v2&shiranui=20261117-brigadier&busDriver=20261108&mercenaryPower=20261108&omegaCraft=20261029-v1&kairon=20261014-craft-v1&v=2098-hyper-codex&joint=2090&workbench=20260922&scrapRecovery=20260923&workshopLoading=20260927&batch=20260928&pveEntry=2119&heeya=2118&equipmentCraft=20261004-repair&sBodyPayment=20260930&amounts=20261007&pveReform=20261008&suitCoreBatch=20261013&kaironStock=20261018&jokroCraft=20261021&primeMaterial=20261026-craft-open-v1&mercenaryReveal=20261025-v6&limitedShardCraft=20261025-v1&selectorUI=20261026-v1&ardenCraft=20261029-v1&workshopUI=20261106-v2&seasonS1=20261107-v2&evolutionCraft=20261130-v3&ryujinCraft=20261204','js/scrapyard-battle-v1698.js?v=2098-hyper-codex&pveEntry=2119&heeya=2118&salvage=20261128'],
    ready:()=>typeof window.scrapyardView==='function'&&typeof window.bindScrapyardView==='function'&&typeof window.playScrapyardBattleV1698==='function'
  },
  dexTools:{
    styles:['css/high-grade-reroll-v1354.css?v=1433-ticket-cache-reset'],
    scripts:['js/high-grade-reroll-v1354.js?v=1923-enhancement-transfer&dexPerf=20260924'],
    ready:()=>typeof window.HighGradeReroll?.injectButton==='function'
  },
  auction:{
    styles:['css/auction-user-v1.css?v=20261110-auction-duration-v1'],
    scripts:['js/auction-user-entry.js?v=20261127-auction-cap'],
    initialize:()=>window.auctionUserReady,
    ready:()=>typeof window.auctionHouseView==='function'&&typeof window.bindAuctionHouseView==='function'
  },
  soopketland:{
    styles:['css/soopketland-v2039.css?v=20261020-land-coupon8h&suggestions=20261005'],
    scripts:['js/ui-fx-vendor-v2045.bundle.js?v=2045','js/soopketland-v2039.bundle.js?v=20261117-hyper-ticket-retired&suggestions=20261005&apocalypseCompletion=20261005-settlement3'],
    ready:()=>typeof window.soopketLandView==='function'&&typeof window.bindSoopketLandView==='function'
  },
  primeDraw:{
    scripts:['js/ui-fx-vendor-v2045.bundle.js?v=2045','js/prime-draw-live-v1985.bundle.js?v=20261008-core-box'],
    ready:()=>typeof window.PrimeDrawLiveV1985?.play==='function'
  },
  playerCardFx:{
    scripts:['js/ui-fx-vendor-v2045.bundle.js?v=2045','js/player-card-fx-v2052.bundle.js?v=20260928-window-idle'],
    ready:()=>Boolean(window.PlayerCardFX)
  },
  challengerFx:{
    scripts:['js/ui-fx-vendor-v2045.bundle.js?v=2045','js/ranked-challenger-fx-v2032.bundle.js?v=20260928-window-idle'],
    ready:()=>Boolean(window.RankedChallengerFX)
  },
  worldRaidV3:{styles:['css/world-raid-v3-live.css?v=20261008-v3'],scripts:['js/ui-fx-vendor-v2045.bundle.js?v=2140-animated-sprite','js/world-raid-skill-fx-v2.bundle.js?v=20261008-v3'],ready:()=>Boolean(window.WorldRaidNativeFxV2)},
  weeklyRaidFx:{
    scripts:['js/ui-fx-vendor-v2045.bundle.js?v=2140-animated-sprite','js/raid-weekly-boss-fx-v1.bundle.js?v=2140'],
    ready:()=>Boolean(window.WeeklyRaidUltimateFxV1?.play)
  },
  battleV2:{
    runtimeVersion:'20261005-coop-readable-v4-backdrop-overlord-motion-v3-bg-recovery-apoc-focus-icon-actions-20261006-pet-live-v1-icon-cadence-v1-damage-russo-20261007-v2-sx-2x-v1-ultimate-frame-aura-v3-limited-deployment-20261009-valter-pve-area-2_5x-20261012-helios-deploy-v2-jinmu-dialogue-v4-coop-roster-v3-pet-codex-layout-20261009-zeus-icon-20261010-pet-fx-20261012-v2-pet-window-v3-coop-camera-20261013-v1-limited-dialogue-20261013-v1-suit-ult-40s-20261013-v1-helios-aura-20261013-v1-original-ip-20261013-v1-gusudaeng-icon-20261013-v1-pve-balance-v1-coop-loading-20261014-v1-azant-live-20261014-v1-balance-v2-kairon-craft-20261014-v1-mercenary-fx-lifecycle-20261015-shiranui-live-v1-azant-berkan-parity-20261015-v1-cheolgu-balance-20261017-v1-ground-runes-pets-20261017-v1-harlequin-v980-20261017-hud-b-20261017-v1-halloween-ready-20261017-v1-jokro-live-20261018-v1-jokro-coop-dialogue-20261018-v1-shiranui-silver-20261018-v2-coop-normal-view-20261018-v1-kangyun-live-20261018-v1-pet-icons-clear-dialogue-v1-leonel-live-20261018-v1-white-crest-20261019-forward-guard-v3-equipment-set-fx-20261019-v1-sahyeon-live-20261019-v1-ss-balance-20261019-v2-sahyeon-cadence-dialogue-20261019-v1-bathory-live-20261019-v1-zero-live-20261020-v1-zero-body-2x-calm-idle-v1-prime-requiem-20261021-v2-valter-helios-parity-20261021-v1-tower-abyss-ui-20261021-v1-seal-dragon-20261022-v1-prime-pve-fx-cadence-20261022-v1-tower-status-expiry-20261022-v1-eunseol-live-20261023-v1-bloodmoon-namsudaeng-20261024-v1-mobile-memory-20261024-v1-octa-contact-20261024-v1-razak-20261024-v1-awakened-omega-20261024-v1-bloodmoon-owned-battle-20261025-v1-bloodmoon-status-playback-20261025-v2-prime-zero-priority-20261026-v1-three-skills-20261026-v1-razak-priority-20261026-v5-jokro-power-2200000-20261025-v1-heukgu-large-head-20261025-v3-jokro-manifest-bundled-20261027-v1-blackcrown-live-20261027-v1-revan-general-jok-20261027-v2-bloodmoon-balance-20261027-v2-cardgu-live-20261027-v1-classic-colosseum-20261027-v1-dual-mercenary-content-audit-20261028-v1-sss-area-cutin-once-20261028-v1-kamishiro-live-20261028-v1-damage-hp-sync-20261029-v1-icon-diim-front-20261029-v1-limited-220-balance-20261029-v1-omega-craft-20261029-v1-heukmu-live-20261029-v1-heukmu-swing-fx-20261029-v2-bloodmoon-bongsoon-size-20261031-v1-blackcrown-balance-60-20261031-v1-ios-safari-memory-20261031-v1-iphone-bitmap-20261102-v1-pet-pepegu-20261101-v1-tactical-hud-20261102-v1-hakuya-live-20261105-v1-helios-king-live-20261106-v1-jin-jokro-live-20261106-v1-suit-drain-progress-20261106-v1-apocalypse-trio-live-20261106-v1-apocalypse-facing-balance-20261106-v2-morgas-body-20261109-v1-apocalypse-knights-20261124-fx2-coop-summon-slot-20261110-v1-mercenary-advancement-20261113-v1-blue-gear-20261113-v1-pet-growth-20261114-v1-iphone-combat-20261114-v1-zero-awakening-20261115-v1',
    styles:['css/hunt-results-v1.css?v=20261116-1','css/battle-v2-live.css?v=20261007-damage-russo-v2','css/battle-v3-live.css?v=1930-mobile-context-recovery&flow=2126&duo=20260925&coop=20261002-hp-sync-v1&backdrop=20261006-bg-recovery&statusDock=20261007-v2&tacticalHud=20261102-v1&hakuya=20261105-v1&jinJokro=20261106-v1&apocalypseOverlay=20261102-v1&vehicleBuffs=20261125'],
    scripts:['js/hunt-results-v1.js?v=20261204-rc-servo',
      'js/battle-v2-live.js?blueprint=20261124-v1&zsGuard=20261130-v3&v=1991-sweep-result-front&cowTicket=20261120&joint=2090&furHigh=2114-frames20261002&flow=2126&cubeRemoval=20261003&suggestions=20261005&apocalypseCompletion=20261006-foreground&damageFont=20261007-russo-v1&hideout=20261116-v1',
      'js/project-v-battle-art-adapter-v1.js?v=3.7.0-orikkung-heeya&sd=20260919-bongsoon-armed',
      'js/project-v-tier-battle-art-adapter-v1.js?iconFour=20261029-v1&v=3.7.1-cheetah-scale&sd=2115-joksuke&icon=20261015-joeun-medic-v2',
      'js/project-v-monster-battle-art-adapter-v1.js?v=20261013-original-ip-v1',
      'js/project-v-unassigned-battle-fallback-v1.js?v=3.1.0-manifest-cache',
      'preview/project-v-v3/project-v-firearm-qc-audio.js?v=8-gilded-dragon-battle-suit',
      'preview/project-v-v3/project-v-pixi-battle.bundle.js?joksin=20261203-pve4&awakPrime=20261203-v3&seoryeong=20261205&odin=20261130-v2&zs=20261130-v3&serka=20261205-balance&hideoutRaid=20261128-turret-hp3&storm=20261126-hatsu-field-v2&coat=20261202-v4&cowRoom=20261120&astra=20261115-v1&blueGear=20261120-joeun-pve-v1&mercAdv=20261113-v1&coopSummon=20261110-v1&frontline=20261108-v1&citadel=1&blackcrownBalance=20261031-v1&heukmu=20261029-swing-fx-v2&omegaCraft=20261029-v1&balance220=20261029-v1&diimFront=20261029-v1&iconFour=20261029-v1&hpSync=20261029-v1&kamishiro=20261028-live-v1&classicColosseum=20261027-v1&sssCutin=sss-area-cutin-once-20261028-v1&blackcrown=20261027-live-v1&revan=20261027-general-jok-v2&cardgu=20261027-live-v1&heukgu=20261025-large-head-v3&bloodmoonBattle=20261025-status-v2&namsudaeng=20261024-v1&mobileMemory=20261024-v1&primePve=20261022-v1&sealDragon=seal-dragon-20261022-v1&valterParity=20261021-v1&prime=20261021-v2&zero=20261115-awakening-v1&leonel=20261018-live-v1-forward-guard-20261019&kangyun=20261018-live-v1&jokro=20261018-jokro-live-v1&jokroCoop=20261018-v1&v=20261015-shiranui-live-v1-azant-berkan-parity-20261015-v1-jinmu-jokro-v2&groundRunes=20261017-v1&kairon=20261014-craft-v1&mercenaryFx=20261017-halloween-ready-v1&azant=20261014-live-v1&originalIp=20261013-original-ip-v1&petFx=20261018-icons-v1&rev=20261128&petLayout=20261009&limitedVisuals=20261012-helios-deploy-v2-jinmu-dialogue-v4-coop-roster-v3&coop=20261005-coop-readable-v4-backdrop&territory=20261003-v5&lichFx=20261001&speedReform=20260930&v=106-combat-flow&joint=2090&mercenary=2100&projectiles=2106&coup=2115&pveEntry=2119&heeya=2118&suits=2124&flow=2126&zSword=20260918&zDash=2&zFx=20260926&combatFx=20260927&huntFix=1&huntDuration=20260926&suitName=20260918&apocalypseLegion=20261003-shanks-shisui&mangisa=20260919&ragniel=20260919&bikiniJoeun=20260921&heukwol=20260922&policeRestraint=20260923&octaseeker=20260928-opening10&resultIdle=20260928-corpse&cryvern=20260924&duo=20260925&sniperOrikkung=20260926&nurseHealers=20260927&berkan=20260930-scale-live&xBody=20260928-skill-order&overlord=20261005-motion-v4&sx=20261007-2x-v1&sxCamera=20261008-v3&backgroundRecovery=20261006&apocalypseFocus=20261006&iconActions=20261017-cheolgu-balance&icon=20260930&petLive=20261006-v1&iconCadence=20261006-v1&damageFont=20261007-russo-v1&hudB=20261017-v1&shiranuiSilver=20261018-v2&coopView=20261018-v1&sahyeon=20261019-live-v1&towerAbyss=20261021-v1&generalJok=20261025-grip-v16&tacticalHud=20261102-v1&hakuya=20261105-v1&jinJokro=20261106-v1&morgasBody=20261109-v1&apocalypseKnights=20261124-fx2&iphone=iphone-combat-20261114-v1&hideout=20261120-growth&vehicleBuffs=20261125&petGrowth=20261205-opening-v1',
      'js/battle-v3-live.js?joksin=20261203-pve4&awakPrime=20261203-v3&seoryeong=20261205&odin=20261130-v2&zs=20261130-v3&serka=20261205-balance&hideoutRaid=20261128-turret-hp3&storm=20261126-hatsu-field-v2&coat=20261202-v4&cowRoom=20261120&quantumChip=20261125&saint=20261125-v1&ryujin=ryujin-live-20261119-v1-camera-fixed-v3-approach-astra-lifecycle-20261120-v1&easternP90=eastern-p90-20261119-v1&sxGround=sx-ground-fixed-20261117-v1&attack=citadel-clean-attack-20261117-v1&astra=20261115-v1&blueGear=20261120-joeun-pve-v1&mercAdv=20261113-v1&coopSummon=20261110-v1&frontline=20261108-v1&citadel=1&primeZeroTop=20261102-v1&coopTwo=20261102-v1&blackcrownBalance=20261031-v1&heukmu=20261029-swing-fx-v2&omegaCraft=20261029-v1&balance220=20261029-v1&diimFront=20261029-v1&iconFour=20261029-v1&hpSync=20261029-v1&kamishiro=20261028-live-v1&classicColosseum=20261027-v1&sssCutin=sss-area-cutin-once-20261028-v1&blackcrown=20261027-live-v1&revan=20261027-general-jok-v2&cardgu=20261027-live-v1&jokroManifest=20261027-v1&namsudaengTimeout=20261026-v1&heukgu=20261025-large-head-v3&bloodmoonBattle=20261025-status-v2&awakenedOmega=20261024-v1&mobileMemory=20261024-v1&namsudaeng=20261024-v1&eunseol=20261023-v1&towerStatus=20261022-v1&towerClock=20261022-v1&primePve=20261022-v1&sealMercenary=20261022-v1&sealOrbs=20261022-v1&sealDragon=seal-dragon-20261022-v1&valterParity=20261021-v1&cinematicPlayback=20261019-v1&equipmentSets=20261019-v1&jokroPlayback=20261019-v1&zero=20261115-awakening-v1&leonel=20261018-live-v1-forward-guard-20261019&kangyun=20261018-live-v1&jokro=20261018-jokro-live-v1&jokroCoop=20261018-v1&v=20261015-shiranui-live-v1-azant-berkan-parity-20261015-v1-jinmu-jokro-v2&groundRunes=20261017-v1&entryRecovery=20261015-v1&kairon=20261014-craft-v1&mercenaryFx=20261017-halloween-ready-v1&azant=20261014-live-v1&coopLoading=20261014-v1&rosterRank=20261014&originalIp=20261013-original-ip-v1&ultimateCooldown=20261013-40s&limitedDialogue=20261013-v1&coopCamera=20261013-v1&playback=20261012-progress1&petFx=20261018-icons-v1&rev=20261128&worldRaid=20261008-v2&petLayout=20261009&limitedVisuals=20261012-helios-deploy-v2-jinmu-dialogue-v4-coop-roster-v3&territoryFx=20261003-v1&coop=20261005-coop-readable-v4-backdrop&territory=20261003-v5&lichFx=20261001&speedReform=20260930&v=3.36.0-combat-flow&furHigh=2114-frames20261002&battleRuntime=2124&heeya=2118&entry=2121&suits=2124&flow=2126&zSword=20260918&zDash=2&zFx=20260926&combatFx=20260927&huntFix=1&huntDuration=20260926&suitName=20260918&apocalypseLegion=20261003-shanks-shisui&mangisa=20260919&ragniel=20260919&bikiniJoeun=20260921&heukwol=20260922&policeRestraint=20260923&octaseeker=20260928-opening10&resultIdle=20260928-corpse&cryvern=20261004-clean-aura&duo=20260925&sniperOrikkung=20260926&nurseHealers=20260927&berkan=20260930-scale-live&xBody=20260928-skill-order&overlord=20261005-motion-v4&sx=20261007-2x-v1&sxCamera=20261008-v3&backgroundRecovery=20261006&apocalypseFocus=20261006&iconActions=20261017-cheolgu-balance&icon=20260930&suggestions=20261005&apocalypseCompletion=20261005-settlement3&petLive=20261006-v1&iconCadence=20261006-v1&damageFont=20261007-russo-v1&hudB=20261017-v1&shiranuiSilver=20261018-v2&coopView=20261018-v1&sahyeon=20261019-live-v1&towerAbyss=20261021-v1&octaFlight=20261024-v1&tacticalHud=20261102-v1&hakuya=20261105-v1&jinJokro=20261106-v1&apocalypseTrio=20261106&morgasBody=20261109-v1&apocalypseKnights=20261124-fx2&hideout=20261120-growth&vehicleBuffs=20261125&petGrowth=20261205-opening-v1'
    ],
    initialize:()=>window.ProjectVBattleV3Live?.ensureRuntime?.(),
    // Accept additive releases in an already-open lobby, but never an older pair
    // or an incompatible entry API. The engine must still match its wrapper exactly.
    ready:()=>{
      const live=window.ProjectVBattleV3Live,expected=FEATURE_RESOURCE_MANIFEST.battleV2.runtimeVersion,version=live?.runtimeVersion;
      const compatible=version===expected||(live?.entryContractVersion===1&&typeof version==='string'&&version.startsWith(expected+'-'));
      return compatible&&Boolean(window.ProjectVFirearmAudio)&&window.ProjectVPixiBattle?.runtimeVersion===version&&Boolean(live?.ready?.())&&typeof window.prepareBattleV2LiveLoading==='function'&&typeof window.playPveBattleV2Live==='function'&&typeof window.playPvpBattleV2Live==='function'&&typeof window.playSiegeBattleV2Live==='function';
    }
  }
};
const featureResourcePromises=new Map();
const featureStylesReady=new Set();
function featureResourcesReady(key){
  const manifest=FEATURE_RESOURCE_MANIFEST[key];
  return Boolean(manifest?.ready()&&(!manifest.parallelStyles||featureStylesReady.has(key)));
}
let pendingSeasonRead=null;
function discardSeasonEntryRead(){
  pendingSeasonRead?.controller.abort();
  pendingSeasonRead=null;
}
function prepareSeasonEntryRead(){
  if(!API_TOKEN||pendingSeasonRead)return;
  const token=API_TOKEN,epoch=PLAYER_STATE_MUTATION_EPOCH,controller=new AbortController();
  const current=()=>token===API_TOKEN&&epoch===PLAYER_STATE_MUTATION_EPOCH;
  const result=apiRequest('season/status',{signal:controller.signal},{ttl:0,microcache:false,replaceInflight:true})
    .then(data=>({data}),error=>({error}));
  pendingSeasonRead={controller,current,result};
}
// Share one read across asset loading and immediate shell remounts. No persisted balances.
const WORKSHOP_ENTRY_MAX_AGE_MS=1000;
const WORKSHOP_ENTRY_TIMEOUT_MS=30000;
const WORKSHOP_ENTRY_ATTEMPT_TIMEOUT_MS=12000;
let workshopEntryRead=null;
let workshopEntrySection=null;
function requestWorkshopEntryState({current=()=>true}={}){
  const controller=new AbortController();let timer;
  // First entry may queue behind the lobby's six reads before reaching a cold
  // inventory query. Keep a total deadline, with one transient GET recovery.
  // The per-request timeout starts after the queue; the total also covers bodies.
  const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{
    reject(new Error('제작소 정보를 제시간에 받지 못했습니다. 다시 시도해 주세요.'));
    controller.abort();
  },WORKSHOP_ENTRY_TIMEOUT_MS)});
  const request=(async()=>{
    for(let attempt=0;attempt<2;attempt++){
      try{return await apiRequest('workshop',{signal:controller.signal},{ttl:0,microcache:false,replaceInflight:true,timeoutMs:WORKSHOP_ENTRY_ATTEMPT_TIMEOUT_MS});}
      catch(error){
        const code=String(error?.code||'').toUpperCase(),status=Number(error?.status||0);
        const transient=error?.timeout===true||code==='REQUEST_TIMEOUT'||error?.name==='TypeError'||[429,502,503,504].includes(status);
        if(attempt||controller.signal.aborted||!current()||!transient||code==='MAINTENANCE'||error?.maintenance?.active)throw error;
      }
    }
  })();
  return Promise.race([request,deadline]).finally(()=>clearTimeout(timer));
}
function prepareWorkshopEntryRead(){
  if(!API_TOKEN){workshopEntryRead=null;return;}
  const read={token:API_TOKEN,epoch:PLAYER_STATE_MUTATION_EPOCH,consumedAt:null};
  read.result=requestWorkshopEntryState({current:()=>workshopEntryRead===read&&read.token===API_TOKEN&&read.epoch===PLAYER_STATE_MUTATION_EPOCH}).then(data=>{
    return {data};
  },error=>({error})); // Asset failure/navigation must not leave an unhandled rejection.
  workshopEntryRead=read;
}
async function consumeWorkshopEntryRead({fresh=false}={}){
  const current=read=>read&&read.token===API_TOKEN&&read.epoch===PLAYER_STATE_MUTATION_EPOCH;
  if(fresh||!current(workshopEntryRead)||(workshopEntryRead.consumedAt!==null&&Date.now()-workshopEntryRead.consumedAt>WORKSHOP_ENTRY_MAX_AGE_MS))prepareWorkshopEntryRead();
  const read=workshopEntryRead;
  if(!read)return requestWorkshopEntryState();
  const result=await read.result;
  if(!current(read))return consumeWorkshopEntryRead();
  if(result.error){
    if(workshopEntryRead===read)workshopEntryRead=null;
    throw result.error;
  }
  // Slow asset downloads must not expire a response before its first use.
  read.consumedAt??=Date.now();
  return result.data;
}
window.consumeWorkshopEntryRead=consumeWorkshopEntryRead;
function loadFeatureStyle(href){
  const existing=[...document.querySelectorAll('link[rel="stylesheet"]')].find(link=>link.getAttribute('href')===href);
  if(existing?.dataset.cnineFeatureStyle==='1'&&existing.dataset.loaded!=='1')return new Promise((resolve,reject)=>{existing.addEventListener('load',()=>resolve(),{once:true});existing.addEventListener('error',()=>reject(new Error(`스타일 리소스를 불러오지 못했습니다: ${href}`)),{once:true})});
  if(existing)return Promise.resolve();
  return new Promise((resolve,reject)=>{const link=document.createElement('link');link.rel='stylesheet';link.href=href;link.dataset.cnineFeatureStyle='1';link.onload=()=>{link.dataset.loaded='1';resolve()};link.onerror=()=>{link.remove();reject(new Error(`스타일 리소스를 불러오지 못했습니다: ${href}`))};document.head.appendChild(link)});
}
function loadFeatureScript(src){
  const existing=[...document.scripts].find(script=>script.getAttribute('src')===src);
  if(existing?.dataset.loaded==='1')return Promise.resolve();
  if(existing)return new Promise((resolve,reject)=>{existing.addEventListener('load',()=>resolve(),{once:true});existing.addEventListener('error',()=>reject(new Error(`스크립트 리소스를 불러오지 못했습니다: ${src}`)),{once:true})});
  return new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=src;script.async=false;script.dataset.cnineFeatureScript='1';script.onload=()=>{script.dataset.loaded='1';resolve()};script.onerror=()=>{script.remove();reject(new Error(`스크립트 리소스를 불러오지 못했습니다: ${src}`))};document.body.appendChild(script)});
}
let battleFeatureRecoverySequence=0;
function refreshBattleFeatureRuntime(){
  const token=Date.now().toString(36)+'-'+(++battleFeatureRecoverySequence);
  const sources=FEATURE_RESOURCE_MANIFEST.battleV2.scripts.filter(src=>/\/(?:project-v-pixi-battle\.bundle|battle-v3-live)\.js(?:\?|$)/.test(src));
  return Promise.all(sources.map(src=>loadFeatureScript(src+'&battleRecovery='+token)));
}
function ensureFeatureResources(key){
  const manifest=FEATURE_RESOURCE_MANIFEST[key];if(!manifest)return Promise.reject(new Error(`알 수 없는 기능 리소스입니다: ${key}`));
  if(featureResourcesReady(key))return Promise.resolve();
  if(featureResourcePromises.has(key))return featureResourcePromises.get(key);
  manifest.prepare?.();
  // async=false keeps dependency execution order while every request starts
  // together, removing the old seven-file V3 download waterfall.
  const styles=Promise.all((manifest.styles||[]).map(loadFeatureStyle)).then(()=>{featureStylesReady.add(key)});
  const scripts=()=>Promise.all((manifest.scripts||[]).map(loadFeatureScript));
  // Independent view scripts can download alongside CSS. Mount after both finish.
  const assets=manifest.parallelStyles?Promise.all([styles,scripts()]):styles.then(scripts);
  const initialize=async()=>{await manifest.initialize?.();if(!manifest.ready())throw new Error(`${key} 기능 초기화에 실패했습니다.`)};
  const request=assets.then(async()=>{
    try{await initialize();}
    catch(error){
      if(key!=='battleV2')throw error;
      // A cached wrapper can request an obsolete engine after deployment. Reload
      // both halves together once; callers still wait before creating a battle.
      try{await refreshBattleFeatureRuntime();await initialize();}
      catch(cause){throw Object.assign(new Error('전투 리소스를 준비하지 못했습니다. 화면을 새로고침한 뒤 다시 시도해 주세요.',{cause}),{code:'BATTLE_RESOURCE_RECOVERY_FAILED'});}
    }
  }).finally(()=>{featureResourcePromises.delete(key)});
  featureResourcePromises.set(key,request);return request;
}
function featureKeyForTab(tab){return tab==='hideout'?'hideout':tab==='season'?'season':tab==='character'?'character':tab==='avatar'?'avatar':tab==='workshop'?'workshop':tab==='alchemy'?'alchemy':tab==='scrapyard'?'scrapyard':['dex','inventory'].includes(tab)?'dexTools':tab==='auction'?'auction':tab==='soopketland'?'soopketland':['battle','pvp'].includes(tab)?'battleV2':''}
// V1803: 전투 화면의 카드 스프라이트는 실제로 58~112 CSS px 로 그려진다(battle-v3-live 의 카드 폭).
// 그런데 지금까지 도감 원본 이미지를 그대로 받고 있었다 — 평균 334KB, 가장 큰 것은 9.4MB.
// 5장 덱이면 매 전투마다 약 1.7MB 다. 게다가 도감 화면은 384px 변형(평균 9~13KB)을 쓰기 때문에
// URL 이 달라 캐시도 공유되지 않아, 전투에 들어갈 때마다 새로 받았다.
//
// 같은 384px 변형을 전투에서도 쓰면 1,668KB → 45KB 로 줄고 화질 손실은 없다(384 ≥ 112 × DPR3 = 336).
// 심지어 도감을 한 번이라도 봤다면 이미 브라우저 캐시에 있다.
// 형식은 webp 로 고정한다. avif 가 4KB 더 작지만 지원 판별 코드가 필요하고,
// 334KB → 13KB 앞에서 그 차이는 의미가 없다.
// 화면에 필요한 최소 폭을 고른다. battle-v3-live 의 fallbackCardWidth 와 같은 기준이다.
//   좁은 화면(<=760px) 카드 폭 66px, 그 외 최대 112px.
// GPU 텍스처는 폭의 제곱으로 커진다 — 192 변형은 384 변형의 4분의 1 메모리다.
// 저사양 기기가 대부분인 DPR 2 환경에서 이 차이가 크다.
function battleSpriteWidth(){
  const dpr=Math.min(3,Math.max(1,Number(window.devicePixelRatio)||1));
  const viewport=Number(window.innerWidth||document.documentElement?.clientWidth||1280);
  const cardCss=viewport<=760?66:112;
  return cardCss*dpr<=192?192:384;
}
const BATTLE_SPRITE_WIDTH_DEFAULT=384;
function battleSpriteUrl(source,width){
  const raw=String(source||'').trim();
  if(!raw||/^(?:data:|blob:|https?:)/i.test(raw))return raw;
  const normalized=raw.replaceAll('\\','/').replace(/^\/+/,'').split('?',1)[0];
  // Pixi 전장 SD 스프라이트는 경로 하나가 변형 하나에 직접 대응한다(768 webp 고정).
  const sprite=window.CNineResponsiveBattleSprites?.[normalized];
  if(sprite)return sprite;
  const base=window.CNineResponsiveCardImages?.[normalized];
  if(!base)return raw;                       // 변형이 없는 카드는 원본 그대로 (회귀 없음)
  const target=Number(width)>0?Number(width):battleSpriteWidth();
  return `${base}-${target<=192?192:384}.webp`;
}
window.cnineBattleSpriteUrl=battleSpriteUrl;

const BATTLE_PREWARMED_IMAGES = new Set();
function prewarmBattleImage(url){
  // 렌더러가 실제로 쓸 URL 을 그대로 데워야 한다. 원본을 데우면 두 번 받게 된다.
  const source=battleSpriteUrl(String(url||'').trim());
  if(!source||BATTLE_PREWARMED_IMAGES.has(source))return;
  BATTLE_PREWARMED_IMAGES.add(source);
  const image=new Image();
  image.decoding='async';
  image.src=source;
}
async function warmBattleArtAssets(){
  const adapters=[window.ProjectVBattleArt,window.ProjectVMonsterBattleArt,window.ProjectVTierBattleArt].filter(Boolean);
  await Promise.all(adapters.map(adapter=>Promise.resolve(adapter.ready?.()).catch(error=>console.warn('전투 아트 매니페스트 사전 로딩 실패:',error))));
  const selectedMonster=(battleState.monsters||[]).find(monster=>Number(monster.id)===Number(battleState.selectedMonster));
  const deck=(battleState.deck||[]).map(id=>cards.find(card=>String(card.id)===String(id))).filter(Boolean);
  for(const card of deck){
    const battleCard={...card,cardId:card.cardId||card.id};
    const art=window.ProjectVBattleArt?.resolveForBattle?.(battleCard)||window.ProjectVTierBattleArt?.resolveForV3?.(battleCard);
    prewarmBattleImage(art?.primaryUrl||card.imageBattle||card.battleImage||card.imageUrl||card.image_url||card.image);
  }
  if(selectedMonster){
    const art=window.ProjectVMonsterBattleArt?.resolveForV3?.(selectedMonster,{mode:selectedMonster.mode||'HUNT'});
    prewarmBattleImage(art?.primaryUrl||selectedMonster.imageBattle||selectedMonster.battleImage||selectedMonster.image);
  }
  prewarmBattleImage('/assets/effects/SKILL-v1497.webp');
}
// V1785: 데스크톱은 nav 호버 시점에 warmFeatureForTab 으로 미리 받지만
// 모바일에는 호버가 없어 '전투' 탭을 누르는 순간 V3 번들(731KB)+어댑터 6개가 한꺼번에 내려온다.
// 유휴 시간에 rel=prefetch 로 미리 받아두면 실제 진입 때 네트워크 대기가 사라진다.
// prefetch 는 브라우저 우선순위가 가장 낮아 초기 렌더/로그인 요청을 방해하지 않는다.
let battleBundlePrefetchStarted=false;
function prefetchBattleBundleWhenIdle(){
  if(battleBundlePrefetchStarted)return;
  const connection=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
  if(connection?.saveData)return;                                   // 데이터 절약 모드 존중
  if(/(^|-)2g$/i.test(String(connection?.effectiveType||'')))return; // 저속 회선에서는 생략
  battleBundlePrefetchStarted=true;
  const idle=window.requestIdleCallback||(callback=>setTimeout(callback,2500));
  idle(()=>{
    const sources=[...(FEATURE_RESOURCE_MANIFEST.battleV2?.scripts||[]),...(FEATURE_RESOURCE_MANIFEST.battleV2?.styles||[])];
    // href 에 ?v=... 가 들어 있어 속성 선택자로 조회하면 이스케이프가 까다롭다.
    // 이미 붙인 prefetch 링크는 dataset 으로 모아 비교한다.
    const already=new Set([...document.querySelectorAll('link[data-cnine-battle-prefetch="1"]')].map(node=>node.getAttribute('href')));
    for(const src of sources){
      if(already.has(src))continue;
      if([...document.scripts].some(script=>script.getAttribute('src')===src))continue;
      const link=document.createElement('link');
      link.rel='prefetch';
      link.as=src.includes('.css')?'style':'script';
      link.href=src;
      link.dataset.cnineBattlePrefetch='1';
      document.head.appendChild(link);
    }
  },{timeout:8000});
}
window.prefetchBattleBundleWhenIdle=prefetchBattleBundleWhenIdle;
function warmFeatureForTab(tab,deckIntent=true){
  if(tab==='pvp'){prefetchBattleBundleWhenIdle();return;}
  // The PVE deck screen only needs card frames. Start the renderer when a hunt is opened.
  if(tab==='battle'&&deckIntent&&getPveViewMode()==='deck'){prefetchBattleBundleWhenIdle();return;}
  const key=featureKeyForTab(tab);if(!key)return;
  const resources=ensureFeatureResources(key);
  if(key==='battleV2')resources.then(()=>warmBattleArtAssets()).catch(error=>console.warn(`${key} 리소스 사전 로딩 실패:`,error));
  else resources.catch(error=>console.warn(`${key} 리소스 사전 로딩 실패:`,error));
}
function featureRouteLoadingHtml(tab){const label=tab==='season'?'S1 불멸의 왕':tab==='upgrade'?'일괄 강화':tab==='auction'?'경매장':tab==='soopketland'?'리버스랜드':tab==='character'?'장비·칭호':tab==='avatar'?'아바타':tab==='workshop'?'제작소':tab==='alchemy'?'연금 공방':tab==='scrapyard'?'폐차장 원정':'게임 화면';return `<section class="route-feature-loader" aria-live="polite"><span></span><b>${label} 리소스를 준비하는 중...</b><small>현재 화면에 필요한 파일만 불러오고 있습니다.</small></section>`}
function featureRouteErrorHtml(tab,message){return `<section class="route-feature-loader is-error"><b>${escapeHtml(message||'화면을 불러오지 못했습니다.')}</b><button type="button" class="btn" data-feature-retry="${escapeHtml(tab)}">다시 시도</button></section>`}
window.ensureFeatureResources=ensureFeatureResources;
async function openHideoutPlunder(){
  const token=API_TOKEN,render=shellRenderSeq;
  if(!token||isPrisonLocked())return;
  await ensureFeatureResources('hideout');
  if(token!==API_TOKEN||render!==shellRenderSeq||isPrisonLocked())return;
  const user=loadUser();
  if(user)await window.PersonalHideout.openRaid(user.serverUserId||user.id||user.userId,true);
}

let shellRenderSeq=0,shellRouteStart=null,shellRouteEnd=null;
function locateShellRouteMarkers(){
  if(shellRouteStart?.isConnected&&shellRouteEnd?.isConnected)return true;
  shellRouteStart=null;shellRouteEnd=null;
  const page=document.querySelector('main.page[data-cnine-shell="1"]');if(!page)return false;
  const walker=document.createTreeWalker(page,NodeFilter.SHOW_COMMENT);
  while(walker.nextNode()){
    if(walker.currentNode.data==='cnine-route-start')shellRouteStart=walker.currentNode;
    if(walker.currentNode.data==='cnine-route-end')shellRouteEnd=walker.currentNode;
  }
  return Boolean(shellRouteStart&&shellRouteEnd);
}
function replaceShellRoute(html){
  if(!locateShellRouteMarkers())return false;
  const range=document.createRange();
  range.setStartAfter(shellRouteStart);range.setEndBefore(shellRouteEnd);range.deleteContents();
  const template=document.createElement('template');template.innerHTML=html;
  shellRouteEnd.parentNode.insertBefore(template.content,shellRouteEnd);
  return true;
}
function cleanupShellRoute(fromTab,toTab){
  try{window.dispatchEvent(new CustomEvent('cnine:route-will-change',{detail:{from:fromTab||'',to:toTab||''}}))}catch(_){}
  try{document.querySelectorAll('video,audio').forEach(media=>{if(!media.paused)media.pause()})}catch(_){}
  try{window.__battleV2LiveCleanup?.()}catch(_){}
  const modal=document.getElementById('modal');
  if(modal){try{modal.__battleV2Renderer?.destroy?.()}catch(_){}modal.__battleV2Renderer=null;modal.onclick=null;modal.className='modal';modal.innerHTML=''}
}
function bindPersistentDesktopNavigation(header){
  if(!header||header.dataset.cnineNavBound==='1')return;
  header.dataset.cnineNavBound='1';
  const syncOpenState=()=>header.classList.toggle('nav-menu-open',Boolean(header.querySelector('.main-nav-group.open')));
  const closeGroups=(except=null)=>{header.querySelectorAll('.main-nav-group.open').forEach(group=>{if(group!==except){group.classList.remove('open');group.querySelector('.main-nav-trigger')?.setAttribute('aria-expanded','false')}});syncOpenState()};
  header.addEventListener('click',event=>{
    const tabButton=event.target.closest('.main-nav [data-tab]');
    if(tabButton){closeGroups();const next=tabButton.dataset.tab;warmFeatureForTab(next);if(next&&next!==runtimeCommandContext)renderShell(next);return}
    const trigger=event.target.closest('.main-nav-trigger');if(!trigger)return;
    event.stopPropagation();const group=trigger.closest('.main-nav-group'),willOpen=!group.classList.contains('open');closeGroups(group);group.classList.toggle('open',willOpen);trigger.setAttribute('aria-expanded',String(willOpen));syncOpenState();
  });
  const warmFromEvent=event=>{const button=event.target.closest?.('.main-nav [data-tab]');if(button)warmFeatureForTab(button.dataset.tab)};
  header.addEventListener('pointerover',warmFromEvent,{passive:true});header.addEventListener('focusin',warmFromEvent);
  document.addEventListener('click',event=>{if(!event.target.closest('.main-nav'))closeGroups()});
}
// V1797: 유저 화면에서 막아 둔 기능. 다시 열 때는 여기서 해당 항목만 지우면 된다.
// 서버 신청 API 는 별개 스위치(관리자 대시보드 → 미네랄 교환 ON/OFF)로 막아야 하며,
// 이미 접수된 신청의 관리자 승인·거절은 그 스위치와 무관하게 계속 동작한다.
const BLOCKED_USER_TABS={
  mineral:{title:'교환소 이용 불가',message:'현재는 이용이 불가능합니다.'}
};
function blockedTabNotice(tab){return window.CNineStorePolicy?.allowsRoute(tab)===false?{title:'이용할 수 없는 콘텐츠',message:'이 스토어 버전에서는 제공하지 않는 콘텐츠입니다.'}:BLOCKED_USER_TABS[String(tab||'')]||null}
function showBlockedFeatureModal(notice){
  if(!notice)return;
  document.getElementById('featureBlockedModal')?.remove();
  const modal=document.createElement('div');
  modal.id='featureBlockedModal';
  modal.className='modal show feature-blocked-modal';
  modal.setAttribute('role','alertdialog');
  modal.setAttribute('aria-modal','true');
  modal.innerHTML=`<div class="modal-panel feature-blocked-panel">
    <span class="feature-blocked-icon" aria-hidden="true">⛔</span>
    <h2>${escapeHtml(notice.title)}</h2>
    <p>${escapeHtml(notice.message)}</p>
    <button type="button" class="btn" data-feature-blocked-close>확인</button>
  </div>`;
  const onKey=event=>{if(event.key==='Escape')close()};
  const close=()=>{document.removeEventListener('keydown',onKey);modal.remove()};
  modal.addEventListener('click',event=>{if(event.target===modal||event.target.closest('[data-feature-blocked-close]'))close()});
  document.addEventListener('keydown',onKey);
  document.body.appendChild(modal);
  modal.querySelector('[data-feature-blocked-close]')?.focus();
}
// V21 셸 어댑터(soopketmon-v21-exact-shell-adapter.js)는 renderShell 을 감싸서
//   const result = nativeRenderShell.apply(...);   // ← 우리가 여기서 안 그리고 빠져나온다
//   currentRoute = requested;                      // ← 그래도 라우트는 'mineral' 로 덮인다
//   scheduleEnhance(currentRoute);                 // ← 헤더만 "교환소" 로 다시 그린다
// 이렇게 동작한다. 그래서 그냥 return 하면 "헤더는 교환소, 본문은 로비" 로 어긋나
// 로비가 주저앉은 것처럼 보인다. 어댑터가 아직 알고 있는 직전 라우트(보통 home)로
// 되돌려 준다. 어댑터가 라우트를 덮어쓴 뒤에 실행되어야 하므로 다음 태스크로 미룬다.
function restoreShellRouteAfterBlock(){
  const shell=window.SoopketmonV21ExactShell;
  if(typeof shell?.navigate!=='function')return;      // 어댑터가 없으면 되돌릴 것도 없다
  const restore=shell.currentRoute;
  // 막아 둔 메뉴로 되돌리면 팝업이 무한히 다시 뜬다.
  if(!restore||blockedTabNotice(restore))return void setTimeout(()=>{try{shell.navigate('home')?.catch?.(()=>{})}catch(_){}},0);
  setTimeout(()=>{try{shell.navigate(restore)?.catch?.(()=>{})}catch(_){}},0);
}
// 누르기 전에도 막힌 메뉴라는 걸 알 수 있게 표시한다(문의를 줄이는 목적).
function markBlockedTabButtons(){
  document.querySelectorAll('[data-tab],[data-mobile-tab]').forEach(button=>{
    if(window.CNineStorePolicy?.allowsRoute(button.dataset.tab||button.dataset.mobileTab)===false){button.remove();return;}
    const blocked=Boolean(blockedTabNotice(button.dataset.tab||button.dataset.mobileTab));
    button.classList.toggle('is-tab-blocked',blocked);
    if(blocked)button.setAttribute('aria-disabled','true');else button.removeAttribute('aria-disabled');
  });
}
function renderShell(tab,routeOptions={}) {
  if(window.CNineStorePolicy?.allowsRoute(tab)===false)tab='buy';
  window.__activeApocalypseAttempt?.abandon();
  if(['treasury','idle','prediction','prisoncamp'].includes(tab))tab='battle';
  if(document.getElementById('magicSystemRoot')&&tab!=='magic'&&window.MagicWorkbench&&!window.MagicWorkbench.canLeave())return false;
  if(document.getElementById('pvpDeckSlots')&&tab!=='pvp'){
    if(pvpState.saving)return false;
    if(pvpDeckHasUnsavedChanges()&&!confirm('저장하지 않은 덱·마법카드 편성이 있습니다. 변경사항을 버리고 이동할까요?'))return false;
  }
  const renderStarted=performance.now(),previousTab=runtimeCommandContext;
  if(isPrisonLocked())return renderLockedPrison();
  if(tab==='battle'&&['deck','hunt'].includes(routeOptions?.pveMode))setPveViewMode(routeOptions.pveMode);
  document.body.classList.remove('prison-locked');
  if(tab!=='prison')stopPrisonWatch();
  // V1298: 화면을 떠난 뒤 도착한 레이드 상태 응답/결과 타이머가 새 화면을 다시 덮지 못하게 먼저 무효화한다.
  try{invalidateRaidUiState({clearSelection:true,stopClaimRetry:true})}catch(_){}
  const renderSeq=++shellRenderSeq;
  document.body.classList.remove('mobile-menu-open');
  if(tab==='pvp'&&!pvpFeatureEnabled)tab='buy';
  if(tab==='clan'&&!clanFeatureVisible())tab='buy';
  if(tab==='avatar'&&!avatarFeatureVisible())tab='buy';
  if(tab==='alchemy'&&!alchemyFeatureVisible())tab='buy';
  // V1797: 막아 둔 메뉴는 화면 자체를 그리지 않고 안내 팝업만 띄운다.
  const blockedNotice=blockedTabNotice(tab);
  if(blockedNotice){
    showBlockedFeatureModal(blockedNotice);
    // 보던 화면이 있으면 그대로 두고 팝업만 올린다.
    if(previousTab&&previousTab!==tab){restoreShellRouteAfterBlock();return}
    // 첫 진입(딥링크 등)이라 그려진 화면이 없으면 빈 화면이 되지 않게 기본 탭으로 보낸다.
    tab='buy';
  }
  window.IconFusion?.dispose();
  if(tab!=='auction'&&typeof window.stopAuctionHouseView==='function')window.stopAuctionHouseView();
  if(tab!=='prediction'&&typeof window.stopCoinPredictionView==='function')window.stopCoinPredictionView();
  if(tab!=='soopketland')window.stopSoopketLandView?.();
  runtimeCommandContext=tab;
  if(tab!=='buy'){
    territoryDraftNotice?.stop();
    clearTimeout(liveOperationsRefreshTimer);
    clearInterval(liveOperationsClockTimer);
    liveOperationsRefreshTimer=liveOperationsClockTimer=0;
  }
  document.body.dataset.contentScope=['battle','scrapyard'].includes(tab)?'pve':['pvp','duo','rank','clan'].includes(tab)?'pvp':['dex','upgrade','evolution','iconfusion','magic'].includes(tab)?'collection':['character','workshop','alchemy','avatar'].includes(tab)?'growth':['buy'].includes(tab)?'store':'system';
  const burningPageActive=burningEventState.enabled===true,burningPageMode=burningMode();
  document.documentElement.classList.toggle('burning-event-active',burningPageActive&&burningPageMode==='BURNING');
  document.documentElement.classList.toggle('hyper-burning-event-active',burningPageActive&&burningPageMode==='HYPER');
  document.documentElement.classList.toggle('miracle-burning-event-active',burningPageActive&&burningPageMode==='MIRACLE');
  if(tab!=='buy'){const notice=document.getElementById('burningActivationNotice');if(notice){try{notice.__burningCleanup?.()}catch(_){}notice.remove()}document.documentElement.classList.remove('burning-notice-open');document.body.classList.remove('burning-notice-open')}
  const user = loadUser();
  if (!user) return renderLogin();
  if(tab==='classicColosseum')document.body.dataset.contentScope='pvp';
  // Read-only public codex, also reachable when the optional V21 router is unavailable.
  if(tab==='mercenaryDex'){window.location.assign('/mercenary-codex/');return;}
  // V1803: 로비 BGM 은 로비에서만 난다.
  // V21 어댑터가 renderShell 을 감싸고 있어서, 로비를 그릴 때 이 함수에 들어오는 tab 은
  // 'home' 이 아니라 'buy' 다(exactRenderShell 이 requested==='home' 을 'buy' 로 바꿔 부른다).
  // 그래서 tab 값으로 판단하지 않고, 어댑터가 화면을 다 그린 다음 프레임에
  // BGM 쪽이 실제 화면을 보고 스스로 판단하게 한다.
  if(window.lobbyBgm)requestAnimationFrame(()=>{try{window.lobbyBgm.syncRoute()}catch(_){}});
  if(tab!=='hideout')window.PersonalHideout?.destroy();
  const routeFeatureKey=featureKeyForTab(tab),routeFeatureReady=routeFeatureKey?featureResourcesReady(routeFeatureKey):true;
  if(tab!=='season'||(pendingSeasonRead&&!pendingSeasonRead.current()))discardSeasonEntryRead();
  if(tab==='season'&&!routeFeatureReady)prepareSeasonEntryRead();
  if(tab!=='workshop')workshopEntryRead=null;
  else if(previousTab!=='workshop')prepareWorkshopEntryRead();
  if(tab!=='workshop')workshopEntrySection=null;
  else if(['VEHICLE','SYNTHESIS'].includes(routeOptions.workshopSection))workshopEntrySection=routeOptions.workshopSection;
  const views = { hideout:(...args)=>(routeFeatureReady&&window.PersonalHideout?window.PersonalHideout.view(...args):featureRouteLoadingHtml('hideout')), season:(...args)=>(routeFeatureReady&&window.SeasonS1?window.SeasonS1.view(...args):featureRouteLoadingHtml('season')), iconfusion:()=>window.IconFusion.view(), buy: buyView, dex: dexView, upgrade:(typeof window.bulkEnhancementView==='function'?window.bulkEnhancementView:(user)=>`${summaryBar(user)}${featureRouteLoadingHtml('upgrade')}`), evolution:(typeof window.evolutionView==='function'?window.evolutionView:buyView), battle: battleView, scrapyard:(...args)=>(routeFeatureReady&&typeof window.scrapyardView==='function'?window.scrapyardView(...args):featureRouteLoadingHtml('scrapyard')), pvp: pvpView, duo:()=>'<div id="rankedDuoRoot" aria-live="polite">듀오 시즌을 불러오는 중...</div>', clan:(user)=>`${summaryBar(user)}${typeof window.ClanV1?.view==='function'?window.ClanV1.view(user):'<section class="clan-shell"><div class="clan-error"><h2>클랜 모듈을 불러오지 못했습니다</h2></div></section>'}`, magic: magicView, character:(...args)=>(routeFeatureReady&&typeof window.characterView==='function'?window.characterView(...args):featureRouteLoadingHtml('character')), avatar:(...args)=>(routeFeatureReady&&typeof window.avatarShopView==='function'?window.avatarShopView(...args):featureRouteLoadingHtml('avatar')), workshop:(...args)=>(routeFeatureReady&&typeof window.workshopView==='function'?window.workshopView(...args):featureRouteLoadingHtml('workshop')), alchemy:(...args)=>(routeFeatureReady&&typeof window.alchemyView==='function'?window.alchemyView(...args):featureRouteLoadingHtml('alchemy')), attendance: attendanceView, dailyquest: dailyQuestView, comeback: comebackView, messages: messagesView, rank: rankView, levelRanking:()=>'<rc-level-ranking>레벨 랭킹을 불러오는 중입니다.</rc-level-ranking>', auction:(...args)=>(routeFeatureReady&&typeof window.auctionHouseView==='function'?window.auctionHouseView(...args):featureRouteLoadingHtml('auction')), soopketland:(...args)=>(routeFeatureReady&&typeof window.soopketLandView==='function'?window.soopketLandView(...args):featureRouteLoadingHtml('soopketland')), mineral: mineralExchangeView, inventory: inventoryView, prison: prisonView, coup:()=>window.CoupPalace.view() };
  const battleActive=['battle','scrapyard','pvp','duo','rank','clan'].includes(tab),rewardActive=['season','attendance','dailyquest','comeback','messages','mineral'].includes(tab),collectionActive=['dex','upgrade','evolution','iconfusion','magic'].includes(tab),characterActive=['character','workshop','alchemy','avatar'].includes(tab),marketActive=['auction'].includes(tab),administrationActive=['prison','soopketland','coup'].includes(tab);
  views.classicColosseum=()=>'<div id="classicColosseumRoot" aria-live="polite">클래식 멸망전을 불러오는 중...</div>';
  const navHtml=`<nav class="main-nav" aria-label="주요 메뉴">
    <button class="main-nav-item ${tab==='buy'?'active':''}" type="button" data-tab="buy"><span class="main-nav-icon">▣</span><b>카드·상점</b></button>
    <div class="main-nav-group ${collectionActive?'active':''}" data-nav-group="collection">
      <button class="main-nav-item main-nav-trigger" type="button" aria-expanded="false"><span class="main-nav-icon">▤</span><b>도감·강화</b><i>⌄</i></button>
      <div class="main-nav-dropdown" role="menu">
        <button type="button" data-tab="dex"><span>멤버별 카드 수집 현황</span><b>카드 도감</b></button>
        <button type="button" data-tab="mercenaryDex"><span>용병 원화·전투 모습·상세 정보</span><b>용병도감</b></button>
        <button type="button" data-tab="upgrade"><span>여러 카드 선택·목표 단계 자동 진행</span><b>일괄 강화</b></button>
        <button type="button" data-tab="evolution"><span>상위 등급 카드 진화</span><b>카드 진화</b></button>
        <button type="button" data-tab="iconfusion"><span>전설을 넘어서는 아이콘</span><b>아이콘 합성</b></button>
        ${magicSystemState.visible?'<button type="button" data-tab="magic"><span>PVE·PVP 마법카드 편성</span><b>마법카드</b></button>':''}
      </div>
    </div>
    <div class="main-nav-group ${battleActive?'active':''}" data-nav-group="battle">
      <button class="main-nav-item main-nav-trigger" type="button" aria-expanded="false"><span class="main-nav-icon">⚔</span><b>전투</b><i>⌄</i></button>
      <div class="main-nav-dropdown" role="menu">
        <button type="button" data-tab="duo"><span>두 명이 함께하는 비동기 시즌</span><b>랭크 듀오</b></button><button type="button" data-tab="battle"><span>덱 편성·토벌·레이드·특수전</span><b>PVE 전투</b></button>
        <button type="button" data-tab="classicColosseum"><span>전부 +10 대여 · 운영자 초대 1:1</span><b>클래식 멸망전</b></button>
        <button type="button" data-v21-route="escort"><span>V3 장갑 수송차 호위전</span><b>호송작전</b></button>
        <button type="button" data-v21-route="scrapyard"><span>PVE 전용 원정과 보상</span><b>폐차장 원정</b></button>
        ${pvpFeatureEnabled?'<button type="button" data-tab="pvp"><span>자동 균형 매칭</span><b>PVP·경쟁</b></button><button type="button" data-tab="rank"><span>현재 시즌 순위</span><b>시즌 랭킹</b></button>':''}
        ${clanFeatureVisible()?'<button type="button" data-tab="clan"><span>클랜 본부 · 아지트</span><b>클랜</b></button>':''}
      </div>
    </div>
    <div class="main-nav-group ${characterActive?'active':''}" data-nav-group="character">
      <button class="main-nav-item main-nav-trigger" type="button" aria-expanded="false"><span class="main-nav-icon">⚙</span><b>성장·제작</b><i>⌄</i></button>
      <div class="main-nav-dropdown" role="menu">
        <button type="button" data-tab="character"><span>착용 장비와 이동수단 관리</span><b>장비·칭호·차고</b></button>
        <button type="button" data-tab="workshop"><span>차량 제작과 장비 합성</span><b>제작소</b></button>
        ${alchemyFeatureVisible()?'<button type="button" data-tab="alchemy"><span>중복 자산을 새 보상으로 연성</span><b>연금술</b></button>':''}
        ${avatarFeatureVisible()?'<button type="button" data-tab="avatar"><span>아바타 아카이브·외형 적용</span><b>아바타</b></button>':''}
      </div>
    </div>
    <div class="main-nav-group ${rewardActive?'active':''}" data-nav-group="reward">
      <button class="main-nav-item main-nav-trigger" type="button" aria-expanded="false"><span class="main-nav-icon">R</span><b>보상</b><i>⌄</i>${messageBadgeMarkup()}</button>
      <div class="main-nav-dropdown" role="menu">
        <button type="button" data-tab="hideout"><span>가구 · 트로피 · 시설 성장</span><b>나의 은신처</b></button><button type="button" data-tab="attendance"><span>접속 보상·쿠폰 입력</span><b>접속 보상</b></button>
        <button type="button" data-tab="season"><span>PVE · PVP 성장과 제작</span><b>S1 불멸의 왕</b></button><button type="button" data-tab="comeback"><span>복귀 보급품과 후속 임무</span><b>컴백 유저</b></button><button type="button" data-tab="dailyquest"><span>매일·매주 달성하는 목표</span><b>일일·주간 퀘스트</b></button>
        <button type="button" data-tab="messages"><span>운영 메시지</span><b>메시지함</b>${messageBadgeMarkup()}</button>
        <button type="button" data-tab="mineral"><span>미네랄 기부 교환 신청</span><b>교환소</b></button>
      </div>
    </div>
    <div class="main-nav-group ${marketActive?'active':''}" data-nav-group="market">
      <button class="main-nav-item main-nav-trigger" type="button" aria-expanded="false"><span class="main-nav-icon">M</span><b>경매장</b><i>⌄</i></button>
      <div class="main-nav-dropdown" role="menu">

        <button type="button" data-tab="auction"><span>실시간 입찰·낙찰</span><b>경매장</b></button>
      </div>
    </div>
    <div class="main-nav-group ${administrationActive?'active':''}" data-nav-group="administration">
      <button class="main-nav-item main-nav-trigger" type="button" aria-expanded="false"><span class="main-nav-icon">A</span><b>행정부</b><i>⌄</i></button>
      <div class="main-nav-dropdown" role="menu"><button type="button" data-tab="coup"><span>황궁 영토전·족장 국민 재판</span><b>쿠데타</b></button><button type="button" data-tab="soopketland"><span>스트리머 전용 방송 이벤트</span><b>리버스랜드</b></button><button type="button" data-tab="prison"><span>행정부 제재 현황</span><b>감옥</b></button></div>
    </div>
  </nav>`;
  const lobbyFrameOnly=tab==='buy'&&routeOptions?.lobbyFrameOnly===true;
  const routeHtml=lobbyFrameOnly?'':`${mobileNavigationHtml(tab)}${tab==='workshop'&&routeFeatureReady?window.workshopView(user,{workshopSection:workshopEntrySection}):(views[tab]||buyView)(user)}`;
  if(tab==='workshop'&&routeFeatureReady)workshopEntrySection=null;
  const existingShell=locateShellRouteMarkers();
  if(existingShell){
    cleanupShellRoute(previousTab,tab);
    const currentNav=document.querySelector('main.page[data-cnine-shell="1"] .main-nav');
    if(currentNav){const template=document.createElement('template');template.innerHTML=navHtml;currentNav.replaceWith(template.content.firstElementChild)}
    replaceShellRoute(routeHtml);
  }else{
    app.innerHTML = `<main class="page" data-cnine-shell="1"><header class="header"><div class="brand">${responsiveLogoImage('brand-logo')}<button type="button" class="fullscreen-play-link" data-fullscreen-play aria-label="전체화면 모드" aria-pressed="false" title="전체화면 모드"><span>⛶</span><b>전체화면</b></button><div><p class="eyebrow">REVERSE CALL CARD COLLECTION</p><h1>리버스콜 카드뽑기</h1></div></div>${navHtml}</header><!--cnine-route-start-->${routeHtml}<!--cnine-route-end--></main><div id="modal" class="modal"></div>`;
    shellRouteStart=null;shellRouteEnd=null;locateShellRouteMarkers();
  }
  const header=document.querySelector('main.page[data-cnine-shell="1"] .header');
  bindPersistentDesktopNavigation(header);if(header?.dataset.fullscreenBound!=='1'){header.dataset.fullscreenBound='1';bindFullscreenPlayLink(header)}
  bindMobileNavigation();
  markBlockedTabButtons();
  const routeWaitsForFeature=['hideout','season','auction','soopketland','character','avatar','workshop','alchemy','scrapyard'].includes(tab)&&!routeFeatureReady;
  if(routeWaitsForFeature){
    ensureFeatureResources(routeFeatureKey).then(()=>{if(renderSeq===shellRenderSeq&&runtimeCommandContext===tab)renderShell(tab,routeOptions)}).catch(error=>{
      if(renderSeq!==shellRenderSeq||runtimeCommandContext!==tab)return;
      if(tab==='season')discardSeasonEntryRead();
      replaceShellRoute(`${mobileNavigationHtml(tab)}${featureRouteErrorHtml(tab,error.message)}`);bindMobileNavigation();
      const retry=document.querySelector(`[data-feature-retry="${tab}"]`);if(retry)retry.onclick=()=>{featureResourcePromises.delete(routeFeatureKey);renderShell(tab,routeOptions)};
    });
  }else if(!lobbyFrameOnly)bindView(tab);
  if(['battle','pvp','clan','dex','inventory'].includes(tab))warmFeatureForTab(tab==='clan'?'battle':tab,tab!=='clan');
  try{performance.measure('cnine-route-render',{start:renderStarted,end:performance.now(),detail:{tab,partial:existingShell}})}catch(_){}
  const deferShellLoad=(delay,task)=>setTimeout(()=>{if(renderSeq!==shellRenderSeq)return;try{const result=task();if(result&&typeof result.catch==='function')result.catch(()=>{})}catch(_){}},delay);
  // 공통 상단 정보는 한 번의 경량 요청으로 묶고 30초 캐시를 사용한다.
  deferShellLoad(80,loadShellSummary);
  if(tab==='buy'){
    if(!lobbyFrameOnly)scheduleHalloweenCatalogRefresh();
    deferShellLoad(100,loadLiveOperations);
    deferShellLoad(120,loadHallOfFame);deferShellLoad(700,()=>{if(!pendingPlaydkVerificationToken&&!playdkVerificationInFlight)void openSoopWatchConsent({automatic:true});});
  }
  if(API_MODE&&API_TOKEN)scheduleRuntimeCommandPoll(runtimeCommandPollDelay());
}

function hallOfFameHtml(){return `<section class="soop-hall-of-fame feed-hall-of-fame" id="soopHallOfFame" aria-label="숲카라 명예의 전당"><span class="soop-hall-cup" aria-hidden="true">🏆</span><small id="soopHallTitle">숲카라 명예의 전당</small><b id="soopHallName">🏆 남수단 🏆</b></section>`}
function liveOperationsHtml(surface='store'){
  const compact = surface === 'lobby-clarity';
  const openButton = `<button type="button" class="live-operations-open" data-live-operations-open aria-label="콘텐츠 현황 전체 보기" aria-haspopup="dialog" aria-expanded="false" title="전체 진행 상황 보기">${compact ? '전체 보기' : ''}</button>`;
  const viewport = `<div class="live-operations-viewport"><div class="live-operations-list" data-live-operations-list="${compact?'lobby':''}"><div class="live-operation-empty loading"><span aria-hidden="true"></span><b>콘텐츠 상태 확인 중</b><small>현재 참여 가능한 작전을 불러오고 있습니다.</small></div></div></div>`;
  if (compact) return `<section id="lobby-operations-summary" class="live-operations live-operations-lobby-clarity" data-live-operations-surface="lobby-clarity" aria-label="콘텐츠 현황"><header><b>콘텐츠 현황</b><em data-live-operations-count>확인 중</em></header>${viewport}${openButton}</section>`;
  return `<section class="live-operations live-operations-${escapeHtml(surface)}" aria-label="실시간 콘텐츠 운영 알림" data-live-operations-surface="${escapeHtml(surface)}"><header>${openButton}<i aria-hidden="true"></i><span><small>LIVE OPERATIONS</small><b>작전 진행 알림</b></span><em data-live-operations-count>확인 중</em></header>${viewport}<time>KST</time></section>`;
}
function storeOperationsHtml(){return `${hallOfFameHtml()}${liveOperationsHtml('store')}`}
async function loadHallOfFame(){const hall=document.getElementById('soopHallOfFame');if(!hall)return;if(!API_MODE)return;try{const data=await apiRequest('hall-of-fame',{}, {ttl:30000});if(data.enabled===false){hall.hidden=true;return}hall.hidden=false;const title=document.getElementById('soopHallTitle'),name=document.getElementById('soopHallName');if(title)title.textContent=String(data.title||'숲카라 명예의 전당');if(name)name.textContent=String(data.name||'🏆 남수단 🏆')}catch(error){console.warn('명예의 전당 조회 실패:',error)}}

function summaryBar(user) {
  const coin=Number(user.coin||0).toLocaleString(),shards=Number(user.cardShards||0).toLocaleString(),crystals=Number(user.magicCrystals??magicSystemState.magicCrystals??0).toLocaleString();
  return `<section class="summary-bar">
    <div class="summary-card login-summary"><span class="summary-label">내 계정</span><div class="login-summary-row"><i class="login-dot"></i><b>${playerIdentityHtml(user.nickname,user.serverUserId||user.id)}</b><button id="playerAccountBtn" type="button">내 정보</button></div></div>
    <div class="summary-card currency-summary"><span class="summary-label">보유 재화</span><div class="currency-list"><div class="currency-row coin"><i>◇</i><span>코인</span><b>${coin}</b></div><div class="currency-row shard"><i>✣</i><span>카드 조각</span><b>${shards}</b></div><div class="currency-row crystal"><i>✦</i><span>마법 결정</span><b>${crystals}</b></div></div></div>
    ${magicSystemState.visible?`<button type="button" class="summary-card magic-summary" id="magicSummary"><i class="magic-summary-icon" aria-hidden="true">✦</i><span class="magic-summary-copy"><b>연구소 입장</b></span></button>`:`<div class="summary-card collection-summary"><span class="summary-label">카드 수집</span><div class="collection-summary-value"><b>${ownedIds(user).size}</b><i>/</i><strong>${cards.length}</strong></div><small>전체 도감 수집 현황</small></div>`}
    <button type="button" class="summary-card inventory-summary" id="inventorySummary"><i class="inventory-bag-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7 8V6a5 5 0 0 1 10 0v2M5 8h14l1 13H4L5 8Z"/></svg></i><span class="inventory-summary-copy"><small class="summary-label">보관함</small><b>인벤토리</b><em id="inventorySummaryMeta">보유 내역 확인</em></span><strong id="inventorySummaryBadge" hidden>NEW</strong></button>
  </section>${runtimeCommandContext==='buy'?storeOperationsHtml():''}`;
}

window.addEventListener('storage',event=>{if(event.key==='cnine_hall_of_fame_refresh'){clearApiCache('hall-of-fame');loadHallOfFame()}});

async function loadShellSummary(){
  const inventoryCard=document.getElementById('inventorySummary');if(inventoryCard)inventoryCard.onclick=()=>renderShell('inventory');
  const magicCard=document.getElementById('magicSummary');if(magicCard)magicCard.onclick=()=>renderShell('magic');
  if(!API_MODE)return;
  try{
    const d=await apiRequest('shell/summary',{}, {ttl:30000,timeoutMs:12000});
    window.hideoutPlunderSchedule={hideoutPlunderEnabled:d.hideoutPlunderEnabled,hideoutPlunderWindow:d.hideoutPlunderWindow,serverNow:d.serverNow};
    window.SoopAdventureLobby?.updatePlunder?.(window.hideoutPlunderSchedule);
    const alchemyVisibilityChanged=alchemyFeatureVisible()!==(d.alchemyFeature?.visible===true);
    applyAvatarFeatureState(d.avatarFeature);
    applyAlchemyFeatureState(d.alchemyFeature);
    const inventory=d.inventory||{},meta=document.getElementById('inventorySummaryMeta'),badge=document.getElementById('inventorySummaryBadge');
    updateMessageNewBadges(d.messages?.unread||0);
    if(meta)meta.textContent=Number(inventory.totalQuantity)>0?`보유 ${Number(inventory.totalQuantity).toLocaleString()}개 · ${Number(inventory.ownedTypes)}종`:'획득한 특별 보관품 없음';
    if(badge){badge.hidden=!Number(inventory.unseenTotal);badge.textContent=Number(inventory.unseenTotal)>99?'99+':`NEW ${Number(inventory.unseenTotal||0)}`}
    if(alchemyVisibilityChanged&&runtimeCommandContext!=='alchemy')renderShell(runtimeCommandContext||'buy');
  }catch(error){console.warn('공통 화면 요약 조회 실패:',error)}
}

async function loadInventorySummary(){const card=document.getElementById('inventorySummary');if(!card)return;card.onclick=()=>renderShell('inventory');if(!API_MODE)return;try{const d=await apiRequest('inventory',{}, {ttl:3000}),meta=document.getElementById('inventorySummaryMeta'),badge=document.getElementById('inventorySummaryBadge');if(meta)meta.textContent=d.totalQuantity>0?`보유 ${Number(d.totalQuantity).toLocaleString()}개 · ${Number(d.ownedTypes)}종`:'획득한 특별 보관품 없음';if(badge){badge.hidden=!d.unseenTotal;badge.textContent=d.unseenTotal>99?'99+':`NEW ${d.unseenTotal}`}}catch{}}

const LIVE_OPERATION_META=Object.freeze({
  ORGANIZATION:{label:'클랜',state:'입단 모집',deadline:'모집 마감'},
  ORGANIZATION_FACTION:{label:'세력전',state:'진행 중',deadline:'종료까지'},
  RANKED_DUO:{label:'랭크 듀오',state:'대전중',deadline:'종료까지'},
  TERRITORY:{label:'영토전',state:'작전 진행',deadline:'다음 단계'},
  SEAL:{label:'봉인전',state:'진행 중',deadline:'종료까지'},
  AUCTION:{label:'경매장',state:'입찰 진행',deadline:'종료까지'},
  RAID:{label:'레이드',state:'전투 진행',deadline:'종료까지'},
  COUP:{label:'쿠데타',state:'전투 진행',deadline:'종료까지'}
});
let liveOperationsServerOffset=0,liveOperationsClockTimer=0,liveOperationsRefreshTimer=0;
let liveOperationsItems=[],liveOperationsFailed=false,liveOperationsReady=false;
let territoryDraftNotice,territoryDraftLoading;
function syncTerritoryDraftNotice(){
  const inLobby=()=>runtimeCommandContext==='buy'&&!!API_TOKEN;
  const now=Date.now()+liveOperationsServerOffset;
  const eligible=liveOperationsItems.some(i=>i.kind==='TERRITORY'&&i.entityId&&
    (i.phase==='DRAFT_BATTLE'&&Date.parse(i.deadlineAt)>now||['DRAFT_WAIT','DRAFT_READY'].includes(i.phase)&&Date.parse(i.deadlineAt)-300000<=now));
  if(!inLobby()||!eligible){territoryDraftNotice?.stop();return}
  const update=()=>{if(inLobby())territoryDraftNotice.update(liveOperationsItems,liveOperationsServerOffset)};
  if(territoryDraftNotice){update();return}
  if(!territoryDraftLoading)territoryDraftLoading=import('/js/territory-draft-order.mjs?v=20261109-1').then(m=>{
    territoryDraftNotice=m.createDraftNotice({context:()=>({inLobby:inLobby(),userId:loadUser()?.serverUserId}),
      request:body=>apiRequest('territory-war/draft-order',{method:'POST',body:JSON.stringify(body)},{ttl:0,microcache:false}),
      enter:()=>openLiveOperation('TERRITORY')});update();
  }).catch(()=>{}).finally(()=>{territoryDraftLoading=null});
}
let organizationStartNotice;
function syncOrganizationStartNotice(){
  if(!organizationStartNotice)organizationStartNotice=import('/js/organization-start-notice-20261021.mjs?v=20261025-clan-eight').then(m=>m.createFactionStartNotice({getContext:()=>({userId:loadUser()?.serverUserId,inLobby:runtimeCommandContext==='buy'&&!!API_TOKEN}),onEnter:roundId=>import('/js/organization-faction-window-v1.mjs?v=20261025-clan-eight').then(m=>m.openOrganizationFaction({roundId}))})).catch(()=>{organizationStartNotice=null;return null;});
  organizationStartNotice.then(notice=>notice?.update({items:liveOperationsFailed?[]:liveOperationsItems,offset:liveOperationsServerOffset}));
}
let rankExpPotionState=null,rankExpPotionServerOffset=0;
function setRankExpPotionState(buff){
  const owner=loadUser()?.serverUserId;if(!owner||Number(buff?.userId)!==Number(owner))return;
  if(Number(rankExpPotionState?.userId)===Number(owner)&&Number(rankExpPotionState?.revision)>Number(buff.revision))return;
  rankExpPotionState=buff;const serverAt=Date.parse(buff.serverNow);if(Number.isFinite(serverAt))rankExpPotionServerOffset=serverAt-Date.now();
}
function rankExpPotionRemaining(){
  if(!rankExpPotionState?.active||Number(rankExpPotionState.userId)!==Number(loadUser()?.serverUserId))return 0;
  return Math.max(0,Math.ceil((Date.parse(rankExpPotionState.expiresAt)-(Date.now()+rankExpPotionServerOffset))/1000))||0;
}
function rankExpPotionClock(){const n=rankExpPotionRemaining();return [Math.floor(n/3600),Math.floor(n%3600/60),n%60].map(x=>String(x).padStart(2,'0')).join(':');}
function liveRankExpPotionHtml(){
  if(!rankExpPotionRemaining())return '';
  const multiplier=rankExpPotionState.multiplier;if(![2,3].includes(multiplier))return '';
  return `<article class="live-operation-card live-operation-event kind-rank-exp-potion" role="group" aria-label="계급 경험치 ${multiplier}배 물약 적용 중"><span class="live-operation-icon"><img src="assets/items/rank-exp-potions-20261020/${multiplier}x.webp" alt="" width="44" height="52"></span><span class="live-operation-copy"><small><span class="live-operation-kind">개인 버프</span><em>적용 중</em></small><b>계급 경험치 ×${multiplier}</b><span>계급 경험치 물약</span></span><strong><small>남은 시간</small><b data-rank-potion-countdown>${rankExpPotionClock()}</b></strong></article>`;
}
async function loadRankExpPotionStatus(){
  const owner=loadUser()?.serverUserId;if(!owner||!API_TOKEN){rankExpPotionState=null;return;}
  try{const data=await apiRequest('rank-exp-potion/status',{}, {ttl:0,timeoutMs:7000});if(Number(loadUser()?.serverUserId)===Number(owner))setRankExpPotionState(data.buff);}
  catch(error){if([401,403].includes(Number(error.status)))rankExpPotionState=null;}
}
function liveOperationTimestamp(value){const raw=String(value||'').trim();if(!raw)return NaN;return Date.parse(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(raw)?`${raw.replace(' ','T')}Z`:raw)}
function liveOperationClock(value){const ms=liveOperationTimestamp(value)-(Date.now()+liveOperationsServerOffset);if(!Number.isFinite(ms))return '진행 중';if(ms<=0)return '상태 갱신 중';const seconds=Math.ceil(ms/1000),hours=Math.floor(seconds/3600),minutes=Math.floor((seconds%3600)/60),secs=seconds%60;if(hours>=24)return `${Math.floor(hours/24)}일 ${String(hours%24).padStart(2,'0')}:${String(minutes).padStart(2,'0')}`;return `${String(hours).padStart(2,'0')}:${String(minutes).padStart(2,'0')}:${String(secs).padStart(2,'0')}`}
function liveOperationIcon(kind){if(kind==='ORGANIZATION_FACTION')kind='ORGANIZATION';return ({
  ORGANIZATION:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 3 6v6c0 5 5 8 9 10 4-2 9-5 9-10V6ZM8 11l4-4 4 4-4 6Z"/></svg>',
  RANKED_DUO:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 6C5 3 2 7 3 12l3 2v5h4V9H6m8-3c5-3 8 1 7 6l-3 2v5h-4V9h4M6 3l4 1m8-1-4 1"/></svg>',
  COUP:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21h18M5 21V10h14v11M3 10h18L12 3ZM9 21v-6h6v6M8 10V7m8 3V7"/></svg>',
  TERRITORY:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20 20 4M8 4l12 12M5 3l4 1-5 5-1-4Zm14 12 2 2-4 4-2-2Z"/></svg>',
  SEAL:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 5 6v5c0 4.5 2.7 8.2 7 10 4.3-1.8 7-5.5 7-10V6Zm-3 8h6m-5-3 4 6m0-6-4 6"/></svg>',
  AUCTION:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 5 5 5m-2-7 7 7-3 3-7-7Zm-5 9 7 7M3 21h10M15 13l5 5"/></svg>',
  RAID:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19V9l8-6 8 6v10M8 19v-6h8v6M6 21h12M9 8h6"/></svg>'
}[kind]||'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M12 4v16"/></svg>')}
function liveOperationCardHtml(item){
  const kind=String(item?.kind||'').toUpperCase(),phase=String(item?.phase||'').toUpperCase(),base=LIVE_OPERATION_META[kind]||{label:'콘텐츠',state:'진행 중',deadline:'종료까지'},organizationPhase=kind==='ORGANIZATION'?({FORMATION:{state:'입단 모집',deadline:'모집 마감'},PREPARING:{state:'균등 배정 중',deadline:'배정 진행'},ACTIVE:{state:'클랜 본부',deadline:'시즌 상태'}}[phase]||null):null,raidLobby=kind==='RAID'&&phase==='LOBBY',territoryPhase=kind==='TERRITORY'?({DRAFT_WAIT:{state:'대기',deadline:'개전까지'},DRAFT_READY:{state:'대기',deadline:'개전까지'},DRAFT_BATTLE:{state:'교전 중',deadline:'종료까지'},FORMATION:{state:'편성 접수',deadline:'편성 마감'},PREPARING:{state:'개전 준비',deadline:'개전까지'},BATTLE:{state:'공성 진행',deadline:'종료까지'},ACTIVE:{state:'공성 진행',deadline:'종료까지'}}[phase]||null):null,coupRecruiting=kind==='COUP'&&phase==='RECRUITING',duoAdditional=kind==='RANKED_DUO'&&phase==='ACTIVE'&&item.additionalRecruiting===true,duoRecruiting=kind==='RANKED_DUO'&&(phase==='RECRUITING'||duoAdditional),state=(kind==='ORGANIZATION_FACTION'&&phase==='PAUSED'?'일시중단':null)||organizationPhase?.state||(duoAdditional?'추가모집중':duoRecruiting?'모집중':coupRecruiting?'참가 모집':raidLobby?'참가 대기':territoryPhase?.state||base.state),deadline=organizationPhase?.deadline||(duoRecruiting?'모집 마감':coupRecruiting?'모집 상태':raidLobby?'전투 시작':territoryPhase?.deadline||base.deadline),title=String(item?.title||base.label),detail=String(item?.detail||'참여 가능한 콘텐츠');
  return `<button type="button" class="live-operation-card kind-${escapeHtml(kind.toLowerCase())}" data-live-operation-kind="${escapeHtml(kind)}" aria-label="${escapeHtml(base.label)} ${escapeHtml(state)}"><span class="live-operation-icon">${liveOperationIcon(kind)}</span><span class="live-operation-copy"><small><i aria-hidden="true"></i><span class="live-operation-kind">${escapeHtml(base.label)}</span><em>${escapeHtml(state)}</em></small><b>${escapeHtml(title)}</b><span>${escapeHtml(detail)}</span></span><strong><small>${escapeHtml(deadline)}</small><b ${coupRecruiting||(kind==='ORGANIZATION_FACTION'&&phase==='PAUSED')?'':`data-live-operation-deadline="${escapeHtml(item?.deadlineAt||'')}"`}>${kind==='ORGANIZATION_FACTION'&&phase==='PAUSED'?'영토전 종료 후 재개':coupRecruiting?'개전 대기':liveOperationClock(item?.deadlineAt)}</b></strong><i class="live-operation-enter" aria-hidden="true">›</i></button>`;
}
function updateLiveOperationClocks(){
  if(runtimeCommandContext!=='buy')return;
  const nodes=document.querySelectorAll('[data-live-operation-deadline]:not([data-live-operation-deadline=""])'),potions=document.querySelectorAll('[data-rank-potion-countdown]');
  if(potions.length&&!rankExpPotionRemaining()){if(rankExpPotionState)rankExpPotionState={...rankExpPotionState,active:false};renderLiveOperations();return;}
  if(!nodes.length&&!potions.length){if(liveOperationsClockTimer)clearInterval(liveOperationsClockTimer);liveOperationsClockTimer=0;return;}
  if(!liveOperationsClockTimer)liveOperationsClockTimer=setInterval(updateLiveOperationClocks,1000);
  nodes.forEach(node=>{
    const clock=liveOperationClock(node.dataset.liveOperationDeadline);
    if(node.textContent!==clock)node.textContent=clock;
  });
  if(potions.length){
    const clock=rankExpPotionClock();
    potions.forEach(node=>{if(node.textContent!==clock)node.textContent=clock});
  }
}
function openLiveOperation(kind){
  document.getElementById('liveOperationsDialog')?.close();
  const key=String(kind||'').toUpperCase();
  if(key==='ORGANIZATION_FACTION'){import('/js/organization-faction-window-v1.mjs?v=20261025-clan-eight').then(m=>m.openOrganizationFaction({roundId:liveOperationsItems.find(i=>i.kind===key)?.roundId}));return}
  if(key==='ORGANIZATION'){renderShell('clan');return}
  if(key==='AUCTION'){renderShell('auction');return}
  if(key==='COUP'){renderShell('coup');return}
  if(key==='RANKED_DUO'){renderShell('duo');return}
  renderShell('battle');let attempts=0;
  const enter=()=>{attempts++;if(key==='TERRITORY'&&typeof window.openTerritoryWar==='function'){window.openTerritoryWar();return}if(key==='SEAL'){const button=document.querySelector('[data-seal-battle-mode]');if(button){button.click();return}}if(key==='RAID'){const button=document.querySelector('[data-pve-mode="raid"]');if(button){button.click();return}}if(attempts<20)setTimeout(enter,80)};
  setTimeout(enter,60);
}
function bindLiveOperationsControls(){
  document.querySelectorAll('[data-live-operations-open]').forEach(button=>{
    button.onclick=()=>openLiveOperationsDialog(button);
  });
}
function openLiveOperationsDialog(opener){
  const existing=document.getElementById('liveOperationsDialog');
  if(existing){existing.querySelector('[data-live-operations-close]')?.focus();return}
  const dialog=document.createElement('dialog');
  dialog.id='liveOperationsDialog';
  dialog.className='live-operations-dialog';
  if(opener?.closest('[data-live-operations-surface="lobby-clarity"]'))dialog.dataset.tacticalOperations='';
  dialog.setAttribute('aria-labelledby','liveOperationsDialogTitle');
  dialog.setAttribute('aria-describedby','liveOperationsDialogDescription');
  dialog.innerHTML='<header><div><h2 id="liveOperationsDialogTitle">콘텐츠 현황</h2><p id="liveOperationsDialogDescription">콘텐츠를 선택하면 해당 화면으로 이동합니다.</p></div><button type="button" data-live-operations-close aria-label="콘텐츠 현황 닫기" autofocus>닫기 <span aria-hidden="true">×</span></button></header><div class="live-operations-dialog-meta"><span data-live-operations-count>확인 중</span><small>실시간 진행 상황 · KST</small></div><div class="live-operations-list" data-live-operations-list="all"></div>';
  dialog.querySelector('[data-live-operations-close]').onclick=()=>dialog.close();
  dialog.addEventListener('click',event=>{
    if(event.target!==dialog)return;
    const bounds=dialog.getBoundingClientRect();
    if(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom)dialog.close();
  });
  dialog.addEventListener('close',()=>{
    opener?.setAttribute('aria-expanded','false');
    dialog.remove();
    updateLiveOperationClocks();
    if(opener?.isConnected&&opener.getClientRects().length)opener.focus({preventScroll:true});
  },{once:true});
  document.body.append(dialog);
  renderLiveOperationLists(dialog.querySelectorAll('[data-live-operations-list]'));
  opener?.setAttribute('aria-expanded','true');
  dialog.showModal();
}
function liveBurningOperationHtml(){
  if(!burningEventIsActive())return '';
  const extreme=burningMode()==='EXTREME',miracle=burningMode()==='MIRACLE',hyper=burningMode()==='HYPER',title=extreme?'익스트림 버닝':miracle?'미라클 버닝':hyper?'하이퍼버닝':'버닝',{coins,minutes}=burningEventNumbers();
  const flame='<path d="M13 2c1 5-4 6-3 10 2-1 3-3 3-5 4 3 6 6 5 10a6.3 6.3 0 0 1-12-1c-1-4 2-6 3-8-1 4 0 5 1 6"/>';
  return `<button type="button" data-burning-event-details aria-haspopup="dialog" class="live-operation-card live-operation-event kind-${extreme?'extreme-burning':miracle?'miracle-burning':hyper?'hyper-burning':'burning'}" data-live-burning-event="${extreme?'EXTREME':miracle?'MIRACLE':hyper?'HYPER':'BURNING'}" aria-label="${title} 상세보기"><span class="live-operation-icon"><svg viewBox="0 0 24 24" aria-hidden="true">${flame}${hyper?'<path d="m13 12-3 5h3l-1 4 4-6h-3Z"/>':''}</svg></span><span class="live-operation-copy"><small><i aria-hidden="true"></i><span class="live-operation-kind">이벤트</span><em>진행 중</em></small><b>${title}</b><span>전투 코인 ×${burningMultiplierText(coins)} · ${extreme?'드랍 확률 ×2 · 토벌 +1':minutes+'분 충전'}</span></span><strong><small>남은 시간</small><b data-burning-countdown data-burning-countdown-compact>${burningRemainingText().replace(/ 남음$/,'')}</b></strong></button>`;
}
function renderLiveOperations(payload=null){
  if(runtimeCommandContext!=='buy')return;
  bindLiveOperationsControls();
  const lists=[...document.querySelectorAll('[data-live-operations-list]')];if(!lists.length)return;
  if(payload){
    const serverAt=liveOperationTimestamp(payload.serverNow);if(Number.isFinite(serverAt))liveOperationsServerOffset=serverAt-Date.now();
    liveOperationsItems=(Array.isArray(payload.items)?payload.items:[]).filter(item=>LIVE_OPERATION_META[String(item?.kind||'').toUpperCase()]);
    liveOperationsFailed=false;liveOperationsReady=true;
  }
  syncTerritoryDraftNotice();
  syncOrganizationStartNotice();
  renderLiveOperationLists(lists);
}
function renderLiveOperationLists(lists){
  const items=liveOperationsFailed?[]:liveOperationsItems;
  const featured=items.filter(item=>{
    const kind=String(item.kind).toUpperCase();
    if(kind==='ORGANIZATION')return item.phase==='FORMATION'&&!!item.deadlineAt;
    return kind!=='RANKED_DUO';
  });
  const eventHtml=liveBurningOperationHtml(),potionHtml=liveRankExpPotionHtml();
  const errorHtml='<div class="live-operation-empty error"><span aria-hidden="true"></span><b>운영 상태 갱신 대기</b><small>잠시 후 자동으로 다시 확인합니다.</small></div>';
  lists.forEach(list=>{
    const visible=list.dataset.liveOperationsList==='all'?items:featured;
    const count=visible.length+Number(!!eventHtml)+Number(!!potionHtml);
    const waiting=visible.filter(item=>item.kind==='TERRITORY'&&['DRAFT_WAIT','DRAFT_READY'].includes(item.phase)).length;
    const counter=list.closest('[data-live-operations-surface],dialog')?.querySelector('[data-live-operations-count]');
    if(counter){
      if(!count)counter.textContent=liveOperationsFailed?'갱신 대기':!liveOperationsReady?'확인 중':'대기 중';
      else if(!waiting)counter.textContent=`${count}건 진행`;
      else if(waiting===count)counter.textContent=`${waiting}건 대기`;
      else counter.textContent=`진행 ${count-waiting}건 · 대기 ${waiting}건`;
    }
    const empty=items.length?'':'<div class="live-operation-empty"><span aria-hidden="true"></span><b>현재 진행 중인 주요 콘텐츠 없음</b><small>새 작전이 열리면 자동으로 표시됩니다.</small></div>';
    const loading='<div class="live-operation-empty loading"><b>콘텐츠 상태 확인 중</b><small>현재 진행 상황을 불러오고 있습니다.</small></div>';
    const focused=list.contains(document.activeElement)?document.activeElement.dataset.liveOperationKind:null;
    const left=list.scrollLeft,top=list.scrollTop;
    list.innerHTML=eventHtml+potionHtml+(liveOperationsFailed?errorHtml:!liveOperationsReady?loading:visible.length?visible.map(liveOperationCardHtml).join(''):eventHtml||potionHtml?'':empty);
    list.scrollLeft=left;list.scrollTop=top;
    if(focused){
      const next=[...list.querySelectorAll('[data-live-operation-kind]')].find(button=>button.dataset.liveOperationKind===focused);
      (next||document.querySelector('#liveOperationsDialog [data-live-operations-close]'))?.focus({preventScroll:true});
    }
    list.querySelectorAll('[data-live-operation-kind]').forEach(button=>{button.onclick=()=>openLiveOperation(button.dataset.liveOperationKind)});
  });
  window.SoopLobbyOperations?.refresh();
  updateLiveOperationClocks();
}
function scheduleLiveOperationsRefresh(seconds=30,boundary=null){
  if(runtimeCommandContext!=='buy')return;
  const until=liveOperationTimestamp(boundary)-(Date.now()+liveOperationsServerOffset);
  const delay=Math.min(Math.max(15,Number(seconds)||30)*1000,Number.isFinite(until)&&until>=0?until+50:Infinity);
  if(liveOperationsRefreshTimer)clearTimeout(liveOperationsRefreshTimer);liveOperationsRefreshTimer=setTimeout(()=>{liveOperationsRefreshTimer=0;if(document.querySelector('[data-live-operations-list]'))loadLiveOperations(true)},delay)}
async function loadLiveOperations(fresh=false){
  if(runtimeCommandContext!=='buy')return;
  bindLiveOperationsControls();
  const lists=document.querySelectorAll('[data-live-operations-list]');if(!lists.length)return;
  if(!API_MODE){renderLiveOperations({items:[]});return}
  const potionKey=()=>rankExpPotionState?.active?String(rankExpPotionState.userId)+':'+rankExpPotionState.revision:'';
  const previousPotion=potionKey();
  void loadRankExpPotionStatus().then(()=>{if(previousPotion!==potionKey()&&document.querySelector('[data-live-operations-list]'))renderLiveOperations()});
  try{if(fresh)clearApiCache('live-operations');const data=await apiRequest('live-operations',{}, {ttl:fresh?0:15000,timeoutMs:7000});renderLiveOperations(data);scheduleLiveOperationsRefresh(data.pollSeconds,data.nextTerritoryChangeAt)}catch(error){liveOperationsFailed=true;renderLiveOperations();scheduleLiveOperationsRefresh(20)}
}

function packImagePath(pack) {
  if (pack?.id === 'hyper') return 'assets/ui/packs/reverse-call-20261016/hyper-768.webp';
  if (pack?.imageUrl) return globalThis.CNineImageDelivery?.url(pack.imageUrl)||pack.imageUrl;
  const names={basic:'standard',advanced:'advanced',premium:'premium',pickup:'limited',ultimate:'ultimate',superstar:'superstar','mercenary-limited':'mercenary-limited','mercenary-bloodmoon-ss-limited':'bloodmoon','mercenary-blackcrown-ss-limited':'blackcrown','mercenary-halloween-ss-limited':'halloween',halloween:'halloween'};
  return `assets/ui/packs/reverse-call-20261016/${names[pack.id]||names[pack.theme]||names.basic}-768.webp`;
}
function responsiveLogoImage(classes='',loading='eager'){
  const base='/assets/ui/brand/reverse-call-20261016/logo';
  return `<picture class="responsive-game-picture"><source type="image/avif" srcset="${base}-240.avif 240w, ${base}-480.avif 480w" sizes="240px"><source type="image/webp" srcset="${base}-240.webp 240w, ${base}-480.webp 480w" sizes="240px"><img src="assets/ui/brand/reverse-call-20261016/icon-512.png" class="${classes}" alt="리버스콜" loading="${loading}" decoding="async" fetchpriority="${loading==='eager'?'high':'auto'}"></picture>`;
}
function packResponsiveImage(pack,{classes='',hero=false}={}){
  if(pack?.id==='mercenary-blue-gear')return `<img class="${classes}" src="/assets/ui/packs/blue-gear-live-v1/pack-${hero?768:320}.webp" srcset="/assets/ui/packs/blue-gear-live-v1/pack-320.webp 320w, /assets/ui/packs/blue-gear-live-v1/pack-768.webp 768w" width="${hero?145:84}" height="${hero?245:142}" sizes="${hero?'(max-width:600px) 145px, 250px':'100px'}" style="object-fit:contain" alt="블루기어팩">`;
  if(pack?.id==='mercenary-bloodmoon-ss-limited')return `<picture class="responsive-game-picture"><source type="image/avif" srcset="/assets/ui/packs/blood-pack-20261023/pack-320.avif 320w, /assets/ui/packs/blood-pack-20261023/pack-768.avif 768w" sizes="${hero?'390px':'150px'}"><img src="/assets/ui/packs/blood-pack-20261023/pack-768.webp" class="${classes}" alt="블러드문팩" loading="${hero?'eager':'lazy'}" decoding="async"></picture>`;
  if(pack?.id==='mercenary-reversecall-streamer')return `<img src="/assets/ui/packs/reversecall-streamer-20261105-v4/pack-${hero?'768':'320'}.webp" class="${classes}" alt="리버스콜 스트리머 팩" loading="${hero?'eager':'lazy'}" decoding="async">`;
  if(pack?.id==='mercenary-blackcrown-ss-limited')return `<picture class="responsive-game-picture"><source type="image/avif" srcset="/assets/ui/packs/black-crown-20261027-v1/pack-320.avif 320w, /assets/ui/packs/black-crown-20261027-v1/pack-768.avif 768w" sizes="${hero?'390px':'150px'}"><img src="/assets/ui/packs/black-crown-20261027-v1/pack-768.webp" class="${classes}" alt="블랙크라운팩" loading="${hero?'eager':'lazy'}" decoding="async"></picture>`;
  if(pack?.id==='mercenary-halloween-ss-limited')return `<picture class="responsive-game-picture"><source type="image/avif" srcset="/assets/ui/packs/reverse-call-20261016/halloween-320.avif 320w, /assets/ui/packs/reverse-call-20261016/halloween-768.avif 768w" sizes="${hero?'390px':'150px'}"><img src="/assets/ui/packs/reverse-call-20261016/halloween-768.webp" class="${classes}" alt="할로윈 리미티드 용병팩" loading="${hero?'eager':'lazy'}" decoding="async"></picture>`;
  if(pack?.id==='mercenary-limited')return `<img src="assets/ui/packs/reverse-call-20261016/mercenary-limited-768.webp" class="${classes}" alt="리미티드 용병팩" loading="${hero?'eager':'lazy'}" decoding="async">`;
  if (pack?.id === 'hyper') return `<img src="assets/ui/packs/reverse-call-20261016/hyper-768.webp" class="${classes}" alt="하이퍼팩" loading="${hero?'eager':'lazy'}" decoding="async">`;
  const names={basic:'standard',advanced:'advanced',premium:'premium',pickup:'limited',ultimate:'ultimate',superstar:'superstar'},name=names[pack.id]||names[pack.theme]||names.basic,base=`/assets/ui/packs/reverse-call-20261016/${name}`,sizes=hero?'(max-width:760px) 72vw, 390px':'(max-width:760px) 34vw, 150px',loading=hero?'eager':'lazy',priority=hero?'high':'low';
  return `<picture class="responsive-game-picture"><source type="image/avif" srcset="${base}-160.avif 160w, ${base}-320.avif 320w, ${base}-768.avif 768w" sizes="${sizes}"><source type="image/webp" srcset="${base}-160.webp 160w, ${base}-320.webp 320w, ${base}-768.webp 768w" sizes="${sizes}"><img src="${packImagePath(pack)}" class="${classes}" alt="${escapeHtml(pack.name)}" loading="${loading}" decoding="async" fetchpriority="${priority}"></picture>`;
}

const SUPERSTAR_PACK_EARLY_ACCESS_NICKNAMES=new Set(['조은','강구열','진짜디임','오리꿍','요닝','하이희야♡']);
function superstarPackAccess(user=loadUser()){
  const owner=String(user?.role||'').trim().toUpperCase()==='OWNER';
  const nickname=String(user?.nickname||'').normalize('NFC').trim();
  const early=SUPERSTAR_PACK_EARLY_ACCESS_NICKNAMES.has(nickname);
  return {owner,early,allowed:owner||early};
}

function halloweenPackChoice(pack) {
  const state=pack.drawEnabled?'판매 중':'판매 예정';
  const details=pack.drawEnabled?'1회 '+Number(pack.prices?.single??pack.price).toLocaleString('ko-KR')+' 코인':pack.saleLabel;
  return `<button class="pack-choice pack-choice-halloween ${pack.id===selectedPackId?'active':''}" data-pack-id="${pack.id}" aria-pressed="${pack.id===selectedPackId}"><span class="mini-pack halloween">${packResponsiveImage(pack)}<b class="halloween-pack-state">${state}</b></span><strong>할로윈 리미티드 용병팩</strong><small>할로윈 SS 8종 · SSS 리미티드 4종</small><em>${escapeHtml(details||state)}</em></button>`;
}

function packSelector() {
  const access=superstarPackAccess();
  return `<section class="pack-selector"><div class="pack-selector-head"><div><p class="eyebrow">SELECT CARD PACK</p><h2>카드팩 선택</h2></div><span>팩마다 가격과 등장 범위가 다릅니다.</span></div><div class="pack-list">${PACKS.map(pack => {if(pack.id==='mercenary-blue-gear')return blueGearChoice(pack);if(pack.id==='mercenary-reversecall-streamer')return `<button class="pack-choice pack-choice-blackcrown pack-choice-streamer ${pack.id===selectedPackId?'active':''}" data-pack-id="${pack.id}" aria-pressed="${pack.id===selectedPackId}"><span class="mini-pack blackcrown">${packResponsiveImage(pack)}<b class="blackcrown-pack-state">스트리머 전용</b></span><strong>리버스콜 스트리머 팩</strong><small>블랙크라운 동일 구성·확률</small><em>리버스랜드 등록 스트리머 · 독립 재고</em></button>`;if(pack.id==='mercenary-blackcrown-ss-limited')return `<button class="pack-choice pack-choice-blackcrown ${pack.id===selectedPackId?'active':''} ${pack.drawEnabled?'':'opening-off'}" data-pack-id="${pack.id}" aria-pressed="${pack.id===selectedPackId}"><span class="mini-pack blackcrown">${packResponsiveImage(pack)}<b class="blackcrown-pack-state">${pack.drawEnabled?'판매 중':'출시 예정'}</b></span><strong>블랙크라운팩</strong><small>블랙크라운 SS 6종</small><em>${pack.drawEnabled?'판매 ON · 1회 '+Number(pack.prices?.single??pack.price).toLocaleString()+' 코인':'판매 OFF · 출시 준비 중'}</em></button>`;if(pack.id==='mercenary-bloodmoon-ss-limited')return `<button class="pack-choice pack-choice-bloodmoon ${pack.id===selectedPackId?'active':''} ${pack.drawEnabled?'':'opening-off'}" data-pack-id="${pack.id}" aria-pressed="${pack.id===selectedPackId}"><span class="mini-pack bloodmoon">${packResponsiveImage(pack)}<b class="bloodmoon-pack-state">${pack.drawEnabled?'판매 중':'출시 예정'}</b></span><strong>블러드문팩</strong><small>블러드 SS 6종 · SSS 리미티드 3종</small><em>${pack.drawEnabled?'판매 ON · 1회 '+Number(pack.prices?.single??pack.price).toLocaleString()+' 코인':'판매 OFF · 출시 준비 중'}</em></button>`;if(pack.id===HALLOWEEN_RERUN_PACK_ID)return halloweenPackChoice(pack);const superstar=pack.drawMode==='SUPERSTAR_CHANCE',ownerAccess=superstar&&access.owner&&pack.ownerDrawEnabled===true,earlyAccess=superstar&&access.early,exceptionAccess=ownerAccess||earlyAccess,off=superstar&&pack.drawEnabled!==true&&!exceptionAccess;return `<button class="pack-choice pack-choice-${pack.theme} ${pack.id===selectedPackId?'active':''} ${off?'opening-off':''} ${ownerAccess?'owner-access':earlyAccess?'early-access':''}" data-pack-id="${pack.id}" aria-pressed="${pack.id===selectedPackId?'true':'false'}"><span class="mini-pack ${pack.theme}">${packResponsiveImage(pack)}<i></i>${off?'<b class="pack-opening-off-badge">OPENING OFF</b>':ownerAccess?'<b class="pack-owner-access-badge">OWNER OPEN</b>':earlyAccess?'<b class="pack-owner-access-badge">EARLY OPEN</b>':''}</span><strong>${escapeHtml(pack.name)}</strong><small>${escapeHtml(pack.description)}</small><em>${escapeHtml(pack.range)} · ${['hyper','mercenary-limited'].includes(pack.id)?'1회':'1장'} ${pack.id==='mercenary-limited'&&pack.prices?.single==null?'출시 준비 중':pack.originalPrice>pack.price?`<s>${Number(pack.originalPrice).toLocaleString()}</s> <b>${Number(pack.price).toLocaleString()}코인</b>`:`${Number(pack.price).toLocaleString()}코인`}</em></button>`}).join('')}</div></section>`;
}

function supplyBoxShopMarkup(config=null){
  const loading=!config,enabled=config?.enabled!==false&&config?.shopEnabled!==false,price=Number(config?.shopPrice||0),original=Number(config?.originalShopPrice??price),discount=Number(config?.promotionDiscountPercent||0),balance=Number(config?.balance||0),discounted=discount>0&&original>price;
  const unitPrice=loading?'확인 중':discounted?`<s>${original.toLocaleString()}</s> <b>${price.toLocaleString()}코인</b>`:`<b>${price.toLocaleString()}코인</b>`;
  return `<section class="equipment-supply-shop${discounted?' promotion-discount':''}" id="equipmentSupplyShop"><div class="equipment-supply-art"><span></span><img src="assets/ui/packs/supply-high.jpeg?v=1247" alt="장비 보급상자"></div><div class="equipment-supply-copy"><small>EQUIPMENT SUPPLY</small><h3>장비 보급상자 ${discounted?`<em>${discount}% OFF</em>`:''}</h3><p>장비·카드 조각·코인 중 하나를 획득합니다.<br>PVE·PVP 콘텐츠에서도 확률적으로 획득할 수 있습니다.</p><div class="equipment-supply-meta"><span>보유 <b>${loading?'—':balance.toLocaleString()}개</b></span><span>개당 ${unitPrice}</span></div></div><div class="equipment-supply-actions">${loading?'<button type="button" disabled>판매 정보 확인 중</button>':enabled?`<button type="button" data-supply-buy="1">1개 구매 <b>${price.toLocaleString()}</b></button><button type="button" class="hot" data-supply-buy="10">10개 구매 <b>${(price*10).toLocaleString()}</b></button><button type="button" class="hot hundred" data-supply-buy="100">100개 구매 <b>${(price*100).toLocaleString()}</b></button>`:'<button type="button" disabled>현재 판매 중지</button>'}<small>구매한 보급상자는 인벤토리에서 최대 100개까지 개방</small></div></section>`;
}
async function loadSupplyBoxShop(){
  const root=document.getElementById('equipmentSupplyShop');if(!root||!API_MODE)return;
  try{const config=await apiRequest('equipment/supply-box/config?fresh=1');root.outerHTML=supplyBoxShopMarkup(config);document.querySelectorAll('[data-supply-buy]').forEach(button=>button.onclick=()=>purchaseSupplyBoxes(Number(button.dataset.supplyBuy),button));}
  catch(error){root.innerHTML='<div class="equipment-supply-error"><b>보급상자 판매 정보를 불러오지 못했습니다.</b><button type="button" id="supplyShopRetry">다시 확인</button></div>';document.getElementById('supplyShopRetry')?.addEventListener('click',loadSupplyBoxShop)}
}
async function purchaseSupplyBoxes(count,button){
  if(!API_MODE)return;
  const requestId=globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`;
  if(button){button.disabled=true;button.dataset.label=button.innerHTML;button.textContent='구매 처리 중';}
  try{
    const result=await apiRequest('equipment/supply-box/purchase',{method:'POST',body:JSON.stringify({count,requestId})});
    const user=loadUser();user.coin=Number(result.coin??user.coin);saveUser(user);clearApiCache('inventory');clearApiCache('shell/summary');clearApiCache('equipment/supply-box/config');clearApiCache('equipment/supply-box/config?fresh=1');
    showSupplyNotice(`장비 보급상자 ${Number(result.count).toLocaleString()}개 구매 완료`);renderShell('buy');
  }catch(error){showSupplyNotice(error.message||'보급상자 구매에 실패했습니다.',true);if(button){button.disabled=false;button.innerHTML=button.dataset.label||'다시 구매';}}
}
function vehicleDrawShopMarkup(config=null){
  const loading=!config,enabled=config?.settings?.enabled!==false&&config?.shop?.enabled!==false,price=Number(config?.shop?.unitPrice||5000),original=Number(config?.shop?.originalUnitPrice??price),discount=Number(config?.shop?.promotionDiscountPercent||0),discounted=discount>0&&original>price,balance=Number(config?.ticketQuantity||0),image=config?.settings?.ticketImage||'assets/items/vehicle-draw-ticket-v1391.png';
  const unitPrice=discounted?`<s>${original.toLocaleString()}</s> <b>${price.toLocaleString()}코인</b>`:`<b>${price.toLocaleString()}코인</b>`;
  return `<section class="equipment-supply-shop vehicle-ticket-shop${discounted?' promotion-discount':''}" id="vehicleDrawTicketShop"><div class="equipment-supply-art"><span></span><img src="${escapeHtml(image)}" alt="이동수단 뽑기권"></div><div class="equipment-supply-copy"><small>VEHICLE DRAW TICKET</small><h3>이동수단 뽑기팩 ${discounted?`<em>${discount}% OFF</em>`:''}</h3><p>이동수단 전용 뽑기권을 구매합니다.<br>구매한 뽑기권은 인벤토리에서 사용할 수 있습니다.</p><div class="equipment-supply-meta"><span>보유 <b>${loading?'확인 중':balance.toLocaleString()}개</b></span><span>개당 ${unitPrice}</span></div></div><div class="equipment-supply-actions">${loading?'<button type="button" disabled>판매 정보 확인 중</button>':enabled?`<button type="button" data-vehicle-ticket-buy="1">1개 구매 <b>${price.toLocaleString()}</b></button><button type="button" class="hot" data-vehicle-ticket-buy="10">10개 구매 <b>${(price*10).toLocaleString()}</b></button><button type="button" class="hot hundred" data-vehicle-ticket-buy="100">100개 구매 <b>${(price*100).toLocaleString()}</b></button>`:'<button type="button" disabled>현재 판매 중지</button>'}<button type="button" class="vehicle-shop-open" data-vehicle-draw-open>보유권으로 바로 뽑기</button><small>구매 후 이 화면에서 바로 개봉 가능</small></div></section>`;
}
async function loadVehicleDrawShop(){
  const root=document.getElementById('vehicleDrawTicketShop');if(!root||!API_MODE)return;
  try{const config=await apiRequest('vehicle-draw/config');root.outerHTML=vehicleDrawShopMarkup(config);document.querySelectorAll('[data-vehicle-ticket-buy]').forEach(button=>button.onclick=()=>purchaseVehicleDrawTickets(Number(button.dataset.vehicleTicketBuy),button));document.querySelector('[data-vehicle-draw-open]')?.addEventListener('click',()=>window.VehicleDrawV1388?.open(Number(config.ticketQuantity||0)));}
  catch(error){root.innerHTML='<div class="equipment-supply-error"><b>이동수단 뽑기팩 판매 정보를 불러오지 못했습니다.</b><button type="button" id="vehicleShopRetry">다시 확인</button></div>';document.getElementById('vehicleShopRetry')?.addEventListener('click',loadVehicleDrawShop)}
}
async function purchaseVehicleDrawTickets(count,button){
  if(!API_MODE)return;
  const requestId=globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`;
  if(button){button.disabled=true;button.dataset.label=button.innerHTML;button.textContent='구매 처리 중';}
  try{
    const result=await apiRequest('vehicle-draw/purchase',{method:'POST',body:JSON.stringify({count,requestId})});
    const user=loadUser();user.coin=Number(result.coin??user.coin);saveUser(user);clearApiCache('inventory');clearApiCache('shell/summary');clearApiCache('vehicle-draw/config');
    showSupplyNotice(`이동수단 뽑기권 ${Number(result.count).toLocaleString()}개 구매 완료`);renderShell('buy');
  }catch(error){showSupplyNotice(error.message||'이동수단 뽑기권 구매에 실패했습니다.',true);if(button){button.disabled=false;button.innerHTML=button.dataset.label||'다시 구매';}}
}
const PRIME_DRAW_PRODUCTS=Object.freeze({
  suit_core:{kind:'suit_core',sectionId:'suitCoreBoxShop',configPath:'suit-core-box/config',purchasePath:'suit-core-box/purchase',openPath:'suit-core-box/open',itemCode:'SUIT_CORE_SUPPLY_BOX',name:'슈트코어 전용 상자',eyebrow:'SUIT CORE SUPPLY',image:'assets/ui/packs/suit-core-supply-box-20261008.png',unitPrice:1000000000},
  equipment:{kind:'equipment',sectionId:'primeEquipmentShop',configPath:'equipment/prime-supply-box/config',purchasePath:'equipment/prime-supply-box/purchase',openPath:'equipment/prime-supply-box/open',itemCode:'PRIME_EQUIPMENT_SUPPLY_BOX',name:'프라임 아머리 상자',eyebrow:'PRIME ARMORY VAULT',image:'assets/ui/packs/prime-armory-equipment-box-v1.png',unitPrice:100000},
  vehicle:{kind:'vehicle',sectionId:'primeVehicleShop',configPath:'vehicle-draw/prime/config',purchasePath:'vehicle-draw/prime/purchase',openPath:'vehicle-draw/prime/open',itemCode:'PRIME_VEHICLE_DRAW_TICKET',name:'프라임 하이퍼드라이브 팩',eyebrow:'PRIME HYPERDRIVE',image:'assets/items/prime-hyperdrive-vehicle-pack-v1.png',unitPrice:1000000}
});
function suitCoreCoinLabel(amount){return Number(amount)>=1e12?`${Number((Number(amount)/1e12).toFixed(4)).toLocaleString()}조`:`${Number((Number(amount)/1e8).toFixed(2)).toLocaleString()}억`;}
function suitCoreBoxShopMarkup(config=null){
  const definition=PRIME_DRAW_PRODUCTS.suit_core,loading=!config,enabled=config?.shop?.enabled===true,price=Number(config?.shop?.unitPrice||definition.unitPrice),coin=Number(config?.coin||0),balance=Number(config?.balance||0),maxPurchase=Math.min(Number(config?.maxPurchase||9007199),Math.floor(Number.MAX_SAFE_INTEGER/price));
  const cores=[1,2,3,4].map(n=>{const row=config?.pool?.entries?.find(item=>item.code===`SUIT_CORE_${n}`),image=row?.image||`assets/items/suit-core-${n}-${n===4?'v2066':'v2004'}.png`;return `<span><img src="${escapeHtml(image)}" alt=""><b>코어 ${n}</b><small>${loading?'—':Number(row?.drawWeight||0).toLocaleString('ko-KR',{maximumFractionDigits:6})}%</small></span>`}).join('');
  return `<section class="equipment-supply-shop prime-draw-shop prime-draw-suit_core" id="suitCoreBoxShop"><div class="equipment-supply-art"><span></span><img src="${definition.image}" alt="슈트코어 전용 상자"></div><div class="equipment-supply-copy"><small>SUIT CORE SUPPLY</small><h3>슈트코어 전용 상자 <em>NEW</em></h3><p>배틀슈트 제작을 위한 코어 1개 확정.<br>코어 1~4 중 하나를 획득하며 꽝이 없습니다.</p><div class="suit-core-box-odds" aria-label="슈트코어 등급별 획득 확률">${cores}</div><div class="equipment-supply-meta"><span>보유 <b>${loading?'—':balance.toLocaleString()}개</b></span><span>개당 <b>${suitCoreCoinLabel(price)} 코인</b></span></div></div><div class="equipment-supply-actions">${loading?'<button type="button" disabled>판매 정보 확인 중</button>':enabled?`${[1,10,100,1000].map(count=>`<button type="button" data-prime-buy="suit_core" data-prime-count="${count}" ${coin<price*count?'disabled':''}>${count.toLocaleString()}개 구매 <b>${suitCoreCoinLabel(price*count)}</b></button>`).join('')}<div class="prime-purchase-custom" data-prime-custom="suit_core"><input type="number" min="1" max="${maxPurchase}" step="1" inputmode="numeric" placeholder="원하는 수량" aria-label="슈트코어 전용 상자 구매 수량"><button type="button" data-prime-custom-buy="suit_core">입력 수량 구매 <b>—</b></button><small>보유 코인으로 최대 ${Math.max(0,Math.min(maxPurchase,Math.floor(coin/price))).toLocaleString()}개 구매 가능</small></div>`:'<button type="button" disabled>현재 판매 중지</button>'}<button type="button" class="vehicle-shop-open" data-prime-open="suit_core" ${balance>0&&config?.openEnabled?'':'disabled'}>보유 상자 개봉</button><small>원하는 수량 구매 · 한 번에 개봉 · 결과에서 연속 개봉</small></div></section>`;
}
function primeDrawShopMarkup(kind,config=null){
  if(kind==='suit_core')return suitCoreBoxShopMarkup(config);
  const definition=PRIME_DRAW_PRODUCTS[kind],loading=!config,enabled=config?.shop?.enabled!==false,price=Number(config?.shop?.unitPrice||definition.unitPrice),balance=Number(config?.balance??config?.ticketQuantity??0),entryCount=Number(config?.pool?.entryCount||0),ratio=Number(config?.priceRatio||(price/(kind==='equipment'?1000:5000))),image=config?.image||definition.image,coin=Number(config?.coin||0),maxPurchase=Math.max(1,Number(config?.maxPurchase||2000000000)),hasAvatar=Boolean(config?.pool?.entries?.some(row=>row.rewardType==='AVATAR')),hasMaterial=Boolean(config?.pool?.entries?.some(row=>row.rewardType==='INVENTORY_ITEM'&&row.category!=='SKILL_CHIP')),hasSkillChip=Boolean(config?.pool?.entries?.some(row=>row.rewardType==='INVENTORY_ITEM'&&row.category==='SKILL_CHIP'));
  return `<section class="equipment-supply-shop prime-draw-shop prime-draw-${kind}" id="${definition.sectionId}"><div class="equipment-supply-art"><span></span><img src="${escapeHtml(image)}?v=1987-prime-bulk" alt="${escapeHtml(definition.name)}"></div><div class="equipment-supply-copy"><small>${definition.eyebrow}</small><h3>${escapeHtml(definition.name)} <em>NEW</em></h3><p>${hasAvatar||hasMaterial||hasSkillChip?`프라임 보상 1개 확정${hasAvatar?' · 한정 아바타 포함':''}${hasMaterial?' · 배틀슈트 재료 포함':''}${hasSkillChip?' · 스킬칩 포함':''}`:kind==='equipment'?'장비 1개 확정 · 고전투력 장비 확률 상향':'이동수단 1개 확정 · 고전투력 차량 확률 상향'}<br>기존 상품과 재고·드랍풀·영수증이 모두 분리됩니다.</p><div class="equipment-supply-meta"><span>보유 <b>${loading?'—':balance.toLocaleString()}개</b></span><span>개당 <b>${price.toLocaleString()}코인</b></span><span>독립 풀 <b>${loading?'—':`${entryCount}종`}</b></span><span>가격 보정 <b>${Math.max(1,ratio).toLocaleString()}×</b></span></div></div><div class="equipment-supply-actions">${loading?'<button type="button" disabled>판매 정보 확인 중</button>':enabled?`<button type="button" data-prime-buy="${kind}" data-prime-count="1">1개 구매 <b>${price.toLocaleString()}</b></button><button type="button" class="hot" data-prime-buy="${kind}" data-prime-count="10">10개 구매 <b>${(price*10).toLocaleString()}</b></button><button type="button" class="hot hundred" data-prime-buy="${kind}" data-prime-count="100">100개 구매 <b>${(price*100).toLocaleString()}</b></button><button type="button" class="hot" data-prime-buy="${kind}" data-prime-count="1000">1,000개 구매 <b>${(price*1000).toLocaleString()}</b></button><div class="prime-purchase-custom" data-prime-custom="${kind}"><input type="number" min="1" max="${maxPurchase}" step="1" inputmode="numeric" placeholder="원하는 수량" aria-label="${escapeHtml(definition.name)} 구매 수량"><button type="button" data-prime-custom-buy="${kind}">입력 수량 구매 <b>—</b></button><small>보유 코인으로 최대 ${Math.max(0,Math.min(maxPurchase,Math.floor(coin/price))).toLocaleString()}개 구매 가능</small></div>`:'<button type="button" disabled>현재 판매 중지</button>'}<button type="button" class="vehicle-shop-open" data-prime-open="${kind}" ${balance>0?'':'disabled'}>인벤토리 보유분 전부 개봉</button><small>원하는 수량 구매 · 개봉은 보유분 전체까지 한 번에 처리</small></div></section>`;
}
async function loadPrimeDrawShop(kind){
  const definition=PRIME_DRAW_PRODUCTS[kind],root=document.getElementById(definition.sectionId);if(!root||!API_MODE)return;
  try{
    const config=await apiRequest(definition.configPath,{}, {ttl:0});root.outerHTML=primeDrawShopMarkup(kind,config);
    document.querySelectorAll(`[data-prime-buy="${kind}"]`).forEach(button=>button.onclick=()=>purchasePrimeDrawProduct(kind,Number(button.dataset.primeCount),Number(config.shop?.unitPrice||definition.unitPrice),button));
    const custom=document.querySelector(`[data-prime-custom="${kind}"]`),input=custom?.querySelector('input'),buy=custom?.querySelector(`[data-prime-custom-buy="${kind}"]`),unitPrice=Number(config.shop?.unitPrice||definition.unitPrice),coin=Number(config.coin||0),maxPurchase=Math.max(1,Number(config.maxPurchase||2000000000));
    const syncCustom=()=>{if(!input||!buy)return;const count=Number(input.value),valid=Number.isSafeInteger(count)&&count>=1&&count<=maxPurchase&&Number.isSafeInteger(count*unitPrice),total=valid?count*unitPrice:0,affordable=valid&&total<=coin;buy.disabled=!affordable;const amount=buy.querySelector('b');if(amount)amount.textContent=valid?`${kind==='suit_core'?suitCoreCoinLabel(total):total.toLocaleString()} 코인`:'—';const note=custom.querySelector('small');if(note)note.textContent=valid&&!affordable?'보유 코인이 부족합니다.':`보유 코인으로 최대 ${Math.max(0,Math.min(maxPurchase,Math.floor(coin/unitPrice))).toLocaleString()}개 구매 가능`;};
    input?.addEventListener('input',syncCustom);input?.addEventListener('keydown',event=>{if(event.key==='Enter'&&!buy?.disabled)buy.click()});buy?.addEventListener('click',()=>purchasePrimeDrawProduct(kind,Number(input?.value),unitPrice,buy));syncCustom();
    document.querySelector(`[data-prime-open="${kind}"]`)?.addEventListener('click',()=>openPrimeDrawPack(kind,Number(config.balance??config.ticketQuantity??0),config));
  }catch(error){root.innerHTML=`<div class="equipment-supply-error"><b>${escapeHtml(definition.name)} 판매 정보를 불러오지 못했습니다.</b><button type="button" data-prime-retry="${kind}">다시 확인</button></div>`;root.querySelector('[data-prime-retry]')?.addEventListener('click',()=>loadPrimeDrawShop(kind))}
}
async function purchasePrimeDrawProduct(kind,count,unitPrice,button){
  const definition=PRIME_DRAW_PRODUCTS[kind];if(!definition||!API_MODE)return;
  if(!Number.isSafeInteger(Number(count)*unitPrice))return showSupplyNotice('구매 총액이 허용 범위를 초과합니다.',true);
  if(!Number.isSafeInteger(Number(count))||Number(count)<1)return showSupplyNotice('구매할 수량을 1개 이상 정수로 입력해 주세요.',true);
  const requestId=globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`;
  if(button){button.disabled=true;button.dataset.label=button.innerHTML;button.textContent='구매 처리 중';}
  try{
    const result=await apiRequest(definition.purchasePath,{method:'POST',body:JSON.stringify({count,requestId,expectedUnitPrice:unitPrice})});
    const user=loadUser();user.coin=Number(result.coin??user.coin);saveUser(user);clearApiCache('inventory');clearApiCache('shell/summary');clearApiCache(definition.configPath);
    showSupplyNotice(`${definition.name} ${Number(result.count).toLocaleString()}개 구매 완료`);renderShell('buy');
  }catch(error){showSupplyNotice(error.message||`${definition.name} 구매에 실패했습니다.`,true);if(button){button.disabled=false;button.innerHTML=button.dataset.label||'다시 구매';}}
}
function showSupplyNotice(message,error=false){const old=document.querySelector('.supply-action-toast');if(old)old.remove();const toast=document.createElement('div');toast.className=`supply-action-toast${error?' error':''}`;toast.textContent=message;document.body.appendChild(toast);requestAnimationFrame(()=>toast.classList.add('show'));setTimeout(()=>{toast.classList.remove('show');setTimeout(()=>toast.remove(),220)},error?2600:1500)}
function cardStoreSecondaryMarkup() {
  return `<section id="newHyperdriveShop" class="nhd-shop" aria-label="뉴 하이퍼드라이브팩"><p>팩 상점을 불러오는 중입니다.</p></section>${primeDrawShopMarkup('equipment')}${primeDrawShopMarkup('suit_core')}`;
}

function superstarPackHero(pack) {
  const access=superstarPackAccess(),enabled=pack.drawEnabled===true||(access.owner&&pack.ownerDrawEnabled===true)||access.early,price=Number(pack.price??300000000),success=Number(pack.successRate??10),miss=Number(pack.missRate??Math.max(0,100-success));
  const counts=Number(pack.maxDrawCount)>=10?[1,10]:[1];
  const buttons=enabled?counts.map(count=>`<button class="btn superstar-draw" data-pack-id="${escapeHtml(pack.id)}" data-count="${count}" data-cost="${price*count}"><small>${count}회 개봉 · SWIPE REVEAL</small>${(price*count).toLocaleString()}코인</button>`).join(''):'<button class="btn superstar-opening-off" type="button" disabled><small>DISPLAY ONLY · OPENING OFF</small>개봉 준비 중</button>';
  const bulkButtons=enabled?[1000,10000].filter(count=>pack.bulkDrawCounts?.includes(count)).map(count=>`<button class="btn superstar-bulk-draw" data-superstar-bulk="${count}" type="button"><small>${count.toLocaleString('ko-KR')}회 빠른 개봉</small>${(price*count).toLocaleString('ko-KR')}코인</button>`).join(''):'';
  return `<section class="game-hero pack-theme-superstar superstar-pack-store-hero ${enabled?'opening-on':'opening-off'} ${access.owner?'owner-access':access.early?'early-access':''}"><div class="superstar-hero-grid" aria-hidden="true"></div><div class="hero-copy"><p class="eyebrow">${escapeHtml(pack.subtitle)}</p><div class="superstar-launch-status"><i></i><b>${enabled?'OPENING ON':'OPENING OFF'}</b><span>${enabled?'개봉 가능':'유저 미리보기 전용'}</span></div><h2>${escapeHtml(pack.name)}<br><em>${enabled?'챔피언을 확인하세요':'개봉 준비 중입니다'}</em></h2><p>1회·10회 개봉 또는 1,000회·10,000회 빠른 개봉을 선택하세요.<br>빠른 개봉은 영상 대기 없이 당첨·꽝과 카드별 수량을 바로 보여드립니다.</p><div class="superstar-pack-odds"><span><small>SUPERSTAR</small><b>${success}%</b></span><span class="miss"><small>꽝</small><b>${miss}%</b></span><span><small>1회 가격</small><b>${price.toLocaleString()}</b><em>COIN</em></span></div><div class="draw-options superstar-draw-options" data-draw-mode="SUPERSTAR_CHANCE">${buttons}${bulkButtons}<small class="superstar-opening-rule">매회 독립 판정 · ${success}% 당첨 · ${miss}% 꽝 · 10회 당첨 보장 없음</small></div></div><div class="hero-pack-zone superstar-pack-display"><div class="pack-aura"></div><div class="superstar-pack-halo"><i></i><i></i><i></i></div>${packArt(pack)}<span class="superstar-pack-display-label"><b>SUPERSTAR</b><small>CHAMPIONSHIP EDITION</small></span></div></section>`;
}

function limitedMercenaryPackHero(pack) {
 const price=key=>pack.prices?.[key]==null?'설정 전':BigInt(pack.prices[key]).toLocaleString('ko-KR',{notation:'compact',maximumFractionDigits:20})+' 코인';
 return '<section class="limited-shop-hero"><div class="limited-shop-copy"><p class="eyebrow">LIMITED / MERCENARY CONTRACT</p><span class="limited-shop-badge">SERVER LIMITED EDITION</span><h2>모든 등급의 용병,<br><em>희귀한 리미티드.</em></h2><p>일반 용병 C~SSS가 등장하며,<br>SS·SSS 리미티드는 별도 희귀 확률로 만납니다.</p><div class="limited-shop-prices"><span>1회 <b>'+price('single')+'</b></span><span>10회 <b>'+price('ten')+'</b></span></div><button class="limited-shop-enter" data-limited-pack-enter>리미티드 계약실 <span>→</span></button><small>연속 개봉 · 자동 진행 · 용병별 잔여 수량 확인</small></div><div class="limited-shop-art"><div></div><img src="/assets/ui/packs/reverse-call-20261016/mercenary-limited-768.webp" alt="리미티드 용병팩"><span>LIMITED COLLECTION</span></div></section>';
}
document.addEventListener('click',event=>{
 const button=event.target.closest?.('[data-limited-pack-enter]');if(!button||button.disabled)return;
 button.disabled=true;
 import('/js/mercenary-limited-pack-live.mjs?v=20261010-precision').then(module=>module.openLimitedPack()).catch(error=>alert(error.message)).finally(()=>{button.disabled=false;});
});
document.addEventListener('click',event=>{
 const button=event.target.closest?.('[data-halloween-pack-enter]');if(!button||button.disabled)return;
 button.disabled=true;import('/js/mercenary-halloween-pack-live.mjs?v=20261124-preview-v1&cinematic=20261125-sss-only').then(module=>module.openHalloweenPack()).catch(error=>alert(error.message)).finally(()=>{if(button.isConnected)button.disabled=false;});
});
function halloweenShopStockText(stock){
 if(!stock?.prepared||!Number.isSafeInteger(stock.remaining)||stock.remaining<0)return '수량 확인 중';
 return '남은 '+stock.remaining.toLocaleString('ko-KR')+'장'+(stock.remaining===0?' · 소진':'');
}
window.addEventListener('halloween-pack:stock',event=>{
 const stock=event.detail?.stock,pack=PACKS.find(row=>row.id==='mercenary-halloween-ss-limited');if(!Array.isArray(stock)||!pack)return;
 pack.previewCards=(pack.previewCards||[]).map(card=>({...card,...stock.find(row=>row.code===card.code)}));
 for(const label of document.querySelectorAll('.halloween-shop-hero [data-hwp-stock-code]'))label.textContent=halloweenShopStockText(stock.find(row=>row.code===label.dataset.hwpStockCode));
});
function halloweenPackHero(pack) {
 const portrait=c=>'<figure class="hwp-portrait" data-rank="'+escapeHtml(c.rank)+'" data-code="'+escapeHtml(c.code)+'"><div class="hwp-art-frame"><img src="/'+escapeHtml(c.thumbnailArt)+'" alt="'+escapeHtml(c.name)+' 리미티드 원화" loading="lazy"><span>'+escapeHtml(c.rank)+'</span></div><figcaption>'+(c.rank==='SSS'?'<em>SSS LIMITED</em>':'')+'<strong>'+escapeHtml(c.name)+'</strong><small data-hwp-stock-code="'+escapeHtml(c.code)+'">'+halloweenShopStockText(c)+'</small></figcaption></figure>';
 const collection=(pack.previewCards||[]).filter(c=>c.rank==='SS').map(portrait).join(''),legends=(pack.previewCards||[]).filter(c=>c.rank==='SSS').map(portrait).join('');
 const saleNotice=pack.drawEnabled?'':'<p class="halloween-shop-note" role="status">판매 시작 '+escapeHtml(pack.saleLabel)+'</p>';
 const entry=pack.drawEnabled?'할로윈 계약실 입장':'팩 미리보기';
 return '<section class="halloween-shop-hero"><div class="halloween-shop-main"><div class="halloween-shop-copy"><p class="halloween-eyebrow">REVERSE CALL · HALLOWEEN</p><h2>할로윈<br><em>리미티드 용병팩</em></h2><p class="halloween-shop-description">여덟 개의 계약,<br>네 개의 전설이 깨어나는 밤.</p><div class="halloween-shop-facts"><span>할로윈 <b>SS 8종</b></span><span>SSS 리미티드 <b>4종</b></span></div>'+saleNotice+'<button class="hwp-button hwp-primary halloween-shop-action" data-halloween-pack-enter>'+entry+'</button><p class="halloween-shop-note"><span>1회 '+Number(pack.prices?.single??pack.price).toLocaleString('ko-KR')+' 코인</span><span>10회 '+Number(pack.prices?.ten).toLocaleString('ko-KR')+' 코인</span></p></div><div class="halloween-shop-art">'+packResponsiveImage(pack,{hero:true})+'</div></div><section class="halloween-shop-collection"><div class="hwp-section-heading"><h3>할로윈 한정 컬렉션</h3><span>SS LIMITED · 8</span></div><div class="hwp-roster">'+collection+'</div><section class="hwp-legend-collection"><div class="hwp-section-heading"><h3>네 명의 SSS 리미티드</h3><span>SSS LIMITED · 4</span></div><div class="hwp-sss-roster">'+legends+'</div></section></section></section>';
}

document.addEventListener('click',event=>{
 const button=event.target.closest?.('[data-bloodmoon-pack-enter]');if(!button||button.disabled)return;
 button.disabled=true;import('/js/mercenary-bloodmoon-pack-live.mjs?v=20261113-contract1&cinematic=20261125-sss-only').then(module=>module.openBloodmoonPack()).catch(error=>alert(error.message)).finally(()=>{if(button.isConnected)button.disabled=false;});
});
function bloodmoonShopStockText(stock,showLimit=false){
 if(stock?.stockPolicy==='UNLIMITED')return '발행 한도 없음';
 if(stock?.limit===null&&!stock.prepared)return '발행 한도 미정';
 if(!stock?.prepared||!Number.isSafeInteger(stock.remaining)||stock.remaining<0)return '수량 확인 중';
 const total=showLimit&&Number.isSafeInteger(stock.limit)?' / 총 '+stock.limit.toLocaleString('ko-KR')+'장':'';
 return '남은 '+stock.remaining.toLocaleString('ko-KR')+'장'+total+(stock.remaining===0?' · 소진':'');
}
window.addEventListener('bloodmoon-pack:stock',event=>{
 const stock=event.detail?.stock,pack=PACKS.find(row=>row.id==='mercenary-bloodmoon-ss-limited');if(!Array.isArray(stock)||!pack)return;
 pack.previewCards=(pack.previewCards||[]).map(card=>({...card,...stock.find(row=>row.code===card.code)}));
 for(const label of document.querySelectorAll('.bloodmoon-shop-hero:not(.blue-gear-skin) [data-bwp-stock-code]'))label.textContent=bloodmoonShopStockText(pack.previewCards.find(row=>row.code===label.dataset.bwpStockCode));
});
function bloodmoonPackHero(pack) {
 const blue=pack.id==='mercenary-blue-gear';
 if(blue)loadBlueGearShopStyle();
 const preview=pack.previewCards||[];
 const ssCards=preview.filter(card=>card.rank==='SS');
 const legends=preview.filter(card=>card.rank==='SSS'&&card.stockPolicy!=='UNLIMITED');
 const unlimited=preview.filter(card=>card.stockPolicy==='UNLIMITED');
 const portrait=c=>`<figure class="bwp-portrait" data-rank="${escapeHtml(c.rank)}" data-code="${escapeHtml(c.code)}"><div class="bwp-art-frame"><img src="/${escapeHtml(c.thumbnailArt)}" alt="${escapeHtml(c.name)} 원화" loading="lazy" decoding="async"><span>${escapeHtml(c.rank)}</span></div><figcaption>${c.stockPolicy==='UNLIMITED'?'<em>일반 SSS</em>':c.rank==='SSS'?'<em>SSS LIMITED</em>':''}<strong>${escapeHtml(c.name)}</strong><small data-bwp-stock-code="${escapeHtml(c.code)}">${bloodmoonShopStockText(c,blue)}</small></figcaption></figure>`;
 const action=pack.drawEnabled||blue?`<button class="bwp-button bwp-primary bloodmoon-shop-action" ${blue?'data-blue-gear-enter':'data-bloodmoon-pack-enter'}>${pack.drawEnabled?escapeHtml(pack.name)+' 개봉':'개봉실 미리보기'}</button>`:'<div class="bwp-button bloodmoon-shop-action bloodmoon-shop-status" role="status">출시 예정 · 개봉 OFF</div>';
 const prices=blue||pack.drawEnabled?`<p class="bloodmoon-shop-note"><span>1회 ${Number(pack.prices?.single??pack.price).toLocaleString()} 코인</span><span>10회 ${Number(pack.prices?.ten).toLocaleString()} 코인</span></p>`:'';
 return `<section class="bloodmoon-shop-hero${blue?' blue-gear-skin':''}"><div class="bloodmoon-shop-main"><div class="bloodmoon-shop-copy"><p class="bloodmoon-eyebrow">REVERSE CALL · ${blue?'BLUE GEAR':'BLOODMOON'}</p><h2>${escapeHtml(pack.name)}</h2><p class="bloodmoon-shop-description">${blue?(pack.drawEnabled?'판매 중':'11월 20일 00:00 판매 시작 · 한국시간'):'블러드문의 계약이 깨어나는 밤.'}</p><div class="bloodmoon-shop-facts"><span>${blue?'블루기어':'블러드'} <b>SS ${ssCards.length}종</b></span><span>${blue?'SSS 리미티드':'SSS 리미티드·재료'} <b>${legends.length}종</b></span><span>일반 SSS <b>${unlimited.map(c=>escapeHtml(c.name)).join(' · ')}</b></span></div>${action}${prices}</div><div class="bloodmoon-shop-art">${packResponsiveImage(pack,{hero:true})}</div></div>
 <section class="bloodmoon-shop-collection"><div class="bwp-section-heading"><h3>${blue?'블루기어':'블러드'} 한정 컬렉션</h3><span>SS LIMITED · ${ssCards.length}</span></div><div class="bwp-roster">${ssCards.map(portrait).join('')}</div>
 <section class="bwp-legend-collection"><div class="bwp-section-heading"><h3>${blue?'SSS 리미티드 · '+legends.map(card=>escapeHtml(card.name)).join(' · '):'SSS 리미티드 · 프라임 제작 재료'}</h3><span>${blue?'카드별 잔여 수량 / 총한도':'SSS LIMITED · 재료 포함 4종'}</span></div><div class="bwp-sss-roster">${legends.map(portrait).join('')}</div></section>
 <section class="bwp-legend-collection"><div class="bwp-section-heading"><h3>일반 SSS · 별도 획득</h3><span>발행 한도 없음</span></div><div class="bwp-sss-roster">${unlimited.map(portrait).join('')}</div></section></section></section>`;
}

document.addEventListener('click',event=>{
 const button=event.target.closest?.('[data-blackcrown-pack-enter]');if(!button||button.disabled)return;
 button.disabled=true;import('/js/mercenary-blackcrown-pack-live.bundle.mjs?blackcrownBalance=20261031-v1&sss=20261027-cardgu-revan-v1&v=20261027-buttons-v4&opening=20261031-unique-v1&cinematic=20261125-sss-only').then(module=>module.openBlackcrownPack()).catch(error=>alert(error.message)).finally(()=>{if(button.isConnected)button.disabled=false;});
});
document.addEventListener('click',event=>{const button=event.target.closest?.('[data-streamer-pack-enter]');if(!button||button.disabled)return;button.disabled=true;import('/js/reversecall-streamer-pack-live.bundle.mjs?v=20261105-v1&cinematic=20261125-sss-only').then(module=>module.openStreamerPack()).catch(error=>alert(error.message)).finally(()=>{if(button.isConnected)button.disabled=false;});});
window.addEventListener('reversecall-streamer-pack:stock',event=>{const pack=PACKS.find(row=>row.id==='mercenary-reversecall-streamer');if(!pack||!Array.isArray(event.detail?.stock))return;for(const stock of event.detail.stock){const card=pack.previewCards.find(c=>c.code===stock.code);if(card)Object.assign(card,stock);}for(const node of document.querySelectorAll('.streamer-pack-hero [data-bcp-stock-code]'))node.textContent=blackcrownShopStockText(pack.previewCards.find(c=>c.code===node.dataset.bcpStockCode));});
function blackcrownShopStockText(stock){
 if(stock?.stockPolicy==='UNLIMITED')return '발행 한도 없음';
 if(stock?.limit===null&&!stock.prepared)return '발행 한도 미정';
 if(!stock?.prepared||!Number.isSafeInteger(stock.remaining)||stock.remaining<0)return '수량 확인 중';
 return '남은 '+stock.remaining.toLocaleString('ko-KR')+'장'+(stock.remaining===0?' · 소진':'');
}
window.addEventListener('blackcrown-pack:stock',event=>{
 const stock=event.detail?.stock,pack=PACKS.find(row=>row.id==='mercenary-blackcrown-ss-limited');if(!Array.isArray(stock)||!pack)return;
 pack.previewCards=(pack.previewCards||[]).map(card=>({...card,...stock.find(row=>row.code===card.code)}));
 for(const label of document.querySelectorAll('.blackcrown-shop-hero:not(.streamer-pack-hero) [data-bcp-stock-code]'))label.textContent=blackcrownShopStockText(pack.previewCards.find(row=>row.code===label.dataset.bcpStockCode));
});
function loadBlueGearShopStyle(){
 if(!document.querySelector('link[data-blue-gear-style]')){const sheet=document.createElement('link');sheet.rel='stylesheet';sheet.href='/css/blue-gear-pack-v1.css?v=20261203-card-art';sheet.dataset.blueGearStyle='';document.head.append(sheet);}
}
function blueGearChoice(pack){
 loadBlueGearShopStyle();
 return `<button class="pack-choice pack-choice-blue-gear ${pack.id===selectedPackId?'active':''}" data-pack-id="mercenary-blue-gear" aria-pressed="${pack.id===selectedPackId}"><span class="mini-pack">${packResponsiveImage(pack)}</span><strong>블루기어팩</strong><small>SS ${(pack.previewCards||[]).filter(card=>card.rank==='SS').length}종 · SSS ${(pack.previewCards||[]).filter(card=>card.rank==='SSS').length}종</small><em>${pack.drawEnabled?'판매 중 · 22억 5천만 코인':'11월 20일 00:00 판매'}</em></button>`;
}
window.addEventListener('blue-gear-pack:stock',event=>{
 const pack=PACKS.find(row=>row.id==='mercenary-blue-gear');
 if(!pack||!Array.isArray(event.detail?.stock))return;
 pack.drawEnabled=event.detail.open;pack.openingScheduled=event.detail.scheduled;
 pack.previewCards=(pack.previewCards||[]).map(card=>({...card,...event.detail.stock.find(row=>row.code===card.code)}));
 const hero=document.querySelector('.bloodmoon-shop-hero.blue-gear-skin');
 if(!hero)return;
 for(const label of hero.querySelectorAll('[data-bwp-stock-code]')){
  const card=pack.previewCards.find(row=>row.code===label.dataset.bwpStockCode);
  if(card)label.textContent=bloodmoonShopStockText(card,true);
 }
 hero.querySelector('.bloodmoon-shop-description').textContent=pack.drawEnabled?'판매 중':pack.openingScheduled?'11월 20일 00:00 판매 시작 · 한국시간':'현재 개봉 불가';
 hero.querySelector('[data-blue-gear-enter]').textContent=pack.drawEnabled?'블루기어팩 개봉':'개봉실 미리보기';
});
document.addEventListener('click',async event=>{
 const button=event.target.closest?.('[data-blue-gear-enter]');if(!button||button.disabled)return;
 button.disabled=true;
 try{const module=await import('/js/mercenary-blue-gear-pack-live.bundle.mjs?v=bluegear-legends-20261203-card-art&cinematic=20261125-sss-only');await module.openBlueGearPack();}
 catch(error){alert(error.message);}finally{if(button.isConnected)button.disabled=false;}
});
function blackcrownPackHero(pack) {
 const openingLabel=pack.openingScheduled&&pack.openingAt?new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(pack.openingAt))+' 개봉 예정 (한국시간)':'';
 const portrait=c=>'<figure class="bcp-portrait" data-rank="'+escapeHtml(c.rank)+'" data-code="'+escapeHtml(c.code)+'"><div class="bcp-art-frame"><img src="/'+escapeHtml(c.thumbnailArt)+'" alt="'+escapeHtml(c.name)+' 원화" loading="lazy"><span>'+escapeHtml(c.rank)+'</span></div><figcaption>'+(c.stockPolicy==='UNLIMITED'?'<em>일반 SSS</em>':c.rank==='SSS'?'<em>SSS LIMITED</em>':'')+'<strong>'+escapeHtml(c.name)+'</strong><small data-bcp-stock-code="'+escapeHtml(c.code)+'">'+blackcrownShopStockText(c)+'</small></figcaption></figure>';
 const collection=(pack.previewCards||[]).filter(c=>c.rank==='SS').map(portrait).join(''),legends=(pack.previewCards||[]).filter(c=>c.rank==='SSS'&&c.stockPolicy!=='UNLIMITED').map(portrait).join(''),unlimited=(pack.previewCards||[]).filter(c=>c.stockPolicy==='UNLIMITED').map(portrait).join('');
 return '<section class="blackcrown-shop-hero"><div class="blackcrown-shop-main"><div class="blackcrown-shop-copy"><p class="blackcrown-eyebrow">REVERSE CALL · BLACK CROWN</p><h2>블랙크라운팩</h2><p class="blackcrown-shop-description">검은 왕관 아래, 새로운 계약이 시작된다.</p><div class="blackcrown-shop-facts"><span>블랙크라운 <b>SS 6종</b></span><span>SS 종류별 <b>10장 한정</b></span><span>카드구·레반 <b>SSS 각 5장</b></span><span>일반 SSS <b>라자크</b></span></div>'+(pack.drawEnabled||pack.openingScheduled?'<button class="bcp-button bcp-primary blackcrown-shop-action" data-blackcrown-pack-enter>'+(pack.drawEnabled?'블랙크라운팩 개봉':escapeHtml(openingLabel))+'</button>':'<div class="bcp-button blackcrown-shop-action blackcrown-shop-status" role="status">출시 예정 · 개봉 OFF</div>')+(pack.drawEnabled?'<p class="blackcrown-shop-note"><span>1회 '+Number(pack.prices?.single??pack.price).toLocaleString()+' 코인</span><span>10회 '+Number(pack.prices?.ten).toLocaleString()+' 코인</span></p>':'')+'</div><div class="blackcrown-shop-art">'+packResponsiveImage(pack,{hero:true})+'</div></div><section class="blackcrown-shop-collection"><div class="bcp-section-heading"><h3>블랙크라운 한정 컬렉션</h3><span>SS LIMITED · 6</span></div><div class="bcp-roster">'+collection+'</div><section class="bcp-legend-collection"><div class="bcp-section-heading"><h3>SSS 리미티드 · 카드구·레반</h3><span>팩 한도 각 5장</span></div><div class="bcp-sss-roster bcp-limited-sss">'+legends+'</div></section><section class="bcp-legend-collection"><div class="bcp-section-heading"><h3>일반 SSS · 별도 획득</h3><span>발행 한도 없음</span></div><div class="bcp-sss-roster">'+unlimited+'</div></section></section></section>';
}

function standardPackHero(pack) {
  if (pack.id === 'mercenary-bloodmoon-ss-limited') return bloodmoonPackHero(pack);
  if(pack.id==='mercenary-blue-gear')return bloodmoonPackHero(pack);
  if(pack.id==='mercenary-reversecall-streamer')return blackcrownPackHero(pack).replace('blackcrown-shop-hero','blackcrown-shop-hero streamer-pack-hero').replaceAll('REVERSE CALL · BLACK CROWN','REVERSE CALL · STREAMER').replaceAll('블랙크라운팩','리버스콜 스트리머 팩').replace('<h2>','<h2 style="word-break:keep-all">').replaceAll('data-blackcrown-pack-enter','data-streamer-pack-enter').replace('검은 왕관 아래, 새로운 계약이 시작된다.','리버스랜드 등록 스트리머를 위한 전용 계약.').replace('10장 한정','독립 한도').replace('SSS 각 5장','SSS 독립 한도').replace('팩 한도 각 5장','블랙크라운과 별도 재고').replace('블랙크라운 한정 컬렉션','스트리머 팩 · 블랙크라운 컬렉션');
  if (pack.id === 'mercenary-blackcrown-ss-limited') return blackcrownPackHero(pack);
  if (pack.id === 'mercenary-halloween-ss-limited') return halloweenPackHero(pack);
  if (pack.id === 'mercenary-limited') return limitedMercenaryPackHero(pack);
  if (pack.id === 'hyper') return hyperPackHero();
  return `<section class="game-hero pack-theme-${pack.theme}"><div class="hero-copy"><p class="eyebrow">${pack.subtitle}</p><h2>${escapeHtml(pack.name)}을<br><em>개봉하세요</em></h2><p>${escapeHtml(pack.description)}<br>100연속은 10장마다 ${pack.guarantee10} 이상 1장 · 20연속 ${pack.guarantee20} 이상 1장 보장</p><div class="draw-options"><button class="btn draw" data-pack-id="${pack.id}" data-count="1" data-cost="${pack.price}"><small>1 CARD</small>${Number(pack.price).toLocaleString()}코인</button><button class="btn draw hot hundred-draw" data-pack-id="${pack.id}" data-count="100" data-cost="${pack.price*100}"><small>100 CARDS · 10장마다 ${pack.guarantee10}+</small>${(pack.price*100).toLocaleString()}코인</button><button class="btn draw premium-btn" data-pack-id="${pack.id}" data-count="20" data-cost="${pack.price*20}"><small>20 CARDS · ${pack.guarantee20}+</small>${(pack.price*20).toLocaleString()}코인</button><button class="btn secondary auto-draw-config" data-pack-id="${pack.id}" data-default-count="20"><small>OFFICIAL AUTO DRAW</small>자동 뽑기 설정</button></div></div><div class="hero-pack-zone"><div class="pack-aura"></div>${packArt(pack)}</div></section>`;
}

function bindNewHyperdriveShop(){
  const root=document.getElementById('newHyperdriveShop');
  if(!root)return;
  if(!document.querySelector('link[data-new-hyperdrive-style]')){
    const link=document.createElement('link');
    link.rel='stylesheet';link.href='/css/new-hyperdrive-pack-v1.css';link.dataset.newHyperdriveStyle='';
    document.head.append(link);
  }
  const accountId=loadUser()?.serverUserId;
  void import('/js/new-hyperdrive-pack-v1.mjs').then(({mountNewHyperdriveShop})=>{
    if(!root.isConnected)return;
    mountNewHyperdriveShop({
      root,accountId,
      api:API_MODE?(path,options)=>apiRequest(path,options,{ttl:0,microcache:false}):null,
      async loadPrimeReveal(){
        await ensureFeatureResources('primeDraw');
        return window.PrimeDrawLiveV1985;
      },
      onResult(result){
        const user=loadUser();
        if(!user||user.serverUserId!==accountId)return;
        saveUser({...user,coin:Number(result.coin),cardShards:Number(result.cardShards)},{source:'draw'});
        for(const path of ['inventory','shell/summary','character/garage','vehicle-draw/prime/config'])clearApiCache(path);
        window.dispatchEvent(new CustomEvent('cnine:account-sync',{detail:{domains:['wallet','inventory','equipment']}}));
      }
    });
  }).catch(()=>{if(root.isConnected)root.textContent='뉴 하이퍼드라이브팩 화면을 불러오지 못했습니다.';});
}

function buyView(user) {
  const pack=getPack(selectedPackId),hero=pack.drawMode==='SUPERSTAR_CHANCE'?superstarPackHero(pack):standardPackHero(pack);
  return `${summaryBar(user)}${packSelector()}${hero}${cardStoreSecondaryMarkup()}`;
}

function hyperPackHero() {
  return `<section class="game-hero pack-theme-hyper"><div class="hero-copy"><p class="eyebrow">EXTREME HYPER PACK</p><span class="hyper-status" data-hyper-opening-label>개봉 준비 중</span><h2>다음 계약의<br><em>시작, 하이퍼팩</em></h2><p>꽝 · 마스터의 별 · 미스틱 에너지 · 용병카드<br>등급별 확률·용병별 가중치로 추첨 · 중복 카드는 수량으로 보관</p><div class="hyper-prices"><button class="btn" type="button" data-mercenary-open="1" disabled><small>1회 개봉</small>5억 코인</button><button class="btn" type="button" data-mercenary-open="10" disabled><small>10회 개봉</small>50억 코인</button></div><button type="button" class="hyper-auto-button" data-mercenary-auto disabled>자동 개봉 설정</button><button type="button" data-mercenary-recover hidden>이전 개봉 결과 확인</button><small class="hyper-safe-notice" data-mercenary-open-status>용병카드 개봉은 현재 OFF입니다.</small></div><div class="hero-pack-zone">${packArt(getPack('hyper'))}</div></section>`;
}

function recentCards(user) {
  const items = user.history.slice().reverse().filter(item=>{const card=cards.find(row=>String(row.id)===String(item.cardId));return card&&!collectionSurfaceCardHidden(card,user)}).slice(0,4);
  if (!items.length) return '<div class="empty-recent">아직 획득한 카드가 없습니다.<br>첫 카드를 뽑아보세요.</div>';
  return `<div class="recent-grid">${items.map(item => { const c=cards.find(x=>x.id===item.cardId); if(!c)return''; return `<button class="recent-item" data-card-id="${c.id}"><img src="${c.image}" style="object-position:${c.focusX}% ${c.focusY}%"><span><b>${escapeHtml(c.title)}${c.uniqueAbility?`<em class="recent-unique-tag ${uniqueAbilityTypeInfo(c).typeClass}" data-card-profile="${escapeHtml(String(c.id))}">◇ ${escapeHtml(uniqueAbilityTypeInfo(c).typeLabel)}</em>`:''}</b><small>${c.grade}${powerTypeIndicator(c)?` · ${powerTypeIndicator(c)}`:''}${item.duplicate?' · 보유중':' · NEW'}</small></span></button>`; }).join('')}</div>`;
}

function packArt(pack) {
  return `<div class="pack-envelope pack-image-envelope ${pack.theme}">${packResponsiveImage(pack,{classes:'pack-product-image',hero:true})}<div class="pack-image-gloss"></div></div>`;
}

const DEX_PREF_KEY='cnine:dexPreferences:v1';
function loadDexPrefs(){try{return {...{search:'',grade:'',sort:'default',favoriteOnly:false,favoriteMembers:[]},...JSON.parse(localStorage.getItem(DEX_PREF_KEY)||'{}')}}catch(_){return {search:'',grade:'',sort:'default',favoriteOnly:false,favoriteMembers:[]}}}
function saveDexPrefs(prefs){try{localStorage.setItem(DEX_PREF_KEY,JSON.stringify(prefs))}catch(_){}}
function groupDexMembers(visibleCards,owned){
  const members=new Map();
  for(const card of visibleCards){
    let member=members.get(card.name);
    if(!member){member={name:card.name,list:[],got:0};members.set(card.name,member);}
    member.list.push(card);
    if(owned.has(card.id))member.got++;
  }
  return members;
}
function sortDexMembers(items,prefs){const favorites=new Set(prefs.favoriteMembers||[]);return [...items].sort((a,b)=>{
  const favoriteDiff=Number(favorites.has(b.name))-Number(favorites.has(a.name));
  if(favoriteDiff)return favoriteDiff;
  if(prefs.sort==='name')return a.name.localeCompare(b.name,'ko');
  if(prefs.sort==='owned')return (b.got-a.got)||(b.list.length-a.list.length)||a.name.localeCompare(b.name,'ko');
  if(prefs.sort==='rate')return ((b.got/Math.max(1,b.list.length))-(a.got/Math.max(1,a.list.length)))||a.name.localeCompare(b.name,'ko');
  if(prefs.sort==='count')return (b.list.length-a.list.length)||a.name.localeCompare(b.name,'ko');
  return 0;
})}
function dexView(user) {
  const owned=ownedIds(user),prefs=loadDexPrefs(),visibleCards=collectionSurfaceCards(cards,user),visibleIds=new Set(visibleCards.map(card=>String(card.id))),visibleOwnedCount=[...owned].filter(id=>visibleIds.has(String(id))).length,uniqueCount=visibleCards.filter(card=>card.uniqueAbility).length;
  const members=sortDexMembers([...groupDexMembers(visibleCards,owned).values()],prefs);
  return `${summaryBar(user)}<section class="dex-cover"><div><p class="eyebrow">MY COLLECTION ALBUM</p><h2>리버스콜 도감</h2><p>멤버별 앨범을 펼쳐 수집한 카드와 고유 능력을 확인하세요.</p>${uniqueCount?`<button type="button" class="dex-unique-legend" data-scroll-unique="1"><i>◇</i><span><b>고유 능력 카드 ${uniqueCount}장</b><small>카드 이름 오른쪽의 유형 배지를 누르면 능력치 프로필이 바로 열립니다.</small></span></button>`:''}</div><div class="dex-cover-actions-v1359"><div class="dex-total"><b>${visibleOwnedCount}</b><span>/ ${visibleCards.length} CARDS</span></div><button type="button" id="dexBulkEnhancementBtn" class="dex-bulk-enhancement-entry-v1899"><span>⇧</span><b>일괄 강화</b><small>다중 선택 · 자동 진행</small></button><button type="button" id="highGradeRerollBtn" class="high-grade-reroll-btn-v1354" hidden><span>♻</span><b>고등급 재뽑기</b><small>등급별 계정 1회</small></button></div></section><div class="dex-toolbar"><div class="dex-search"><input id="dexSearch" value="${escapeHtml(prefs.search||'')}" placeholder="카드명 또는 멤버 검색"><select id="gradeFilter"><option value="">전체 등급</option>${['ICON','SUPERSTAR','ZENITH','FUR','PRESTIGE','LIMITED','MA','SSR','UR','HR','SR','R','U','C'].map(g=>`<option ${prefs.grade===g?'selected':''}>${g}</option>`).join('')}</select><select id="dexSort"><option value="default" ${prefs.sort==='default'?'selected':''}>기본 순서</option><option value="name" ${prefs.sort==='name'?'selected':''}>멤버 이름순</option><option value="owned" ${prefs.sort==='owned'?'selected':''}>보유 카드 많은순</option><option value="rate" ${prefs.sort==='rate'?'selected':''}>수집률 높은순</option><option value="count" ${prefs.sort==='count'?'selected':''}>전체 카드 많은순</option></select></div><div class="dex-toolbar-actions-v1356"><button type="button" id="favoriteMemberOnly" class="dex-favorite-filter ${prefs.favoriteOnly?'active':''}" aria-pressed="${prefs.favoriteOnly?'true':'false'}">★ 즐겨찾기 멤버만</button></div></div><div class="dex-guide"><span>멤버 이름 옆 별을 눌러 즐겨찾기</span><span>${uniqueCount?'유형 배지 선택 시 카드 능력치 확인':'즐겨찾기 멤버는 항상 위에 표시'}</span></div><div id="dexSections">${members.map((item,index)=>dexSection(item,owned,index,prefs,user)).join('')}</div>`;
}
function dexSection(item,owned,index=0,prefs=loadDexPrefs(),user=loadUser()) {
  const {name,list,got}=item,favorite=(prefs.favoriteMembers||[]).includes(name);
  const lazy=index>1;
  return `<section class="dex-section ${lazy?'collapsed':''} ${favorite?'favorite-member':''}" data-member="${escapeHtml(name)}" data-total="${list.length}" data-owned="${got}" data-dex-materialized="${lazy?'0':'1'}"><div class="dex-section-head"><button type="button" class="dex-fold-button"><span><i class="fold-icon">⌄</i><strong>${escapeHtml(name)}</strong><small>COLLECTION ALBUM</small></span><b>${got} / ${list.length}</b></button><button type="button" class="dex-member-favorite ${favorite?'active':''}" data-favorite-member="${escapeHtml(name)}" aria-label="${escapeHtml(name)} 즐겨찾기" aria-pressed="${favorite?'true':'false'}">★</button></div><div class="album-grid">${lazy?'':list.map(c=>cardHtml(c,owned.has(c.id),'small dex-card-display',user)).join('')}</div></section>`;
}
function materializeDexSection(section,user=loadUser(),memberCards,owned=ownedIds(user)){
  if(!section||section.dataset.dexMaterialized==='1')return;
  const grid=section.querySelector('.album-grid');if(!grid)return;
  const list=memberCards??collectionSurfaceCards(cards,user).filter(card=>card.name===section.dataset.member);
  grid.innerHTML=list.map(card=>cardHtml(card,owned.has(card.id),'small dex-card-display',user)).join('');
  section.dataset.dexMaterialized='1';window.CNineRuntime?.observe?.(section);
}


function battleView(user){
  const ownerRaid=`<div class="pve-mode-tabs"><button class="pve-mode-btn active" data-pveModeLegacy="false" data-pve-mode="deck">덱 편성</button><button class="pve-mode-btn" data-pve-mode="hunt">몬스터 토벌</button><button class="pve-mode-btn" data-pve-mode="raid">월드 레이드</button><button class="pve-mode-btn pve-escort-tab" id="pveEscortTab" data-pve-mode="escort">호송작전</button></div>`;
  return `${summaryBar(user)}${ownerRaid}<div id="pveHuntView" class="pve-hunt-redesign pve-hunt-v1179"><section class="battle-cover pve-hunt-cover"><div><p class="eyebrow" id="pveHeroEyebrow">REVERSE CALL PVE DECK</p><h2 id="pveHeroTitle">PvE 덱 편성</h2><p id="pveHeroDescription">PVP 덱 편성과 같은 카드 프레임 방식으로 출전 카드 5장을 구성합니다. 몬스터 토벌 화면에서는 편성 UI 없이 토벌 존만 사용합니다.</p></div><div class="battle-cover-side"><div class="battle-energy-card" id="battleEnergyCard"><div><span id="battleEnergyLabel">⚔ 전투 횟수</span><b id="battleEnergyCount">- / -</b></div><div class="battle-energy-track"><i id="battleEnergyFill"></i></div><small id="battleEnergyTimer">불러오는 중...</small></div><div class="battle-total pve-total-card"><span>현재 출전 전투력</span><b id="battleDeckPower">0</b><small id="battleDeckStatusText">아직 5장 편성이 완료되지 않았습니다</small></div></div></section><section class="pve-command-layout pve-command-layout-v1179"><section class="battle-panel pve-squad-panel pve-mobile-pane" data-pve-pane="deck"><div class="panel-title pve-panel-title"><div><p class="eyebrow">PVE DEPLOY DECK</p><h2>PvE 출전 덱</h2><small>항상 좌측 고정으로 보이는 전용 출전 덱 슬롯입니다.</small></div><div class="pve-deck-actions"><button type="button" class="pve-deck-btn save" id="saveBattleDeck"><span>💾</span> 덱 저장</button><button type="button" class="pve-deck-btn reset" id="clearBattleDeck"><span>↺</span> 덱 리셋</button></div></div><div class="pve-squad-summary"><article><small>편성 수</small><b id="battleDeckCount">0 / 5</b></article><article><small>출전 상태</small><b id="battleDeckReady">편성 중</b></article></div><div id="battleDeck" class="battle-deck pve-squad-grid pvp-deck-slots"></div></section><section class="battle-panel pve-builder-panel pve-mobile-pane" data-pve-pane="cards"><div class="pve-mobile-pane-title pve-panel-title"><div><p class="eyebrow">PVE DECK BUILDER</p><h2>덱 편성실</h2><small>보유 카드에서 출전 카드 5장을 조합하세요.</small></div></div><div class="pve-builder-helper"><span>카드를 누르면 출전 덱에 추가됩니다.</span><b>중복 선택 불가 · ICON 최대 2장 · 선택된 카드는 자동 잠금</b></div><div class="deck-filter-toolbar pve-deck-filter-toolbar"><label class="deck-filter-search"><i>⌕</i><input id="pveDeckSearch" type="search" autocomplete="off" placeholder="카드명 또는 멤버 검색"></label><label><small>등급</small><select id="pveDeckGrade"><option value="ALL">전체 등급</option>${['ICON','SUPERSTAR','ZENITH','FUR','PRESTIGE','LIMITED','MA','SSR','UR','HR','SR','R','U','C'].map(grade=>`<option value="${grade}">${grade}</option>`).join('')}</select></label><label><small>유형</small><select id="pveDeckType"><option value="ALL">전체 유형</option><option value="ATTACK">공격형</option><option value="DEFENSE">방어형</option><option value="SPEED">속도형</option><option value="HP">HP형</option><option value="NONE">기본형</option></select></label><label><small>정렬</small><select id="pveDeckSort"><option value="POWER_DESC">전투력 높은순</option><option value="GRADE_DESC">등급 높은순</option><option value="NAME_ASC">이름순</option></select></label><div class="deck-filter-result"><span id="pveDeckResultCount">0장</span><button type="button" id="pveDeckFilterReset">초기화</button></div></div><div id="battleCards" class="battle-card-picker pve-builder-list pvp-card-picker grouped"><div class="empty-recent">전투 정보를 불러오는 중...</div></div></section><aside class="battle-panel pve-target-panel pve-mobile-pane" data-pve-pane="monsters"><div class="panel-title pve-panel-title"><div><p class="eyebrow">MONSTER HUNT ZONE</p><h2>몬스터 토벌</h2><small>기존 2번째 화면 전체를 몬스터 토벌 존으로 사용합니다.</small></div></div><div id="battleMonsters" class="battle-monsters"></div></aside></section></div><div id="pveRiftView" class="pve-rift-view" hidden><div class="rift-loading"><i></i><b>차원의 균열을 확인하는 중...</b></div></div><div id="pveRaidView" class="pve-raid-view" hidden><div class="pvev2-loading raid-entry-loading"><i></i><b>월드 레이드 전황 연결 중</b><span>REVERSE CALL RAID SERVER</span></div></div><div id="pveEscortView" class="pve-escort-view" hidden><div class="escort-operation-loading"><i></i><b>호송 경로를 불러오는 중입니다.</b></div></div>`;
}

const PVE_VIEW_MODE_KEY='cnine_pve_view_mode';
function getPveViewMode(){try{const v=localStorage.getItem(PVE_VIEW_MODE_KEY);return v==='hunt'||v==='deck'?v:'deck'}catch{return 'deck'}}
function setPveViewMode(mode){try{localStorage.setItem(PVE_VIEW_MODE_KEY,mode==='hunt'?'hunt':'deck')}catch(_){}}
function applyPveViewMode(mode=getPveViewMode()){
  const raid=document.getElementById('pveRaidView');
  if(raid&&!raid.hidden)return;
  const hunt=document.getElementById('pveHuntView');
  document.querySelectorAll('.pve-mode-btn').forEach(b=>b.classList.toggle('active',b.dataset.pveMode===mode));
  if(!hunt)return;
  hunt.classList.toggle('pve-view-deck',mode==='deck');
  hunt.classList.toggle('pve-view-hunt',mode==='hunt');
  const eyebrow=document.getElementById('pveHeroEyebrow'),title=document.getElementById('pveHeroTitle'),description=document.getElementById('pveHeroDescription');
  if(mode==='hunt'){
    if(eyebrow)eyebrow.textContent='REVERSE CALL MONSTER HUNT';
    if(title)title.textContent='몬스터 토벌';
    if(description)description.textContent='저장된 PvE 덱으로 토벌 목표를 선택합니다. 넓어진 화면 전체를 몬스터 정보·난이도·보상·전투 시작에 사용합니다.';
  }else{
    if(eyebrow)eyebrow.textContent='REVERSE CALL PVE DECK';
    if(title)title.textContent='PvE 덱 편성';
    if(description)description.textContent='PVP 덱 편성과 같은 카드 프레임 방식으로 출전 카드 5장을 구성합니다. 카드 유형은 카드 안의 간결한 배지 하나로만 표시됩니다.';
  }
  if(isMobilePve()){
    const current=getMobilePveTab();
    if(mode==='hunt'&&current!=='monsters')setMobilePveTab('monsters',{scroll:false});
    if(mode==='deck'&&current==='monsters')setMobilePveTab('deck',{scroll:false});
  }
}


const MOBILE_PVE_TAB_KEY='cnine:mobilePveTab';
function isMobilePve(){return window.matchMedia('(max-width:760px)').matches}
function getMobilePveTab(){try{return sessionStorage.getItem(MOBILE_PVE_TAB_KEY)||''}catch(_){return ''}}
function saveMobilePveTab(tab){try{sessionStorage.setItem(MOBILE_PVE_TAB_KEY,tab)}catch(_){}}
function setMobilePveTab(tab,{scroll=true}={}){
  if(!['deck','cards','monsters'].includes(tab))tab='monsters';
  saveMobilePveTab(tab);
  const root=document.getElementById('pveHuntView');
  if(!root)return;
  root.dataset.mobilePveTab=tab;
  root.querySelectorAll('[data-pve-tab]').forEach(button=>{
    const active=button.dataset.pveTab===tab;
    button.classList.toggle('active',active);
    button.setAttribute('aria-selected',active?'true':'false');
  });
  root.querySelectorAll('[data-pve-pane]').forEach(pane=>{
    pane.classList.toggle('mobile-active',pane.dataset.pvePane===tab);
  });
  if(scroll&&isMobilePve()){
    const target=root.querySelector(`[data-pve-pane="${tab}"]`);
    requestAnimationFrame(()=>target?.scrollIntoView({behavior:'smooth',block:'start'}));
  }
}
function bindMobilePveTabs(){
  const root=document.getElementById('pveHuntView');
  if(!root)return;
  root.querySelectorAll('[data-pve-tab]').forEach(button=>{
    button.onclick=()=>setMobilePveTab(button.dataset.pveTab);
  });
  const requested=getMobilePveTab();
  const initial=requested||((deckCardCount(battleState.deck)===5)?'monsters':'deck');
  setMobilePveTab(initial,{scroll:false});
}
const LAST_PVE_MONSTER_KEY='cnine:lastPveMonsterId';
const PVE_MONSTER_TABS=['NORMAL','HARD','HELL','NIGHTMARE','APOCALYPSE'];
const APOCALYPSE_ENERGY_MAX=5;
const APOCALYPSE_ENERGY_RECHARGE_MINUTES=30;
function getLastPveMonsterId(){try{const value=Number(localStorage.getItem(LAST_PVE_MONSTER_KEY));return Number.isFinite(value)&&value>0?value:null}catch(_){return null}}
function saveLastPveMonsterId(monsterId){try{const value=Number(monsterId);if(Number.isFinite(value)&&value>0)localStorage.setItem(LAST_PVE_MONSTER_KEY,String(value))}catch(_){}}
let battleState={config:null,deckRules:normalizeDeckRules({}),battleEngine:{active:false,version:'LEGACY',mode:'LEGACY',playbackSpeed:1.3},monsters:[],selectedMonster:null,deck:[],characterBonus:{equipmentPve:0,equipmentPvp:0,garagePve:0,garagePvp:0,titlePve:0,pve:0,pvp:0},energy:null,apocalypseEnergy:null,energyTimer:null,serverOffset:0,restoreMonsterCursor:false,autoRunning:false,autoTargetBattles:0,autoRemaining:0,autoRequestId:'',autoSummary:null};
let battleViewRead=null,battleViewPending=null,battleDeckWriteSeq=0;
let battleViewLoadSeq=0,battleViewRetryTimer=null,battleViewRetryStreak=0,battleConfigRevision=0;
function invalidateBattleViewConfig(){
  battleConfigRevision++;battleViewRead=null;battleViewPending=null;
  clearApiCache('battle/config');clearApiCache('battle/config?view=energy');
}

function stopBattleEnergyTimer(){if(battleState.energyTimer){clearInterval(battleState.energyTimer);battleState.energyTimer=null}}
function battleEnergyText(ms){const sec=Math.max(0,Math.ceil(ms/1000)),m=Math.floor(sec/60),s=sec%60;return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`}
function requestPveFight(payload,config={}){
  // A fast repeat click or a stale auto-battle timer must not create a second
  // authoritative fight while the prior request is still settling.
  if(battleState.fightRequest)return battleState.fightRequest;
  const request=apiRequest('battle/fight',{method:'POST',body:JSON.stringify(payload)},config);
  const settled=request.finally(()=>{if(battleState.fightRequest===settled)battleState.fightRequest=null});
  battleState.fightRequest=settled;
  return settled;
}
function pveResolvedMonsterTab(monster){const raw=String(monster?.pveTab||monster?.category||(monster?.isBoss?'HELL':'NORMAL')).toUpperCase();return ({GENERAL:'NORMAL',ELITE:'HARD',BOSS:'HELL',EVENT:'HELL'})[raw]||raw}
function selectedPveMonster(){return (battleState.monsters||[]).find(monster=>Number(monster.id)===Number(battleState.selectedMonster))||null}
function selectedPveIsApocalypse(){const selected=selectedPveMonster();if(selected)return pveResolvedMonsterTab(selected)==='APOCALYPSE';const saved=pveMonsterFilterState();return String(saved.tab||'').toUpperCase()==='APOCALYPSE'}
function normalizeApocalypseEnergyClient(state){if(!state||typeof state!=='object')return null;const boosted=['MIRACLE','EXTREME'].includes(state.burningMode)&&Date.parse(String(state.burningEndsAt||''))>burningClientNow(),maxEnergy=boosted?10:APOCALYPSE_ENERGY_MAX,rechargeMinutes=boosted?5:APOCALYPSE_ENERGY_RECHARGE_MINUTES,unlimited=state.unlimited===true,raw=Number(state.energy),energy=unlimited?maxEnergy:Math.max(0,Math.min(maxEnergy,Number.isFinite(raw)?Math.floor(raw):0));return {...state,mode:'APOCALYPSE',burningMode:boosted?state.burningMode:'NONE',energy,maxEnergy,costPerBattle:1,rechargeMinutes}}
function activeBattleEnergy(){return selectedPveIsApocalypse()?(normalizeApocalypseEnergyClient(battleState.apocalypseEnergy)||{mode:'APOCALYPSE',unavailable:true,energy:0,maxEnergy:APOCALYPSE_ENERGY_MAX,costPerBattle:1,rechargeMinutes:APOCALYPSE_ENERGY_RECHARGE_MINUTES,nextRechargeAt:null}):battleState.energy}
function applyPveEnergyResponse(data={}){if(String(data.energyKind||'').toUpperCase()==='APOCALYPSE')battleState.apocalypseEnergy=normalizeApocalypseEnergyClient(data.energy)||battleState.apocalypseEnergy;else battleState.energy=data.energy||battleState.energy;return activeBattleEnergy()}
function renderBattleEnergy(){const apocalypse=selectedPveIsApocalypse(),e=activeBattleEnergy(),count=document.getElementById('battleEnergyCount'),fill=document.getElementById('battleEnergyFill'),timer=document.getElementById('battleEnergyTimer'),label=document.getElementById('battleEnergyLabel'),card=document.getElementById('battleEnergyCard');if(label)label.textContent=apocalypse?'아포칼립스 행동력':'⚔ 전투 횟수';if(card){card.classList.toggle('apocalypse-energy',apocalypse);card.dataset.energyKind=apocalypse?'APOCALYPSE':'STANDARD'}if(!e||!count)return;const start=document.getElementById('battleStart');if(e.unavailable){count.textContent='연결 확인 중';if(fill)fill.style.width='0%';if(timer)timer.textContent='아포칼립스 행동력 동기화 대기';if(start){start.disabled=true;start.textContent='아포칼립스 행동력 확인 중'}return}count.textContent=e.unlimited?'∞ 무제한':`${e.energy} / ${e.maxEnergy}`;if(fill)fill.style.width=`${e.unlimited?100:Math.max(0,Math.min(100,e.energy/e.maxEnergy*100))}%`;if(timer){if(e.unlimited)timer.textContent=apocalypse?(e.burningMode==='MIRACLE'?'미라클 버닝 · 무제한 계정':'일반 행동력 · 무제한 계정'):'무제한 적용';else if(e.energy>=e.maxEnergy)timer.textContent=apocalypse?(e.burningMode==='MIRACLE'?'미라클 버닝 · 최대 10회 · 충전 완료':'버닝 미적용 · 최대 5회 · 충전 완료'):'충전 완료';else if(e.nextRechargeAt){const remain=Date.parse(e.nextRechargeAt)-(Date.now()+battleState.serverOffset);timer.textContent=remain<=0?'충전 갱신 중...':`${apocalypse?(e.burningMode==='MIRACLE'?'미라클 버닝 · 5분 충전 · ':'버닝 미적용 · 30분 충전 · '):''}다음 충전 ${battleEnergyText(remain)}`;}else timer.textContent=apocalypse?(e.burningMode==='MIRACLE'?'미라클 버닝 · 충전 대기':'버닝 미적용 · 충전 대기'):'충전 대기';}if(start){const noEnergy=!e.unlimited&&e.energy<e.costPerBattle,autoChecked=!apocalypse&&document.getElementById('battleAuto')?.checked,violation=deckGradeLimitViolation(battleState.deck,battleState.deckRules);start.disabled=deckCardCount(battleState.deck)!==5||!battleState.selectedMonster||noEnergy||Boolean(violation);start.textContent=violation?(violation.minimum?'FUR 미만 카드 교체':`${deckGradeRuleLabel(violation.grade)} 편성 제한 확인`):noEnergy?(apocalypse?'아포칼립스 행동력 부족':'전투 횟수 부족'):autoChecked?'1회 전투 후 전체 소탕':'전투 시작';}}
function startBattleEnergyTimer(){stopBattleEnergyTimer();renderBattleEnergy();battleState.energyTimer=setInterval(()=>{if(!document.getElementById('battleEnergyCount'))return stopBattleEnergyTimer();const e=activeBattleEnergy();if(e&&!e.unlimited&&e.nextRechargeAt&&Date.parse(e.nextRechargeAt)<=(Date.now()+battleState.serverOffset)){loadBattleEnergyOnly();return}renderBattleEnergy()},1000)}
async function loadBattleEnergyOnly(){const token=API_TOKEN;try{const d=await apiRequest('battle/config?view=energy',{}, {ttl:0});if(token!==API_TOKEN)return;battleState.energy=d.energy;battleState.apocalypseEnergy=normalizeApocalypseEnergyClient(d.apocalypseEnergy)||battleState.apocalypseEnergy;battleState.deckRules=normalizeDeckRules(d.deckRules||battleState.deckRules);battleState.serverOffset=Date.parse(d.serverNow||new Date().toISOString())-Date.now();startBattleEnergyTimer()}catch(_){renderBattleEnergy()}}
window.activeBattleEnergy=activeBattleEnergy;window.applyPveEnergyResponse=applyPveEnergyResponse;window.selectedPveIsApocalypse=selectedPveIsApocalypse;

function battleCardPower(card,user,settings){const grade=String(card?.grade||card?.rarity||'').trim().toUpperCase(),rawCardId=String(card?.id??card?.card_id??'').trim(),cardId=rawCardId.toUpperCase(),gradePower=Number(settings?.powerByGrade?.[grade]),savedPower=Number(card?.basePower??card?.base_power),base=['PRESTIGE','ZENITH','SUPERSTAR'].includes(grade)&&Number.isFinite(gradePower)?Math.max(0,gradePower):(Number.isFinite(savedPower)&&savedPower>0?savedPower:(Number.isFinite(gradePower)?Math.max(0,gradePower):0)),lv=Math.max(0,Math.min(grade==='FUR'?15:13,Number(user.breakthroughs?.[rawCardId]??user.breakthroughs?.[cardId]??0))),pct=clientBreakthroughBonusPercent(grade,lv,settings),power=Math.floor(base*(1+pct/100)),specialBonus=grade==='FUR'&&cardId===FAKER_CHAMPIONSHIP_CARD_ID?FAKER_FLAT_POWER_BONUS:0;
  // 서버와 동일: 강화가 끝난 일반 FUR/ZENITH 전투력 중 높은 값에 +10,000.
  if(grade==='ICON')return Math.round((base||180000)*(1+Math.floor(Math.min(10,lv))/5));
  if(grade==='SUPERSTAR'){
    const referenceUser={breakthroughs:{SUPERSTAR_REFERENCE:lv}};
    return Math.max(battleCardPower({grade:'FUR',id:'SUPERSTAR_REFERENCE'},referenceUser,settings),battleCardPower({grade:'ZENITH',id:'SUPERSTAR_REFERENCE'},referenceUser,settings))+10000;
  }
  if(grade!=='LIMITED'||lv<11)return power+specialBonus;const prestigeBase=Math.max(0,Number(settings?.powerByGrade?.PRESTIGE||0)),prestigePct=Number(settings?.breakthroughBonus?.[10]||0),prestige10=Math.floor(prestigeBase*(1+prestigePct/100));if(prestige10<=0)return power+specialBonus;const limited10=Math.floor(base*(1+Number(settings?.breakthroughBonus?.[10]||0)/100)),stepCap=Math.floor(limited10+Math.max(0,prestige10-limited10)*(lv-10)/3);return Math.min(power,prestige10,stepCap)+specialBonus;}
function pveDeckCardMini(card,user=loadUser()){
  const power=battleCardPower(card,user,battleState.config);
  return `<div class="pve-card-mini-full pvp-card-mini-full">${cardHtml(card,true,'pve-deck-card-display pvp-card-display',user)}<div class="pve-card-extra pvp-card-extra compact deck-card-summary"><b>${escapeHtml(card.grade||card.rarity||'C')}</b><strong>${power.toLocaleString()}</strong></div></div>`;
}
function pveDeckGradeGroups(list=[]){
  return [...new Set(list.map(card=>card.grade))].map(grade=>({grade,cards:list.filter(card=>card.grade===grade)}));
}
const VIRTUAL_CARD_CHUNK_SIZE=18;
const virtualCardLists=new WeakMap();
const activeVirtualCardLists=new Map();
function virtualCardChunkRows(groups=[]){
  const chunks=[];
  groups.forEach(group=>{for(let start=0;start<group.cards.length;start+=VIRTUAL_CARD_CHUNK_SIZE)chunks.push({grade:group.grade,cards:group.cards.slice(start,start+VIRTUAL_CARD_CHUNK_SIZE),first:start===0});});
  return chunks;
}
function virtualCardColumns(root){
  const width=Math.max(280,root?.clientWidth||720);
  if(width<=480)return 2;if(width<=980)return 3;
  return Math.max(2,Math.floor((width+10)/178));
}
function virtualCardChunkHeight(root,chunk){
  const width=Math.max(280,root?.clientWidth||720),columns=virtualCardColumns(root),cardWidth=Math.max(118,(width-(columns-1)*10-8)/columns),rows=Math.ceil(chunk.cards.length/columns);
  return Math.ceil((chunk.first?48:8)+rows*(cardWidth*1.58+10)+10);
}
function mountVirtualCardGroups(root,groups,{kind='pve',renderCard,onPick,scrollTop}={}){
  if(!root)return;
  activeVirtualCardLists.get(kind)?.destroy?.();
  virtualCardLists.get(root)?.destroy?.();
  const chunks=virtualCardChunkRows(groups),previousScroll=Math.max(0,Number(scrollTop??root.scrollTop??0));
  if(!chunks.length){root.innerHTML='<div class="empty-recent deck-filter-empty"><b>조건에 맞는 카드가 없습니다.</b><span>검색어나 필터를 변경해보세요.</span></div>';return;}
  const prefix=kind==='pvp'?'pvp':'pve';
  root.innerHTML=chunks.map((chunk,index)=>`<section class="${prefix}-grade-group pvp-grade-group grade-${String(chunk.grade).toLowerCase()} virtual-card-chunk ${chunk.first?'':'virtual-card-continuation'}" data-virtual-card-chunk="${index}" style="height:${virtualCardChunkHeight(root,chunk)}px">${chunk.first?`<div class="${prefix}-grade-title pvp-grade-title"><b>${escapeHtml(chunk.grade)}</b><span>${groups.find(group=>group.grade===chunk.grade)?.cards.length||chunk.cards.length}장</span></div>`:''}<div class="virtual-card-placeholder" aria-hidden="true"></div></section>`).join('');
  const nodes=[...root.querySelectorAll('[data-virtual-card-chunk]')],state={observer:null,resizeObserver:null,unregister:null,destroyed:false,destroy(){if(this.destroyed)return;this.destroyed=true;this.observer?.disconnect();this.resizeObserver?.disconnect();this.unregister?.();if(activeVirtualCardLists.get(kind)===this)activeVirtualCardLists.delete(kind);}};
  virtualCardLists.set(root,state);
  activeVirtualCardLists.set(kind,state);
  const gridClass=kind==='pvp'?'pvp-grade-grid':'pve-grade-grid pvp-grade-grid';
  const materialize=node=>{
    if(state.destroyed||node.dataset.virtualMaterialized==='1')return;
    const index=Number(node.dataset.virtualCardChunk),chunk=chunks[index];if(!chunk)return;
    const title=node.querySelector(':scope > .pvp-grade-title')?.outerHTML||'';
    node.style.height='auto';node.innerHTML=`${title}<div class="${gridClass}">${chunk.cards.map(renderCard).join('')}</div>`;node.dataset.virtualMaterialized='1';
    requestAnimationFrame(()=>{if(!node.isConnected||state.destroyed)return;node.dataset.virtualMeasured=String(Math.ceil(node.getBoundingClientRect().height));window.CNineRuntime?.observe?.(node)});
  };
  const unmaterialize=node=>{
    if(state.destroyed||node.dataset.virtualMaterialized!=='1'||node.contains(document.activeElement))return;
    const index=Number(node.dataset.virtualCardChunk),chunk=chunks[index];if(!chunk)return;
    const measured=Math.max(1,Number(node.dataset.virtualMeasured)||Math.ceil(node.getBoundingClientRect().height)||virtualCardChunkHeight(root,chunk)),title=node.querySelector(':scope > .pvp-grade-title')?.outerHTML||'';
    node.style.height=`${measured}px`;node.innerHTML=`${title}<div class="virtual-card-placeholder" aria-hidden="true"></div>`;node.dataset.virtualMaterialized='0';
  };
  nodes.slice(0,2).forEach(materialize);
  const overflow=getComputedStyle(root).overflowY,scrollRoot=/(?:auto|scroll)/.test(overflow)?root:null;
  if('IntersectionObserver'in window){state.observer=new IntersectionObserver(entries=>entries.forEach(entry=>{entry.target.dataset.virtualVisible=entry.isIntersecting?'1':'0';if(entry.isIntersecting)materialize(entry.target);else if(entry.target.dataset.virtualMaterialized==='1'){const idle=window.requestIdleCallback||((callback)=>setTimeout(callback,80));idle(()=>{if(entry.target.dataset.virtualVisible==='0')unmaterialize(entry.target)},{timeout:350})}}),{root:scrollRoot,rootMargin:'900px 0px'});nodes.forEach(node=>state.observer.observe(node));}
  else nodes.forEach(materialize);
  if('ResizeObserver'in window){state.resizeObserver=new ResizeObserver(()=>nodes.forEach((node,index)=>{if(node.dataset.virtualMaterialized!=='1')node.style.height=`${virtualCardChunkHeight(root,chunks[index])}px`}));state.resizeObserver.observe(root);}
  root.onclick=event=>{const button=event.target.closest(kind==='pvp'?'[data-cid]':'[data-pick]');if(button&&root.contains(button))onPick?.(button)};
  root.scrollTop=previousScroll;
  state.unregister=window.CNineRuntime?.registerCleanup?.(()=>state.destroy())||null;
}
const PVE_DECK_FILTER_KEY='cnine_pve_deck_filter_v1';
function loadPveDeckFilter(){try{return {query:'',grade:'ALL',type:'ALL',sort:'POWER_DESC',...JSON.parse(localStorage.getItem(PVE_DECK_FILTER_KEY)||'{}')}}catch{return {query:'',grade:'ALL',type:'ALL',sort:'POWER_DESC'}}}
function savePveDeckFilter(filter){try{localStorage.setItem(PVE_DECK_FILTER_KEY,JSON.stringify(filter))}catch(_){}}
function cardDeckType(card){return String(uniqueAbilityDominant(card)?.key||'NONE').toUpperCase()}
function filterDeckCards(list=[],filter={},user=loadUser(),settings=battleState.config,pveNameTies=false){
  const query=String(filter.query||'').trim().toLowerCase(),grade=String(filter.grade||'ALL').toUpperCase(),type=String(filter.type||'ALL').toUpperCase(),sort=String(filter.sort||'POWER_DESC').toUpperCase();
  const rows=list.filter(card=>{
    if(grade!=='ALL'&&String(card.grade||card.rarity||'').toUpperCase()!==grade)return false;
    if(type!=='ALL'&&cardDeckType(card)!==type)return false;
    if(query&&!`${card.title||''} ${card.name||''} ${card.grade||''}`.toLowerCase().includes(query))return false;
    return true;
  });
  const powers=new Map(),power=card=>{
    if(!powers.has(card))powers.set(card,battleCardPower(card,user,settings));
    return powers.get(card);
  };
  rows.sort((a,b)=>{
    if(sort==='NAME_ASC'){
      const byName=String(a.name||a.title||'').localeCompare(String(b.name||b.title||''),'ko')||String(a.title||'').localeCompare(String(b.title||''),'ko');
      if(byName||!pveNameTies)return byName;
    }
    const byGrade=(gradeOrder[b.grade]||0)-(gradeOrder[a.grade]||0);
    if(sort==='GRADE_DESC'||sort==='NAME_ASC')return byGrade||power(b)-power(a);
    return power(b)-power(a)||byGrade;
  });
  return rows;
}
// Empty editing slots stay in place; only complete five-card decks are saved.
function deckCardCount(deck){return (deck||[]).filter(Boolean).length}
function clearDeckSlot(state,id){const index=state.deck.findIndex(value=>String(value)===String(id));if(index<0)return;state.deck=Array.from({length:5},(_,i)=>i===index?'':state.deck[i]||'');state.deckEditSlot=index;}
function fillDeckSlot(state,id){let index=Number.isInteger(state.deckEditSlot)&&!state.deck[state.deckEditSlot]?state.deckEditSlot:-1;if(index<0)index=Array.from({length:5},(_,i)=>i).find(i=>!state.deck[i])??-1;if(index<0||state.deck.some(value=>String(value)===String(id)))return false;state.deck[index]=String(id);state.deckEditSlot=null;return true;}
function selectEmptyDeckSlot(state,index){if(Number.isInteger(index)&&index>=0&&index<5&&!state.deck[index])state.deckEditSlot=index;}
function renderPveDeckCardList(owned,user=loadUser()){
  const root=document.getElementById('battleCards');if(!root)return;
  const filter=loadPveDeckFilter(),deckSet=new Set(battleState.deck),rows=filterDeckCards(owned,filter,user,battleState.config,true),groups=pveDeckGradeGroups(rows);
  mountVirtualCardGroups(root,groups,{kind:'pve',renderCard:card=>`<button type="button" class="pve-frame-pick pvp-pick ${deckSet.has(card.id)?'selected':''}" data-pick="${card.id}" ${deckSet.has(card.id)?'disabled':''}>${pveDeckCardMini(card,user)}${deckSet.has(card.id)?'<span class="pve-selected-cover"><b>편성됨</b></span>':''}</button>`,onPick:button=>{if(deckCardCount(battleState.deck)>=5)return alert('PVE 덱은 5장까지 편성할 수 있습니다.');const card=cards.find(item=>String(item.id)===String(button.dataset.pick)),rules=normalizeDeckRules(battleState.deckRules),grade=String(card?.grade||card?.rarity||'').toUpperCase(),hasLimit=Object.prototype.hasOwnProperty.call(rules.gradeLimits,grade),limit=Number(rules.gradeLimits?.[grade]);if(hasLimit&&deckGradeCount(battleState.deck,grade)>=limit)return alert(`${deckGradeRuleLabel(grade)} 카드는 PVE 덱에 최대 ${limit}장까지만 편성할 수 있습니다.`);const scrollTop=root.scrollTop;fillDeckSlot(battleState,button.dataset.pick);renderBattleBuilder();requestAnimationFrame(()=>{const next=document.getElementById('battleCards');if(next)next.scrollTop=scrollTop})}});
  const count=document.getElementById('pveDeckResultCount');if(count)count.textContent=`${rows.length}장`;
}
function bindPveDeckFilters(owned,user=loadUser()){
  const filter=loadPveDeckFilter(),search=document.getElementById('pveDeckSearch'),grade=document.getElementById('pveDeckGrade'),type=document.getElementById('pveDeckType'),sort=document.getElementById('pveDeckSort'),reset=document.getElementById('pveDeckFilterReset');
  const resetScroll=()=>{const root=document.getElementById('battleCards');if(root)root.scrollTop=0};
  if(search){search.value=filter.query||'';search.oninput=()=>{filter.query=search.value;savePveDeckFilter(filter);resetScroll();renderPveDeckCardList(owned,user);search.focus();search.setSelectionRange(search.value.length,search.value.length)}}
  if(grade){grade.value=filter.grade||'ALL';grade.onchange=()=>{filter.grade=grade.value;savePveDeckFilter(filter);resetScroll();renderPveDeckCardList(owned,user)}}
  if(type){type.value=filter.type||'ALL';type.onchange=()=>{filter.type=type.value;savePveDeckFilter(filter);resetScroll();renderPveDeckCardList(owned,user)}}
  if(sort){sort.value=filter.sort||'POWER_DESC';sort.onchange=()=>{filter.sort=sort.value;savePveDeckFilter(filter);resetScroll();renderPveDeckCardList(owned,user)}}
  if(reset)reset.onclick=()=>{const next={query:'',grade:'ALL',type:'ALL',sort:'POWER_DESC'};savePveDeckFilter(next);bindPveDeckFilters(owned,user);renderPveDeckCardList(owned,user)};
}
function isTransientBattleConfigError(error){
  const code=String(error?.code||'').toUpperCase(),message=String(error?.message||'').toLowerCase();
  return error?.timeout===true||[409,429,502,503,504].includes(Number(error?.status))||['D1_OVERLOADED','USER_ACTION_IN_PROGRESS'].includes(code)||message.includes('overloaded')||message.includes('database is locked')||message.includes('sqlite_busy');
}
// V1802-perf: 전투 화면 즉시 표시용 캐시.
// 몬스터 목록·전투 설정은 전 유저 공통이고 자주 바뀌지 않으므로, 마지막 성공분을 그대로 재사용해 먼저 그린다.
// 에너지처럼 시시각각 변하는 값은 서버 응답이 오면 덮어쓴다. 실제 전투 요청은 서버가 다시 검증하므로 안전하다.
const BATTLE_VIEW_SNAPSHOT_MAX_AGE=12*60*60*1000;
function saveBattleViewSnapshot(data,monsters,deck){
  try{
    writeStartupSnapshot({battleView:{
      settings:data?.settings||null,
      deckRules:data?.deckRules||null,
      battleEngine:data?.battleEngine||null,
      monsters:Array.isArray(monsters)?monsters:[],
      deck:Array.isArray(deck)?deck:[],
      characterBonus:data?.characterBonus||null,
      energy:data?.energy||null,
      apocalypseEnergy:normalizeApocalypseEnergyClient(data?.apocalypseEnergy),
      savedAt:Date.now()
    }});
  }catch(error){console.warn('전투 화면 캐시 저장 실패:',error)}
}
function hydrateBattleViewFromSnapshot(){
  try{
    const cached=readStartupSnapshot()?.battleView;
    if(!cached||!Array.isArray(cached.monsters)||!cached.monsters.length)return false;
    if(Date.now()-Number(cached.savedAt||0)>BATTLE_VIEW_SNAPSHOT_MAX_AGE)return false;
    const owned=ownedIds(loadUser());
    const deck=(cached.deck||[]).map(String).filter(id=>owned.has(id)&&cards.some(c=>String(c.id)===id)).slice(0,5);
    const lastMonsterId=getLastPveMonsterId();
    const selectedMonster=cached.monsters.some(m=>Number(m.id)===Number(lastMonsterId))?lastMonsterId:(cached.monsters[0]?.id??null);
    battleState={...battleState,
      config:cached.settings||battleState.config,
      deckRules:normalizeDeckRules(cached.deckRules||battleState.deckRules),
      battleEngine:cached.battleEngine||battleState.battleEngine||{active:false,version:'LEGACY',mode:'LEGACY',playbackSpeed:1.3},
      monsters:cached.monsters,selectedMonster,deck,
      characterBonus:cached.characterBonus||battleState.characterBonus||{equipmentPve:0,equipmentPvp:0,garagePve:0,garagePvp:0,titlePve:0,pve:0,pvp:0},
      energy:cached.energy||battleState.energy||null,
      apocalypseEnergy:normalizeApocalypseEnergyClient(cached.apocalypseEnergy)||battleState.apocalypseEnergy||null,
      restoreMonsterCursor:true,fromCache:true};
    return true;
  }catch(error){console.warn('전투 화면 캐시 복원 실패:',error);return false}
}
function renderBattleSnapshot(){
  if(!document.getElementById('battleCards')||!(battleState.monsters||[]).length)return false;
  renderBattleBuilder();bindMobilePveTabs();applyPveViewMode(getPveViewMode());startBattleEnergyTimer();
  return true;
}
function setBattleReconnectStatus(message){
  const timer=document.getElementById('battleEnergyTimer');if(timer)timer.textContent=message;
  if(!(battleState.monsters||[]).length){const root=document.getElementById('battleCards');if(root)root.innerHTML=`<div class="empty-recent battle-config-reconnecting"><b>전투 정보를 다시 연결하고 있습니다.</b><span>${escapeHtml(message)}</span></div>`}
}
async function loadBattleView(){
  if(battleViewRetryTimer){clearTimeout(battleViewRetryTimer);battleViewRetryTimer=null}
  // A fight response already contains the current energy/user state. Reuse the
  // in-memory deck and target once when returning from that battle.
  if(battleState.reuseBattleSnapshot&&(battleState.monsters||[]).length){battleState.reuseBattleSnapshot=false;renderBattleBuilder();startBattleEnergyTimer();return;}
  if(!API_MODE){const root=document.getElementById('battleCards');if(root)root.innerHTML='<div class="empty-recent">현재 전투 콘텐츠를 이용할 수 없습니다. 잠시 후 다시 시도해주세요.</div>';return;}
  // V1802-perf: 서버가 밀릴 때 4연속 재시도는 그 순간 트래픽을 4배로 만들어 상황을 더 악화시켰다.
  // 시도를 3회로 줄이고 간격을 넉넉히 둔다. 타임아웃도 5초 → 12초로 올려, 느릴 뿐인 응답을 실패로 버리지 않는다.
  // V1802-perf: 새로고침 직후엔 메모리에 아무것도 없어서, 서버가 답할 때까지(현재 1초 안팎) 화면이 비어 있었다.
  // 마지막으로 성공한 구성을 저장해 두고 그걸로 먼저 그린 다음, 서버 응답이 오면 조용히 갱신한다.
  if(!(battleState.monsters||[]).length)hydrateBattleViewFromSnapshot();
  const root=document.getElementById('pveHuntView'),token=API_TOKEN,epoch=PLAYER_STATE_MUTATION_EPOCH;
  const initialDeck=JSON.stringify(battleState.deck),deckWrite=battleDeckWriteSeq,revision=battleConfigRevision,loadSeq=++battleViewLoadSeq;
  const current=()=>loadSeq===battleViewLoadSeq&&runtimeCommandContext==='battle'&&token===API_TOKEN&&root===document.getElementById('pveHuntView');
  const pending={root,token,epoch};battleViewPending=pending;
  try{
    const snapshotVisible=renderBattleSnapshot(),retryDelays=[0,700,2000];
    // 화면이 이미 그려져 있으면 조용히 갱신한다. 에너지 표시를 '동기화 중' 문구로 덮어쓰지 않는다.
    if(snapshotVisible&&battleState.fromCache)battleState.fromCache=false;
    let lastError=null;
    for(let attempt=0;attempt<retryDelays.length;attempt+=1){
      if(!current())return;
      if(retryDelays[attempt])await battleSleep(retryDelays[attempt]);
      try{
        const d=await apiRequest('battle/config',{}, {ttl:0,timeoutMs:12000,replaceInflight:attempt>0});
        if(!current())return;
        const owned=ownedIds(loadUser()),savedDeck=(Array.isArray(d.deck)?d.deck.map(String):[]).filter(id=>owned.has(id)&&cards.some(c=>c.id===id)).slice(0,5),monsters=d.monsters||[],lastMonsterId=getLastPveMonsterId(),selectedMonster=monsters.some(m=>Number(m.id)===Number(lastMonsterId))?lastMonsterId:(monsters[0]?.id||null);
        const sameEpoch=epoch===PLAYER_STATE_MUTATION_EPOCH;
        const deck=initialDeck===JSON.stringify(battleState.deck)&&deckWrite===battleDeckWriteSeq?savedDeck:battleState.deck;
        if(revision===battleConfigRevision)battleViewRead={root,token,epoch,at:Date.now(),deck:JSON.stringify(savedDeck)};
        stopBattleEnergyTimer();battleViewRetryStreak=0;
        battleState={...battleState,config:d.settings,deckRules:normalizeDeckRules(d.deckRules),battleEngine:d.battleEngine||{active:false,version:'LEGACY',mode:'LEGACY',playbackSpeed:1.3},monsters,selectedMonster,deck,characterBonus:d.characterBonus||{equipmentPve:0,equipmentPvp:0,garagePve:0,garagePvp:0,titlePve:0,pve:0,pvp:0},energy:d.energy||null,apocalypseEnergy:normalizeApocalypseEnergyClient(d.apocalypseEnergy),energyTimer:null,serverOffset:Date.parse(d.serverNow||new Date().toISOString())-Date.now(),restoreMonsterCursor:true};
        if(!root?.hidden){renderBattleBuilder();bindMobilePveTabs();applyPveViewMode(getPveViewMode());startBattleEnergyTimer();}
        if(sameEpoch)saveBattleViewSnapshot(d,monsters,savedDeck);
        return;
      }catch(error){
        if(!current())return;
        lastError=error;
        if(!isTransientBattleConfigError(error))break;
        setBattleReconnectStatus(`서버 응답 재확인 중 · ${attempt+1}/${retryDelays.length}`);
      }
    }
    if(!current())return;
    if((battleState.monsters||[]).length){renderBattleSnapshot();setBattleReconnectStatus('기존 전투 정보를 표시 중 · 서버 자동 재연결 대기');}
    else setBattleReconnectStatus(lastError?.message||'전투 정보를 불러오지 못했습니다.');
    if(isTransientBattleConfigError(lastError)){
      // 화면을 열어둔 유저 전원이 1.8초마다 다시 두드리면 서버가 회복할 틈이 없다.
      // 실패가 이어질수록 간격을 3초 → 6 → 12 → 24 → 30초(상한)로 늘린다.
      battleViewRetryStreak=Math.min(battleViewRetryStreak+1,5);
      const backoff=Math.min(30000,3000*(2**(battleViewRetryStreak-1)))+Math.floor(Math.random()*600);
      battleViewRetryTimer=setTimeout(()=>{battleViewRetryTimer=null;if(runtimeCommandContext==='battle')void loadBattleView()},backoff);
    }
  }finally{if(battleViewPending===pending)battleViewPending=null;}
}

function pveMonsterFilterState(){try{return JSON.parse(localStorage.getItem('cnine_pve_monster_filter')||'{}')}catch{return {}}}
function savePveMonsterFilterState(v){localStorage.setItem('cnine_pve_monster_filter',JSON.stringify(v))}
function monsterCategoryLabel(v){return ({GENERAL:'일반',ELITE:'정예',BOSS:'보스',EVENT:'이벤트',NORMAL:'노말',HARD:'하드',HELL:'헬',NIGHTMARE:'나이트메어',APOCALYPSE:'아포칼립스'})[String(v||'NORMAL').toUpperCase()]||'노말'}
function apocalypseMonsterRules(monster){const value=monster?.apocalypse||{},skill=value.skill||{};if(Array.isArray(skill.skills))return `<div class="apocalypse-rule-board"><header><small>APOCALYPSE · 군단 전투</small><b>보스 + 쫄몹 ${Number(skill.minionCount||6)}마리</b><span>전원 처치 시 승리 · 보스가 1·2·3번째 행동에 전용 스킬을 사용합니다.</span></header><div>${skill.skills.map(s=>`<article><small>${({seal:'봉인',curse:'힐불가 저주',ultimate:'궁극기'})[s.kind]}</small><b>${escapeHtml(s.name)}</b><span>${escapeHtml(s.description)}</span></article>`).join('')}</div></div>`;return `<div class="apocalypse-rule-board"><header><small>APOCALYPSE MONSTER RULES</small><b>${escapeHtml(skill.name||'전용 스킬')}</b><span>${escapeHtml(skill.description||'전투 개막과 동시에 아포칼립스 전용 스킬을 사용합니다.')}</span></header><div><article><small>시작 방어막</small><b>${Number(value.shieldPercent||0)}% HP</b></article><article><small>행동 속도</small><b>${Number(value.speedPercent||0)}%</b></article><article><small>연속 공격</small><b>${Number(value.attackCount||2)}회</b></article><article><small>강제 행동</small><b>${Number(value.forcedActionEvery||4)}턴마다</b></article><article><small>스킬 피해</small><b>${Number(skill.damagePercent||0)}%</b></article></div></div>`}
function renderPveMonsterBrowser(){
  const root=document.getElementById('battleMonsters');if(!root)return;
  const saved=pveMonsterFilterState(),legacyTabMap={ALL:'NORMAL',GENERAL:'NORMAL',ELITE:'HARD',BOSS:'HELL',EVENT:'HELL'},state={tab:'NORMAL',sort:'POWER_ASC',query:'',...saved};
  state.tab=legacyTabMap[String(state.tab||'NORMAL').toUpperCase()]||String(state.tab||'NORMAL').toUpperCase();if(!PVE_MONSTER_TABS.includes(state.tab))state.tab='NORMAL';
  const tabRows=(battleState.monsters||[]).filter(monster=>pveResolvedMonsterTab(monster)===state.tab),rows=tabRows.filter(monster=>String(monster.name||'').toLowerCase().includes(String(state.query||'').toLowerCase())).sort((x,y)=>state.sort==='POWER_DESC'?Number(y.battlePower)-Number(x.battlePower):state.sort==='NAME'?String(x.name).localeCompare(String(y.name),'ko'):Number(x.battlePower)-Number(y.battlePower));
  const selected=(battleState.monsters||[]).find(monster=>Number(monster.id)===Number(battleState.selectedMonster)&&pveResolvedMonsterTab(monster)===state.tab)||rows[0]||null,isApocalypse=state.tab==='APOCALYPSE';
  if(selected&&Number(battleState.selectedMonster)!==Number(selected.id)){battleState.selectedMonster=Number(selected.id);saveLastPveMonsterId(battleState.selectedMonster)}else if(!tabRows.length)battleState.selectedMonster=null;
  const target=selected?`${selected.image?`<img class="pve-target-image" src="${selected.image}" alt="${escapeHtml(selected.name)}">`:'<div class="pve-target-image placeholder">👹</div>'}<div class="pve-target-copy"><span class="pve-target-tag">${monsterCategoryLabel(pveResolvedMonsterTab(selected))}</span><h3>${escapeHtml(selected.name)}</h3><div class="pve-target-stats"><article><small>요구 전투력</small><b>${Number(selected.battlePower||0).toLocaleString()}</b></article><article><small>승리 보상</small><b>◈ ${Number(selected.rewardCoin||0).toLocaleString()}</b></article></div>${isApocalypse?apocalypseMonsterRules(selected):`<p>${Number(selected.isBoss)?'강력한 토벌 목표입니다. 덱 저장 후 신중하게 도전하세요.':'현재 덱으로 바로 도전할 수 있는 기본 토벌 목표입니다.'}</p>`}${battleState.battleEngine?.active?`<div class="pve-v2-live-badge"><i></i><b>PROJECT V V3</b><small>PixiJS WebGL 실전 적용${battleState.battleEngine?.ownerTest?' · OWNER TEST':''}</small></div>`:''}<button type="button" class="btn battle-start pve-target-start" id="battleStart" data-pve-start-button="1" ${deckCardCount(battleState.deck)!==5?'disabled':''}>전투 시작</button></div>`:`<div class="empty-recent apocalypse-empty"><b>${isApocalypse?'아포칼립스 몬스터 준비 중':'먼저 토벌할 몬스터를 선택하세요.'}</b>${isApocalypse?'<span>CMS에서 몬스터를 개별 추가하면 이곳에 표시됩니다.</span>':''}</div>`;
  root.innerHTML=`<div class="pve-monster-browser redesign ${isApocalypse?'apocalypse-browser':''}"><section class="pve-target-spotlight ${selected?'ready':'empty'} ${isApocalypse?'apocalypse-target':''}">${target}</section><div class="pve-monster-tabs">${PVE_MONSTER_TABS.map(tab=>`<button type="button" data-monster-tab="${tab}" class="${state.tab===tab?'active':''} ${tab==='APOCALYPSE'?'apocalypse-tab':''}">${monsterCategoryLabel(tab)}</button>`).join('')}</div><div class="pve-monster-tools"><label class="pve-tool-field pve-tool-search"><span class="pve-tool-head"><span class="pve-tool-icon" aria-hidden="true">⌕</span><span>몬스터 검색</span></span><input id="pveMonsterSearch" value="${escapeHtml(state.query||'')}" placeholder="몬스터 이름"></label><label class="pve-tool-field pve-tool-sort"><span class="pve-tool-head"><span class="pve-tool-icon" aria-hidden="true">⇅</span><span>정렬 기준</span></span><span class="pve-select-wrap"><select id="pveMonsterSort" aria-label="몬스터 정렬 기준"><option value="POWER_ASC" ${state.sort==='POWER_ASC'?'selected':''}>전투력 낮은순</option><option value="POWER_DESC" ${state.sort==='POWER_DESC'?'selected':''}>전투력 높은순</option><option value="NAME" ${state.sort==='NAME'?'selected':''}>이름순</option></select></span></label></div><div class="pve-monster-grid redesign">${rows.map(monster=>`<button class="monster-choice redesign ${Number(battleState.selectedMonster)===Number(monster.id)?'active':''} ${isApocalypse?'apocalypse-choice':''}" data-monster="${monster.id}">${monster.image?`<img src="${monster.image}" alt="${escapeHtml(monster.name)}">`:'<div class="monster-placeholder">👹</div>'}<span><small>${monsterCategoryLabel(pveResolvedMonsterTab(monster))}</small><b>${escapeHtml(monster.name)}</b><em>전투력 ${Number(monster.battlePower).toLocaleString()}</em><strong>보상 ◈ ${Number(monster.rewardCoin).toLocaleString()}</strong></span></button>`).join('')||`<div class="empty-recent">${isApocalypse?'CMS에서 아포칼립스 몬스터를 추가하세요.':'조건에 맞는 몬스터가 없습니다.'}</div>`}</div></div>`;
  root.querySelectorAll('[data-monster-tab]').forEach(button=>button.onclick=()=>{state.tab=button.dataset.monsterTab;const visible=(battleState.monsters||[]).filter(monster=>pveResolvedMonsterTab(monster)===state.tab);if(!visible.some(monster=>Number(monster.id)===Number(battleState.selectedMonster)))battleState.selectedMonster=visible[0]?.id||null;savePveMonsterFilterState(state);if(battleState.selectedMonster)saveLastPveMonsterId(battleState.selectedMonster);renderBattleBuilder()});
  root.querySelector('#pveMonsterSearch').oninput=event=>{state.query=event.target.value;savePveMonsterFilterState(state);renderPveMonsterBrowser()};
  root.querySelector('#pveMonsterSort').onchange=event=>{state.sort=event.target.value;savePveMonsterFilterState(state);renderPveMonsterBrowser()};
  root.querySelectorAll('[data-monster]').forEach(button=>button.onclick=()=>{battleState.selectedMonster=Number(button.dataset.monster);saveLastPveMonsterId(battleState.selectedMonster);battleState.restoreMonsterCursor=false;renderBattleBuilder()});
}

function renderBattleBuilder(){
  void warmBattleArtAssets().catch(error=>console.warn('전투 스프라이트 사전 로딩 실패:',error));
  const viewMode=getPveViewMode(),activeMobileTab=getMobilePveTab()||((deckCardCount(battleState.deck)===5)?'monsters':'deck'),user=loadUser();
  const deckSet=new Set(battleState.deck.map(String)),cardPower=battleState.deck.reduce((sum,id)=>{const card=cards.find(item=>String(item.id)===String(id));return sum+(card?battleCardPower(card,user,battleState.config):0)},0),bonus=battleState.characterBonus||{},power=cardPower+Number(bonus.pve||0),isReady=deckCardCount(battleState.deck)===5;
  const powerEl=document.getElementById('battleDeckPower');if(powerEl)powerEl.textContent=power.toLocaleString();
  const deckCountEl=document.getElementById('battleDeckCount');if(deckCountEl)deckCountEl.textContent=`${deckCardCount(battleState.deck)} / 5`;
  const deckReadyEl=document.getElementById('battleDeckReady');if(deckReadyEl)deckReadyEl.textContent=isReady?'출전 준비 완료':'편성 중';
  const deckStatusText=document.getElementById('battleDeckStatusText');if(deckStatusText){const garageText=Number(bonus.garagePve||0)>0?` <i>+</i> 이동수단 ${Number(bonus.garagePve||0).toLocaleString()}`:'';const titleText=Number(bonus.titlePve||0)>0?` <i>+</i> 칭호 ${Number(bonus.titlePve||0).toLocaleString()}`:'';deckStatusText.innerHTML=`카드 ${cardPower.toLocaleString()} <i>+</i> 장비 ${Number(bonus.equipmentPve||0).toLocaleString()}${garageText}${titleText}<em>${isReady?' · 출전 준비 완료':' · 5장 편성 필요'}</em>`;}
  const deckRoot=document.getElementById('battleDeck'),cardRoot=document.getElementById('battleCards'),monsterRoot=document.getElementById('battleMonsters');
  if(viewMode==='deck'){
    const ownedSet=ownedIds(user),owned=collectionSurfaceCards(cards,user).filter(card=>ownedSet.has(card.id));
    if(deckRoot)deckRoot.innerHTML=Array.from({length:5},(_,index)=>{const card=cards.find(item=>item.id===battleState.deck[index]);return card?`<button type="button" class="pve-frame-slot pvp-deck-slot filled" data-remove="${card.id}" title="클릭해서 덱에서 제외">${pveDeckCardMini(card,user)}<span class="pve-remove-hint">덱에서 빼기</span></button>`:`<div class="pve-frame-slot pvp-deck-slot empty"><div class="pve-frame-empty pvp-empty-slot"><span>${index+1}</span><b>빈 슬롯</b><small>카드를 선택하세요</small></div></div>`}).join('');
    renderPveDeckCardList(owned,user);
    bindPveDeckFilters(owned,user);
    if(monsterRoot)monsterRoot.innerHTML='';
    document.querySelectorAll('[data-remove]').forEach(button=>button.onclick=()=>{clearDeckSlot(battleState,button.dataset.remove);renderBattleBuilder()});
    const saveDeck=document.getElementById('saveBattleDeck');if(saveDeck){saveDeck.disabled=!isReady;saveDeck.onclick=saveBattleDeck;}
    const clearDeck=document.getElementById('clearBattleDeck');if(clearDeck)clearDeck.onclick=resetBattleDeck;
  }else{
    if(deckRoot)deckRoot.innerHTML='';
    activeVirtualCardLists.get('pve')?.destroy?.();
    if(cardRoot)cardRoot.innerHTML='';
    renderPveMonsterBrowser();
    const start=document.getElementById('battleStart'),energy=activeBattleEnergy(),noEnergy=energy&&!energy.unlimited&&energy.energy<energy.costPerBattle;
    if(start){start.disabled=!isReady||!battleState.selectedMonster||noEnergy;start.textContent=noEnergy?(selectedPveIsApocalypse()?'아포칼립스 행동력 부족':'전투 횟수 부족'):'전투 시작';start.dataset.pveStartBound='1';}
  }
  renderBattleEnergy();bindMobilePveTabs();setMobilePveTab(activeMobileTab,{scroll:false});applyPveViewMode(viewMode);
  if(viewMode==='hunt'&&battleState.restoreMonsterCursor){battleState.restoreMonsterCursor=false;requestAnimationFrame(()=>{const selected=document.querySelector(`#battleMonsters [data-monster="${battleState.selectedMonster}"]`);if(selected&&(!isMobilePve()||activeMobileTab==='monsters')){selected.focus({preventScroll:true});selected.scrollIntoView({behavior:'smooth',block:'center',inline:'nearest'});}});}
}
async function saveBattleDeck(){
  if(deckCardCount(battleState.deck)!==5)return alert('보유 카드 5장을 선택하세요.');
  const violation=deckGradeLimitViolation(battleState.deck,battleState.deckRules);
  if(violation)return alert(`${deckGradeRuleLabel(violation.grade)} 카드는 PVE 덱에 최대 ${violation.limit}장까지만 편성할 수 있습니다.`);
  const button=document.getElementById('saveBattleDeck');if(button)button.disabled=true;
  try{const d=await apiRequest('battle/deck',{method:'POST',body:JSON.stringify({cardIds:battleState.deck})});battleDeckWriteSeq++;battleState.deck=Array.isArray(d.deck)?d.deck.map(String):[...battleState.deck];alert('PvE 덱이 저장되었습니다.');renderBattleBuilder()}
  catch(e){alert(e.message);if(button)button.disabled=false}
}
async function resetBattleDeck(){
  if(!deckCardCount(battleState.deck)&&!confirm('저장된 PvE 덱을 리셋하시겠습니까?'))return;
  if(deckCardCount(battleState.deck)&&!confirm('현재 편성과 저장된 PvE 덱을 모두 리셋하시겠습니까?'))return;
  const button=document.getElementById('clearBattleDeck');if(button)button.disabled=true;
  try{await apiRequest('battle/deck',{method:'DELETE'});battleDeckWriteSeq++;battleState.deck=[];renderBattleBuilder();alert('PvE 덱이 리셋되었습니다.')}
  catch(e){alert(e.message);if(button)button.disabled=false}
}
function handlePveBattleStartClick(event){
  const button=event?.target?.closest?.('#battleStart,[data-pve-start-button="1"]');
  if(!button||!button.isConnected)return;
  event.preventDefault();event.stopImmediatePropagation();
  if(button.disabled||button.getAttribute('aria-disabled')==='true')return;
  if(battleState.fightStarting)return;
  void startBattle();
}
if(!document.documentElement.dataset.pveStartGuardV1316){
  document.documentElement.dataset.pveStartGuardV1316='1';
  document.addEventListener('click',handlePveBattleStartClick,true);
}
function ensureBattleAutoToggle(){
  const start=document.getElementById('battleStart');if(!start||document.getElementById('battleAuto')||start.closest('.pvev2-hunt-actions')||selectedPveIsApocalypse())return;
  const label=document.createElement('label');label.className='battle-auto-toggle battle-sweep-toggle';label.innerHTML='<input type="checkbox" id="battleAuto"><span><b>전투 소탕</b><small>첫 1회 연출 후 남은 행동력을 한 번에 계산합니다.</small></span>';
  start.before(label);const input=label.querySelector('input');input.onchange=()=>{start.textContent=input.checked?'1회 전투 후 전체 소탕':'전투 시작'};
}
async function startAutoBattle(){
  if(battleState.autoRunning)return;
  const energy=activeBattleEnergy(),remaining=Math.floor(Number(energy?.energy||0)/Math.max(1,Number(energy?.costPerBattle||1)));
  if(selectedPveIsApocalypse())return alert('아포칼립스는 소탕할 수 없습니다. 전투를 1회씩 진행해 주세요.');
  if(energy?.unlimited)return alert('무제한 상태에서는 잔여 행동력 소탕을 사용할 수 없습니다.');
  if(remaining<2)return alert('소탕은 전투 횟수가 2회 이상 남았을 때 사용할 수 있습니다.');
  if(!confirm(`첫 1회는 기존 V3 전투 연출로 진행하고, 이후 ${remaining-1}회는 승패와 보상을 한 번에 계산합니다.\n\n총 ${remaining}회를 소탕할까요?`))return;
  battleState.autoRunning=true;battleState.autoTargetBattles=remaining;battleState.autoRemaining=remaining-1;battleState.autoRequestId=globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`;battleState.autoSummary=null;stopBattleEnergyTimer();
  const toggle=document.getElementById('battleAuto');if(toggle)toggle.checked=false;
  return startBattle();
}

function pveSweepNumber(value){return Math.max(0,Number(value)||0).toLocaleString()}
const PVE_SWEEP_CHUNK_SIZE=4;
const PVE_SWEEP_POLL_DEADLINE_MS=180000;
function pveSweepChunkRequestId(base,index){
  const root=String(base||'').replace(/[^a-zA-Z0-9-]/g,'').slice(0,72);
  return `${root}-${Math.max(1,Number(index||0)+1)}`.slice(0,80);
}
function pveSweepRetryDelay(value){return Math.max(600,Math.min(2500,Number(value)||1200))}
function pveSweepProcessingMarkup({confirmed=1,total=1,pending=0}={}){
  return `<div class="pve-sweep-panel is-processing"><div class="pve-sweep-radar" aria-hidden="true"><i></i><i></i><i></i><b></b></div><header><small>SERVER BATTLE RESOLUTION</small><h2>잔여 전투 계산 중</h2><p>${pveSweepNumber(confirmed)}회 결과 확정 · 남은 ${pveSweepNumber(pending)}회의 승패와 보상을 안전하게 나누어 판정하고 있습니다.</p></header><div class="pve-sweep-progress"><i></i></div><strong>${pveSweepNumber(confirmed)} / ${pveSweepNumber(total)}회 완료 · 처리 중인 요청은 자동으로 다시 확인합니다.</strong></div>`;
}
async function requestPveSweepChunk(payload){
  const startedAt=Date.now();let phase='START',blockingRequestId='',notFoundCount=0,lastError=null;
  while(Date.now()-startedAt<PVE_SWEEP_POLL_DEADLINE_MS){
    try{
      const checking=phase!=='START',statusRequestId=phase==='BLOCKING_STATUS'?blockingRequestId:payload.requestId,path=checking?'battle/auto/status':'battle/auto',body=checking?{requestId:statusRequestId}:payload;
      const response=await apiRequest(path,{method:'POST',body:JSON.stringify(body)},{timeoutMs:checking?15000:45000});
      const status=String(response?.status||'').toUpperCase(),code=String(response?.code||'').toUpperCase();
      if(phase==='BLOCKING_STATUS'){
        if(status==='RUNNING'||code==='PVE_SWEEP_RUNNING'){await battleSleep(pveSweepRetryDelay(response?.retryAfterMs));continue}
        // The older request belongs to a different sweep. Once it reaches any
        // terminal state, ignore its result and retry this chunk's own receipt.
        blockingRequestId='';phase='START';await battleSleep(pveSweepRetryDelay(response?.retryAfterMs));continue;
      }
      if(status==='RUNNING'||code==='PVE_SWEEP_RUNNING'){
        phase='STATUS';await battleSleep(pveSweepRetryDelay(response?.retryAfterMs));continue;
      }
      if(String(response?.mode||'').toUpperCase()==='PVE_SWEEP'||status==='COMPLETED')return response;
      const error=new Error('소탕 서버가 올바른 결과를 반환하지 않았습니다.');error.code='PVE_SWEEP_RESPONSE_INVALID';throw error;
    }catch(error){
      lastError=error;const code=String(error?.code||'').toUpperCase();
      if(code==='PVE_SWEEP_LOCKED'){
        const blocker=String(error?.blockingRequestId||'').trim();
        blockingRequestId=/^[a-zA-Z0-9-]{16,80}$/.test(blocker)&&blocker!==payload.requestId?blocker:'';
        phase=blockingRequestId?'BLOCKING_STATUS':'START';await battleSleep(pveSweepRetryDelay(error?.retryAfterMs));continue;
      }
      if(phase==='BLOCKING_STATUS'&&['PVE_SWEEP_FAILED','PVE_SWEEP_STALE','PVE_SWEEP_NOT_FOUND','PVE_SWEEP_RECEIPT_INVALID'].includes(code)){
        blockingRequestId='';phase='START';await battleSleep(pveSweepRetryDelay(error?.retryAfterMs));continue;
      }
      if(code==='PVE_SWEEP_RUNNING'){
        phase='STATUS';await battleSleep(pveSweepRetryDelay(error?.retryAfterMs));continue;
      }
      if(code==='PVE_SWEEP_NOT_FOUND'&&phase==='STATUS'){
        notFoundCount++;phase=notFoundCount>=3?'START':'STATUS';await battleSleep(pveSweepRetryDelay(error?.retryAfterMs));continue;
      }
      const transient=error?.timeout===true||code==='REQUEST_TIMEOUT'||error?.name==='TypeError'||code==='D1_OVERLOADED';
      if(transient){phase='STATUS';await battleSleep(pveSweepRetryDelay(error?.retryAfterMs));continue}
      throw error;
    }
  }
  const error=new Error('소탕 결과 확인이 평소보다 오래 걸리고 있습니다. 같은 요청 번호로 다시 확인할 수 있습니다.');error.code='PVE_SWEEP_POLL_TIMEOUT';error.retryable=true;error.cause=lastError;throw error;
}
function pveSweepQuantity(rows=[]){return (rows||[]).reduce((sum,row)=>sum+Math.max(1,Number(row?.quantity||1)),0)}
function pveSweepFirstResult(data={}){
  const win=String(data.result||'').toUpperCase()==='WIN';
  return {hideoutRewards:data.hideoutReward||{},battles:1,requestedBattles:1,wins:win?1:0,losses:win?0:1,totalReward:Number(data.reward||0),magicCrystalTotal:Number(data.magicReward?.amount||0),cardRewards:data.cardReward?[data.cardReward]:[],equipmentRewards:data.equipmentReward?[data.equipmentReward]:[],blackMiracleRewards:data.blackMiracleReward?[data.blackMiracleReward]:[],unifiedDrops:data.unifiedDrop?.rewards?.length?[data.unifiedDrop]:[],cowTickets:data.cowTicket?[data.cowTicket]:[],outcomes:[{battle:1,result:win?'WIN':'LOSE',reward:Number(data.reward||0),reason:String(data.battleV2?.result?.reason||'')}],firstResult:win?'WIN':'LOSE'};
}
function mergePveSweepResults(first,batch={}){
  const offset=Math.max(0,Number(first.battles||0)),extraOutcomes=(batch.outcomes||[]).map((row,index)=>({...row,battle:offset+index+1}));
  return {...first,hideoutRewards:Object.fromEntries([...new Set([...Object.keys(first.hideoutRewards||{}),...Object.keys(batch.hideoutRewards||{})])].map(c=>[c,Number(first.hideoutRewards?.[c]||0)+Number(batch.hideoutRewards?.[c]||0)])),battles:offset+Number(batch.battles||0),requestedBattles:Number(first.requestedBattles||offset)+Number(batch.requestedBattles||batch.battles||0),wins:Number(first.wins||0)+Number(batch.wins||0),losses:Number(first.losses||0)+Number(batch.losses||0),totalReward:Number(first.totalReward||0)+Number(batch.totalReward||0),magicCrystalTotal:Number(first.magicCrystalTotal||0)+Number(batch.magicCrystalTotal||0),cardRewards:[...(first.cardRewards||[]),...(batch.cardRewards||[])],equipmentRewards:[...(first.equipmentRewards||[]),...(batch.equipmentRewards||[])],blackMiracleRewards:[...(first.blackMiracleRewards||[]),...(batch.blackMiracleRewards||[])],unifiedDrops:[...(first.unifiedDrops||[]),...(batch.unifiedDrops||[])],cowTickets:[...(first.cowTickets||[]),...(batch.cowTickets||[])],outcomes:[...(first.outcomes||[]),...extraOutcomes],cappedByEnergy:Boolean(first.cappedByEnergy||batch.cappedByEnergy),serverCapped:Boolean(first.serverCapped||batch.serverCapped)};
}
function pveSweepLootRows(summary={}){
  const rows=[],cards=summary.cardRewards||[],equipment=summary.equipmentRewards||[],miracles=summary.blackMiracleRewards||[],unified=(summary.unifiedDrops||[]).flatMap(drop=>drop?.rewards||[]);
  for(const name of new Set((summary.cowTickets||[]).map(t=>t.name)))rows.push('<span><i>입장권</i><b>'+escapeHtml(name)+'</b><em>'+summary.cowTickets.filter(t=>t.name===name).length+'장 획득</em></span>');
  if(cards.length)rows.push(`<span><i>CARD</i><b>카드 ${pveSweepNumber(cards.length)}장</b><em>${escapeHtml(cards.slice(0,2).map(row=>row?.card?.title||'카드').join(' · '))}${cards.length>2?` 외 ${cards.length-2}장`:''}</em></span>`);
  if(equipment.length)rows.push(`<span><i>GEAR</i><b>장비 보상 ${pveSweepNumber(pveSweepQuantity(equipment))}개</b><em>인벤토리에 즉시 지급</em></span>`);
  if(miracles.length)rows.push(`<span><i>BLACK</i><b>블랙 미라클 ${pveSweepNumber(pveSweepQuantity(miracles))}개</b><em>인벤토리에 즉시 지급</em></span>`);
  if(unified.length)rows.push(`<span><i>DROP</i><b>추가 보상 ${pveSweepNumber(unified.length)}건</b><em>${escapeHtml(unified.slice(0,2).map(row=>row?.label||row?.name||row?.type||'보상').join(' · '))}${unified.length>2?` 외 ${unified.length-2}건`:''}</em></span>`);
  return rows.length?rows.join(''):'<span class="is-empty"><i>DROP</i><b>추가 획득 없음</b><em>코인 보상은 정상 지급되었습니다.</em></span>';
}
function pveSweepResultMarkup(summary={}){
  if(window.HuntResults)return window.HuntResults.render(summary,{sweep:true});
  const outcomes=(summary.outcomes||[]).map(row=>`<i class="${row.result==='WIN'?'win':'loss'}" title="${Number(row.battle)}회차 ${row.result==='WIN'?'승리':'패배'}">${row.result==='WIN'?'W':'L'}</i>`).join('');
  return `<div class="pve-sweep-panel is-complete"><div class="pve-sweep-glow" aria-hidden="true"></div><header><small>PROJECT V · SWEEP COMPLETE</small><h2>전투 소탕 완료</h2><p>첫 1회 전투 연출과 잔여 ${Math.max(0,Number(summary.battles||0)-1)}회 서버 판정을 합산했습니다.</p></header><div class="pve-sweep-stats"><span><small>TOTAL</small><b>${pveSweepNumber(summary.battles)}회</b></span><span class="win"><small>VICTORY</small><b>${pveSweepNumber(summary.wins)}회</b></span><span class="loss"><small>DEFEAT</small><b>${pveSweepNumber(summary.losses)}회</b></span><span class="coin"><small>COIN</small><b>+${pveSweepNumber(summary.totalReward)}</b></span></div><section class="pve-sweep-outcomes"><div><small>BATTLE RECORD</small><b>회차별 독립 판정</b></div><nav>${outcomes}</nav></section>${Number(summary.magicCrystalTotal||0)>0?`<div class="pve-sweep-crystal"><small>MAGIC CRYSTAL</small><b>✦ +${pveSweepNumber(summary.magicCrystalTotal)}</b></div>`:''}<section class="pve-sweep-loot"><small>ACQUIRED LOOT</small>${pveSweepLootRows(summary)}</section>${summary.cappedByEnergy?'<p class="pve-sweep-note">처리 중 사용 가능한 행동력이 변경되어 실제 소모된 횟수까지만 반영했습니다.</p>':''}<button type="button" class="btn pve-sweep-confirm" id="pveSweepConfirm">PVE 화면으로 돌아가기</button><em>화면을 눌러도 돌아갑니다</em></div>`;
}
function bindPveSweepExit(modal,renderer){
  const exit=()=>{modal.onclick=null;try{renderer?.destroy?.()}catch(_){}renderShell('battle')};
  modal.querySelector('#pveSweepConfirm')?.addEventListener('click',event=>{event.stopPropagation();exit()});
  modal.onclick=null;
}
async function completePveSweepAfterAnimatedBattle({data,modal,msg,renderer}={}){
  if(!battleState.autoRunning)return false;
  const first=pveSweepFirstResult(data),remaining=Math.max(0,Math.min(999,Number(battleState.autoRemaining||0)));
  battleState.autoSummary=first;modal.onclick=null;modal.classList.add('pve-sweep-modal');
  if(!remaining){battleState.autoRunning=false;msg.innerHTML=pveSweepResultMarkup(first);window.showCowTicketAcquisition?.(first.cowTickets,'PVE_SWEEP');renderer?.showResult?.();bindPveSweepExit(modal,renderer);return true}
  let summary=first,processed=0,chunkIndex=0,activeRequestId='',runInFlight=false;
  const run=async()=>{
    if(runInFlight)return true;
    runInFlight=true;
    battleState.autoRunning=true;msg.classList.add('is-visible');renderer?.showResult?.();
    try{
      while(processed<remaining){
        const requestedBattles=Math.min(PVE_SWEEP_CHUNK_SIZE,remaining-processed);activeRequestId=pveSweepChunkRequestId(battleState.autoRequestId,chunkIndex);
        msg.innerHTML=pveSweepProcessingMarkup({confirmed:Number(summary.battles||1),total:remaining+1,pending:remaining-processed});
        const batch=await requestPveSweepChunk({protocolVersion:2,requestId:activeRequestId,monsterId:battleState.selectedMonster,cardIds:battleState.deck,requestedBattles});
        if(String(batch?.difficulty||'').toUpperCase()==='APOCALYPSE'||String(batch?.energyKind||'').toUpperCase()==='APOCALYPSE')throw new Error('아포칼립스 소탕 응답은 적용할 수 없습니다.');
        const completed=Math.max(0,Number(batch?.battles||0));if(completed<1){const error=new Error('소탕 처리된 전투가 없어 결과를 합산할 수 없습니다.');error.code='PVE_SWEEP_EMPTY_RESULT';throw error}
        applyPveEnergyResponse(batch);battleState.serverOffset=Date.parse(batch.serverNow||new Date().toISOString())-Date.now();if(batch.user)saveUser(apiUserToLocal(batch.user));
        summary=mergePveSweepResults(summary,batch);processed+=completed;chunkIndex++;battleState.autoSummary=summary;battleState.autoRemaining=Math.max(0,remaining-processed);
        if(batch.cappedByEnergy||completed<requestedBattles)break;
      }
      summary.requestedBattles=remaining+1;battleState.autoSummary=summary;battleState.autoRunning=false;battleState.autoRemaining=0;msg.innerHTML=pveSweepResultMarkup(summary);window.showCowTicketAcquisition?.(summary.cowTickets,'PVE_SWEEP');bindPveSweepExit(modal,renderer);return true;
    }catch(error){
      battleState.autoRunning=false;if(error?.energy)applyPveEnergyResponse({energy:error.energy,energyKind:error.energyKind||'STANDARD'});
      const pending=Math.max(0,remaining-processed),retryable=error?.retryable!==false&&!['PVE_SWEEP_FAILED','PVE_SWEEP_STALE','PVE_SWEEP_RECEIPT_INVALID'].includes(String(error?.code||'').toUpperCase());
      msg.innerHTML=`<div class="pve-sweep-panel is-error"><header><small>SWEEP RECOVERY</small><h2>${pveSweepNumber(summary.battles||1)}회 결과 확인 완료</h2><p>잔여 ${pveSweepNumber(pending)}회 소탕 결과 확인이 지연되고 있습니다.${retryable?' 같은 요청 번호로 다시 확인하면 중복 지급되지 않습니다.':' PVE 화면에서 현재 행동력을 확인해 주세요.'}</p></header><div class="pve-sweep-error"><b>${escapeHtml(error?.message||'소탕 서버 연결이 원활하지 않습니다.')}</b><span>확정된 전투 보상과 사용한 행동력은 보존됩니다.</span></div><div class="pve-sweep-recovery-actions">${retryable?'<button type="button" class="btn" id="pveSweepRetry">결과 다시 확인</button>':''}<button type="button" class="btn secondary" id="pveSweepExit">PVE로 돌아가기</button></div></div>`;
      modal.querySelector('#pveSweepRetry')?.addEventListener('click',event=>{event.stopPropagation();void run()});
      modal.querySelector('#pveSweepExit')?.addEventListener('click',event=>{event.stopPropagation();try{renderer?.destroy?.()}catch(_){}renderShell('battle')});
      return true;
    }finally{runInFlight=false}
  };
  // 전투 결과 DOM과 WebGL 전장은 같은 모달 안에 있다. 중간 대기 없이 이 틱에서
  // 즉시 소탕 레이어로 교체해야 잔류 Pixi/GSAP 프레임이 결과창 앞에 그려지지 않는다.
  return run();
}
window.completePveSweepAfterAnimatedBattle=completePveSweepAfterAnimatedBattle;
const battleAutoUiObserver=new MutationObserver(ensureBattleAutoToggle);
battleAutoUiObserver.observe(app,{childList:true,subtree:true});
function battleSleep(ms){return new Promise(r=>setTimeout(r,ms));}
let battleAudioContext=null;
function battleSoundEnabled(){return localStorage.getItem('cnine_battle_sound')!=='OFF'}
function playerUltimateCinematicSkipped(){return localStorage.getItem('cnine_skip_player_ultimate')==='ON'}
function battleAudio(){try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;battleAudioContext??=new C();window.__CNINE_SHARED_BATTLE_AUDIO_CONTEXT=battleAudioContext;if(battleAudioContext.state==='suspended')battleAudioContext.resume();return battleAudioContext}catch{return null}}
function unlockBattleAudio(){if(battleSoundEnabled())battleAudio()}
document.addEventListener('pointerdown',unlockBattleAudio,{once:true,capture:true});
// V3 owns the complete role-impact soundscape. The helpers below synthesize
// the legacy square/sawtooth/noise battle sounds for older modes; never layer
// them over the new authored V3 assets. If a new V3 file is unavailable, V3
// stays silent instead of reviving the retired gong-like fallback.
function v3RoleAudioOwnsBattle(){return Boolean(document.querySelector('.modal.show .battle-v3-live-shell'))}
function battleOsc(ctx,start,end,duration,type='sine',volume=.04,delay=0){const t=ctx.currentTime+delay,o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(Math.max(20,start),t);o.frequency.exponentialRampToValueAtTime(Math.max(20,end),t+duration);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.001,volume),t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+duration);o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+duration+.02)}
function battleNoise(ctx,duration=.12,volume=.035,frequency=1200,delay=0){const size=Math.max(1,Math.floor(ctx.sampleRate*duration)),buffer=ctx.createBuffer(1,size,ctx.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<size;i++)data[i]=(Math.random()*2-1)*(1-i/size);const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain(),t=ctx.currentTime+delay;filter.type='bandpass';filter.frequency.value=frequency;filter.Q.value=.7;gain.gain.setValueAtTime(volume,t);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);src.buffer=buffer;src.connect(filter);filter.connect(gain);gain.connect(ctx.destination);src.start(t)}
function battleTone(freq=180,duration=.08,type='sine',volume=.04){if(!battleSoundEnabled()||v3RoleAudioOwnsBattle())return;const ctx=battleAudio();if(ctx)battleOsc(ctx,freq,Math.max(30,freq*.72),duration,type,volume)}
function battleSfx(kind='hit'){if(!battleSoundEnabled()||v3RoleAudioOwnsBattle())return;const ctx=battleAudio();if(!ctx)return;if(kind==='swing'){battleNoise(ctx,.1,.022,1800);battleOsc(ctx,760,170,.11,'sawtooth',.018)}else if(kind==='hit'){battleNoise(ctx,.14,.042,720);battleOsc(ctx,150,48,.16,'square',.045)}else if(kind==='heavy'){battleNoise(ctx,.22,.06,330);battleOsc(ctx,92,31,.25,'sawtooth',.075);battleOsc(ctx,46,28,.3,'sine',.08)}else if(kind==='critical'){battleNoise(ctx,.1,.04,2200);battleOsc(ctx,920,240,.1,'sawtooth',.028);battleNoise(ctx,.26,.075,520,.07);battleOsc(ctx,180,38,.3,'square',.085,.07);battleOsc(ctx,1280,620,.22,'sine',.024,.08)}else if(kind==='victory'){[392,494,587,784].forEach((f,i)=>battleOsc(ctx,f,f*1.02,.28,'triangle',.035,i*.12))}else if(kind==='defeat'){[180,145,108,72].forEach((f,i)=>battleOsc(ctx,f,f*.7,.34,'sawtooth',.03,i*.13))}else if(kind==='warning'){battleOsc(ctx,620,480,.14,'square',.022);battleOsc(ctx,620,480,.14,'square',.018,.2)}}
function ensureBattleSoundButton(stage){if(!stage||stage.querySelector('.battle-sound-toggle'))return;const b=document.createElement('button');b.type='button';b.className='battle-sound-toggle';const sync=()=>{b.textContent=battleSoundEnabled()?'🔊 전투음':'🔇 전투음';b.classList.toggle('muted',!battleSoundEnabled())};sync();b.onclick=e=>{e.stopPropagation();localStorage.setItem('cnine_battle_sound',battleSoundEnabled()?'OFF':'ON');if(battleSoundEnabled()){unlockBattleAudio();window.ProjectVFirearmAudio?.unlock?.();battleSfx('swing')}else window.ProjectVFirearmAudio?.stop?.();sync()};stage.appendChild(b)}
function battleBurst(stage,x='50%',y='50%',count=18){const layer=stage.querySelector('.battle-fx-layer');if(!layer)return;for(let i=0;i<count;i++){const p=document.createElement('i');p.className='battle-particle';p.style.left=x;p.style.top=y;p.style.setProperty('--a',`${Math.random()*360}deg`);p.style.setProperty('--d',`${45+Math.random()*95}px`);p.style.animationDelay=`${Math.random()*80}ms`;layer.appendChild(p);setTimeout(()=>p.remove(),900)}}
function battleDamage(stage,text,target='enemy',critical=false){const box=document.createElement('b'),fx=document.createElement('div');box.className=`battle-damage ${target} ${critical?'critical':''}`;box.textContent=text;fx.className=`combat-hit-fx ${target} ${critical?'critical':''}`;fx.innerHTML='<i></i><i></i><i></i><i></i><u></u>';stage.append(box,fx);stage.classList.remove('combat-impact-shake');void stage.offsetWidth;stage.classList.add('combat-impact-shake');battleSfx(critical?'critical':target==='player'?'heavy':'hit');setTimeout(()=>{box.remove();fx.remove();stage.classList.remove('combat-impact-shake')},critical?1050:850)}
function battleSetHp(stage,target,percent){
  const value=Math.max(0,Math.min(100,Number(percent)||0));
  const bar=stage.querySelector(`[data-hp-fill="${target}"]`), trail=stage.querySelector(`[data-hp-trail="${target}"]`), label=stage.querySelector(`[data-hp-text="${target}"]`),panel=bar?.closest('.battle-hp');
  if(bar)bar.style.width=`${value}%`;
  if(trail)setTimeout(()=>trail.style.width=`${value}%`,260);
  if(label)label.textContent=`${Math.ceil(value)} / 100 · ${Math.ceil(value)}%`;
  if(panel){panel.classList.toggle('hp-critical',value>0&&value<=25);panel.classList.toggle('hp-ko',value<=0);panel.classList.remove('hp-hit');void panel.offsetWidth;panel.classList.add('hp-hit');setTimeout(()=>panel.classList.remove('hp-hit'),420)}
  if(value>0&&value<=25)battleTriggerLowHpUniqueFx(stage,target);
}
function battleGradeTier(grade){const n=gradeOrder[String(grade||'C').toUpperCase()]||1;return n>=9?'mythic':n>=7?'legendary':n>=5?'epic':n>=4?'rare':'normal'}
function battleActivateCard(stage,index,grade){stage.querySelectorAll('.battle-card-fighter').forEach((el,i)=>{el.classList.toggle('active-attacker',i===index);el.classList.remove('skill-normal','skill-rare','skill-epic','skill-legendary','skill-mythic')});const card=stage.querySelectorAll('.battle-card-fighter')[index];if(card)card.classList.add(`skill-${battleGradeTier(grade)}`);battleTriggerUniqueFx(stage,index,'attack',false)}
function combatCardHtml(card,classes='combat-collection-card',level=null){if(!card)return '';const c={...card,id:String(card.id||card.card_id||''),grade:String(card.grade||card.rarity||'C').toUpperCase(),title:card.title||card.card_title||'카드',name:card.name||'',image:card.image||card.image_url||'',focusX:Number(card.focusX??card.focus_x??50),focusY:Number(card.focusY??card.focus_y??50),powerType:card.powerType||card.power_type||''};const lv=Math.max(0,Math.min(c.grade==='FUR'?15:13,Number(level??card.breakthroughLevel??card.breakthrough_level??loadUser()?.breakthroughs?.[c.id]??0)));return cardHtml(c,true,classes,{breakthroughs:{[c.id]:lv}})}
function uniqueBattleFxMarkup(type){
  const key=String(type||'').toLowerCase();
  if(key==='attack')return '<div class="unique-card-fx" aria-hidden="true"><i class="unique-fx-core"></i><i class="unique-fx-arc a1"></i><i class="unique-fx-arc a2"></i><i class="unique-fx-velocity v1"></i><i class="unique-fx-velocity v2"></i><i class="unique-fx-velocity v3"></i><b>ATTACK CORE</b></div>';
  if(key==='defense')return '<div class="unique-card-fx" aria-hidden="true"><i class="unique-fx-hex"></i><i class="unique-fx-shield"></i><i class="unique-fx-guard-ring"></i><b>BARRIER FIELD</b></div>';
  if(key==='speed')return '<div class="unique-card-fx" aria-hidden="true"><i class="unique-fx-afterimage a1"></i><i class="unique-fx-afterimage a2"></i><i class="unique-fx-speed-line s1"></i><i class="unique-fx-speed-line s2"></i><i class="unique-fx-speed-line s3"></i><b>VELOCITY</b></div>';
  if(key==='hp')return '<div class="unique-card-fx" aria-hidden="true"><i class="unique-fx-life-flash"></i><i class="unique-fx-heal-ring"></i><i class="unique-fx-plus p1">＋</i><i class="unique-fx-plus p2">＋</i><i class="unique-fx-plus p3">＋</i><b>LIFE PULSE</b></div>';
  return '';
}
function battleUniqueFxAttackTarget(stage,index,enemy=false){
  if(!stage)return null;
  if(enemy){
    return stage.querySelector(`[data-fighter="${index}"]`)
      ||stage.querySelector('.player-side .battle-card-fighter.active-attacker')
      ||stage.querySelector('.player-side .battle-card-fighter')
      ||stage.querySelector('.player-side');
  }
  return stage.querySelector(`[data-enemy-fighter="${index}"]`)
    ||stage.querySelector('.enemy-side .battle-card-fighter.active-attacker')
    ||stage.querySelector('.battle-enemy-card')
    ||stage.querySelector('.enemy-side');
}
function battleTriggerUniqueFx(stage,index,event='attack',enemy=false){
  if(!stage)return false;
  const fighter=stage.querySelector(enemy?`[data-enemy-fighter="${index}"]`:`[data-fighter="${index}"]`);if(!fighter)return false;
  const type=String(fighter.dataset.uniqueFx||'').toLowerCase();
  const allowed=event==='attack'?(type==='attack'||type==='speed'):event==='defense'?type==='defense':event==='low-hp'?type==='hp':Boolean(type);
  if(!allowed)return false;
  const stageRect=stage.getBoundingClientRect(),fighterRect=fighter.getBoundingClientRect(),fx=document.createElement('div');
  fx.className=`unique-stage-fx unique-card-fx-host unique-fx-${type} unique-fx-active unique-fx-${event}-active`;
  let left=fighterRect.left-stageRect.left,top=fighterRect.top-stageRect.top,width=fighterRect.width,height=fighterRect.height;
  if(event==='attack'&&type==='attack'){
    const target=battleUniqueFxAttackTarget(stage,index,enemy),targetRect=target?.getBoundingClientRect?.();
    if(targetRect){
      const sourceX=fighterRect.left+fighterRect.width/2,sourceY=fighterRect.top+fighterRect.height/2;
      const targetX=targetRect.left+targetRect.width/2,targetY=targetRect.top+targetRect.height/2;
      const centerX=sourceX+(targetX-sourceX)*.54,centerY=sourceY+(targetY-sourceY)*.52;
      const distance=Math.hypot(targetX-sourceX,targetY-sourceY);
      const size=Math.max(96,Math.min(210,Math.max(fighterRect.width*1.45,distance*.34)));
      left=centerX-stageRect.left-size/2;top=centerY-stageRect.top-size/2;width=size;height=size;
      fx.classList.add('unique-fx-between-targets');
      if(targetX<sourceX)fx.classList.add('unique-fx-reverse');
      fx.style.setProperty('--unique-fx-angle',`${Math.atan2(targetY-sourceY,targetX-sourceX)*180/Math.PI}deg`);
    }
  }
  fx.style.left=`${left}px`;fx.style.top=`${top}px`;fx.style.width=`${width}px`;fx.style.height=`${height}px`;
  fx.innerHTML=uniqueBattleFxMarkup(type);stage.appendChild(fx);
  fighter.classList.remove('unique-fx-source-active');void fighter.offsetWidth;fighter.classList.add('unique-fx-source-active');
  clearTimeout(fighter._uniqueFxTimer);fighter._uniqueFxTimer=setTimeout(()=>fighter.classList.remove('unique-fx-source-active'),type==='hp'?1450:1050);
  setTimeout(()=>fx.remove(),type==='hp'?1600:1220);
  return true;
}
function battleTriggerLowHpUniqueFx(stage,target='team'){
  if(!stage)return;
  const enemy=String(target)==='enemy',selector=enemy?'[data-enemy-fighter]':'[data-fighter]';
  stage.querySelectorAll(`${selector}.unique-fx-hp`).forEach((fighter,index)=>{
    if(fighter.dataset.uniqueHpTriggered==='1')return;fighter.dataset.uniqueHpTriggered='1';
    const slot=Number(enemy?fighter.dataset.enemyFighter:fighter.dataset.fighter);setTimeout(()=>battleTriggerUniqueFx(stage,slot,'low-hp',enemy),index*90);
  });
}
function battleFighterHtml(card,index,enemy=false){const lv=Number(card?.breakthroughLevel??card?.breakthrough_level??loadUser()?.breakthroughs?.[card?.id]??0),dominant=uniqueAbilityDominant(card),type=dominant?.key||'',value=Number(dominant?.value||0);return `<div class="battle-card-fighter${type?` unique-card-fx-host unique-fx-${type}`:''}" ${enemy?`data-enemy-fighter="${index}"`:`data-fighter="${index}"`} ${type?`data-unique-fx="${type}" data-unique-value="${value}"`:''} style="--i:${index}"><div class="fighter-aura"></div>${combatCardHtml(card,'battle-fighter-card',lv)}</div>`}
function normalizeUltimateMediaPath(path){const v=String(path||'/assets/effects/SKILL-v1497.webp').trim().replace(/\\/g,'/');if(!v)return '/assets/effects/SKILL-v1497.webp';if(v==='/assets/effects/SKILL.gif'||v==='assets/effects/SKILL.gif')return '/assets/effects/SKILL-v1497.webp';return /^(https?:)?\/\//i.test(v)||v.startsWith('/')?v:`/${v.replace(/^\.\//,'')}`}
function applyUltimateViewport(stage,overlay){
  if(!stage||!overlay)return ()=>{};
  const update=()=>{
    const viewport=window.visualViewport;
    const w=Math.max(240,Math.round(viewport?.width||window.innerWidth||document.documentElement.clientWidth||1280));
    const h=Math.max(320,Math.round(viewport?.height||window.innerHeight||document.documentElement.clientHeight||720));
    overlay.style.left=`${Math.round(viewport?.offsetLeft||0)}px`;
    overlay.style.top=`${Math.round(viewport?.offsetTop||0)}px`;
    overlay.style.width=`${w}px`;
    overlay.style.height=`${h}px`;
    overlay.style.setProperty('--ultimate-host-w',`${w}px`);
    overlay.style.setProperty('--ultimate-host-h',`${h}px`);
    overlay.classList.toggle('ultimate-host-narrow',w<=900);
    overlay.classList.toggle('ultimate-host-phone',w<=600);
    overlay.classList.toggle('ultimate-host-landscape',w>h);
    overlay.classList.toggle('ultimate-host-portrait',h>=w);
  };
  update();
  let ro=null;
  if(typeof ResizeObserver==='function'){ro=new ResizeObserver(update);ro.observe(stage)}
  window.addEventListener('resize',update,{passive:true});window.addEventListener('orientationchange',update,{passive:true});window.visualViewport?.addEventListener('resize',update,{passive:true});window.visualViewport?.addEventListener('scroll',update,{passive:true});
  return ()=>{ro?.disconnect();window.removeEventListener('resize',update);window.removeEventListener('orientationchange',update);window.visualViewport?.removeEventListener('resize',update);window.visualViewport?.removeEventListener('scroll',update)};
}
function ultimateMediaSafetyMs(configuredDuration,media,playbackRate=1){
  const configured=Math.max(500,Number(configuredDuration)||3000);
  const mediaMs=Number.isFinite(media?.duration)&&media.duration>0?media.duration*1000/Math.max(.5,Number(playbackRate)||1):0;
  return Math.max(2500,Math.min(35000,Math.max(configured+1200,mediaMs+900)));
}
async function playBattleUltimate(stage,ultimate,bonusDamage){
  if(!stage||!ultimate)return;
  if(playerUltimateCinematicSkipped())return;
  const duration=Math.max(500,Math.min(30000,Number(ultimate.durationMs||3000)));
  const playbackRate=Math.max(.5,Math.min(3,Number(ultimate.playbackRate||1)));
  const src=normalizeUltimateMediaPath(ultimate.mediaUrl);
  const isVideo=/\.(webm|mp4)(?:[?#].*)?$/i.test(src);
  const overlay=document.createElement('div');
  overlay.className='battle-ultimate-overlay';
  overlay.dataset.ultimateOwner='player';
  overlay.innerHTML=`
    <div class="battle-ultimate-flash"></div>
    <div class="battle-ultimate-title">
      <small>ULTIMATE SKILL</small>
      <strong>${escapeHtml(ultimate.name||'ULTIMATE')}</strong>
      <span>궁극기 타격 ${Number(bonusDamage||0).toLocaleString()}</span>
    </div>
    <div class="battle-ultimate-media">
      ${isVideo?`<video src="${escapeHtml(src)}" playsinline webkit-playsinline preload="auto" disablepictureinpicture></video>`:`<img src="${escapeHtml(src)}" alt="${escapeHtml(ultimate.name||'ULTIMATE')}">`}
    </div>
    <button type="button" class="battle-ultimate-skip" data-ultimate-skip="player-cinematic" aria-label="유저 궁극기 연출 건너뛰기">
      <span>SKIP</span><strong>궁극기 연출</strong>
    </button>`;
  document.body.appendChild(overlay);
  const releaseUltimateViewport=applyUltimateViewport(stage,overlay);
  const media=overlay.querySelector('video');
  const image=overlay.querySelector('img');
  stage.classList.add('ultimate-playing');
  battleTone(520,.28,'sawtooth',.08);
  if(navigator.vibrate)navigator.vibrate([60,30,100]);
  await new Promise(resolve=>{
    let done=false;
    let timer=0;
    const finish=(skipped=false)=>{
      if(done)return;
      done=true;
      clearTimeout(timer);
      if(media){
        media.pause();
        try{media.currentTime=0}catch(_){ }
      }
      overlay.classList.toggle('skipped',Boolean(skipped));
      overlay.classList.add('closing');
      setTimeout(()=>{
        releaseUltimateViewport();
        overlay.remove();
        stage.classList.remove('ultimate-playing');
        resolve();
      },skipped?90:220);
    };
    timer=setTimeout(finish,ultimateMediaSafetyMs(duration,null,playbackRate));
    overlay.querySelector('[data-ultimate-skip="player-cinematic"]')?.addEventListener('click',event=>{
      event.preventDefault();
      event.stopPropagation();
      finish(true);
    },{once:true});
    if(media){
      media.muted=!battleSoundEnabled();
      media.volume=1;
      media.playbackRate=playbackRate;
      media.addEventListener('loadedmetadata',()=>{
        const portrait=media.videoHeight>media.videoWidth;
        media.classList.toggle('is-portrait',portrait);
        media.classList.toggle('is-landscape',!portrait);
        clearTimeout(timer);
        timer=setTimeout(finish,ultimateMediaSafetyMs(duration,media,playbackRate));
      },{once:true});
      media.addEventListener('ended',()=>finish(),{once:true});
      media.addEventListener('error',()=>setTimeout(finish,800),{once:true});
      const playback=media.play();
      if(playback&&typeof playback.catch==='function')playback.catch(()=>{media.muted=true;media.play().catch(()=>{})});
    }
    if(image){
      image.addEventListener('load',()=>{
        const portrait=image.naturalHeight>image.naturalWidth;
        image.classList.toggle('is-portrait',portrait);
        image.classList.toggle('is-landscape',!portrait);
      },{once:true});
      image.addEventListener('error',()=>{overlay.querySelector('.battle-ultimate-media').innerHTML='<div class="battle-ultimate-fallback">ULTIMATE</div>'},{once:true});
    }
  });
}

async function playBossBattleUltimate(stage,phase,ult){
  if(!stage||!ult)return {teamHpLoss:0,penalty:0};
  const duration=Math.max(500,Math.min(30000,Number(ult.durationMs||3000)));
  const playbackRate=Math.max(.5,Math.min(3,Number(ult.playbackRate||1)));
  const mediaSrc=String(ult.mediaUrl||'').trim()?normalizeUltimateMediaPath(ult.mediaUrl):'';
  const soundSrc=String(ult.soundUrl||'').trim()?normalizeUltimateMediaPath(ult.soundUrl):'';
  const volumePercent=Math.max(0,Math.min(100,Number(ult.volumePercent??35)));
  const volume=volumePercent/100;
  const isVideo=/\.(mp4|webm)(?:[?#].*)?$/i.test(mediaSrc);
  const overlay=document.createElement('div');
  overlay.className='boss-ultimate-overlay';
  overlay.dataset.theme=String(ult.theme||'CRIMSON').toLowerCase();
  overlay.innerHTML=`
    <div class="boss-ultimate-overlay-flash"></div>
    <div class="boss-ultimate-overlay-media">
      ${mediaSrc?(isVideo?`<video src="${escapeHtml(mediaSrc)}" ${soundSrc?'muted':''} playsinline webkit-playsinline preload="metadata" disablepictureinpicture></video>`:`<img src="${escapeHtml(mediaSrc)}" alt="${escapeHtml(ult.name||'BOSS ULTIMATE')}">`):'<div class="boss-ultimate-overlay-fallback">BOSS ULTIMATE</div>'}
    </div>
    <div class="boss-ultimate-overlay-title">
      <small>${escapeHtml(ult.warningText||'BOSS ULTIMATE')}</small>
      <strong>${escapeHtml(ult.name||'ULTIMATE')}</strong>
      ${ult.description?`<span>${escapeHtml(ult.description)}</span>`:''}
    </div>`;
  document.body.appendChild(overlay);
  const releaseUltimateViewport=applyUltimateViewport(stage,overlay);
  stage.classList.add('boss-ultimate-fullscreen','ultimate-playing');
  if(phase)phase.textContent=ult.warningText||'BOSS ULTIMATE';
  let audio=null;
  if(soundSrc&&battleSoundEnabled()&&volume>0){audio=new Audio(soundSrc);audio.volume=volume;audio.play().catch(()=>{});}
  if(volume>0)battleTone(46,.42,'sawtooth',.11*volume);
  if(navigator.vibrate)navigator.vibrate([140,55,190,60,120]);
  await new Promise(resolve=>{
    let done=false;
    const finish=()=>{
      if(done)return;done=true;clearTimeout(timer);
      overlay.classList.add('closing');
      setTimeout(()=>{releaseUltimateViewport();overlay.remove();stage.classList.remove('boss-ultimate-fullscreen','ultimate-playing');resolve()},220);
    };
    let timer=setTimeout(finish,ultimateMediaSafetyMs(duration,null,playbackRate));
    const video=overlay.querySelector('video');
    if(video){
      video.addEventListener('loadedmetadata',()=>{const portrait=video.videoHeight>video.videoWidth;video.classList.toggle('is-portrait',portrait);video.classList.toggle('is-landscape',!portrait);clearTimeout(timer);timer=setTimeout(finish,ultimateMediaSafetyMs(duration,video,playbackRate))},{once:true});
      video.volume=volume;
      video.playbackRate=playbackRate;
      video.muted=Boolean(soundSrc)||!battleSoundEnabled()||volume<=0;
      video.addEventListener('ended',finish,{once:true});
      video.addEventListener('error',()=>{overlay.classList.add('media-failed');setTimeout(finish,700)},{once:true});
      const play=video.play();
      if(play&&typeof play.catch==='function')play.catch(()=>{video.muted=true;video.play().catch(()=>overlay.classList.add('media-failed'))});
    }
    const img=overlay.querySelector('img');
    if(img){img.addEventListener('load',()=>{const portrait=img.naturalHeight>img.naturalWidth;img.classList.toggle('is-portrait',portrait);img.classList.toggle('is-landscape',!portrait)},{once:true});img.addEventListener('error',()=>{overlay.classList.add('media-failed');overlay.querySelector('.boss-ultimate-overlay-media').innerHTML='<div class="boss-ultimate-overlay-fallback">BOSS ULTIMATE</div>'},{once:true});}
  });
  if(audio){audio.pause();audio.currentTime=0;}
  const penalty=Math.max(0,Number(ult.penalty||0));
  const teamHpLoss=Math.max(12,Math.min(55,Number(ult.damagePercent||15)));
  stage.querySelectorAll('.battle-card-fighter').forEach(el=>el.classList.add('boss-ultimate-hit'));
  battleBurst(stage,'30%','43%',52);
  battleDamage(stage,penalty?`-${Math.floor(penalty).toLocaleString()}`:'ULTIMATE HIT','player',true);
  if(phase)phase.textContent=`${ult.name||'BOSS ULTIMATE'} · HIT`;
  await battleSleep(700);
  stage.querySelectorAll('.battle-card-fighter').forEach(el=>el.classList.remove('boss-ultimate-hit'));
  return {teamHpLoss,penalty};
}

// Project V V3 consumes the same CMS-backed cinematic functions as the
// established battle renderer. Explicit exports avoid any script-scope
// ambiguity while keeping the CMS payload as the single source of truth.
window.playBattleUltimate=playBattleUltimate;
window.playBossBattleUltimate=playBossBattleUltimate;

// V1803: 스피너가 얼마나, 왜 떠 있는지 화면에서 바로 보이게 한다.
// 어느 구간이 느린지 F12 없이 판별할 수 있어야 다음 개선 지점을 정할 수 있다.
function startBattleEntryTicker(root){
  if(!root)return ()=>{};
  const label=root.querySelector('.battle-v3-loader span');
  const status=root.querySelector('.battle-v3-status');
  const startedAt=performance.now();
  let phase='전투 준비';
  const paint=()=>{
    const seconds=((performance.now()-startedAt)/1000).toFixed(1);
    let detail='';
    try{ detail=typeof update.report==='function'?update.report():'' }catch(_){ detail='' }
    const line=detail?`${phase} · ${seconds}초 — ${detail}`:`${phase} · ${seconds}초`;
    if(label)label.textContent=line;
    if(status)status.textContent=line;
  };
  paint();
  const timer=setInterval(paint,100);
  const update=(nextPhase)=>{
    if(nextPhase===false){clearInterval(timer);window.__battleEntryPhase=null;return Math.round(performance.now()-startedAt)}
    phase=String(nextPhase||phase);paint();
    return Math.round(performance.now()-startedAt);
  };
  window.__battleEntryPhase=update;
  return update;
}
function unusedBattleTickerLegacy(){
  return (nextPhase)=>{
    if(nextPhase===false){clearInterval(timer);return Math.round(performance.now()-startedAt)}
    phase=String(nextPhase||phase);paint();
    return Math.round(performance.now()-startedAt);
  };
}
function prepareImmediateBattleV3Entry({modal,mode='PVE',playerName='MEMBER TEAM',opponentName='MONSTER'}={}){
  if(!modal)return null;
  const pvp=String(mode).toUpperCase()==='PVP';
  modal.onclick=null;
  modal.className=`modal show battle-modal battle-v3-modal battle-v3-preparing${pvp?' pvp-battle-modal':''}`;
  modal.innerHTML=`<div class="modal-panel battle-stage battle-v3-live-shell" data-battle-v3-live="entry-1.3x" data-v3-field="${pvp?'PVP':'HUNT'}"><header class="battle-v3-header"><div><small>PROJECT V · PIXIJS WEBGL</small><strong>${pvp?'PVP 랭크전':'몬스터 토벌'}</strong></div><div class="battle-v3-versus"><span>${escapeHtml(playerName)}</span><i>VS</i><span>${escapeHtml(opponentName)}</span></div><b id="battlePhase">전장 연결</b></header><div class="battle-v3-canvas-host pv-pixi-battle"><div class="battle-v3-loader"><i></i><b>전투 화면 즉시 준비 중</b><span>전장과 서버 타임라인을 동시에 불러오고 있습니다.</span></div></div><div class="battle-v3-status" role="status" aria-live="polite">리소스 연결 중</div><div id="battleMessage" class="battle-message battle-v3-result"></div></div>`;
  return {stage:modal.querySelector('.battle-v3-live-shell'),phase:modal.querySelector('#battlePhase'),msg:modal.querySelector('#battleMessage')};
}

async function startBattle(){
  if(document.getElementById('battleAuto')?.checked)return startAutoBattle();
  if(battleState.fightStarting)return;
  const modal=document.getElementById('modal');
  const monster=(battleState.monsters||[]).find(m=>Number(m.id)===Number(battleState.selectedMonster));
  if(!modal){alert('전투 화면을 준비하지 못했습니다. PVE 화면을 다시 열어주세요.');return;}
  if(!monster){battleState.selectedMonster=Number((battleState.monsters||[])[0]?.id||0)||null;renderBattleBuilder();alert('선택한 몬스터 정보가 갱신되었습니다. 다시 전투를 시작해주세요.');return;}
  if(deckCardCount(battleState.deck)!==5){alert('PvE 출전 카드 5장을 먼저 편성해주세요.');return;}
  const energy=activeBattleEnergy();if(energy&&!energy.unlimited&&Number(energy.energy||0)<Math.max(1,Number(energy.costPerBattle||1))){renderBattleEnergy();alert(selectedPveIsApocalypse()?'아포칼립스 행동력이 부족합니다. 30분마다 1회 충전됩니다.':'남은 전투 횟수가 부족합니다.');return;}
  
  battleState.fightStarting=true;
  const entryButton=document.getElementById('battleStart'),entryButtonLabel=entryButton?.textContent||'전투 시작';
  if(entryButton){entryButton.disabled=true;entryButton.textContent='전장 연결 중…'}
  let msg=null,apocalypseAttempt=null;

  try{
    const playUltimateCinematics=!battleState.autoRunning||Number(battleState.autoSummary?.battles||0)===0;
    const v2Playback=selectedPveIsApocalypse()||Boolean(battleState.battleEngine?.active);
    saveLastPveMonsterId(battleState.selectedMonster);
    const user=loadUser();
    let deckCards=battleState.deck.map(id=>cards.find(x=>String(x.id)===String(id))).filter(Boolean);

    if(v2Playback){
      const earlyLive=prepareImmediateBattleV3Entry({modal,playerName:user?.nickname||'MEMBER TEAM',opponentName:monster.name||'MONSTER'});
      msg=earlyLive?.msg||null;
      const tick=startBattleEntryTicker(earlyLive?.stage||modal);

      // V1803: 두 대기를 각각 잰다. 예전에는 한 라벨에 묶여 있어서
      // 리소스가 느린 건지 서버가 느린 건지 화면만 봐서는 구분할 수 없었다.
      const startedAt=performance.now();
      let resourceMs=null,fightMs=null;
      const resourceTask=ensureFeatureResources('battleV2')
        .then(value=>{resourceMs=Math.round(performance.now()-startedAt);tick();return value});
      if(selectedPveIsApocalypse()){const module=await import('/js/apocalypse-challenge-v1.mjs?v=20261006-foreground&zsGuard=20261130-v3&tacticalHud=20261102-v1&hakuya=20261105-v1&jinJokro=20261106-v1');apocalypseAttempt=module.beginBattle();}
      const fightTask=apiRequest('battle/fight',{
        method:'POST',
        body:JSON.stringify({
          requestId:apocalypseAttempt?.requestId||globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random()}`,
          apocalypseRunToken:apocalypseAttempt?.runToken,
          monsterId:battleState.selectedMonster,
          cardIds:battleState.deck,
          autoBattle:Boolean(battleState.autoRunning)
        })
      },{timeoutMs:20000}).then(value=>{fightMs=Math.round(performance.now()-startedAt);tick();return value});
      tick.report=()=>{
        const done=[];
        done.push(resourceMs===null?'리소스…':`리소스 ${(resourceMs/1000).toFixed(1)}초✓`);
        done.push(fightMs===null?'서버…':`서버 ${(fightMs/1000).toFixed(1)}초✓`);
        return done.join(' · ');
      };
      const [_, d] = await Promise.all([resourceTask,fightTask]);
      apocalypseAttempt?.ensure();
      tick('전장 구성 중');

      if(!d?.battleV2)throw new Error('PROJECT V V3 전투 응답을 받지 못했습니다.');
      const totalMs=tick(false);
      console.info('[전투 진입]',JSON.stringify({리소스ms:resourceMs,서버ms:fightMs,전체ms:totalMs}));
      const live=window.prepareBattleV2LiveLoading({modal,mode:'PVE',playerName:user?.nickname||'MEMBER TEAM',opponentName:monster.name||'MONSTER'});
      const stage=live.stage,phase=live.phase;
      msg=live.msg;
      ensureBattleSoundButton(stage);
      await window.playPveBattleV2Live({stage,phase,msg,modal,data:d,monster,playUltimateCinematics,apocalypseAttempt});
      return;
    }

    // 레거시 HTML 전투 모달 경로
    const previewCardPower=deckCards.reduce((sum,c)=>sum+battleCardPower(c,user,battleState.config),0),previewPower=previewCardPower+Number(battleState.characterBonus?.pve||0);
    modal.className=`modal show battle-modal${battleState.autoRunning?' auto-battle-modal':''}`;
    modal.innerHTML=`<div class="modal-panel battle-stage intro">
      <div class="battle-backdrop"></div><div class="battle-fx-layer"></div>
      <div class="battle-topline"><span>REVERSE CALL PVE BATTLE</span><b id="battlePhase">ENCOUNTER</b></div>
      <div class="battle-hud">
        <div class="battle-hp battle-hp-team"><div class="battle-hp-head"><b>MEMBER TEAM</b><span data-hp-text="team">100 / 100 · 100%</span></div><div class="battle-hp-track"><u data-hp-trail="team"></u><i data-hp-fill="team"></i><em>K.O.</em></div><small>전투력 ${previewPower.toLocaleString()}</small></div>
        <div class="battle-hp battle-hp-enemy"><div class="battle-hp-head"><b>${escapeHtml(monster.name)}</b><span data-hp-text="enemy">100 / 100 · 100%</span></div><div class="battle-hp-track"><u data-hp-trail="enemy"></u><i data-hp-fill="enemy"></i><em>K.O.</em></div><small>전투력 ${Number(monster.battlePower||0).toLocaleString()}</small></div>
      </div>
      <div class="battle-arena">
        <div class="battle-side player-side"><div class="battle-team">${deckCards.map((c,i)=>battleFighterHtml(c,i)).join('')}</div><small>MEMBER TEAM</small></div>
        <div class="battle-center"><strong class="battle-vs-mark">VS</strong><span id="battleCountdown"></span></div>
        <div class="battle-side enemy-side"><div class="battle-enemy-card ${monster.isBoss?'boss':''}"><div class="enemy-card-badge">${monster.isBoss?'BOSS':'MONSTER'}</div><div class="battle-enemy-visual">${monster.image?`<img src="${monster.image}">`:'<div class="monster-placeholder">👹</div>'}</div><div class="battle-enemy-title">${escapeHtml(monster.name)}</div><div class="enemy-card-power">POWER ${Number(monster.battlePower||0).toLocaleString()}</div></div></div>
      </div>
      <div class="battle-impact"><i></i><i></i><i></i></div>
      <div id="battleMessage" class="battle-message"><span>전투 준비 중...</span></div>
    </div>`;
    
    const stage=modal.querySelector('.battle-stage'),phase=document.getElementById('battlePhase'),count=document.getElementById('battleCountdown');
    msg=document.getElementById('battleMessage');
    ensureBattleSoundButton(stage);

    const [d] = await Promise.all([
      apiRequest('battle/fight',{method:'POST',body:JSON.stringify({requestId:globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random()}`,monsterId:battleState.selectedMonster,cardIds:battleState.deck,autoBattle:Boolean(battleState.autoRunning)})}),
      (async()=>{
        battleTone(90,.18,'sawtooth',.035); await battleSleep(200);
        stage.classList.add('cards-enter'); phase.textContent='TEAM DEPLOY'; await battleSleep(250);
        stage.classList.add('enemy-enter'); phase.textContent=monster.isBoss?'BOSS APPEARS':'ENEMY APPEARS'; await battleSleep(250);
        count.textContent='FIGHT'; battleTone(440,.18,'square',.075); stage.classList.add('fight'); await battleSleep(200); count.textContent='';
      })()
    ]);

    if(Array.isArray(d.cards)&&d.cards.length===deckCards.length){deckCards=d.cards;const team=stage.querySelector('.player-side .battle-team');if(team)team.innerHTML=deckCards.map((card,index)=>battleFighterHtml(card,index)).join('');stage.classList.add('cards-enter')}
    const teamPowerLabel=stage.querySelector('.battle-hp-team small'),shownPower=Number(d.battleV2?.teams?.A?.summary?.power||d.playerPower||previewPower);if(teamPowerLabel)teamPowerLabel.textContent=`전투력 ${shownPower.toLocaleString()}`;
    if(d.uniqueAbility?.battleEffects?.events?.length){await playUniqueBattleEventSequence(stage,phase,msg,d.uniqueAbility,deckCards,false);phase.textContent='UNIQUE ABILITY READY';await battleSleep(180);}
    
    let enemyHp=100,teamHp=100,battleEnded=false;
    const win=d.result==='WIN';
    const enemySteps=win?[14,17,18,20,31]:[9,11,13,15,17];
    const teamCounter=win?[8,10]:[18,25,31];

    for(let i=0;i<deckCards.length&&!battleEnded;i++){
      const c=deckCards[i],high=gradeOrder[c.grade]>=gradeOrder.UR;
      battleActivateCard(stage,i,c.grade);phase.textContent=`${c.grade} MEMBER STRIKE`;
      stage.classList.remove('member-strike','member-skill');void stage.offsetWidth;stage.classList.add(high?'member-skill':'member-strike');
      const dmg=enemySteps[i]||15; enemyHp=Math.max(win&&i<4?4:0,enemyHp-dmg); battleSetHp(stage,'enemy',enemyHp);
      battleBurst(stage,'73%','43%',high?30:16); battleDamage(stage,high?`${c.grade} BURST!`:`-${Math.max(120,Math.round(d.monsterPower*dmg/100))}`,'enemy',high);
      await battleSleep(high?400:300);
      if(enemyHp<=0){break;}
      if((i===1||i===3||(!win&&i===4))&&teamHp>0&&!battleEnded){
        stage.classList.remove('member-strike','member-skill');stage.classList.add('monster-heavy-attack');phase.textContent=monster.isBoss?'BOSS RAGE':'MONSTER COUNTER';
        const hit=teamCounter.shift()||18;teamHp=Math.max(win?12:0,teamHp-hit);battleSetHp(stage,'team',teamHp);
        battleBurst(stage,'28%','43%',monster.isBoss?34:24);battleDamage(stage,monster.isBoss?'HEAVY HIT!':`-${Math.max(100,Math.round(d.playerPower*hit/100))}`,'player',monster.isBoss);
        await battleSleep(monster.isBoss?450:350);
        stage.classList.remove('monster-heavy-attack');
      }
    }
    
    stage.classList.add(win?'battle-win-v863':'battle-lose-v863');phase.textContent=win?'MISSION CLEAR':'MISSION FAILED';battleSfx(win?'victory':'defeat');
    msg.innerHTML=win?`<strong>VICTORY</strong><span>전투력 ${d.playerPower.toLocaleString()} VS ${d.monsterPower.toLocaleString()}</span><div class="battle-reward-pop"><small>REWARD</small><b>◈ ${d.reward.toLocaleString()}</b></div><em>화면을 눌러 돌아가기</em>`:`<strong>DEFEAT</strong><span>전투력 ${d.playerPower.toLocaleString()} VS ${d.monsterPower.toLocaleString()}</span><em>화면을 눌러 돌아가기</em>`;
    if(window.HuntResults)msg.innerHTML=window.HuntResults.render(d,{win});else msg.innerHTML+='<button type="button" id="pveResultConfirm">토벌 화면으로 돌아가기</button>';
    if(d.blueprintDrop)void import('/js/blueprint-acquisition-v1.mjs?v=1').then(module=>module.showBlueprintAcquisition(d.blueprintDrop,'apocalypse',msg)).catch(console.warn);
    applyPveEnergyResponse(d);
    saveUser(apiUserToLocal(d.user));
    if(battleState.autoRunning)await completePveSweepAfterAnimatedBattle({data:d,modal,msg});
    else {modal.onclick=null;const confirm=modal.querySelector('#pveResultConfirm');if(confirm)confirm.onclick=()=>{modal.__battleV2Renderer?.destroy?.();renderShell('battle')};if(d.cowTicket){window.showCowTicketAcquisition?.(d.cowTicket,d.apocalypseChallenge||d.difficulty?.isApocalypse?'APOCALYPSE':'MONSTER_HUNT');msg.append(document.createTextNode(d.cowTicket.name+' 1장 획득'));}}

  }catch(e){
    if(apocalypseAttempt&&!modal.querySelector('.battle-v3-live-shell'))return;
    apocalypseAttempt?.abandon();
    // V1803: 여기서 티커를 끄지 않아, 20초에 실패한 요청이 화면에서는 34초까지 도는 것처럼 보였다.
    try{window.__battleEntryPhase?.(false)}catch(_){}
    battleState.autoRunning=false;
    console.error('PVE 전투 시작 실패:',e);
    modal.classList.remove('battle-v3-preparing');
    modal.querySelectorAll('.battle-v3-loader').forEach(el=>el.remove());
    modal.querySelector('.battle-v3-live-shell')?.classList.add('is-result-visible');
    const failedStatus=modal.querySelector('.battle-v3-status');if(failedStatus)failedStatus.hidden=true;
    const failedPhase=modal.querySelector('#battlePhase');if(failedPhase)failedPhase.textContent='연결 실패';
    if(msg){
      msg.classList.add('is-visible');
      Object.assign(msg.style,{top:'40%',bottom:'auto'});
      msg.innerHTML=`<div class="battle-defeat-tip" style="display:block"><b>전투 연결 실패</b><p>${escapeHtml(e.message||'전투를 시작하지 못했습니다.')}</p></div><button type="button" class="btn">토벌 화면으로 돌아가기</button>`;
      modal.onclick=()=>renderShell('battle');
    } else {
      modal.className='modal';modal.innerHTML='';alert(e.message||'전투 화면을 준비하지 못했습니다.');renderShell('battle');
    }
  }finally{
    battleState.fightStarting=false;
    if(entryButton?.isConnected){entryButton.disabled=false;entryButton.textContent=entryButtonLabel}
  }
}


function magicView(user){
  if(window.MagicWorkbench)return window.MagicWorkbench.view();
  return `${summaryBar(user)}<section class="magic-lab-hero"><div><p class="eyebrow">ARCANE CARD LAB</p><h2>마법카드 연구소</h2><p>전투 덱의 카드 5장에 마법카드를 한 장씩 장착합니다. 마법 결정은 인게임 플레이로만 획득합니다.</p></div><div class="magic-balance-card"><span>보유 마법 결정</span><b id="magicBalanceHero">✦ ${Number(user.magicCrystals??magicSystemState.magicCrystals??0).toLocaleString()}</b><small>전용 재화</small></div></section><section id="magicSystemRoot" class="magic-system-root"><div class="empty-recent">마법카드 정보를 불러오는 중...</div></section>`;
}
function magicDeckName(type){return type==='PVP'?'PVP 덱':'PVE 덱'}
function magicEffectLabel(value){return ({HEAL:'회복',ATTACK_BUFF:'공격 강화',DEFENSE_BUFF:'방어 강화',HP_BUFF:'최대 HP',TRAP:'함정',SHIELD:'보호막',COUNTER:'반격',OTHER:'기타',NONE:'효과 없음'})[String(value||'').toUpperCase()]||String(value||'기타')}
function magicTriggerLabel(value){return ({BATTLE_START:'전투 시작',BEFORE_ATTACK:'공격 전',AFTER_ATTACK:'공격 후',BEFORE_HIT:'피격 전',AFTER_HIT:'피격 후',LOW_HP:'HP 조건',ON_KILL:'적 처치',ON_DEATH:'카드 사망',NEXT_OPPONENT:'새 상대 출전',PASSIVE:'상시 적용'})[String(value||'').toUpperCase()]||String(value||'상시 적용')}
function magicImage(card){const url=String(card?.imageUrl||'').trim(),small=url.replace(/-768-(v\d+)\.webp$/,'-384-$1.webp');return `<div class="magic-card-art ${url?'':'empty'}">${url?`<img src="${escapeHtml(small)}" srcset="${escapeHtml(small)} 384w, ${escapeHtml(url)} 768w" sizes="(max-width:720px) 42vw, 220px" width="768" height="1152" loading="lazy" decoding="async" alt="${escapeHtml(card.name)}" onerror="this.remove();this.parentElement.classList.add('empty')">`:''}<span>✦</span></div>`}
const magicRenewedEffectLabel=value=>({OPENING_ATTACK:'전투 개시 공격 강화',GUARD_BARRIER:'수호 결계',LIFE_AMPLIFY:'생명 증폭',CRISIS_HEAL:'위기 회복',PUNISH_TRAP:'응징 함정',ARCANE_COUNTER:'마력 반격',FOLLOWUP_HASTE:'속행 가속',ARCANE_SEAL:'마법 봉인',DOOM_MARK:'파멸 낙인',SHIELD_SIPHON:'보호막 강탈',TIME_DISTORTION:'행동 게이지 교란',PHOENIX_REVIVE:'전투 부활',PURIFY_LIGHT:'약화 정화',CHAIN_ECHO:'연쇄 추가타'})[String(value||'').toUpperCase()]||String(value||'미설정');
function decorateMagicRenewal(root,d,cards,equipped){
  root.classList.add('magic-renewal-v2');
  root.querySelectorAll('.magic-deck-tabs button').forEach(button=>{const pvp=button.dataset.magicDeck==='PVP';button.innerHTML=`<i aria-hidden="true">${pvp?'⚔':'✦'}</i><b>${pvp?'PVP 덱':'PVE 덱'}</b>`});
  const loadout=root.querySelector('.magic-loadout-panel'),head=loadout?.querySelector('.magic-section-head');
  if(head)head.insertAdjacentHTML('afterend',`<div class="magic-loadout-status"><span><i></i> ARCANE LINK ONLINE</span><b>${equipped.size}<small>/ 5 SYNC</small></b></div>`);
  root.querySelectorAll('.magic-slot').forEach(slot=>{const filled=slot.classList.contains('filled');slot.dataset.slotState=filled?'linked':'empty';slot.insertAdjacentHTML('beforeend',`<span class="magic-slot-corners" aria-hidden="true"></span><span class="magic-slot-state">${filled?'LINKED':'EMPTY'}</span>`)});
  const altar=root.querySelector('.magic-draw-panel');
  if(altar){altar.classList.add('arcane-summon-stage');const packImage=altar.querySelector('.magic-draw-pack img');if(packImage){packImage.src='assets/ui/packs/reverse-call-20261016/magic-season1-320.webp?v=1479';packImage.srcset='assets/ui/packs/reverse-call-20261016/magic-season1-320.webp?v=1479 320w, assets/ui/packs/reverse-call-20261016/magic-season1-768.webp?v=1479 768w';packImage.sizes='(max-width:700px) 74px, (max-width:1100px) 116px, 145px';packImage.width=768;packImage.height=1376;packImage.alt='리버스콜 마법카드팩'}altar.insertAdjacentHTML('afterbegin','<div class="arcane-stage-shade"></div><div class="arcane-stage-seal" aria-hidden="true"><i></i><i></i><i></i></div><div class="arcane-stage-status"><span><i></i> ALTAR ONLINE</span><b>ARCANA GATE · 01</b></div>');const foot=altar.querySelector(':scope>small');foot?.insertAdjacentHTML('beforebegin',`<div class="arcane-summon-guide"><span><i>Ⅰ</i> 결정 공명</span><span><i>Ⅱ</i> 카드 소환</span><span><i>Ⅲ</i> 중복 환급</span></div>`)}
  const inventory=root.querySelector('.magic-inventory-panel');inventory?.insertAdjacentHTML('afterbegin','<div class="magic-inventory-rail"><span>ARCANE ARCHIVE</span><i></i><b>SECURED COLLECTION</b></div>');
}
function renderMagicSystem(){
  const root=document.getElementById('magicSystemRoot');if(!root)return;const d=magicSystemState;
  if(window.MagicWorkbench)return window.MagicWorkbench.render(root,d,{accountId:loadUser()?.serverUserId,request:apiRequest,draw:drawMagicCard,enhance:enhanceMagicCard,accept:status=>{magicSystemState=status;pvpState.magicReady=false;clearApiCache('magic/status');clearApiCache('pvp/config')}});
  if(!d.visible){root.innerHTML='<div class="magic-closed-panel"><b>마법카드 시스템 준비 중</b><span>현재 일반 유저에게는 공개되지 않았습니다.</span></div>';return;}
  const cards=Array.isArray(d.cards)?d.cards:[],loadouts=Array.isArray(d.loadouts)?d.loadouts:[],deckType=['PVE','PVP'].includes(magicUiState.deckType)?magicUiState.deckType:(magicUiState.deckType='PVE');
  const equipped=new Map(loadouts.filter(x=>x.deckType===deckType).map(x=>[Number(x.slotNo),Number(x.magicCardId)]));
  const byId=new Map(cards.map(x=>[Number(x.id),x]));
  root.innerHTML=`<nav class="magic-deck-tabs">${[['PVE','PVE 덱'],['PVP','PVP 덱'],['CAPTAIN','대장전 덱']].map(([id,name])=>`<button type="button" data-magic-deck="${id}" class="${deckType===id?'active':''}">${name}</button>`).join('')}</nav><div class="magic-layout"><section class="magic-loadout-panel"><div class="magic-section-head"><div><p class="eyebrow">${deckType} MAGIC LOADOUT</p><h2>${magicDeckName(deckType)} 장착</h2><p>장착 위치를 선택한 뒤 보유 마법카드를 지정하세요.</p></div><span>최대 5장</span></div><div class="magic-slot-grid">${[1,2,3,4,5].map(slot=>{const card=byId.get(equipped.get(slot)),level=Number(card?.enhancementLevel||0);return `<button type="button" class="magic-slot ${magicUiState.selectedSlot===slot?'selected':''} ${card?'filled':''}" data-magic-slot="${slot}"><em>${slot}</em>${card?`${magicImage(card)}<b>${escapeHtml(card.name)}</b><small>강화 +${level} · ${escapeHtml(magicEffectLabel(card.effectType))}</small>`:`<i>+</i><b>마법카드 장착</b><small>${slot}번 전투 카드</small>`}</button>`}).join('')}</div><button type="button" id="magicUnequip" class="magic-unequip" ${equipped.has(magicUiState.selectedSlot)?'':'disabled'}>선택 슬롯 장착 해제</button></section><aside class="magic-draw-panel"><p class="eyebrow">MAGIC CARD DRAW</p><div class="magic-draw-pack" aria-hidden="true"><span></span><img src="assets/ui/packs/reverse-call-20261016/magic-season1-768.webp?v=1217-soop-rebuild" alt=""></div><h2>마법카드 소환</h2><p>${escapeHtml(d.settings?.acquisitionNotice||'마법 결정은 인게임 플레이로만 획득합니다.')}</p><div class="magic-draw-cost"><span>1회 소모</span><b>✦ ${Number(d.settings?.drawCost||0).toLocaleString()}</b></div><button type="button" id="magicDrawBtn" class="btn" ${d.settings?.drawEnabled?'':'disabled'}>${d.settings?.drawEnabled?'마법카드 1장 소환':'뽑기 준비 중'}</button><small>쿠폰·접속 사료 지급 경로는 제공하지 않습니다.</small></aside></div><section class="magic-inventory-panel"><div class="magic-section-head"><div><p class="eyebrow">MY MAGIC CARDS</p><h2>보유 마법카드</h2></div><span>${cards.filter(x=>Number(x.quantity)>0).length}종 보유</span></div><div class="magic-card-grid">${cards.length?cards.map(card=>`<article class="magic-card-tile magic-enhancement-card ${Number(card.quantity)>0?'owned':'locked'}">${magicImage(card)}<div><span>강화 +${Number(card.enhancementLevel||0)}</span><h3>${escapeHtml(card.name)}</h3><p>${escapeHtml(card.description||'효과 설명 준비 중')}</p><small>${escapeHtml(magicTriggerLabel(card.triggerType))} · 최대 ${Number(card.maxActivations)}회</small></div><footer><b>보유 ${Number(card.quantity||0)}장</b><button type="button" data-equip-magic="${Number(card.id)}" ${Number(card.quantity)>0?'':'disabled'}>${magicUiState.selectedSlot}번 슬롯에 장착</button></footer></article>`).join(''):'<div class="magic-empty-collection">등록된 마법카드가 없습니다.<br>CMS에서 마법카드를 준비해주세요.</div>'}</div></section>`;
  root.querySelector('[data-magic-deck="CAPTAIN"]')?.remove();const altar=root.querySelector('.magic-draw-panel');if(altar){const label=altar.querySelector('.eyebrow'),title=altar.querySelector('h2'),foot=altar.querySelector(':scope>small'),cost=altar.querySelector('.magic-draw-cost'),pool=d.settings?.packRewards||{};if(label)label.textContent='ARCANA MIXED ALTAR';if(title)title.textContent='아르카나 혼합 개방';if(foot)foot.textContent=`마법카드 ${Number(pool.magicCardWeight??50)} · 마법 결정 ${Number(pool.magicCrystalWeight??30)} · 카드 조각 ${Number(pool.cardShardWeight??20)} 비중으로 개방됩니다.`;if(cost)cost.innerHTML=`<span>1회 소모</span><b>🪙 ${Number(d.settings?.drawCoinCost||0).toLocaleString()} + ✦ ${Number(d.settings?.drawCost||0).toLocaleString()}</b>`}const singleDraw=root.querySelector('#magicDrawBtn');if(singleDraw&&d.settings?.drawEnabled){singleDraw.textContent='아르카나 1회 개방';singleDraw.insertAdjacentHTML('afterend',`<button type="button" id="magicDraw10Btn" class="btn magic-draw-ten">아르카나 10회 개방 <small>🪙 ${(Number(d.settings?.drawCoinCost||0)*10).toLocaleString()} · ✦ ${(Number(d.settings?.drawCost||0)*10).toLocaleString()}</small></button>`)}root.querySelectorAll('.magic-card-tile').forEach((tile,index)=>{const card=cards[index],label=tile.querySelector('small'),level=Number(card?.enhancementLevel||0),chance=Number(card?.effectiveTriggerChance??card?.triggerChance??0),cost=Number(d.settings?.enhancement?.shardCosts?.[level]||0),rate=Number(d.settings?.enhancement?.successRates?.[level]||0),material=Math.max(0,Number(card?.quantity||0)-1);if(card&&label)label.textContent=`${magicRenewedEffectLabel(card.effectType)} · 발동 ${chance}% · 강화 +${level}`;if(card&&Number(card.quantity)>0){tile.insertAdjacentHTML('beforeend',`<div class="magic-enhance-row"><span><b>+${level}</b>${level<9?`동일 카드 재료 ${material}장 · 성공 ${rate}% · 조각 ${cost.toLocaleString()}개`:'최고 강화'}</span><button type="button" data-enhance-magic="${Number(card.id)}" ${level>=9||material<1?'disabled':''}>${level>=9?'MAX':material<1?'동일 카드 필요':'강화'}</button></div>`)}});
  decorateMagicRenewal(root,d,cards,equipped);
  root.querySelectorAll('[data-magic-deck]').forEach(b=>b.onclick=()=>{magicUiState.deckType=b.dataset.magicDeck;magicUiState.selectedSlot=1;renderMagicSystem()});
  root.querySelectorAll('[data-magic-slot]').forEach(b=>b.onclick=()=>{magicUiState.selectedSlot=Number(b.dataset.magicSlot);renderMagicSystem()});
  root.querySelectorAll('[data-equip-magic]').forEach(b=>b.onclick=()=>equipMagicCard(Number(b.dataset.equipMagic)));
  root.querySelectorAll('[data-enhance-magic]').forEach(b=>b.onclick=()=>enhanceMagicCard(Number(b.dataset.enhanceMagic)));
  const unequip=document.getElementById('magicUnequip');if(unequip)unequip.onclick=()=>equipMagicCard(null);
  const draw=document.getElementById('magicDrawBtn');if(draw)draw.onclick=drawMagicCard;
  const draw10=document.getElementById('magicDraw10Btn');if(draw10)draw10.onclick=()=>drawMagicCard(10);
}
async function loadMagicView(){
  const root=document.getElementById('magicSystemRoot');if(!root)return;
  if(!API_MODE){root.innerHTML='<div class="magic-closed-panel"><b>서버 연결 필요</b><span>마법카드는 서버 연결 상태에서만 이용할 수 있습니다.</span></div>';return;}
  try{magicSystemState=await apiRequest('magic/status',{}, {ttl:0});const user=loadUser();if(user){user.magicCrystals=Number(magicSystemState.magicCrystals??user.magicCrystals??0);user.cardShards=Number(magicSystemState.cardShards??user.cardShards??0);saveUser(user)}const hero=document.getElementById('magicBalanceHero');if(hero)hero.textContent=`✦ ${Number(magicSystemState.magicCrystals||0).toLocaleString()}`;renderMagicSystem()}catch(e){root.innerHTML=`<div class="mw-empty" role="alert"><b>마법카드 정보를 불러오지 못했습니다.</b><p>${escapeHtml(e.message)}</p><button type="button" id="retryMagicView">다시 불러오기</button></div>`;root.querySelector('#retryMagicView').onclick=loadMagicView}
}
async function equipMagicCard(magicCardId){
  try{const d=await apiRequest('magic/equip',{method:'POST',body:JSON.stringify({deckType:magicUiState.deckType,slotNo:magicUiState.selectedSlot,magicCardId})});magicSystemState={...d.status,visible:true};renderMagicSystem()}catch(e){alert(e.message)}
}
async function enhanceMagicCard(magicCardId){
  const card=(magicSystemState.cards||[]).find(x=>Number(x.id)===Number(magicCardId));if(!card)return;const level=Number(card.enhancementLevel||0),cost=Number(magicSystemState.settings?.enhancement?.shardCosts?.[level]||0),rate=Number(magicSystemState.settings?.enhancement?.successRates?.[level]||0);
  if(!confirm(`${card.name} +${level} → +${level+1}\n동일한 0강 카드 1장과 카드 조각 ${cost.toLocaleString()}개를 사용합니다.\n성공 확률 ${rate}% · 실패해도 강화 대상은 유지되고 재료 카드만 사라집니다.`))return;
  try{const d=await apiRequest('magic/enhance',{method:'POST',body:JSON.stringify({requestId:globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random()}`,magicCardId})});alert(d.success?`강화 성공! ${card.name} +${d.afterLevel}`:`강화 실패\n${card.name}은 +${d.afterLevel}로 유지되며 재료 카드 1장이 소모되었습니다.`);const user=loadUser();if(user){user.cardShards=Number(d.cardShards??user.cardShards??0);saveUser(user)}await loadMagicView()}catch(e){alert(e.message)}
}
function showMagicDrawResults(data){return new Promise(resolve=>{const rows=Array.isArray(data.results)&&data.results.length?data.results:[data.reward||{type:data.card?'MAGIC_CARD':'UNKNOWN',card:data.card,duplicate:data.duplicate,refund:data.refund}],cards=rows.filter(row=>(row.type||'MAGIC_CARD')==='MAGIC_CARD'),crystals=rows.filter(row=>row.type==='MAGIC_CRYSTAL'),shards=rows.filter(row=>row.type==='CARD_SHARD'),overlay=document.createElement('dialog'),rewardMarkup=(row,index)=>{const type=String(row.type||'MAGIC_CARD');if(type==='MAGIC_CARD')return `<article class="magic-enhancement-card ${row.duplicate?'duplicate':'new'}" style="--reveal-index:${index}">${magicImage(row.card||{})}<span>${row.duplicate?'강화 재료 +1':'NEW'}</span><b>${escapeHtml(row.card?.name||'마법카드')}</b><small>강화 +${Number(row.card?.enhancementLevel||0)}${row.duplicate&&Number(row.refund||0)>0?` · 결정 환급 ✦ ${Number(row.refund||0).toLocaleString()}`:''}</small></article>`;const isCrystal=type==='MAGIC_CRYSTAL';return `<article class="magic-draw-material ${isCrystal?'crystal':'shard'}" style="--reveal-index:${index}"><div>${isCrystal?'✦':'◇'}</div><span>${isCrystal?'MAGIC CRYSTAL':'CARD SHARD'}</span><b>${escapeHtml(row.label||'재료 획득')}</b><strong>+${Number(row.amount||0).toLocaleString()}</strong></article>`};overlay.className=`magic-draw-reveal count-${rows.length}`;overlay.innerHTML=`<div class="magic-draw-reveal-backdrop"></div><section><header><small>ARCANA MIXED RESULT</small><h2>아르카나 ${rows.length}회 개방</h2><p>마법카드 ${cards.length} · 마법 결정 ${crystals.length} · 카드 조각 ${shards.length} · 사용 🪙 ${Number(data.totalCoinCost||0).toLocaleString()} / ✦ ${Number(data.totalCost||0).toLocaleString()}</p></header><div class="magic-draw-reveal-grid">${rows.map(rewardMarkup).join('')}</div><button type="button">확인</button></section>`;let closing=false;const close=()=>{if(closing)return;closing=true;overlay.classList.add('closing');setTimeout(()=>{overlay.remove();resolve()},180)};overlay.querySelector('button').onclick=close;overlay.querySelector('.magic-draw-reveal-backdrop').onclick=close;document.body.appendChild(overlay);overlay.setAttribute('aria-label','마법카드 소환 결과');overlay.addEventListener('cancel',event=>{event.preventDefault();close()});overlay.showModal();requestAnimationFrame(()=>overlay.classList.add('show'))})}
async function drawMagicCard(count=1,season='S1'){
  if(season!=='S1')return alert('마법카드 시즌2는 아직 개봉할 수 없습니다.');
  count=count===10?10:1;const unitCost=Number(magicSystemState.settings?.drawCost||0),unitCoin=Number(magicSystemState.settings?.drawCoinCost||0),cost=unitCost*count,coinCost=unitCoin*count;if(Number(magicSystemState.magicCrystals||0)<cost)return alert(`마법 결정이 부족합니다. (${cost.toLocaleString()}개 필요)`);if(Number(magicSystemState.coin??loadUser()?.coin??0)<coinCost)return alert(`코인이 부족합니다. (${coinCost.toLocaleString()}코인 필요)`);if(!confirm(`코인 ${coinCost.toLocaleString()}과 마법 결정 ${cost.toLocaleString()}개를 사용해 아르카나 보상 ${count}개를 개방할까요?`))return;
  const buttons=[document.getElementById('magicDrawBtn'),document.getElementById('magicDraw10Btn')].filter(Boolean);buttons.forEach(btn=>btn.disabled=true);const btn=count===10?document.getElementById('magicDraw10Btn'):document.getElementById('magicDrawBtn');if(btn)btn.textContent='개방 중...';
  try{const d=await apiRequest('magic/draw',{method:'POST',body:JSON.stringify({requestId:globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random()}`,count,season})});const current=loadUser();if(current){current.magicCrystals=Number(d.magicCrystals||0);current.cardShards=Number(d.cardShards??current.cardShards??0);current.coin=Number(d.coin??current.coin);saveUser(current)}await showMagicDrawResults(d);await loadMagicView()}catch(e){alert(e.message);buttons.forEach(button=>button.disabled=false);if(btn)btn.textContent=count===10?'아르카나 10회 개방':'아르카나 1회 개방'}
}

function attendanceProgress(attendance = {}, today = kstDateKey()) {
  const yesterday = new Date(Date.parse(today + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);
  const claimed = attendance.lastClaimDate === today;
  const continued = attendance.lastClaimDate === yesterday;
  const recordedDay = ((Math.max(1, Math.trunc(Number(attendance.streak) || 1)) - 1) % 7) + 1;
  const streak = claimed || continued ? recordedDay : 0;
  const day = claimed ? recordedDay : (streak % 7) + 1;
  const defaults = [1000, 1200, 1400, 1600, 1800, 2000, 3000];
  const rewards = defaults.map((fallback, i) => {
    const amount = Number(attendance.settings?.rewards?.[i] ?? fallback);
    return Number.isFinite(amount) ? Math.max(0, Math.trunc(amount)) : fallback;
  });
  return { today, day, streak, claimed, enabled: attendance.settings?.enabled !== false, rewards };
}

function attendanceBoardContent(attendance) {
  const { day, streak, claimed, enabled, rewards } = attendanceProgress(attendance);
  const coin = '/assets/ui/icon-fusion-20261004/coin.webp';
  const busy = attendanceClaimInFlight && !claimed;
  const claimLabel = !enabled ? '출석 보상 일시 중지' : claimed ? '오늘 보상 수령 완료' : busy ? '수령 중…' : '오늘 보상 받기';
  const days = rewards.map((reward, index) => {
    const number = index + 1, current = number === day;
    const done = number < day || (current && claimed);
    const state = done ? '수령 완료' : current ? (enabled ? '수령 가능' : '일시 중지') : '예정';
    const short = reward >= 10000 && reward % 10000 === 0 ? `${(reward / 10000).toLocaleString('ko-KR')}만` : reward.toLocaleString('ko-KR');
    return `<li class="${done ? 'is-done' : ''}" ${current ? 'aria-current="date"' : ''} aria-label="${number}일차 · ${reward.toLocaleString('ko-KR')}코인 · ${state}">
      <b>${number}일차</b><img src="${coin}" alt="" width="42" height="42"><strong>${short}</strong>
      <small>${done ? '<i class="attendance-check" aria-hidden="true"></i>' : ''}${state}</small>
    </li>`;
  }).join('');
  return `<div class="attendance-hero">
    <div class="attendance-intro">
      <h2 id="attendanceTitle">연속 출석 보상</h2>
      <p class="attendance-today">오늘의 보상 <b>${day}일차</b></p>
      <p class="attendance-amount"><img src="${coin}" alt="" width="48" height="48"><strong>${rewards[day - 1].toLocaleString('ko-KR')}</strong> 코인</p>
      <button id="claimAttendance" class="attendance-action" type="button" ${enabled && !claimed && !busy ? '' : 'disabled'}>${claimLabel}</button>
      <p id="attendanceFeedback" class="attendance-feedback" role="status"></p>
    </div>
    <img class="attendance-chest" src="/assets/ui/season-pass-v1/reward-chest.webp" alt="" width="260" height="260" decoding="async" fetchpriority="low">
  </div>
  <div class="attendance-week">
    <div class="attendance-week-head">
      <h3>${window.SoopTacticalIcons?.html('attendance') || ''}7일 출석표</h3>
      <dl class="attendance-counts"><div><dt>누적 출석</dt><dd>${(Number(attendance.totalDays) || 0).toLocaleString('ko-KR')}일</dd></div><div><dt>현재 연속</dt><dd>${streak}일</dd></div></dl>
    </div>
    <ol class="attendance-strip" aria-label="일차별 코인 보상">${days}</ol>
    <p class="attendance-rule">하루를 쉬거나 7일차 보상을 받으면 다음 출석은 1일차부터 시작합니다.</p>
  </div>`;
}

function attendanceView(user) {
  return `${summaryBar(user)}<div class="attendance-lobby">
    <section id="attendanceBoard" class="attendance-panel" aria-labelledby="attendanceTitle">${attendanceBoardContent(user.attendance || {})}</section>
    <section id="attendanceCoupon" aria-labelledby="attendanceCouponTitle">
      <div class="attendance-coupon-copy">${window.SoopTacticalIcons?.html('seasonPass') || ''}
        <div><h2 id="attendanceCouponTitle">쿠폰 코드 입력</h2><p>발급받은 코드를 입력해 보상을 받으세요.</p></div>
      </div>
      <form id="couponForm">
        <input id="couponCode" name="couponCode" type="text" aria-label="쿠폰 코드" aria-describedby="couponFeedback" maxlength="40" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" inputmode="text" enterkeyhint="done" placeholder="쿠폰 코드">
        <button type="submit" id="redeemCoupon" ${couponRedeemInFlight ? 'disabled' : ''}>${couponRedeemInFlight ? '지급 확인 중…' : '쿠폰 사용'}</button>
      </form>
      <p id="couponFeedback" class="attendance-feedback" role="status"></p>
    </section>
  </div>`;
}

let rankedChallengerFxLoading=false;
function loadRankedChallengerFx(){
  if(window.RankedChallengerFX){window.RankedChallengerFX.refresh();return;}
  if(rankedChallengerFxLoading||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  rankedChallengerFxLoading=true;
  void ensureFeatureResources('challengerFx').then(()=>window.RankedChallengerFX?.refresh()).catch(error=>console.warn('챌린저 연출 로드 지연:',error)).finally(()=>{rankedChallengerFxLoading=false});
}
function tierEmblem(tier,size='normal'){
  const id=escapeHtml(tier?.id||'bronze'),name=escapeHtml(tier?.name||'브론즈'),color=escapeHtml(tier?.color||'#b87333');
  if(id==='challenger'){
    const animated=!['rank','tiny'].includes(size);
    if(animated)queueMicrotask(loadRankedChallengerFx);
    return `<div class="tier-emblem tier-challenger ${size}"><span class="challenger-stage" ${animated?'data-challenger-fx':''}><img class="challenger-art" src="/assets/ui/tiers/challenger-v2032.png" width="256" height="256" alt="챌린저 마크"></span><em>${name}</em></div>`;
  }
  const basicShield=`<path class="metal-dark" d="M60 13 91 25v31c0 22-13 38-31 48-18-10-31-26-31-48V25z"/><path class="metal-mid" d="M60 22 82 31v24c0 15-8 27-22 36-14-9-22-21-22-36V31z"/><path class="metal-light" d="M60 30 74 37v17c0 10-5 18-14 25-9-7-14-15-14-25V37z"/><circle class="gem" cx="60" cy="52" r="10"/><path class="gem-shadow" d="m60 42 7 10-7 10-7-10z"/>`;
  const wings=`<path class="wing-shadow" d="M34 37 7 21l9 27-12 8 30 13 12-12z"/><path class="wing" d="M38 39 12 25l10 20-10 7 29 11 8-11z"/><path class="wing-shadow" d="m86 37 27-16-9 27 12 8-30 13-12-12z"/><path class="wing" d="m82 39 26-14-10 20 10 7-29 11-8-11z"/>`;
  const doubleWings=`<path class="wing-shadow" d="M31 31 3 10l9 31-10 8 29 14 13-10z"/><path class="wing" d="M36 35 9 16l10 25-10 7 29 11 10-12z"/><path class="wing-shadow" d="m89 31 28-21-9 31 10 8-29 14-13-10z"/><path class="wing" d="m84 35 27-19-10 25 10 7-29 11-10-12z"/>`;
  const crown=`<path class="crown" d="m43 28 6-18 11 11 11-11 6 18-8-4-9 9-9-9z"/><path class="crown" d="M45 28h30l-3 9H48z"/>`;
  const gem=`<path class="gem-shadow" d="M60 28 82 48 72 82 60 96 48 82 38 48z"/><path class="gem" d="M60 31 77 49 69 78 60 90 51 78 43 49z"/><path fill="#fff9" d="m60 34 5 16-5 30-5-30z"/><path fill="#fff5" d="m45 50 10 0 5 30-10-5z"/>`;
  const star=`<path class="gem" d="m60 32 7 14 16 2-12 11 4 16-15-8-15 8 4-16-12-11 16-2z"/>`;
  let art='';
  if(id==='bronze') art=basicShield;
  else if(id==='silver') art=wings+basicShield;
  else if(id==='gold') art=crown+basicShield;
  else if(id==='platinum') art=wings+gem;
  else if(id==='diamond') art=wings+`<path class="metal-dark" d="M60 18 91 38 81 82 60 103 39 82 29 38z"/>`+gem;
  else if(id==='master') art=doubleWings+crown+`<path class="metal-dark" d="M60 22 86 39 79 81 60 101 41 81 34 39z"/>`+gem;
  else art=doubleWings+crown+`<path class="metal-dark" d="M60 19 89 37 81 83 60 105 39 83 31 37z"/>`+star+`<circle class="gem" cx="60" cy="56" r="7"/>`;
  return `<div class="tier-emblem tier-${id} ${tier?.aura?'has-aura':''} ${size}" style="--tier-color:${color}"><span class="tier-stage"><span class="tier-aura"></span><span class="tier-ring tier-ring-one"></span><span class="tier-ring tier-ring-two"></span><svg class="tier-svg" viewBox="0 0 120 112" aria-hidden="true">${art}</svg><span class="tier-spark s1"></span><span class="tier-spark s2"></span><span class="tier-spark s3"></span></span><em>${name}</em></div>`;
}
function pvpTierGuideHtml(tiers=[],currentTier=null,challenger=null){const road=[...tiers,...(challenger?[challenger]:[])];return `<section class="pvp-tier-guide"><div class="pvp-tier-guide-head"><p class="eyebrow">RANKED TIER ROAD</p><h3>시즌 티어 구간</h3><span>챌린저는 점수와 관계없이 현재 랭킹 1~20위 전용입니다.</span></div><div class="pvp-tier-road">${road.map(t=>`<div class="pvp-tier-road-item ${currentTier&&String(currentTier.id)===String(t.id)?'current':''}">${tierEmblem(t,'small')}<b>${t.id==='challenger'?'랭킹 1~20위':`${Number(t.min||0).toLocaleString()}점+`}</b></div>`).join('')}</div></section>`}
let rankHubMode='pvp';

async function readComebackEvent(action='status'){
  const session=API_TOKEN;
  const state=['status','supplies'].includes(action)
    ?await apiRequest('comeback/'+action,{}, {ttl:0,microcache:false})
    :await apiRequest('comeback/'+action,{method:'POST',body:'{}'},{timeoutMs:18000});
  if(API_TOKEN!==session)throw Error('계정이 변경되었습니다.');
  if(['receive','claim'].includes(action)&&state.grant){
    window.dispatchEvent(new CustomEvent('cnine:account-sync',{detail:{domains:['wallet','inventory','collection']}}));
  }
  return state;
}
function comebackView(user){
  return summaryBar(user)+'<div id="comebackRoot" role="status">복귀 기록을 확인하는 중…</div>';
}
async function loadComeback(){
  const root=document.getElementById('comebackRoot');if(!root)return;
  try{
    const {mountComeback}=await import('/js/quest-hub-live.mjs?v=comeback-veterans-20261108-v3');
    if(!root.isConnected)return;
    await mountComeback({root,readEvent:readComebackEvent,navigate:async route=>{
      const shell=window.SoopketmonV21ExactShell;
      if(route==='verification'){
        if(shell)await shell.navigate('messages');else renderShell('messages');
        await openWagoVerification();return;
      }
      if(shell)return shell.navigate(route);
      if(route==='mercenaryDex'){window.location.assign('/mercenary-codex/');return;}
      return renderShell(route==='home'?'buy':route);
    }});
  }catch(error){if(root.isConnected)root.textContent=error.message||'컴백 유저 메뉴를 다시 열어 주세요.';}
}

function dailyQuestView(user){
  return `${summaryBar(user)}<div id="questHubRoot" aria-live="polite"></div>`;
}
async function loadDailyQuest(){
  const root=document.getElementById('questHubRoot');if(!root)return;
  root.textContent='퀘스트 기록을 불러오는 중…';
  try{
    const {mountQuestHub}=await import('/js/quest-hub-live.mjs?v=20261103-v1');
    if(!root.isConnected)return;
    await mountQuestHub({root,api:(path,options)=>apiRequest(path,options,{timeoutMs:40000,microcache:false}),onUser:user=>saveUser(apiUserToLocal(user)),navigate:async tab=>{const shell=window.SoopketmonV21ExactShell;if(shell){if(tab==='territory')await shell.navigate('home');return shell.navigate(tab)}return renderShell(tab)}});
  }catch(error){if(root.isConnected)root.textContent=error.message||'퀘스트 화면을 불러오지 못했습니다. 다시 진입해 주세요.'}
}
async function checkDailyQuest(){
  const b=document.getElementById('dailyQuestPostCheck');if(b)b.disabled=true;
  try{const d=await apiRequest('playdk-daily-quest/check',{method:'POST',body:JSON.stringify({questType:'POST'})});alert(`오늘 PLAY DK 게시판 작성글 ${Number(d.postCount||0)}개를 확인했습니다.`);}catch(e){alert(e.message)}finally{loadDailyQuest()}
}
async function claimDailyQuest(){
  const b=document.getElementById('dailyQuestPostClaim');if(b)b.disabled=true;
  try{const d=await apiRequest('playdk-daily-quest/claim',{method:'POST',body:JSON.stringify({questType:'POST'})});saveUser(apiUserToLocal(d.user));alert(`${Number(d.rewardCoin).toLocaleString()}코인을 받았습니다.`);renderShell('dailyquest')}catch(e){alert(e.message);loadDailyQuest()}
}

function rankView(user) {
  return `${summaryBar(user)}<section class="rank-hub"><header class="rank-public-head"><p class="eyebrow">PVP SEASON RANKING</p><h2>랭크전 시즌 랭킹</h2><span>현재 시즌의 공식 순위와 티어를 확인합니다.</span></header><div id="rankHubContent" class="rank-hub-content"><div class="empty-recent">랭킹을 불러오는 중...</div></div></section>`;
}
async function loadRankHub(mode=rankHubMode){
  mode='pvp';rankHubMode=mode;
  const root=document.getElementById('rankHubContent');if(!root)return;
  if(!API_MODE){root.innerHTML='<div class="empty-recent">현재 랭크전 시즌 랭킹을 불러올 수 없습니다.</div>';return}
  try{const d=await apiRequest('pvp/ranking');root.innerHTML=`<section class="rank-pvp-panel"><div class="pvp-section-head"><div><p class="eyebrow">PVP SEASON RANKING</p><h2>${escapeHtml(d.settings?.seasonName||'랭크전')} 랭킹</h2></div></div>${pvpTierGuideHtml(d.settings?.tiers||[],d.me?.tier,d.settings?.challengerTier)}${d.me?`<div class="pvp-my-rank">${tierEmblem(d.me.tier,'rank')}<span>내 순위 <b>${d.me.rank}위</b><small>${escapeHtml(d.me.tier.name)} · ${Number(d.me.season_score).toLocaleString()}점</small></span></div>`:''}<div class="pvp-ranking">${(d.ranking||[]).map(r=>`<div class="pvp-rank-row"><b>${r.rank}</b>${tierEmblem(r.tier,'rank')}<span class="public-name-stack">${publicTitleBadgeHtml(r.title)}<b>${playerIdentityHtml(r.nickname,r.user_id||r.id)}</b><small>${escapeHtml(r.tier.name)} · ${r.wins}승 ${r.losses}패</small></span><strong>${Number(r.season_score).toLocaleString()}</strong></div>`).join('')||'<div class="empty-recent">아직 시즌 랭킹 데이터가 없습니다.</div>'}</div></section>`}catch(e){root.innerHTML=`<div class="empty-recent">${escapeHtml(e.message)}</div>`}
}
function mineralExchangeView(user){
  return `${summaryBar(user)}<section class="mineral-exchange-page"><div class="mineral-exchange-head"><div><p class="eyebrow">MINERAL EXCHANGE</p><h2>💎 미네랄 교환소</h2><p>SOOP 게시판 미네랄 창고에 기부한 뒤 교환을 신청하세요.</p></div><div class="mineral-limit-badge"><span>하루 최대 교환 가능 개수</span><b id="mineralDailyLimit">3,000코인</b><small id="mineralRemaining">남은 한도 확인 중</small></div></div><div class="mineral-exchange-grid"><section class="mineral-form-card"><div id="mineralRateInfo" class="mineral-rate-info">교환 비율을 불러오는 중...</div><div class="mineral-guide"><b>사용법</b><p>1. SOOP 게시판 미네랄 창고에 기부</p><p>2. PLAY DK 닉네임과 기부 완료 내용을 입력</p></div><label class="mineral-field"><span>리버스콜 닉네임</span><input value="${escapeHtml(user.nickname)}" readonly></label><label class="mineral-field"><span>PLAY DK 닉네임</span><input id="wagoNickname" maxlength="40" placeholder="기부에 사용한 PLAY DK 닉네임"></label><label class="mineral-field"><span>기부한 미네랄 수량</span><input id="mineralAmount" type="number" inputmode="numeric" min="0" placeholder="예: 300000000"><small id="mineralStepHelp">1,000코인 단위로만 신청 가능합니다.</small></label><div class="mineral-preview"><span>지급 예정 코인</span><b id="mineralCoinPreview">0코인</b></div><label class="mineral-field"><span>기부 완료 내용</span><textarea id="mineralProof" maxlength="500" rows="4" placeholder="예: 7월 12일 13:00 닉네임 경화수월 3억 기부 완료"></textarea></label><button class="btn mineral-submit" id="mineralSubmit" disabled>💎 교환 신청하기</button></section><aside class="mineral-history-card"><h3>내 교환 신청 내역</h3><div id="mineralMyRequests"><div class="empty-recent">신청 내역을 불러오는 중...</div></div></aside></div></section>`;
}
let mineralExchangeState={settings:null,remainingCoin:0};
async function loadMineralExchange(){
  try{const d=await apiRequest('mineral-exchange/config');mineralExchangeState.settings=d.settings;mineralExchangeState.remainingCoin=Number(d.remainingCoin||0);const rate=document.getElementById('mineralRateInfo'),limit=document.getElementById('mineralDailyLimit'),remain=document.getElementById('mineralRemaining'),amount=document.getElementById('mineralAmount');if(rate)rate.innerHTML=`<b>미네랄 ${Number(d.settings.baseMineral).toLocaleString()}개</b><span>→</span><strong>${Number(d.settings.payoutCoin).toLocaleString()}코인</strong>`;if(limit)limit.textContent=`${Number(d.settings.dailyLimitCoin).toLocaleString()}코인`;if(remain)remain.textContent=`오늘 남은 신청 가능 ${Number(d.remainingCoin).toLocaleString()}코인`;if(amount){const step=Number(d.settings.baseMineral)*1000/Number(d.settings.payoutCoin);if(Number.isInteger(step))amount.step=String(step);amount.oninput=updateMineralPreview;}const submit=document.getElementById('mineralSubmit');if(submit)submit.onclick=submitMineralExchange;renderMineralRequests(d.requests||[]);updateMineralPreview();}catch(e){const box=document.getElementById('mineralMyRequests');if(box)box.innerHTML=`<div class="empty-recent">${escapeHtml(e.message)}</div>`;}
}
function updateMineralPreview(){const s=mineralExchangeState.settings,amount=Number(document.getElementById('mineralAmount')?.value||0),preview=document.getElementById('mineralCoinPreview'),btn=document.getElementById('mineralSubmit');if(!s)return;const raw=amount*Number(s.payoutCoin)/Number(s.baseMineral),coin=Number.isInteger(raw)?raw:0,valid=amount>0&&Number.isInteger(raw)&&coin%1000===0&&coin<=mineralExchangeState.remainingCoin;if(preview){preview.textContent=coin>0?`${coin.toLocaleString()}코인`:'0코인';preview.classList.toggle('invalid',amount>0&&!valid)}if(btn)btn.disabled=!valid;}
function renderMineralRequests(rows){const box=document.getElementById('mineralMyRequests');if(!box)return;const labels={PENDING:'승인 대기',APPROVED:'승인 완료',REJECTED:'거절'};box.innerHTML=rows.length?rows.map(r=>`<article class="mineral-history-row status-${String(r.status).toLowerCase()}"><div><b>${Number(r.coin_amount).toLocaleString()}코인</b><span>${Number(r.mineral_amount).toLocaleString()} 미네랄 · ${escapeHtml(r.wago_nickname)}</span><small>${new Date(String(r.created_at).replace(' ','T')+'Z').toLocaleString('ko-KR')}</small></div><em>${labels[r.status]||escapeHtml(r.status)}</em>${r.reject_reason?`<p>${escapeHtml(r.reject_reason)}</p>`:''}</article>`).join(''):'<div class="empty-recent">아직 교환 신청 내역이 없습니다.</div>';}
async function submitMineralExchange(){const btn=document.getElementById('mineralSubmit'),wagoNickname=document.getElementById('wagoNickname')?.value.trim(),mineralAmount=Number(document.getElementById('mineralAmount')?.value||0),proofText=document.getElementById('mineralProof')?.value.trim();if(!wagoNickname)return alert('PLAY DK 닉네임을 입력하세요.');if(!proofText)return alert('기부 완료 내용을 입력하세요.');btn.disabled=true;try{const d=await apiRequest('mineral-exchange/request',{method:'POST',body:JSON.stringify({wagoNickname,mineralAmount,proofText})});alert(`${Number(d.coinAmount).toLocaleString()}코인 교환 신청이 접수되었습니다.\n관리자 확인 후 지급됩니다.`);renderShell('mineral')}catch(e){alert(e.message);updateMineralPreview()}}

/* V1191: 차원의 균열 원정 */
let riftState={data:null,loading:false,difficulty:1};
window.addEventListener('cnine:character-power-changed',event=>{
  const bonuses=event.detail?.bonuses;if(!bonuses)return;
  battleState.characterBonus=bonuses;pvpState.characterBonus=bonuses;raidState.characterBonus=bonuses;
  if(riftState.data)riftState.data.characterBonus=bonuses;
  if(document.getElementById('battleDeckPower'))renderBattleBuilder();
  if(pvpState.tab==='deck'&&document.getElementById('pvpContent'))renderPvpDeckTab(document.getElementById('pvpContent'));
  if(document.getElementById('pveRiftView')&&!document.getElementById('pveRiftView').hidden&&riftState.data)renderRiftView(riftState.data);
});
function riftWeeklyResetText(weekKey){const start=String(weekKey||'').match(/^\d{4}-\d{2}-\d{2}$/)?new Date(`${weekKey}T00:00:00+09:00`):null;if(!start||!Number.isFinite(start.getTime()))return '-';const reset=new Date(start.getTime()+7*24*60*60*1000),diff=Math.max(0,reset.getTime()-Date.now()),days=Math.floor(diff/86400000),hours=Math.floor((diff%86400000)/3600000),mins=Math.floor((diff%3600000)/60000);if(days>0)return `${days}일 ${hours}시간`;if(hours>0)return `${hours}시간 ${mins}분`;return `${Math.max(1,mins)}분`}
function riftWeeklyStatusStrip(data){const weekly=data?.weekly||{},run=data?.run||null,limit=Math.max(1,Number(weekly.rewardLimit||data?.settings?.weeklyRewardLimit||3)),used=Math.max(0,Number(weekly.rewardCount||0)),remain=Math.max(0,limit-used),highest=Math.max(0,Number(weekly.highestDifficulty||0)),rewardOk=run?(run.rewardEligible!==false):remain>0,rewardTitle=run?(rewardOk?'이번 원정 보상 지급 대상':'이번 원정 기록 도전'):(rewardOk?'이번 원정 보상 지급 대상':'주간 보상 소진 · 기록 도전'),rewardDesc=run?(rewardOk?'현재 진행 중인 원정은 주간 보상 횟수에 포함됩니다.':'보상은 지급되지 않고 최고 기록만 반영됩니다.'):(rewardOk?'이번 주 남은 횟수 안에서 원정 보상을 받을 수 있습니다.':'이번 주 보상 횟수를 모두 사용했습니다.'),rewardClass=rewardOk?'eligible':'exhausted';return `<section class="rift-weekly-status-strip ${rewardClass}"><div class="rift-status-summary"><div class="rift-status-kicker">WEEKLY RIFT STATUS</div><h3>주간 원정 보상 현황</h3><p>이번 주 수령 횟수와 남은 보상, 현재 원정의 지급 여부를 빠르게 확인하세요.</p></div><div class="rift-status-cards"><article class="rift-status-card primary"><small>주간 보상</small><b>${used} / ${limit}회</b><span>이번 주 수령한 원정 보상 횟수</span></article><article class="rift-status-card"><small>남은 보상</small><b>${remain}회</b><span>${remain>0?'아직 보상을 받을 수 있습니다.':'보상은 모두 소진되었습니다.'}</span></article><article class="rift-status-card state ${rewardClass}"><small>이번 원정 상태</small><b>${rewardTitle}</b><span>${rewardDesc}</span></article><article class="rift-status-card"><small>최고 난이도</small><b>${highest}단계</b><span>이번 주 최고 클리어 기록</span></article><article class="rift-status-card"><small>주간 초기화</small><b>${riftWeeklyResetText(data?.weekKey||weekly.weekKey)}</b><span>다음 주 월요일 00:00 초기화</span></article></div></section>`}
function riftRequestId(prefix='rift'){return `${prefix}-${crypto.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`}`}
function riftDifficultyMonsterPowerBonus(difficulty){return ({5:30,6:50,7:75,8:105,9:140,10:180})[Math.max(1,Math.floor(Number(difficulty)||1))]||0}
function riftStatusLabel(status){return ({ACTIVE:'원정 진행 중',COMPLETED_PENDING:'최종 보스 격파',FAILED:'원정 실패',CLAIMED:'보상 수령 완료'})[status]||status}
function riftTypeMeta(type){return ({BATTLE:{icon:'⚔',label:'일반 전투'},ELITE:{icon:'◆',label:'정예 전투'},REST:{icon:'♥',label:'회복 지점'},EVENT:{icon:'✦',label:'균열 사건'},RISK:{icon:'◇',label:'위험한 제안'},BOSS:{icon:'♛',label:'중간 보스'},FINAL_BOSS:{icon:'♛',label:'최종 보스'}})[type]||{icon:'✦',label:type}}
function riftCardModel(apiCard){const local=cards.find(c=>String(c.id)===String(apiCard?.id));return local||{id:String(apiCard?.id||''),title:apiCard?.title||'원정 카드',name:'',grade:apiCard?.rarity||'C',rarity:apiCard?.rarity||'C',image:apiCard?.image||'',focusX:Number(apiCard?.focusX||50),focusY:Number(apiCard?.focusY||50),powerType:apiCard?.powerType||''}}
function riftDeckCardHtml(apiCard){const card=riftCardModel(apiCard),hp=Math.max(0,Math.min(100,Number(apiCard?.hp??100))),power=Number(apiCard?.power||0);return `<article class="rift-deck-card ${hp<=0?'ko':hp<=25?'danger':''}"><div class="rift-card-frame">${cardHtml(card,true,'small rift-card-display',loadUser())}<span class="rift-card-hp-number">${Math.ceil(hp)}%</span></div><div class="rift-card-life"><i style="width:${hp}%"></i></div><div class="rift-card-stat"><b>${escapeHtml(card.grade||card.rarity||'C')}</b><span>${hp<=0?'전투 불능':`HP ${Math.ceil(hp)}`}</span><strong>${power.toLocaleString()}</strong></div></article>`}
function riftRewardHtml(stash={},bonusPercent=0){const bonus=Math.max(0,Number(bonusPercent||0)),multiplier=1+bonus/100,coin=Math.floor(Number(stash.coin||0)*multiplier),shards=Math.floor(Number(stash.shards||0)*multiplier),crystals=Math.floor(Number(stash.crystals||0)*multiplier);return `<div class="rift-reward-wrap">${bonus>0?`<div class="rift-clear-bonus"><span>⚔ 전투 승리 보너스</span><b>최종 보상 +${bonus}%</b></div>`:''}<div class="rift-stash"><article><i>◈</i><span><small>${bonus>0?'예상 최종 코인':'누적 코인'}</small><b>${coin.toLocaleString()}</b></span></article><article><i>◆</i><span><small>${bonus>0?'예상 카드 조각':'카드 조각'}</small><b>${shards.toLocaleString()}</b></span></article><article><i>✦</i><span><small>${bonus>0?'예상 마법 결정':'마법 결정'}</small><b>${crystals.toLocaleString()}</b></span></article></div></div>`}
function riftBuffChipHtml(buff){return `<span class="rift-buff-chip"><i>${escapeHtml(buff.icon||'✦')}</i><b>${escapeHtml(buff.name||'강화')}</b></span>`}
function riftBuffPreview(key){return ({VANGUARD_SUPPORT:{key:'VANGUARD_SUPPORT',icon:'⚔',name:'선봉 지원',description:'출정 즉시 원정 전투력이 15% 증가합니다.'},EMERGENCY_BARRIER:{key:'EMERGENCY_BARRIER',icon:'◆',name:'응급 방벽',description:'출정 즉시 받는 피해가 20% 감소합니다.'},LIFE_SEED:{key:'LIFE_SEED',icon:'♥',name:'생명 씨앗',description:'전투 승리 후 생존 카드 체력을 10 회복합니다.'},ATTACK_CORE:{key:'ATTACK_CORE',icon:'⚔',name:'공격 코어',description:'원정 전투력이 25% 증가합니다.'},BARRIER_FIELD:{key:'BARRIER_FIELD',icon:'◆',name:'방벽 전개',description:'받는 피해가 35% 감소합니다.'},VELOCITY_LINK:{key:'VELOCITY_LINK',icon:'↯',name:'속도 연계',description:'전투력 18% 증가 · 정예전 추가 15% 증가'},LIFE_PULSE:{key:'LIFE_PULSE',icon:'♥',name:'생명 파동',description:'승리할 때마다 카드 체력을 15 회복합니다.'},BOSS_HUNTER:{key:'BOSS_HUNTER',icon:'♛',name:'보스 사냥꾼',description:'보스 전투력이 40% 증가합니다.'},SECOND_WIND:{key:'SECOND_WIND',icon:'✦',name:'두 번째 숨결',description:'전투 불능 카드 1장을 체력 40으로 부활시킵니다.'},CRYSTAL_GREED:{key:'CRYSTAL_GREED',icon:'◇',name:'마법 결정 탐욕',description:'마법 결정 +50% · 받는 피해 +5%'}})[key]||{key,icon:'✦',name:key,description:''}}
function riftMapHtml(run){const max=Number(run.maxStages||7),history=Array.isArray(run.history)?run.history:[];return `<div class="rift-stage-map">${Array.from({length:max},(_,stage)=>{const entries=history.filter(x=>Number(x.stage)===stage),entry=entries.slice(-1)[0]||null,current=Number(run.stage)===stage&&run.status==='ACTIVE',done=stage<Number(run.stage)||Boolean(entry&&(entry.result==='WIN'||entry.result==='RESOLVED')),boss=stage===3||stage===6,row=stage%2===0?'top':'bottom';const meta=entry?riftTypeMeta(entry.type):boss?{icon:'♛',label:stage===6?'최종 보스':'중간 보스'}:{icon:'✦',label:'미개방 구역'};const stateClass=entry?(entry.result==='LOSE'?'lost':'cleared'):(current?'current':'locked');const sub=entry?(entry.result==='WIN'?'전투 승리':entry.result==='LOSE'?'전투 패배':'선택 완료'):(current?'진행 중':'대기');return `<div class="rift-stage-col ${row} ${done?'done':''} ${current?'current':''}"><i class="rift-stage-connector"></i><div class="rift-stage-node ${stateClass} ${boss?'boss':''}"><span class="rift-stage-badge">${stage+1}</span><div class="rift-stage-icon">${meta.icon}</div><b>${escapeHtml(entry?.name||meta.label)}</b><small>${escapeHtml(sub)}</small></div></div>`}).join('')}</div>`}
function riftChoiceHtml(node){const m=riftTypeMeta(node.type),battle=['BATTLE','ELITE','BOSS','FINAL_BOSS'].includes(node.type),reward=node.rewardPreview||{},clearBonus=node.type==='BATTLE'?10:node.type==='ELITE'?20:0;return `<button type="button" class="rift-choice type-${String(node.type).toLowerCase()}" data-rift-node="${escapeHtml(node.id)}"><div class="rift-choice-visual">${node.image?`<img src="${escapeHtml(node.image)}" alt="">`:`<span>${m.icon}</span>`}<em>${m.label}</em></div><div class="rift-choice-copy"><small>STAGE ${Number(node.stage||0)+1}</small><h3>${escapeHtml(node.name||m.label)}</h3><p>${escapeHtml(node.description||(battle?'저장된 원정 덱으로 전투를 진행합니다.':'선택 즉시 효과가 적용됩니다.'))}</p>${clearBonus>0?`<div class="rift-choice-clear-bonus"><span>⚔ 승리 보너스</span><b>최종 보상 +${clearBonus}%</b></div>`:''}${battle?`<div class="rift-choice-rewards"><span>전투력 <b>${Number(node.battlePower||0).toLocaleString()}</b></span><span>코인 <b>+${Number(reward.coin||0).toLocaleString()}</b></span><span>조각 <b>+${Number(reward.shards||0).toLocaleString()}</b></span><span>마법 결정 <b>+${Number(reward.crystals||0).toLocaleString()}</b></span></div>`:''}<strong>${battle?'전투 준비':'선택하기'} <i>›</i></strong></div></button>`}
function renderRiftStart(root,data){const ids=(data.savedDeck||battleState.deck||[]).map(String),deck=ids.map(id=>cards.find(c=>String(c.id)===id)).filter(Boolean),weekly=data.weekly||{},max=Number(data.settings?.maxDifficulty||10),cardPower=deck.reduce((sum,card)=>sum+battleCardPower(card,loadUser(),battleState.config),0),bonus=data.characterBonus||battleState.characterBonus||{},totalPower=cardPower+Number(bonus.pve||0);root.innerHTML=`${riftWeeklyStatusStrip(data)}<section class="rift-landing"><div class="rift-space-bg"><i></i><i></i><i></i></div><div class="rift-landing-copy"><p class="eyebrow">DIMENSIONAL RIFT EXPEDITION</p><h2>차원의 균열 원정</h2><p>갈림길을 선택하고, 전투마다 원정 전용 강화를 획득해 최종 보스를 격파하세요.<br>카드 체력과 강화 효과는 원정이 끝날 때까지 유지됩니다.</p></div><div class="rift-core-orb"><span></span><b>RIFT</b><small>WEEK ${escapeHtml(String(data.weekKey||''))}</small></div></section><section class="rift-start-grid"><div class="rift-start-panel"><div class="rift-section-head"><div><p class="eyebrow">EXPEDITION DIFFICULTY</p><h3>원정 난이도 선택</h3><small>난이도가 높을수록 적 전투력과 최종 보상이 증가합니다.</small></div></div><div class="rift-difficulty-grid">${Array.from({length:max},(_,i)=>i+1).map(n=>`<button type="button" data-rift-difficulty="${n}" class="${riftState.difficulty===n?'active':''}"><small>DIFFICULTY</small><b>${n}</b><span>${n===1?'입문':n<=3?'탐색':n<=6?'심층':n<=9?'극한':'붕괴'}</span>${riftDifficultyMonsterPowerBonus(n)>0?`<em>적 전투력 +${riftDifficultyMonsterPowerBonus(n)}%</em>`:''}</button>`).join('')}</div><div class="rift-start-actions"><button type="button" class="btn rift-start-button" id="riftStartRun" ${deck.length!==5?'disabled':''}>✦ ${riftState.difficulty}단계 원정 시작</button><small>${deck.length===5?'현재 저장된 PvE 덱 5장이 원정에 고정됩니다.':'먼저 PvE 덱 편성에서 카드 5장을 저장하세요.'}</small></div></div><aside class="rift-deck-preview"><div class="rift-section-head"><div><p class="eyebrow">LOCKED EXPEDITION DECK</p><h3>원정 출전 덱</h3></div><b>${deck.length} / 5</b></div><div class="content-power-summary rift-power-summary"><small>원정 시작 전투력</small><b>${totalPower.toLocaleString()}</b><span>카드 ${cardPower.toLocaleString()} <i>+</i> 장비·칭호 ${Number(bonus.pve||0).toLocaleString()}</span></div><div class="rift-start-deck">${deck.map(c=>`<div>${cardHtml(c,true,'small rift-start-card',loadUser())}</div>`).join('')||'<div class="rift-empty">저장된 PvE 덱이 없습니다.</div>'}</div><div class="rift-rule-list"><span><i>1</i> 원정 시작 후 덱 변경 불가</span><span><i>2</i> 카드 체력은 구역 사이에 유지</span><span><i>3</i> 출정 강화 1개 선택 후 매 전투 강화</span><span><i>4</i> 주간 보상 3회 이후 기록 도전</span><span><i>5</i> PvE 덱 궁극기 발동 규칙 적용</span></div></aside></section>`;root.querySelectorAll('[data-rift-difficulty]').forEach(b=>b.onclick=()=>{riftState.difficulty=Number(b.dataset.riftDifficulty);renderRiftView(data)});root.querySelector('#riftStartRun')?.addEventListener('click',startRiftRun)}
function renderRiftRun(root,data){const run=data.run,buffs=run.buffs||[],active=run.activeNode,pending=run.pendingBuffChoices||[],failed=run.status==='FAILED',completed=run.status==='COMPLETED_PENDING';root.innerHTML=`${riftWeeklyStatusStrip(data)}<section class="rift-run-hero"><div><p class="eyebrow">DIMENSIONAL RIFT · DIFFICULTY ${run.difficulty}</p><h2>${riftStatusLabel(run.status)}</h2><p>${completed?'최종 보스를 격파했습니다. 누적한 원정 보상을 확정하세요.':failed?'원정 덱이 전투 불능 상태가 되었습니다. 새로운 원정을 준비하세요.':'현재 경로를 선택해 차원의 심층부로 진입하세요.'}</p></div><div class="rift-run-summary"><span><small>진행 구역</small><b>${Math.min(Number(run.stage||0)+1,Number(run.maxStages||7))} / ${Number(run.maxStages||7)}</b></span><span><small>난이도</small><b>${run.difficulty}</b></span><span class="${run.rewardEligible?'eligible':'practice'}"><small>보상 상태</small><b>${run.rewardEligible?'획득 가능':'기록 도전'}</b></span><span class="rift-bonus-summary"><small>전투 보너스</small><b>+${Number(run.battleRewardBonusPercent||0)}%</b></span>${Number(run.monsterPowerBonusPercent||0)>0?`<span class="rift-danger-summary"><small>적 전투력 보정</small><b>+${Number(run.monsterPowerBonusPercent)}%</b></span>`:''}</div></section><section class="rift-map-panel"><div class="rift-section-head"><div><p class="eyebrow">EXPEDITION ROUTE</p><h3>균열 경로</h3></div>${completed?'':'<button type="button" class="rift-abandon" id="riftAbandon">원정 포기</button>'}</div>${riftMapHtml(run)}</section><section class="rift-run-layout"><main class="rift-main-panel">${completed?`<div class="rift-complete-panel"><span class="rift-complete-emblem">♛</span><small>RIFT CONQUERED</small><h3>최종 균열 봉쇄 완료</h3><p>${run.rewardEligible?'이번 주 원정 보상을 수령할 수 있습니다.':'주간 보상 횟수를 모두 사용해 최고 기록만 반영됩니다.'}</p>${riftRewardHtml(run.stash,run.battleRewardBonusPercent)}<button type="button" class="btn rift-claim-button" id="riftClaim">${run.rewardEligible?'원정 보상 수령':'기록 확정'}</button></div>`:failed?`<div class="rift-failed-panel"><span>☠</span><small>EXPEDITION FAILED</small><h3>원정대 전투 불능</h3><p>진행 중 확보한 임시 보상은 소멸합니다.</p><button type="button" class="btn" id="riftNewRun">새 원정 준비</button></div>`:pending.length?`<div class="rift-buff-select${run.initialBuffPending?' starter':''}"><div class="rift-section-head"><div><p class="eyebrow">${run.initialBuffPending?'EXPEDITION PREPARATION':'RIFT EVOLUTION'}</p><h3>${run.initialBuffPending?'출정 강화 선택':'원정 강화 선택'}</h3><small>${run.initialBuffPending?(Number(run.difficulty||1)===1?'첫 경로 전에 지원 효과를 선택하세요. 1단계는 첫 패배 피해가 절반으로 감소합니다.':'첫 경로에 진입하기 전에 원정 지원 효과 1개를 선택하세요.'):'이번 원정이 끝날 때까지 유지되는 효과입니다.'}</small></div></div><div class="rift-buff-choice-grid">${pending.map(key=>{const buff=riftBuffPreview(key);return `<button type="button" data-rift-buff="${key}"><i>${buff.icon}</i><small>${run.initialBuffPending?'STARTING SUPPORT':'EXPEDITION BUFF'}</small><h4>${escapeHtml(buff.name)}</h4><p>${escapeHtml(buff.description)}</p><strong>선택하기</strong></button>`}).join('')}</div></div>`:active?`<div class="rift-encounter type-${String(active.type).toLowerCase()}"><div class="rift-encounter-visual">${active.image?`<img src="${escapeHtml(active.image)}" alt="">`:'<span>♛</span>'}<div><small>${riftTypeMeta(active.type).label}</small><h3>${escapeHtml(active.name)}</h3><p>요구 전투력 ${Number(active.battlePower||0).toLocaleString()}</p>${Number(run.monsterPowerBonusPercent||0)>0?`<span class="rift-monster-power-boost">▲ 고난도 전투력 +${Number(run.monsterPowerBonusPercent)}%</span>`:''}${Number(run.monsterUltimateDefensePercent||0)>0?`<span class="rift-monster-ultimate-resist">◆ 궁극기 내성 ${Number(run.monsterUltimateDefensePercent)}%</span>`:''}</div></div><div class="rift-power-match"><span><small>현재 생존 전투력</small><b>${Number(run.cards.reduce((s,c)=>s+Number(c.power||0)*Number(c.hp||0)/100,0)).toLocaleString()}</b></span><i>VS</i><span><small>균열 전투력</small><b>${Number(active.battlePower||0).toLocaleString()}</b></span></div><button type="button" class="btn rift-fight-button" id="riftFight">⚔ 균열 전투 시작</button></div>`:`<div class="rift-choice-section"><div class="rift-section-head"><div><p class="eyebrow">CHOOSE YOUR PATH</p><h3>${Number(run.stage||0)+1}구역 경로 선택</h3><small>선택한 경로는 되돌릴 수 없습니다.</small></div></div><div class="rift-choice-grid">${(run.currentChoices||[]).map(riftChoiceHtml).join('')||'<div class="rift-empty">다음 경로를 생성하는 중입니다.</div>'}</div></div>`}</main><aside class="rift-side-panel"><div class="rift-section-head"><div><p class="eyebrow">EXPEDITION PARTY</p><h3>원정대 생존 현황</h3></div></div><div class="rift-deck-status">${(run.cards||[]).map(riftDeckCardHtml).join('')}</div><div class="rift-side-divider"></div><div class="rift-section-head compact"><div><p class="eyebrow">ACTIVE BUFFS</p><h3>원정 강화</h3></div><b>${buffs.length}</b></div><div class="rift-buff-list">${buffs.map(riftBuffChipHtml).join('')||'<span class="rift-no-buff">아직 획득한 강화가 없습니다.</span>'}</div>${riftRewardHtml(run.stash,run.battleRewardBonusPercent)}</aside></section>`;root.querySelectorAll('[data-rift-node]').forEach(b=>b.onclick=()=>selectRiftNode(b.dataset.riftNode,b));root.querySelectorAll('[data-rift-buff]').forEach(b=>{b.dataset.riftRunId=String(run.runId||'');b.onclick=()=>chooseRiftBuff(b.dataset.riftBuff,b,b.dataset.riftRunId)});root.querySelector('#riftFight')?.addEventListener('click',fightRift);root.querySelector('#riftClaim')?.addEventListener('click',claimRiftReward);const abandonButton=root.querySelector('#riftAbandon');if(abandonButton){abandonButton.dataset.riftRunId=String(run.runId||'');abandonButton.addEventListener('click',()=>abandonRift(false,abandonButton.dataset.riftRunId,abandonButton))}root.querySelector('#riftNewRun')?.addEventListener('click',async()=>{await abandonRift(true,String(run.runId||''));await loadRiftView()})}
function renderRiftView(data=riftState.data){const root=document.getElementById('pveRiftView');if(!root)return;riftState.data=data;if(!data){root.innerHTML='<div class="rift-loading"><i></i><b>차원의 균열을 확인하는 중...</b></div>';return}if(data.run)renderRiftRun(root,data);else renderRiftStart(root,data)}
async function loadRiftView(){const root=document.getElementById('pveRiftView');if(!root||riftState.loading)return;riftState.loading=true;root.innerHTML='<div class="rift-loading"><i></i><b>차원의 균열을 확인하는 중...</b><span>주간 원정 기록과 진행 상태를 불러옵니다.</span></div>';try{const data=await apiRequest('rift/status');riftState.data=data;renderRiftView(data)}catch(e){root.innerHTML=`<div class="rift-error"><b>균열 정보를 불러오지 못했습니다.</b><span>${escapeHtml(e.message)}</span><button type="button" id="riftRetry">다시 시도</button></div>`;root.querySelector('#riftRetry')?.addEventListener('click',loadRiftView)}finally{riftState.loading=false}}
async function startRiftRun(){const button=document.getElementById('riftStartRun');if(button)button.disabled=true;try{const d=await apiRequest('rift/start',{method:'POST',body:JSON.stringify({difficulty:riftState.difficulty})});riftState.data={...(riftState.data||{}),...d};renderRiftView(riftState.data)}catch(e){alert(e.message);if(button)button.disabled=false}}
async function selectRiftNode(nodeId,button){if(button)button.disabled=true;try{const d=await apiRequest('rift/select',{method:'POST',body:JSON.stringify({runId:riftState.data.run.runId,nodeId,requestId:riftRequestId('rift-select')})});riftState.data.run=d.run;renderRiftView(riftState.data)}catch(e){alert(e.message);if(button)button.disabled=false}}
function riftAlivePower(run){return Number((run.cards||[]).reduce((sum,card)=>sum+(Number(card.power||0)*(Math.max(0,Number(card.hp||0))/100)),0).toFixed(0))}
function riftBattleModal(run,node){const modal=document.getElementById('modal');const alive=(run.cards||[]).filter(c=>Number(c.hp||0)>0).map(riftCardModel);const previewPower=riftAlivePower(run)+Number(riftState.data?.characterBonus?.pve||0);modal.className='modal show battle-modal rift-linked-battle-modal';modal.innerHTML=`<div class="modal-panel battle-stage intro rift-linked-stage"><div class="battle-backdrop"></div><div class="battle-fx-layer"></div><div class="battle-topline"><span>DIMENSIONAL RIFT BATTLE</span><b id="battlePhase">ENCOUNTER</b></div><div class="battle-hud"><div class="battle-hp battle-hp-team"><div class="battle-hp-head"><b>RIFT PARTY</b><span data-hp-text="team">100 / 100 · 100%</span></div><div class="battle-hp-track"><u data-hp-trail="team"></u><i data-hp-fill="team"></i><em>K.O.</em></div><small>전투력 ${previewPower.toLocaleString()}</small></div><div class="battle-hp battle-hp-enemy"><div class="battle-hp-head"><b>${escapeHtml(node.name||'균열 적')}</b><span data-hp-text="enemy">100 / 100 · 100%</span></div><div class="battle-hp-track"><u data-hp-trail="enemy"></u><i data-hp-fill="enemy"></i><em>K.O.</em></div><small>전투력 ${Number(node.battlePower||0).toLocaleString()}</small></div></div><div class="battle-arena"><div class="battle-side player-side"><div class="battle-team">${alive.map((c,i)=>battleFighterHtml(c,i)).join('')}</div><small>RIFT EXPEDITION</small></div><div class="battle-center"><strong class="battle-vs-mark">VS</strong><span id="battleCountdown"></span></div><div class="battle-side enemy-side"><div class="battle-enemy-card ${(node.type==='BOSS'||node.type==='FINAL_BOSS')?'boss':''}"><div class="enemy-card-badge">${node.type==='FINAL_BOSS'?'FINAL BOSS':node.type==='BOSS'?'BOSS':'RIFT'}</div><div class="battle-enemy-visual">${node.image?`<img src="${escapeHtml(node.image)}">`:'<div class="monster-placeholder">✦</div>'}</div><div class="battle-enemy-title">${escapeHtml(node.name||'균열 적')}</div><div class="enemy-card-power">POWER ${Number(node.battlePower||0).toLocaleString()}</div></div></div></div><div class="battle-impact"><i></i><i></i><i></i></div><div id="battleMessage" class="battle-message"><span>균열 전투 준비 중...</span></div></div>`;ensureBattleSoundButton(modal.querySelector('.battle-stage'));return modal}
async function fightRift(){const run=riftState.data.run,node=run.activeNode;if(!node)return;const button=document.getElementById('riftFight');if(button)button.disabled=true;const modal=riftBattleModal(run,node),stage=modal.querySelector('.battle-stage'),phase=modal.querySelector('#battlePhase'),count=modal.querySelector('#battleCountdown'),msg=modal.querySelector('#battleMessage');let deckCards=(run.cards||[]).filter(c=>Number(c.hp||0)>0).map(riftCardModel);try{battleTone(90,.18,'sawtooth',.035);await battleSleep(420);stage.classList.add('cards-enter');phase.textContent='TEAM DEPLOY';await battleSleep(760);stage.classList.add('enemy-enter');phase.textContent=(node.type==='BOSS'||node.type==='FINAL_BOSS')?'BOSS APPEARS':'RIFT ENCOUNTER';battleTone((node.type==='BOSS'||node.type==='FINAL_BOSS')?52:105,.34,'square',.055);if(navigator.vibrate)navigator.vibrate((node.type==='BOSS'||node.type==='FINAL_BOSS')?[100,50,150]:70);await battleSleep(840);count.textContent='READY';stage.classList.add('ready');await battleSleep(520);count.textContent='FIGHT';battleTone(440,.18,'square',.075);stage.classList.add('fight');await battleSleep(420);count.textContent='';const d=await apiRequest('rift/fight',{method:'POST',body:JSON.stringify({runId:run.runId,requestId:riftRequestId('rift-fight')})});const teamPowerLabel=stage.querySelector('.battle-hp-team small');if(teamPowerLabel)teamPowerLabel.textContent=`전투력 ${Number(d.playerPower||riftAlivePower(run)).toLocaleString()}`;let enemyHp=100,teamHp=100;const win=d.result==='WIN';let ultimateFinished=false;if(d.activatedUltimate){phase.textContent='ULTIMATE READY';await playBattleUltimate(stage,d.activatedUltimate,d.bonusDamage);const ultimateRawDamage=Math.max(0,Number(d.ultimateRawDamage||d.ultimateDamage||d.bonusDamage||0)),ultimateDefensePercent=Math.max(0,Number(d.ultimateDefensePercent||0)),ultimateDamage=Math.max(0,Number(d.ultimateDamage??d.bonusDamage??0)),ultimateHpPercent=Number(d.monsterPower||0)>0?Math.min(100,ultimateDamage/Number(d.monsterPower)*100):0;if(ultimateDamage>0){enemyHp=Math.max(0,enemyHp-ultimateHpPercent);battleSetHp(stage,'enemy',enemyHp);stage.classList.remove('member-strike','member-skill');void stage.offsetWidth;stage.classList.add('member-skill');battleBurst(stage,'73%','43%',42);battleDamage(stage,`-${Math.floor(ultimateDamage).toLocaleString()}`,'enemy',true);phase.textContent=`ULTIMATE HIT · ${Math.floor(ultimateDamage).toLocaleString()}${ultimateDefensePercent>0?` · 내성 ${ultimateDefensePercent}%`:''}${d.ultimateSourceCard?.title?` · ${d.ultimateSourceCard.title}`:''}`;battleTone(680,.32,'sawtooth',.09);if(navigator.vibrate)navigator.vibrate([80,35,140]);await battleSleep(850);if(enemyHp<=0&&win){ultimateFinished=true;phase.textContent='ULTIMATE FINISH';}}if(!ultimateFinished){phase.textContent='RIFT BATTLE RESUME';await battleSleep(250)}}if(!ultimateFinished){const hits=deckCards.length?deckCards.length:3;for(let i=0;i<hits;i++){const fighter=deckCards[Math.min(i,deckCards.length-1)]||deckCards[0];battleActivateCard(stage,Math.min(i,Math.max(0,deckCards.length-1)),fighter?.grade||'R');phase.textContent=`${fighter?.grade||'RIFT'} MEMBER STRIKE`;stage.classList.remove('member-strike','member-skill','monster-heavy-attack');void stage.offsetWidth;stage.classList.add((fighter&&gradeOrder[fighter.grade]>=gradeOrder.UR)?'member-skill':'member-strike');const dmg=win?(i===hits-1?Math.max(28,enemyHp):Math.max(12,Math.round(100/hits)+(i%2?3:0))):(i===0?18:12);enemyHp=Math.max(win&&i<hits-1?8:0,enemyHp-dmg);battleSetHp(stage,'enemy',enemyHp);battleBurst(stage,'73%','43%',22);battleDamage(stage,`-${Math.max(100,Math.round(Number(d.monsterPower||0)*dmg/100)).toLocaleString()}`,'enemy',i===hits-1);battleTone(190+i*24,.1,'square',.05);await battleSleep(520);if(enemyHp<=0&&win)break;if((i===1||(!win&&i===hits-1))&&teamHp>0){stage.classList.remove('member-strike','member-skill');stage.classList.add('monster-heavy-attack');phase.textContent=(node.type==='BOSS'||node.type==='FINAL_BOSS')?'BOSS COUNTER':'RIFT COUNTER';const hit=win?18:Math.max(26,Number(d.damage||0)/2);teamHp=Math.max(win?18:0,teamHp-hit);battleSetHp(stage,'team',teamHp);battleBurst(stage,'28%','43%',24);battleDamage(stage,`-${Math.max(100,Math.round(Number(d.playerPower||0)*hit/100)).toLocaleString()}`,'player',(node.type==='BOSS'||node.type==='FINAL_BOSS'));battleTone(78,.18,'sawtooth',.07);await battleSleep(620);stage.classList.remove('monster-heavy-attack');}}}
if(win){phase.textContent='RIFT CLEAR';stage.classList.add('final-strike-v863');battleSetHp(stage,'enemy',0);battleBurst(stage,'74%','43%',48);battleDamage(stage,'FINISH!','enemy',true);battleTone(620,.32,'sawtooth',.09);await battleSleep(920);stage.classList.add('battle-win-v863');battleSfx('victory');msg.innerHTML=`<strong>VICTORY</strong><span>내 전투력 ${Number(d.playerPower||0).toLocaleString()}${Number(d.ultimateDamage||0)>0?` + 궁극기 ${Number(d.ultimateDamage).toLocaleString()}`:''} VS 적 전투력 ${Number(d.monsterPower||0).toLocaleString()}</span>${Number(d.ultimateDefensePercent||0)>0&&Number(d.ultimateRawDamage||0)>0?`<div class="rift-ultimate-defense-result"><strong>◆ 몬스터 궁극기 내성 ${Number(d.ultimateDefensePercent)}%</strong><span>궁극기 원본 ${Number(d.ultimateRawDamage).toLocaleString()} → 적용 ${Number(d.ultimateDamage||0).toLocaleString()}</span></div>`:''}<div class="battle-reward-pop"><small>RIFT RESULT</small><b>체력 피해 ${Number(d.damage||0)}</b>${d.revivedCardId?'<div class="battle-magic-drop"><strong>✦ 두 번째 숨결 발동</strong><span>전투 불능 카드가 체력 40으로 복귀했습니다.</span></div>':''}</div><em>계속하기를 눌러 다음 진행으로 이동하세요.</em><button type="button" id="riftBattleContinue" class="battle-continue-cta">계속하기</button>`;}else{phase.textContent='RIFT DEFEAT';stage.classList.add('final-fail-v863');battleSetHp(stage,'team',0);battleBurst(stage,'26%','43%',42);battleDamage(stage,'K.O.','player',true);battleTone(48,.38,'square',.09);await battleSleep(920);stage.classList.add('battle-lose-v863');battleSfx('defeat');msg.innerHTML=`<strong>DEFEAT</strong><span>내 전투력 ${Number(d.playerPower||0).toLocaleString()}${Number(d.ultimateDamage||0)>0?` + 궁극기 ${Number(d.ultimateDamage).toLocaleString()}`:''} VS 적 전투력 ${Number(d.monsterPower||0).toLocaleString()}</span>${Number(d.ultimateDefensePercent||0)>0&&Number(d.ultimateRawDamage||0)>0?`<div class="rift-ultimate-defense-result"><strong>◆ 몬스터 궁극기 내성 ${Number(d.ultimateDefensePercent)}%</strong><span>궁극기 원본 ${Number(d.ultimateRawDamage).toLocaleString()} → 적용 ${Number(d.ultimateDamage||0).toLocaleString()}</span></div>`:''}<div class="battle-defeat-tip">이번 구역에서 체력 피해 ${Number(d.damage||0)}를 받았습니다.${d.noviceProtectionTriggered?'<br><strong>초심자 보호 발동 · 첫 패배 피해 50% 감소</strong>':''}</div><em>계속하기를 눌러 원정 현황으로 돌아갑니다.</em><button type="button" id="riftBattleContinue" class="battle-continue-cta">계속하기</button>`;}riftState.data.run=d.run;if(d.equipmentReward&&window.showEquipmentDropReward){try{await window.showEquipmentDropReward(d.equipmentReward)}catch(equipmentFxError){console.warn('균열 장비 획득 연출을 표시하지 못했습니다.',equipmentFxError)}}modal.querySelector('#riftBattleContinue').onclick=()=>{modal.className='modal';modal.innerHTML='';renderRiftView(riftState.data)}}catch(e){modal.className='modal';modal.innerHTML='';alert(e.message);if(button)button.disabled=false}}
async function chooseRiftBuff(buffKey,button,capturedRunId=''){if(button?.dataset.riftSubmitting==='1')return;if(button){button.dataset.riftSubmitting='1';button.disabled=true}const runId=String(capturedRunId||button?.dataset.riftRunId||riftState.data?.run?.runId||'');if(!runId){if(button){button.dataset.riftSubmitting='0';button.disabled=false}await loadRiftView();alert('원정 진행 상태를 다시 불러왔습니다. 강화 선택을 다시 시도해주세요.');return}try{const currentData=riftState.data||{},d=await apiRequest('rift/buff',{method:'POST',body:JSON.stringify({runId,buffKey,requestId:riftRequestId('rift-buff')})});if(!d?.run)throw new Error('강화 적용 후 원정 상태를 확인할 수 없습니다.');riftState.data={...currentData,run:d.run};renderRiftView(riftState.data)}catch(e){alert(e.message);if(button?.isConnected){button.dataset.riftSubmitting='0';button.disabled=false}else await loadRiftView()}}
async function claimRiftReward(){const button=document.getElementById('riftClaim');if(button)button.disabled=true;try{const d=await apiRequest('rift/claim',{method:'POST',body:JSON.stringify({runId:riftState.data.run.runId,requestId:riftRequestId('rift-claim')})});if(d.user)saveUser(apiUserToLocal(d.user));alert(`${d.message}\n코인 ${Number(d.reward?.coin||0).toLocaleString()} · 카드 조각 ${Number(d.reward?.shards||0).toLocaleString()} · 마법 결정 ${Number(d.reward?.magicCrystals??d.reward?.crystals??0).toLocaleString()}${Number(d.reward?.battleRewardBonusPercent||0)>0?`\n전투 승리 보너스 +${Number(d.reward.battleRewardBonusPercent)}% 적용`:''}`);await loadRiftView()}catch(e){alert(e.message);if(button)button.disabled=false}}
async function abandonRift(silent=false,capturedRunId='',button=null){const runId=String(capturedRunId||riftState.data?.run?.runId||'');if(!runId){if(!silent){await loadRiftView();alert('진행 중인 원정 정보를 다시 불러왔습니다. 원정 포기를 다시 시도해주세요.')}return}if(!silent&&!confirm('현재 원정을 포기할까요?\n누적한 임시 보상과 원정 강화가 모두 사라집니다.'))return;if(button)button.disabled=true;try{await apiRequest('rift/abandon',{method:'POST',body:JSON.stringify({runId})});riftState.data={...(riftState.data||{}),run:null};if(!silent)await loadRiftView()}catch(e){if(!silent)alert(e.message);if(button?.isConnected)button.disabled=false}}


let raidState={timer:null,data:null,characterBonus:null,resultRevealed:new Set(),resultAdvanceTimer:null,revealingResultId:0,selectedRoomId:0,lastSoundTick:-1,lastSoundInstance:0,lastHpUniqueKey:'',lastUltimateInstance:0,lastUltimateCast:0,claimRetryTimer:null,claimInFlight:false,joinInFlight:false,joinRequest:null,v3InFlight:false,v3Attempt:0,loadSeq:0,uiEpoch:0,claimToken:0,statusController:null,livePatchCount:0,renderedInstanceId:0,renderedParticipantOrder:''};
function stopRaidTimer(){if(raidState.timer){clearTimeout(raidState.timer);raidState.timer=null}}
function stopRaidResultAdvanceTimer(){if(raidState.resultAdvanceTimer){clearTimeout(raidState.resultAdvanceTimer);raidState.resultAdvanceTimer=null}}
function stopRaidClaimRetryTimer(){if(raidState.claimRetryTimer){clearTimeout(raidState.claimRetryTimer);raidState.claimRetryTimer=null}}
function invalidateRaidUiState({clearSelection=false,stopClaimRetry=false}={}){
  globalThis.WorldRaidCombatV2?.dispose?.();
  raidState.loadSeq++;
  raidState.uiEpoch++;
  raidState.claimToken++;
  raidState.claimInFlight=false;
  if(raidState.statusController){raidState.statusController.abort();raidState.statusController=null;}
  stopRaidTimer();
  stopRaidResultAdvanceTimer();
  if(stopClaimRetry)stopRaidClaimRetryTimer();
  raidState.revealingResultId=0;
  if(clearSelection)raidState.selectedRoomId=0;
}
function raidClaimViewActive(context){
  if(!context||Number(context.uiEpoch)!==Number(raidState.uiEpoch)||Number(context.token)!==Number(raidState.claimToken))return false;
  const box=document.getElementById('pveRaidView');
  if(!box||!box.isConnected||box.hidden||document.hidden)return false;
  if(String(runtimeCommandContext||'')!=='battle')return false;
  return Number(raidState.data?.current?.id||0)===Number(context.instanceId||0);
}
function raidResultRevealedKey(instanceId){return `cnine_raid_result_revealed_${String(instanceId||'')}`}
function isRaidRewardSettled(data,participant=data?.me){
  const instanceId=Number(data?.current?.id||0);if(!instanceId)return false;
  // Browser history is shared across logins and cannot override a server reward receipt.
  return Number(participant?.rewardClaimed||0)===1
    ||(Number(data?.claimableReward?.instanceId)===instanceId&&String(data.claimableReward.receiptStatus||'').toUpperCase()==='COMPLETED')
    ||(Number(data?.lastRaid?.id)===instanceId&&data.lastRaid.rewardClaimed===true);
}
function markRaidResultRevealed(instanceId){const id=Number(instanceId||0);if(!id)return;raidState.resultRevealed.add(id);try{localStorage.setItem(raidResultRevealedKey(id),'1')}catch(_){}}
function isRaidResultRevealed(instanceId){const id=Number(instanceId||0);if(!id)return false;if(raidState.resultRevealed.has(id))return true;try{if(localStorage.getItem(raidResultRevealedKey(id))==='1'){raidState.resultRevealed.add(id);return true}}catch(_){}return false}
function clearRaidResultRevealed(instanceId){const id=Number(instanceId||0);if(!id)return;raidState.resultRevealed.delete(id);try{localStorage.removeItem(raidResultRevealedKey(id))}catch(_){}}
async function revealRaidResult(instanceId){const id=Number(instanceId||raidState.data?.current?.id||0);if(!id||Number(raidState.data?.current?.id)!==id||raidState.revealingResultId===id||isRaidRewardSettled(raidState.data))return;raidState.revealingResultId=id;stopRaidResultAdvanceTimer();markRaidResultRevealed(id);try{if(raidState.data?.current&&Number(raidState.data.current.id)===id)renderRaidView(raidState.data);await loadRaidView()}finally{raidState.revealingResultId=0}}
function bindRaidResultContinue(button,instanceId){if(!button)return;const advance=event=>{event?.preventDefault?.();event?.stopPropagation?.();void revealRaidResult(instanceId)};button.addEventListener('click',advance,{once:true});button.addEventListener('pointerup',event=>{if(event.pointerType==='touch'||event.pointerType==='pen')advance(event)},{once:true});}

function raidCombatCard(card,extra=''){
  if(!card)return '';
  return combatCardHtml(card,`raid-combat-card ${extra}`,card.breakthroughLevel??card.breakthrough_level);
}
function raidDeckUniqueCardHtml(card,index,pct,isDefeated){
  const dominant=uniqueAbilityDominant(card),type=dominant?.key||'';
  return `<div class="raid-stage-card ${isDefeated?'dead':''} ${pct<=25?'danger':''}${type?` unique-card-fx-host unique-fx-${type}`:''}" ${type?`data-unique-fx="${type}"`:''} style="--delay:${index*80}ms;--hp:${pct}%">${type?uniqueBattleFxMarkup(type):''}${raidCombatCard(card,'raid-deck-frame')}<div class="raid-card-hp"><span><b>HP</b><em>${Math.round(pct)}%</em></span><div><i style="width:${pct}%"></i><u style="width:${pct}%"></u></div></div><div class="raid-card-hit"></div></div>`;
}
function triggerRaidDeckUniqueFx(stage,type){
  if(!stage||!type)return;
  stage.querySelectorAll(`.raid-stage-card[data-unique-fx="${type}"]`).forEach((card,index)=>{
    card.classList.remove('unique-fx-active');void card.offsetWidth;setTimeout(()=>card.classList.add('unique-fx-active'),index*70);
    clearTimeout(card._uniqueFxTimer);card._uniqueFxTimer=setTimeout(()=>card.classList.remove('unique-fx-active'),1500+index*70);
  });
}
function raidV3Deadline(promise,timeoutMs=24000){
  return new Promise((resolve,reject)=>{
    let settled=false;
    const finish=(callback,value)=>{if(settled)return;settled=true;clearTimeout(timer);callback(value)};
    const timer=setTimeout(()=>finish(reject,new Error('모바일 V3 전장 연결 시간이 초과되어 호환 모드로 전환합니다.')),Math.max(1000,Number(timeoutMs||0)));
    Promise.resolve(promise).then(value=>finish(resolve,value),error=>finish(reject,error));
  });
}
function renderRaidV3Recovery(modal,current,participant,error,button){
  if(!modal){raidState.v3InFlight=false;if(button?.isConnected){button.disabled=false;button.textContent='내 V3 전투 다시 시도'}void loadRaidView();return true}
  try{modal.__battleV2Renderer?.destroy?.()}catch(_){}
  modal.__battleV2Renderer=null;
  const deck=(participant?.cards||[]).slice(0,5),maxHp=Math.max(1,Number(current?.maxHp||1)),currentHp=Math.max(0,Number(current?.currentHp||0)),hpPercent=Math.max(0,Math.min(100,currentHp/maxHp*100));
  const bossName=escapeHtml(current?.bossName||'WORLD RAID BOSS'),detail=escapeHtml(error?.message||'이 기기에서 3D 전장을 초기화하지 못했습니다.');
  const close=()=>{
    try{modal.__battleV2Renderer?.destroy?.()}catch(_){}
    modal.__battleV2Renderer=null;modal.onclick=null;modal.removeAttribute('data-mode');modal.className='modal';modal.innerHTML='';raidState.v3InFlight=false;void loadRaidView();
  };
  modal.className='modal show raid-v3-safe-modal';modal.setAttribute('data-mode','raid');
  modal.innerHTML=`<section class="raid-v3-safe-shell" role="dialog" aria-modal="true" aria-labelledby="raidV3SafeTitle"><header class="raid-v3-safe-header"><div><small>MOBILE RECOVERY · WORLD RAID</small><h2 id="raidV3SafeTitle">레이드 연결 유지</h2><p>3D 전장 대신 호환 모드로 전환했습니다. 서버 전투·파티 피해·순위·보상 계산은 중단되지 않습니다.</p></div><button type="button" id="raidV3SafeClose" aria-label="레이드 현황으로 돌아가기">×</button></header><div class="raid-v3-safe-status"><article class="raid-v3-safe-boss">${current?.bossImage?`<img src="${escapeHtml(current.bossImage)}" alt="">`:''}<div><small>ACTIVE RAID TARGET</small><b>${bossName}</b><span>${currentHp.toLocaleString()} / ${maxHp.toLocaleString()}</span><i><u style="width:${hpPercent}%"></u></i></div></article><article class="raid-v3-safe-sync"><small>SERVER SYNC</small><b>전투 진행 정상</b><span>내 누적 공헌 ${Number(participant?.shownDamage||0).toLocaleString()}</span></article></div><section class="raid-v3-safe-deck"><div><small>DEPLOYED CARD ROSTER</small><b>${escapeHtml(participant?.nickname||loadUser()?.nickname||'RAID MEMBER')} 출전 덱</b></div><div class="raid-v3-safe-card-rail">${deck.map((card,index)=>`<div class="raid-v3-safe-card-slot"><span>${String(index+1).padStart(2,'0')}</span>${raidCombatCard(card,'raid-v3-safe-card')}</div>`).join('')||'<p class="raid-v3-safe-empty">출전 카드 정보를 동기화하는 중입니다.</p>'}</div></section><footer class="raid-v3-safe-footer"><details><summary>호환 모드 전환 정보</summary><span>${detail}</span></details><button type="button" class="btn raid-v3-safe-return" id="raidV3SafeReturn">레이드 현황으로 돌아가기</button></footer></section>`;
  modal.onclick=event=>{if(event.target===modal)close()};
  modal.querySelector('#raidV3SafeClose')?.addEventListener('click',close);
  modal.querySelector('#raidV3SafeReturn')?.addEventListener('click',close);
  if(button?.isConnected){button.disabled=false;button.textContent='내 V3 전투 다시 시도'}
  return true;
}
function raidBonusHasBattleSuitMetadata(value){return Boolean(value&&typeof value==='object'&&Object.prototype.hasOwnProperty.call(value,'equippedBattleSuit'))}
async function raidCharacterBonusForV3(){
  const current=raidState.characterBonus||battleState.characterBonus||null;
  if(raidBonusHasBattleSuitMetadata(current))return current;
  try{
    const loadout=await apiRequest('character/loadout',{}, {ttl:5000,timeoutMs:8000});
    const bonuses=loadout?.bonuses||null;
    if(bonuses){raidState.characterBonus=bonuses;battleState.characterBonus=bonuses;return bonuses}
  }catch(error){console.warn('레이드 V3 배틀슈트 장착 정보 복구 실패:',error)}
  return current;
}
async function startRaidV3Battle(){
  const data=raidState.data,current=data?.current,me=data?.me;if(raidState.v3InFlight||!current||String(current.status)!=='BATTLE'||!me)return;
  const button=document.getElementById('raidV3Start'),attemptId=++raidState.v3Attempt;raidState.v3InFlight=true;if(button){button.disabled=true;button.textContent='전장 연결 중…'}
  const modal=document.getElementById('modal');
  try{
    const renderer=await raidV3Deadline((async()=>{
      await ensureFeatureResources('battleV2');
      const characterBonus=await raidCharacterBonusForV3();
      if(attemptId!==raidState.v3Attempt)throw new Error('V3 레이드 연결이 취소되었습니다.');
      const live=window.ProjectVBattleV3Live?.prepareLoading?.({modal,mode:'RAID',playerName:me.nickname||loadUser()?.nickname||'RAID MEMBER',opponentName:current.bossName||'RAID BOSS',autoText:'공대 전투에 합류합니다. 보스와 파티 전황을 연결하고 있습니다.'});
      if(!live)throw new Error('V3 레이드 렌더러를 불러오지 못했습니다.');
      const {openWorldRaidV3}=await import('/js/world-raid-v3-live.mjs?v=20261008-v3');
      const activeRenderer=await openWorldRaidV3({modal,view:live,data:{...data,characterBonus,user:loadUser()},getData:()=>raidState.data,isActive:()=>attemptId===raidState.v3Attempt&&raidState.v3InFlight,onClose:()=>{raidState.v3InFlight=false;if(button?.isConnected){button.disabled=false;button.textContent='V3 전투화면 열기'}void loadRaidView();}});
      if(attemptId!==raidState.v3Attempt){activeRenderer?.destroy?.();throw new Error('V3 레이드 연결이 취소되었습니다.');}
      return activeRenderer;
    })());
    modal.__battleV2Renderer=renderer;
  }catch(error){
    if(attemptId===raidState.v3Attempt)raidState.v3Attempt+=1;
    try{await window.ProjectVBattleV3Live?.hardReset?.()}catch(_){}
    renderRaidV3Recovery(modal,current,me,error,button);
  }
}

function handleRaidV3StartClick(event){
  const button=event?.target?.closest?.('#raidV3Start');
  if(!button||!button.isConnected||button.disabled||button.getAttribute('aria-disabled')==='true')return;
  event.preventDefault();event.stopImmediatePropagation();
  void startRaidV3Battle();
}
if(!document.documentElement.dataset.raidV3StartGuardV1877){
  document.documentElement.dataset.raidV3StartGuardV1877='1';
  document.addEventListener('click',handleRaidV3StartClick,true);
}
function switchPveMode(mode){
  if(mode==='rift')mode='deck';
  const hunt=document.getElementById('pveHuntView'),raidHub=document.getElementById('pveRaidHubView'),raid=document.getElementById('pveRaidView'),rift=document.getElementById('pveRiftView'),escort=document.getElementById('pveEscortView'),coop=document.getElementById('pveCoopView');
  if(mode!=='raid'){invalidateRaidUiState({clearSelection:false,stopClaimRetry:true});globalThis.CoreProtocolRaidV1924?.deactivate?.()}
  if(mode!=='coop')globalThis.CooperativeBattleground?.deactivate?.();
  if(hunt)hunt.hidden=mode==='raid'||mode==='rift'||mode==='escort'||mode==='coop';if(raidHub)raidHub.hidden=mode!=='raid';else if(raid)raid.hidden=mode!=='raid';if(rift)rift.hidden=mode!=='rift';if(escort)escort.hidden=mode!=='escort';if(coop)coop.hidden=mode!=='coop';
  document.querySelectorAll('.pve-mode-btn').forEach(b=>b.classList.toggle('active',b.dataset.pveMode===mode));
  if(mode==='coop'){stopBattleEnergyTimer();document.getElementById('pveCommandV2')?.setAttribute('data-screen','coop');void globalThis.CooperativeBattleground?.open?.();return;}
  if(mode==='raid'){stopBattleEnergyTimer();if(raid&&!String(raid.innerHTML||'').trim())raid.innerHTML='<div class="pvev2-loading raid-entry-loading"><i></i><b>월드 레이드 전황 연결 중</b><span>REVERSE CALL RAID SERVER</span></div>';loadRaidView();void Promise.resolve(globalThis.CoreProtocolRaidV1924?.openActive?.()).catch(error=>console.warn('[CORE RAID] entry isolation',error));return;}
  if(mode==='escort'){stopBattleEnergyTimer();window.EscortOperationV1830?.open?.();return;}
  const subMode=mode==='hunt'?'hunt':'deck';
  setPveViewMode(subMode);
  const read=battleViewRead;
  const sameView=value=>hunt&&value?.root===hunt&&value.token===API_TOKEN&&value.epoch===PLAYER_STATE_MUTATION_EPOCH;
  const fresh=sameView(read)&&Date.now()-read.at<15000&&read.deck===JSON.stringify(battleState.deck);
  if(fresh||sameView(battleViewPending)){
    if(battleState.monsters.length){renderBattleBuilder();startBattleEnergyTimer();}
    applyPveViewMode(subMode);return;
  }
  void loadBattleView().then(()=>{
    if(hunt&&!hunt.hidden&&hunt===document.getElementById('pveHuntView')&&subMode===getPveViewMode())applyPveViewMode(subMode);
  });
}
async function loadRaidView(){
  const box=document.getElementById('pveRaidView'),hub=document.getElementById('pveRaidHubView');if(!box||box.hidden||hub?.hidden||document.hidden)return;
  if(raidState.statusController)raidState.statusController.abort();
  const controller=new AbortController();raidState.statusController=controller;
  const requestSeq=++raidState.loadSeq,requestedRoomId=Math.max(0,Number(raidState.selectedRoomId||0));
  try{
    const params=new URLSearchParams();if(requestedRoomId)params.set('instanceId',String(requestedRoomId));
    const path=`raid/status${params.size?`?${params.toString()}`:''}`;
    const d=await apiRequest(path,{signal:controller.signal},{ttl:0,microcache:false,replaceInflight:true});
    if(controller.signal.aborted||requestSeq!==raidState.loadSeq||!box.isConnected||box.hidden||document.hidden)return;
    const currentId=Math.max(0,Number(d?.current?.id||0));
    if(currentId)raidState.selectedRoomId=currentId;
    else if(requestedRoomId&&Number(raidState.selectedRoomId||0)!==requestedRoomId)return;
    raidState.data=d;if(!patchRaidLiveView(d))renderRaidView(d);scheduleRaidPoll(d);
  }catch(e){
    if(e?.name==='AbortError'||controller.signal.aborted)return;
    if(requestSeq!==raidState.loadSeq||!box.isConnected||box.hidden||document.hidden)return;
    stopRaidTimer();box.innerHTML=`<section class="raid-empty"><h2>월드 레이드</h2><p>${escapeHtml(e.message)}</p></section>`;
  }finally{if(raidState.statusController===controller)raidState.statusController=null;}
}
function patchRaidLiveView(d){
  if(globalThis.WorldRaidCombatV2?.active)return globalThis.WorldRaidCombatV2.patch(d);
  const c=d?.current,box=document.getElementById('pveRaidView'),stage=box?.querySelector('.raid-battle-stage.is-battle');
  const participantOrder=(Array.isArray(d?.participants)?d.participants:[]).map(x=>Number(x.userId||0)).join(',');
  if(!stage||String(c?.status||'').toUpperCase()!=='BATTLE'||Number(raidState.renderedInstanceId)!==Number(c?.id||0)||raidState.renderedParticipantOrder!==participantOrder)return false;
  raidState.livePatchCount=(raidState.livePatchCount+1)%4;if(raidState.livePatchCount===0)return false;
  const participants=Array.isArray(d.participants)?d.participants:[],me=d.me||participants.find(x=>Number(x.userId)===Number(loadUser()?.id)),seconds=Math.max(0,Math.ceil((Date.parse(c.endsAt)-Date.now())/1000));
  stage.querySelectorAll('.raid-stage-timer,.raid-hud-center b').forEach(node=>node.textContent=`${seconds}s`);
  const updateHp=(root,current,max)=>{if(!root)return;const pct=Math.max(0,Math.min(100,Number(current||0)/Math.max(1,Number(max||0))*100)),text=root.querySelector('.battle-hp-head span');if(text)text.textContent=`${Number(current||0).toLocaleString()} / ${Number(max||0).toLocaleString()} · ${Math.ceil(pct)}%`;root.querySelectorAll('.battle-hp-track u,.battle-hp-track i').forEach(node=>node.style.width=`${pct}%`);root.classList.toggle('hp-critical',pct>0&&pct<=25);root.classList.toggle('hp-ko',pct<=0)};
  updateHp(stage.querySelector('.battle-hp-team'),me?.currentHp,me?.maxHp);updateHp(stage.querySelector('.battle-hp-enemy'),c.currentHp,c.maxHp);
  const partyRows=box.querySelectorAll('.raid-participant-list article');participants.forEach((x,i)=>{const row=partyRows[i];if(!row)return;const pct=Math.max(0,Math.min(100,Number(x.currentHp||0)/Math.max(1,Number(x.maxHp||0))*100));row.classList.toggle('defeated',Boolean(x.isDefeated));const bar=row.querySelector('.raid-user-hp i');if(bar)bar.style.width=`${pct}%`;const labels=row.querySelectorAll('.public-name-stack>small');if(labels[1])labels[1].textContent=x.isDefeated?'전투 불능':`${Math.round(pct)}%`;const damage=row.querySelector(':scope>strong');if(damage)damage.textContent=`${Number(x.shownDamage||0).toLocaleString()} DMG`});
  const rankRows=box.querySelectorAll('.raid-rank-row'),maxDamage=Math.max(1,Number(participants[0]?.shownDamage||1));participants.slice(0,rankRows.length).forEach((x,i)=>{const row=rankRows[i];row.classList.toggle('defeated',Boolean(x.isDefeated));const name=row.querySelector('.raid-rank-name>b');if(name)name.innerHTML=playerIdentityHtml(x.nickname,x.userId||x.user_id);const bar=row.querySelector('.raid-rank-name>i');if(bar)bar.style.width=`${Math.max(2,Number(x.shownDamage||0)/maxDamage*100)}%`;const damage=row.querySelector(':scope>strong');if(damage)damage.textContent=Number(x.shownDamage||0).toLocaleString()});
  const myDamage=box.querySelector('.raid-my-damage b'),myHp=box.querySelector('.raid-my-damage small');if(myDamage)myDamage.textContent=Number(me?.shownDamage||0).toLocaleString();if(myHp)myHp.textContent=me?`HP ${Math.round(Number(me.currentHp||0)/Math.max(1,Number(me.maxHp||0))*100)}%`:'레이드 미참가';
  (c.minions||[]).forEach((minion,index)=>{const node=stage.querySelector(`[data-raid-minion="${index}"]`);if(!node)return;const pct=Math.max(0,Math.min(100,Number(minion.currentHp||0)/Math.max(1,Number(minion.maxHp||0))*100));node.classList.toggle('spawned',Boolean(minion.spawned));node.classList.toggle('waiting',!minion.spawned);node.classList.toggle('defeated',Boolean(minion.defeated));const label=node.querySelector('small');if(label)label.textContent=minion.spawned?(minion.defeated?'처치 완료':`보스 피해 ${Math.round(Number(c.bossDamageReduction||0)*100)}% 차단`):`보스 HP ${Math.round(Number(minion.spawnAtHpPct||.55)*100)}%에 등장`;const fill=node.querySelector('i u');if(fill)fill.style.width=`${pct}%`;const hp=node.querySelector('span');if(hp)hp.textContent=`${Number(minion.currentHp||0).toLocaleString()} / ${Number(minion.maxHp||0).toLocaleString()}`});
  const guard=stage.querySelector('.raid-boss-identity span');if(guard)guard.textContent=Number(c.bossDamageReduction||0)>0?`쫄몹 방벽 · 보스 피해 ${Math.round(Number(c.bossDamageReduction)*100)}% 차단`:`쫄몹 ${Number(c.minionsDefeated||0)} / ${Number(c.minions?.length||0)} 처치`;const banner=stage.querySelector('.raid-ultimate-cast-banner');if(banner){const small=banner.querySelector('small');if(small)small.textContent=`ULTIMATE ${Number(c.ultimateCasts||0)}`;const name=banner.querySelector('b');if(name)name.textContent=c.ultimate?.name||'고유 궁극기';}
  replayRaidUltimate(c,stage.querySelector('.raid-boss-side'));
  return true;
}
function nextRaidOpenAtFromSettings(settings,nowMs=Date.now()){
  const s=settings||{};
  if(String(s.scheduleMode||'ALWAYS').toUpperCase()!=='SCHEDULED')return null;
  const days=(Array.isArray(s.openDays)?s.openDays:[]).map(Number).filter(day=>Number.isInteger(day)&&day>=0&&day<=6);
  if(!days.length)return null;
  const openTime=/^([01]\d|2[0-3]):[0-5]\d$/.test(String(s.openTime||''))?String(s.openTime):'20:00';
  const nowKst=new Date(nowMs+9*3600000);
  for(let add=0;add<8;add++){
    const day=new Date(nowKst.getTime()+add*86400000);
    if(!days.includes(day.getUTCDay()))continue;
    const y=day.getUTCFullYear(),m=String(day.getUTCMonth()+1).padStart(2,'0'),d=String(day.getUTCDate()).padStart(2,'0');
    const candidate=Date.parse(`${y}-${m}-${d}T${openTime}:00+09:00`);
    if(candidate>nowMs)return new Date(candidate).toISOString();
  }
  return null;
}
function formatRaidOpenAt(value){
  if(!value)return '';
  const date=new Date(value);if(Number.isNaN(date.getTime()))return '';
  return new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',weekday:'short',hour:'numeric',minute:'2-digit'}).format(date);
}
function raidEntryViewState(data,settings={}){
  const daily=data?.dailyEntry||{count:0,limit:Number(settings.dailyEntries||1),remaining:Number(settings.dailyEntries||1)},slot=data?.slotEntry||null,slotId=String(slot?.id||''),hasSlot=Boolean(slot&&slotId&&slotId!=='ALWAYS'&&slotId!=='DAILY'&&slotId!=='LEGACY'),label=String(slot?.label||data?.schedule?.currentSlot?.label||'현재 타임');
  const slotCount=hasSlot?Number(slot.count||0):Number(daily.count||0),slotLimit=hasSlot?Number(slot.limit||1):Number(daily.limit||1),slotRemaining=Math.max(0,hasSlot?Number(slot.remaining??slotLimit-slotCount):Number(daily.remaining??daily.limit-daily.count));
  return {daily,slot,hasSlot,label,slotCount,slotLimit,slotRemaining,badge:hasSlot?`${escapeHtml(label)} ${slotCount} / ${slotLimit}회 · 오늘 합계 ${Number(daily.count||0)} / ${Number(daily.limit||0)}회`:`오늘 합계 ${Number(daily.count||0)} / ${Number(daily.limit||0)}회`,usedTitle:hasSlot?`${escapeHtml(label)} 참여 횟수를 모두 사용했습니다`:'오늘 레이드 참여 횟수를 모두 사용했습니다',usedButton:hasSlot?`${escapeHtml(label)} 횟수 소진`:'오늘 입장 횟수 소진'};
}
function raidWeeklyBossStrip(data){
  const rows=Array.isArray(data?.weeklyBosses)?data.weeklyBosses:[],today=Number(data?.todayBoss?.weekday??-1);if(!rows.length)return'';
  const names=[...new Set(rows.map(row=>row.name).filter(Boolean))];
  return `<section class="raid-weekly-roster"><header><div><small>WEEKLY BOSS ROTATION</small><h2>요일별 레이드 작전표</h2></div><span>${escapeHtml(names.join(' · '))} ${names.length}종 로테이션</span></header><div class="raid-weekly-days">${rows.map(row=>`<article class="${Number(row.weekday)===today?'today':''}" style="--raid-accent:${escapeHtml(row.accent||'#8ca6ff')}"><span>${escapeHtml(row.dayLabel)}요일</span><img src="${escapeHtml(row.battleSprite||row.image||'')}" alt="" loading="${Number(row.weekday)===today?'eager':'lazy'}" decoding="async"><div><b>${escapeHtml(row.name)}</b><small>${Number(row.powerRating||0).toLocaleString()} 전투력</small></div>${Number(row.weekday)===today?'<em>TODAY</em>':''}</article>`).join('')}</div></section>`;
}
function raidMinionMarkup(minions=[],guardRatio=.65){return `<div class="raid-minion-squad">${minions.map((row,index)=>{const pct=Math.max(0,Math.min(100,Number(row.currentHp||0)/Math.max(1,Number(row.maxHp||0))*100));return `<article data-raid-minion="${index}" class="${row.spawned?'spawned':'waiting'} ${row.defeated?'defeated':''}"><img src="${escapeHtml(row.sprite||'')}" alt=""><div><small>${row.spawned?(row.defeated?'처치 완료':`보스 피해 ${Math.round(guardRatio*100)}% 차단`):`보스 HP ${Math.round(Number(row.spawnAtHpPct||.55)*100)}%에 등장`}</small><b>${escapeHtml(row.name||'쫄몹')}</b><i><u style="width:${pct}%"></u></i><span>${Number(row.currentHp||0).toLocaleString()} / ${Number(row.maxHp||0).toLocaleString()}</span></div></article>`}).join('')}</div>`}
function replayRaidUltimate(c,host){
  const instanceId=Number(c?.id||0),cast=Number(c?.ultimateCasts||0);if(!instanceId||!host)return;
  if(raidState.lastUltimateInstance!==instanceId){raidState.lastUltimateInstance=instanceId;raidState.lastUltimateCast=cast;return;}
  if(cast<=raidState.lastUltimateCast)return;raidState.lastUltimateCast=cast;host.classList.add('is-ultimate-cast');setTimeout(()=>host.classList.remove('is-ultimate-cast'),900);
  void ensureFeatureResources('weeklyRaidFx').then(()=>{if(host.isConnected)window.WeeklyRaidUltimateFxV1?.play(host,c.ultimate,cast)}).catch(error=>console.warn('[WEEKLY RAID FX]',error));
}
function renderRaidView(d){
  const box=document.getElementById('pveRaidView');if(!box)return;
  if(d?.current?.status!=='BATTLE')globalThis.WorldRaidCombatV2?.dispose?.();
  const c=d.current,s=d.settings||{},schedule=d.schedule||{isOpen:true,canEnter:true},weeklyStrip=raidWeeklyBossStrip(d);
  raidState.renderedInstanceId=Number(c?.id||0);raidState.renderedParticipantOrder=(Array.isArray(d?.participants)?d.participants:[]).map(x=>Number(x.userId||0)).join(',');raidState.livePatchCount=0;
  if(!c&&(d.rooms||[]).length){
    const rooms=d.rooms||[],bosses=d.availableBosses||[],entryState=raidEntryViewState(d,s),used=Boolean(d.dailyEntryUsed);
    box.innerHTML=`${weeklyStrip}<section class="raid-room-browser"><div class="panel-title"><div><p class="eyebrow">RAID ROOM LIST</p><h2>레이드 개설 방</h2><p>참가할 방을 선택하세요 · 동시 최대 10개</p></div><strong>${entryState.badge}</strong></div>${d.cancelledRaid?`<div class="raid-room-refund">최소 인원 미달로 이전 방이 종료되었습니다. 입장 횟수 복구${Number(d.cancelledRaid.refundCoin||0)>0?` · 개설 코인 ${Number(d.cancelledRaid.refundCoin).toLocaleString()} 환불`:''}</div>`:''}<div class="raid-room-grid">${rooms.map((room,i)=>{const remain=Math.max(0,Math.ceil((Date.parse(room.startsAt)-Date.now())/1000));return `<article class="raid-room-card ${room.joinable?'joinable':'locked'}">${room.bossImage?`<img src="${escapeHtml(room.bossImage)}" alt="">`:''}<div><small>ROOM ${String(room.roomNumber||i+1).padStart(2,'0')} · ${escapeHtml(room.status)}</small><h3>${escapeHtml(room.bossName)}</h3><p><b>${Number(room.participantCount||0)} / ${Number(s.maxParticipants||10)}</b> 참가 · 최소 ${Number(s.minParticipants||1)}명</p><span>${room.status==='LOBBY'?`대기 ${String(Math.floor(remain/60)).padStart(2,'0')}:${String(remain%60).padStart(2,'0')}`:'전투 진행 중'}</span><button class="btn raidRoomSelect" data-room-id="${Number(room.id)}" ${!room.joinable||used?'disabled':''}>${used?entryState.usedButton:room.joinable?'이 방 참가':'입장 불가'}</button></div></article>`}).join('')}</div>${bosses.length&&!used?`<div class="raid-room-create"><h3>새 레이드 방 개설</h3>${bosses.map(b=>`<button class="btn raidOpenBtn" data-boss-id="${b.id}" ${!schedule.canEnter?'disabled':''}>${escapeHtml(b.name)} · ${Number(b.openCost||0).toLocaleString()}코인</button>`).join('')}</div>`:''}</section>`;
    const roomHead=box.querySelector('.raid-room-browser>.panel-title');roomHead?.insertAdjacentHTML('beforeend','<button type="button" class="btn ghost raid-refresh-btn" id="raidRoomsRefresh">↻ 방 목록 새로고침</button>');const refresh=document.getElementById('raidRoomsRefresh');if(refresh)refresh.onclick=()=>{raidState.selectedRoomId=0;loadRaidView()};
    document.querySelectorAll('.raidRoomSelect').forEach(btn=>btn.onclick=()=>selectRaidRoom(Number(btn.dataset.roomId)));
    document.querySelectorAll('.raidOpenBtn').forEach(btn=>btn.onclick=()=>openRaid(Number(btn.dataset.bossId),btn));
    return;
  }
  if(!c){const closed=!schedule.isOpen,entryClosed=schedule.reason==='ENTRY_CLOSED',bosses=d.availableBosses||[],used=Boolean(d.dailyEntryUsed),entryState=raidEntryViewState(d,s),entry=entryState.daily;const nextOpenAt=schedule.nextOpenAt||nextRaidOpenAtFromSettings(s),nextOpenText=formatRaidOpenAt(nextOpenAt),showNextOpen=String(s.scheduleMode||'ALWAYS').toUpperCase()==='SCHEDULED'&&(closed||used);const scheduleText=showNextOpen&&nextOpenText?`<div class="raid-schedule-notice raid-next-open"><span>다음 개방</span><strong>${escapeHtml(nextOpenText)} (KST)</strong></div>`:'';const statusMessage=closed?(entryClosed?'오늘 레이드 입장이 마감되었습니다.':'현재는 레이드 개방 시간이 아닙니다.'):(used?entryState.usedTitle:`${entryState.badge} · ${entryState.slotRemaining}회 남음`);box.innerHTML=`${weeklyStrip}<section class="raid-empty raid-empty-polished"><p class="eyebrow">USER OPEN RAID</p><h2>${escapeHtml(s.title||'월드 레이드')}</h2><p>${statusMessage}</p>${scheduleText}${bosses.length?`<div class="raid-open-boss-grid">${bosses.map(b=>`<article class="raid-open-boss" style="--raid-accent:${escapeHtml(b.accent||'#8ca6ff')}">${b.battleSprite||b.image?`<img src="${escapeHtml(b.battleSprite||b.image)}" alt="">`:''}<small>${escapeHtml(b.title||'오늘의 레이드 보스')}</small><h3>${escapeHtml(b.name)}</h3><p>권장 전투력 <b>${Number(b.powerRating||0).toLocaleString()}</b></p><p>개방 비용 <b>${Number(b.openCost||0).toLocaleString()} 코인</b></p><p>입장 시 1회 차감 · ${entryState.hasSlot?`${escapeHtml(entryState.label)} 최대 ${entryState.slotLimit}회`:`오늘 최대 ${Number(entry.limit)}회`}</p><button class="btn raidOpenBtn" data-boss-id="${b.id}" ${used||!schedule.canEnter?'disabled':''}>레이드 개방</button></article>`).join('')}</div>`:`<div class="raid-schedule-notice">오늘의 요일 보스를 준비 중입니다.</div>`}</section>`;document.querySelectorAll('.raidOpenBtn').forEach(btn=>btn.onclick=()=>openRaid(Number(btn.dataset.bossId),btn));return;}
  if(d.raidAccess==='NOT_PARTICIPANT'||(c.status!=='LOBBY'&&!d.me)){
    box.innerHTML=`<section class="raid-empty raid-empty-polished"><p class="eyebrow">RAID IN PROGRESS</p><h2>레이드가 진행 중입니다</h2><p>대기실에서 참가 신청을 완료한 유저만<br>전투 화면과 종료 결과를 확인할 수 있습니다.</p><div class="raid-schedule-notice"><span>참가 상태</span><strong>미참가 · 관전 및 보상 대상 아님</strong></div></section>`;
    return;
  }
  const joined=Boolean(d.me),remain=Math.max(0,Date.parse(c.startsAt)-Date.now()),sec=Math.ceil(remain/1000),hpPct=Math.max(0,Math.min(100,Number(c.currentHp)/Math.max(1,Number(c.maxHp))*100));
  if(c.status==='BATTLE'&&globalThis.WorldRaidCombatV2?.render?.(d))return;
  const participants=d.participants||[],me=d.me||participants.find(x=>Number(x.userId)===Number(loadUser()?.serverUserId));
  const battle=c.status==='BATTLE',ended=c.status==='ENDED';
  const resultText=c.result==='CLEAR'?'RAID CLEAR':c.result==='FAILED'?'RAID FAILED':'TIME OUT';
  if(c.status==='LOBBY'&&d.dailyEntryUsed&&!joined){
    const entryState=raidEntryViewState(d,s),nextLabel=entryState.hasSlot?'다음 운영 타임':'다음 초기화',nextValue=entryState.hasSlot?'다음 개방 타임에서 참여 횟수가 별도로 적용됩니다.':'매일 00:00 (KST)';
    box.innerHTML=`<section class="raid-empty raid-empty-polished"><p class="eyebrow">RAID LOBBY</p><h2>${entryState.usedTitle}</h2><p>${entryState.badge}<br>현재 대기실에는 추가로 참가할 수 없습니다.</p><div class="raid-schedule-notice"><span>${nextLabel}</span><strong>${nextValue}</strong></div></section>`;
    return;
  }
  if(c.status==='LOBBY'){
    box.innerHTML=`${weeklyStrip}<section class="raid-lobby-screen raid-v3-lobby"><div class="raid-lobby-boss">${c.bossBattleSprite||c.bossImage?`<img src="${escapeHtml(c.bossBattleSprite||c.bossImage)}" alt="">`:'<div class="raid-boss-placeholder">👹</div>'}<div><p class="eyebrow">WORLD RAID · READY</p><h2>${escapeHtml(c.bossName)}</h2><p class="raid-boss-subtitle">${escapeHtml(c.bossTitle||'요일 레이드 보스')} · 전투력 ${Number(c.powerRating||0).toLocaleString()}</p><div class="raid-lobby-countdown"><span>전투 시작까지</span><b>${String(Math.floor(Math.max(0,sec)/60)).padStart(2,'0')}:${String(Math.max(0,sec)%60).padStart(2,'0')}</b></div><p>${c.participantCount} / ${s.maxParticipants} 참가 · 최소 ${s.minParticipants}명</p></div></div><div class="raid-lobby-progress"><i style="width:${Math.min(100,c.participantCount/Math.max(1,s.maxParticipants)*100)}%"></i></div><button class="btn raid-lobby-join" id="raidJoin" ${joined||!schedule.canEnter?'disabled':''}>${joined?'참가 완료':!schedule.canEnter?'입장 마감':'레이드 신청'}</button><div class="raid-lobby-deck">${(me?.cards||[]).slice(0,5).map(card=>`<img src="${card.image}" title="${escapeHtml(card.title)}">`).join('')||'<span>신청하면 저장된 PvE 덱 5장이 표시됩니다.</span>'}</div><div class="raid-v3-roster-head"><div><small>LIVE PARTY ROSTER</small><b>참가자 및 출전 덱</b></div><span>함께 공략할 파티원과 출전 덱을 확인하세요.</span></div><div class="raid-lobby-members">${participants.map(x=>`<article><div>${(x.cards||[]).slice(0,5).map(card=>`<img src="${card.image}" alt="${escapeHtml(card.title||'출전 카드')}">`).join('')}</div><b>${publicTitleBadgeHtml(x.title)}${playerIdentityHtml(x.nickname,x.userId||x.user_id)}</b><span>전투력 ${Number(x.totalPower).toLocaleString()}</span></article>`).join('')||'<p>첫 참가자를 기다리는 중...</p>'}</div></section>`;
    const screen=box.querySelector('.raid-lobby-screen');screen?.insertAdjacentHTML('afterbegin',`<div class="raid-lobby-actions"><button type="button" class="btn ghost" id="raidLobbyRefresh">↻ 새로고침</button>${joined?'<button type="button" class="btn danger" id="raidLeave">레이드 퇴장</button>':''}</div>`);const refresh=document.getElementById('raidLobbyRefresh');if(refresh)refresh.onclick=()=>loadRaidView();const leave=document.getElementById('raidLeave');if(leave)leave.onclick=leaveRaid;
    if(!joined&&raidState.selectedRoomId){screen?.insertAdjacentHTML('afterbegin','<button type="button" class="btn ghost" id="raidRoomBack">← 방 목록</button>');const back=document.getElementById('raidRoomBack');if(back)back.onclick=()=>{raidState.selectedRoomId=0;loadRaidView()};}
    const join=document.getElementById('raidJoin');if(join&&!join.disabled)join.onclick=joinRaid;return;
  }
  if(ended){
    const settlementCompleted=isRaidRewardSettled(d,me);
    if(me&&settlementCompleted){box.innerHTML=`<section class="raid-empty raid-empty-polished"><p class="eyebrow">WORLD RAID</p><h2>${escapeHtml(s.title||'월드 레이드')}</h2><p>보상 수령이 완료되었습니다.<br>방 목록에서 다음 레이드를 확인하세요.</p><button type="button" class="btn" id="raidSettledRefresh">방 목록으로</button></section>`;const refresh=document.getElementById('raidSettledRefresh');if(refresh)refresh.onclick=()=>{raidState.selectedRoomId=0;return loadRaidView()};stopRaidTimer();stopRaidResultAdvanceTimer();return;}
    if(!isRaidResultRevealed(c.id)){const outcome=c.result==='CLEAR'?'clear':c.result==='FAILED'?'failed':'timeout',outcomeTitle=outcome==='clear'?'레이드 클리어':outcome==='failed'?'레이드 실패':'시간 초과',outcomeText=outcome==='clear'?'보스 처치에 성공했습니다.':outcome==='failed'?'참가 인원이 모두 전투 불능 상태가 되었습니다.':'제한 시간 안에 보스를 처치하지 못했습니다.',outcomeIcon=outcome==='clear'?'✓':outcome==='failed'?'✕':'⌛',instanceId=Number(c.id||0);box.innerHTML=`<section class="raid-outcome-screen ${outcome}"><div class="raid-outcome-backdrop"></div><div class="raid-outcome-mark">${outcomeIcon}</div><p class="eyebrow">WORLD RAID RESULT</p><span class="raid-outcome-label">${c.result==='CLEAR'?'RAID CLEAR':c.result==='FAILED'?'RAID FAILED':'TIME OUT'}</span><h1>${outcomeTitle}</h1><h2>${escapeHtml(c.bossName)}</h2><p>${outcomeText}</p><div class="raid-outcome-hp"><span>보스 최종 HP</span><b>${Number(c.currentHp||0).toLocaleString()} / ${Number(c.maxHp||0).toLocaleString()}</b></div><button type="button" class="btn raid-result-continue" id="raidResultContinue" data-instance-id="${instanceId}">결과 상세 확인</button><small>버튼을 누르거나 잠시 기다리면 결과 상세 화면으로 이동합니다.</small></section>`;const next=document.getElementById('raidResultContinue');bindRaidResultContinue(next,instanceId);stopRaidTimer();stopRaidResultAdvanceTimer();raidState.resultAdvanceTimer=setTimeout(()=>{void revealRaidResult(instanceId)},8000);return;}
    const rank=me?participants.findIndex(x=>Number(x.userId)===Number(me.userId))+1:0;
    const clear=c.result==='CLEAR';
    const reward=d.claimableReward&&Number(d.claimableReward.instanceId)===Number(c.id)?d.claimableReward:null;
    const rewardCoin=reward?Math.max(0,Number(reward.coin||0)):0;
    const rewardShards=reward?Math.max(0,Number(reward.shards||0)):0;
    const rewardMagicCrystals=reward?Math.max(0,Number(reward.magicCrystals||0)):0;
    const participationMagicCrystals=reward?Math.max(0,Number(reward.participationMagicCrystals||0)):0;
    const rankMagicCrystals=reward?Math.max(0,Number(reward.rankMagicCrystals||0)):0;
    const participationCoin=reward?Math.max(0,Number(reward.participationCoin||0)):0;
    const clearCoin=reward?Math.max(0,Number(reward.clearCoin||0)):0;
    // raid/claim can create the authoritative reward plan on demand. Keep the
    // button usable even when the status preview is delayed under D1 load.
    const rewardReady=Boolean(me&&reward&&reward.source==='SERVER_CONFIRMED');
    const rewardClaimed=Number(me?.rewardClaimed||0)===1,claimEnabled=Boolean(me&&!rewardClaimed);
    box.innerHTML=`<section class="raid-result-screen ${clear?'clear':c.result==='FAILED'?'failed':'timeout'}"><div class="raid-result-glow"></div><p class="eyebrow">RAID RESULT DETAIL</p><span class="raid-result-state">${clear?'클리어 성공':c.result==='FAILED'?'레이드 실패':'시간 초과'}</span><h1>${resultText}</h1><h2>${escapeHtml(c.bossName)}</h2><div class="raid-result-stats"><div><span>MY DAMAGE</span><b>${Number(me?.shownDamage||0).toLocaleString()}</b></div><div><span>FINAL RANK</span><b>${rank?rank+'위':'-'}</b></div><div><span>SURVIVAL</span><b>${me?(me.isDefeated?'K.O':'생존'):'-'}</b></div></div>${me?`<div class="raid-reward-stage"><article><div class="raid-reward-icon">◇</div><span>코인</span><b>${rewardReady?'+'+rewardCoin.toLocaleString():'확인 중'}</b></article><article><div class="raid-reward-icon">✦</div><span>카드 조각</span><b>${rewardReady?'+'+rewardShards.toLocaleString():'확인 중'}</b></article><article class="magic"><div class="raid-reward-icon">✧</div><span>마법 결정</span><b>${rewardReady?'+'+rewardMagicCrystals.toLocaleString():'확인 중'}</b></article></div>${rewardReady?`<p class="raid-reward-breakdown">참가 ${participationCoin.toLocaleString()} 코인${clear?` + 클리어 ${clearCoin.toLocaleString()} 코인`:''} = 총 ${rewardCoin.toLocaleString()} 코인${rewardMagicCrystals>0?` · 마법 결정 참가 ${participationMagicCrystals.toLocaleString()}${rankMagicCrystals>0?` + ${rank||'-'}위 ${rankMagicCrystals.toLocaleString()}`:''}`:''}</p>`:''}<button class="btn raid-claim-btn" id="raidClaim" ${!rewardReady||rewardClaimed?'disabled':''}>${rewardClaimed?'보상 수령 완료':rewardReady?'보상 받기':'서버 보상 확인 중'}</button><p class="raid-result-note">${clear?'클리어 보상과 참가 보상이 함께 지급됩니다.':'클리어 보상은 지급되지 않으며 참가 보상만 지급됩니다.'}</p>`:'<p class="raid-result-note">레이드 참가 기록이 없습니다.</p>'}</section>`;
    const claim=document.getElementById('raidClaim');if(claim){claim.disabled=!claimEnabled;claim.textContent=rewardClaimed?'보상 수령 완료':'보상 받기';if(!claim.disabled)claim.onclick=claimRaidReward}stopRaidTimer();return;
  }
  const active=participants.filter(x=>!x.isDefeated),attacker=active.length?active[(Number(c.attackTicks||0)+Math.floor(Date.now()/Math.max(400,Number(s.attackIntervalMs||800))))%active.length]:null;
  const attackCard=attacker?.cards?.length?attacker.cards[(Number(c.attackTicks||0)+Math.floor(Date.now()/Math.max(400,Number(s.attackIntervalMs||800))))%attacker.cards.length]:null;
  const attackDominant=uniqueAbilityDominant(attackCard),attackFxType=['attack','speed'].includes(attackDominant?.key)?attackDominant.key:'';
  const myHpPct=me?Math.max(0,Math.min(100,Number(me.currentHp)/Math.max(1,Number(me.maxHp))*100)):0,minionMarkup=raidMinionMarkup(c.minions||[],Number(c.bossDamageReduction||0)),guardPct=Math.round(Number(c.bossDamageReduction||0)*100);
  box.innerHTML=`<section class="raid-battle-stage is-battle ${c.enraged?'is-enraged':''}" style="--boss-attack-ms:${Math.max(1200,Number(s.bossAttackIntervalMs||5000))}ms"><div class="raid-stage-sky"><span></span><span></span><span></span></div><div class="raid-stage-header"><div><small>${c.enraged?'⚠ ENRAGED':'WORLD RAID'}</small><b>자동 전투 진행 중</b></div><div class="raid-stage-timer">${Math.max(0,Math.ceil((Date.parse(c.endsAt)-Date.now())/1000))}s</div></div><div class="raid-combat-hud"><div class="battle-hp battle-hp-team ${myHpPct>0&&myHpPct<=25?'hp-critical':myHpPct<=0?'hp-ko':''}"><div class="battle-hp-head"><b class="raid-my-public-title">${publicTitleBadgeHtml(me?.title)}MY RAID DECK</b><span>${Number(me?.currentHp||0).toLocaleString()} / ${Number(me?.maxHp||0).toLocaleString()} · ${Math.ceil(myHpPct)}%</span></div><div class="battle-hp-track"><u style="width:${myHpPct}%"></u><i style="width:${myHpPct}%"></i><em>K.O.</em></div><small>${me?`전투력 ${Number(me.totalPower||0).toLocaleString()} · 장비·칭호 포함`:'레이드 미참가'}</small></div><div class="raid-hud-center"><span>WORLD RAID</span><b>${Math.max(0,Math.ceil((Date.parse(c.endsAt)-Date.now())/1000))}s</b></div><div class="battle-hp battle-hp-enemy ${hpPct>0&&hpPct<=25?'hp-critical':hpPct<=0?'hp-ko':''}"><div class="battle-hp-head"><b>${escapeHtml(c.bossName)}</b><span>${Number(c.currentHp).toLocaleString()} / ${Number(c.maxHp).toLocaleString()} · ${Math.ceil(hpPct)}%</span></div><div class="battle-hp-track"><u style="width:${hpPct}%"></u><i style="width:${hpPct}%"></i><em>K.O.</em></div><small>${c.enraged?'⚠ ENRAGED':'BOSS'}</small></div></div><div class="raid-arena"><div class="raid-party-side"><div class="raid-party-aura"></div>${attackCard?`<div class="raid-attacker-card${attackFxType==='speed'?` unique-card-fx-host unique-fx-speed unique-fx-active unique-fx-attack-active`:''}" ${attackFxType==='speed'?`data-unique-fx="speed"`:''}>${attackFxType==='speed'?uniqueBattleFxMarkup('speed'):''}${raidCombatCard(attackCard,'raid-main-attacker')}<strong>${publicTitleBadgeHtml(attacker.title)}${escapeHtml(attacker.nickname)}</strong><span>${escapeHtml(attackCard.title)}</span></div>`:'<div class="raid-wait-orb">READY</div>'}</div>${attackFxType==='attack'?`<div class="raid-between-unique-fx unique-stage-fx unique-card-fx-host unique-fx-attack unique-fx-active unique-fx-attack-active unique-fx-between-targets">${uniqueBattleFxMarkup('attack')}</div>`:''}<div class="raid-boss-side"><div class="raid-boss-aura"></div><div class="raid-enrage-skulls" aria-hidden="true"><i>☠</i><i>☠</i><i>☠</i><i>☠</i><i>☠</i><i>☠</i></div>${c.bossImage?`<img class="raid-stage-boss" src="${c.bossImage}" alt="">`:'<div class="raid-stage-boss placeholder">👹</div>'}<div class="raid-slash-effect"></div><div class="raid-hit-flash"></div><div class="raid-floating-damage">${attacker?Math.max(1,Math.floor(Number(attacker.totalPower||0)*Number(s.damageMultiplier||1)/10)).toLocaleString():''}</div></div></div><div class="raid-my-deck-stage">${(me?.cards||[]).slice(0,5).map((card,i)=>raidDeckUniqueCardHtml(card,i,myHpPct,me?.isDefeated)).join('')||'<div class="raid-stage-empty">레이드 미참가</div>'}</div><div class="raid-boss-cast"><span>보스 공격</span><i style="animation-duration:${Math.max(800,Number(s.bossAttackIntervalMs||5000))}ms"></i></div></section><section class="raid-live-grid"><div class="raid-party"><div class="panel-title"><div><p class="eyebrow">RAID PARTY</p><h2>생존 현황</h2></div></div><div class="raid-participant-list">${participants.map(x=>{const p=Math.max(0,Math.min(100,Number(x.currentHp)/Math.max(1,Number(x.maxHp))*100));return `<article class="${x.isDefeated?'defeated':''}"><div class="raid-mini-cards">${(x.cards||[]).slice(0,5).map(card=>raidCombatCard(card,'raid-mini-frame')).join('')}</div><span class="public-name-stack">${publicTitleBadgeHtml(x.title)}<b>${playerIdentityHtml(x.nickname,x.userId||x.user_id)}</b><small>전투력 ${Number(x.totalPower).toLocaleString()}</small><em class="raid-user-hp"><i style="width:${p}%"></i></em><small>${x.isDefeated?'전투 불능':`${Math.round(p)}%`}</small></span><strong>${Number(x.shownDamage||0).toLocaleString()} DMG</strong></article>`}).join('')}</div></div><aside class="raid-ranking"><div class="panel-title"><div><p class="eyebrow">LIVE DAMAGE</p><h2>딜 체크 미터</h2></div></div>${participants.slice(0,Number(s.rankingSize||10)).map((x,i)=>{const max=Math.max(1,Number(participants[0]?.shownDamage||1)),pct=Math.max(2,Number(x.shownDamage||0)/max*100);return `<div class="raid-rank-row ${x.isDefeated?'defeated':''}"><b>${i+1}</b><span class="public-name-stack raid-rank-name">${publicTitleBadgeHtml(x.title)}<b>${playerIdentityHtml(x.nickname,x.userId||x.user_id)}</b><i style="width:${pct}%"></i></span><strong>${Number(x.shownDamage||0).toLocaleString()}</strong></div>`}).join('')}<div class="raid-my-damage"><span>내 누적 딜</span><b>${Number(me?.shownDamage||0).toLocaleString()}</b><small>${me?`HP ${Math.round(Number(me.currentHp)/Math.max(1,Number(me.maxHp))*100)}%`:'레이드 미참가'}</small></div></aside></section>`;
  const raidStage=box.querySelector('.raid-battle-stage'),instanceId=Number(c.id),attackTick=Number(c.attackTicks||0),hpUniqueKey=`${instanceId}:${Number(me?.userId||0)}`;
  const bossSide=raidStage?.querySelector('.raid-boss-side'),stageBoss=bossSide?.querySelector('.raid-stage-boss');if(stageBoss&&c.bossBattleSprite)stageBoss.src=c.bossBattleSprite;
  bossSide?.insertAdjacentHTML('afterbegin',minionMarkup);bossSide?.insertAdjacentHTML('beforeend',`<div class="raid-boss-identity"><small>${escapeHtml(c.bossTitle||'WEEKLY BOSS')} · POWER ${Number(c.powerRating||0).toLocaleString()}</small><b>${escapeHtml(c.ultimate?.name||'고유 궁극기')}</b><span>${guardPct>0?`쫄몹 방벽 · 보스 피해 ${guardPct}% 차단`:`쫄몹 ${Number(c.minionsDefeated||0)} / ${Number(c.minions?.length||0)} 처치`}</span></div>`);raidStage?.insertAdjacentHTML('beforeend',`<div class="raid-ultimate-cast-banner"><small>ULTIMATE ${Number(c.ultimateCasts||0)}</small><b>${escapeHtml(c.ultimate?.name||'고유 궁극기')}</b></div>`);
  raidStage?.insertAdjacentHTML('afterend',`<section class="raid-v3-personal-console"><div><small>PROJECT V3 · PERSONAL INSTANCE</small><h2>내 전투는 독립 실행됩니다</h2><p>다른 참가자의 로딩을 기다리지 않습니다. 보스 HP·공헌 순위·최종 보상만 서버에서 파티 단위로 합산합니다.</p></div><div class="raid-v3-personal-state"><span><small>내 누적 공헌</small><b>${Number(me?.shownDamage||0).toLocaleString()}</b></span><button type="button" class="btn" id="raidV3Start" ${me?'':'disabled'}>${me?'내 V3 전투 시작':'레이드 미참가'}</button></div></section>`);
  document.getElementById('raidV3Start')?.addEventListener('click',startRaidV3Battle);
  ensureBattleSoundButton(raidStage);
  if(Number(raidState.lastSoundInstance)!==instanceId){raidState.lastSoundInstance=instanceId;raidState.lastSoundTick=attackTick;raidState.lastHpUniqueKey='';}
  else if(attackTick>Number(raidState.lastSoundTick)){battleSfx(c.enraged?'heavy':'hit');raidStage?.classList.add('combat-impact-shake');triggerRaidDeckUniqueFx(raidStage,'defense');setTimeout(()=>raidStage?.classList.remove('combat-impact-shake'),420);raidState.lastSoundTick=attackTick;}
  if(myHpPct>0&&myHpPct<=25&&raidState.lastHpUniqueKey!==hpUniqueKey){triggerRaidDeckUniqueFx(raidStage,'hp');raidState.lastHpUniqueKey=hpUniqueKey;}
  else if(myHpPct>25&&raidState.lastHpUniqueKey===hpUniqueKey)raidState.lastHpUniqueKey='';
  replayRaidUltimate(c,bossSide);
}
async function claimRaidReward(attempt=0,claimContext=null){
  const instanceId=Math.max(0,Number(claimContext?.instanceId||raidState.data?.current?.id||0));
  if(!instanceId)return;
  const context=claimContext||{instanceId,uiEpoch:Number(raidState.uiEpoch),token:++raidState.claimToken};
  if(!raidClaimViewActive(context))return;
  if(raidState.claimInFlight)return;
  stopRaidClaimRetryTimer();
  raidState.claimInFlight=true;
  const btn=document.getElementById('raidClaim');
  if(btn){btn.disabled=true;btn.textContent=attempt>0?'정산 상태 확인 중...':'정산 중...';}
  let retryScheduled=false;
  try{
    const shownReward=raidState.data?.claimableReward&&Number(raidState.data.claimableReward.instanceId)===instanceId?raidState.data.claimableReward:null;
    const d=await apiRequest('raid/claim',{method:'POST',body:JSON.stringify({instanceId,expectedReward:shownReward?{instanceId,coin:Number(shownReward.coin||0),shards:Number(shownReward.shards||0),magicCrystals:Number(shownReward.magicCrystals||0)}:null})});
    if(d.equipmentReward&&window.showEquipmentDropReward){try{await window.showEquipmentDropReward(d.equipmentReward)}catch(equipmentFxError){console.warn('레이드 장비 획득 연출을 표시하지 못했습니다.',equipmentFxError)}}
    const claimedId=Number(d.instanceId||instanceId);
    markRaidResultRevealed(claimedId);
    if(d.user)saveUser(apiUserToLocal(d.user));
    const stillActive=raidClaimViewActive(context);
    if(!stillActive)return;
    const verified=await apiRequest('me');
    if(verified?.user)saveUser(apiUserToLocal(verified.user));
    if(!raidClaimViewActive(context))return;
    const actual=loadUser();
    if(Number.isFinite(Number(d.balanceAfter))&&Number(actual?.coin)!==Number(d.balanceAfter)&&String(d.rewardSource||'')!=='SERVER_RECOVERED')throw new Error('레이드 보상 코인 잔액 확인에 실패했습니다. 새로고침 후 다시 확인해주세요.');
    const inventory=(d.inventoryRewards||[]).map(x=>`${x.label||x.itemCode||'아이템'} ${Number(x.amount||0).toLocaleString()}개`);
    const lines=[`${Number(d.rewardCoin||0).toLocaleString()}코인`,`카드 조각 ${Number(d.rewardShards||0).toLocaleString()}개`,Number(d.rewardMagicCrystals||0)>0?`마법 결정 ${Number(d.rewardMagicCrystals).toLocaleString()}개`:null,...inventory].filter(Boolean);
    invalidateRaidUiState({clearSelection:true,stopClaimRetry:true});
    raidState.data={settings:raidState.data?.settings||{},schedule:raidState.data?.schedule||{},current:null,participants:[],me:null};
    alert(`레이드 보상을 수령했습니다.\n\n${lines.join('\n')}`);
    const box=document.getElementById('pveRaidView');
    if(box&&!box.hidden){renderRaidView(raidState.data);await loadRaidView();}
  }catch(e){
    const active=raidClaimViewActive(context);
    if(e?.rewardClaimed){
      markRaidResultRevealed(instanceId);
      if(e.user)saveUser(apiUserToLocal(e.user));
      if(active){invalidateRaidUiState({clearSelection:true,stopClaimRetry:true});raidState.data={settings:raidState.data?.settings||{},schedule:raidState.data?.schedule||{},current:null,participants:[],me:null};const box=document.getElementById('pveRaidView');if(box&&!box.hidden)await loadRaidView();}
      return;
    }
    if(!active)return;
    if(e?.rewardMismatch){
      alert('결과 화면과 서버 확정 보상이 달라 최신 확정 보상으로 다시 불러옵니다.');
      raidState.claimInFlight=false;
      await loadRaidView();
      return;
    }
    if(e?.settlementPending&&attempt<12){
      const wait=Math.max(1500,Math.min(30000,Number(e.retryAfterMs||Math.round(2000*Math.pow(1.45,attempt)))));
      if(btn&&btn.isConnected){btn.disabled=true;btn.textContent=`정산 복구 확인 중... (${attempt+1})`;}
      retryScheduled=true;
      raidState.claimRetryTimer=setTimeout(()=>{
        raidState.claimRetryTimer=null;
        raidState.claimInFlight=false;
        if(raidClaimViewActive(context))void claimRaidReward(attempt+1,context);
      },wait);
      return;
    }
    if(btn&&btn.isConnected){btn.disabled=false;btn.textContent='정산 다시 시도';}
    alert(e.message);
  }finally{
    if(!retryScheduled&&Number(context.token)===Number(raidState.claimToken))raidState.claimInFlight=false;
  }
}

async function selectRaidRoom(instanceId){raidState.selectedRoomId=Number(instanceId||0);await loadRaidView()}
async function leaveRaid(){const instanceId=Number(raidState.data?.current?.id||0);if(!instanceId||!confirm('레이드 대기실에서 퇴장할까요?\n사용한 오늘의 입장 횟수는 복구되며 같은 방에는 다시 참가할 수 없습니다.'))return;const btn=document.getElementById('raidLeave');if(btn){btn.disabled=true;btn.textContent='퇴장 중...'}try{const d=await apiRequest('raid/leave',{method:'POST',body:JSON.stringify({instanceId})});raidState.selectedRoomId=0;alert(`레이드 방에서 퇴장했습니다.\n입장 횟수 복구 완료 · 현재 참가자 ${Number(d.participantCount||0)}명`);await loadRaidView()}catch(e){alert(e.message);if(btn){btn.disabled=false;btn.textContent='레이드 퇴장'}}}
async function openRaid(bossId,btn){if(!confirm('이 레이드를 개방하면 코인이 차감되고 현재 운영 타임 참여 기회 1회를 사용합니다.\n최소 인원 미달로 취소되면 개설 코인과 입장 횟수가 자동 복구됩니다.\n\n레이드를 개방할까요?'))return;const requestId=globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`;if(btn){btn.disabled=true;btn.textContent='개방 중...'}try{const d=await apiRequest('raid/open',{method:'POST',body:JSON.stringify({bossId,cardIds:battleState.deck,requestId})});raidState.characterBonus=d?.characterBonus||battleState.characterBonus||null;raidState.selectedRoomId=Number(d.instanceId||0);raidState.loadSeq++;alert(`레이드 방이 개설되었습니다.\n${Number(d.cost||0).toLocaleString()}코인 사용 · 자동 참가 완료`);await loadRaidView()}catch(e){alert(e.message);if(btn){btn.disabled=false;btn.textContent='레이드 개방'}}}
async function joinRaid(){
  const btn=document.getElementById('raidJoin'),instanceId=Number(raidState.data?.current?.id||raidState.selectedRoomId||0);if(!instanceId||raidState.joinInFlight)return;
  stopRaidTimer();if(raidState.statusController){raidState.statusController.abort();raidState.statusController=null}
  const request=raidState.joinRequest&&Number(raidState.joinRequest.instanceId)===instanceId?raidState.joinRequest:{instanceId,requestId:globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`};
  raidState.joinRequest=request;raidState.joinInFlight=true;if(btn){btn.disabled=true;btn.textContent='참가 처리 중…';btn.setAttribute('aria-busy','true')}
  const complete=async(d,recovered=false)=>{raidState.characterBonus=d?.characterBonus||raidState.characterBonus||battleState.characterBonus||null;raidState.selectedRoomId=instanceId;raidState.loadSeq++;raidState.joinRequest=null;if(recovered||d?.alreadyJoined)alert('레이드 참가가 정상 처리된 것을 확인했습니다.');else{const power=Number(d?.totalPower);alert(Number.isFinite(power)?`레이드 신청 완료!\n참가 전투력 ${power.toLocaleString()}\n카드 ${Number(d.cardPower||0).toLocaleString()} + 장비·칭호 ${Number(d.characterBonus?.pve||0).toLocaleString()}`:'레이드 신청이 완료되었습니다.')}await loadRaidView()};
  try{const d=await apiRequest('raid/join',{method:'POST',body:JSON.stringify({instanceId,cardIds:battleState.deck,requestId:request.requestId})},{timeoutMs:15000});await complete(d,false)}catch(e){
    let recovered=false;if(e?.timeout||Number(e?.status||0)>=500){if(btn)btn.textContent='참가 상태 확인 중…';for(let attempt=0;attempt<2&&!recovered;attempt++){if(attempt)await new Promise(resolve=>setTimeout(resolve,900));try{const status=await apiRequest(`raid/status?instanceId=${instanceId}`,{}, {ttl:0,timeoutMs:7000,replaceInflight:true});if(status?.me){raidState.data=status;renderRaidView(status);recovered=true;await complete(status.me,true)}}catch(_){}}}
    if(!recovered){alert(e.message);if(btn&&btn.isConnected){btn.disabled=false;btn.textContent='레이드 신청';btn.removeAttribute('aria-busy')}scheduleRaidPoll(raidState.data)}
  }finally{raidState.joinInFlight=false}
}


const AUTO_DRAW_PREFS_KEY='cnine_official_auto_draw_v1305';
const AUTO_DRAW_LOCK_KEY='cnine_official_auto_draw_lock_v1305';
const AUTO_DRAW_TAB_STORAGE_KEY='cnine_official_auto_draw_tab_v1742';
const AUTO_DRAW_LOCK_STALE_MS=2*60*1000;
const AUTO_DRAW_TAB_ID=(()=>{let value='';try{value=String(sessionStorage.getItem(AUTO_DRAW_TAB_STORAGE_KEY)||'')}catch(_){}if(!value){value=globalThis.crypto?.randomUUID?.()||`tab-${Date.now()}-${Math.random().toString(36).slice(2)}`;try{sessionStorage.setItem(AUTO_DRAW_TAB_STORAGE_KEY,value)}catch(_){}}return value})();
const DRAW_BROWSER_ID_KEY='cnine_draw_browser_id_v1480';
function drawBrowserId(){
  let value='';
  try{value=String(localStorage.getItem(DRAW_BROWSER_ID_KEY)||'')}catch(_){}
  if(!/^[a-zA-Z0-9_-]{16,100}$/.test(value)){
    value=String(globalThis.crypto?.randomUUID?.()||`draw-${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[^a-zA-Z0-9_-]/g,'');
    try{localStorage.setItem(DRAW_BROWSER_ID_KEY,value)}catch(_){}
  }
  return value;
}
const autoDrawState={
  active:false,startInFlight:false,stopRequested:false,packId:'',count:20,targetRuns:0,completedRuns:0,totalCards:0,spentCoins:0,
  startedAt:0,timer:null,lockTimer:null,visibilityHandler:null,gradeCounts:{},highGradeHits:[],prefs:null,lastStatus:'',finishDetail:'',
  transientRetries:0,lastRequestMs:0,adaptiveDelayMs:0,receiptArchiveQueue:[]
};
function loadAutoDrawPrefs(){
  const defaults={count:20,runs:10,delayMs:6000,simplified:true,stopGrade:'NONE'};
  try{const saved={...defaults,...JSON.parse(localStorage.getItem(AUTO_DRAW_PREFS_KEY)||'{}')};saved.delayMs=Math.max(6000,Number(saved.delayMs||6000));return saved}catch(_){return defaults}
}
function saveAutoDrawPrefs(prefs){try{localStorage.setItem(AUTO_DRAW_PREFS_KEY,JSON.stringify(prefs))}catch(_){}}
function readAutoDrawLock(){try{return JSON.parse(localStorage.getItem(AUTO_DRAW_LOCK_KEY)||'null')}catch(_){return null}}
function acquireAutoDrawLock(){
  const now=Date.now(),lock=readAutoDrawLock();
  if(lock&&lock.tabId!==AUTO_DRAW_TAB_ID&&now-Number(lock.heartbeatAt||0)<AUTO_DRAW_LOCK_STALE_MS)return false;
  try{localStorage.setItem(AUTO_DRAW_LOCK_KEY,JSON.stringify({tabId:AUTO_DRAW_TAB_ID,heartbeatAt:now}));}catch(_){}
  clearInterval(autoDrawState.lockTimer);
  autoDrawState.lockTimer=setInterval(()=>{if(!autoDrawState.active&&!autoDrawState.startInFlight&&!drawRequestInFlight)return;try{localStorage.setItem(AUTO_DRAW_LOCK_KEY,JSON.stringify({tabId:AUTO_DRAW_TAB_ID,heartbeatAt:Date.now()}))}catch(_){}},5000);
  return true;
}
function foreignAutoDrawLockActive(){const lock=readAutoDrawLock();return Boolean(lock&&lock.tabId!==AUTO_DRAW_TAB_ID&&Date.now()-Number(lock.heartbeatAt||0)<AUTO_DRAW_LOCK_STALE_MS)}
function releaseAutoDrawLock(){
  if(autoDrawState.lockTimer){clearInterval(autoDrawState.lockTimer);autoDrawState.lockTimer=null}
  const lock=readAutoDrawLock();
  if(!lock||lock.tabId===AUTO_DRAW_TAB_ID){try{localStorage.removeItem(AUTO_DRAW_LOCK_KEY)}catch(_){}}
}
function preserveAutoDrawLeaseOnUnload(){
  if(autoDrawState.active||autoDrawState.startInFlight||drawRequestInFlight){
    const pending=readPendingDraw();if(pending)writePendingDraw({...pending,state:'IN_FLIGHT',updatedAt:Date.now()});
    try{localStorage.setItem(AUTO_DRAW_LOCK_KEY,JSON.stringify({tabId:AUTO_DRAW_TAB_ID,heartbeatAt:Date.now()}))}catch(_){}
    return;
  }
  releaseAutoDrawLock();
}
window.addEventListener('beforeunload',preserveAutoDrawLeaseOnUnload);

function autoDrawStopLabel(grade){return grade==='SSR'?'SSR 이상':grade==='MA'?'MA 이상':grade==='LIMITED'?'LIMITED 이상':grade==='FUR'?'FUR':'정지 조건 없음'}
function autoDrawFormatTime(ms){const sec=Math.max(0,Math.floor(ms/1000)),m=Math.floor(sec/60),s=sec%60;return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`}
function autoDrawSetupEstimate(){
  const packId=document.getElementById('autoDrawPackId')?.value||'',pack=getPack(packId),count=Math.max(1,Number(document.getElementById('autoDrawCount')?.value||20)),runs=Math.max(1,Math.min(500,Number(document.getElementById('autoDrawRuns')?.value||1))),box=document.getElementById('autoDrawEstimate');
  if(!pack||!box)return;
  const perRun=Math.max(0,Number(pack.price||0))*count,total=perRun*runs,balance=Math.max(0,Number(loadUser()?.coin||0)),possible=perRun>0?Math.floor(balance/perRun):0;
  box.innerHTML=`<span>총 ${Number(count*runs).toLocaleString()}장 · 최대 ${Number(total).toLocaleString()}코인</span><small>현재 코인으로 최대 ${Number(possible).toLocaleString()}회 진행 가능</small>`;
}
function openAutoDrawSetup(packId,defaultCount=20){
  if(autoDrawState.active)return alert('자동 뽑기가 이미 진행 중입니다.');
  if(drawRequestInFlight)return alert('현재 카드 개봉 요청이 끝난 뒤 다시 시도해주세요.');
  const pending=readPendingDraw();
  if(pending){showSupplyNotice('이전 카드 개봉 결과를 자동으로 확인합니다.');openPack(String(pending.packId),Number(pending.count),0);return;}
  const pack=getPack(packId);if(!pack)return alert('카드팩 정보를 찾지 못했습니다.');
  const prefs=loadAutoDrawPrefs(),count=[1,20,100].includes(Number(defaultCount))?Number(defaultCount):([1,20,100].includes(Number(prefs.count))?Number(prefs.count):20),modal=document.getElementById('modal');
  modal.className='modal show auto-draw-setup-modal';
  modal.innerHTML=`<div class="modal-panel auto-draw-setup-panel"><button type="button" class="icon-close auto-draw-setup-close" id="closeAutoDrawSetup">×</button><p class="eyebrow">OFFICIAL AUTO DRAW</p><h2>자동 뽑기 설정</h2><p class="auto-draw-setup-copy"><b>${escapeHtml(pack.name)}</b>을 같은 조건으로 순차 개봉합니다. 서버 요청은 한 번에 하나씩만 처리됩니다.</p><input type="hidden" id="autoDrawPackId" value="${escapeHtml(pack.id)}"><div class="auto-draw-form"><label><span>한 번에 개봉</span><select id="autoDrawCount"><option value="1" ${count===1?'selected':''}>1장</option><option value="10" ${count===10?'selected':''}>10장</option><option value="20" ${count===20?'selected':''}>20장</option></select></label><label><span>반복 횟수</span><div class="auto-draw-number"><input id="autoDrawRuns" type="number" min="1" max="500" step="1" value="${Math.max(1,Math.min(500,Number(prefs.runs||10)))}"><small>최대 500회</small></div></label><label><span>다음 개봉 간격</span><select id="autoDrawDelay"><option value="4000" ${Number(prefs.delayMs)===4000?'selected':''}>4초</option><option value="6000" ${Number(prefs.delayMs)===6000?'selected':''}>6초</option><option value="10000" ${Number(prefs.delayMs)===10000?'selected':''}>10초</option></select></label><label><span>획득 시 자동 정지</span><select id="autoDrawStopGrade"><option value="NONE" ${prefs.stopGrade==='NONE'?'selected':''}>끝까지 진행</option><option value="SSR" ${prefs.stopGrade==='SSR'?'selected':''}>SSR 이상</option><option value="MA" ${prefs.stopGrade==='MA'?'selected':''}>MA 이상</option><option value="LIMITED" ${prefs.stopGrade==='LIMITED'?'selected':''}>LIMITED 이상</option><option value="FUR" ${prefs.stopGrade==='FUR'?'selected':''}>FUR</option></select></label><label class="auto-draw-check"><input id="autoDrawSimplified" type="checkbox" ${prefs.simplified!==false?'checked':''}><span><b>연출 간소화</b><small>팩 개봉·특별 연출을 생략하고 결과만 잠시 표시합니다.</small></span></label></div><div class="auto-draw-estimate" id="autoDrawEstimate"></div><div class="auto-draw-safety"><b>자동 뽑기 안전 규칙</b><span>병렬 요청 없음 · 요청 영수증 유지 · D1 혼잡 시 동일 요청 자동 복구 · 50회마다 짧은 보호 휴식</span></div><div class="auto-draw-setup-actions"><button type="button" class="btn secondary" id="cancelAutoDrawSetup">취소</button><button type="button" class="btn" id="startAutoDraw">자동 뽑기 시작</button></div></div>`;
  const countSelect=document.getElementById('autoDrawCount'),legacyTenOption=countSelect?.querySelector('option[value="10"]');
  if(legacyTenOption){legacyTenOption.value='100';legacyTenOption.textContent='100장'}
  if(countSelect){['1','20','100'].forEach(value=>{const option=countSelect.querySelector(`option[value="${value}"]`);if(option)countSelect.appendChild(option)});countSelect.value=String(count)}
  const close=()=>{modal.className='modal';modal.innerHTML=''};
  document.getElementById('closeAutoDrawSetup').onclick=document.getElementById('cancelAutoDrawSetup').onclick=close;
  ['autoDrawCount','autoDrawRuns'].forEach(id=>document.getElementById(id)?.addEventListener('input',autoDrawSetupEstimate));
  document.getElementById('startAutoDraw').onclick=()=>{
    const next={count:Number(document.getElementById('autoDrawCount').value),runs:Math.max(1,Math.min(500,Math.floor(Number(document.getElementById('autoDrawRuns').value||1)))),delayMs:Number(document.getElementById('autoDrawDelay').value),simplified:Boolean(document.getElementById('autoDrawSimplified').checked),stopGrade:String(document.getElementById('autoDrawStopGrade').value||'NONE')};
    saveAutoDrawPrefs(next);close();startOfficialAutoDraw(pack.id,next);
  };
  autoDrawSetupEstimate();
}
async function freshAutoDrawUserState(){
  if(typeof clearApiCache==='function')clearApiCache('me');
  const data=await apiRequest('me',{}, {ttl:0,timeoutMs:10000});
  if(!data?.user)throw new Error('최신 계정 정보가 비어 있습니다.');
  const next=apiUserToLocal(data.user);saveUser(next);return next;
}
async function startOfficialAutoDraw(packId,prefs){
  if(hasPendingSuperstarBulk()&&!readPendingDraw()){void openSuperstarBulk();return false;}
  if(hasPendingUltimateBulk()&&!readPendingDraw()){void openUltimateBulk();return false;}
  if(['hyper','premium'].includes(String(packId)))return showSupplyNotice('이 카드팩은 자동 개봉할 수 없습니다.',true);
  if(autoDrawState.active||autoDrawState.startInFlight||drawRequestInFlight){alert('현재 카드 개봉 요청을 처리 중입니다.');return false}
  const pack=getPack(packId);if(!pack){alert('카드팩 정보를 찾지 못했습니다.');return false}
  const v21Bulk1000=String(prefs?.source||'')==='V21_BULK_1000';
  if(v21Bulk1000){
    if(foreignAutoDrawLockActive()){alert('다른 탭에서 카드 지급 영수증을 처리 중입니다.\n중복 구매 방지를 위해 해당 탭의 처리가 끝난 뒤 다시 시도해주세요.');return false}
    const pending=readPendingDraw();
    if(pending){
      if(pending.recoveryBlocked){alert('이전 카드 지급 영수증이 장기 확인 상태입니다.\n중복 결제를 막기 위해 새 1000장 구매를 시작하지 않습니다. 운영자에게 영수증 확인을 요청해주세요.');return false}
      showSupplyNotice('이전 카드 지급 영수증을 먼저 복구합니다. 복구 완료 후 1000장 구매를 다시 눌러주세요.',true);
      void openPack(String(pending.packId),Number(pending.count),0,{preflightRecovery:true});
      return false;
    }
  }
  if(!acquireAutoDrawLock()){alert('다른 탭에서 자동 뽑기가 진행 중입니다.\n중복 요청 방지를 위해 한 탭에서만 사용할 수 있습니다.');return false}
  autoDrawState.startInFlight=true;
  const count=[1,20,100].includes(Number(prefs.count))?Number(prefs.count):20,runs=Math.max(1,Math.min(500,Number(prefs.runs||1))),cost=Number(pack.price||0)*count;
  let balance=Math.max(0,Number(loadUser()?.coin||0));
  if(v21Bulk1000){
    try{balance=Math.max(0,Number((await freshAutoDrawUserState())?.coin||0))}
    catch(error){console.warn('1000장 구매 전 최신 잔액 확인 실패:',error);releaseAutoDrawLock();autoDrawState.startInFlight=false;alert('최신 코인 잔액을 확인하지 못해 1000장 구매를 시작하지 않았습니다.\n서버 상태를 확인한 뒤 다시 시도해주세요.');return false}
  }
  const requiredCost=v21Bulk1000?cost*runs:cost,requiredCards=count*(v21Bulk1000?runs:1);
  if(balance<requiredCost){releaseAutoDrawLock();autoDrawState.startInFlight=false;alert(`코인이 부족합니다.\n${Number(requiredCards).toLocaleString()}장 전체 구매에는 ${Number(requiredCost).toLocaleString()}코인이 필요합니다.\n현재 보유 ${Number(balance).toLocaleString()}코인`);return false}
  Object.assign(autoDrawState,{active:true,startInFlight:false,stopRequested:false,packId:String(pack.id),count,targetRuns:runs,completedRuns:0,totalCards:0,spentCoins:0,startedAt:Date.now(),timer:null,visibilityHandler:null,gradeCounts:{},highGradeHits:[],prefs:{...prefs,count,runs},lastStatus:'자동 뽑기 시작',finishDetail:'',transientRetries:0,lastRequestMs:0,adaptiveDelayMs:0,receiptArchiveQueue:[]});
  renderAutoDrawDock();void runOfficialAutoDrawNext();return true;
}
function clearAutoDrawTimer(){if(autoDrawState.timer){clearTimeout(autoDrawState.timer);autoDrawState.timer=null}if(autoDrawState.visibilityHandler){document.removeEventListener('visibilitychange',autoDrawState.visibilityHandler);autoDrawState.visibilityHandler=null}}
function renderAutoDrawDock(){
  let dock=document.getElementById('autoDrawDock');
  if(!autoDrawState.active){dock?.remove();return}
  if(!dock){dock=document.createElement('aside');dock.id='autoDrawDock';dock.className='auto-draw-dock';document.body.appendChild(dock)}
  const pack=getPack(autoDrawState.packId),elapsed=Date.now()-autoDrawState.startedAt,progress=autoDrawState.targetRuns?Math.min(100,autoDrawState.completedRuns/autoDrawState.targetRuns*100):0;
  dock.innerHTML=`<div class="auto-draw-dock-head"><span><i></i> AUTO DRAW</span><b>${escapeHtml(pack?.name||'카드팩')}</b></div><div class="auto-draw-dock-progress"><span style="width:${progress}%"></span></div><div class="auto-draw-dock-values"><strong>${autoDrawState.completedRuns} / ${autoDrawState.targetRuns}회</strong><span>${Number(autoDrawState.totalCards).toLocaleString()}장 · ${Number(autoDrawState.spentCoins).toLocaleString()}코인</span><small>${escapeHtml(autoDrawState.lastStatus||'진행 중')} · ${autoDrawFormatTime(elapsed)}</small></div><button type="button" id="stopAutoDrawDock" ${autoDrawState.stopRequested?'disabled':''}>${autoDrawState.stopRequested?'종료 대기 중':'자동 뽑기 중지'}</button>`;
  const stop=dock.querySelector('#stopAutoDrawDock');if(stop)stop.onclick=requestStopAutoDraw;
}
function updateAutoDrawDock(status=''){if(status)autoDrawState.lastStatus=status;renderAutoDrawDock()}
function requestStopAutoDraw(){
  if(!autoDrawState.active)return;
  autoDrawState.stopRequested=true;clearAutoDrawTimer();updateAutoDrawDock(drawRequestInFlight?'현재 개봉 지급 완료 후 종료합니다.':'사용자 중지 요청');
  if(!drawRequestInFlight)finishOfficialAutoDraw('사용자가 중지했습니다.');
}
function autoDrawHitStopGrade(results=[]){
  const target=String(autoDrawState.prefs?.stopGrade||'NONE');if(target==='NONE')return null;
  const targetPower=Number(gradeOrder[target]||999);
  return results.map(x=>x?.card).find(card=>Number(gradeOrder[String(card?.grade||'').toUpperCase()]||0)>=targetPower)||null;
}
function collectAutoDrawBatch(results=[]){
  autoDrawState.completedRuns+=1;autoDrawState.totalCards+=results.length;
  const pack=getPack(autoDrawState.packId);autoDrawState.spentCoins+=Math.max(0,Number(pack?.price||0))*autoDrawState.count;
  results.forEach(item=>{const card=item?.card,grade=String(card?.grade||'').toUpperCase();if(!grade)return;autoDrawState.gradeCounts[grade]=Number(autoDrawState.gradeCounts[grade]||0)+1;if(Number(gradeOrder[grade]||0)>=Number(gradeOrder.SSR)){autoDrawState.highGradeHits.unshift({grade,title:String(card?.title||card?.name||'카드'),duplicate:Boolean(item?.duplicate)});autoDrawState.highGradeHits=autoDrawState.highGradeHits.slice(0,18)}});
}
function autoDrawSummaryMarkup(){
  const grades=Object.entries(autoDrawState.gradeCounts).sort((a,b)=>Number(gradeOrder[b[0]]||0)-Number(gradeOrder[a[0]]||0));
  return `<div class="auto-draw-summary-stats"><div><small>완료 횟수</small><b>${autoDrawState.completedRuns}회</b></div><div><small>획득 카드</small><b>${Number(autoDrawState.totalCards).toLocaleString()}장</b></div><div><small>사용 코인</small><b>${Number(autoDrawState.spentCoins).toLocaleString()}</b></div><div><small>진행 시간</small><b>${autoDrawFormatTime(Date.now()-autoDrawState.startedAt)}</b></div></div><div class="auto-draw-grade-summary">${grades.map(([grade,value])=>`<span class="grade-${grade.toLowerCase()}"><b>${escapeHtml(grade)}</b>${Number(value).toLocaleString()}장</span>`).join('')||'<span>획득 결과 없음</span>'}</div>${autoDrawState.highGradeHits.length?`<div class="auto-draw-high-list"><h3>SSR 이상 획득 기록</h3>${autoDrawState.highGradeHits.map(row=>`<div><b>${escapeHtml(row.grade)}</b><span>${escapeHtml(row.title)}</span><small>${row.duplicate?'중복':'신규'}</small></div>`).join('')}</div>`:''}`;
}
function finishOfficialAutoDraw(reason='자동 뽑기 완료',detail=''){
  if(!autoDrawState.active)return;
  clearAutoDrawTimer();autoDrawState.active=false;autoDrawState.stopRequested=false;releaseAutoDrawLock();document.getElementById('autoDrawDock')?.remove();
  const modal=document.getElementById('modal');modal.className='modal show auto-draw-summary-modal';
  modal.innerHTML=`<div class="modal-panel auto-draw-summary-panel"><p class="eyebrow">AUTO DRAW REPORT</p><h2>${escapeHtml(reason)}</h2>${detail?`<p class="auto-draw-finish-detail">${escapeHtml(detail)}</p>`:''}${autoDrawSummaryMarkup()}<div class="auto-draw-summary-actions"><button type="button" class="btn" id="autoDrawSummaryConfirm">확인</button><button type="button" class="btn secondary" id="autoDrawSummaryAgain" ${autoDrawState.completedRuns?'':'disabled'}>같은 설정으로 다시 시작</button></div></div>`;
  const snapshot={packId:autoDrawState.packId,prefs:{...autoDrawState.prefs}};
  document.getElementById('autoDrawSummaryConfirm').onclick=()=>renderShell('buy');
  const again=document.getElementById('autoDrawSummaryAgain');if(again)again.onclick=()=>{modal.className='modal';modal.innerHTML='';startOfficialAutoDraw(snapshot.packId,snapshot.prefs)};
}
function renderAutoDrawProcessing(pack,count){
  const modal=document.getElementById('modal');modal.className='modal show opening-modal auto-draw-processing-modal';
  modal.innerHTML=`<div class="modal-panel auto-draw-processing-panel"><div class="auto-draw-loader"><i></i><i></i><i></i></div><p class="eyebrow">AUTO DRAW PROCESSING</p><h2>${escapeHtml(pack.name)} · ${count}장</h2><p id="autoDrawProcessingMessage">서버에서 카드 지급 결과를 확정하고 있습니다.</p><small id="autoDrawProcessingStep">${autoDrawState.completedRuns+1} / ${autoDrawState.targetRuns}회차</small><button type="button" class="btn secondary" id="stopAutoDrawProcessing">현재 개봉 후 중지</button></div>`;
  document.getElementById('stopAutoDrawProcessing').onclick=requestStopAutoDraw;
}
function scheduleOfficialAutoDrawNext(){
  if(!autoDrawState.active)return;
  clearAutoDrawTimer();
  if(document.hidden){
    updateAutoDrawDock('백그라운드 중지 · 화면 복귀 후 다음 배치 진행');
    autoDrawState.visibilityHandler=()=>{if(document.hidden||!autoDrawState.active)return;clearAutoDrawTimer();scheduleOfficialAutoDrawNext()};
    document.addEventListener('visibilitychange',autoDrawState.visibilityHandler);
    return;
  }
  const v21Bulk1000=autoDrawState.prefs?.source==='V21_BULK_1000';
  // D1은 쓰기가 직렬화되므로 다수 자동 뽑기가 4초 경계에 맞물리지 않게 최소 간격과 지터를 둔다.
  // V21 1000장은 영수증 기반 100장 직렬 큐이므로 정상 응답 사이에 인위적인 대기를 두지 않는다.
  // 혼잡이 감지된 경우에만 adaptiveDelayMs가 그대로
  // 우선하여 D1 backoff와 동일 요청 복구 계약을 보존한다.
  const configuredDelay=v21Bulk1000?0:Math.max(6000,Number(autoDrawState.prefs?.delayMs||6000));
  const baseDelay=v21Bulk1000?configuredDelay:randomizedPollDelay(configuredDelay,Math.min(1500,configuredDelay*0.2));
  const adaptiveDelay=Math.max(0,Number(autoDrawState.adaptiveDelayMs||0));
  const protectionBreak=!v21Bulk1000&&autoDrawState.completedRuns>0&&autoDrawState.completedRuns%50===0;
  const delay=protectionBreak?Math.max(baseDelay,adaptiveDelay,20000):Math.max(baseDelay,adaptiveDelay);
  const label=protectionBreak?`서버 보호 휴식 ${(delay/1000).toFixed(0)}초`:adaptiveDelay>baseDelay?`혼잡 완화 대기 ${(delay/1000).toFixed(0)}초`:v21Bulk1000?'다음 100장 배치 준비':`다음 개봉까지 ${(delay/1000).toFixed(1)}초`;
  updateAutoDrawDock(label);
  autoDrawState.timer=setTimeout(()=>{autoDrawState.timer=null;runOfficialAutoDrawNext()},delay);
}
function handleOfficialAutoDrawBatch(results=[]){
  autoDrawState.transientRetries=0;
  autoDrawState.adaptiveDelayMs=Math.max(0,Math.floor(Number(autoDrawState.adaptiveDelayMs||0)*0.72)-1000);
  const v21Bulk1000=autoDrawState.prefs?.source==='V21_BULK_1000',finishDelay=v21Bulk1000?0:null;
  collectAutoDrawBatch(results);const hit=autoDrawHitStopGrade(results);updateAutoDrawDock(`${autoDrawState.completedRuns}회차 지급 완료`);
  if(autoDrawState.stopRequested){autoDrawState.timer=setTimeout(()=>finishOfficialAutoDraw('자동 뽑기 중지','현재 진행 중이던 개봉까지 정상 지급했습니다.'),finishDelay??700);return}
  if(hit){autoDrawState.timer=setTimeout(()=>finishOfficialAutoDraw(`${autoDrawStopLabel(autoDrawState.prefs.stopGrade)} 획득으로 정지`,`${hit.title||hit.name||'카드'} 획득`),finishDelay??900);return}
  if(autoDrawState.completedRuns>=autoDrawState.targetRuns){autoDrawState.timer=setTimeout(()=>finishOfficialAutoDraw('설정한 자동 뽑기를 완료했습니다.'),finishDelay??900);return}
  scheduleOfficialAutoDrawNext();
}
async function runOfficialAutoDrawNext(){
  if(!autoDrawState.active)return;
  if(autoDrawState.stopRequested)return finishOfficialAutoDraw('자동 뽑기 중지');
  if(autoDrawState.completedRuns>=autoDrawState.targetRuns)return finishOfficialAutoDraw('설정한 자동 뽑기를 완료했습니다.');
  const pack=getPack(autoDrawState.packId);if(!pack)return finishOfficialAutoDraw('자동 뽑기 오류','카드팩 정보를 불러오지 못했습니다.');
  const cost=Math.max(0,Number(pack.price||0))*autoDrawState.count,balance=Math.max(0,Number(loadUser()?.coin||0));
  if(balance<cost)return finishOfficialAutoDraw('코인 부족으로 자동 종료',`${autoDrawState.count}장 개봉에 ${Number(cost).toLocaleString()}코인이 필요합니다.`);
  updateAutoDrawDock(`${autoDrawState.completedRuns+1}회차 개봉 요청 중`);
  await openPack(pack.id,autoDrawState.count,cost,{autoRun:true});
}

function bindView(tab) {
  if(tab==='season'){
    const entry=pendingSeasonRead;
    pendingSeasonRead=null;
    window.SeasonS1?.bind(entry);
  }
  if(tab==='hideout')void window.PersonalHideout?.bind(loadUser());
  if(tab==='prison')bindPrisonView();
  if(tab==='coup')window.CoupPalace?.bind();
  if(tab==='buy'){bindNewHyperdriveShop();loadPrimeDrawShop('equipment');loadPrimeDrawShop('suit_core');}
  if(tab==='inventory')loadInventory();
  if(tab==='character'&&typeof window.bindCharacterView==='function')window.bindCharacterView();
  if(tab==='avatar'&&typeof window.bindAvatarShopView==='function')window.bindAvatarShopView();
  if(tab==='workshop'&&typeof window.bindWorkshopView==='function')window.bindWorkshopView();
  if(tab==='alchemy'&&typeof window.bindAlchemyView==='function')window.bindAlchemyView();
  if(tab==='scrapyard'&&typeof window.bindScrapyardView==='function')window.bindScrapyardView();
  if(tab==='soopketland')window.bindSoopketLandView?.();
  if(tab==='evolution'&&typeof window.bindEvolutionView==='function')window.bindEvolutionView();
  if(tab==='iconfusion')window.IconFusion.mount();
  if(tab==='upgrade'&&typeof window.bindBulkEnhancementView==='function')window.bindBulkEnhancementView();
  if(tab==='magic')loadMagicView();
  if(tab==='messages'){document.getElementById('openWagoVerify')?.addEventListener('click',openWagoVerification);document.getElementById('openSoopWatchConsent')?.addEventListener('click',()=>openSoopWatchConsent());loadMessages();}
  if(tab==='dailyquest')loadDailyQuest();
  if(tab==='comeback')loadComeback();
  const accountBtn=document.getElementById('playerAccountBtn'); if(accountBtn) accountBtn.onclick=showAccountPanel;
  document.querySelectorAll('.pack-choice').forEach(button => button.onclick = () => { selectedPackId = button.dataset.packId; renderShell('buy'); });
  document.querySelectorAll('.draw').forEach(b => b.onclick = () => openPack(b.dataset.packId, Number(b.dataset.count), Number(b.dataset.cost)));
  document.querySelectorAll('.superstar-draw').forEach(b => b.onclick = () => openSuperstarPack(b.dataset.packId, Number(b.dataset.cost),Number(b.dataset.count||1)));
  document.querySelectorAll('[data-superstar-bulk]').forEach(b=>b.onclick=()=>openSuperstarBulk(Number(b.dataset.superstarBulk)));
  document.querySelectorAll('.auto-draw-config').forEach(b=>b.onclick=()=>openAutoDrawSetup(b.dataset.packId,Number(b.dataset.defaultCount||20)));
  document.querySelectorAll('.recent-item').forEach(b => b.onclick = () => showDetail(b.dataset.cardId));
  const goDex=document.getElementById('goDex'); if(goDex)goDex.onclick=()=>renderShell('dex');
  const claim = document.getElementById('claimAttendance');
  if (claim) claim.onclick = claimAttendance;
  const couponForm=document.getElementById('couponForm');
  if(couponForm)couponForm.addEventListener('submit',event=>{event.preventDefault();void redeemCoupon()});
  if(tab==='rank'){document.querySelectorAll('[data-rank-mode]').forEach(b=>b.onclick=()=>loadRankHub(b.dataset.rankMode));loadRankHub('pvp');}
  if(tab==='battle'){document.querySelectorAll('.pve-mode-btn[data-pve-mode]').forEach(b=>b.onclick=()=>switchPveMode(b.dataset.pveMode));window.PveCommandV2Live?.syncModeNavigation();loadBattleView();}
  if(tab==='pvp') loadPvpView();
  if(tab==='classicColosseum'){const root=document.getElementById('classicColosseumRoot');void import('/js/classic-colosseum-v1.mjs?v=20261027-v2').then(m=>{if(root?.isConnected)return m.mountClassicColosseum({root,ensureBattle:()=>ensureFeatureResources('battleV2'),api:(path,options={})=>apiRequest(path,{...options,...(options.body?{body:JSON.stringify(options.body)}:{})},{ttl:0,microcache:false,timeoutMs:30000})});}).catch(error=>{if(root?.isConnected)root.textContent=error.message;});}
  if(tab==='duo'){const root=document.getElementById('rankedDuoRoot');void import('/js/ranked-duo-v1.mjs?rankedShop=20261101-v1&v=20261020-start2').then(m=>{if(root?.isConnected)return m.mountRankedDuo({root,userId:loadUser()?.serverUserId,onWallet:wallet=>{const u=loadUser();if(u&&Number(u.serverUserId)===wallet.userId&&Number.isFinite(wallet.coin)&&Number.isFinite(wallet.cardShards))saveUser({...u,coin:wallet.coin,cardShards:wallet.cardShards});},navigate:()=>{pvpState.tab='deck';renderShell('pvp');},ensureBattle:()=>ensureFeatureResources('battleV2'),api:(path,options={})=>apiRequest(path,{...options,...(options.body?{body:JSON.stringify(options.body)}:{})},{ttl:0,microcache:false,timeoutMs:30000})});}).catch(error=>{if(root?.isConnected)root.textContent=error.message;});}
  void import('/js/clan-war-reform-v1.mjs?v=20261005-balance-v3&clanResume=20261025').then(m=>m.connect({apiRequest,clearApiCache,renderShell})).catch(()=>{});
  void import('/js/clan-faction-v1.mjs?v=20261005-executives').then(m=>m.connect({apiRequest,clearApiCache,renderShell,ensureFeatureResources,prepareImmediateBattleV3Entry,ensureBattleSoundButton,battleSfx})).catch(()=>{});
  if(tab==='clan'&&typeof window.ClanV1?.bind==='function')window.ClanV1.bind({apiRequest,clearApiCache,renderShell,ensureFeatureResources,prepareImmediateBattleV3Entry,ensureBattleSoundButton,battleSfx});
  if(tab==='mineral') loadMineralExchange();
  if(tab==='auction'&&typeof window.bindAuctionHouseView==='function')window.bindAuctionHouseView();
  if(tab==='dex') {
    syncCollectionFromServer({rerender:true});
    const bulkEnhancementEntry=document.getElementById('dexBulkEnhancementBtn');if(bulkEnhancementEntry)bulkEnhancementEntry.onclick=()=>renderShell('upgrade');
    document.querySelectorAll('.dex-fold-button').forEach(h=>h.onclick=()=>{const section=h.closest('.dex-section'),opening=section?.classList.contains('collapsed');if(opening)materializeDexSection(section);section?.classList.toggle('collapsed')});
    const dexSections=document.getElementById('dexSections');if(dexSections)dexSections.onclick=event=>{const card=event.target.closest('.card-frame');if(card)showDetail(card.dataset.id)};
    const search=document.getElementById('dexSearch'),filter=document.getElementById('gradeFilter'),sort=document.getElementById('dexSort'),favoriteOnly=document.getElementById('favoriteMemberOnly');
    const apply=()=>{
      const prefs=loadDexPrefs(),q=search.value.trim().toLowerCase(),g=filter.value,user=loadUser(),owned=ownedIds(user);
      const visible=collectionSurfaceCards(cards,user),members=groupDexMembers(visible,owned),matchedIds=new Set(),matchedMembers=new Set();
      for(const card of visible){
        if((g&&card.grade!==g)||(q&&!card.title.toLowerCase().includes(q)&&!card.name.toLowerCase().includes(q)))continue;
        matchedIds.add(card.id);matchedMembers.add(card.name);
      }
      for(const section of document.querySelectorAll('.dex-section')){
        const member=section.dataset.member,matched=matchedMembers.has(member);
        if((q||g)&&matched)materializeDexSection(section,user,members.get(member).list,owned);
        if(section.dataset.dexMaterialized==='1')for(const el of section.querySelectorAll('.card-frame'))el.style.display=matchedIds.has(el.dataset.id)?'':'none';
        section.style.display=matched&&(!prefs.favoriteOnly||section.classList.contains('favorite-member'))?'':'none';
        if(q||g)section.classList.remove('collapsed');
      }
      if(prefs.search!==search.value||prefs.grade!==g){prefs.search=search.value;prefs.grade=g;saveDexPrefs(prefs);}
    };
    document.querySelectorAll('.dex-member-favorite').forEach(button=>button.onclick=e=>{e.stopPropagation();const prefs=loadDexPrefs(),name=button.dataset.favoriteMember,list=new Set(prefs.favoriteMembers||[]);list.has(name)?list.delete(name):list.add(name);prefs.favoriteMembers=[...list];saveDexPrefs(prefs);renderShell('dex')});
    search.oninput=apply;filter.onchange=apply;sort.onchange=()=>{const prefs=loadDexPrefs();prefs.sort=sort.value;saveDexPrefs(prefs);renderShell('dex')};favoriteOnly.onclick=()=>{const prefs=loadDexPrefs();prefs.favoriteOnly=!prefs.favoriteOnly;saveDexPrefs(prefs);renderShell('dex')};const uniqueLegend=document.querySelector('[data-scroll-unique]');if(uniqueLegend)uniqueLegend.onclick=()=>{let first=document.querySelector('.dex-card-display .deck-ability-icon, .card-unique-badge');if(!first){const uniqueCard=collectionSurfaceCards(cards,loadUser()).find(card=>card.uniqueAbility),section=[...document.querySelectorAll('.dex-section')].find(node=>node.dataset.member===uniqueCard?.name);materializeDexSection(section);first=[...section?.querySelectorAll('.card-frame')||[]].find(node=>node.dataset.id===uniqueCard?.id)?.querySelector('.deck-ability-icon, .card-unique-badge')}if(first){first.closest('.dex-section')?.classList.remove('collapsed');first.scrollIntoView({behavior:'smooth',block:'center'});setTimeout(()=>first.classList.add('pulse'),300);setTimeout(()=>first.classList.remove('pulse'),1700)}};apply();
  }
}

function legacyClaimAttendance() {
  const user = loadUser();
  if (!canClaimAttendance(user)) return alert('오늘 접속 보상은 이미 받았습니다.');
  user.coin += 500;
  user.attendance.lastClaimDate = kstDateKey();
  user.attendance.totalDays = (user.attendance.totalDays || 0) + 1;
  saveUser(user);
  alert('오늘의 접속 보상 500코인을 받았습니다.');
  renderShell('attendance');
}

function makeDraws(pack, count) {
  const result=[];
  for(let i=0;i<count;i++) result.push(pickCard(pack));
  if(count===100){for(let start=0;start<100;start+=10){const block=result.slice(start,start+10);if(!block.some(c=>gradeOrder[c.grade]>=gradeOrder[pack.guarantee10]))result[start+9]=pickCard(pack,pack.guarantee10)}}
  const guarantee = count === 20 ? pack.guarantee20 : null;
  if (guarantee && !result.some(c => gradeOrder[c.grade] >= gradeOrder[guarantee])) result[result.length-1] = pickCard(pack, guarantee);
  return result.sort((a,b)=>gradeOrder[b.grade]-gradeOrder[a.grade]);
}

function openPack(packId, count, cost) {
  if(['hyper','premium'].includes(String(packId)))return showSupplyNotice('이 카드팩은 개봉할 수 없습니다.',true);
  const user=loadUser(), pack=getPack(packId);
  if(!cards.length)return alert('카드 데이터를 불러오지 못했습니다.');
  if(user.coin<cost)return alert('코인이 부족합니다.');
  const draws=makeDraws(pack,count), modal=document.getElementById('modal');
  modal.className='modal show opening-modal';
  modal.innerHTML=`<div class="modal-panel draw-stage opening-panel"><p class="eyebrow">PACK OPENING</p><h2>${escapeHtml(pack.name)} · ${count}장</h2><div class="pack-open pack-opening">${packArt(pack)}<div class="tear-line"></div><div class="flash"></div></div><p class="message opening-message">봉투가 강하게 흔들립니다...</p></div>`;
  setTimeout(()=>{ const el=document.querySelector('.opening-message'); if(el)el.textContent='빛이 터져 나오고 있습니다...'; },650);
  setTimeout(()=>document.querySelector('.pack-opening')?.classList.add('tearing'),1050);
  setTimeout(()=>{
    user.coin-=cost;
    const owned=ownedIds(user), results=draws.map(card=>{ const duplicate=owned.has(card.id); const shardGained=duplicate?(shardReward[card.grade]||0):0; user.history.push({cardId:card.id,packId:pack.id,at:new Date().toISOString(),duplicate}); user.quantities[card.id]=(user.quantities[card.id]||0)+1; if(duplicate) user.cardShards=(user.cardShards||0)+shardGained; if(!duplicate){user.owned.push(card.id);owned.add(card.id);} return {card,duplicate,shardGained}; });
    saveUser(user);
    modal.className='modal show results-modal';
    modal.innerHTML=`<div class="modal-panel multi-result-panel"><div class="result-head"><div><p class="eyebrow">PACK RESULT</p><h2>${escapeHtml(pack.name)} · ${count}장 획득</h2></div><button class="icon-close" id="closeResult">×</button></div><div class="result-actions result-actions-top"><button class="btn" id="drawAgain">같은 팩 다시 뽑기</button><button class="btn secondary" id="confirmResult">확인</button></div><div class="result-grid count-${count}">${results.map(({card,duplicate,shardGained=0,masterStarGained=0})=>`<div class="result-item"><span class="result-label ${duplicate?'dupe':'new'}">${duplicate?(masterStarGained?`<b>마스터의 별 +${masterStarGained}</b><small>카드 조각 +${shardGained}</small>`:`카드 조각 +${shardGained}`):'NEW'}</span>${cardHtml(card,true,'result-card',user)}</div>`).join('')}</div></div>`;
    document.querySelectorAll('.result-card').forEach(c=>c.onclick=()=>showDetail(c.dataset.id));
    document.getElementById('closeResult').onclick=document.getElementById('confirmResult').onclick=()=>renderShell('buy');
    document.getElementById('drawAgain').onclick=()=>{ modal.className='modal'; openPack(pack.id,count,cost); };
  },1550);
}

function uniqueAbilityStats(card){
  const x=card?.uniqueAbility;if(!x)return [];
  return [
    {key:'attack',label:'공격',icon:'⚔',value:Number(x.attackPercent||0)},
    {key:'defense',label:'방어',icon:'◆',value:Number(x.defensePercent||0)},
    {key:'speed',label:'속도',icon:'↯',value:Number(x.speedPercent||0)},
    {key:'hp',label:'HP',icon:'♥',value:Number(x.hpPercent||0)}
  ];
}
function uniqueAbilityDominant(card){
  const x=card?.uniqueAbility||card;if(!x)return null;
  const stats=uniqueAbilityStats({uniqueAbility:x}),highest=Math.max(...stats.map(stat=>Number(stat.value||0)));
  if(!(highest>0))return null;
  return stats.find(stat=>Number(stat.value||0)===highest)||null;
}
function uniqueAbilityTypeInfo(card){
  const dominant=uniqueAbilityDominant(card);
  return dominant?{...dominant,typeLabel:`${dominant.label}형`,typeClass:`unique-type-${dominant.key}`}:{key:'',label:'',icon:'◇',value:0,typeLabel:'고유',typeClass:'unique-type-none'};
}
function uniqueAbilityScopeText(x){
  const scopes=[];if(x?.scopes?.pve)scopes.push('PVE · 무한의탑 · 레이드');if(x?.scopes?.pvp)scopes.push('PVP');if(x?.scopes?.captain)scopes.push('대장전');return scopes.join(' / ')||'적용 콘텐츠 없음';
}
function uniqueAbilityBadgeHtml(card,classes=''){
  const x=card?.uniqueAbility;if(!x||/(?:detail-card|special-reveal|battle-fighter|raid-combat|raid-mini|captain-combat|captain-v3-combat)/.test(String(classes)))return '';
  const type=uniqueAbilityTypeInfo(card);
  return `<span class="card-unique-badge ${type.typeClass} ${x.ownerTest?'owner-test':''}" data-card-profile="${escapeHtml(String(card.id))}" role="button" tabindex="0" aria-label="${escapeHtml(card.title||'카드')} ${escapeHtml(type.typeLabel)} 고유 효과 보기"><i>◇</i><b>${escapeHtml(type.typeLabel)}</b></span>`;
}
function uniqueAbilityInlineHtml(card,classes=''){
  const x=card?.uniqueAbility;if(!x)return '';
  const type=uniqueAbilityTypeInfo(card),dominant=uniqueAbilityDominant(card),stats=uniqueAbilityStats(card).filter(stat=>stat.value!==0).sort((a,b)=>Number(b.value)-Number(a.value)).slice(0,2);
  return `<span class="card-ability-inline ${type.typeClass} ${classes} ${x.ownerTest?'owner-test':''}" data-card-profile="${escapeHtml(String(card.id))}" role="button" tabindex="0"><i>◇</i><b>${x.ownerTest?'TEST · ':''}${escapeHtml(type.typeLabel)}</b>${stats.map(stat=>`<em class="${dominant?.key===stat.key?'dominant':''}">${stat.icon} ${stat.value>0?'+':''}${stat.value}%</em>`).join('')}<u>상세</u></span>`;
}

function uniqueAbilityDeckChipHtml(card,classes=''){
  const x=card?.uniqueAbility;if(!x)return '';
  const type=uniqueAbilityTypeInfo(card),dominant=uniqueAbilityDominant(card),value=Number(dominant?.value||0);
  return `<span class="deck-type-chip ${type.typeClass} ${classes} ${x.ownerTest?'owner-test':''}" data-card-profile="${escapeHtml(String(card.id))}" role="button" tabindex="0"><i>◇</i><b>${escapeHtml(type.typeLabel)}</b>${value?`<em>${value>0?'+':''}${value}%</em>`:''}</span>`;
}
function deckBuilderStatusMeta(card,user=loadUser()){
  const level=Number(user?.breakthroughs?.[card.id]||0),limited=card.limitedTotal!==null&&card.limitedTotal!==undefined;
  return `<span class="deck-meta-pill breakthrough">돌파 ★${level}</span><span class="deck-meta-pill grade">${escapeHtml(card.grade||card.rarity||'C')}</span><span class="deck-meta-pill edition">${limited?'한정판':'일반'}</span>${powerTypeIndicatorHtml(card,'deck-meta-power-type')}`;
}
function deckBuilderListCardHtml(card,user=loadUser(),powerValue=0,mode='pve-pick'){
  const secondary=escapeHtml(card.name||'');
  const powerText=Math.max(0,Number(powerValue||0)).toLocaleString();
  const isSlot=String(mode).includes('slot');
  return `<div class="deck-builder-card-body ${escapeHtml(mode)}">
    <div class="deck-builder-thumb-wrap"><img class="deck-builder-thumb" src="${card.image}" alt="${escapeHtml(card.title)}" style="object-position:${Number(card.focusX??50)}% ${Number(card.focusY??50)}%"></div>
    <div class="deck-builder-copy">
      <div class="deck-builder-head"><div class="deck-builder-title-box">${secondary?`<small>${secondary}</small>`:''}<b>${escapeHtml(card.title)}</b></div><strong class="deck-builder-power">${powerText}</strong></div>
      <div class="deck-builder-meta">${deckBuilderStatusMeta(card,user)}</div>
      <div class="deck-builder-chip-row">${uniqueAbilityDeckChipHtml(card,'deck-builder-chip')}${!card.uniqueAbility?'<span class="deck-type-chip deck-type-none"><b>기본형</b></span>':''}${isSlot?'<span class="deck-slot-action">클릭해서 제외</span>':''}</div>
    </div>
  </div>`;
}
function uniqueAbilityDetailHtml(card){
  const x=card?.uniqueAbility;if(!x)return '<div class="card-unique-empty"><i>◇</i><b>설정된 고유 능력이 없습니다.</b><span>고유 능력이 활성화된 카드에는 도감과 덱 화면에 전용 배지가 표시됩니다.</span></div>';
  const type=uniqueAbilityTypeInfo(card),dominant=uniqueAbilityDominant(card),stat=({key,label,icon,value})=>`<article class="unique-stat unique-${key} ${dominant?.key===key?'dominant':''}"><i>${icon}</i><span>${label}${dominant?.key===key?'<em>대표 발동</em>':''}</span><b>${value>0?'+':''}${value}%</b></article>`;
  return `<section class="card-unique-ability ${type.typeClass} ${x.ownerTest?'owner-test':''}"><div class="unique-ability-head"><div><small>${x.ownerTest?'OWNER TEST · ':''}UNIQUE ABILITY</small><h3>${escapeHtml(type.typeLabel)} · ${escapeHtml(x.effectName||'카드 고유 능력')}</h3></div><em>${x.ownerTest?'TEST MODE':'ACTIVE'}</em></div>${x.ownerTest?'<div class="unique-owner-notice"><b>OWNER 테스트 중</b><span>일반 유저에게는 아직 공개·적용되지 않는 능력치입니다.</span></div>':''}<div class="unique-ability-stats">${uniqueAbilityStats(card).map(stat).join('')}</div>${x.effectDescription?`<div class="unique-effect-copy"><small>ABILITY DESCRIPTION</small><p>${escapeHtml(x.effectDescription)}</p></div>`:'<div class="unique-effect-copy muted"><small>ABILITY DESCRIPTION</small><p>등록된 고유 효과 설명이 없습니다.</p></div>'}<div class="unique-scope"><small>적용 콘텐츠</small><b>${escapeHtml(uniqueAbilityScopeText(x))}</b></div><footer><span>공격·방어·속도·HP 수치는 모두 전투 계산에 반영됩니다.</span><b>${dominant?`${escapeHtml(type.typeLabel)} · ${dominant.value>0?'+':''}${dominant.value}% 대표 이펙트 발동`:'대표 발동 이펙트 없음'}</b></footer></section>`;
}

function uniqueBattleEvents(uniquePayload){
  return Array.isArray(uniquePayload?.battleEffects?.events)?uniquePayload.battleEffects.events:[];
}
function uniqueBattleCardIndex(cards,cardId){
  if(!Array.isArray(cards))return -1;
  return cards.findIndex(card=>String(card?.id||card?.card_id||'')===String(cardId||''));
}
async function playUniqueBattleEventSequence(stage,phase,msg,uniquePayload,cards=[],enemy=false){
  const events=uniqueBattleEvents(uniquePayload).slice(0,6);
  if(!events.length||!stage||!phase)return;
  for(const event of events){
    const type=String(event?.type||'').toUpperCase();
    const index=uniqueBattleCardIndex(cards,event?.cardId);
    if(index>=0){
      const trigger=type==='DEFENSE'?'defense':type==='HP'?'low-hp':'attack';
      battleTriggerUniqueFx(stage,index,trigger,enemy);
    }
    phase.textContent=`${enemy?'ENEMY ':'UNIQUE '} ${event?.label||'효과'} 발동`;
    if(msg)msg.innerHTML=`<span>${escapeHtml(event?.cardTitle||'카드')} · ${escapeHtml(event?.summary||'고유 효과 발동')}</span>`;
    await battleSleep(type==='HP'?620:460);
  }
}
window.SoopBattleFxV1698={fighterHtml:battleFighterHtml,playUnique:playUniqueBattleEventSequence,triggerUnique:battleTriggerUniqueFx,burst:battleBurst};

function deckAbilityIconHtml(card,classes=''){
  if(!/(?:pve-deck-card-display|pvp-card-display|dex-card-display|rift-start-card|rift-card-display)/.test(String(classes)))return '';
  const dominant=uniqueAbilityDominant(card);
  if(!dominant)return '';
  const icon=dominant.key==='attack'?'⚔':dominant.key==='defense'?'⬡':dominant.key==='speed'?'↯':'♥';
  const type=uniqueAbilityTypeInfo(card);
  return `<span class="deck-ability-icon ${type.typeClass} ${card?.uniqueAbility?.ownerTest?'owner-test':''}" aria-label="${escapeHtml(type.typeLabel)}"><i>${icon}</i></span>`;
}

let drawResultRenderCount=0;
function responsiveCardImageMarkup(card,{enabled=false,loading='lazy',fetchPriority='auto'}={}){
  const source=String(card?.image||'').trim(),normalized=source.replaceAll('\\','/').replace(/^\/+/, '').split('?',1)[0],base=enabled?window.CNineResponsiveCardImages?.[normalized]:'';
  const image=`<img loading="${loading}" fetchpriority="${fetchPriority}" decoding="async" src="${escapeHtml(source)}" alt="${escapeHtml(card?.title||'카드')}" style="object-position:${Number(card?.focusX??50)}% ${Number(card?.focusY??50)}%">`;
  if(!base)return image;
  const sizes='(max-width:480px) 44vw, (max-width:980px) 30vw, 176px';
  return `<picture class="responsive-card-picture"><source type="image/avif" srcset="${base}-192.avif 192w, ${base}-384.avif 384w" sizes="${sizes}"><source type="image/webp" srcset="${base}-192.webp 192w, ${base}-384.webp 384w" sizes="${sizes}">${image}</picture>`;
}
function cardHtml(card, owned, classes='', user=loadUser()) {
  if(String(card.grade||card.rarity||'').toUpperCase()==='ICON'&&window.IconFusion)return window.IconFusion.cardHtml(card,owned,classes);
  const uniqueBadge=uniqueAbilityBadgeHtml(card,classes);
  const normalizedGrade=String(card.grade||'').toUpperCase();
  const isFakerChampionship=String(card.id||'')===FAKER_CHAMPIONSHIP_CARD_ID;
  const dexCard=/dex-card-display/.test(String(classes));
  const rawQuantity=Number(user?.quantities?.[String(card.id)]??0);
  const ownedQuantity=Math.max(owned?1:0,Number.isFinite(rawQuantity)?Math.floor(rawQuantity):0);
  if(!owned)return `<article class="card-frame locked ${classes}" data-id="${card.id}"><div class="card-inner"><div class="card-art"><span class="missing">?</span></div><div class="card-footer"><div class="card-title-row"><div class="card-title">미획득 카드</div>${uniqueBadge}</div></div></div></article>`;
  const limited=card.limitedTotal!==null&&card.limitedTotal!==undefined;
  const remain=limited?Math.max(0,Number(card.limitedTotal)-Number(card.issuedCount||0)):null;
  const level=Number(user?.breakthroughs?.[card.id]||0);
  const breakthrough=level>0?` breakthrough-${level}`:'';
  const deckCard=/(?:pve-deck-card-display|pvp-card-display|rift-start-card|rift-card-display)/.test(String(classes));
  const iconCard=deckCard||dexCard;
  const topBadges=iconCard?`<div class="deck-card-top-badges">${deckAbilityIconHtml(card,classes)}${level>0?`<div class="breakthrough-badge">★${level}</div>`:''}</div>`:(level>0?`<div class="breakthrough-badge">★${level}</div>`:'');
  const furQuantity=dexCard&&normalizedGrade==='FUR'&&ownedQuantity>1?`<div class="dex-fur-quantity" aria-label="${ownedQuantity.toLocaleString('ko-KR')}장 보유"><small>보유</small><b>${ownedQuantity.toLocaleString('ko-KR')}장</b></div>`:'';
  const zenithAcquisition=dexCard&&owned&&normalizedGrade==='ZENITH'?`<div class="dex-zenith-acquisition" aria-label="제니스 획득 ${ownedQuantity.toLocaleString('ko-KR')}회, 중복 ${Math.max(0,ownedQuantity-1).toLocaleString('ko-KR')}회"><small>획득 ${ownedQuantity.toLocaleString('ko-KR')}회</small><b>중복 ${Math.max(0,ownedQuantity-1).toLocaleString('ko-KR')}회</b></div>`:'';
  const superstarQuantity=dexCard&&normalizedGrade==='SUPERSTAR'?`<div class="dex-superstar-quantity" aria-label="슈퍼스타 보유 ${ownedQuantity.toLocaleString('ko-KR')}장, 중복 ${Math.max(0,ownedQuantity-1).toLocaleString('ko-KR')}장"><small>보유 ${ownedQuantity.toLocaleString('ko-KR')}장</small><b>중복 ${Math.max(0,ownedQuantity-1).toLocaleString('ko-KR')}장</b></div>`:'';
  const revealCard=/(?:result-card|special-reveal-card-ui)/.test(String(classes));
  const bulkResultCard=/result-card/.test(String(classes))&&drawResultRenderCount>=100;
  const imageLoading=revealCard&&!bulkResultCard?'eager':'lazy',fetchPriority=revealCard&&!bulkResultCard?'high':bulkResultCard?'low':'auto';
  const superstarFrame=normalizedGrade==='SUPERSTAR'?'<img class="superstar-card-frame" src="assets/ui/card-frames/superstar-championship-frame-v1.webp?v=1-superstar-grade" alt="" aria-hidden="true">':'';
  const zenithFrame=normalizedGrade==='ZENITH'?'<img class="zenith-card-frame" src="assets/ui/card-frames/zenith-frame-concept-v2.png" alt="" aria-hidden="true">':'';
  const tierLevel=tierFrameLevel(normalizedGrade,level);
  // 페이커 챔피언십 카드는 전용 프레임을 유지한다. 단계 오라와 배지만 함께 나간다.
  const tierFrameSrc=tierLevel&&!isFakerChampionship?tierFrameSource(normalizedGrade,tierLevel):'';
  const tierFrame=tierFrameSrc?`<img class="tier-card-frame" src="${escapeHtml(tierFrameSrc)}" alt="" aria-hidden="true">`:'';
  const tierBadge=tierLevel?`<div class="tier-rank-badge">${TIER_RANK_LABELS[tierLevel]}</div>`:'';
  const tierClass=tierLevel?` bt-tier-${tierLevel}${tierFrameSrc?' has-tier-frame':''}`:'';
  const fakerFrame=isFakerChampionship?'<img class="faker-championship-frame" src="assets/ui/card-frames/faker-t1-championship-frame-v2.png" alt="" aria-hidden="true"><img class="faker-t1-mark" src="assets/ui/brands/t1-logo-red-official-cropped.png" alt="T1"><img class="faker-signature-mark" src="assets/ui/card-frames/faker-wordmark-clear-v2.svg" alt="FAKER"><span class="faker-t1-subtitle">THE UNKILLABLE DEMON KING</span>':'';
  return `<article class="card-frame grade-${normalizedGrade}${breakthrough}${tierClass}${isFakerChampionship?' faker-championship-card':''} ${classes}" data-id="${card.id}">${!deckCard&&limited?`<div class="limited-badge">한정판 ${remain}/${card.limitedTotal}</div>`:''}${topBadges}${furQuantity}${zenithAcquisition}${superstarQuantity}<div class="card-holo"></div><div class="breakthrough-effect"></div><div class="card-inner"><div class="card-header"><span>${normalizedGrade}${deckCard?'':powerTypeIndicatorHtml(card)}</span><b class="card-brand-mark"><img class="card-brand-logo" src="/assets/ui/brand/reverse-call-20261016/icon-128.png" alt="리버스콜" width="18" height="18" decoding="async"></b></div><div class="card-art">${responsiveCardImageMarkup(card,{enabled:iconCard,loading:imageLoading,fetchPriority})}</div><div class="card-footer"><div><small>${escapeHtml(card.name)}</small><div class="card-title-row"><div class="card-title">${escapeHtml(card.title)}</div>${iconCard?'':uniqueBadge}</div></div><img src="assets/ui/brand/reverse-call-20261016/icon-512.png" class="card-mini-logo" alt="리버스콜" loading="lazy" decoding="async"></div></div>${superstarFrame}${zenithFrame}${tierFrame}${fakerFrame}${tierBadge}</article>`;
}

function showDetail(id,initialTab='auto') {
  const user=loadUser(),card=cards.find(c=>String(c.id)===String(id));if(!card||collectionSurfaceCardHidden(card,user))return;
  if(String(card.grade||'').toUpperCase()==='ICON'&&window.IconRoles?.definition(card)){window.IconRoles.open(card);return;}
  const normalizedId=String(card.id),owned=ownedIds(user).has(normalizedId),history=user.history.find(x=>String(x.cardId)===normalizedId),modal=document.getElementById('modal');
  const level=Number(user.breakthroughs?.[normalizedId]||0),normalizedGrade=String(card.grade||'').trim().toUpperCase(),canBreak=owned&&normalizedGrade!=='ICON'&&(gradeOrder[normalizedGrade]||0)>=gradeOrder[breakthroughMinGrade],isZenith=normalizedGrade==='ZENITH',isSuperstar=normalizedGrade==='SUPERSTAR',maxLevel=normalizedGrade==='FUR'?15:HIGH_BREAKTHROUGH_GRADES.includes(normalizedGrade)?13:10,isHighStage=HIGH_BREAKTHROUGH_GRADES.includes(normalizedGrade)&&level>=10&&level<maxLevel,usesMasterStars=isZenith||isSuperstar||isHighStage,standardRule=user.breakthroughConfig?.[normalizedGrade]?.[level]||{cost:breakthroughCosts[level],rate:breakthroughRates[level]},highConfig=highBreakthroughConfigForGrade(user,normalizedGrade),highRule=highConfig?.steps?.[level-10],rule=isHighStage?highRule:standardRule,cost=level<maxLevel?Number(rule?.cost||0):null,successRate=level<maxLevel?Number(rule?.rate||0):null,duplicateCost=isHighStage?Math.max(0,Math.floor(Number(rule?.duplicateCards)||0)):0,heldCardQuantity=Math.max(owned?1:0,Math.floor(Number(user.quantities?.[normalizedId]||0)||0)),duplicateShortage=duplicateCost>0&&heldCardQuantity<duplicateCost+1,pityThreshold=isHighStage?Math.max(0,Math.floor(Number(rule?.pityThreshold)||0)):0,materialBalance=usesMasterStars?Number(user.masterStars||0):Number(user.cardShards||0),materialName=usesMasterStars?'마스터의 별':'카드 조각',highEnabled=highConfig?.enabled===true&&(normalizedGrade!=='FUR'||furClientExtendedAvailable(highConfig,level));
  const hasUnique=Boolean(card.uniqueAbility),uniqueType=uniqueAbilityTypeInfo(card),advancementUi=globalThis.CNineCardUniqueAdvancementV1937,showAdvancement=Boolean(advancementUi?.shouldExpose?.({card,owned,level,grade:normalizedGrade})),requestedTab=String(initialTab||'auto'),activeTab=requestedTab==='info'?'info':requestedTab==='advancement'&&showAdvancement?'advancement':hasUnique?'ability':'info',basePower=isSuperstar?Math.max(Number(battleState.config?.powerByGrade?.FUR??3200),Number(battleState.config?.powerByGrade?.ZENITH??5500))+10000:Number(card.basePower||0),specialPowerBonus=normalizedGrade==='FUR'&&normalizedId===FAKER_CHAMPIONSHIP_CARD_ID?FAKER_FLAT_POWER_BONUS:0,displayBasePower=basePower+specialPowerBonus,rawOwnedQuantity=Number(user.quantities?.[normalizedId]??0),ownedQuantity=Math.max(owned?1:0,Number.isFinite(rawOwnedQuantity)?Math.floor(rawOwnedQuantity):0),furOwned=normalizedGrade==='FUR'&&owned;
  const possessionText=furOwned?`${ownedQuantity.toLocaleString('ko-KR')}장 보유`:isZenith&&owned?`${ownedQuantity.toLocaleString('ko-KR')}회 · 중복 ${Math.max(0,ownedQuantity-1).toLocaleString('ko-KR')}회`:isSuperstar&&owned?`${ownedQuantity.toLocaleString('ko-KR')}장 보유 · 중복 ${Math.max(0,ownedQuantity-1).toLocaleString('ko-KR')}장`:owned?'보유 중':'미획득';
  const cardTitle=owned?escapeHtml(card.title):'미획득 카드',cardOwner=owned?escapeHtml(card.name):'도감 미등록',powerText=displayBasePower>0?displayBasePower.toLocaleString('ko-KR'):'-';
  const abilityPanel=hasUnique?(()=>{
    const x=card.uniqueAbility,dominant=uniqueAbilityDominant(card),stats=uniqueAbilityStats(card),statMax=Math.max(1,...stats.map(stat=>Math.abs(Number(stat.value||0)))),labels={attack:'ATTACK',defense:'DEFENSE',speed:'SPEED',hp:'HP'},icons={attack:'⚔',defense:'▣',speed:'ϟ',hp:'♥'};
    const statHtml=stats.map(stat=>{const value=Number(stat.value||0),meter=Math.min(100,Math.round(Math.abs(value)/statMax*100));return `<article class="cpv2-stat${dominant?.key===stat.key?' is-core':''}"><small>${labels[stat.key]||escapeHtml(stat.label)}</small><b>${value>0?'+':''}${value}%</b><i>${icons[stat.key]||''}</i><span class="cpv2-meter"><span style="width:${meter}%"></span></span></article>`}).join('');
    return `<section class="cpv2-panel${activeTab==='ability'?' is-active':''}" data-profile-panel="ability"${activeTab==='ability'?'':' hidden'}><div class="cpv2-ability-head"><div><span class="cpv2-section-label">${x.ownerTest?'OWNER TEST / ':''}UNIQUE ABILITY / ACTIVE</span><h2>${escapeHtml(x.effectName||`${uniqueType.typeLabel} 카드 고유 능력`)}</h2></div><strong>${dominant?`대표 효과 · ${escapeHtml(dominant.label)} ${dominant.value>0?'+':''}${dominant.value}%`:'대표 효과 없음'}</strong></div>${x.ownerTest?'<div class="cpv2-owner-notice"><b>OWNER 테스트 중</b><span>일반 유저에게는 아직 공개·적용되지 않는 능력치입니다.</span></div>':''}<div class="cpv2-stat-grid">${statHtml}</div><div class="cpv2-effect-copy"><span class="cpv2-section-label">ABILITY DESCRIPTION</span><p>${escapeHtml(x.effectDescription||'등록된 고유 효과 설명이 없습니다.')}</p></div><div class="cpv2-scope"><span>적용 콘텐츠</span><b>${escapeHtml(uniqueAbilityScopeText(x))}</b></div></section>`;
  })():'';
  const shortage=Number(materialBalance)<Number(cost||0)||duplicateShortage,autoHighPolicyBlocked=['FUR','ZENITH','SUPERSTAR'].includes(normalizedGrade)&&level>=10,autoDisabled=autoHighPolicyBlocked||duplicateCost>0;
  const materialPanel=owned&&canBreak&&level<maxLevel&&(!isHighStage||highEnabled)?`<div class="cpv2-material-grid"><article class="cpv2-material${materialBalance<cost?' is-short':''}"><small>${usesMasterStars?'MASTER STAR':'CARD SHARD'}</small><b>${materialBalance.toLocaleString('ko-KR')} / ${Number(cost||0).toLocaleString('ko-KR')}</b><em>${materialBalance<cost?'재료 부족':'재료 충족'}</em></article><article class="cpv2-material${duplicateShortage?' is-short':''}"><small>DUPLICATE CARD</small><b>${duplicateCost>0?`${heldCardQuantity.toLocaleString('ko-KR')} / ${(duplicateCost+1).toLocaleString('ko-KR')}장`:'불필요'}</b><em>${duplicateCost>0?(duplicateShortage?`같은 카드 ${duplicateCost+1}장 필요`:`중복 ${duplicateCost}장 소모`):'강화 대상만 유지'}</em></article><article class="cpv2-material"><small>SUCCESS RATE</small><b>${Number(successRate||0).toLocaleString('ko-KR')}%</b><em>실패 시 단계 유지</em></article><article class="cpv2-material"><small>GUARANTEE</small><b>${pityThreshold>0?`${pityThreshold}회 천장`:'미적용'}</b><em>${pityThreshold>0?'연속 실패 후 100%':'설정된 천장 없음'}</em></article></div><button type="button" class="cpv2-upgrade-action breakthrough-btn${shortage?' material-shortage':''}" id="breakthroughBtn" data-breakthrough-card="${escapeHtml(normalizedId)}" data-client-shortage="${shortage?'1':'0'}" data-auto-disabled="${autoDisabled?'1':'0'}"${shortage?' disabled':''}><span><small>${materialName} ${Number(cost||0).toLocaleString('ko-KR')}개${duplicateCost>0?` · 중복 카드 ${duplicateCost}장`:''} 소모</small><b>★${level+1} 강화 시도</b></span><strong>${shortage?'재료 부족':`${Number(successRate||0).toLocaleString('ko-KR')}%`}</strong></button><div class="cpv2-upgrade-note${shortage?' is-short':''}"><b>${shortage?'강화 조건 미충족':'강화 재료 확인'}</b><span>${duplicateShortage?`강화 대상 카드를 제외하고 같은 카드 ${duplicateCost}장이 더 필요합니다.`:`실패해도 단계는 유지되며 ${duplicateCost>0?'설정된 재료와 중복 카드가':'설정된 재료가'} 소모됩니다.`}</span></div>${autoDisabled?`<div class="cpv2-auto-row"><i></i><span><b>연속 강화</b><small>${autoHighPolicyBlocked?'FUR +11~+15, ZENITH·SUPERSTAR +11~+13은 카드 상세에서 한 단계씩 수동으로 진행합니다.':'중복 카드가 소모되는 고급 강화 구간은 한 단계씩 수동으로 진행합니다.'}</small></span><em>사용 불가</em></div>`:''}`:'';
  const unavailablePanel=!owned?'<div class="cpv2-state-panel"><small>LOCKED CARD</small><b>아직 획득하지 않은 카드입니다.</b><span>고유 능력은 미리 확인할 수 있지만 강화와 보유 정보는 획득 후 공개됩니다.</span></div>':normalizedGrade==='ICON'?'<div class="cpv2-state-panel"><small>ICON GRADE</small><b>기본 전투력 18만</b><span>아이콘은 추가 강화를 지원하지 않습니다.</span></div>':!canBreak?'<div class="cpv2-state-panel"><small>BREAKTHROUGH LOCKED</small><b>현재 등급은 강화할 수 없습니다.</b><span>SR 등급 이상 카드부터 강화 시스템을 이용할 수 있습니다.</span></div>':level>=maxLevel?`<div class="cpv2-state-panel is-max"><small>MAXIMUM BREAKTHROUGH</small><b>★${maxLevel} · 최대 강화 완료</b><span>현재 카드가 도달할 수 있는 최고 단계입니다.</span></div>`:isHighStage&&!highEnabled?`<div class="cpv2-state-panel"><small>HIGH BREAKTHROUGH</small><b>${escapeHtml(normalizedGrade)} 고급 강화 운영 준비 중</b><span>운영 설정이 활성화되면 즉시 강화 재료와 성공률이 표시됩니다.</span></div>`:'';
  const infoPanel=`<section class="cpv2-panel${activeTab==='info'?' is-active':''}" data-profile-panel="info"${activeTab==='info'?'':' hidden'}><header class="cpv2-upgrade-head"><div class="cpv2-upgrade-title"><small>${owned?'BREAKTHROUGH CONTROL':'CARD RECORD'}</small><h2>${owned?`${escapeHtml(normalizedGrade)} 카드 강화`:'카드 정보'}</h2></div><div class="cpv2-star-step"><span>★${level}</span><i></i><b>${level>=maxLevel?'MAX':`★${level+1}`}</b></div></header>${materialPanel||unavailablePanel}${isSuperstar?'<div class="cpv2-upgrade-note"><b>슈퍼스타 · 덱 최대 1장</b><span>+0~+13 각 강화 단계에서 FUR·ZENITH 중 높은 등급 전투력에 10,000을 더합니다. 장비·고유효과 등의 보정은 별도로 적용됩니다.</span></div>':''}<div class="cpv2-record-strip"><span><small>보유 상태</small><b>${escapeHtml(possessionText)}</b></span><span><small>전투력 유형</small><b>${escapeHtml(powerTypeIndicator(card)||'기본')}</b></span>${history?`<span><small>최초 획득</small><b>${escapeHtml(new Date(history.at).toLocaleDateString('ko-KR'))}</b></span>`:''}</div></section>`;
  const advancementPanel=showAdvancement?advancementUi.panelHtml({card,user,level,active:activeTab==='advancement'}):'';
  modal.className='modal show detail-modal card-profile-modal card-profile-v2-modal';
  modal.innerHTML=`<div class="modal-panel card-profile-v2" data-card-id="${escapeHtml(normalizedId)}"><header class="cpv2-topbar"><div class="cpv2-record"><span class="cpv2-record-index">C-${escapeHtml(normalizedId.toUpperCase().slice(0,8))}</span><span class="cpv2-record-copy"><small>REVERSE CALL / CARD ARCHIVE</small><b>보유 카드 상세 · 성장 관리</b></span></div><span class="cpv2-grade"><small>CARD CLASS</small><b>${escapeHtml(normalizedGrade||'?')}</b></span><button class="cpv2-close" type="button" id="closeDetail" aria-label="닫기">×</button></header><div class="cpv2-layout"><aside class="cpv2-card-wing"><div class="cpv2-card-stage">${cardHtml(card,owned,'detail-card cpv2-live-card',user)}</div><div class="cpv2-card-readout"><span><small>COMBAT PROFILE</small><b>${hasUnique?`${escapeHtml(uniqueType.typeLabel)} · 고유 능력 활성`:escapeHtml(powerTypeIndicator(card)||'기본형')}</b></span><strong>${powerText}</strong></div></aside><section class="cpv2-console"><header class="cpv2-identity"><div><small>${escapeHtml(normalizedGrade||'?')} / ${hasUnique?`${escapeHtml(uniqueType.key.toUpperCase())} CORE`:'CARD RECORD'}</small><h1>${cardTitle}</h1><p>${cardOwner} · ${escapeHtml(possessionText)}</p></div><div class="cpv2-power"><span>BASE POWER</span><b>${powerText}</b></div></header><nav class="cpv2-tabs${showAdvancement?' has-advancement':''}" role="tablist" aria-label="카드 상세 정보">${hasUnique?`<button type="button" role="tab" aria-selected="${activeTab==='ability'}" data-profile-tab="ability"><span class="cpv2-tab-index">01</span>고유 능력</button>`:''}<button type="button" role="tab" aria-selected="${activeTab==='info'}" data-profile-tab="info"><span class="cpv2-tab-index">${hasUnique?'02':'01'}</span>${owned?'성장 · 강화':'카드 정보'}</button>${showAdvancement?`<button type="button" role="tab" aria-selected="${activeTab==='advancement'}" data-profile-tab="advancement"><span class="cpv2-tab-index">${hasUnique?'03':'02'}</span>고유효과 전직</button>`:''}</nav>${abilityPanel}${infoPanel}${advancementPanel}</section></div></div>`;
  const close=()=>{modal.className='modal';modal.innerHTML=''};
  document.getElementById('closeDetail').onclick=close;
  modal.querySelectorAll('[data-profile-tab]').forEach(button=>button.onclick=()=>{const tab=button.dataset.profileTab;modal.querySelectorAll('[data-profile-tab]').forEach(x=>x.setAttribute('aria-selected',String(x===button)));modal.querySelectorAll('[data-profile-panel]').forEach(panel=>{const active=panel.dataset.profilePanel===tab;panel.classList.toggle('is-active',active);panel.hidden=!active})});
  if(showAdvancement)advancementUi.bind(modal,{card,user,level,apiRequest,clearApiCache,loadUser,saveUser,apiUserToLocal});
  const button=document.getElementById('breakthroughBtn');
  if(button){
    button.onclick=async event=>{
      event.preventDefault();event.stopPropagation();
      if(button.dataset.pending==='1')return;
      button.dataset.pending='1';
      const original=button.innerHTML;
      button.disabled=true;button.innerHTML='돌파 처리 중...';
      try{await breakthroughCard(button.dataset.breakthroughCard||normalizedId);}
      finally{if(button.isConnected){button.dataset.pending='0';button.disabled=false;button.innerHTML=original;}}
    };
  }
}

function bindCardProfileDelegation(){
  if(window.__cnineCardProfileDelegation)return;window.__cnineCardProfileDelegation=true;
  const openFromTarget=target=>{const trigger=target?.closest?.('[data-card-profile]');if(!trigger)return false;const id=trigger.dataset.cardProfile;if(!id)return false;showDetail(id,'ability');return true;};
  document.addEventListener('click',event=>{if(!openFromTarget(event.target))return;event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();},true);
  document.addEventListener('keydown',event=>{if(!['Enter',' '].includes(event.key))return;if(!openFromTarget(event.target))return;event.preventDefault();event.stopPropagation();},true);
}
bindCardProfileDelegation();


async function playBreakthroughCinematic(effect,card,level){
  if(!effect||effect.enabled===false)return;
  const src=String(effect.mediaUrl||'').trim()?normalizeUltimateMediaPath(effect.mediaUrl):'';
  if(!src)return;
  const soundSrc=String(effect.soundUrl||'').trim()?normalizeUltimateMediaPath(effect.soundUrl):'';
  const duration=Math.max(800,Math.min(30000,Number(effect.durationMs||5000)));
  const volume=Math.max(0,Math.min(1,Number(effect.volumePercent??100)/100));
  const isVideo=/\.(webm|mp4)(?:[?#].*)?$/i.test(src);
  const overlay=document.createElement('div');
  overlay.className='breakthrough-cinematic-overlay breakthrough-cinematic-preparing';
  overlay.innerHTML=`<div class="breakthrough-cinematic-media"></div><div class="breakthrough-cinematic-flash"></div><div class="breakthrough-cinematic-title"><small>BREAKTHROUGH AWAKENING</small><strong>${escapeHtml(effect.title||'강화 각성')}</strong><span>${escapeHtml(card?.title||effect.cardTitle||'카드')} · ★${Number(level||effect.level||0)} 강화 성공</span></div>${effect.skipAllowed===false?'':`<button type="button" class="breakthrough-cinematic-skip">SKIP</button>`}`;
  const mediaWrap=overlay.querySelector('.breakthrough-cinematic-media');
  let media=null,audio=null;
  if(isVideo){
    media=document.createElement('video');
    media.src=src;
    media.preload='auto';
    media.playsInline=true;
    media.disablePictureInPicture=true;
    media.setAttribute('playsinline','');
    media.setAttribute('webkit-playsinline','');
    media.setAttribute('controlsList','nodownload noplaybackrate noremoteplayback');
    media.volume=volume;
    media.muted=Boolean(soundSrc)||!battleSoundEnabled()||volume<=0;
    mediaWrap.appendChild(media);
    try{
      media.load();
      if(media.readyState<3){
        await new Promise(resolve=>{
          let settled=false;
          const finishReady=()=>{if(settled)return;settled=true;clearTimeout(waitTimer);media.removeEventListener('canplay',finishReady);media.removeEventListener('canplaythrough',finishReady);media.removeEventListener('error',finishReady);resolve()};
          const waitTimer=setTimeout(finishReady,1800);
          media.addEventListener('canplay',finishReady,{once:true});
          media.addEventListener('canplaythrough',finishReady,{once:true});
          media.addEventListener('error',finishReady,{once:true});
        });
      }
    }catch{}
  }else{
    media=document.createElement('img');
    media.src=src;
    media.alt=String(effect.title||'강화 각성');
    media.decoding='async';
    mediaWrap.appendChild(media);
  }
  document.body.appendChild(overlay);
  document.body.classList.add('breakthrough-cinematic-playing');
  if(navigator.vibrate)navigator.vibrate([60,30,100]);
  await new Promise(resolve=>{
    let done=false,started=false,timer=0;
    const finish=()=>{
      if(done)return;done=true;clearTimeout(timer);
      try{audio?.pause();if(audio)audio.currentTime=0}catch{}
      try{if(media?.tagName==='VIDEO'){media.pause();media.removeAttribute('src');media.load()}}catch{}
      overlay.classList.add('closing');
      setTimeout(()=>{overlay.remove();document.body.classList.remove('breakthrough-cinematic-playing');resolve()},140);
    };
    overlay.querySelector('.breakthrough-cinematic-skip')?.addEventListener('click',finish,{once:true});
    const startPlayback=()=>{
      if(done||started)return;started=true;
      overlay.classList.remove('breakthrough-cinematic-preparing');
      overlay.classList.add('breakthrough-cinematic-active');
      timer=setTimeout(finish,duration);
      if(soundSrc&&battleSoundEnabled()&&volume>0){audio=new Audio(soundSrc);audio.preload='auto';audio.volume=volume;audio.play().catch(()=>{});}
    };
    if(media?.tagName==='VIDEO'){
      media.addEventListener('loadedmetadata',()=>{const portrait=media.videoHeight>media.videoWidth;media.classList.toggle('is-portrait',portrait);media.classList.toggle('is-landscape',!portrait)},{once:true});
      media.addEventListener('ended',finish,{once:true});
      media.addEventListener('error',()=>{overlay.classList.add('media-failed');setTimeout(finish,700)},{once:true});
      const play=media.play();
      if(play&&typeof play.then==='function')play.then(()=>{
        if(typeof media.requestVideoFrameCallback==='function')media.requestVideoFrameCallback(()=>requestAnimationFrame(startPlayback));
        else requestAnimationFrame(startPlayback);
      }).catch(()=>{media.muted=true;media.play().then(()=>requestAnimationFrame(startPlayback)).catch(()=>{overlay.classList.add('media-failed');startPlayback()})});
      else requestAnimationFrame(startPlayback);
    }else{
      media?.addEventListener('load',()=>{const portrait=media.naturalHeight>media.naturalWidth;media.classList.toggle('is-portrait',portrait);media.classList.toggle('is-landscape',!portrait);requestAnimationFrame(startPlayback)},{once:true});
      media?.addEventListener('error',()=>{overlay.classList.add('media-failed');mediaWrap.innerHTML='<div class="breakthrough-cinematic-fallback">BREAKTHROUGH</div>';startPlayback()},{once:true});
      if(media?.complete&&media.naturalWidth>0)requestAnimationFrame(startPlayback);
    }
  });
}

async function freshBreakthroughUserState(){
  const fallback=loadUser();
  if(!API_MODE)return fallback;
  try{
    if(typeof clearApiCache==='function')clearApiCache('me');
    const data=await apiRequest('me',{}, {ttl:0,timeoutMs:10000});
    if(data?.user){const next=apiUserToLocal(data.user);saveUser(next);return next;}
  }catch(error){console.warn('강화 전 최신 재료/설정 동기화 실패:',error);}
  return loadUser()||fallback;
}

async function breakthroughCard(cardId){
  let user=await freshBreakthroughUserState();
  const normalizedCardId=String(cardId),card=cards.find(c=>String(c.id)===normalizedCardId);
  if(!user||!card)return alert('카드 정보를 다시 불러오지 못했습니다. 새로고침 후 다시 시도하세요.');
  const level=Number(user.breakthroughs?.[normalizedCardId]||0),normalizedGrade=String(card?.grade||'').trim().toUpperCase(),isMa=normalizedGrade==='MA',isLimited=normalizedGrade==='LIMITED',isZenith=normalizedGrade==='ZENITH',isSuperstar=normalizedGrade==='SUPERSTAR',maxLevel=normalizedGrade==='FUR'?15:HIGH_BREAKTHROUGH_GRADES.includes(normalizedGrade)?13:10,isMaHigh=HIGH_BREAKTHROUGH_GRADES.includes(normalizedGrade)&&level>=10,usesMasterStars=isZenith||isSuperstar||isMaHigh;
  if(level>=maxLevel)return alert('이미 최대 강화 단계입니다.');
  const highConfig=highBreakthroughConfigForGrade(user,normalizedGrade),rule=isMaHigh?highConfig?.steps?.[level-10]:(user.breakthroughConfig?.[normalizedGrade]?.[level]||{cost:breakthroughCosts[level],rate:breakthroughRates[level]}),materialName=usesMasterStars?'마스터의 별':'카드 조각',balance=usesMasterStars?Number(user.masterStars||0):Number(user.cardShards||0);
  const duplicateCost=isMaHigh?Math.max(0,Math.floor(Number(rule?.duplicateCards)||0)):0,heldQuantity=Math.max(0,Number(user.quantities?.[normalizedCardId]||0)),pityThreshold=isMaHigh?Math.max(0,Math.floor(Number(rule?.pityThreshold)||0)):0;
  if(isMaHigh&&(highConfig?.enabled!==true||(normalizedGrade==='FUR'&&!furClientExtendedAvailable(highConfig,level))))return alert(`${normalizedGrade} 고급 강화가 아직 운영 준비 중입니다.`);
  if(!rule)return alert('강화 설정을 찾을 수 없습니다.');
  if(balance<Number(rule.cost)){alert(`${materialName}이 부족합니다. (보유 ${balance.toLocaleString()}개 / 필요 ${Number(rule.cost).toLocaleString()}개)`);showDetail(normalizedCardId,'info');return;}
  if(duplicateCost>0&&heldQuantity<duplicateCost+1){alert(`중복 카드가 부족합니다.\n같은 카드가 ${duplicateCost+1}장 필요합니다. (보유 ${heldQuantity.toLocaleString()}장)\n강화 대상 1장은 남고, 그 위의 중복분 ${duplicateCost}장이 소모됩니다.`);showDetail(normalizedCardId,'info');return;}
  const costLines=[`${materialName} ${Number(rule.cost).toLocaleString()}개`];
  if(duplicateCost>0)costLines.push(`중복 카드 ${duplicateCost}장 (보유 ${heldQuantity.toLocaleString()}장 → ${(heldQuantity-duplicateCost).toLocaleString()}장)`);
  if(!confirm(`${costLines.join(' + ')}\n\n★${level+1} 강화를 시도하시겠습니까?\n성공 확률: ${rule.rate}%${pityThreshold>0?`\n${pityThreshold}회 연속 실패 시 다음 시도는 100% 성공합니다.`:''}\n\n실패해도 단계는 유지되며 ${duplicateCost>0?'마스터의 별과 중복 카드가 모두':'재료는'} 소모됩니다.`))return;
  if(!API_MODE){
    alert('서버 연결이 확인되지 않아 강화를 진행하지 않았습니다. 새로고침 후 다시 시도해주세요.');
    return;
  }
  try{
    if(API_MODE){const d=await apiRequest('card/breakthrough',{method:'POST',body:JSON.stringify({cardId:normalizedCardId})});saveUser(apiUserToLocal(d.user));if(d.success&&d.cinematic)await playBreakthroughCinematic(d.cinematic,card,d.level);const pityName=d.pity?.grade==='ZENITH'?'제니스':d.pity?.grade||'';alert(d.success?`강화 성공! ★${d.level}${d.guaranteed?`\n${pityName} 천장 확정 성공`:''}`:`강화 실패\n단계는 ★${d.level}로 유지됩니다.${d.pity?.enabled?`\n${pityName} 천장: ${d.pity.failCount}/${d.pity.threshold}회 실패`:''}`);showDetail(normalizedCardId,'info');}
    else{const actualCost=Number(rule.cost);if(usesMasterStars)user.masterStars-=actualCost;else user.cardShards-=actualCost;const success=Math.random()*100<Number(rule.rate);if(success)user.breakthroughs[cardId]=level+1;saveUser(user);alert(success?`강화 성공! ★${level+1}`:`강화 실패\n단계는 ★${level}로 유지됩니다.`);showDetail(normalizedCardId,'info');}
  }catch(e){alert(e.message)}
}


const PLAYER_TOKEN_KEY='cnine_card_api_token';
function persistPlayerToken(token=''){
  API_TOKEN=String(token||'');
  try{if(API_TOKEN)localStorage.setItem(PLAYER_TOKEN_KEY,API_TOKEN);else localStorage.removeItem(PLAYER_TOKEN_KEY)}catch(_){}
  try{if(API_TOKEN)sessionStorage.setItem(PLAYER_TOKEN_KEY,API_TOKEN);else sessionStorage.removeItem(PLAYER_TOKEN_KEY)}catch(_){}
}
function clearPlayerToken(){persistPlayerToken('')}
function clearPlayerLogin() {
  resetUniqueAdvancementFeatureState();
  clearPlayerToken();
  localStorage.removeItem(STORAGE_KEY);
  LEGACY_STORAGE_KEYS.forEach(key => localStorage.removeItem(key));
}

let accountPanelCleanup=null;
function formatAccountBalance(value){
  const amount=Number(value)||0;
  if(amount<0)return '−'+formatAccountBalance(-amount);
  const unit=amount>=1e12?[1e12,'조']:amount>=1e8?[1e8,'억']:amount>=1e4?[1e4,'만']:[1,''];
  return (amount/unit[0]).toLocaleString('ko-KR',{maximumFractionDigits:unit[1]?1:0})+unit[1];
}
function showAccountPanel() {
  accountPanelCleanup?.();
  const user=loadUser();
  if(!user) return renderLogin();
  const modal=document.getElementById('modal');
  if(!modal) return;
  const balanceHtml=(label,value)=>{const exact=Number(value||0).toLocaleString('ko-KR');return `<button type="button" class="account-balance" data-account-balance="${exact}" data-compact="${formatAccountBalance(value)}" data-label="${label}" title="${exact}" aria-label="${label} ${exact}, 정확한 수치 보기" aria-pressed="false">${formatAccountBalance(value)}</button>`;};
  let keyText=String(user.key||''),opener=document.activeElement;
  while(opener?.shadowRoot?.activeElement)opener=opener.shadowRoot.activeElement;
  // Safari does not focus buttons on pointer clicks, including in the lobby shadow root.
  if(!opener||opener===document.body||opener.matches('soop-adventure-lobby')){
    const entries=[document.querySelector('soop-adventure-lobby')?.shadowRoot?.getElementById('account-shortcut'),document.getElementById('playerAccountBtn'),document.querySelector('[data-v21-profile]')];
    opener=entries.find(entry=>entry?.getClientRects().length)||opener;
  }
  modal.className='modal show account-modal';
  modal.innerHTML=`<section class="modal-panel account-panel" role="dialog" aria-modal="true" aria-labelledby="accountTitle" tabindex="-1">
    <header class="account-heading"><h2 id="accountTitle">내 계정</h2><button type="button" class="account-dismiss" id="closeAccount" aria-label="계정 창 닫기">×</button></header>
    <div class="account-identity"><span class="account-session"><i aria-hidden="true"></i>로그인 중</span><div class="account-player">${playerIdentityHtml(user.nickname,user.serverUserId||user.id)}</div><p>현재 접속한 계정의 정보입니다.</p></div>
    <dl class="account-stats">
      <div class="account-stat-coin"><dt>보유 코인</dt><dd>${balanceHtml('보유 코인',user.coin)}</dd></div>
      <div><dt>수집 카드</dt><dd>${ownedIds(user).size}<small> / ${cards.length}</small></dd></div>
      <div><dt>마스터의 별</dt><dd>${balanceHtml('마스터의 별',user.masterStars)}</dd></div>
    </dl>
    <section class="account-recovery" aria-labelledby="accountKeyLabel">
      <div class="account-recovery-heading"><label id="accountKeyLabel" for="accountKey">로그인 복구용 개인키</label><span id="accountKeyState">${keyText?'숨김':'저장된 키 없음'}</span></div>
      <p class="account-recovery-description">다른 기기에서 로그인하거나 계정을 복구할 때 사용합니다.</p>
      <div class="account-key-controls"><input id="accountKey" type="password" value="" placeholder="•••• •••• •••• ••••" readonly autocomplete="off" spellcheck="false" tabindex="-1" aria-describedby="accountKeyHelp"><button type="button" id="toggleAccountKey" aria-controls="accountKey" aria-pressed="false" ${keyText?'':'disabled'}>보기</button><button type="button" id="copyAccountKey" ${keyText?'':'disabled'}>복사</button></div>
      <p id="accountKeyHelp" class="account-key-help">${keyText?'개인키는 나만 확인하세요. 보기 후 30초가 지나거나 화면을 벗어나면 다시 숨겨집니다.':'현재 브라우저에 저장된 개인키가 없습니다. 다른 기기에 보관한 키를 확인해 주세요.'}</p>
      <p id="accountKeyFeedback" class="account-key-feedback" role="status" aria-live="polite"></p>
    </section>
    <div class="account-footer"><button type="button" id="logoutPlayer" class="account-logout">로그아웃</button><button type="button" id="closeAccount2" class="account-continue">계속 이용하기</button></div>
  </section>`;
  const panel=modal.querySelector('.account-panel'),input=panel.querySelector('#accountKey'),toggle=panel.querySelector('#toggleAccountKey'),copy=panel.querySelector('#copyAccountKey'),state=panel.querySelector('#accountKeyState'),feedback=panel.querySelector('#accountKeyFeedback');
  panel.querySelectorAll('[data-account-balance]').forEach(button=>button.onclick=()=>{
    const expanded=button.getAttribute('aria-pressed')!=='true';
    button.textContent=expanded?button.dataset.accountBalance:button.dataset.compact;
    button.setAttribute('aria-pressed',String(expanded));
    button.setAttribute('aria-label',`${button.dataset.label} ${button.dataset.accountBalance}, ${expanded?'간단히 보기':'정확한 수치 보기'}`);
  });
  const lifecycle=new AbortController(),listen={signal:lifecycle.signal};
  let revealed=false,revealTimer=null;
  const hideKey=()=>{
    clearTimeout(revealTimer);revealTimer=null;revealed=false;
    input.value='';input.type='password';input.tabIndex=-1;
    input.setAttribute('aria-label','로그인 복구용 개인키, 숨김');
    toggle.textContent='보기';toggle.setAttribute('aria-pressed','false');
    state.textContent=keyText?'숨김':'저장된 키 없음';
  };
  const cleanup=()=>{
    hideKey();keyText='';lifecycle.abort();observer.disconnect();
    if(accountPanelCleanup===cleanup)accountPanelCleanup=null;
  };
  const close=()=>{
    cleanup();modal.className='modal';modal.replaceChildren();
    if(opener?.isConnected)opener.focus({preventScroll:true});
  };
  const observer=new MutationObserver(()=>{
    if(!panel.isConnected||!modal.classList.contains('show')||!modal.classList.contains('account-modal'))cleanup();
  });
  observer.observe(modal,{attributes:true,attributeFilter:['class'],childList:true});
  // A shell re-render can remove the entire shared modal rather than close it.
  if(modal.parentNode)observer.observe(modal.parentNode,{childList:true});
  accountPanelCleanup=cleanup;
  panel.querySelector('#closeAccount').onclick=close;
  panel.querySelector('#closeAccount2').onclick=close;
  toggle.onclick=()=>{
    if(!keyText||lifecycle.signal.aborted)return;
    if(revealed){hideKey();return;}
    revealed=true;input.type='text';input.value=keyText;input.tabIndex=0;
    input.setAttribute('aria-label','로그인 복구용 개인키');
    toggle.textContent='숨기기';toggle.setAttribute('aria-pressed','true');state.textContent='표시 중';
    revealTimer=setTimeout(hideKey,30000);
  };
  copy.onclick=async()=>{
    if(!keyText||lifecycle.signal.aborted)return;
    copy.disabled=true;let copied=false;
    try{
      if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');
      await navigator.clipboard.writeText(keyText);copied=true;
    }catch{
      if(!lifecycle.signal.aborted&&keyText){
        // Older WebViews need a selectable field. Never reveal the visible input.
        const field=document.createElement('textarea'),active=document.activeElement;
        field.value=keyText;field.readOnly=true;field.tabIndex=-1;
        field.setAttribute('aria-hidden','true');field.style.cssText='position:fixed;left:-10000px;top:0;opacity:0;font-size:16px;';
        panel.appendChild(field);
        try{field.select();copied=document.execCommand('copy')===true;}catch{}finally{field.value='';field.remove();if(active?.isConnected)active.focus({preventScroll:true});}
      }
    }finally{
      if(!lifecycle.signal.aborted){copy.disabled=!keyText;feedback.textContent=copied?'개인키를 복사했습니다. 안전한 곳에 보관하세요.':'복사하지 못했습니다. 보기 버튼을 눌러 직접 복사해 주세요.';feedback.dataset.error=String(!copied);}
    }
  };
  modal.addEventListener('click',event=>{if(event.target===modal)close();},listen);
  window.addEventListener('blur',hideKey,listen);
  window.addEventListener('pagehide',cleanup,listen);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)hideKey();},listen);
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();close();return;}
    if(event.key!=='Tab')return;
    const controls=[...panel.querySelectorAll('button:not(:disabled),a[href],input:not([tabindex="-1"])')].filter(el=>el.getClientRects().length);
    const first=controls[0],last=controls.at(-1);
    if(event.shiftKey&&(document.activeElement===first||document.activeElement===panel)){event.preventDefault();last?.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
  },{...listen,capture:true});
  hideKey();panel.focus({preventScroll:true});
  document.getElementById('logoutPlayer').onclick=async()=>{
    hideKey();
    if(!confirm('로그아웃하시겠습니까?\n\n다시 접속하려면 개인키가 필요합니다. 로그아웃 전에 개인키를 복사해 두세요.')) return;
    const logoutToken=API_TOKEN;
    try{
      if(API_MODE&&logoutToken){
        await apiRequest('auth/logout',{method:'POST',headers:{authorization:`Bearer ${logoutToken}`}}, {allowEmpty:true});
      }
    }catch(error){
      console.warn('서버 로그아웃 요청 실패(로컬 로그아웃은 계속 진행):',error);
    }finally{
      stopRuntimeCommandPoll();
      clearPlayerLogin();
      close();
      renderLogin();
    }
  };
}

// ===== V1.4 D1 API bridge: API가 없으면 기존 LocalStorage 모드로 자동 전환 =====
let API_MODE=false, API_TOKEN=localStorage.getItem('cnine_card_api_token')||sessionStorage.getItem('cnine_card_api_token')||'';
const API_GET_CACHE=new Map(),API_INFLIGHT=new Map();
const ACCOUNT_RANK_QUIET_MUTATIONS=/^(?:item-choice\/(?:EMPEROR_EQUIPMENT_CHOICE_15|MERCENARY_GENESIS_TIER10_CHOICE_BOX|MERCENARY_BREAKTHROUGH_21|AWAKENING_MATERIAL_PACK)\/use|battle\/apocalypse-challenge\/(?:open|answer|pulse|status|abandon)|draw|draw\/ack|superstar-pack\/draw|equipment\/supply-box\/(?:open|purchase)|equipment\/prime-supply-box\/(?:open|purchase)|vehicle-draw\/(?:open|purchase)|vehicle-draw\/prime\/(?:open|purchase))(?:\?|$)/;
let PLAYER_STATE_MUTATION_EPOCH=0;
// The Cloudflare account migration creates a brand-new Hyperdrive pool. Letting a
// lobby render fire dozens of reads at once makes every request wait for a new
// origin connection even though each individual query is healthy. Keep writes
// (battle results, energy and rewards) unqueued, while bounding background reads
// per tab so one client cannot stampede the shared Neon origin.
const API_READ_CONCURRENCY_LIMIT=6,API_GET_MICROCACHE_TTL=1000;
let API_READ_ACTIVE=0;
const API_READ_WAITERS=[];
function apiReadRequest(input,options={}){
  const method=String(options.method||((typeof Request!=='undefined'&&input instanceof Request)?input.method:'GET')||'GET').toUpperCase();
  if(method!=='GET')return false;
  try{const url=new URL(typeof input==='string'?input:input.url,location.origin);return url.origin===location.origin&&url.pathname.startsWith('/api/')}catch(_){return false}
}
function acquireApiReadSlot(){
  return new Promise(resolve=>{
    const enter=()=>{API_READ_ACTIVE++;let released=false;resolve(()=>{if(released)return;released=true;API_READ_ACTIVE=Math.max(0,API_READ_ACTIVE-1);API_READ_WAITERS.shift()?.()})};
    if(API_READ_ACTIVE<API_READ_CONCURRENCY_LIMIT)enter();else API_READ_WAITERS.push(enter);
  });
}
// Player-owned state must not be cached. Mutation responses are authoritative and
// a later read must never resurrect an older balance or inventory summary.
// Collapse rapid view re-entry without serving pre-mutation player state.
// Every cached response is tied to PLAYER_STATE_MUTATION_EPOCH below, so a
// successful POST/PATCH/PUT/DELETE invalidates it immediately.
const API_CACHE_TTL={
  'cards':5000,'packs':5000,'pvp/config':1500,
  'battle/config':1500,'magic/status':1500,'inventory':1500,
  'equipment/supply-box/config?fresh=1':1500,'vehicle-draw/config':1500,
  'messages':0,'wago-verification/status':1500,'secondary-verification/status':1500,
  'pvp/opponents':1500,'pvp/history':1500,'pvp/ranking':1500,
  'live-operations':15000
};
function apiCacheKey(path){return String(path).replace(/^\/+|\/+$/g,'')}
function clearApiCache(path=''){const key=apiCacheKey(path);if(key)API_GET_CACHE.delete(key);else API_GET_CACHE.clear()}
const STARTUP_REQUEST_TIMEOUT=10000;
const STARTUP_SNAPSHOT_KEY='cnine_startup_snapshot_v1168_r7';
function startupSnapshotStorageKey(){const u=loadUser();return `${STARTUP_SNAPSHOT_KEY}:${Number(u?.serverUserId||0)||String(u?.nickname||'guest')}:${String(u?.role||'USER').toUpperCase()}`}
const STARTUP_SNAPSHOT_LEGACY_KEY='cnine_startup_snapshot_v1161';
const STARTUP_SNAPSHOT_MAX_AGE=6*60*60*1000;
const STARTUP_SNAPSHOT_REFRESH_AGE=5*60*1000;
let startupRunId=0,startupWatchdogTimer=null,viewerCatalogWasRefreshed=false;
function readStartupSnapshot(){
  try{
    const storageKey=startupSnapshotStorageKey();let raw=localStorage.getItem(storageKey);
    if(!raw){raw=sessionStorage.getItem(STARTUP_SNAPSHOT_LEGACY_KEY);if(raw)localStorage.setItem(storageKey,raw)}
    if(!raw)return null;
    const data=JSON.parse(raw);if(!data||Date.now()-Number(data.savedAt||0)>STARTUP_SNAPSHOT_MAX_AGE){localStorage.removeItem(storageKey);return null}
    // Confirm limited sale availability with the live catalog.
    if(Array.isArray(data.packs))data.packs=data.packs.filter(pack=>pack?.id!=='mercenary-bloodmoon-ss-limited'&&pack?.id!=='mercenary-blackcrown-ss-limited'&&pack?.id!==HALLOWEEN_RERUN_PACK_ID);
    return data;
  }catch(_){return null}
}
function writeStartupSnapshot(patch={}){
  try{
    const storageKey=startupSnapshotStorageKey();let previous={};const raw=localStorage.getItem(storageKey);if(raw)previous=JSON.parse(raw)||{};
    localStorage.setItem(storageKey,JSON.stringify({...previous,...patch,savedAt:Date.now()}));
  }catch(error){console.warn('초기 데이터 캐시 저장 실패:',error)}
}
function applyStartupSnapshot(snapshot){
  if(Array.isArray(snapshot?.cards)&&snapshot.cards.length)cards=snapshot.cards.map(normalizeClientCard);
  if(Array.isArray(snapshot?.packs)&&snapshot.packs.length)applyServerPacks(snapshot.packs);
  if(snapshot?.burningEvent&&typeof snapshot.burningEvent==='object')applyBurningEventState(snapshot.burningEvent,{announce:false});
}
async function settled(promise){try{return {ok:true,value:await promise}}catch(error){return {ok:false,error}}}
function refreshBuyShellAfterStartup(runId){
  if(runId!==startupRunId||runtimeCommandContext!=='buy'||!document.querySelector('.page')||document.querySelector('#modal.show'))return;
  const y=window.scrollY;renderShell('buy');requestAnimationFrame(()=>window.scrollTo(0,y));
}
async function refreshStartupCatalog(runId,cardTask,packTask){
  const before=readStartupSnapshot()||{};
  const [cardResult,packResult]=await Promise.all([cardTask,packTask]);
  if(runId!==startupRunId)return;
  let changed=false,cachePatch={};
  if(!viewerCatalogWasRefreshed&&cardResult.ok&&Array.isArray(cardResult.value?.cards)&&cardResult.value.cards.length){
    changed=changed||JSON.stringify(before.cards||[])!==JSON.stringify(cardResult.value.cards);
    cards=cardResult.value.cards.map(normalizeClientCard);cachePatch.cards=cardResult.value.cards;
  }else if(!viewerCatalogWasRefreshed&&!cards.length)console.warn('카드 데이터 백그라운드 갱신 실패:',cardResult.error);
  if(packResult.ok&&Array.isArray(packResult.value?.packs)&&packResult.value.packs.length){
    changed=changed||JSON.stringify(before.packs||[])!==JSON.stringify(packResult.value.packs);
    applyServerPacks(packResult.value.packs);syncBurningServerClock(packResult.value.serverNow);applyBurningEventState(packResult.value.burningEvent||{});cachePatch.packs=packResult.value.packs;cachePatch.burningEvent=packResult.value.burningEvent||{};
  }else if(packResult.error)console.warn('카드팩 설정 백그라운드 갱신 실패:',packResult.error);
  if(Object.keys(cachePatch).length)writeStartupSnapshot(cachePatch);
  if(changed)refreshBuyShellAfterStartup(runId);
}
async function verifyStartupSession(){
  if(API_TOKEN){
    try{
      const me=await apiRequest('me/summary',{}, {timeoutMs:12000,ttl:0});
      applyPrisonStatus(me.prison||{incarcerated:false});
      const current=loadUser();
      if(current)saveUser(mergeApiUserSummary(me.user,current));
      else{const full=await apiRequest('me',{}, {timeoutMs:10000,ttl:0});saveUser(apiUserToLocal(full.user));}
      return true;
    }
    catch(error){
      if(Number(error?.status)===401){clearPlayerToken();return recoverPlayerSession()}
      console.warn('유저 인증 확인 일시 실패 - 기존 로그인 정보 유지:',error);return Boolean(loadUser());
    }
  }
  return recoverPlayerSession();
}
async function loadStartupOptionalFeatures(runId){
  await new Promise(resolve=>setTimeout(resolve,12000));
  if(runId!==startupRunId||!API_MODE||!API_TOKEN)return;
  if(collectionSnapshotLooksIncomplete(loadUser()))await syncCollectionFromServer({force:true,rerender:runtimeCommandContext==='dex'});
  const previousPvp=pvpFeatureEnabled,previousMagic=Boolean(magicSystemState.visible);
  const [pvpResult,magicResult]=await Promise.all([
    settled(apiRequest('pvp/config',{}, {timeoutMs:12000})),
    settled(apiRequest('magic/status',{}, {timeoutMs:10000,ttl:0}))
  ]);
  if(runId!==startupRunId)return;
  if(pvpResult.ok)pvpFeatureEnabled=Boolean(pvpResult.value?.settings?.enabled||pvpResult.value?.bypass||pvpResult.value?.lifecycle?.settling);
  else console.warn('PvP 설정 조회 실패 - 로그인은 유지합니다:',pvpResult.error);
  if(magicResult.ok){
    magicSystemState={...magicResult.value,visible:true};
    const current=loadUser();if(current){current.magicCrystals=Number(magicSystemState.magicCrystals||0);saveUser(current)}
    const crystal=document.querySelector('.currency-row.crystal b');if(crystal)crystal.textContent=Number(magicSystemState.magicCrystals||0).toLocaleString();
  }else console.warn('마법카드 설정 조회 실패 - 기존 화면으로 계속합니다:',magicResult.error);
  if(previousPvp!==pvpFeatureEnabled||previousMagic!==Boolean(magicSystemState.visible))refreshBuyShellAfterStartup(runId);
}
function requestTimeoutError(label='서버 요청',timeoutMs=10000){const error=new Error(`${label} 시간이 초과되었습니다. 잠시 후 다시 시도해주세요.`);error.code='REQUEST_TIMEOUT';error.timeout=true;error.timeoutMs=timeoutMs;return error}
async function fetchWithTimeout(input,options={},timeoutMs=15000,label='서버 요청'){
  const releaseReadSlot=apiReadRequest(input,options)?await acquireApiReadSlot():null;
  const controller=new AbortController(),externalSignal=options.signal;let timedOut=false;
  const forwardAbort=()=>controller.abort();
  if(externalSignal){if(externalSignal.aborted)controller.abort();else externalSignal.addEventListener('abort',forwardAbort,{once:true})}
  const timer=setTimeout(()=>{timedOut=true;controller.abort()},Math.max(1000,Number(timeoutMs)||15000));
  try{return await fetch(input,{...options,signal:controller.signal})}
  catch(error){if(timedOut)throw requestTimeoutError(label,timeoutMs);throw error}
  finally{clearTimeout(timer);if(externalSignal)externalSignal.removeEventListener('abort',forwardAbort);releaseReadSlot?.()}
}
async function loadStaticCardsFallback(){
  try{const response=await fetchWithTimeout('data/cards.json',{cache:'default'},7000,'기본 카드 데이터 확인');if(!response.ok)throw new Error('기본 카드 데이터를 불러오지 못했습니다.');const data=await response.json();return Array.isArray(data)?data:[]}
  catch(error){console.error('기본 카드 데이터 로드 실패:',error);return []}
}
async function firstStartupCatalog(cardTask,staticCardTask){
  const server=cardTask.then(result=>({rows:result.ok?result.value?.cards:null,error:result.error,server:true}));
  const fallback=staticCardTask.then(rows=>({rows,server:false}));
  const first=await Promise.race([server,fallback]);
  if(Array.isArray(first.rows)&&(first.server||first.rows.length))return first;
  const other=await (first.server?fallback:server);
  if(Array.isArray(other.rows)&&(other.server||other.rows.length))return other;
  const authoritative=first.server?first:other;
  throw authoritative.error||new Error('카드 데이터를 불러오지 못했습니다.');
}
function renderStartupRecovery(message='서버 연결이 지연되고 있습니다.'){
  if(startupWatchdogTimer){clearTimeout(startupWatchdogTimer);startupWatchdogTimer=null}
  const safeMessage=escapeHtml(message||'서버 연결이 지연되고 있습니다.');
  app.innerHTML=`<div class="login-wrap startup-recovery-wrap"><div class="login-box game-panel startup-recovery-box"><img src="assets/ui/brand/reverse-call-20261016/icon-512.png" class="login-logo" alt="리버스콜"><p class="eyebrow">CONNECTION RECOVERY</p><h1>리버스콜 연결 확인</h1><div class="logged-out-notice"><span>로딩이 완료되지 않았습니다.</span><p>${safeMessage}</p></div><button class="btn" id="startupRetry">다시 연결</button><button class="btn secondary" id="startupSessionRetry">로그인 연결 초기화 후 재시도</button><p class="login-help">개인키와 계정 데이터는 삭제되지 않습니다. 연결 토큰만 새로 확인합니다.</p></div></div>`;
  const retry=document.getElementById('startupRetry'),reset=document.getElementById('startupSessionRetry');
  if(retry)retry.onclick=()=>{API_INFLIGHT.clear();clearApiCache();void init()};
  if(reset)reset.onclick=()=>{clearPlayerToken();API_INFLIGHT.clear();clearApiCache();void init()};
}
// Raid is synchronized content, but clients must not hit D1 on the same boundary.
// Schedule only after completion and add jitter so requests neither overlap nor stampede.
function randomizedPollDelay(base,jitter){return Math.max(1000,Math.round(Number(base||0)+(Math.random()*2-1)*Number(jitter||0)))}
function scheduleRaidPoll(data){
  stopRaidTimer();if(document.hidden)return;
  const view=document.getElementById('pveRaidView');if(!view||view.hidden)return;
  const state=String(data?.current?.status||data?.current?.state||'').toUpperCase();if(state==='ENDED'&&!data?.settlementPending)return;
  // 여러 브라우저가 같은 초에 raid/status의 참가자·장비·보상 쿼리를 동시에 실행하지 않게 분산한다.
  // 전투 애니메이션은 로컬 타이머로 계속 진행되므로 7초 갱신으로도 표시 품질은 유지된다.
  const delay=data?.settlementPending?randomizedPollDelay(1400,250):(state==='BATTLE'||state==='RUNNING'?randomizedPollDelay(7000,1200):randomizedPollDelay(12000,2200));
  raidState.timer=setTimeout(()=>loadRaidView(),delay);
}

const RETIREMENT_REROLL_META={
  MA_REROLL_TICKET:{title:'MA 재뽑기권',grade:'MA',theme:'ma'},
  LIMITED_REROLL_TICKET:{title:'리미티드 재뽑기권',grade:'LIMITED',theme:'limited'},
  PRESTIGE_REROLL_TICKET:{title:'PRESTIGE 재뽑기권',grade:'PRESTIGE',theme:'prestige'},
  FUR_REROLL_TICKET:{title:'FUR 재뽑기권',grade:'FUR',theme:'fur'},
  SUPERSTAR_REROLL_TICKET:{title:'슈퍼스타 재뽑기권',grade:'SUPERSTAR',theme:'superstar'}
};
const WORKSHOP_ONLY_ITEM_CODES=new Set(['VEHICLE_PART_TIRE','VEHICLE_PART_FRAME','VEHICLE_PART_ENGINE']);
function inventoryView(){
  const owner=String(loadUser()?.serverUserId||loadUser()?.id||'guest');
  if(inventoryUiState.owner!==owner)Object.assign(inventoryUiState,{owner,items:[],filter:'ALL',query:'',sort:'DEFAULT',ownedOnly:true,newOnly:false,selectedCode:''});
  return `${summaryBar(loadUser())}<section id="inventoryVault" class="iv25-vault" aria-label="아이템 보관함" aria-busy="true">
    <header class="iv25-heading"><div><span class="iv25-heading-icon" aria-hidden="true">${inventoryIcon('box')}</span><div><h2>보유 아이템</h2><p id="inventoryOwnedSummary">보관함을 확인하고 있습니다.</p></div></div><button type="button" class="iv25-refresh" id="inventoryRefresh" aria-label="인벤토리 새로고침">${inventoryIcon('refresh')}<span>새로고침</span></button></header>
    <section id="inventoryGiftRecovery" class="iv25-gift-recovery" aria-label="이전 아이템 사용 결과" hidden></section>
    <div class="iv25-tools"><label class="iv25-search">${inventoryIcon('search')}<input id="inventorySearch" type="search" placeholder="아이템 이름으로 검색" aria-label="아이템 검색" autocomplete="off" maxlength="100" value="${escapeHtml(inventoryUiState.query)}"></label><label class="iv25-sort"><span>정렬</span><select id="inventorySort" aria-label="아이템 정렬">${[['DEFAULT','기본순'],['QUANTITY','수량 많은 순'],['RARITY','등급순'],['NAME','이름순']].map(([value,label])=>`<option value="${value}" ${value===inventoryUiState.sort?'selected':''}>${label}</option>`).join('')}</select></label><label class="iv25-owned"><input id="inventoryOwnedOnly" type="checkbox" ${inventoryUiState.ownedOnly?'checked':''}><span>보유한 아이템만</span></label></div>
    <nav id="inventoryToolbar" class="iv25-filters" aria-label="아이템 종류">${INVENTORY_GROUPS.map(([key,label])=>`<button type="button" data-inventory-filter="${key}" ${key==='REROLL'?'id="inventoryRerollFilter"':''} aria-pressed="${inventoryUiState.filter===key}"><span>${label}</span><b data-inventory-count="${key}">0</b></button>`).join('')}</nav>
    <div class="iv25-layout"><section class="iv25-collection" aria-label="아이템 목록"><div class="iv25-list-heading"><p id="inventoryResultsSummary" role="status">불러오는 중</p><button id="inventoryNewOnly" type="button" aria-pressed="${inventoryUiState.newOnly}"><i></i>새 아이템 <b id="inventoryNewCount">0</b></button></div><div id="inventoryGrid" class="iv25-grid">${Array.from({length:12},()=>'<div class="iv25-skeleton" aria-hidden="true"><i></i><span></span><b></b></div>').join('')}</div><p class="iv25-list-foot">${inventoryIcon('info')}아이템을 선택하면 상세 정보와 사용 방법을 확인할 수 있습니다.</p></section><aside id="inventoryDetail" class="iv25-detail" aria-label="선택한 아이템 상세">${inventoryEmptyDetail()}</aside></div>
    <dialog id="inventoryDetailDialog" class="iv25-dialog" aria-label="아이템 상세"><div class="iv25-dialog-head"><b>아이템 상세</b><button type="button" data-inventory-close aria-label="상세 닫기">${inventoryIcon('close')}</button></div><div id="inventoryDialogContent"></div></dialog>
  </section>`;
}
const inventoryUiState={owner:null,items:[],filter:'ALL',query:'',sort:'DEFAULT',ownedOnly:true,newOnly:false,selectedCode:'',request:0};
function inventoryPendingGifts(){
  const owner=loadUser()?.serverUserId;if(!owner)return [];
  try{const potionKey=`cnine.rank-potion.v1:${owner}`,potion=(()=>{try{return JSON.parse(localStorage.getItem(potionKey)||'null');}catch{return null;}})(),multiplier=({'RANK_EXP_POTION_2X_60M':2,'RANK_EXP_POTION_3X_60M':3})[potion?.itemCode];return [
    {code:'SIG_HUNTER_BOX',key:'sig-hunter-box',name:'시그헌터 박스'},
    {code:'REVERSECALL_STREAMER_GIFT_BOX',key:'reversecall-streamer-gift',name:'리버스콜 스트리머 선물'},
    {code:'CNINE_STREAMER_BOX',key:'cnine-streamer-box',name:'씨나인 스트리머 박스'},
    {code:'MERCENARY_UNIQUE_TIER1_BOX',key:'mercenary-unique-tier1-box',name:'용병 유니크 1단계 장비 상자',image:'/assets/items/mercenary-unique-tier1-box-v1.webp'},
    {code:'MERCENARY_GENESIS_TIER10_BOX',key:'mercenary-genesis-tier10-box',name:'용병 10단계 창세 장비 상자',image:'/assets/items/mercenary-genesis-tier10-box-v1.webp'},
    {code:'CNINE_WINTER_BOX',key:'cnine-winter-box',name:'씨나인 겨울박스',image:'assets/items/cnine-winter-box-v1.webp'},
    {code:'WORM_CONTEST_GIFT_BOX',key:'worm-contest-gift',name:'지렁이대회 사은품'},
    {code:'FUNDING_GIFT_BOX',key:'funding-gift',name:'펀딩 사은품'},
    {code:'RECRUITMENT_GIFT_BOX',key:'recruitment-gift',name:'영입전 사은품'},
    {code:'PINGDU_THANKS_GIFT_BOX',key:'pingdu-thanks-gift',name:'핑두의 감사 선물'},
    {code:'TOURNAMENT_GIFT_BOX',key:'tournament-gift',name:'대회 사은품'},
    {code:'AWAKENING_MATERIAL_PACK',storageKey:`cnine.choice.AWAKENING_MATERIAL_PACK:${owner}`,name:'각성 재료 팩',image:'/assets/items/awakening-material-pack-v1/pack.webp'},
    {code:'EMPEROR_EQUIPMENT_CHOICE_15',storageKey:`cnine.choice.EMPEROR_EQUIPMENT_CHOICE_15:${owner}`,name:'엠퍼러 +15 장비 선택상자',image:'assets/items/emperor-equipment-choice-15-v1.webp'},
    {code:'MERCENARY_GENESIS_TIER10_CHOICE_BOX',storageKey:`cnine.choice.MERCENARY_GENESIS_TIER10_CHOICE_BOX:${owner}`,name:'유니크 10단계 창세 장비 선택상자',image:'/assets/items/mercenary-genesis-tier10-choice-box-v1.webp'},
    {code:'MERCENARY_BREAKTHROUGH_21',storageKey:`cnine.choice.MERCENARY_BREAKTHROUGH_21:${owner}`,name:'용병 21레벨 최종 돌파권',image:'assets/items/mercenary-breakthrough-21-v1.webp'},
    {code:'PET_PUMPKIN_CHOICE_TICKET',storageKey:`cnine.pet-pumpkin-choice.v1:${owner}`,name:'호박펫 선택권',image:'assets/items/pumpkin-pet-choice-20261023/ticket.webp'},
    {code:'ICON_CARD_CHOICE_TICKET',storageKey:`cnine.icon-choice.v1:${owner}`,name:'아이콘 카드 선택권',image:'assets/items/icon-card-choice-20261020/ticket.webp'},
    ...(multiplier?[{code:potion.itemCode,storageKey:potionKey,name:`계급 경험치 ${multiplier}배 물약`,image:`assets/items/rank-exp-potions-20261020/${multiplier}x.webp`}]:[])
  ].filter(gift=>localStorage.getItem(gift.storageKey||`cnine:${gift.key}:${owner}:pending`));}catch{return [];}
}
function inventoryRenderGiftRecovery(){
  const target=document.getElementById('inventoryGiftRecovery');if(!target)return;
  const pending=inventoryPendingGifts();target.hidden=!pending.length;
  target.innerHTML=pending.length?`<div><b>이전 아이템 사용 결과</b><p>이전에 확인하지 못한 결과가 있습니다.</p></div><div class="iv25-gift-recovery-actions">${pending.map(gift=>`<button type="button" data-inventory-recover="${gift.code}">${gift.image?`<img src="${gift.image}" alt="" width="32" height="32">`:''}${gift.name} 확인${inventoryIcon('arrow')}</button>`).join('')}</div>`:'';
}
const INVENTORY_GROUPS=[['ALL','전체'],['PACK','팩·상자'],['MATERIAL','재료'],['ENTRY_TICKET','입장권'],['SKILL_CHIP','스킬칩'],['REROLL','재뽑기권'],['OTHER','기타']];
const INVENTORY_RARITIES={MAGIC:['마법',.5],HIGH:['고급',1],SPECIAL:['특수',1],PREMIUM:['프리미엄',4],PRIME:['프라임',4],NORMAL:['일반',0],COMMON:['일반',0],RARE:['희귀',1],EPIC:['영웅',2],LEGENDARY:['전설',3],MYTHIC:['신화',4],UNIQUE:['유니크',4],EMPEROR:['엠퍼러',4.5],MA:['MA',5],LIMITED:['LIMITED',6],PRESTIGE:['PRESTIGE',7],SUPERSTAR:['SUPERSTAR',8],FUR:['FUR',9]};
function inventoryIcon(name){const paths={box:'<path d="m3 7 9-4 9 4v11l-9 4-9-4Z M3 7l9 4 9-4M12 11v11M7 5l9 4"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',refresh:'<path d="M20 10a8 8 0 1 0-1 7M20 4v6h-6"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v1"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>'};return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">${paths[name]||paths.box}</svg>`;}
function inventoryItemGroup(item){
  const category=String(item.category||'').toUpperCase(),code=String(item.code||'').toUpperCase();
  if(category==='MATERIAL'||WORKSHOP_ONLY_ITEM_CODES.has(code))return 'MATERIAL';
  if(category==='SKILL_CHIP')return 'SKILL_CHIP';
  if(category==='REROLL'||RETIREMENT_REROLL_META[code]||code==='HIGH_GRADE_REROLL_TICKET')return 'REROLL';
  if(['CUBE','SUPPLY_BOX','VEHICLE_DRAW','PACK','CARD_PACK','GIFT_BOX'].includes(category)||['BLACK_MIRACLE_PACK','MAGIC_CARD_PACK','SUPERSTAR_GUARANTEED_PACK','NEW_USER_GIFT_BOX'].includes(code))return 'PACK';
  if(code==='SOOPKETLAND_HYPER_BURNING_TICKET'||code==='PINGDU_OLD_AXE'||code==='PINGDU_BAEMIN_TICKET')return 'OTHER';
  if(category==='ENTRY_TICKET'||['SOOPKETLAND_TICKET','SCRAPYARD_ENTRY_TICKET','CORE_RAID_ENTRY_TICKET'].includes(code))return 'ENTRY_TICKET';
  return 'OTHER';
}
function inventoryItemMeta(item){
  const code=String(item.code||'').toUpperCase(),group=inventoryItemGroup(item),quantity=Math.max(0,Number(item.quantity)||0),owned=quantity>0,isMaterial=group==='MATERIAL',isWorkshopOnly=WORKSHOP_ONLY_ITEM_CODES.has(code),rarity=String(item.rarity||'NORMAL').toUpperCase();
  const usable=code!=='SOOPKETLAND_HYPER_BURNING_TICKET'&&item.usable!==false&&item.usable!==0&&(!isMaterial||['SIG_HUNTER_BOX','GUARANTEED_ENHANCEMENT_SCROLL'].includes(code))&&!isWorkshopOnly&&group!=='SKILL_CHIP';
  const action=code==='AWAKENING_MATERIAL_PACK'?'받을 용병 선택':(code==='EMPEROR_EQUIPMENT_CHOICE_15'||code==='MERCENARY_GENESIS_TIER10_CHOICE_BOX')?'받을 장비 선택':code==='MERCENARY_BREAKTHROUGH_21'?'돌파할 용병 선택':code==='GUARANTEED_ENHANCEMENT_SCROLL'?'확정 강화할 장비 선택':code==='SIG_HUNTER_BOX'?'상자 열기':code==='SOOPKETLAND_TICKET'?'리버스랜드 입장':code==='SCRAPYARD_ENTRY_TICKET'?'폐차장 입장':code==='HIGH_GRADE_REROLL_TICKET'?'재뽑기 화면 열기':group==='REROLL'?'재뽑기':code==='SUIT_CORE_SUPPLY_BOX'?'슈트코어 일괄 개봉':code.startsWith('PRIME_')?'프라임 일괄 개봉':code==='VEHICLE_DRAW_TICKET'?'이동수단 뽑기':String(item.category||'').toUpperCase()==='CUBE'?'큐브 개봉':group==='PACK'?'아이템 개봉':'아이템 사용';
  const reason=!owned?'보유하고 있지 않은 아이템입니다.':isWorkshopOnly?'제작소 전용':item.useDisabledMessage||(isMaterial?'제작에 사용하는 재료입니다. 인벤토리에서 직접 사용하지 않습니다.':group==='SKILL_CHIP'?'장비 → 스킬칩 탭에서 장착':'현재 사용이 중지된 아이템입니다.');
  return {code,group,quantity,owned,usable,action,reason,rarity,grade:INVENTORY_RARITIES[rarity]?.[0]||rarity,rank:INVENTORY_RARITIES[rarity]?.[1]||0,kind:rarity.toLowerCase().replace(/[^a-z0-9_-]/g,''),categoryLabel:INVENTORY_GROUPS.find(x=>x[0]===group)?.[1]||'기타'};
}
function inventoryItemVisual(item){
  const code=String(item.code||'').toUpperCase();
  if(code==='MASTER_STAR')return '<span class="iv25-star-art" aria-hidden="true">★</span>';
  if(item.category==='REROLL')return `<span class="iv25-ticket-art" aria-hidden="true"><small>${escapeHtml(item.rarity||'')}</small><b>재뽑기권</b><i></i></span>`;
  const image=code==='PRIME_EQUIPMENT_SUPPLY_BOX'?'assets/ui/packs/prime-armory-equipment-box-v1.png?v=1985-prime-live':code==='PRIME_VEHICLE_DRAW_TICKET'?'assets/items/prime-hyperdrive-vehicle-pack-v1.png?v=1985-prime-live':code==='VEHICLE_DRAW_TICKET'?'assets/items/vehicle-draw-ticket-v1391.png?v=1393':code==='MAGIC_CARD_PACK'?'assets/ui/packs/reverse-call-20261016/magic-season1-320.webp?v=1482':item.image;
  return `${image?`<img src="${escapeHtml(image)}" alt="" loading="lazy" decoding="async">`:''}<span class="iv25-art-fallback" ${image?'hidden':''}>${inventoryIcon('box')}</span>`;
}
function inventoryCompactQuantity(quantity){return quantity>=10000?new Intl.NumberFormat('ko-KR',{notation:'compact',maximumFractionDigits:1}).format(quantity):quantity.toLocaleString();}
function inventoryItemMarkup(item){
  const meta=inventoryItemMeta(item),selected=inventoryUiState.selectedCode===String(item.code);
  return `<button type="button" class="iv25-item iv25-rarity-${meta.kind} ${meta.owned?'':'iv25-unowned'}" data-inventory-select="${escapeHtml(item.code)}" aria-pressed="${selected}" aria-label="${escapeHtml(item.name)}, 보유 ${meta.quantity.toLocaleString()}개${item.unseenQuantity>0?', 새 아이템':''}"><span class="iv25-item-top"><span class="iv25-grade">${escapeHtml(meta.grade)}</span>${item.unseenQuantity>0?'<em class="iv25-new">NEW</em>':''}</span><span class="iv25-item-art">${inventoryItemVisual(item)}</span><span class="iv25-item-name">${escapeHtml(item.name)}</span><span class="iv25-item-bottom"><small>${!meta.owned?'미보유':meta.group==='MATERIAL'?'재료':meta.group==='SKILL_CHIP'?'장착용':!meta.usable?(meta.code==='BLACK_MIRACLE_PACK'?'사용 중지':'전용 아이템'):meta.categoryLabel}</small><strong title="보유 ${meta.quantity.toLocaleString()}개"><span>×</span>${inventoryCompactQuantity(meta.quantity)}</strong></span></button>`;
}
function inventoryEmptyDetail(){return `<div class="iv25-detail-empty">${inventoryIcon('box')}<b>아이템을 선택하세요</b><p>선택한 아이템의 정보와<br>사용 방법이 여기에 표시됩니다.</p></div>`;}
function inventoryDetailMarkup(item){
  const meta=inventoryItemMeta(item);
  return `<div class="iv25-detail-inner iv25-rarity-${meta.kind}"><div class="iv25-detail-label"><span>선택한 아이템</span><b class="iv25-grade">${escapeHtml(meta.grade)}</b></div><div class="iv25-detail-art">${inventoryItemVisual(item)}</div><div class="iv25-detail-copy"><span class="iv25-category-tag">${meta.categoryLabel}</span><h3>${escapeHtml(item.name)}</h3><p>${escapeHtml(item.description||'등록된 설명이 없습니다.')}</p></div><dl class="iv25-quantity"><dt>보유 수량</dt><dd>${meta.quantity.toLocaleString()}<span>개</span></dd></dl><div class="iv25-use-state ${meta.owned&&meta.usable?'iv25-can-use':''}"><i></i><span>${meta.owned&&meta.usable?'사용할 수 있는 아이템':escapeHtml(meta.reason)}</span></div><button type="button" class="iv25-use" data-inventory-use="${escapeHtml(item.code)}" ${meta.owned&&meta.usable?'':'disabled'}><span>${!meta.owned?'미보유':meta.usable?meta.action:meta.group==='MATERIAL'?'재료 전용':meta.group==='SKILL_CHIP'?'장비에서 장착':['CORE_RAID_ENTRY_TICKET','PINGDU_OLD_AXE','PINGDU_BAEMIN_TICKET','UNIQUE_ADVANCEMENT_PASS'].includes(meta.code)?'전용 화면에서 사용':'현재 사용 불가'}</span>${inventoryIcon('arrow')}</button>${meta.owned&&meta.usable?'<p class="iv25-action-note">다음 화면에서 사용 내용을 확인할 수 있습니다.</p>':''}</div>`;
}
function inventoryVisibleItems(items){
  const query=inventoryUiState.query.trim().toLocaleLowerCase('ko');
  const list=items.filter(item=>item.code!=='SOOPKETLAND_HYPER_BURNING_TICKET'&&(!inventoryUiState.ownedOnly||Number(item.quantity)>0)&&(!inventoryUiState.newOnly||Number(item.unseenQuantity)>0)&&(inventoryUiState.filter==='ALL'||inventoryItemGroup(item)===inventoryUiState.filter)&&(!query||`${item.name||''} ${item.subtitle||''} ${item.description||''} ${item.code||''}`.toLocaleLowerCase('ko').includes(query)));
  const name=(a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ko');
  if(inventoryUiState.sort==='QUANTITY')list.sort((a,b)=>Number(b.quantity)-Number(a.quantity)||name(a,b));
  if(inventoryUiState.sort==='RARITY')list.sort((a,b)=>inventoryItemMeta(b).rank-inventoryItemMeta(a).rank||name(a,b));
  if(inventoryUiState.sort==='NAME')list.sort(name);
  return list;
}
function inventoryBindImages(root){root?.querySelectorAll('.iv25-item-art img,.iv25-detail-art img').forEach(img=>{const fail=()=>{img.hidden=true;const fallback=img.nextElementSibling;if(fallback)fallback.hidden=false;};img.onerror=fail;if(img.complete&&!img.naturalWidth)fail();});}
function inventoryRenderDetail(){
  const item=inventoryUiState.items.find(x=>String(x.code)===inventoryUiState.selectedCode),markup=item?inventoryDetailMarkup(item):inventoryEmptyDetail();
  for(const id of ['inventoryDetail','inventoryDialogContent']){const target=document.getElementById(id);if(target){target.innerHTML=markup;inventoryBindImages(target);}}
}
function renderInventoryItems(items,filter=inventoryUiState.filter){
  const grid=document.getElementById('inventoryGrid');if(!grid)return;
  inventoryUiState.filter=INVENTORY_GROUPS.some(x=>x[0]===filter)?filter:'ALL';
  const visible=inventoryVisibleItems(items);
  if(!visible.some(x=>String(x.code)===inventoryUiState.selectedCode))inventoryUiState.selectedCode=String(visible[0]?.code||'');
  grid.innerHTML=visible.map(inventoryItemMarkup).join('')||`<div class="iv25-empty">${inventoryIcon(inventoryUiState.query?'search':'box')}<b>${inventoryUiState.query?'검색 결과가 없습니다.':'표시할 아이템이 없습니다.'}</b><p>${inventoryUiState.query?'다른 이름으로 검색하거나 필터를 변경해 보세요.':inventoryUiState.ownedOnly?'보유품 필터를 해제하면 등록된 아이템을 확인할 수 있습니다.':'선택한 종류에 등록된 아이템이 없습니다.'}</p><button type="button" data-inventory-reset>전체 아이템 보기</button></div>`;
  inventoryBindImages(grid);inventoryRenderDetail();
  const scope=items.filter(x=>!inventoryUiState.ownedOnly||Number(x.quantity)>0);
  document.querySelectorAll('#inventoryToolbar [data-inventory-filter]').forEach(button=>{const key=button.dataset.inventoryFilter;button.setAttribute('aria-pressed',String(key===inventoryUiState.filter));button.querySelector('b').textContent=String(key==='ALL'?scope.length:scope.filter(x=>inventoryItemGroup(x)===key).length);});
  const result=document.getElementById('inventoryResultsSummary');if(result)result.innerHTML=`<strong>${visible.length.toLocaleString()}</strong>종 표시${inventoryUiState.query?`<span>· “${escapeHtml(inventoryUiState.query.trim())}” 검색</span>`:''}`;
  const newButton=document.getElementById('inventoryNewOnly');if(newButton){newButton.setAttribute('aria-pressed',String(inventoryUiState.newOnly));document.getElementById('inventoryNewCount').textContent=String(scope.filter(x=>Number(x.unseenQuantity)>0).length);}
}
function bindInventoryControls(vault){
  if(vault.dataset.bound)return;vault.dataset.bound='1';
  const render=()=>renderInventoryItems(inventoryUiState.items);
  vault.querySelector('#inventorySearch').oninput=event=>{inventoryUiState.query=event.target.value;render();};
  vault.querySelector('#inventorySort').onchange=event=>{inventoryUiState.sort=event.target.value;render();};
  vault.querySelector('#inventoryOwnedOnly').onchange=event=>{inventoryUiState.ownedOnly=event.target.checked;render();};
  vault.querySelector('#inventoryRefresh').onclick=()=>{clearApiCache('inventory');loadInventory();};
  const dialog=vault.querySelector('#inventoryDetailDialog');
  vault.onclick=event=>{
    const target=event.target.closest('button');
    if(event.target===dialog||target?.hasAttribute('data-inventory-close')){dialog.close();return;}
    if(!target||target.disabled)return;
    if(target.dataset.inventoryFilter){inventoryUiState.filter=target.dataset.inventoryFilter;render();}
    else if(target.id==='inventoryNewOnly'){inventoryUiState.newOnly=!inventoryUiState.newOnly;render();}
    else if(target.hasAttribute('data-inventory-reset')){Object.assign(inventoryUiState,{filter:'ALL',query:'',ownedOnly:false,newOnly:false});vault.querySelector('#inventorySearch').value='';vault.querySelector('#inventoryOwnedOnly').checked=false;render();}
    else if(target.dataset.inventorySelect){inventoryUiState.selectedCode=target.dataset.inventorySelect;gridSelection();inventoryRenderDetail();if(window.matchMedia('(max-width:700px)').matches&&!dialog.open)dialog.showModal();}
    else if(target.dataset.inventoryRecover){
      if(vault.getAttribute('aria-busy')==='true'||document.querySelector('#modal.show'))return;
      const gift=inventoryPendingGifts().find(x=>x.code===target.dataset.inventoryRecover);
      if(!gift){inventoryRenderGiftRecovery();return;}
      if(dialog.open)dialog.close();
      openInventoryPack(gift.code,inventoryUiState.items.find(x=>x.code===gift.code)?.quantity||0);
    }
    else if(target.dataset.inventoryUse){if(vault.getAttribute('aria-busy')==='true')return;const item=inventoryUiState.items.find(x=>String(x.code)===target.dataset.inventoryUse);if(!item)return;const meta=inventoryItemMeta(item);if(!meta.owned||!meta.usable)return;if(dialog.open)dialog.close();openInventoryPack(item.code,meta.quantity);}
  };
  function gridSelection(){vault.querySelectorAll('[data-inventory-select]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.inventorySelect===inventoryUiState.selectedCode)));}
}
async function loadInventory(){
  const vault=document.getElementById('inventoryVault'),grid=document.getElementById('inventoryGrid');if(!vault||!grid)return;
  const request=++inventoryUiState.request;vault.setAttribute('aria-busy','true');bindInventoryControls(vault);vault.querySelector('#inventoryRefresh').disabled=true;
  try{
    const d=await apiRequest('inventory');if(request!==inventoryUiState.request||!vault.isConnected)return;
    const items=Array.isArray(d.items)?d.items.filter(item=>item.code!=='SOOPKETLAND_HYPER_BURNING_TICKET'):[];inventoryUiState.items=items;
    const summary=vault.querySelector('#inventoryOwnedSummary'),owned=items.filter(x=>Number(x.quantity)>0),total=owned.reduce((sum,item)=>sum+Number(item.quantity),0);
    summary.innerHTML=`<strong>${owned.length.toLocaleString()}</strong>종 보유 <span>·</span> 총 <strong>${total.toLocaleString()}</strong>개`;
    renderInventoryItems(items);vault.setAttribute('aria-busy','false');vault.querySelector('#inventoryRefresh').disabled=false;
    // Preserve uncertain receipt IDs, but only recover them after an explicit click.
    inventoryRenderGiftRecovery();
    if(d.unseenTotal)apiRequest('inventory/seen',{method:'POST',body:'{}'}).then(()=>clearApiCache('inventory')).catch(()=>{});
  }catch(error){
    if(request!==inventoryUiState.request||!vault.isConnected)return;
    inventoryUiState.items=[];inventoryUiState.selectedCode='';vault.setAttribute('aria-busy','false');vault.querySelector('#inventoryRefresh').disabled=false;renderInventoryItems([]);
    grid.innerHTML=`<div class="iv25-empty iv25-error">${inventoryIcon('info')}<b>보관함을 불러오지 못했습니다.</b><p>${escapeHtml(error.message)}</p><button type="button" id="inventoryRetry">다시 불러오기</button></div>`;
    inventoryRenderDetail();vault.querySelector('#inventoryOwnedSummary').textContent='보유 정보를 확인할 수 없습니다.';vault.querySelector('#inventoryResultsSummary').textContent='연결 오류';
    document.getElementById('inventoryRetry').onclick=()=>{clearApiCache('inventory');loadInventory();};
  }
}

let landSuperstarBusy=false;
async function openGuaranteedSuperstarTicket(){
  if(landSuperstarBusy)return;
  if(!confirm('슈퍼스타팩 확정권 1개를 사용해 슈퍼스타 카드 1장을 100% 획득할까요?'))return;
  landSuperstarBusy=true;const key=`soopketland.superstar.v2065:${loadUser()?.serverUserId||''}`;
  try{
    let requestId=localStorage.getItem(key);if(!requestId){requestId=crypto.randomUUID();localStorage.setItem(key,requestId)}
    const result=await apiRequest('soopketland/superstar/open',{method:'POST',body:JSON.stringify({requestId})});
    localStorage.removeItem(key);clearApiCache('inventory');clearApiCache('cards');clearApiCache('shell/summary');
    alert(result.message);await loadInventory();
  }catch(error){alert(error.message)}finally{landSuperstarBusy=false}
}
async function openInventoryPack(itemCode,ownedQuantity=0){
  if(itemCode==='GUARANTEED_ENHANCEMENT_SCROLL'){location.assign('/equipment-forge/?guaranteed=1');return;}
  if(itemCode==='MERCENARY_XP_TRANSFER_POTION'){location.href='/mercenary-codex/leveling/transfer.html';return;}
  if(['RANK_EXP_POTION_2X_60M','RANK_EXP_POTION_3X_60M'].includes(itemCode)){
    const dialog=document.getElementById('inventoryDetailDialog'),body=document.getElementById('inventoryDialogContent');
    if(!dialog||!body)return renderShell('inventory');
    try{const {openRankExpPotion}=await import('/js/rank-exp-potion-v1.mjs?v=20261020-v1');await openRankExpPotion({itemCode,userId:loadUser()?.serverUserId,dialog,body,token:()=>API_TOKEN,onClose:inventoryRenderGiftRecovery,onApplied:buff=>{setRankExpPotionState(buff);renderLiveOperations();},refresh:async()=>{clearApiCache('inventory');clearApiCache('account-rank/status');clearApiCache('rank-exp-potion/status');await loadInventory();}});}catch(error){alert(error.message)}
    return;
  }
  if (['MERCENARY_UNIQUE_TIER1_BOX','MERCENARY_GENESIS_TIER10_BOX'].includes(itemCode)) {
    try {
      const {openMercenaryEquipmentBox} = await import('/js/mercenary-unique-box-v1.mjs?v=20261201-genesis');
      openMercenaryEquipmentBox({
        host:document.getElementById('inventoryVault'), userId:loadUser()?.serverUserId, token:() => API_TOKEN,
        itemCode, ownedQuantity, apiRequest, onClose:inventoryRenderGiftRecovery,
        refresh:() => { clearApiCache('inventory'); API_INFLIGHT.delete('inventory'); return loadInventory(); }
      });
    } catch (error) { alert(error.message); }
    return;
  }
  if(['EMPEROR_EQUIPMENT_CHOICE_15','MERCENARY_GENESIS_TIER10_CHOICE_BOX','MERCENARY_BREAKTHROUGH_21','AWAKENING_MATERIAL_PACK'].includes(itemCode)){
    const host=document.getElementById('inventoryVault');
    if(!host)return renderShell('inventory');
    try{
      const {openInventoryChoice}=await import('/js/inventory-choice-v1.mjs?v=20261203-genesis');
      await openInventoryChoice({itemCode,userId:loadUser()?.serverUserId,token:()=>API_TOKEN,apiRequest,host,onClose:inventoryRenderGiftRecovery,
        refresh:recovered=>{
          if(recovered)PLAYER_STATE_MUTATION_EPOCH++;
          clearApiCache('inventory');API_INFLIGHT.delete('inventory');return loadInventory();
        }});
    }catch(error){alert(error.message);}
    return;
  }
  if(itemCode==='PET_PUMPKIN_CHOICE_TICKET'){
    const dialog=document.getElementById('inventoryDetailDialog'),body=document.getElementById('inventoryDialogContent');
    if(!dialog||!body)return renderShell('inventory');
    try{const {openPetPumpkinChoice}=await import('/js/pet-pumpkin-choice-v1.mjs?v=20261023-v1');await openPetPumpkinChoice({userId:loadUser()?.serverUserId,dialog,body,token:()=>API_TOKEN,onClose:inventoryRenderGiftRecovery,refresh:async()=>{clearApiCache('inventory');clearApiCache('pets');clearApiCache('shell/summary');await loadInventory();}});}catch(error){alert(error.message)}
    return;
  }
  if(itemCode==='ICON_CARD_CHOICE_TICKET'){
    const dialog=document.getElementById('inventoryDetailDialog'),body=document.getElementById('inventoryDialogContent');
    if(!dialog||!body)return renderShell('inventory');
    try{const {openIconCardChoice}=await import('/js/icon-card-choice-v1.mjs?v=20261020-v1');await openIconCardChoice({userId:loadUser()?.serverUserId,dialog,body,token:()=>API_TOKEN,onClose:inventoryRenderGiftRecovery,refresh:async()=>{clearApiCache('inventory');clearApiCache('cards');clearApiCache('shell/summary');await loadInventory();}});}catch(error){alert(error.message)}
    return;
  }
  if(itemCode==='PET_SEAL_ORB'){location.assign('/pets/opening/');return;}
  if(itemCode==='MERCENARY_SSS_REROLL_TICKET'){location.assign('/mercenary-codex/sss-reroll/');return;}
  if(itemCode==='MIRACLE_CUBE'){location.assign('/miracle-cube/');return;}
  if(itemCode==='SSS_MIRACLE_CUBE'){location.assign('/sss-miracle-cube/');return;}
  if(['SUPERSTAR_UPGRADE_13_TICKET','VEHICLE_PARTS_150_CHOICE'].includes(itemCode)){
    const dialog=document.getElementById('inventoryDetailDialog'),body=document.getElementById('inventoryDialogContent');
    if(!dialog||!body)return renderShell('inventory');
    try{const {openEventVoucher}=await import('/js/event-vouchers-v1.js?v=inventory-20261019');await openEventVoucher({itemCode,userId:loadUser()?.serverUserId,dialog,body,token:()=>API_TOKEN,inventoryStyle:true,refresh:async()=>{clearApiCache('inventory');clearApiCache('cards');await loadInventory();}});}catch(error){alert(error.message)}
    return;
  }
  if(itemCode==='SIG_HUNTER_BOX'){
    try{
      await ensureFeatureResources('sigHunterBox');
      return await window.SigHunterBoxV1.open({apiRequest,clearApiCache,loadUser,saveUser,apiUserToLocal,renderShell},ownedQuantity);
    }catch(error){console.warn('시그헌터 박스 화면 로드 실패:',error);alert('선물 화면을 불러오지 못했습니다. 다시 눌러 주세요.');return;}
  }
  if(itemCode==='REVERSECALL_STREAMER_GIFT_BOX'){
    try{
      await ensureFeatureResources('reversecallStreamerGift');
      return await window.ReversecallStreamerGiftV1.open({apiRequest,clearApiCache,loadUser,saveUser,apiUserToLocal,renderShell},ownedQuantity);
    }catch(error){console.warn('스트리머 선물 화면 로드 실패:',error);alert('선물 화면을 불러오지 못했습니다. 다시 눌러 주세요.');return;}
  }
  if(itemCode==='CNINE_STREAMER_BOX'||itemCode==='CNINE_WINTER_BOX'){
    try{
      await ensureFeatureResources('cnineStreamerBox');
      return await window.CnineStreamerBoxV1.open({apiRequest,clearApiCache,loadUser,saveUser,apiUserToLocal,renderShell},ownedQuantity,itemCode);
    }catch(error){console.warn('스트리머 선물 화면 로드 실패:',error);alert('선물 화면을 불러오지 못했습니다. 다시 눌러 주세요.');return;}
  }
  if(itemCode==='PINGDU_THANKS_GIFT_BOX'){
    try{
      await ensureFeatureResources('pingduThanksGift');
      return window.PingduThanksGiftV1.open({apiRequest,clearApiCache,loadUser,saveUser,apiUserToLocal,renderShell},ownedQuantity);
    }catch(error){console.warn('감사 선물 화면 로드 실패:',error);alert('감사 선물 화면을 불러오지 못했습니다. 다시 눌러 주세요.');return;}
  }
  if(itemCode==='RECRUITMENT_GIFT_BOX')return window.RecruitmentGiftV1.open({apiRequest,clearApiCache,loadUser,saveUser,apiUserToLocal,renderShell},ownedQuantity);
  if(itemCode==='WORM_CONTEST_GIFT_BOX')return window.WormContestGiftV1.open({apiRequest,clearApiCache,loadUser,saveUser,apiUserToLocal,renderShell},ownedQuantity);
  if(itemCode==='FUNDING_GIFT_BOX')return window.FundingGiftV1.open({apiRequest,clearApiCache,loadUser,saveUser,apiUserToLocal,renderShell},ownedQuantity);
  if(itemCode==='TOURNAMENT_GIFT_BOX')return window.TournamentGiftV1.open({apiRequest,clearApiCache,loadUser,saveUser,apiUserToLocal,renderShell},ownedQuantity);
  if(itemCode==='NEW_USER_GIFT_BOX')return window.NewUserGiftV2075.open({apiRequest,clearApiCache,loadUser,saveUser,apiUserToLocal,renderShell});
  if(itemCode==='SUPERSTAR_GUARANTEED_PACK')return openGuaranteedSuperstarTicket();
  if(WORKSHOP_ONLY_ITEM_CODES.has(String(itemCode||'').toUpperCase()))return showSupplyNotice('차량 부품은 제작소에서만 사용할 수 있습니다.',true);
  if(itemCode==='SOOPKETLAND_TICKET')return renderShell('soopketland');
  if(itemCode==='SOOPKETLAND_HYPER_BURNING_TICKET')return alert('하이퍼버닝 발동권은 삭제되어 사용할 수 없습니다.');
  if(itemCode==='SCRAPYARD_ENTRY_TICKET')return renderShell('scrapyard');
  if(itemCode==='BLACK_MIRACLE_PACK')return openBlackMiraclePack(ownedQuantity);
  if(itemCode==='MAGIC_CARD_PACK')return openMagicCardPack(ownedQuantity);
  if(itemCode==='SUIT_CORE_SUPPLY_BOX')return openPrimeDrawPack('suit_core',ownedQuantity);
  if(itemCode==='PRIME_EQUIPMENT_SUPPLY_BOX')return openPrimeDrawPack('equipment',ownedQuantity);
  if(itemCode==='PRIME_VEHICLE_DRAW_TICKET')return openPrimeDrawPack('vehicle',ownedQuantity);
  if(itemCode==='EQUIPMENT_SUPPLY_BOX')return openEquipmentSupplyBox(ownedQuantity);
  if(itemCode==='VEHICLE_DRAW_TICKET'&&window.VehicleDrawV1388)return window.VehicleDrawV1388.open(ownedQuantity);
  if(itemCode==='HIGH_GRADE_REROLL_TICKET'){
    try{
      await ensureFeatureResources('dexTools');
      if(typeof window.HighGradeReroll?.open!=='function')throw new Error('재뽑기 기능을 초기화하지 못했습니다.');
      return window.HighGradeReroll.open();
    }catch(error){alert(error.message||'재뽑기 화면을 불러오지 못했습니다.');return}
  }
  const reroll=RETIREMENT_REROLL_META[itemCode]||null;
  const cubeItems={GUARANTEED_MA_PACK:{title:'MA 확정 큐브',image:'assets/ui/packs/reverse-call-20261016/premium-cube-768.webp?v=1218-soop-cube-premium',range:'MA 확정',theme:'ma'},GUARANTEED_LIMITED_PACK:{title:'리미티드 확정 큐브',image:'assets/ui/packs/reverse-call-20261016/premium-cube-768.webp?v=1218-soop-cube-premium',range:'LIMITED 확정',theme:'limited'}};
  const cubeMeta=cubeItems[itemCode]||null;if(!reroll&&!cubeMeta){alert('이 아이템의 사용 화면을 찾을 수 없습니다.');return}
  const meta=reroll?{...reroll,range:`${reroll.grade} 활성 카드`,kind:'reroll'}:{...cubeMeta,kind:'cube'},modal=document.getElementById('modal');
  const selectedCount=1;let busy=false;
  const stageVisual=reroll?`<div class="inventory-open-ticket"><small>${escapeHtml(meta.grade)}</small><b>REROLL</b><span>REVERSE CALL RETIREMENT REWARD</span></div>`:`<img src="${meta.image}" alt="${meta.title}">`;
  modal.className=`modal show inventory-open-modal inventory-open-${meta.theme} ${reroll?'inventory-open-reroll':''}`;
  modal.innerHTML=`<div class="modal-panel inventory-open-panel"><button type="button" class="icon-close" id="inventoryOpenClose">×</button><div class="inventory-open-intro"><h2>${meta.title}</h2><p>${reroll?'퇴사 처리된 카드를 대신해 같은 등급의 활성 카드 1장을 다시 뽑습니다.':'해당 등급의 카드 1장을 획득합니다.'}</p></div><div class="inventory-open-stage"><span class="inventory-open-aura"></span><span class="inventory-open-ring r1"></span><span class="inventory-open-ring r2"></span>${stageVisual}</div><div class="inventory-open-warning"><b>${reroll?'재뽑기 등급':'등장 범위'}</b><span id="inventoryOpenRange">${meta.range} · 카드 1장</span></div><button type="button" class="btn inventory-open-confirm" id="inventoryOpenConfirm">${reroll?'재뽑기 실행':'1개 개방'}</button><small id="inventoryOpenBalance">보유 ${Number(ownedQuantity).toLocaleString()}개 · 완료되면 ${reroll?'재뽑기권':'인벤토리 수량'} ${selectedCount}개가 차감됩니다.</small></div>`;
  const close=()=>{if(busy)return;modal.className='modal';modal.innerHTML=''};
  document.getElementById('inventoryOpenClose').onclick=close;
  document.getElementById('inventoryOpenConfirm').onclick=async()=>{
    if(busy)return;
    const btn=document.getElementById('inventoryOpenConfirm'),panel=modal.querySelector('.inventory-open-panel'),requestId=globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`;
    busy=true;btn.disabled=true;btn.textContent=reroll?'재뽑기 처리 중':selectedCount>1?`${selectedCount}개 결과 계산 중`:'봉인 확인 중';panel.classList.add('opening');
    try{
      const d=await apiRequest('inventory/use',{method:'POST',body:JSON.stringify({itemCode,requestId,count:selectedCount})}),drawResults=Array.isArray(d.results)&&d.results.length?d.results:[{card:d.card,duplicate:d.duplicate,shardGained:d.shardGained,masterStarGained:d.masterStarGained}];
      clearApiCache('inventory');clearApiCache('shell/summary');clearApiCache('cards');mergeClientCards(drawResults.map(result=>result.card));saveUser(apiUserToLocal(d.user));
      await new Promise(resolve=>setTimeout(resolve,selectedCount>1?650:950));
      const configuredCard=cards.find(x=>String(x.id)===String(d.card.id))||{},resultCard={...configuredCard,...d.card,id:String(d.card.id),grade:d.card.grade||d.card.rarity,focusX:Number(d.card.focusX??configuredCard.focusX??50),focusY:Number(d.card.focusY??configuredCard.focusY??50)};
      await playConfiguredAcquisitionCutscene(resultCard);
      panel.classList.remove('opening');panel.classList.add('revealed');busy=false;
      panel.innerHTML=`<div class="inventory-result-head"><h2>${d.duplicate?'카드 중복 획득':reroll?'재뽑기 완료':'새로운 카드 획득'}</h2><span>${escapeHtml(d.card.grade)} 등급 보상</span></div><div class="inventory-result-card-wrap">${cardHtml(resultCard,true,'inventory-result-card',apiUserToLocal(d.user))}</div><div class="inventory-result-info"><b>${escapeHtml(d.card.title)}</b><span>${escapeHtml(d.card.name||'')} · ${escapeHtml(d.card.grade)}</span>${d.duplicate?`<em>중복 보상 · 카드 조각 +${Number(d.shardGained).toLocaleString()}${Number(d.masterStarGained||0)>0?' · 마스터의 별 +1':''}</em>`:'<em>신규 카드 등록</em>'}</div><button type="button" class="btn" id="inventoryResultConfirm">인벤토리로 돌아가기</button>`;
      document.getElementById('inventoryResultConfirm').onclick=()=>{modal.className='modal';modal.innerHTML='';renderShell('inventory')};
    }catch(e){busy=false;panel.classList.remove('opening');btn.disabled=false;btn.textContent=reroll?'재뽑기 실행':`${selectedCount}개 개방`;alert(e.message)}
  };
}

async function openMagicCardPack(ownedQuantity=0){
  const modal=document.getElementById('modal');let settings={magicCardWeight:50,magicCrystalWeight:30,cardShardWeight:20,magicCrystalMin:50,magicCrystalMax:120,cardShardMin:200,cardShardMax:500};
  try{const status=await apiRequest('magic/status');settings={...settings,...(status.settings?.packRewards||{})}}catch{}
  const total=Math.max(1,Number(settings.magicCardWeight||0)+Number(settings.magicCrystalWeight||0)+Number(settings.cardShardWeight||0)),percent=value=>Math.round(Number(value||0)*1000/total)/10;
  modal.className='modal show magic-pack-open-modal';
  modal.innerHTML=`<div class="modal-panel inventory-open-panel magic-pack-open-panel"><button type="button" class="icon-close" id="magicPackClose">×</button><div class="inventory-open-intro"><small>ARCANA MIXED REWARD</small><h2>마법카드팩 개봉</h2><p>마법카드만 반복되지 않도록 카드·마법 결정·카드 조각 중 하나를 획득합니다.</p></div><div class="inventory-open-stage magic-pack-stage"><span class="inventory-open-aura"></span><span class="inventory-open-ring r1"></span><span class="inventory-open-ring r2"></span><img src="assets/ui/packs/reverse-call-20261016/magic-season1-320.webp?v=1701" srcset="assets/ui/packs/reverse-call-20261016/magic-season1-320.webp?v=1701 320w, assets/ui/packs/reverse-call-20261016/magic-season1-768.webp?v=1701 768w" alt="마법카드팩"></div><div class="magic-pack-pool"><span><b>${percent(settings.magicCardWeight)}%</b> 마법카드</span><span><b>${percent(settings.magicCrystalWeight)}%</b> 결정 ${Number(settings.magicCrystalMin).toLocaleString()}~${Number(settings.magicCrystalMax).toLocaleString()}</span><span><b>${percent(settings.cardShardWeight)}%</b> 조각 ${Number(settings.cardShardMin).toLocaleString()}~${Number(settings.cardShardMax).toLocaleString()}</span></div><button type="button" class="btn inventory-open-confirm" id="magicPackOpen">1팩 개봉</button><small>보유 ${Number(ownedQuantity).toLocaleString()}개 · 동일 마법카드는 강화 재료 1장으로 누적됩니다.</small></div>`;
  const close=()=>{modal.className='modal';modal.innerHTML=''};document.getElementById('magicPackClose').onclick=close;
  document.getElementById('magicPackOpen').onclick=async()=>{
    const button=document.getElementById('magicPackOpen'),panel=modal.querySelector('.magic-pack-open-panel'),requestId=globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`;
    button.disabled=true;button.textContent='아르카나 봉인 해제 중';panel.classList.add('opening');
    try{
      const d=await apiRequest('magic/pack/open',{method:'POST',body:JSON.stringify({requestId})});clearApiCache('inventory');clearApiCache('shell/summary');clearApiCache('magic/status');
      const current=loadUser();if(current){current.magicCrystals=Number(d.magicCrystals??current.magicCrystals??0);current.cardShards=Number(d.cardShards??current.cardShards??0);saveUser(current)}
      await new Promise(resolve=>setTimeout(resolve,850));panel.classList.remove('opening');panel.classList.add('revealed');const reward=d.reward||{},card=reward.card||{},isCard=reward.type==='MAGIC_CARD',symbol=reward.type==='MAGIC_CRYSTAL'?'✦':'◇';
      panel.innerHTML=`<div class="magic-pack-result"><small>ARCANA REWARD</small><h2>${escapeHtml(reward.label||'보상 획득')}</h2>${isCard?`<div class="magic-pack-card-result">${magicImage(card)}<span>${reward.duplicate?'강화 재료 +1':'NEW MAGIC CARD'}</span></div><b>${escapeHtml(card.name||'마법카드')}</b><p>보유 ${Number(reward.quantityAfter||1).toLocaleString()}장${Number(reward.refund||0)>0?` · 중복 환급 ✦ ${Number(reward.refund).toLocaleString()}`:''}</p>`:`<div class="magic-pack-reward-symbol type-${escapeHtml(String(reward.type||'').toLowerCase())}">${symbol}</div><b>${escapeHtml(reward.label||'보상')}</b><strong>+${Number(reward.amount||0).toLocaleString()}</strong>`}<button type="button" class="btn" id="magicPackDone">확인</button></div>`;
      document.getElementById('magicPackDone').onclick=()=>{close();renderShell('inventory')};
    }catch(error){panel.classList.remove('opening');button.disabled=false;button.textContent='1팩 개봉';alert(error.message)}
  };
}

async function openBlackMiraclePack(ownedQuantity=0){
  const opening=window.BlackMiracleOpeningV1926;
  if(!opening||typeof opening.open!=='function'){
    alert('블랙 미라클 개봉 모듈을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.');
    return;
  }
  return opening.open({
    modal:document.getElementById('modal'),
    ownedQuantity,
    apiRequest,
    clearApiCache,
    loadUser,
    saveUser,
    apiUserToLocal,
    renderShell
  });
}

async function openEquipmentSupplyBox(ownedQuantity=0,autoOpenCount=0){
  const modal=document.getElementById('modal'),maxCount=Math.max(1,Math.min(100,Number(autoOpenCount)||Number(ownedQuantity)||1));
  modal.className='modal show supply-open-modal';
  modal.innerHTML=`<div class="modal-panel supply-open-panel"><button type="button" class="icon-close" id="supplyOpenClose">×</button><div class="supply-open-head"><small>EQUIPMENT SUPPLY</small><h2>장비 보급상자 개방</h2><p>한 번에 최대 100개까지 개방할 수 있습니다.</p></div><div class="supply-open-stage"><span></span><img src="assets/ui/packs/supply-high.jpeg?v=1247" alt="장비 보급상자"></div><div class="supply-open-count"><button type="button" data-supply-count-step="-1">−</button><strong id="supplyOpenCount">${maxCount}</strong><button type="button" data-supply-count-step="1">＋</button><small>보유 ${Number(ownedQuantity).toLocaleString()}개</small></div><div class="supply-open-quick">${[1,5,10,100].filter(value=>value<=Math.max(1,Number(ownedQuantity)||0)).map(value=>`<button type="button" data-supply-count="${value}" class="${value===maxCount?'active':''}">${value}개</button>`).join('')}</div><button type="button" class="btn supply-open-confirm" id="supplyOpenConfirm">${maxCount}개 개방</button><small class="supply-open-guide">장비 · 카드 조각 · 코인 중 하나가 상자마다 개별 판정됩니다.</small></div>`;
  let selected=maxCount;
  const sync=()=>{selected=Math.max(1,Math.min(100,Number(ownedQuantity)||1,selected));const countEl=document.getElementById('supplyOpenCount'),confirm=document.getElementById('supplyOpenConfirm');if(countEl)countEl.textContent=String(selected);if(confirm)confirm.textContent=`${selected}개 개방`;modal.querySelectorAll('[data-supply-count]').forEach(button=>button.classList.toggle('active',Number(button.dataset.supplyCount)===selected));};
  const close=()=>{modal.className='modal';modal.innerHTML=''};
  document.getElementById('supplyOpenClose').onclick=close;
  modal.querySelectorAll('[data-supply-count-step]').forEach(button=>button.onclick=()=>{selected+=Number(button.dataset.supplyCountStep);sync()});
  modal.querySelectorAll('[data-supply-count]').forEach(button=>button.onclick=()=>{selected=Number(button.dataset.supplyCount);sync()});
  document.getElementById('supplyOpenConfirm').onclick=async()=>{
    const button=document.getElementById('supplyOpenConfirm'),panel=modal.querySelector('.supply-open-panel'),requestId=globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`;
    button.disabled=true;button.textContent='보급상자 개방 중';panel.classList.add('opening');
    try{
      const result=await apiRequest('equipment/supply-box/open',{method:'POST',body:JSON.stringify({count:selected,requestId})});
      const user=loadUser();user.coin=Number(result.coin??user.coin);user.cardShards=Number(result.cardShards??user.cardShards);saveUser(user);clearApiCache('inventory');clearApiCache('shell/summary');clearApiCache('equipment/supply-box/config');
      await new Promise(resolve=>setTimeout(resolve,650));
      const rows=Array.isArray(result.results)?result.results:[];
      panel.classList.remove('opening');panel.classList.add('results');
      const equipmentCount=rows.filter(row=>row.type==='EQUIPMENT').length;
      const duplicateCount=rows.filter(row=>row.type==='DUPLICATE_SHARDS'||row.type==='EQUIPMENT_DUPLICATE').length;
      const displayRows=rows.length>=50?[...rows.filter(row=>row.type==='EQUIPMENT'||row.type==='EQUIPMENT_DUPLICATE'),...(Number(result.shardGained||0)>0?[{type:'SHARDS_TOTAL',amount:Number(result.shardGained||0)}]:[]),...(Number(result.coinGained||0)>0?[{type:'COINS_TOTAL',amount:Number(result.coinGained||0)}]:[])]:rows;
      const resultCards=displayRows.map((row,index)=>{
        if(row.type==='EQUIPMENT')return `<article class="equipment"><div><img src="${escapeHtml(row.item?.image||'')}" alt="${escapeHtml(row.item?.name||'장비')}"></div><small>장비 획득</small><b>${escapeHtml(row.item?.name||'장비')}</b><span>${escapeHtml(row.item?.slotLabel||'')} · PVE +${Number(row.item?.pvePower||0).toLocaleString()} · PVP +${Number(row.item?.pvpPower||0).toLocaleString()}</span></article>`;
        if(row.type==='EQUIPMENT_DUPLICATE')return `<article class="equipment duplicate"><div><img src="${escapeHtml(row.item?.image||'')}" alt="${escapeHtml(row.item?.name||'신화 장비')}"></div><small>신화 중복 획득</small><b>${escapeHtml(row.item?.name||'신화 장비')}</b><span>동일 신화 장비 추가 보유 · 자동 변환 없음</span></article>`;
        if(row.type==='DUPLICATE_SHARDS')return `<article class="shards duplicate"><div>${row.duplicateItem?.image?`<img src="${escapeHtml(row.duplicateItem.image)}" alt="${escapeHtml(row.duplicateItem?.name||'중복 장비')}">`:'✣'}</div><small>중복 장비 → 카드 조각</small><b>+${Number(row.amount||0).toLocaleString()}</b><span>${escapeHtml(row.duplicateItem?.name||'중복 장비')} 자동 변환</span></article>`;
        if(row.type==='SHARDS'||row.type==='SHARDS_TOTAL')return `<article class="shards"><div>✣</div><small>${row.type==='SHARDS_TOTAL'?'100개 결과 합계':'카드 조각'}</small><b>+${Number(row.amount||0).toLocaleString()}</b><span>${row.type==='SHARDS_TOTAL'?'카드 조각 일괄 획득':`보급상자 ${index+1}번째 결과`}</span></article>`;
        return `<article class="coins"><div>◇</div><small>${row.type==='COINS_TOTAL'?'100개 결과 합계':'코인'}</small><b>+${Number(row.amount||0).toLocaleString()}</b><span>${row.type==='COINS_TOTAL'?'코인 일괄 획득':`보급상자 ${index+1}번째 결과`}</span></article>`;
      }).join('');
      panel.innerHTML=`<div class="supply-result-head"><div><small>SUPPLY RESULT</small><h2>${Number(result.count)}개 개방 완료</h2></div><button type="button" class="icon-close" id="supplyResultClose">×</button></div><div class="supply-result-summary"><span>신규 장비 <b>${equipmentCount}</b></span><span>중복 획득 <b>${duplicateCount}</b></span><span>카드 조각 <b>+${Number(result.shardGained||0).toLocaleString()}</b></span><span>코인 <b>+${Number(result.coinGained||0).toLocaleString()}</b></span></div><div class="supply-result-grid">${resultCards}</div><div class="supply-result-foot"><span>남은 보급상자 <b>${Number(result.remaining||0).toLocaleString()}개</b></span><button type="button" class="btn" id="supplyResultConfirm">인벤토리로 돌아가기</button></div>`;
      const remaining=Math.max(0,Number(result.remaining||0)),againCount=Math.max(1,Math.min(Number(result.count||selected),remaining));
      if(remaining>0){const again=document.createElement('button');again.type='button';again.id='supplyResultAgain';again.className='btn supply-result-again';again.innerHTML=`<i>↻</i><span><b>${againCount}개 다시 개방</b><small>남은 보급상자 ${remaining.toLocaleString()}개</small></span>`;const head=panel.querySelector('.supply-result-head'),closeButton=document.getElementById('supplyResultClose');if(head)head.insertBefore(again,closeButton);again.onclick=()=>{again.disabled=true;again.innerHTML='<i>↻</i><span><b>즉시 개방 중</b><small>잠시만 기다려 주세요</small></span>';openEquipmentSupplyBox(remaining,againCount)}}
      const done=()=>{modal.className='modal';modal.innerHTML='';renderShell('inventory')};document.getElementById('supplyResultClose').onclick=done;document.getElementById('supplyResultConfirm').onclick=done;
    }catch(error){panel.classList.remove('opening');button.disabled=false;button.textContent=`${selected}개 개방`;showSupplyNotice(error.message||'보급상자 개방에 실패했습니다.',true)}
  };
  if(Number(autoOpenCount)>0)queueMicrotask(()=>document.getElementById('supplyOpenConfirm')?.click());
}

function mergePrimeDrawOpenChunks(kind,chunks,requestedCount){
  const grouped=new Map(),tierOrder={STANDARD:0,FEATURED:1,HERO:2,CINEMATIC:3};let count=0,shardsGained=0,masterStarsGained=0;
  for(const chunk of chunks){count+=Number(chunk.count||0);shardsGained+=Number(chunk.shardsGained||0);masterStarsGained+=Number(chunk.masterStarsGained||0);for(const item of Array.isArray(chunk.aggregated)?chunk.aggregated:[]){const key=`${item.rewardType||kind}:${item.code}`,current=grouped.get(key);if(!current){grouped.set(key,{...item});continue}current.count=Number(current.count||0)+Number(item.count||0);current.newCount=Number(current.newCount||0)+Number(item.newCount||0);current.duplicateCount=Number(current.duplicateCount||0)+Number(item.duplicateCount||0);current.shardsGained=Number(current.shardsGained||0)+Number(item.shardsGained||0);if((tierOrder[item.presentation?.tier]||0)>(tierOrder[current.presentation?.tier]||0))current.presentation=item.presentation}}
  const last=chunks[chunks.length-1]||{},aggregated=[...grouped.values()].sort((a,b)=>(tierOrder[b.presentation?.tier]||0)-(tierOrder[a.presentation?.tier]||0)||Number(b.count||0)-Number(a.count||0)),specialQueue=aggregated.filter(row=>row.presentation?.enabled).sort((a,b)=>(tierOrder[b.presentation?.tier]||0)-(tierOrder[a.presentation?.tier]||0));
  return {...last,results:[],count,requestedCount,aggregated,specialQueue,shardsGained,masterStarsGained,partial:count<requestedCount};
}

async function requestPrimeDrawChunks(definition,config,selected,onProgress){
  const atomicLimit=Math.max(1,Math.min(500,Number(config.maxOpen||500))),chunks=[];let completed=0;
  while(completed<selected){const count=Math.min(atomicLimit,selected-completed),requestId=globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`,payload={count,quantity:count,itemCode:definition.itemCode,poolVersion:config.poolVersion,requestId};onProgress?.(completed,selected,count);try{let chunk,lastError;for(let attempt=0;attempt<3;attempt++){try{chunk=await apiRequest(definition.openPath,{method:'POST',body:JSON.stringify(payload)},{timeoutMs:60000});break}catch(error){lastError=error;const retryable=!Number(error?.status)||Number(error.status)>=500||(Number(error.status)===409&&String(error.message||'').includes('처리 중'));if(!retryable||attempt===2)throw error;await new Promise(resolve=>setTimeout(resolve,300*(attempt+1)))}}if(!chunk)throw lastError||new Error('프라임 개봉 응답을 확인하지 못했습니다.');chunks.push(chunk);completed+=Number(chunk.count||count)}catch(error){if(!chunks.length)throw error;const partial=mergePrimeDrawOpenChunks(definition.kind,chunks,selected);partial.partialError=error.message||'남은 수량 처리 중 연결이 끊겼습니다.';return partial}}
  return mergePrimeDrawOpenChunks(definition.kind,chunks,selected);
}

async function openPrimeDrawPack(kind,ownedQuantity=null,suppliedConfig=null,autoOpenCount=0){
  const definition=PRIME_DRAW_PRODUCTS[kind];if(!definition)return;
  if(kind==='suit_core')document.querySelector('.supply-action-toast')?.remove();
  let config=suppliedConfig;
  if(!config){try{config=await apiRequest(definition.configPath,{}, {ttl:0})}catch(error){return showSupplyNotice(error.message||'프라임 상품 정보를 불러오지 못했습니다.',true)}}
  const owned=Math.max(0,Math.floor(Number(ownedQuantity??config.balance??config.ticketQuantity)||0)),limit=Math.max(1,owned||1),atomicLimit=Math.max(1,Math.min(500,Number(config.maxOpen||500))),initial=Math.max(1,Math.min(limit,Number(autoOpenCount)||Math.min(10,limit))),modal=document.getElementById('modal');
  modal.className=`modal show supply-open-modal prime-draw-open-modal${kind==='suit_core'?' suit-core-box-modal':''}`;
  const options=[1,10,50,500,limit].filter((value,index,array)=>value<=limit&&array.indexOf(value)===index);
  modal.innerHTML=`<div class="modal-panel supply-open-panel prime-draw-open-panel"><button type="button" class="icon-close" id="primeDrawClose">×</button><div class="supply-open-head"><small>${definition.eyebrow}</small><h2>${escapeHtml(definition.name)} 개봉</h2><p>${kind==='suit_core'?'코어 1~4 중 1개를 확정 획득합니다. 여러 개도 한 번에 열고 결과를 모아 확인하세요.':'보유분 전체까지 한 번에 선택하면 안전 영수증으로 자동 분할한 뒤 결과 연출은 한 번만 재생합니다.'}</p></div><div class="supply-open-stage"><span></span><img src="${escapeHtml(config.image||definition.image)}?v=1987-prime-bulk" alt="${escapeHtml(definition.name)}"></div><div class="supply-open-count"><button type="button" data-prime-count-step="-1">−</button><strong id="primeDrawCount">${initial}</strong><button type="button" data-prime-count-step="1">＋</button><small>보유 ${owned.toLocaleString()}개${kind==='suit_core'?' · 원하는 수량 선택':` · 서버 내부 ${atomicLimit.toLocaleString()}개씩 안전 처리`}</small></div><div class="supply-open-quick">${options.map(value=>`<button type="button" data-prime-open-count="${value}" class="${value===initial?'active':''}">${value===limit&&![1,10,50,500].includes(value)?'전부 ':''}${value.toLocaleString()}개</button>`).join('')}</div><button type="button" class="btn supply-open-confirm" id="primeDrawConfirm" ${owned>0?'':'disabled'}>${owned>0?`${initial.toLocaleString()}개 밀어서 잠금 해제`:'보유 수량 없음'}</button><small class="supply-open-guide">${kind==='suit_core'?'슈트코어 1개 확정':config.pool?.entries?.some(row=>row.rewardType==='AVATAR'||row.rewardType==='INVENTORY_ITEM')?'프라임 보상 1개 확정':kind==='equipment'?'장비 1개 확정':'이동수단 1개 확정'} · ${Number(config.pool?.entryCount||0).toLocaleString()}종${kind==='suit_core'?'':` · ${escapeHtml(String(config.poolVersion||''))}`}</small></div>`;
  let selected=initial,opening=false;
  const close=()=>{if(opening)return showSupplyNotice('보상 확정이 끝날 때까지 잠시 기다려 주세요.',true);try{window.PrimeDrawLiveV1985?.destroy?.()}catch(_){}modal.className='modal';modal.innerHTML=''};
  const sync=()=>{selected=Math.max(1,Math.min(limit,selected));const count=document.getElementById('primeDrawCount'),confirm=document.getElementById('primeDrawConfirm');if(count)count.textContent=selected.toLocaleString();if(confirm&&owned>0)confirm.textContent=`${selected.toLocaleString()}개 밀어서 잠금 해제`;modal.querySelectorAll('[data-prime-open-count]').forEach(button=>button.classList.toggle('active',Number(button.dataset.primeOpenCount)===selected));};
  document.getElementById('primeDrawClose').onclick=close;
  modal.querySelectorAll('[data-prime-count-step]').forEach(button=>button.onclick=()=>{if(opening)return;selected+=Number(button.dataset.primeCountStep);sync()});
  modal.querySelectorAll('[data-prime-open-count]').forEach(button=>button.onclick=()=>{if(opening)return;selected=Number(button.dataset.primeOpenCount);sync()});
  document.getElementById('primeDrawConfirm').onclick=async()=>{
    if(opening)return;
    const button=document.getElementById('primeDrawConfirm'),panel=modal.querySelector('.prime-draw-open-panel');
    opening=true;button.disabled=true;button.textContent='서버에서 보상 확정 중';panel.classList.add('opening');
    try{
      button.textContent='개봉 연출 준비 중';
      await ensureFeatureResources('primeDraw');
      const result=await requestPrimeDrawChunks(definition,config,selected,(completed,total,next)=>{button.textContent=`보상 확정 중 ${completed.toLocaleString()} / ${total.toLocaleString()} · 다음 ${next.toLocaleString()}개`});
      if(kind==='vehicle'){const user=loadUser();user.cardShards=Number(result.cardShards??user.cardShards);saveUser(user,{source:'draw'})}
      clearApiCache('inventory');clearApiCache('shell/summary');clearApiCache('avatar/catalog');clearApiCache(definition.configPath);
      // A presentation failure must never hide an already committed reward.
      try{await window.PrimeDrawLiveV1985.play({modal,kind,product:{...definition,...config},result})}catch(error){console.warn('프라임 연출 생략:',error);try{window.PrimeDrawLiveV1985?.destroy?.()}catch(_){}}
      modal.className=`modal show supply-open-modal prime-draw-open-modal${kind==='suit_core'?' suit-core-box-modal':''}`;
      const rows=Array.isArray(result.aggregated)?result.aggregated:[],special=Array.isArray(result.specialQueue)?result.specialQueue:[],remaining=Math.max(0,Number(result.remainingQuantity||0));
      const cards=rows.map(row=>`<article class="equipment prime-result-card tier-${escapeHtml(String(row.presentation?.tier||'STANDARD').toLowerCase())}"><div><img src="${escapeHtml(row.image||'')}" alt="${escapeHtml(row.name||'보상')}"></div><small>${row.presentation?.enabled?'SPECIAL PRESENTATION':row.rewardType==='AVATAR'?'아바타 획득':row.rewardType==='INVENTORY_ITEM'?(row.category==='SKILL_CHIP'?'스킬칩 획득':'제작 재료 획득'):row.rewardType==='EQUIPMENT'?'장비 획득':row.duplicateCount?'이동수단 · 중복 포함':'이동수단 획득'}</small><b>${escapeHtml(row.name||'보상')} ×${Number(row.count||0).toLocaleString()}</b><span>${kind==='suit_core'?'배틀슈트 제작 재료':`${escapeHtml(row.rarity||'')} · 전용 연출 ${row.presentation?.enabled?'ON':'OFF'}`}${Number(row.duplicateCount||0)>0?` · 중복 ${Number(row.duplicateCount).toLocaleString()}`:''}${Number(row.shardsGained||0)>0?` · 조각 +${Number(row.shardsGained).toLocaleString()}`:''}</span></article>`).join('');
      modal.innerHTML=`<div class="modal-panel supply-open-panel prime-draw-open-panel results"><div class="supply-result-head"><div><small>${result.partial?'PRIME ACQUISITION PARTIAL':'PRIME ACQUISITION COMPLETE'}</small><h2>${Number(result.count||selected).toLocaleString()}개 일괄 개봉 ${result.partial?'부분 완료':'완료'}</h2></div><button type="button" class="icon-close" id="primeResultClose">×</button></div>${result.partial?`<div class="prime-bulk-warning">확인된 ${Number(result.count||0).toLocaleString()}개는 정상 지급됐습니다. 연결이 끊긴 마지막 처리분은 인벤토리 보유 수량을 기준으로 다시 확인해 주세요. ${escapeHtml(result.partialError||'연결을 확인한 뒤 다시 개봉해 주세요.')}</div>`:''}<div class="supply-result-summary"><span>획득 종류 <b>${rows.length.toLocaleString()}</b></span>${kind==='suit_core'?`<span>획득 코어 <b>${Number(result.count||0).toLocaleString()}개</b></span>`:`<span>특별 연출 <b>${special.length.toLocaleString()}</b></span>`}${kind==='vehicle'?`<span>중복 조각 <b>+${Number(result.shardsGained||0).toLocaleString()}</b></span><span>마스터의 별 <b>+${Number(result.masterStarsGained||0).toLocaleString()}</b></span>`:''}</div><div class="supply-result-grid">${cards||'<div class="inventory-empty">결과를 표시할 수 없습니다.</div>'}</div><div class="supply-result-foot"><span>남은 ${escapeHtml(definition.name)} <b>${remaining.toLocaleString()}개</b></span><button type="button" class="btn" id="primeResultConfirm">인벤토리로 돌아가기</button></div></div>`;
      const done=()=>{modal.className='modal';modal.innerHTML='';renderShell('inventory')};document.getElementById('primeResultClose').onclick=done;document.getElementById('primeResultConfirm').onclick=done;
      if(remaining>0){const again=document.createElement('button');again.type='button';again.className='btn supply-result-again';again.innerHTML=`<i>↻</i><span><b>${Math.min(selected,remaining).toLocaleString()}개 다시 개봉</b><small>남은 수량 ${remaining.toLocaleString()}개</small></span>`;const head=modal.querySelector('.supply-result-head');head?.insertBefore(again,document.getElementById('primeResultClose'));again.onclick=()=>openPrimeDrawPack(kind,remaining,null,Math.min(selected,remaining))}
    }catch(error){opening=false;panel.classList.remove('opening');button.disabled=false;button.textContent=`${selected.toLocaleString()}개 밀어서 잠금 해제`;showSupplyNotice(error.message||`${definition.name} 개봉에 실패했습니다.`,true)}
  };
  if(Number(autoOpenCount)>0)queueMicrotask(()=>document.getElementById('primeDrawConfirm')?.click());
}

function messagesView(){return `${summaryBar(loadUser())}<section class="message-center"><div class="message-head"><div><p class="eyebrow">REVERSE CALL MESSAGE CENTER</p><h2>메시지함</h2><p>운영 공지, 인증 결과와 개인 귀속 쿠폰을 확인할 수 있습니다.</p></div><div class="message-head-actions"><button class="btn message-claim-all" id="claimAllMessages" type="button" disabled aria-live="polite">보상 일괄 수령</button><button class="btn secondary" id="openWagoVerify" type="button">2차 인증</button><button class="btn secondary" id="openSoopWatchConsent" type="button">시청시간 동의</button></div></div><div id="wagoVerifyPanel" class="wago-verify-panel secondary-verification-panel" hidden></div><div id="messageList" class="message-list"><div class="empty-recent">메시지를 불러오는 중...</div></div></section>`}
const MESSAGE_REWARD_META={SIG_HUNTER_BOX:{label:'시그헌터 박스',icon:'🎁'},REVERSECALL_STREAMER_GIFT_BOX:{label:'리버스콜 스트리머 선물',icon:'🎁'},CNINE_STREAMER_BOX:{label:'씨나인 스트리머 박스',icon:'🎁'},MINE_ELECTRIC_DRILL:{label:'전동드릴',icon:'🛠️'},LICH_KING_ENTRY_TICKET:{label:'이스겐 정벌 입장권',icon:'🎟️'},PINGDU_THANKS_GIFT_BOX:{label:'핑두의 감사 선물',icon:'🎁'},MERCENARY_SHIRANUI:{label:'시라누이 SSS 리미티드',icon:'🃏'},MERCENARY_OMEGA_X:{label:'오메가-X SSS',icon:'🃏'},TOURNAMENT_GIFT_BOX:{label:'대회 사은품',icon:'🎁'},RECRUITMENT_GIFT_BOX:{label:'영입전 사은품',icon:'🎁'},FUNDING_GIFT_BOX:{label:'펀딩 사은품',icon:'🎁'},PIG_COIN:{label:'피그코인',icon:'🐷'},COIN:{label:'코인',icon:'🪙'},SHARDS:{label:'카드 조각',icon:'🧩'},MASTER_STAR:{label:'마스터의 별',icon:'⭐'},EQUIPMENT_SUPPLY_BOX:{label:'장비 보급상자',icon:'📦'},HIGH_GRADE_REROLL_TICKET:{label:'고등급 재뽑기권',icon:'♻️'},UNIQUE_ADVANCEMENT_PASS:{label:'전직 패스권',icon:'🎟️'},STARLIGHT_ARMOR_CORE:{label:'미스틱 에너지',icon:'🔮'},PINGDU_REPAIR_COUPON:{label:'핑두 리페어 쿠폰',icon:'🎟️'}};
function messageRewardMeta(message){
  const type=String(message?.reward_type||'').trim().toUpperCase();
  return MESSAGE_REWARD_META[type]||(message?.reward_supported===true?{label:String(message.reward_label||'보상'),icon:String(message.reward_icon||'🎁')}:null);
}
function claimableMessageRewards(messages){return (Array.isArray(messages)?messages:[]).filter(message=>Boolean(messageRewardMeta(message))&&Number(message.reward_amount)>0&&(!message.claimed_at||message.needs_recovery))}
function messageClaimUser(result){const nextUser=apiUserToLocal({...result.user,coin:result.coinAfter??result.user?.coin,cardShards:result.cardShardsAfter??result.user?.cardShards??result.user?.card_shards});saveUser(nextUser);return nextUser}
async function requestMessageRewardBatch(messageIds){
  for(let attempt=0;attempt<3;attempt++){
    try{return await apiRequest('messages/claim-batch',{method:'POST',body:JSON.stringify({messageIds})},{timeoutMs:60000})}
    catch(error){
      if(error?.code!=='USER_ACTION_IN_PROGRESS'||attempt===2)throw error;
      // The previous chunk releases its user lock in waitUntil after responding.
      await new Promise(resolve=>setTimeout(resolve,400*(attempt+1)));
    }
  }
}
async function claimAllMessageRewards(messages,button){
  const queue=claimableMessageRewards(messages);if(!queue.length)return;
  const totals=new Map(),failures=[];let claimedCount=0,alreadyCount=0,lastResult=null;
  button.disabled=true;document.getElementById('deleteCompletedMessages')?.setAttribute('disabled','');document.querySelectorAll('[data-claim-message]').forEach(control=>{control.disabled=true});
  for(let index=0;index<queue.length;index+=20){
    const chunk=queue.slice(index,index+20);
    button.textContent=`수령 중 ${Math.min(index+20,queue.length)} / ${queue.length}`;
    try{
      const result=await requestMessageRewardBatch(chunk.map(message=>Number(message.id)));
      lastResult=result;
      for(const row of result.results||[]){
        if(row.alreadyClaimed){alreadyCount++;continue;}
        if(!row.ok){failures.push(row.error||'지급 결과 재확인이 필요합니다.');continue;}
        claimedCount++;
        const type=String(row.rewardType||'').toUpperCase(),amount=Math.max(0,Number(row.rewardAmount)||0);
        totals.set(type,Number(totals.get(type)||0)+amount);
      }
    }catch(error){
      failures.push(error?.message||'지급 결과 재확인이 필요합니다.');
      // Do not start another batch when the previous response is uncertain.
      break;
    }
  }
  if(lastResult)messageClaimUser(lastResult);
  clearApiCache('loot-shop/balance');clearApiCache('loot-shop/state');clearApiCache('inventory');clearApiCache('shell/summary');clearApiCache('me/summary');clearApiCache('messages');
    const rewardSummary=[...totals.entries()].map(([type,amount])=>{const meta=messageRewardMeta(queue.find(m=>String(m.reward_type||'').trim().toUpperCase()===type))||{label:type||'보상',icon:'🎁'};return `${meta.icon} ${meta.label} ${Number(amount).toLocaleString()}개`}).join('\n');
  const status=[`보상 ${claimedCount.toLocaleString()}건을 일괄 수령했습니다.`,rewardSummary,alreadyCount?`이미 처리된 보상 ${alreadyCount.toLocaleString()}건은 중복 지급하지 않았습니다.`:'',failures.length?`일부 지급 결과는 재확인이 필요합니다. 메시지함을 새로 확인합니다. 중복 지급되지 않으니 남은 보상은 다시 수령하세요.\n${failures[0]}`:''].filter(Boolean).join('\n\n');
  alert(status);renderShell('messages');
}
let supportMessageExpiryView=null,supportMessageLoadEpoch=0,messageCleanupPending=false;
function updateMessageCleanupButton(count){
  const button=document.getElementById('deleteCompletedMessages');if(!button)return;
  const total=Math.max(0,Number(count??button.dataset.count)||0);button.dataset.count=String(total);
  button.disabled=messageCleanupPending||total===0;
  button.textContent=messageCleanupPending?'메시지 정리 중…':('메시지 일괄삭제'+(total?' · '+total.toLocaleString()+'건':''));
  button.onclick=deleteCompletedMessages;
}
async function deleteCompletedMessages(){
  return;
  const button=document.getElementById('deleteCompletedMessages');
  if(!button||messageCleanupPending||!Number(button.dataset.count))return;
  if(!confirm('시스템·쿠폰 발급·구매 처리 안내를 읽음 여부와 관계없이 일괄삭제할까요?\n미사용 쿠폰 안내도 삭제됩니다. 미수령·지급 확인 중인 보상은 남습니다.'))return;
  messageCleanupPending=true;updateMessageCleanupButton();
  document.querySelectorAll('#claimAllMessages,[data-claim-message],[data-hide-message]').forEach(control=>{control.disabled=true});
  try{
    const result=await apiRequest('messages',{method:'PATCH',body:JSON.stringify({action:'HIDE_COMPLETED'})});
    clearApiCache('messages');clearApiCache('shell/summary');
    alert(Number(result.deletedCount)>0?Number(result.deletedCount).toLocaleString()+'건의 메시지를 삭제했습니다.':'삭제할 메시지가 없습니다.');
  }catch(error){alert(error.message||'메시지를 정리하지 못했습니다. 다시 시도해 주세요.');}
  finally{messageCleanupPending=false;await loadMessages();}
}
async function loadMessages(){
  const box=document.getElementById('messageList');if(!box)return;
  try{
    const turn=++supportMessageLoadEpoch;
    const started=Date.now(),d=await apiRequest('messages',{}, {ttl:0});
    const {mountSupportMessageExpiry}=await import('/js/supporter-message-expiry-v1.mjs?v=20261011-apply1');
    const elapsed=Date.now()-started,serverNow=Number(d.serverNow)||Date.now();
    if(turn!==supportMessageLoadEpoch||!box.isConnected)return;
    const expiredMessages=d.messages.filter(m=>m.expiresAt&&m.expiresAt<=serverNow+elapsed);
    d.cleanupCount=Math.max(0,Number(d.cleanupCount||0)-expiredMessages.filter(m=>Number(m.cleanupEligible)===1).length);
    d.messages=d.messages.filter(m=>!m.expiresAt||m.expiresAt>serverNow+elapsed);
    d.unread=d.messages.filter(m=>!m.is_read).length;
    updateMessageNewBadges(d.unread||0);
    updateMessageCleanupButton(d.cleanupCount||0);
    const claimable=claimableMessageRewards(d.messages),claimAllButton=document.getElementById('claimAllMessages');
    if(claimAllButton){claimAllButton.disabled=messageCleanupPending||!claimable.length;claimAllButton.textContent=claimable.length?`보상 일괄 수령 · ${claimable.length.toLocaleString()}건`:'수령할 보상 없음';claimAllButton.onclick=()=>claimAllMessageRewards(claimable,claimAllButton)}
    supportMessageExpiryView?.dispose();supportMessageExpiryView=null;
    box.innerHTML=d.messages.length?d.messages.map(m=>{
      const rewardType=String(m.reward_type||'').trim().toUpperCase(),rewardMeta=messageRewardMeta(m),messageReward=Boolean(rewardMeta)&&Number(m.reward_amount)>0;
      return `<article class="user-message ${m.is_read?'read':'unread'} ${m.needs_recovery?'reward-recovery':''}" data-id="${m.id}" ${m.expiresAt?`data-support-message-expires="${Number(m.expiresAt)}"`:""}>${m.needs_recovery?'<span class="message-recovery-label">지급 누락 감지</span>':`<button type="button" class="message-delete" data-hide-message="${m.id}" aria-label="메시지 삭제">삭제</button>`}<div><span>${messageReward?'보상 메시지':escapeHtml(m.message_type)}</span><h3>${escapeHtml(m.title)}</h3><p>${escapeHtml(m.body)}</p>${m.expiresAt?'<small data-support-message-countdown role="timer"></small><br>':''}${messageReward?`<div class="message-reward"><strong>${escapeHtml(rewardMeta.icon)} ${Number(m.reward_amount).toLocaleString()} ${escapeHtml(rewardMeta.label)}</strong><button type="button" data-claim-message="${m.id}" ${m.claimed_at&&!m.needs_recovery?'disabled':''}>${m.needs_recovery?'지급 재확인':(m.claimed_at?'수령 완료':'보상 받기')}</button></div>`:''}${m.coupon_code?`<div class="message-coupon"><code>${escapeHtml(m.coupon_code)}</code><button type="button" ${m.message_type==='SOOPKETLAND_COUPON'?'data-copy-event-coupon':'data-use-coupon'}="${escapeHtml(m.coupon_code)}">${m.message_type==='SOOPKETLAND_COUPON'?'코드 복사':'쿠폰 사용'}</button></div>`:''}<small>${escapeHtml(String(m.created_at||'').replace('T',' ').slice(0,16))}</small></div></article>`;
    }).join(''):'<div class="empty-recent">도착한 메시지가 없습니다.</div>';
    supportMessageExpiryView=mountSupportMessageExpiry(box,{serverNow,requestElapsed:elapsed,onRemove:unread=>{
      let removedCount=0;
      for(const notice of d.messages){
        if(notice.expiresAt&&Number(notice.cleanupEligible)===1&&!box.querySelector(`[data-id="${Number(notice.id)}"]`)){
          notice.cleanupEligible=0;removedCount++;
        }
      }
      updateMessageCleanupButton(Number(document.getElementById('deleteCompletedMessages')?.dataset.count||0)-removedCount);
      clearApiCache('messages');clearApiCache('shell/summary');updateMessageNewBadges(messageUnreadCount-unread);
    }});
    box.querySelectorAll('[data-copy-event-coupon]').forEach(b=>b.onclick=async e=>{e.stopPropagation();try{await navigator.clipboard.writeText(b.dataset.copyEventCoupon);b.textContent='복사 완료'}catch{prompt('방송 공유용 쿠폰 코드를 복사하세요.',b.dataset.copyEventCoupon)}});
    box.querySelectorAll('.user-message').forEach(x=>x.onclick=async()=>{
      if(!x.classList.contains('unread')||x.dataset.readPending)return;
      x.dataset.readPending='1';
      try{
        const result=await apiRequest('messages',{method:'PATCH',body:JSON.stringify({id:Number(x.dataset.id)})});
        const notice=d.messages.find(m=>Number(m.id)===Number(x.dataset.id));
        if(result.messageDeleted||notice?.deleteOnRead===true){
          x.remove();if(!box.querySelector('.user-message'))box.innerHTML='<div class="empty-recent">도착한 메시지가 없습니다.</div>';
        }else{x.classList.remove('unread');x.classList.add('read');}
        const cleanupButton=document.getElementById('deleteCompletedMessages');
        if(notice){
          const wasEligible=Number(notice.cleanupEligible)===1,removed=Boolean(result.messageDeleted||notice.deleteOnRead);
          const nowEligible=!removed&&(wasEligible||Number(notice.cleanupEligibleOnRead)===1);
          notice.is_read=1;notice.cleanupEligible=nowEligible?1:0;
          updateMessageCleanupButton(Number(cleanupButton?.dataset.count||0)+Number(nowEligible)-Number(wasEligible));
        }
        clearApiCache('messages');clearApiCache('shell/summary');updateMessageNewBadges(messageUnreadCount-1);
      }catch(error){alert(error.message||'메시지를 읽음 처리하지 못했습니다. 다시 눌러 주세요.');}
      finally{delete x.dataset.readPending;}
    });
    box.querySelectorAll('[data-claim-message]').forEach(b=>b.onclick=async e=>{
      e.stopPropagation();b.disabled=true;document.getElementById('deleteCompletedMessages')?.setAttribute('disabled','');
      try{
        const d=await apiRequest('messages/claim',{method:'POST',body:JSON.stringify({messageId:Number(b.dataset.claimMessage)})});
        const nextUser=messageClaimUser(d);
        clearApiCache('loot-shop/balance');clearApiCache('loot-shop/state');clearApiCache('inventory');clearApiCache('shell/summary');clearApiCache('me/summary');
        const meta=MESSAGE_REWARD_META[d.rewardType]||{label:d.rewardLabel||d.rewardType,icon:'🎁'};
        let detail='';
        if(d.rewardType==='COIN')detail=`\n현재 보유 코인: ${Number(nextUser.coin||0).toLocaleString()}코인`;
        else if(d.rewardType==='SHARDS')detail=`\n현재 카드 조각: ${Number(nextUser.cardShards||0).toLocaleString()}개`;
        else detail=`\n현재 보유 수량: ${Number((d.inventoryBalanceAfter??d.balanceAfter) || 0).toLocaleString()}개`;
        alert(`${d.recovered?'이전 실패 지급을 복구했습니다.\n':''}${meta.label} ${Number(d.rewardAmount).toLocaleString()}개를 수령했습니다.${detail}`);
        const card=b.closest('.user-message');if(card?.classList.contains('unread'))updateMessageNewBadges(messageUnreadCount-1);if(card){card.classList.add('message-removing');setTimeout(()=>renderShell('messages'),220)}else renderShell('messages');
      }catch(err){b.disabled=false;updateMessageCleanupButton();alert(err.message)}
    });
    box.querySelectorAll('[data-use-coupon]').forEach(b=>b.onclick=async e=>{e.stopPropagation();const code=b.dataset.useCoupon;try{const d=await redeemCouponApi(code);saveUser(apiUserToLocal(d.user));alert(`쿠폰 사용 완료! ${d.message||`${Number(d.rewardAmount||d.rewardCoin||0).toLocaleString()} ${d.rewardLabel||'보상'}을 받았습니다.`}`);renderShell('messages')}catch(err){alert(err.message)}});
    box.querySelectorAll('[data-hide-message]').forEach(b=>b.onclick=async e=>{e.stopPropagation();if(!confirm('이 메시지를 받은 편지함에서 삭제할까요?\n쿠폰을 사용하지 않았더라도 메시지는 사라집니다.'))return;b.disabled=true;try{await apiRequest('messages',{method:'PATCH',body:JSON.stringify({id:Number(b.dataset.hideMessage),action:'HIDE'})});const notice=d.messages.find(m=>Number(m.id)===Number(b.dataset.hideMessage));if(Number(notice?.cleanupEligible)===1){notice.cleanupEligible=0;updateMessageCleanupButton(Number(document.getElementById('deleteCompletedMessages')?.dataset.count||0)-1);}clearApiCache('messages');const card=b.closest('.user-message');if(card?.classList.contains('unread'))updateMessageNewBadges(messageUnreadCount-1);clearApiCache('shell/summary');if(card){card.classList.add('message-removing');setTimeout(()=>{card.remove();if(!box.querySelector('.user-message'))box.innerHTML='<div class="empty-recent">도착한 메시지가 없습니다.</div>'},220)}else loadMessages()}catch(err){b.disabled=false;alert(err.message)}})
  }catch(e){box.innerHTML=`<div class="empty-recent">${escapeHtml(e.message)}</div>`}
}

// V1799: 2차 인증은 PLAY DK 단독 운영. 예전에 연결된 계정도 화면에서는 PLAY DK 로 통일한다.
function secondaryProviderLabel(provider){void provider;return 'PLAY DK'}
async function openWagoVerification(){
  const panel=document.getElementById('wagoVerifyPanel');if(!panel)return;
  panel.hidden=false;
  try{
    const d=await apiRequest('secondary-verification/status',{}, {ttl:0}),current=d.verification;
    if(current){
      const provider=String(current.provider||'').toUpperCase(),name=String(current.provider_name||'');
      panel.innerHTML=`<div class="verify-card secondary-verified-card"><p class="eyebrow">SECONDARY VERIFICATION</p><h3>${secondaryProviderLabel(provider)} 인증 완료</h3><div class="verify-status status-verified"><b>연결됨</b><span>${escapeHtml(name||'인증 계정')}</span></div><p>이 리버스콜 계정은 ${secondaryProviderLabel(provider)} 인증으로 고정되어 있습니다. 다른 인증 서비스와 중복 연결할 수 없습니다.</p></div>`;
      return;
    }
    // V1799: 2차 인증은 PLAY DK 단독으로 운영한다. 예전 댓글 인증 카드는 화면에서 제거했다.
    // (카드를 두 장 그대로 두면 양쪽 다 PLAY DK 가 되어 같은 이름이 두 번 나온다)
    panel.innerHTML=`<div class="secondary-provider-grid is-single">
      <section class="verify-card provider-card provider-playdk"><p class="eyebrow">PLAY DK</p><h3>PLAY DK 계정 인증</h3><p>PLAY DK에 로그인된 브라우저에서 인증 버튼을 누르면 현재 리버스콜 계정에 2차 인증만 연결됩니다.</p><button class="btn playdk-verify-button" id="startPlaydkVerify" ${d.playdk?.enabled?'':'disabled'}>PLAY DK에서 인증</button>${d.playdk?.enabled?'':'<small>현재 PLAY DK 인증 서버 설정을 준비 중입니다.</small>'}</section>
    </div><p class="secondary-exclusive-note">한 리버스콜 계정에는 하나의 2차 인증만 연결할 수 있습니다.</p>`;
    document.getElementById('startPlaydkVerify').onclick=()=>{try{const url=new URL(String(d.playdk?.startUrl||''));if(!['playdk.kr','www.playdk.kr'].includes(url.hostname.toLowerCase())||url.protocol!=='https:')throw new Error('PLAY DK 인증 주소가 올바르지 않습니다.');location.assign(url.toString())}catch(e){alert(e.message)}};
  }catch(e){panel.innerHTML=`<div class="empty-recent">${escapeHtml(e.message)}</div>`}
}

let playdkVerificationInFlight=false;
async function completePendingPlaydkVerification(){
  if(playdkVerificationInFlight||!pendingPlaydkVerificationToken||!API_MODE||!API_TOKEN||!loadUser())return false;
  playdkVerificationInFlight=true;
  const token=pendingPlaydkVerificationToken;pendingPlaydkVerificationToken='';const verificationAccount=Number(loadUser().serverUserId),verificationSession=API_TOKEN;
  try{
    const result=await apiRequest('secondary-verification/playdk',{method:'POST',body:JSON.stringify({token})},{timeoutMs:12000});if(API_TOKEN!==verificationSession||Number(loadUser()?.serverUserId)!==verificationAccount)return false;
    clearApiCache('messages');clearApiCache('secondary-verification/status');clearApiCache('new-user-gift');clearApiCache('shell/summary');
    if(result?.newlyVerified===false||result?.duplicate===true||result?.status==='ALREADY_VERIFIED'){void openSoopWatchConsent({automatic:true,verificationResult:result});return true;}
    alert(`${result.verification?.providerName?`${result.verification.providerName} · `:''}PLAY DK 2차 인증이 완료되었습니다.${result.giftMessage?.sent?'\n기프트 박스 1개가 메시지함에 도착했습니다. 메시지에서 수령해 주세요.':''}`);
    renderShell('messages');requestAnimationFrame(()=>openWagoVerification());void openSoopWatchConsent({automatic:true,verificationResult:result});
    return true;
  }catch(error){alert(error.message||'PLAY DK 2차 인증을 완료하지 못했습니다. 메시지함에서 다시 시도해주세요.');return false}
  finally{playdkVerificationInFlight=false}
}

const PLAYER_CLIENT_ID_KEY='cnine_player_client_id_v1552';
const BATTLE_ACTION_LOCK_RETRY_PATHS=new Set(['battle/fight','tower/fight','pvp/match','pvp/fight']);
function playerClientId(){
  let value='';try{value=localStorage.getItem(PLAYER_CLIENT_ID_KEY)||''}catch(_){}
  if(!/^[a-zA-Z0-9:_-]{12,120}$/.test(value)){value=globalThis.crypto?.randomUUID?.()||`client-${Date.now()}-${Math.random().toString(36).slice(2)}`;try{localStorage.setItem(PLAYER_CLIENT_ID_KEY,value)}catch(_){}}
  return value;
}
// V1790: D1 읽기 복제 북마크.
// 서버가 응답에 "이번 요청이 도달한 복제 시점"을 실어 보내면 보관했다가
// 다음 요청에 그대로 되돌려준다. 서버는 그 시점 이상으로 최신인 복제본에서만 읽으므로
// 방금 쓴 결과(코인·카드·에너지)를 못 보는 일이 생기지 않는다.
// 메모리에만 둔다 — 새로고침하면 초기화되는데, 그때는 서버가 프라이머리로 붙으므로 안전하다.
const D1_BOOKMARK_HEADER='x-cnine-d1-bookmark';
let D1_BOOKMARK='';
function d1BookmarkHeader(){return D1_BOOKMARK?{[D1_BOOKMARK_HEADER]:D1_BOOKMARK}:{}}
function rememberD1Bookmark(response){
  try{
    const next=response?.headers?.get?.(D1_BOOKMARK_HEADER);
    if(next)D1_BOOKMARK=next;
  }catch(_){}
}
window.__cnineD1Bookmark=()=>D1_BOOKMARK;

async function apiRequest(path, options={}, config={}) {
  const cleanPath=apiCacheKey(path),method=String(options.method||'GET').toUpperCase(),isGet=method==='GET';
  const requestedTtl=isGet?Number(config.ttl??API_CACHE_TTL[cleanPath]??0):0;
  // A one-second, mutation-aware cache only collapses duplicate render/poller
  // reads. `fresh=1` and explicit `microcache:false` remain truly uncached.
  const microcacheAllowed=isGet&&config.microcache!==false&&!/[?&]fresh=1(?:&|$)/.test(cleanPath);
  const ttl=microcacheAllowed?Math.max(API_GET_MICROCACHE_TTL,requestedTtl):requestedTtl,now=Date.now(),requestEpoch=PLAYER_STATE_MUTATION_EPOCH;
  if(isGet&&ttl>0){const cached=API_GET_CACHE.get(cleanPath);if(cached&&cached.epoch===requestEpoch&&cached.expiresAt>now)return cached.data;}
  if(isGet&&config.replaceInflight===true)API_INFLIGHT.delete(cleanPath);
  else if(isGet&&API_INFLIGHT.has(cleanPath))return API_INFLIGHT.get(cleanPath);
  const timeoutMs=Math.max(1000,Number(config.timeoutMs??(isGet?15000:30000))||15000);
  const task=(async()=>{
    const requestToken=API_TOKEN;
    const response=await fetchWithTimeout(`/api/${cleanPath}`,{
      cache:isGet&&ttl>0?'default':'no-store',
      ...options,
      headers:{'content-type':'application/json','authorization':requestToken?`Bearer ${requestToken}`:'','x-cnine-client-id':playerClientId(),'x-cnine-sync-revision':window.CNineAccountSync?.revision||'0',...d1BookmarkHeader(),...(options.headers||{})}
    },timeoutMs,`서버 요청 (${cleanPath})`);
    rememberD1Bookmark(response);
    const contentType=(response.headers.get('content-type')||'').toLowerCase(),text=await response.text();
    let data={};
    if(text){
      if(contentType.includes('application/json')){try{data=JSON.parse(text)}catch{throw new Error('서버 JSON 응답 형식이 올바르지 않습니다.')}}
      else{if(response.ok&&config.allowEmpty)return {};throw new Error(response.ok?'서버가 잘못된 형식으로 응답했습니다.':'현재 서비스 연결이 원활하지 않습니다. 잠시 후 다시 시도해주세요.');}
    }else if(!response.ok&&!config.allowEmpty)throw new Error('서버 요청에 실패했습니다.');
    if(!response.ok&&String(data.code||'').toUpperCase()==='USER_ACTION_IN_PROGRESS'&&BATTLE_ACTION_LOCK_RETRY_PATHS.has(cleanPath)){
      // V1803: 재시도 12회 × (요청+대기) 는 최악 16초까지 갔다. 화면에는 스피너만 돌아
      // 유저는 서버가 죽은 줄 안다. 총 대기를 3초 안쪽으로 묶고, 무슨 일인지 화면에 알린다.
      const retryCount=Math.max(0,Number(config.userActionRetryCount||0));
      if(retryCount<4){
        const retryAfter=Math.max(150,Math.min(600,Number(data.retryAfterMs||300)))+Math.floor(Math.random()*80);
        try{window.__battleEntryPhase?.(`이전 요청 정리 대기 · ${retryCount+1}/4`)}catch(_){}
        await new Promise(resolve=>setTimeout(resolve,retryAfter));
        return apiRequest(path,options,{...config,userActionRetryCount:retryCount+1});
      }
      data.error='전투 요청을 정리하지 못했습니다. 잠시 후 전투 버튼을 다시 눌러주세요.';
    }
    if(!response.ok){
      if(String(data.code||'').toUpperCase()==='USER_INCARCERATED'&&data.prison){
        API_GET_CACHE.clear();API_INFLIGHT.clear();
        applyPrisonStatus(data.prison);
        renderLockedPrison();
      }
      if(String(data.code||'').toUpperCase()==='MAINTENANCE'||(response.status===503&&data.maintenance?.active)){
        API_GET_CACHE.clear();API_INFLIGHT.clear();stopRuntimeCommandPoll();
        renderMaintenance(data.maintenance||{},data);
      }
      const error=new Error(data.error||'서버 요청 실패');Object.assign(error,data,{status:response.status,path:cleanPath});throw error;
    }
    if(requestToken!==API_TOKEN)throw Object.assign(new Error('계정이 변경되어 최신 정보를 다시 확인합니다.'),{code:'ACCOUNT_RESPONSE_STALE',retryable:false});
    if(isGet&&requestEpoch!==PLAYER_STATE_MUTATION_EPOCH&&/^(?:me(?:[/?]|$)|pvp\/|inventory|mercenaries\/|equipment\/|pets\/)/.test(cleanPath)){
      if((config.syncRetry||0)<1)return apiRequest(path,options,{...config,replaceInflight:true,syncRetry:1,microcache:false});
      throw Object.assign(new Error('정보가 갱신되고 있습니다. 잠시 후 다시 확인해 주세요.'),{code:'ACCOUNT_RESPONSE_STALE',retryable:true});
    }
    if(isGet&&ttl>0&&requestEpoch===PLAYER_STATE_MUTATION_EPOCH)API_GET_CACHE.set(cleanPath,{data,epoch:requestEpoch,expiresAt:Date.now()+ttl});
    if(!isGet){
      PLAYER_STATE_MUTATION_EPOCH++;
      for(const path of ['me','me/summary','me/collection']){clearApiCache(path);API_INFLIGHT.delete(path)}
      if(cleanPath.startsWith('pvp/'))clearApiCache('pvp/config');
      // PERF-0919: 계정 경험치를 주지 않는 뽑기 계열 요청 뒤에는 account-rank/status 재조회를 부르지 않는다.
      //   자동뽑기 회차마다 요청 1~2건이 줄어든다. 경험치 지급 경로(전투·토벌 등)는 그대로 갱신한다.
      if(!ACCOUNT_RANK_QUIET_MUTATIONS.test(cleanPath))window.dispatchEvent(new Event('cnine:account-mutation'));
    }
    return data;
  })();
  if(isGet)API_INFLIGHT.set(cleanPath,task);
  try{return await task}finally{if(isGet&&API_INFLIGHT.get(cleanPath)===task)API_INFLIGHT.delete(cleanPath)}
}
const ACCOUNT_SYNC_PENDING=new Set();let accountSyncTimer=null,accountSyncBusy=false;
function scheduleAccountSync(delay=350){clearTimeout(accountSyncTimer);accountSyncTimer=setTimeout(refreshAccountSync,delay);}
async function refreshAccountSync(){
  accountSyncTimer=null;
  if(!API_MODE||!API_TOKEN||!loadUser()){ACCOUNT_SYNC_PENDING.clear();return;}
  if(document.hidden||accountSyncBusy||document.querySelector('.coop-battle-portal,.modal.show .battle-v3-stage,.modal.show .battle-v3-root')||pvpState.matching){if(ACCOUNT_SYNC_PENDING.size)scheduleAccountSync(1500);return;}
  accountSyncBusy=true;const domains=new Set(ACCOUNT_SYNC_PENDING),token=API_TOKEN;ACCOUNT_SYNC_PENDING.clear();
  try{
    if(domains.has('wallet')||domains.has('inventory')){const value=await apiRequest('me/summary',{}, {ttl:0,microcache:false});if(token!==API_TOKEN)return;saveUser(mergeApiUserSummary(value.user),{source:'account-sync'});if(value.prison)applyPrisonStatus(value.prison);}
    if(domains.has('collection')){const value=await apiRequest('me/collection',{}, {ttl:0,microcache:false});if(token!==API_TOKEN)return;if(Array.isArray(value.collection?.owned)){saveUser({...loadUser(),...value.collection,collectionRepairR6:true},{source:'account-sync'});collectionSyncAt=Date.now();if(runtimeCommandContext==='dex'&&!document.querySelector('.modal.show'))renderShell('dex');}}
    if((domains.has('pvp')||domains.has('loadout'))&&document.getElementById('pvpContent')){clearApiCache('pvp/config');if(pvpState.tab==='match')await loadPvpView();else await loadPvpEnergyOnly();}
    if(domains.has('wallet')&&document.getElementById('battleEnergyCount'))await loadBattleEnergyOnly();
    if(domains.has('inventory')){clearApiCache('inventory');await loadInventorySummary();if(document.getElementById('inventoryVault'))await loadInventory();}
    if(domains.has('messages')){clearApiCache('shell/summary');await loadShellSummary();if(runtimeCommandContext==='messages')await loadMessages();void pollRuntimeCommand();}
    if(domains.has('wallet'))window.dispatchEvent(new Event('cnine:account-mutation'));
    window.dispatchEvent(new CustomEvent('cnine:account-synced',{detail:{domains:[...domains]}}));
  }catch(error){if(token===API_TOKEN&&error.status!==401&&error.status!==403){for(const domain of domains)ACCOUNT_SYNC_PENDING.add(domain);scheduleAccountSync(5000);}}
  finally{accountSyncBusy=false;if(ACCOUNT_SYNC_PENDING.size&&!accountSyncTimer)scheduleAccountSync();}
}
window.addEventListener('cnine:account-sync',event=>{PLAYER_STATE_MUTATION_EPOCH++;API_GET_CACHE.clear();API_INFLIGHT.clear();for(const domain of event.detail?.domains||[])ACCOUNT_SYNC_PENDING.add(domain);scheduleAccountSync();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&ACCOUNT_SYNC_PENDING.size)scheduleAccountSync();});
const RUNTIME_COMMAND_TAB_KEY='cnine_runtime_command_last_id_v1091';
function runtimeCommandStorageKey(){const user=loadUser();return `${RUNTIME_COMMAND_TAB_KEY}:${Number(user?.serverUserId||0)||String(user?.nickname||'guest')}`}
let runtimeCommandTimer=null,runtimeCommandBusy=false,runtimeCommandContext='buy';
// Runtime commands are not battle synchronization. A 15-second global poll
// caused the auth/settings/unread queries to dominate normal traffic.
function runtimeCommandPollDelay(){return document.hidden?randomizedPollDelay(180000,15000):randomizedPollDelay(45000,6000)}
function stopRuntimeCommandPoll(){if(runtimeCommandTimer){clearTimeout(runtimeCommandTimer);runtimeCommandTimer=null}}
function scheduleRuntimeCommandPoll(delay=runtimeCommandPollDelay()){stopRuntimeCommandPoll();if(!API_MODE||!API_TOKEN||!loadUser())return;runtimeCommandTimer=setTimeout(pollRuntimeCommand,Math.max(1000,Number(delay)||runtimeCommandPollDelay()))}
function forceMainScreenByOperator(command={}){
  const id=Number(command.id||0);if(!id)return;
  try{sessionStorage.setItem(runtimeCommandStorageKey(),String(id))}catch(_){}
  try{const currentRaidId=Number(raidState.data?.current?.id||0);if(currentRaidId)markRaidResultRevealed(currentRaidId);stopRaidTimer();stopRaidResultAdvanceTimer();stopRaidClaimRetryTimer();raidState.claimInFlight=false;raidState.timer=null;raidState.data=null;raidState.selectedRoomId=0;raidState.revealingResultId=0}catch(_){}
  try{stopBattleEnergyTimer()}catch(_){}
  try{stopPvpEnergyTimer()}catch(_){}
  try{window.dispatchEvent(new CustomEvent('cnine:force-main',{detail:command}))}catch(_){}
  const modal=document.getElementById('modal');if(modal){modal.onclick=null;modal.className='modal';modal.innerHTML=''}
  document.body.classList.remove('battle-running','raid-running','modal-open');
  try{history.replaceState(null,'',location.pathname+location.search)}catch(_){}
  renderShell('buy');
  const message=String(command.payload?.message||'운영자가 화면 복구를 실행했습니다.');
  setTimeout(()=>alert(`${message}\n메인 화면으로 복귀했습니다.`),80);
  apiRequest('user/runtime-command',{method:'POST',body:JSON.stringify({commandId:id})},{allowEmpty:true}).catch(()=>{});
}
async function pollRuntimeCommand(){
  if(runtimeCommandBusy)return scheduleRuntimeCommandPoll(1500);
  if(!API_MODE||!API_TOKEN||!loadUser())return stopRuntimeCommandPoll();
  runtimeCommandBusy=true;let keepPolling=true;
  try{
    // user/runtime-command 자체가 서버의 강제 점검 게이트를 통과한다. 같은 주기마다
    // service/status까지 중복 호출하던 구조를 제거해 로그인 유저당 요청을 절반으로 줄인다.
    const data=await apiRequest('user/runtime-command',{}, {ttl:0});
    updateMessageNewBadges(data?.unreadMessages||0);
    applyHighBreakthroughConfig(data?.highBreakthrough);
    if(data?.classicColosseum&&(data.classicColosseum.invitation||data.classicColosseum.results?.length))void import('/js/classic-colosseum-v1.mjs?v=20261027-v2').then(m=>m.showClassicNotifications({data:data.classicColosseum,navigate:()=>renderShell('classicColosseum'),api:(path,options={})=>apiRequest(path,{...options,...(options.body?{body:JSON.stringify(options.body)}:{})},{ttl:0,microcache:false})})).catch(()=>{});
    // V1803: 로비 BGM 설정도 같은 응답으로 온다. 별도 요청 없이 45초마다 전원이 맞춰진다.
    if(window.lobbyBgm&&data?.lobbyBgm){try{window.lobbyBgm.applySettings(data.lobbyBgm)}catch(_){}}
    const command=data?.command,last=Number(sessionStorage.getItem(runtimeCommandStorageKey())||0);
    const wasPrisonLocked=isPrisonLocked();if(data?.prison)applyPrisonStatus(data.prison);
    const commandType=String(command?.type||'').toUpperCase();
    if(command&&Number(command.id)>last&&commandType==='FORCE_MAIN')forceMainScreenByOperator(command);
    else if(command&&Number(command.id)>last&&commandType==='PRISON_LOCK'){
      try{sessionStorage.setItem(runtimeCommandStorageKey(),String(command.id))}catch(_){}
      if(!data?.prison?.incarcerated)applyPrisonStatus({incarcerated:true,reason:command.payload?.reason,jailedUntil:command.payload?.jailedUntil,jailedByNickname:'행정부'});
      apiRequest('user/runtime-command',{method:'POST',body:JSON.stringify({commandId:Number(command.id)})},{allowEmpty:true}).catch(()=>{});
      renderLockedPrison();
      window.ChiefPrison?.showArrestNotice(command,prisonUiState);
    }else if(command&&Number(command.id)>last&&commandType==='PRISON_RELEASE'){
      try{sessionStorage.setItem(runtimeCommandStorageKey(),String(command.id))}catch(_){}
      applyPrisonStatus(data?.prison||{incarcerated:false});
      apiRequest('user/runtime-command',{method:'POST',body:JSON.stringify({commandId:Number(command.id)})},{allowEmpty:true}).catch(()=>{});
      if(isPrisonLocked()){renderLockedPrison();return}
      renderShell('buy');setTimeout(()=>alert(String(command.payload?.message||'행정부 명령으로 석방되었습니다.')),80);
    }else if(!wasPrisonLocked&&isPrisonLocked())renderLockedPrison();
  }catch(error){
    if(Number(error?.status)===401){keepPolling=false;stopRuntimeCommandPoll()}
    else console.warn('운영자 화면 복구 명령 확인 실패:',error);
  }finally{runtimeCommandBusy=false;if(keepPolling)scheduleRuntimeCommandPoll(runtimeCommandPollDelay())}
}
function startRuntimeCommandPoll(){if(!API_MODE||!API_TOKEN||!loadUser())return;stopRuntimeCommandPoll();void pollRuntimeCommand()}
window.addEventListener('storage',event=>{if(event.key!=='cnine_maintenance_refresh')return;API_GET_CACHE.clear();API_INFLIGHT.clear();void fetchServiceStatus().then(service=>{if(service?.maintenance?.active&&!service.bypass){stopRuntimeCommandPoll();renderMaintenance(service.maintenance,service)}else if(loadUser())renderShell('buy')}).catch(()=>{})});

async function detectApi(){
  try{
    const adminToken=localStorage.getItem('cnine_admin_token')||'',authToken=API_TOKEN||adminToken;
    const response=await fetchWithTimeout('/api/service/status',{cache:'no-store',headers:{'authorization':authToken?`Bearer ${authToken}`:''}},8000,'서버 상태 확인');
    const contentType=(response.headers.get('content-type')||'').toLowerCase();
    if(!contentType.includes('application/json')){API_MODE=false;return null;}
    const data=await response.json();API_MODE=response.ok;
    if(data.bypass&&!API_TOKEN&&adminToken)API_TOKEN=adminToken;
    return data;
  }catch(error){console.warn('서버 상태 확인 실패:',error);API_MODE=false;return null;}
}
async function fetchServiceStatus(){const data=await detectApi();return data||{maintenance:{active:false},bypass:false}}
function maintenanceTime(v){if(!v)return'';return String(v).replace('T',' ').slice(0,16)}
function renderMaintenance(m={},service={}){
  window.PersonalHideout?.destroy();
  const period=[maintenanceTime(m.startAt),maintenanceTime(m.endAt)].filter(Boolean).join(' ~ ');
  const local=loadUser();
  const nickname=service.user?.nickname||local?.nickname||'';
  const key=local?.key||'';
  app.innerHTML=`<div class="maintenance-screen"><div class="maintenance-card game-panel"><img src="assets/ui/brand/reverse-call-20261016/icon-512.png" class="maintenance-logo" alt="리버스콜"><p class="eyebrow">SERVER MAINTENANCE</p><h1>${escapeHtml(m.title||'리버스콜 서버 점검 중')}</h1><p class="maintenance-message">${escapeHtml(m.message||'안정적인 서비스 제공을 위해 점검을 진행하고 있습니다.')}</p>${period?`<div class="maintenance-period"><span>점검 시간</span><b>${escapeHtml(period)}</b></div>`:''}${nickname?`<div class="maintenance-session"><span><i class="login-dot"></i> 로그인 상태 유지 중</span><b>${escapeHtml(nickname)}</b>${key?`<div><input id="maintenanceKey" value="${escapeHtml(key)}" readonly><button id="maintenanceCopyKey">개인키 복사</button></div>`:'<small>현재 브라우저에 개인키가 저장되어 있지 않습니다.</small>'}</div>`:'<div class="maintenance-session logged-out"><b>로그인 상태가 아닙니다.</b><small>점검 중에도 개인키 로그인은 가능하며 로그인 후 세션이 유지됩니다.</small><button class="btn secondary" id="maintenanceLogin">개인키 로그인</button></div>'}<div class="maintenance-notice">점검 중에는 카드뽑기·출석·돌파·전투 등 게임 기능만 제한됩니다.<br>로그인 세션은 자동으로 해제되지 않습니다.</div><button class="btn secondary" id="maintenanceRefresh">점검 상태 새로고침</button></div></div>`;
  document.getElementById('maintenanceRefresh').onclick=()=>location.reload();
  const copy=document.getElementById('maintenanceCopyKey');if(copy)copy.onclick=async()=>{try{await navigator.clipboard.writeText(key);alert('개인키가 복사되었습니다.')}catch{document.getElementById('maintenanceKey').select();document.execCommand('copy');alert('개인키가 복사되었습니다.')}};
  const login=document.getElementById('maintenanceLogin');if(login)login.onclick=()=>renderLogin();
}
function apiUserToLocal(u={},key){const old=loadUser()||{},scope=String(u.profileScope||'').toUpperCase(),partial=scope.includes('PARTIAL'),hasOwned=Array.isArray(u.owned),incomingOwned=hasOwned?u.owned.map(id=>String(id)):[],incomingQuantities=Object.fromEntries(Object.entries(u.quantities||{}).map(([id,value])=>[String(id),Number(value||0)])),incomingBreakthroughs=Object.fromEntries(Object.entries(u.breakthroughs||{}).map(([id,value])=>[String(id),Number(value||0)]));const owned=partial?[...new Set([...(old.owned||[]).map(String),...incomingOwned])]:hasOwned?incomingOwned:[...(old.owned||[])];const quantities=partial?{...(old.quantities||{}),...incomingQuantities}:hasOwned?incomingQuantities:{...(old.quantities||{})};const breakthroughs=partial?{...(old.breakthroughs||{}),...incomingBreakthroughs}:hasOwned?incomingBreakthroughs:{...(old.breakthroughs||{})};return {accountRank:u.accountRank??(Number(u.id??old.serverUserId)===Number(old.serverUserId)?old.accountRank:null),nickname:u.nickname??old.nickname,key:key||old.key||'',role:u.role||old.role||'USER',coin:Number(u.coin??old.coin??0),cardShards:Number(u.cardShards??u.card_shards??old.cardShards??0),masterStars:Number(u.masterStars??old.masterStars??0),magicCrystals:Number(u.magicCrystals??u.magic_crystals??old.magicCrystals??0),owned,quantities,breakthroughs,history:Array.isArray(u.history)?u.history.map(x=>({...x,cardId:String(x.cardId??x.card_id??'')})):(old.history||[]),attendance:u.attendance||old.attendance||{lastClaimDate:null,totalDays:0},breakthroughConfig:u.breakthroughConfig||old.breakthroughConfig||{},maHighBreakthrough:u.maHighBreakthrough||old.maHighBreakthrough||JSON.parse(JSON.stringify(MA_HIGH_ENHANCEMENT_FALLBACK)),limitedHighBreakthrough:u.limitedHighBreakthrough||old.limitedHighBreakthrough||JSON.parse(JSON.stringify(LIMITED_HIGH_ENHANCEMENT_FALLBACK)),furHighBreakthrough:u.furHighBreakthrough||old.furHighBreakthrough||JSON.parse(JSON.stringify(FUR_HIGH_ENHANCEMENT_FALLBACK)),zenithHighBreakthrough:u.zenithHighBreakthrough||old.zenithHighBreakthrough||JSON.parse(JSON.stringify(ZENITH_HIGH_ENHANCEMENT_FALLBACK)),highEnhancementConfigVersion:HIGH_ENHANCEMENT_LOCAL_VERSION,serverUserId:u.id??old.serverUserId,testCoinGrantedV13:true}}
function mergeApiUserSummary(summary={},base=loadUser()||{}){
  return {...base,accountRank:summary.accountRank??base.accountRank,nickname:summary.nickname??base.nickname,role:summary.role??base.role??'USER',coin:Number(summary.coin??base.coin??0),cardShards:Number(summary.cardShards??summary.card_shards??base.cardShards??0),masterStars:Number(summary.masterStars??base.masterStars??0),magicCrystals:Number(summary.magicCrystals??summary.magic_crystals??base.magicCrystals??0),serverUserId:Number(summary.id??base.serverUserId??0)||base.serverUserId,testCoinGrantedV13:true};
}
window.addEventListener('mercenary-pack:complete',async event=>{
  const accountId=Number(event.detail?.accountId);if(!API_MODE||!API_TOKEN||Number(loadUser()?.serverUserId)!==accountId)return;
  const epoch=++PLAYER_STATE_MUTATION_EPOCH;
  for(const path of ['me','me/summary','shell/summary','inventory']){clearApiCache(path);API_INFLIGHT.delete(path);}
  try{const fresh=await apiRequest('me/summary',{}, {ttl:0,timeoutMs:12000});
    if(epoch!==PLAYER_STATE_MUTATION_EPOCH||Number(loadUser()?.serverUserId)!==accountId||Number(fresh.user?.id)!==accountId)return;
    // The shared HUD already updates on cnine:player-updated. Re-rendering
    // the shop emits route-will-change and incorrectly stops automatic opens.
    saveUser(mergeApiUserSummary(fresh.user),{source:'draw'});
  }catch(error){console.warn('용병 개봉 후 계정 정보 갱신 지연:',error);}
});
function mergeDrawUserSnapshot(snapshot={},results=[]){
  const current=mergeApiUserSummary(snapshot,loadUser()||{}),owned=new Set((current.owned||[]).map(String));
  current.quantities={...(current.quantities||{})};current.breakthroughs={...(current.breakthroughs||{})};
  for(const item of results){const id=String(item?.card?.id||'');if(!id)continue;owned.add(id);current.quantities[id]=Number(item.quantityAfter??snapshot?.quantities?.[id]??current.quantities[id]??0);}
  current.owned=[...owned];return current;
}
let collectionSyncPromise=null,collectionSyncAt=0;
function collectionSnapshotLooksIncomplete(user=loadUser()||{}){if(user.collectionRepairR6)return false;const owned=new Set((user.owned||[]).map(String)),historyIds=new Set((user.history||[]).map(row=>String(row?.cardId||'')).filter(Boolean));for(const id of historyIds)if(!owned.has(id))return true;return false;}
async function syncCollectionFromServer({force=false,rerender=false}={}){
  if(!API_MODE||!API_TOKEN)return false;
  const now=Date.now();if(!force&&now-collectionSyncAt<30000)return false;if(collectionSyncPromise)return collectionSyncPromise;
  const syncEpoch=PLAYER_STATE_MUTATION_EPOCH;
  collectionSyncPromise=(async()=>{const data=await apiRequest('me/collection',{}, {ttl:force?0:30000,timeoutMs:10000});if(syncEpoch!==PLAYER_STATE_MUTATION_EPOCH)return false;const collection=data?.collection||{},current=loadUser();if(!current||!Array.isArray(collection.owned))return false;const quantitySignature=values=>Object.entries(values||{}).map(([id,value])=>[String(id),Math.max(0,Number(value||0))]).filter(([,value])=>value>0).sort(([a],[b])=>a.localeCompare(b)).map(([id,value])=>`${id}:${value}`).join('|'),beforeIds=[...ownedIds(current)].sort().join(','),beforeQuantities=quantitySignature(current.quantities),next={...current,collectionRepairR6:true,owned:collection.owned.map(String),quantities:Object.fromEntries(Object.entries(collection.quantities||{}).map(([id,value])=>[String(id),Number(value||0)])),breakthroughs:Object.fromEntries(Object.entries(collection.breakthroughs||{}).map(([id,value])=>[String(id),Number(value||0)]))};saveUser(next);collectionSyncAt=Date.now();const changed=beforeIds!==[...ownedIds(next)].sort().join(',')||beforeQuantities!==quantitySignature(next.quantities);if(changed&&rerender&&runtimeCommandContext==='dex')renderShell('dex');return changed;})().catch(error=>{console.warn('서버 도감 동기화 실패:',error);return false}).finally(()=>{collectionSyncPromise=null});
  return collectionSyncPromise;
}
let playerSessionRecoveryPromise=null;
function recoverPlayerSession(){if(playerSessionRecoveryPromise)return playerSessionRecoveryPromise;playerSessionRecoveryPromise=recoverPlayerSessionOnce().finally(()=>{playerSessionRecoveryPromise=null});return playerSessionRecoveryPromise}
async function recoverPlayerSessionOnce(){
  const saved=loadUser(),privateKey=String(saved?.key||'').trim().toUpperCase();
  if(!privateKey)return false;
  try{
    const d=await apiRequest('auth/login',{method:'POST',body:JSON.stringify({privateKey})},{timeoutMs:10000});
    persistPlayerToken(d.token);
    saveUser(apiUserToLocal(d.user,privateKey));
    applyPrisonStatus(d.prison||{incarcerated:false});
    if(isPrisonLocked())return true;
    await refreshCardCatalogForCurrentViewer();
    return true;
  }catch(error){
    console.warn('자동 세션 복구 실패:',error);
    return false;
  }
}
async function init(){
  viewerCatalogWasRefreshed=false;
  resetUniqueAdvancementFeatureState();
  const runId=++startupRunId;
  if(startupWatchdogTimer)clearTimeout(startupWatchdogTimer);
  API_INFLIGHT.clear();migrateLegacyUser();renderLoading();let authenticated=false,completed=false;
  const snapshot=readStartupSnapshot(),snapshotAge=snapshot?Date.now()-Number(snapshot.savedAt||0):Infinity;
  const hasCatalogSnapshot=Boolean(Array.isArray(snapshot?.cards)&&snapshot.cards.length&&Array.isArray(snapshot?.packs)&&snapshot.packs.length);
  const staticCardTask=hasCatalogSnapshot?Promise.resolve([]):loadStaticCardsFallback();
  if(hasCatalogSnapshot)applyStartupSnapshot(snapshot);
  startupWatchdogTimer=setTimeout(()=>{
    if(runId!==startupRunId||completed)return;
    startupRunId++;API_MODE=false;API_INFLIGHT.clear();
    renderStartupRecovery('서버 응답이 오래 지연되어 자동으로 로딩을 중단했습니다.');
  },24000);

  let cardTask=null,packTask=null,packPending=false;
  try{
    // 점검 여부를 먼저 확인한 뒤 카드/팩/세션을 병렬 조회한다.
    // 일반 접속은 직렬 대기를 줄이고, 점검 중에는 불필요한 DB 요청을 만들지 않는다.
    const service=await detectApi();
    if(runId!==startupRunId)return;
    if(!API_MODE)throw new Error('API_OFFLINE');
    if(service?.maintenance?.active&&!service.bypass){completed=true;clearTimeout(startupWatchdogTimer);startupWatchdogTimer=null;renderMaintenance(service.maintenance,service);return;}

    if(!hasCatalogSnapshot){
      cardTask=settled(apiRequest('cards',{}, {timeoutMs:STARTUP_REQUEST_TIMEOUT}));
      packTask=settled(apiRequest('packs',{}, {timeoutMs:STARTUP_REQUEST_TIMEOUT}));
    }else{
      const refreshDelay=snapshotAge>STARTUP_SNAPSHOT_REFRESH_AGE?3000:30000;
      setTimeout(()=>{if(runId!==startupRunId||!API_MODE)return;const c=settled(apiRequest('cards',{}, {timeoutMs:STARTUP_REQUEST_TIMEOUT,ttl:0})),p=settled(apiRequest('packs',{}, {timeoutMs:STARTUP_REQUEST_TIMEOUT,ttl:0}));void refreshStartupCatalog(runId,c,p)},refreshDelay);
    }
    const authTask=settled(verifyStartupSession());
    const authResult=await authTask;
    if(runId!==startupRunId)return;
    if(authResult.ok)authenticated=Boolean(authResult.value);
    else{console.warn('시작 세션 확인 실패:',authResult.error);authenticated=Boolean(loadUser())}
    if(authenticated&&isPrisonLocked()){
      completed=true;clearTimeout(startupWatchdogTimer);startupWatchdogTimer=null;renderLockedPrison();return;
    }

    if(!hasCatalogSnapshot){
      const [catalog,packResult]=await Promise.all([
        firstStartupCatalog(cardTask,staticCardTask),
        Promise.race([packTask,new Promise(resolve=>setTimeout(()=>resolve({pending:true}),350))])
      ]);
      if(runId!==startupRunId)return;
      const cachePatch={};
      if(!viewerCatalogWasRefreshed){
        cards=catalog.rows.map(normalizeClientCard);cachePatch.cards=catalog.rows;
        if(!catalog.server)packPending=true;
      }
      if(packResult?.pending)packPending=true;
      else if(packResult.ok&&Array.isArray(packResult.value?.packs)){applyServerPacks(packResult.value.packs);syncBurningServerClock(packResult.value.serverNow);applyBurningEventState(packResult.value.burningEvent||{});cachePatch.packs=packResult.value.packs;cachePatch.burningEvent=packResult.value.burningEvent||{}}
      else console.warn('카드팩 설정 조회 실패 - 기본 설정으로 계속합니다:',packResult.error);
      writeStartupSnapshot(cachePatch);
    }
  }catch(error){
    if(runId!==startupRunId)return;
    if(isPrisonLocked()){
      completed=true;if(startupWatchdogTimer){clearTimeout(startupWatchdogTimer);startupWatchdogTimer=null}renderLockedPrison();return;
    }
    if(error?.message!=='API_OFFLINE')console.error('초기 연결 실패:',error);
    API_MODE=false;API_INFLIGHT.clear();
    if(runId!==startupRunId)return;
    completed=true;clearTimeout(startupWatchdogTimer);startupWatchdogTimer=null;
    // 직전 정상 카탈로그와 로그인 정보가 있으면 서버 지연만으로 전체 UI를 닫지 않는다.
    // 실제 쓰기 기능은 API_MODE=false 상태에서 계속 차단하고, 한 번만 백그라운드 재연결을 시도한다.
    if(hasCatalogSnapshot&&loadUser()){
      renderShell('buy');
      setTimeout(async()=>{if(runId!==startupRunId||API_MODE)return;const service=await detectApi();if(!API_MODE)return;if(service?.maintenance?.active&&!service.bypass)return renderMaintenance(service.maintenance,service);if(await verifyStartupSession())await syncUniqueAdvancementFeatureState();await refreshBurningEventState({forceFresh:true,rerender:true});scheduleBurningEventWatch();refreshBuyShellAfterStartup(runId)},5000);
      return;
    }
    renderStartupRecovery(error?.timeout?'서버 연결 시간이 초과되었습니다. 잠시 후 다시 연결해주세요.':'서버 연결을 확인할 수 없습니다. 잠시 후 다시 연결해주세요.');
    return;
  }
  if(runId!==startupRunId)return;
  // The optional advancement gate stays fail-closed until its response arrives.
  // It must not hold the lobby behind another authenticated network round trip.
  if(authenticated)void syncUniqueAdvancementFeatureState().catch(error=>console.warn('전직 상태 확인 지연:',error));
  completed=true;if(startupWatchdogTimer){clearTimeout(startupWatchdogTimer);startupWatchdogTimer=null}
  if(authenticated){if(isPrisonLocked())renderLockedPrison();else{renderShell('buy');void completePendingPlaydkVerification()}}else renderLogin();
  if(authenticated)void refreshBurningEventState({forceFresh:true,rerender:true}).finally(()=>scheduleBurningEventWatch());

  // 캐시 사용 또는 팩 설정 지연 시 최신 카탈로그는 화면 표시 이후 반영한다.
  if((hasCatalogSnapshot||packPending)&&cardTask&&packTask)void refreshStartupCatalog(runId,cardTask,packTask);
  if(authenticated)void loadStartupOptionalFeatures(runId);
}
// Only a successful registration opts a character into the welcome prompt.
window.NewCharacterGuide = (() => {
  const registered = new Set(), shown = new Set();
  const key = id => 'cnine.growth-guide.invite:' + id;
  return {
    register(id) {
      if (!id) return;
      registered.add(String(id));
      try { localStorage.setItem(key(id), 'pending'); } catch {}
    },
    pending(id) {
      if (!id || shown.has(String(id))) return false;
      try {
        if (sessionStorage.getItem(key(id))) return false;
        const saved = localStorage.getItem(key(id));
        return saved === 'pending' || (saved === null && registered.has(String(id)));
      } catch { return registered.has(String(id)); }
    },
    markShown(id) {
      shown.add(String(id));
      try { sessionStorage.setItem(key(id), 'shown'); } catch {}
    },
    hide(id) {
      registered.delete(String(id));
      try { localStorage.setItem(key(id), 'hidden'); } catch {}
    }
  };
})();

function renderLogin(){window.PersonalHideout?.destroy();window.SoopWatchConsent?.close();resetUniqueAdvancementFeatureState();stopPrisonWatch();document.body.classList.remove('prison-locked');if(window.lobbyBgm){try{window.lobbyBgm.stop()}catch(_){}}app.innerHTML=`<div class="login-wrap"><div class="login-box game-panel player-login-box"><img src="assets/ui/brand/reverse-call-20261016/icon-512.png" class="login-logo" alt="리버스콜"><p class="eyebrow">REVERSE CALL COLLECTION GAME</p><h1>리버스콜 로그인</h1><div class="logged-out-notice"><span>로그아웃 상태</span><p>기존 계정은 아래에 개인키를 입력하면 다시 접속할 수 있습니다.</p></div><div class="field key-login-field"><label for="key">기존 계정으로 로그인</label><input id="key" autocomplete="off" autocapitalize="characters" placeholder="CN-XXXX-XXXX-XXXX"></div><button class="btn" id="login">개인키로 로그인</button><p class="login-help">개인키를 분실했다면 운영팀에 재발급을 요청하세요.</p><div class="login-divider"><span>처음 이용하시나요?</span></div><div class="field"><label for="nickname">신규 닉네임</label><input id="nickname" maxlength="20" placeholder="PLAY DK 닉네임 등록"></div><button class="btn secondary" id="start">새 계정 만들기</button></div></div>`;document.getElementById('start').onclick=async()=>{const nickname=document.getElementById('nickname').value.trim();if(!nickname)return alert('닉네임을 입력해주세요.');if(!API_MODE){alert('서버 연결이 없어 계정을 생성할 수 없습니다. 새로고침 후 다시 시도해주세요.');return renderStartupRecovery('서버 연결이 확인되지 않아 계정 생성을 중단했습니다.')}try{const d=await apiRequest('auth/register',{method:'POST',body:JSON.stringify({nickname})});persistPlayerToken(d.token);const user=apiUserToLocal(d.user,d.privateKey);saveUser(user);window.NewCharacterGuide.register(user.serverUserId);applyPrisonStatus({incarcerated:false});await refreshCardCatalogForCurrentViewer();await syncUniqueAdvancementFeatureState();renderCreated(user)}catch(e){alert(e.message)}};document.getElementById('login').onclick=async()=>{const key=document.getElementById('key').value.trim();if(!API_MODE){alert('서버 연결이 없어 로그인할 수 없습니다. 새로고침 후 다시 시도해주세요.');return renderStartupRecovery('서버 연결이 확인되지 않아 로그인을 중단했습니다.')}try{const normalizedKey=key.trim().toUpperCase();const d=await apiRequest('auth/login',{method:'POST',body:JSON.stringify({privateKey:normalizedKey})});persistPlayerToken(d.token);saveUser(apiUserToLocal(d.user,normalizedKey));applyPrisonStatus(d.prison||{incarcerated:false});if(isPrisonLocked())return renderLockedPrison();await refreshCardCatalogForCurrentViewer();await syncUniqueAdvancementFeatureState();if(d.maintenance&&!d.bypass)renderMaintenance(d.maintenance,{user:d.user});else{renderShell('buy');void completePendingPlaydkVerification()}}catch(e){alert(e.message)}};document.getElementById('key').onkeydown=e=>{if(e.key==='Enter')document.getElementById('login').click()};document.getElementById('nickname').onkeydown=e=>{if(e.key==='Enter')document.getElementById('start').click()}}
let attendanceClaimInFlight = false;

function attendanceFeedback(id, text, error = false) {
  const message = document.getElementById(id);
  if (message) {
    message.textContent = text;
    message.classList.toggle('is-error', error);
  }
}

async function claimAttendance() {
  const user = loadUser();
  if (!user || attendanceClaimInFlight) return;
  const attendance = user.attendance || {};
  const progress = attendanceProgress(attendance);
  if (!progress.enabled || progress.claimed) return;
  attendanceClaimInFlight = true;
  const button = document.getElementById('claimAttendance');
  button.disabled = true;
  button.textContent = '수령 중…';
  attendanceFeedback('attendanceFeedback', '');
  let message, failed = false;
  try {
    let reward = progress.rewards[progress.day - 1];
    if (API_MODE) {
      const result = await apiRequest('attendance/claim', { method: 'POST' });
      const updated = apiUserToLocal(result.user);
      updated.attendance = result.user.attendance || { ...attendance, lastClaimDate: progress.today, totalDays: Number(attendance.totalDays || 0) + 1, streak: result.streak || progress.day };
      reward = Number(result.reward);
      saveUser(updated);
    } else {
      user.coin += reward;
      user.attendance = { ...attendance, lastClaimDate: progress.today, totalDays: Number(attendance.totalDays || 0) + 1, streak: progress.day };
      saveUser(user);
    }
    message = `${reward.toLocaleString('ko-KR')}코인을 받았습니다.`;
  } catch (error) {
    failed = true;
    message = error.message;
    if (Number(error.status) === 409) {
      try {
        const { user: latest } = await apiRequest('me');
        if (latest?.attendance) saveUser(apiUserToLocal(latest));
      } catch { /* The next visit can retry the profile refresh. */ }
    }
  } finally {
    attendanceClaimInFlight = false;
    const board = document.getElementById('attendanceBoard');
    if (board) {
      board.innerHTML = attendanceBoardContent(loadUser()?.attendance || attendance);
      board.querySelector('#claimAttendance').onclick = claimAttendance;
      attendanceFeedback('attendanceFeedback', message, failed);
    }
  }
}

const couponRedeemKeys=new Map();
let couponRedeemInFlight=false;
function couponOperationKey(code){let key=couponRedeemKeys.get(code);if(!key){key=`COUPON_CLIENT:${globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`}`;couponRedeemKeys.set(code,key)}return key}
function couponNetworkError(error){return !Number(error?.status)&&(error?.code==='REQUEST_TIMEOUT'||/failed to fetch|networkerror|network request failed|load failed/i.test(String(error?.message||''))||error instanceof TypeError)}
async function redeemCouponApi(code){
  const normalized=String(code||'').trim().toUpperCase().replace(/\s+/g,''),operationKey=couponOperationKey(normalized);let lastError;
  for(let attempt=0;attempt<3;attempt++){try{const result=await apiRequest('coupon/redeem',{method:'POST',body:JSON.stringify({code:normalized,operationKey})},{timeoutMs:20000});couponRedeemKeys.delete(normalized);return result}catch(error){lastError=error;if(!couponNetworkError(error)||attempt===2)break;await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)))} }
  if(couponNetworkError(lastError)){const error=new Error('쿠폰 서버 연결이 불안정합니다. 지급 여부를 안전하게 재확인할 수 있으니 잠시 후 쿠폰 사용 버튼을 다시 눌러주세요.');error.code='COUPON_NETWORK_ERROR';throw error}throw lastError;
}
async function redeemCoupon() {
  const input = document.getElementById('couponCode');
  const code = input?.value.trim();
  if (couponRedeemInFlight || !input) return;
  if (!code || !API_MODE) {
    attendanceFeedback('couponFeedback', code ? '현재 쿠폰을 사용할 수 없습니다. 잠시 후 다시 시도해 주세요.' : '쿠폰 코드를 입력해 주세요.', true);
    if (!code) input.focus();
    return;
  }
  couponRedeemInFlight = true;
  const button = document.getElementById('redeemCoupon');
  button.disabled = true;
  button.textContent = '지급 확인 중…';
  input.readOnly = true;
  attendanceFeedback('couponFeedback', '');
  try {
    input.blur();
    const result = await redeemCouponApi(code);
    saveUser(apiUserToLocal(result.user));
    input.value = '';
    const reward = Number(result.rewardAmount || result.rewardCoin || 0).toLocaleString('ko-KR');
    attendanceFeedback('couponFeedback', `쿠폰 사용 완료! ${result.message || `${reward} ${result.rewardLabel || '보상'}을 받았습니다.`}`);
  } catch (error) {
    attendanceFeedback('couponFeedback', error.message, true);
  } finally {
    couponRedeemInFlight = false;
    input.readOnly = false;
    const current = document.getElementById('redeemCoupon');
    if (current) {
      current.disabled = false;
      current.textContent = '쿠폰 사용';
    }
  }
}

const localOpenPack=openPack;
function criticalTone(success=false){
  try{
    const C=window.AudioContext||window.webkitAudioContext,ctx=new C();
    const now=ctx.currentTime, notes=success?[180,360,720]:[220,280];
    notes.forEach((freq,i)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type=success?'sawtooth':'sine';o.frequency.setValueAtTime(freq,now+i*.08);g.gain.setValueAtTime(.0001,now+i*.08);g.gain.exponentialRampToValueAtTime(success?.11:.035,now+i*.08+.01);g.gain.exponentialRampToValueAtTime(.0001,now+i*.08+.16);o.connect(g).connect(ctx.destination);o.start(now+i*.08);o.stop(now+i*.08+.18)});
  }catch{}
}
function showCriticalBurst(stage,bonus){
  stage.classList.add('critical-hit');
  const burst=document.createElement('div');
  burst.className='critical-burst';
  burst.innerHTML=`<div class="critical-bolts"></div><div class="critical-ring"></div><strong>CRITICAL OPEN!</strong><span>상위 등급 가중치 +${Number(bonus||0).toFixed(0)}%</span><div class="critical-particles">${Array.from({length:28},(_,i)=>`<i style="--i:${i}"></i>`).join('')}</div>`;
  stage.appendChild(burst);
  criticalTone(true);
  if(navigator.vibrate) navigator.vibrate([70,40,140]);
}
function openingMarkup(pack,count){
  return `<div class="modal-panel draw-stage opening-panel critical-opening-stage"><p class="eyebrow">PACK OPENING</p><h2>${escapeHtml(pack.name)} · ${count}장</h2><div class="pack-open pack-opening auto-opening" id="criticalTapZone">${packArt(pack)}<div class="tear-line"></div><div class="flash"></div></div><p class="message opening-message" id="openingMessage">카드팩을 자동 개봉하고 있습니다...</p><div class="tap-progress auto-progress"><i id="tapProgress"></i></div><small class="tap-rule">크리티컬은 일정 확률로 발동됩니다.</small></div>`;
}
async function runCriticalOpening(pack,count,requestDraw){
  const openingStartedAt=performance.now();
  const modal=document.getElementById('modal');
  modal.className='modal show opening-modal';
  modal.innerHTML=openingMarkup(pack,count);
  const stage=modal.querySelector('.critical-opening-stage');
  const zone=modal.querySelector('#criticalTapZone');
  const progress=modal.querySelector('#tapProgress');
  const message=modal.querySelector('#openingMessage');

  requestAnimationFrame(()=>{
    if(progress)progress.style.width='72%';
    if(zone)zone.classList.add('tearing');
  });

  let data;
  try{
    const slowNotice=setTimeout(()=>{
      if(message)message.textContent='카드 결과를 안전하게 처리 중입니다. 잠시만 기다려주세요...';
      if(progress)progress.style.width='90%';
    },8000);
    try{
      data=await Promise.resolve().then(()=>requestDraw());
    }finally{
      clearTimeout(slowNotice);
    }
    if(!data||typeof data!=='object')throw new Error('카드 개봉 응답 형식이 올바르지 않습니다.');
    if(API_MODE&&!Array.isArray(data.results))throw new Error('카드 개봉 결과를 불러오지 못했습니다.');
  }catch(e){
    modal.className='modal';
    modal.innerHTML='';
    throw e;
  }

  if(progress)progress.style.width='100%';

  if(data.critical?.success){
    showCriticalBurst(stage,data.critical.bonus);
    message.textContent='CRITICAL! 가중치 보너스 적용!';
    await new Promise(r=>setTimeout(r,data.critical.effects===false?300:750));
  }else{
    if(zone)zone.classList.add('tearing');
    message.textContent=data.critical?.eligible?'일반 개봉! 크리티컬은 발생하지 않았습니다.':'일반 개봉!';
    const remaining=Math.max(0,350-(performance.now()-openingStartedAt));
    if(remaining>0)await new Promise(r=>setTimeout(r,remaining));
  }
  return data;
}

function preloadDrawResultImages(results=[],limit=Infinity){
  const sources=[...new Set(results.map(item=>String(item?.card?.image||'').trim()).filter(Boolean))].slice(0,Math.max(0,Number(limit)||0));
  if(!sources.length)return Promise.resolve();
  return Promise.allSettled(sources.map(src=>new Promise(resolve=>{
    const image=new Image();
    image.decoding='async';
    image.fetchPriority='high';
    let settled=false;
    const timeout=setTimeout(()=>finish(),4000);
    const finish=()=>{if(settled)return;settled=true;clearTimeout(timeout);resolve()};
    image.onload=()=>{
      if(typeof image.decode==='function')image.decode().catch(()=>{}).finally(finish);
      else finish();
    };
    image.onerror=finish;
    image.src=src;
    if(image.complete&&image.naturalWidth>0)image.onload();
  })));
}

let drawRequestInFlight=false;
let activeDrawRequestId='';
const consumedDrawResponses=new Set();
const PENDING_DRAW_STORAGE_KEY='cnine_pending_draw_v1168_r4';
function pendingDrawIdentity(){const user=loadUser(),userId=String(user?.serverUserId??user?.id??user?.nickname??'anonymous'),browserId=String(drawBrowserId()||'browser');return {userId,browserId,key:`${PENDING_DRAW_STORAGE_KEY}:${encodeURIComponent(userId)}:${encodeURIComponent(browserId)}`}}
function normalizePendingDraw(row={}){const identity=pendingDrawIdentity();return {requestId:String(row.requestId||''),packId:String(row.packId||''),count:Number(row.count||0),receiptVersion:Number(row.receiptVersion||2),createdAt:Number(row.createdAt||Date.now()),updatedAt:Number(row.updatedAt||Date.now()),state:String(row.state||'PENDING'),userId:identity.userId,browserId:identity.browserId}}
function readPendingDraw(){
  try{
    const identity=pendingDrawIdentity();
    let row=JSON.parse(localStorage.getItem(identity.key)||'null');
    if(!row){const legacy=JSON.parse(sessionStorage.getItem(PENDING_DRAW_STORAGE_KEY)||'null');if(legacy?.requestId&&(!legacy.userId||String(legacy.userId)===identity.userId)&&(!legacy.browserId||String(legacy.browserId)===identity.browserId)){row=normalizePendingDraw(legacy);localStorage.setItem(identity.key,JSON.stringify(row));sessionStorage.setItem(PENDING_DRAW_STORAGE_KEY,JSON.stringify(row))}}
    if(!row?.requestId||String(row.userId||identity.userId)!==identity.userId||String(row.browserId||identity.browserId)!==identity.browserId)return null;
    // The server receipt is the source of truth for idempotency and stale-request
    // recovery. Never strand a paid draw only because the browser receipt is old.
    return {...row};
  }catch(_){return null}
}
function writePendingDraw(row){try{const next=normalizePendingDraw(row);if(!next.requestId)return;const identity=pendingDrawIdentity();localStorage.setItem(identity.key,JSON.stringify(next));sessionStorage.setItem(PENDING_DRAW_STORAGE_KEY,JSON.stringify(next))}catch(_){}}
function clearPendingDraw(requestId=''){try{const identity=pendingDrawIdentity(),row=readPendingDraw();if(!requestId||String(row?.requestId||'')===String(requestId)){localStorage.removeItem(identity.key);sessionStorage.removeItem(PENDING_DRAW_STORAGE_KEY)}}catch(_){}}
function isDrawStorageBusy(error){
  const message=String(error?.message||error?.error||'').toLowerCase();
  return error?.code==='D1_OVERLOADED'
    || message.includes('d1 db is overloaded')
    || message.includes('requests queued for too long')
    || message.includes('database is locked')
    || message.includes('sqlite_busy')
    || Number(error?.status)===429
    || (Number(error?.status)===503&&error?.retryable===true);
}
function drawRequestStillProcessing(error){
  return Boolean(error?.timeout)
    || error?.retryable===true
    || isDrawStorageBusy(error)
    || (Number(error?.status)===409&&['처리 중','복구 요청'].some(text=>String(error?.message||'').includes(text)));
}
function setAutoDrawRecoveryMessage(message){
  if(!autoDrawState.active)return;
  updateAutoDrawDock(message);
  const node=document.getElementById('autoDrawProcessingMessage');
  if(node)node.textContent=message;
}
async function waitForDrawRecovery(ms,label='서버 혼잡 복구 대기'){
  const end=Date.now()+Math.max(1000,Number(ms)||1000);
  while(Date.now()<end){
    const remain=Math.max(1,Math.ceil((end-Date.now())/1000));
    setAutoDrawRecoveryMessage(`${label} · ${remain}초`);
    await new Promise(resolve=>setTimeout(resolve,Math.min(1000,Math.max(100,end-Date.now()))));
  }
}
async function drawReceiptStatus(requestId){
  return apiRequest(`draw/status?requestId=${encodeURIComponent(requestId)}`,{}, {ttl:0,timeoutMs:5000});
}
async function acknowledgeDrawReceipt(requestId){
  if(!requestId)return;
  try{
    await apiRequest('draw/ack',{method:'POST',body:JSON.stringify({requestId})},{ttl:0,timeoutMs:5000});
  }catch(error){
    // 결과 전달은 이미 끝났다. 확인 요청 실패가 개봉 결과를 가리거나 재결제를 유발하면 안 된다.
    console.warn('draw receipt acknowledgement deferred',error);
  }
}
async function requestDrawWithRecovery(packId,count,requestId,receiptVersion=2,{autoRun=false,acknowledgedRequestIds=[]}={}){
  const options={
    method:'POST',
    headers:{
      'x-cnine-draw-receipt':Number(receiptVersion)===2?'v2':'legacy',
      'x-cnine-auto-draw':autoRun?'1':'0',
      'x-cnine-draw-client':drawBrowserId()
    },
    body:JSON.stringify({packId,count,requestId,autoDraw:autoRun,acknowledgedRequestIds:Array.isArray(acknowledgedRequestIds)?acknowledgedRequestIds.slice(0,10):[]})
  };
  const maxAttempts=autoRun?20:12;
  let lastError=null,shouldPost=true;
  for(let attempt=0;attempt<maxAttempts;attempt++){
    if(shouldPost){
      const started=Date.now();
      try{
        // Switch to the idempotent receipt recovery path quickly instead of leaving
        // the draw UI apparently frozen behind one long network request.
        const result=await apiRequest('draw',options,{timeoutMs:Number(count)===100?(autoRun?45000:35000):(autoRun?20000:12000)});
        if(autoRun)autoDrawState.lastRequestMs=Date.now()-started;
        return result;
      }catch(error){
        if(!drawRequestStillProcessing(error))throw error;
        lastError=error;
      }
    }

    const busy=isDrawStorageBusy(lastError);
    const suggested=Math.max(2000,Number(lastError?.retryAfterMs||0));
    const waitMs=Math.min(60000,Math.max(suggested,busy?10000*Math.pow(1.55,attempt):2500*Math.pow(1.4,attempt)));
    if(autoRun){
      autoDrawState.transientRetries=attempt+1;
      if(busy)autoDrawState.adaptiveDelayMs=Math.max(Number(autoDrawState.adaptiveDelayMs||0),Math.min(60000,waitMs));
      await waitForDrawRecovery(waitMs,busy?'D1 혼잡 자동 복구':'카드 지급 결과 확인');
    }else{
      await new Promise(resolve=>setTimeout(resolve,waitMs));
    }

    let status=null;
    try{status=await drawReceiptStatus(requestId)}
    catch(statusError){
      if(!drawRequestStillProcessing(statusError)&&!isDrawStorageBusy(statusError))throw statusError;
      lastError=statusError;
      shouldPost=false;
      continue;
    }

    const state=String(status?.status||'NOT_FOUND').toUpperCase();
    if(state==='FAILED'){
      const error=new Error(status?.error||'이전 카드 개봉 요청이 실패했습니다.');
      Object.assign(error,{status:409,requestId,receiptStatus:'FAILED'});
      throw error;
    }
    if(state==='ARCHIVED'){
      const error=new Error('이미 지급·확인 완료된 이전 자동 뽑기 요청입니다.');
      Object.assign(error,{status:410,code:'DRAW_RESULT_ARCHIVED',requestId,receiptStatus:'ARCHIVED'});
      throw error;
    }
    if(state==='COMPLETED'){
      try{return await apiRequest('draw',options,{timeoutMs:Number(count)===100?35000:15000})}
      catch(error){lastError=error;shouldPost=true;continue}
    }
    shouldPost=state==='NOT_FOUND'||state==='RETRYABLE';
    if(state==='PENDING')lastError=Object.assign(new Error('같은 카드 개봉 요청을 처리 중입니다.'),{status:409,retryable:true,code:'DRAW_PENDING',retryAfterMs:5000});
  }
  const error=lastError||new Error('카드 지급 결과 확인 시간이 길어져 자동 뽑기를 안전하게 중지했습니다.');
  error.retryable=true;
  error.requestId=requestId;
  throw error;
}
function resetDrawPresentationState(){
  const modal=document.getElementById('modal');
  if(modal){modal.onclick=null;modal.className='modal';modal.innerHTML='';}
  document.querySelectorAll('.acquisition-cutscene-stage').forEach(node=>node.remove());
}
function drawIntegrityHash(input=''){
  let hash=0x811c9dc5;
  const text=String(input);
  for(let i=0;i<text.length;i++){
    hash^=text.charCodeAt(i);
    hash=Math.imul(hash,0x01000193)>>>0;
  }
  return hash.toString(16).padStart(8,'0');
}
function drawIntegrityCanonical(response){
  const protocol=response?.drawProtocol||{};
  const results=Array.isArray(response?.results)?response.results:[];
  return JSON.stringify({
    version:Number(protocol.version||0),
    requestId:String(response?.requestId||''),
    packId:String(protocol.packId||''),
    count:Number(protocol.count||0),
    grantVerified:protocol.grantVerified===true,
    results:results.map((item,index)=>({
      slot:Number(item?.slot??index),
      granted:item?.granted===true,
      grantVerified:item?.grantVerified===true,
      cardId:String(item?.card?.id||''),
      grade:String(item?.card?.grade||item?.card?.rarity||'').toUpperCase(),
      title:String(item?.card?.title||''),
      duplicate:Boolean(item?.duplicate),
      shardGained:Number(item?.shardGained||0),
      masterStarGained:Number(item?.masterStarGained||0),
      quantityBefore:Number(item?.quantityBefore??-1),
      quantityAfter:Number(item?.quantityAfter??-1)
    }))
  });
}
function validateDrawResponse(response,{requestId,packId,count}){
  if(!response||typeof response!=='object')throw new Error('카드 개봉 응답이 비어 있습니다.');
  if(String(response.requestId||'')!==String(requestId))throw new Error('현재 개봉 요청과 다른 응답이 도착해 결과 표시를 중단했습니다.');
  if(activeDrawRequestId!==String(requestId))throw new Error('이미 종료된 카드 개봉 응답입니다.');
  if(consumedDrawResponses.has(String(requestId)))throw new Error('이미 표시한 카드 개봉 결과입니다.');
  const protocol=response.drawProtocol||{},proof=response.grantProof||{};
  if(Number(protocol.version)!==3||protocol.grantVerified!==true||String(protocol.packId||'')!==String(packId)||Number(protocol.count)!==Number(count)||protocol.status!=='COMPLETED')throw new Error('서버 카드 지급 확정 정보가 일치하지 않습니다.');
  if(String(proof.requestId||'')!==String(requestId)||Number(proof.count)!==Number(count)||String(proof.packId||'')!==String(packId))throw new Error('서버 카드 지급 증명 정보가 일치하지 않습니다.');
  if(!Array.isArray(response.results)||response.results.length!==Number(count))throw new Error('서버 카드 개봉 수량이 요청과 일치하지 않습니다.');
  const serverOwned=new Set((response.user?.owned||[]).map(id=>String(id)));
  const serverQuantities=Object.fromEntries(Object.entries(response.user?.quantities||{}).map(([id,value])=>[String(id),Number(value||0)]));
  const proofQuantities=new Map((proof.cards||[]).map(row=>[String(row.cardId||''),Number(row.quantityAfter||0)]));
  response.results.forEach((item,index)=>{
    const card=item?.card,cardId=String(card?.id||''),grade=String(card?.grade||card?.rarity||'').toUpperCase();
    const quantityBefore=Number(item?.quantityBefore),quantityAfter=Number(item?.quantityAfter);
    if(Number(item?.slot)!==index||item?.granted!==true||item?.grantVerified!==true)throw new Error(`${index+1}번째 카드의 실제 지급 확정값이 없습니다.`);
    if(!card||!cardId.trim()||String(card.title||'').trim()===''||!['C','U','R','SR','HR','UR','SSR','MA','FUR','LIMITED'].includes(grade))throw new Error(`${index+1}번째 카드 정보가 올바르지 않습니다.`);
    if(!Number.isInteger(quantityBefore)||!Number.isInteger(quantityAfter)||quantityBefore<0||quantityAfter!==quantityBefore+1)throw new Error(`${index+1}번째 카드의 지급 전후 수량 검증에 실패했습니다.`);
    if(!serverOwned.has(cardId)||Number(serverQuantities[cardId]||0)<quantityAfter)throw new Error(`${card.title} 카드가 서버 도감에 실제 등록되지 않아 획득 연출을 중단했습니다.`);
    if(Number(proofQuantities.get(cardId)||0)<quantityAfter)throw new Error(`${card.title} 카드의 서버 지급 증명이 부족합니다.`);
    card.grade=grade;
  });
  const duplicateMa=response.results.filter(item=>item?.duplicate&&String(item?.card?.grade||item?.card?.rarity||'').toUpperCase()==='MA');
  if(duplicateMa.some(item=>Number(item.masterStarGained)!==1))throw new Error('MA 중복 카드의 마스터의 별 지급 정보가 누락되어 결과 표시를 중단했습니다.');
  const masterStarDelta=Number(proof.masterStarAfter||0)-Number(proof.masterStarBefore||0);
  if(masterStarDelta!==response.results.reduce((sum,item)=>sum+Number(item?.masterStarGained||0),0))throw new Error('마스터의 별 서버 지급량과 결과 표시값이 일치하지 않습니다.');
  const expected=drawIntegrityHash(drawIntegrityCanonical(response));
  if(String(protocol.integrity||'')!==expected)throw new Error('카드 개봉 결과 무결성 검증에 실패했습니다.');
  consumedDrawResponses.add(String(requestId));
  if(consumedDrawResponses.size>80){const first=consumedDrawResponses.values().next().value;consumedDrawResponses.delete(first);}
  return response.results;
}

const SUPERSTAR_PENDING_DRAW_KEY='cnine_superstar_pending_draw_v1894';
let superstarPackOpeningBusy=false;
function readPendingSuperstarDraw(){try{const value=JSON.parse(sessionStorage.getItem(SUPERSTAR_PENDING_DRAW_KEY)||'null');if(!value?.requestId||Date.now()-Number(value.createdAt||0)>24*60*60*1000)return null;return value}catch{return null}}
function writePendingSuperstarDraw(value){try{sessionStorage.setItem(SUPERSTAR_PENDING_DRAW_KEY,JSON.stringify(value))}catch(_){}}
function clearPendingSuperstarDraw(requestId){try{const value=readPendingSuperstarDraw();if(!value||String(value.requestId)===String(requestId))sessionStorage.removeItem(SUPERSTAR_PENDING_DRAW_KEY)}catch(_){}}
const superstarOpeningSleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));

async function requestSuperstarPackDraw(requestId,count=1,expectedCost){
  const options={method:'POST',headers:{'x-cnine-draw-client':drawBrowserId()},body:JSON.stringify({packId:'superstar',count,expectedCost,requestId})};
  let lastError=null;
  for(let attempt=0;attempt<5;attempt++){
    try{return await apiRequest('superstar-pack/draw',options,{ttl:0,timeoutMs:15000})}
    catch(error){lastError=error;const pending=[409,503].includes(Number(error?.status))&&String(error?.code||'')==='SUPERSTAR_DRAW_PENDING';if(!pending||attempt===4)throw error;await superstarOpeningSleep(1200+attempt*500)}
  }
  throw lastError||new Error('슈퍼스타팩 결과를 확인하지 못했습니다.');
}

function superstarPackOpeningMarkup(pack,cost){
  const image=escapeHtml(packImagePath(pack));
  return `<section class="superstar-opening-stage" data-state="armed" role="dialog" aria-modal="true" aria-labelledby="superstarOpeningTitle"><div class="superstar-opening-backdrop" aria-hidden="true"><i></i><i></i><i></i></div><div class="superstar-opening-arena" aria-hidden="true"><span></span><span></span><span></span></div><header><small>SUPERSTAR CHAMPIONSHIP DRAW</small><h2 id="superstarOpeningTitle">단 한 번의 챔피언 판정</h2><p>슬라이더를 끝까지 밀면 ${Number(cost).toLocaleString()}코인이 결제되고 결과가 확정됩니다.</p></header><button type="button" class="superstar-opening-close" aria-label="개봉 화면 닫기">×</button><div class="superstar-opening-odds"><span><small>WIN</small><b>${Number(pack.successRate??10)}%</b></span><i></i><span><small>MISS</small><b>${Number(pack.missRate??90)}%</b></span></div><div class="superstar-opening-vault"><div class="superstar-vault-rings" aria-hidden="true"><i></i><i></i><i></i></div><div class="superstar-opening-pack"><img class="pack-half pack-half-left" src="${image}" alt=""><img class="pack-half pack-half-right" src="${image}" alt=""><span class="superstar-pack-seal" aria-hidden="true">★</span></div><div class="superstar-opening-core" aria-hidden="true"><i></i><b>★</b><i></i></div><div class="superstar-opening-result" aria-live="polite"></div></div><div class="superstar-opening-status"><i></i><b>결제 전 · 결과 미확정</b><span>밀기 전에는 코인이 차감되지 않습니다.</span></div><div class="superstar-swipe-wrap"><div class="superstar-swipe-track" role="slider" aria-label="밀어서 슈퍼스타팩 결과 확인" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" tabindex="0"><span class="superstar-swipe-fill"></span><b>밀어서 ${Number(cost).toLocaleString()}코인 결제 · 결과 확인</b><button type="button" class="superstar-swipe-handle" aria-label="오른쪽 끝까지 미세요"><i>★</i><span>››</span></button></div><small>1회 1장 · SUPERSTAR 10% · 꽝 90%</small></div></section>`;
}

function bindSuperstarSwipe(stage,onComplete){
  const track=stage.querySelector('.superstar-swipe-track'),handle=stage.querySelector('.superstar-swipe-handle');
  let progress=0,dragging=false,completed=false,startX=0,startProgress=0;
  const setProgress=value=>{progress=Math.max(0,Math.min(1,value));const travel=Math.max(0,track.clientWidth-handle.offsetWidth-12);track.style.setProperty('--swipe-progress',String(progress));track.style.setProperty('--swipe-x',`${Math.round(travel*progress)}px`);track.setAttribute('aria-valuenow',String(Math.round(progress*100)));track.classList.toggle('near-complete',progress>=.78)};
  const finish=()=>{if(completed)return;completed=true;setProgress(1);track.classList.add('completed');track.tabIndex=-1;handle.disabled=true;onComplete()};
  const release=()=>{if(!dragging)return;dragging=false;track.classList.remove('dragging');if(progress>=.82)finish();else{track.classList.add('returning');setProgress(0);setTimeout(()=>track.classList.remove('returning'),260)}};
  const move=event=>{if(!dragging)return;const rect=track.getBoundingClientRect(),travel=Math.max(1,rect.width-handle.offsetWidth-12);setProgress(startProgress+(event.clientX-startX)/travel)};
  handle.addEventListener('pointerdown',event=>{if(completed)return;dragging=true;startX=event.clientX;startProgress=progress;track.classList.add('dragging');handle.setPointerCapture?.(event.pointerId);event.preventDefault()});
  handle.addEventListener('pointermove',move);handle.addEventListener('pointerup',release);handle.addEventListener('pointercancel',release);
  track.addEventListener('keydown',event=>{if(completed)return;if(['ArrowRight','PageUp'].includes(event.key)){event.preventDefault();setProgress(progress+.12);if(progress>=.82)finish()}else if(['ArrowLeft','PageDown','Home'].includes(event.key)){event.preventDefault();setProgress(event.key==='Home'?0:progress-.12)}else if(['Enter',' '].includes(event.key)){event.preventDefault();finish()}});
  setProgress(0);
}

function applySuperstarPackResultToUser(result){
  const user=loadUser();if(!user)return null;
  user.coin=Number(result.coin??user.coin);user.cardShards=Number(result.cardShards??user.cardShards??0);
  const results=Array.isArray(result.results)?result.results:[result];
  for(const [index,item] of results.entries())if(item.hit&&item.card?.id){
    const card={...item.card,grade:'SUPERSTAR'};mergeClientCards([card]);
    const cardId=String(card.id),owned=new Set((user.owned||[]).map(String));owned.add(cardId);user.owned=[...owned];user.quantities={...(user.quantities||{}),[cardId]:Number(item.quantityAfter||1)};
    const receiptKey=`${result.requestId}:${index}`;
    if(!(user.history||[]).some(row=>row.superstarReceiptKey===receiptKey))user.history=[...(user.history||[]),{cardId,packId:'superstar',superstarReceiptKey:receiptKey,at:new Date().toISOString(),duplicate:Boolean(item.duplicate),title:card.title,grade:'SUPERSTAR'}].slice(-30);
  }
  // Recovered animations keep their original slot quantities, but the visible
  // inventory uses the server's current balance (including legitimate spends).
  const wonIds=new Set(results.filter(item=>item.hit&&item.card?.id).map(item=>String(item.card.id)));
  for(const cardId of wonIds){
    const quantity=result.currentQuantities?.[cardId];
    if(!Number.isSafeInteger(quantity)||quantity<0)continue;
    user.quantities={...(user.quantities||{}),[cardId]:quantity};
    const owned=new Set((user.owned||[]).map(String));if(quantity>0)owned.add(cardId);else owned.delete(cardId);user.owned=[...owned];
  }
  saveUser(user);clearApiCache('me');clearApiCache('shell/summary');clearApiCache('cards');return user;
}

async function revealSuperstarPackResult(stage,result,{preview=false,applyResult=true,onConfirm=null,confirmLabel='결과 확인 완료'}={}){
  const status=stage.querySelector('.superstar-opening-status'),resultBox=stage.querySelector('.superstar-opening-result');
  stage.dataset.state='opening';status.innerHTML='<i></i><b>CHAMPIONSHIP SEAL BREAK</b><span>서버 판정을 잠금 해제하는 중입니다.</span>';
  await superstarOpeningSleep(260);stage.classList.add('seal-breaking');if(navigator.vibrate&&!preview)navigator.vibrate([55,35,90]);
  await superstarOpeningSleep(760);stage.classList.add('pack-splitting');
  await superstarOpeningSleep(620);
  const user=preview||!applyResult?loadUser():applySuperstarPackResultToUser(result);
  if(result.hit&&result.card){
    const card={...result.card,grade:'SUPERSTAR'},duplicateCopy=result.duplicate?`<span>중복 카드 · 카드 조각 +${Number(result.shardGained||0).toLocaleString()}</span>`:'<span>NEW SUPERSTAR</span>';
    resultBox.innerHTML=`<div class="superstar-win-result"><small>CHAMPION SELECTED</small><div class="superstar-result-card">${cardHtml(card,true,'superstar-reveal-card',user)}</div><h3>${escapeHtml(card.title||'SUPERSTAR')}</h3>${duplicateCopy}</div>`;
    stage.classList.add('outcome-win');if(navigator.vibrate&&!preview)navigator.vibrate([80,35,120,40,220]);
  }else{
    resultBox.innerHTML='<div class="superstar-miss-result"><div><i></i><b>★</b><i></i></div><small>NO CHAMPION SIGNAL</small><h3>이번 팩은 꽝입니다</h3><span>SUPERSTAR 카드가 등장하지 않았습니다.</span></div>';
    stage.classList.add('outcome-miss');if(navigator.vibrate&&!preview)navigator.vibrate(70);
  }
  await superstarOpeningSleep(120);stage.dataset.state='revealed';stage.classList.add('result-revealed');
  status.innerHTML=`<i></i><b>${result.hit?'SUPERSTAR 획득 확정':'꽝 결과 확정'}</b><span>${preview?'연출 미리보기':`${Number(result.cost||0).toLocaleString()}코인 결제 완료`}</span>`;
  const actions=document.createElement('div');actions.className='superstar-result-actions';actions.innerHTML=`<button type="button" class="btn superstar-result-confirm">${escapeHtml(confirmLabel)}</button>`;
  stage.append(actions);actions.querySelector('button').onclick=()=>{if(onConfirm){actions.querySelector('button').disabled=true;onConfirm();return}document.getElementById('modal').className='modal';document.getElementById('modal').innerHTML='';if(!preview)renderShell('buy')};
}

function validateSuperstarPackResponse(result,{requestId,count,cost}){
  if(!result||result.requestId!==requestId||result.packId!=='superstar'||Number(result.count||1)!==count||result.cost!==cost||result.drawProtocol?.status!=='COMPLETED')throw new Error('개봉 영수증이 요청과 일치하지 않습니다. 같은 요청을 다시 확인해주세요.');
  const results=Array.isArray(result.results)?result.results:[result];
  if(results.length!==count||results.some((item,index)=>typeof item.hit!=='boolean'||(item.slot!==undefined&&item.slot!==index)||(item.hit&&(!item.card?.id||item.card.grade!=='SUPERSTAR'||item.quantityAfter!==item.quantityBefore+1))))throw new Error('개봉 결과 수량을 확인하지 못했습니다. 같은 요청을 다시 확인해주세요.');
  if(result.currentQuantities!==undefined&&(!result.currentQuantities||typeof result.currentQuantities!=='object'||Array.isArray(result.currentQuantities)||results.some(item=>item.hit&&(!Number.isSafeInteger(result.currentQuantities[item.card.id])||result.currentQuantities[item.card.id]<0))))throw new Error('현재 보유 수량을 확인하지 못했습니다. 같은 요청을 다시 확인해주세요.');
  return result;
}

async function revealSuperstarPackBatch(stage,result,{preview=false}={}){
  if(!preview)applySuperstarPackResultToUser(result);
  // One paid receipt, one result board. Legacy nextIndex never hides earlier slots.
  const won=result.results.filter(item=>item.hit).length,packImage=stage.querySelector('.pack-half-left').getAttribute('src');
  stage.querySelector('.superstar-result-actions')?.remove();
  stage.querySelector('header h2').textContent='10개 개봉 결과';
  stage.querySelector('header p').textContent=preview?'10개 결과 미리보기 · 실제 결제 없음':`총 ${Number(result.cost).toLocaleString()}코인 결제 완료`;
  stage.querySelector('.superstar-opening-result').innerHTML=`<div class="superstar-batch-results" role="list" aria-label="슈퍼스타팩 10개 개봉 결과" tabindex="0">${result.results.map((item,index)=>{
    const title=item.hit?(item.card.title||'SUPERSTAR'):'꽝',shards=Number(item.shardGained||0);
    const detail=item.hit?(item.duplicate?`중복 카드 +1${shards>0?` · 조각 +${shards.toLocaleString()}`:''}`:'새 카드 획득'):'카드 없음';
    return `<article class="${item.hit?'is-win':'is-miss'}" role="listitem" aria-label="${index+1}번째 결과: ${escapeHtml(title)}"><div class="superstar-batch-art"><img src="${escapeHtml(item.hit?item.card.image||packImage:packImage)}" alt="${item.hit?escapeHtml(title):''}" decoding="async"><small class="superstar-batch-slot">${String(index+1).padStart(2,'0')}</small>${item.hit?`<em class="superstar-batch-badge">${item.duplicate?'획득':'NEW'}</em>`:'<i aria-hidden="true">×</i>'}</div><b>${escapeHtml(title)}</b><span>${escapeHtml(detail)}</span></article>`;
  }).join('')}</div>`;
  stage.querySelector('.superstar-opening-status').innerHTML=`<i></i><b>SUPERSTAR ${won}장 · 꽝 ${10-won}개</b><span>카드 조각 +${Number(result.shardGained||0).toLocaleString()}</span>`;
  stage.classList.add('superstar-batch-summary','result-revealed');stage.dataset.state='revealed';
  stage.querySelector('.superstar-opening-close').disabled=false;
  const actions=document.createElement('div');actions.className='superstar-result-actions';actions.innerHTML='<button type="button" class="btn superstar-result-confirm">결과 확인 완료</button>';stage.append(actions);
  const button=actions.querySelector('button');
  button.onclick=()=>{document.getElementById('modal').className='modal';document.getElementById('modal').innerHTML='';if(!preview)renderShell('buy')};
  button.focus({preventScroll:true});
}

function mountSuperstarPackOpening(pack,cost,requestFactory,{preview=false,count=1,pending=null}={}){
  const modal=document.getElementById('modal');modal.className='modal show superstar-opening-modal';modal.innerHTML=superstarPackOpeningMarkup(pack,cost);
  const stage=modal.querySelector('.superstar-opening-stage'),close=stage.querySelector('.superstar-opening-close');
  stage.querySelector('header h2').textContent=count===10?'열 번의 챔피언 판정':'단 한 번의 챔피언 판정';
  stage.querySelector('.superstar-swipe-wrap>small').textContent=`${count}회 독립 판정 · SUPERSTAR ${Number(pack.successRate??10)}% · 꽝 ${Number(pack.missRate??90)}% · 당첨 보장 없음`;
  if(pending)stage.querySelector('header p').textContent=`이전 ${count}회 개봉 요청 (${Number(cost).toLocaleString()}코인)을 확인합니다. 이미 처리됐다면 다시 차감하지 않습니다.`;
  close.onclick=()=>{if(stage.dataset.state==='processing'||stage.dataset.state==='opening')return;modal.className='modal';modal.innerHTML='';superstarPackOpeningBusy=false};
  bindSuperstarSwipe(stage,async()=>{
    stage.dataset.state='processing';close.disabled=true;const status=stage.querySelector('.superstar-opening-status');status.innerHTML='<i></i><b>SECURE DRAW PROCESSING</b><span>결제와 당첨 판정을 하나의 영수증으로 확정합니다.</span>';
    try{const result=await requestFactory();if(count===10)await revealSuperstarPackBatch(stage,result,{preview,startIndex:Number(pending?.nextIndex||0)});else await revealSuperstarPackResult(stage,result,{preview});if(!preview)clearPendingSuperstarDraw(result.requestId);}
    catch(error){const statusCode=Number(error?.status||0),pending=String(error?.code||'')==='SUPERSTAR_DRAW_PENDING';if(statusCode>=400&&statusCode<500&&!pending)clearPendingSuperstarDraw();stage.dataset.state='error';close.disabled=false;stage.classList.add('opening-error');status.innerHTML=`<i></i><b>개봉 중단</b><span>${escapeHtml(error.message||'결과를 확인하지 못했습니다.')}</span>`;const track=stage.querySelector('.superstar-swipe-wrap');if(track)track.innerHTML='<button type="button" class="btn superstar-error-return">상점으로 돌아가기</button>';stage.querySelector('.superstar-error-return').onclick=close.onclick;}
    finally{superstarPackOpeningBusy=false}
  });
  requestAnimationFrame(()=>stage.classList.add('ready'));
}

async function openSuperstarPack(packId='superstar',cost=300000000,count=1){
  if(hasPendingSuperstarBulk()&&!readPendingSuperstarDraw())return openSuperstarBulk();
  if(drawRequestInFlight)return showSupplyNotice('현재 카드 개봉이 끝난 뒤 다시 시도하세요.',true);
  const pack=getPack(packId);if(!pack)return alert('슈퍼스타팩 정보를 찾지 못했습니다.');
  if(![1,10].includes(count))return;
  const user=loadUser(),accountId=String(user?.id||user?.userId||user?.nickname||'');
  let pending=readPendingSuperstarDraw();if(pending?.accountId&&pending.accountId!==accountId)pending=null;
  const access=superstarPackAccess();
  if(!pending&&pack.drawEnabled!==true&&!(access.owner&&pack.ownerDrawEnabled===true)&&!access.early)return showSupplyNotice('슈퍼스타팩 일반 유저 개봉은 OFF 상태입니다.',true);
  if(superstarPackOpeningBusy)return showSupplyNotice('슈퍼스타팩 개봉 화면을 이미 확인 중입니다.',true);
  count=pending?.count===10?10:pending?1:count;cost=Number(pending?.cost??(Number(pack.price)*count));
  if(!pending&&Number(user?.coin||0)<cost)return alert(`슈퍼스타팩 ${count}회 개봉에 필요한 ${cost.toLocaleString()}코인이 부족합니다.`);
  superstarPackOpeningBusy=true;
  const requestId=String(pending?.requestId||globalThis.crypto.randomUUID());
  mountSuperstarPackOpening(pack,cost,async()=>{
    // Opening the modal or cancelling before the swipe never creates a charge.
    if(!pending)writePendingSuperstarDraw({requestId,packId:'superstar',count,cost,accountId,createdAt:Date.now()});
    return validateSuperstarPackResponse(await requestSuperstarPackDraw(requestId,count,cost),{requestId,count,cost});
  },{count,pending});
}

window.SuperstarPackV1894=Object.freeze({
  preview(outcome='MISS',count=1){
    const pack=getPack('superstar')||PACKS.find(row=>row.id==='superstar');if(!pack)return false;
    const hit=String(outcome).toUpperCase()==='WIN',card=cards.find(row=>String(row.grade).toUpperCase()==='SUPERSTAR')||{id:'SUPERSTAR-PREVIEW',title:'SUPERSTAR PREVIEW',name:'리버스콜',grade:'SUPERSTAR',image:'assets/superstar/1.jpg',focusX:50,focusY:50,powerType:'FIXED',basePower:15500};
    count=count===10?10:1;const price=Number(pack.price||300000000);let quantity=0;
    const results=Array.from({length:count},(_,slot)=>{const won=outcome==='MIXED'?[0,4,8].includes(slot):hit,before=quantity;if(won)quantity++;return {slot,cost:price,outcome:won?'WIN':'MISS',hit:won,card:won?card:null,duplicate:won&&before>0,shardGained:won&&before>0?600:0,quantityBefore:before,quantityAfter:quantity}});
    const result={...results[0],requestId:'preview',packId:'superstar',count,cost:price*count,results,shardGained:results.reduce((sum,row)=>sum+row.shardGained,0),coin:Number(loadUser()?.coin||0),cardShards:Number(loadUser()?.cardShards||0)};
    mountSuperstarPackOpening({...pack,drawEnabled:true},price*count,async()=>result,{preview:true,count});return true;
  }
});

function hasPendingUltimateBulk(){try{return Boolean(localStorage.getItem('cnine:ultimate-bulk:v1:'+Number(loadUser()?.serverUserId||0)));}catch{return true;}}
function hasPendingSuperstarBulk(){try{return Boolean(localStorage.getItem('cnine:superstar-bulk:v1:'+Number(loadUser()?.serverUserId||0)));}catch{return true;}}
async function openSuperstarBulk(initialCount=1000){
  if(!API_MODE)return showSupplyNotice('서버 연결을 확인한 뒤 다시 시도하세요.',true);
  if(autoDrawState.active||autoDrawState.startInFlight||drawRequestInFlight||superstarPackOpeningBusy)return showSupplyNotice('현재 카드 개봉이 끝난 뒤 다시 시도하세요.',true);
  const previous=readPendingDraw();if(previous)return openPack(previous.packId,previous.count,0,{preflightRecovery:true});
  const old=readPendingSuperstarDraw(),user=loadUser(),oldAccount=String(user?.id||user?.userId||user?.nickname||'');
  if(old&&(!old.accountId||old.accountId===oldAccount))return openSuperstarPack('superstar',old.cost,old.count||1);
  if(hasPendingUltimateBulk()&&!hasPendingSuperstarBulk())return openUltimateBulk();
  const accountId=Number(user?.serverUserId||0),pack=getPack('superstar'),access=superstarPackAccess();
  if(!accountId||!pack)return showSupplyNotice('로그인과 카드팩 정보를 확인하세요.',true);
  if(!hasPendingSuperstarBulk()&&pack.drawEnabled!==true&&!(access.owner&&pack.ownerDrawEnabled===true)&&!access.early)return showSupplyNotice('슈퍼스타팩 일반 유저 개봉은 OFF 상태입니다.',true);
  if(!acquireAutoDrawLock())return showSupplyNotice('다른 창에서 카드 개봉 중입니다.',true);
  drawRequestInFlight=true;superstarPackOpeningBusy=true;
  const done=()=>{drawRequestInFlight=false;superstarPackOpeningBusy=false;releaseAutoDrawLock();};
  try{
    const {mountSuperstarBulk}=await import('/js/ultimate-pack-bulk.mjs?v=20261025-superstar-v1');
    await mountSuperstarBulk({pack,accountId,initialCount,getAccountId:()=>Number(loadUser()?.serverUserId||0),onClose:done,
      api:(path,options={})=>apiRequest(path,{...options,headers:{...options.headers,'x-cnine-draw-client':drawBrowserId()}},{ttl:0,timeoutMs:45000}),
      accept:receipt=>{
        if(Number(loadUser()?.serverUserId)!==accountId)throw Error('계정이 변경되었습니다.');
        if(!Number.isInteger(receipt.coin)||receipt.coin<0||!Number.isSafeInteger(receipt.cardShards)||receipt.cardShards<0||!receipt.currentQuantities)throw Error('최신 잔액과 보유 정보를 확인하지 못했습니다.');
        applySuperstarPackResultToUser(receipt);
      }});
  }catch(error){done();showSupplyNotice(error.message||'일괄 개봉 화면을 불러오지 못했습니다.',true);}
}
async function openUltimateBulk(initialCount=100000){
  if(hasPendingSuperstarBulk()&&!hasPendingUltimateBulk()&&!readPendingDraw())return openSuperstarBulk();
  if(!API_MODE)return showSupplyNotice('서버 연결을 확인한 뒤 다시 시도하세요.',true);
  if(autoDrawState.active||autoDrawState.startInFlight||drawRequestInFlight)return showSupplyNotice('현재 카드 개봉이 끝난 뒤 다시 시도하세요.',true);
  const previous=readPendingDraw();if(previous)return openPack(previous.packId,previous.count,0,{preflightRecovery:true});
  const accountId=Number(loadUser()?.serverUserId||0);if(!accountId)return showSupplyNotice('로그인이 필요합니다.',true);
  if(!acquireAutoDrawLock())return showSupplyNotice('다른 창에서 카드 개봉 중입니다.',true);
  drawRequestInFlight=true;
  const done=()=>{drawRequestInFlight=false;releaseAutoDrawLock();};
  try{
    const {mountUltimateBulk}=await import('/js/ultimate-pack-bulk.mjs?v=20261025-superstar-v1');
    await mountUltimateBulk({pack:getPack('ultimate'),accountId,initialCount,getAccountId:()=>Number(loadUser()?.serverUserId||0),onClose:done,
      api:(path,options={})=>apiRequest(path,{...options,headers:{...options.headers,'x-cnine-draw-client':drawBrowserId()}},{ttl:0,timeoutMs:45000}),
      accept:receipt=>{
        if(Number(loadUser()?.serverUserId)!==accountId)throw Error('계정이 변경되었습니다.');
        const state=receipt.current;if(!state||!Array.isArray(state.cards))throw Error('최신 보유 정보를 확인하지 못했습니다.');
        const snapshot={profileScope:'DRAW_PARTIAL',id:accountId,coin:state.coin,cardShards:state.cardShards,masterStars:state.masterStars,owned:state.cards.filter(r=>Number(r.quantity)>0).map(r=>String(r.card_id)),quantities:Object.fromEntries(state.cards.map(r=>[String(r.card_id),Number(r.quantity)])),breakthroughs:Object.fromEntries(state.cards.map(r=>[String(r.card_id),Number(r.breakthrough_level||0)]))};
        const next=mergeApiUserSummary(snapshot,loadUser()||{});next.quantities={...(next.quantities||{}),...snapshot.quantities};next.breakthroughs={...(next.breakthroughs||{}),...snapshot.breakthroughs};
        next.owned=[...new Set([...(next.owned||[]).map(String),...snapshot.owned])].filter(id=>!(id in snapshot.quantities)||snapshot.quantities[id]>0);
        mergeClientCards(receipt.results.map(r=>r.card));saveUser(next,{source:'draw'});clearApiCache('shell/summary');clearApiCache('cards');
      }});
  }catch(error){done();showSupplyNotice(error.message||'일괄 개봉 화면을 불러오지 못했습니다.',true);}
}
openPack=async function(packId,count,cost,options={}){
  if(hasPendingSuperstarBulk()&&!readPendingDraw())return openSuperstarBulk();
  if(hasPendingUltimateBulk()&&!readPendingDraw())return openUltimateBulk();
  if(String(packId)==='ultimate'&&Number(count)>=1000)return openUltimateBulk(Number(count));
  if(String(packId)==='hyper'){await import('/js/mercenary-pack-live.mjs?v=2145-acquisition-video&draw=20260922-weighted&auto=20260924-response&sync=20261015-v1&cinematic=20261125-sss-only');return globalThis.MercenaryPack.open(Number(count));}
  if(String(packId)==='premium'&&!readPendingDraw())return showSupplyNotice('이 카드팩은 현재 개봉할 수 없습니다.',true);
  const autoRun=Boolean(options?.autoRun&&autoDrawState.active);
  const v21Bulk1000=autoRun&&autoDrawState.prefs?.source==='V21_BULK_1000';
  if(drawRequestInFlight){if(autoRun)return false;alert('카드 개봉 요청을 처리 중입니다.');return false}
  if(!API_MODE){
    resetDrawPresentationState();
    const message='서버 연결이 확인되지 않아 카드뽑기를 중단했습니다.\n서버에 실제 지급되지 않는 허위 획득 화면을 방지하기 위해 오프라인 뽑기는 사용할 수 없습니다.\n새로고침 후 다시 시도해주세요.';
    if(autoRun)finishOfficialAutoDraw('서버 연결 오류',message);else alert(message);
    return false;
  }
  const previous=readPendingDraw();
  if(previous?.recoveryBlocked){
    resetDrawPresentationState();
    const message='이전 카드 지급 영수증이 자동 복구 안전 시간을 초과했습니다.\n중복 결제를 막기 위해 영수증을 지우거나 새 요청을 전송하지 않았습니다. 운영자에게 확인을 요청해주세요.';
    if(autoRun)finishOfficialAutoDraw('이전 카드 지급 확인 필요',message);else showSupplyNotice(message,true);
    return false;
  }
  if(previous){packId=String(previous.packId);count=Number(previous.count);}
  const pack=getPack(packId);
  if(!pack){if(autoRun)finishOfficialAutoDraw('자동 뽑기 오류','카드팩 정보를 찾지 못했습니다.');else alert('카드팩 정보를 찾지 못했습니다.');return false}
  const requestId=String(previous?.requestId||(globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`));
  if(!previous)writePendingDraw({requestId,packId,count,receiptVersion:2,createdAt:Date.now()});
  resetDrawPresentationState();
  activeDrawRequestId=requestId;
  drawRequestInFlight=true;
  try{
    let d;
    const archiveIds=autoRun&&autoDrawState.receiptArchiveQueue.length>=10?autoDrawState.receiptArchiveQueue.slice(0,10):[];
    if(autoRun&&autoDrawState.prefs?.simplified!==false){
      renderAutoDrawProcessing(pack,count);
      d=await requestDrawWithRecovery(packId,count,requestId,previous?Number(previous.receiptVersion||1):2,{autoRun,acknowledgedRequestIds:archiveIds});
    }else{
      d=await runCriticalOpening(pack,count,()=>requestDrawWithRecovery(packId,count,requestId,previous?Number(previous.receiptVersion||1):2,{autoRun,acknowledgedRequestIds:archiveIds}));
    }
    const verifiedResults=validateDrawResponse(d,{requestId,packId,count});
    if(!v21Bulk1000)void preloadDrawResultImages(verifiedResults,count>=100?12:Infinity);
    clearPendingDraw(requestId);
    if(autoRun){
      if(archiveIds.length){const archived=new Set(archiveIds);autoDrawState.receiptArchiveQueue=autoDrawState.receiptArchiveQueue.filter(id=>!archived.has(id));}
      autoDrawState.receiptArchiveQueue.push(requestId);
      autoDrawState.receiptArchiveQueue=autoDrawState.receiptArchiveQueue.slice(-20);
    }
    clearApiCache('shell/summary');clearApiCache('cards');
    mergeClientCards(verifiedResults.map(x=>x.card));
    const next=mergeDrawUserSnapshot(d.user,verifiedResults);
    const obtainedAt=new Date().toISOString();
    next.history=[...(next.history||[]),...verifiedResults.map(item=>({cardId:String(item.card.id),at:obtainedAt,duplicate:Boolean(item.duplicate),title:item.card.title,grade:item.card.grade}))].slice(-30);
    saveUser(next,{source:'draw'});
    await renderDrawResults(pack,count,pack.price*count,verifiedResults,next,d.critical,{autoRun});
    // PERF-0919: 자동뽑기는 다음 회차 요청의 acknowledgedRequestIds 로 서버가 같은 batch 안에서 보관 처리한다.
    //   회차마다 따로 보내던 draw/ack 요청(요청 1건 + 쓰기 1회)을 생략한다. 수동뽑기는 기존대로 확인한다.
    if(!autoRun)void acknowledgeDrawReceipt(requestId);
    return true;
  }catch(e){
    resetDrawPresentationState();
    if(!drawRequestStillProcessing(e))clearPendingDraw(requestId);
    const storageBusy=isDrawStorageBusy(e),pending=drawRequestStillProcessing(e);
    const message=pending
      ?`${storageBusy?'저장 서버 혼잡이 오래 지속되어 자동 뽑기를 안전하게 멈췄습니다.':'카드 지급 결과 확인이 지연되고 있습니다.'}\n같은 요청 번호를 보존했으며 다시 시작할 때 새로 결제하지 않고 이전 결과부터 확인합니다.`
      :(e.message||'카드 개봉 중 오류가 발생했습니다.');
    if(autoRun)finishOfficialAutoDraw(pending?(storageBusy?'서버 혼잡으로 안전 중지':'카드 지급 확인 지연으로 중지'):'자동 뽑기 오류',message);else if(pending)showSupplyNotice(storageBusy?'서버 혼잡으로 이전 결과를 계속 보관합니다. 잠시 후 다시 확인해주세요.':'이전 카드 지급 결과를 확인 중입니다. 잠시 후 다시 확인해주세요.',true);else alert(message);
    return false;
  }finally{
    if(activeDrawRequestId===requestId)activeDrawRequestId='';
    drawRequestInFlight=false;
  }
}
const SPECIAL_REVEAL_ORDER={SSR:1,MA:2,LIMITED:3,FUR:4};
function getTopSpecialResult(results=[]){
  return results.map(x=>x?.card).filter(c=>SPECIAL_REVEAL_ORDER[c?.grade]).sort((a,b)=>SPECIAL_REVEAL_ORDER[b.grade]-SPECIAL_REVEAL_ORDER[a.grade])[0]||null;
}
function specialRevealTone(grade){
  try{
    const C=window.AudioContext||window.webkitAudioContext,ctx=new C(),now=ctx.currentTime;
    const seq=grade==='FUR'?[55,82.4,110,220,440,880]:grade==='MA'?[82.4,123.5,185,277,554]:[110,164.8,247,370];
    const master=ctx.createGain();master.gain.setValueAtTime(.0001,now);master.gain.exponentialRampToValueAtTime(.18,now+.08);master.gain.exponentialRampToValueAtTime(.0001,now+2.6);master.connect(ctx.destination);
    seq.forEach((freq,i)=>{const o=ctx.createOscillator(),g=ctx.createGain(),t=now+i*.16;o.type=grade==='FUR'?'sawtooth':grade==='MA'?'triangle':'sine';o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(freq*1.35,t+.5);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.1,t+.025);g.gain.exponentialRampToValueAtTime(.0001,t+.65);o.connect(g).connect(master);o.start(t);o.stop(t+.72)});
  }catch{}
}
function createCinematicRenderer(canvas,grade){
  const transparentScene=grade==='SSR'||grade==='MA';
  const ctx=canvas.getContext('2d',{alpha:transparentScene}),dpr=Math.min(2,window.devicePixelRatio||1);
  let w=0,h=0,raf=0,stopped=false,start=performance.now();
  const palette=grade==='FUR'?['#ffffff','#7cf7ff','#d76cff','#ff5ca8','#ffe879']:grade==='MA'?['#ffffff','#8cecff','#a778ff','#ff8ad8']:['#fff7cf','#ffd45f','#ff9f24','#ffffff'];
  const stars=Array.from({length:grade==='FUR'?190:grade==='MA'?150:115},()=>({x:(Math.random()-.5)*2,y:(Math.random()-.5)*2,z:Math.random(),s:.25+Math.random()*1.3}));
  const shards=Array.from({length:grade==='FUR'?46:grade==='MA'?34:24},()=>({a:Math.random()*Math.PI*2,r:.15+Math.random()*.85,z:Math.random(),spin:(Math.random()-.5)*3,size:3+Math.random()*11}));
  function resize(){w=innerWidth;h=innerHeight;canvas.width=Math.max(1,w*dpr);canvas.height=Math.max(1,h*dpr);canvas.style.width=w+'px';canvas.style.height=h+'px';ctx.setTransform(dpr,0,0,dpr,0,0)}
  function frame(now){if(stopped)return;const t=(now-start)/1000,cx=w/2,cy=h/2;
    ctx.clearRect(0,0,w,h);
    if(!transparentScene){const bg=ctx.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#02000a');bg.addColorStop(.55,'#071325');bg.addColorStop(1,'#010207');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);}
    ctx.save();ctx.translate(cx,cy);
    const speed=grade==='FUR'?.62:grade==='MA'?.48:.38;
    stars.forEach((p,i)=>{p.z=(p.z-speed*.012+1)%1;const depth=.08+p.z*.92,scale=1/depth,px=p.x*w*.42*scale,py=p.y*h*.38*scale,alpha=Math.min(1,(1-depth)*1.35);ctx.fillStyle=palette[i%palette.length];ctx.globalAlpha=alpha;ctx.beginPath();ctx.arc(px,py,p.s*scale,0,Math.PI*2);ctx.fill();if(scale>4){ctx.strokeStyle=palette[i%palette.length];ctx.lineWidth=.6;ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px-p.x*24,py-p.y*24);ctx.stroke()}});
    ctx.globalAlpha=1;const pulse=.5+.5*Math.sin(t*2.1),core=Math.min(w,h)*(.075+pulse*.012);
    for(let j=0;j<5;j++){const rr=core*(1+j*.75)+(t*85%(core*1.8));ctx.strokeStyle=palette[(j+1)%palette.length];ctx.globalAlpha=Math.max(0,.24-j*.035)*(1-(rr%(core*2))/(core*2));ctx.lineWidth=Math.max(1,4-j*.55);ctx.beginPath();ctx.ellipse(0,0,rr,rr*.36,Math.sin(t*.42+j)*.28,0,Math.PI*2);ctx.stroke()}
    ctx.globalAlpha=.9;const g=ctx.createRadialGradient(0,0,0,0,0,core*5);g.addColorStop(0,'#fff');g.addColorStop(.05,palette[1]);g.addColorStop(.22,palette[2]+'aa');g.addColorStop(.58,palette[1]+'25');g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(-core*5,-core*5,core*10,core*10);
    shards.forEach((q,i)=>{q.a+=.003*(i%2?1:-1)*(1+q.z);q.z=(q.z+.0015)%1;const rr=q.r*Math.min(w,h)*(.2+q.z*.45),x=Math.cos(q.a+t*q.spin*.13)*rr,y=Math.sin(q.a+t*q.spin*.13)*rr*.55;ctx.save();ctx.translate(x,y);ctx.rotate(q.a*2+t*q.spin);ctx.globalAlpha=.18+q.z*.68;ctx.fillStyle=palette[i%palette.length];ctx.beginPath();ctx.moveTo(-q.size,0);ctx.lineTo(0,-q.size*2.1);ctx.lineTo(q.size*.65,0);ctx.lineTo(0,q.size*1.3);ctx.closePath();ctx.fill();ctx.restore()});
    ctx.restore();const vign=ctx.createRadialGradient(cx,cy,Math.min(w,h)*.2,cx,cy,Math.max(w,h)*.72);vign.addColorStop(0,'transparent');vign.addColorStop(.72,'rgba(0,0,0,.12)');vign.addColorStop(1,'rgba(0,0,0,.92)');ctx.fillStyle=vign;ctx.fillRect(0,0,w,h);raf=requestAnimationFrame(frame)}
  resize();addEventListener('resize',resize);raf=requestAnimationFrame(frame);return()=>{stopped=true;cancelAnimationFrame(raf);removeEventListener('resize',resize)};
}
async function playConfiguredAcquisitionCutscene(card){
  const configured=cards.find(x=>String(x.id)===String(card?.id))||{};
  const source={...configured,...(card||{})};
  const grade=String(source.grade||source.rarity||'').toUpperCase();
  const configuredFlag=Number(source.acquisitionFxConfigured??(String(source.acquisitionMediaUrl||'').trim()?1:0));
  const useLimitedDefault=grade==='LIMITED'&&!configuredFlag;
  const enabled=useLimitedDefault?1:Number(source.acquisitionFxEnabled||0);
  const media=String(useLimitedDefault?'/assets/effects/L2CARD.mp4':(source.acquisitionMediaUrl||'')).trim();
  if(!['LIMITED','FUR'].includes(grade)||!enabled||!media)return false;
  const audio=String(source.acquisitionAudioUrl||'').trim();
  const defaultDuration=grade==='LIMITED'?10000:8000;
  const duration=Math.max(1000,Math.min(30000,Number(source.acquisitionDurationMs||defaultDuration)));
  const skip=Number(source.acquisitionSkipAllowed)!==0;
  const layer=document.createElement('div');layer.className=`acquisition-cutscene-stage acquisition-cutscene-${grade.toLowerCase()}`;
  layer.innerHTML=`<video id="acquisitionCutsceneVideo" playsinline webkit-playsinline preload="auto" autoplay src="${escapeHtml(media)}"></video><div class="acquisition-cutscene-shade"></div><div class="acquisition-cutscene-label"><small>SPECIAL ACQUISITION</small><strong>${grade}</strong></div>${skip?'<button type="button" id="acquisitionCutsceneSkip">건너뛰기</button>':''}${audio?`<audio id="acquisitionCutsceneAudio" preload="auto" autoplay src="${escapeHtml(audio)}"></audio>`:''}`;
  document.body.appendChild(layer);
  const video=layer.querySelector('video'),sound=layer.querySelector('audio');
  video.volume=1;
  let visualStarted=false;
  try{await video.play();visualStarted=true}catch{
    video.muted=true;
    try{await video.play();visualStarted=true}catch{}
  }
  if(sound)try{await sound.play()}catch{}
  if(!visualStarted){layer.remove();return false;}
  const completed=await new Promise(resolve=>{let done=false;const finish=success=>{if(done)return;done=true;clearTimeout(timer);try{video.pause()}catch{}try{sound?.pause()}catch{}layer.remove();resolve(success)};const timer=setTimeout(()=>finish(true),duration+650);video.onended=()=>finish(true);video.onerror=()=>finish(false);const b=layer.querySelector('button');if(b)b.onclick=e=>{e.stopPropagation();finish(true)}});
  return completed;
}

async function showSpecialCardReveal(card,user){
  if(await playConfiguredAcquisitionCutscene(card))return;
  const modal=document.getElementById('modal'),grade=card.grade,duration=grade==='SSR'?4700:grade==='MA'?5900:7200;
  const copy=grade==='FUR'?['THE FINAL RARITY','최고 등급의 존재가 강림합니다']:grade==='MA'?['MASTER AWAKENING','마스터의 궤도가 열립니다']:['SUPREME SIGNAL','희귀한 별이 선택되었습니다'];
  modal.className=`modal show special-reveal-modal reveal-${grade.toLowerCase()}`;
  modal.innerHTML=`<div class="special-reveal-stage grade-${grade.toLowerCase()}" role="dialog" aria-label="${grade} 카드 특별 연출"><canvas class="special-cinematic-canvas" id="specialCinematicCanvas"></canvas><div class="cinematic-scene-bg" aria-hidden="true"></div><div class="cinematic-scene-mist" aria-hidden="true"></div><div class="cinematic-vfx cinematic-vfx-portal"></div><div class="cinematic-vfx cinematic-vfx-ring ring-a"></div><div class="cinematic-vfx cinematic-vfx-ring ring-b"></div><div class="cinematic-vfx cinematic-vfx-flare"></div><div class="cinematic-vfx cinematic-vfx-shards"></div><div class="cinematic-vfx cinematic-vfx-crack"></div><div class="cinematic-vfx cinematic-vfx-noise"></div><div class="cinematic-depth-grid"></div><div class="cinematic-horizon"></div><div class="cinematic-flash"></div><div class="cinematic-emblem"><small>${copy[0]}</small><strong>${grade}</strong><span>${copy[1]}</span></div><div class="cinematic-card-shell"><div class="cinematic-card-back"><i></i><b class="card-brand-mark"><img class="card-brand-logo" src="/assets/ui/brand/reverse-call-20261016/icon-128.png" alt="리버스콜" width="18" height="18" decoding="async"></b></div><div class="special-reveal-card">${cardHtml(card,true,'special-reveal-card-ui',user)}</div><div class="cinematic-card-glint"></div></div><div class="cinematic-caption">TAP TO SKIP</div><button type="button" class="special-skip" id="specialRevealSkip">건너뛰기</button></div>`;
  const stage=modal.querySelector('.special-reveal-stage'),stopCanvas=createCinematicRenderer(document.getElementById('specialCinematicCanvas'),grade);
  specialRevealTone(grade);if(navigator.vibrate)navigator.vibrate(grade==='FUR'?[90,40,160,45,260]:grade==='MA'?[70,30,150]:[55,25,100]);
  const timers=[setTimeout(()=>stage.classList.add('phase-approach'),180),setTimeout(()=>stage.classList.add('phase-awaken'),grade==='SSR'?1180:1450),setTimeout(()=>stage.classList.add('phase-impact'),grade==='SSR'?1950:grade==='MA'?2350:2850),setTimeout(()=>stage.classList.add('phase-reveal'),grade==='SSR'?2350:grade==='MA'?2950:3600),setTimeout(()=>stage.classList.add('phase-final'),grade==='SSR'?3400:grade==='MA'?4300:5200)];
  await new Promise(resolve=>{let done=false;const finish=()=>{if(done)return;done=true;timers.forEach(clearTimeout);stopCanvas();resolve()};document.getElementById('specialRevealSkip').onclick=e=>{e.stopPropagation();finish()};stage.onclick=e=>{if(e.target.closest('.special-reveal-card-ui'))return;finish()};setTimeout(finish,duration)});
}
async function renderDrawResults(pack,count,cost,results,user,critical,options={}){
  if(!Array.isArray(results)||results.length!==Number(count)||results.some((item,index)=>item?.granted!==true||Number(item?.slot)!==index||!item?.card?.id))throw new Error('서버에서 확정되지 않은 카드 결과는 표시할 수 없습니다.');
  const autoRun=Boolean(options?.autoRun&&autoDrawState.active),v21Bulk1000=autoRun&&autoDrawState.prefs?.source==='V21_BULK_1000';
  if(v21Bulk1000){
    const modal=document.getElementById('modal'),batch=autoDrawState.completedRuns+1,total=Math.max(1,Number(autoDrawState.targetRuns||10)),progress=Math.min(100,batch/total*100),duplicates=results.reduce((sum,item)=>sum+Number(Boolean(item?.duplicate)),0),shards=results.reduce((sum,item)=>sum+Number(item?.shardGained||0),0),stars=results.reduce((sum,item)=>sum+Number(item?.masterStarGained||0),0),grades={};
    results.forEach(item=>{const grade=String(item?.card?.grade||'C').toUpperCase();grades[grade]=Number(grades[grade]||0)+1});
    const gradeRows=Object.entries(grades).sort((a,b)=>Number(gradeOrder[b[0]]||0)-Number(gradeOrder[a[0]]||0));
    modal.className='modal show auto-draw-processing-modal v21-bulk-result-modal';
    modal.innerHTML=`<section class="v21-bulk-result-panel" role="status" aria-live="polite"><header><small>VERIFIED BULK DRAW</small><h2>${batch} / ${total} 배치 지급 완료</h2><p>100장 지급 영수증을 검증했습니다. 다음 배치는 중복 결제 없이 순차 진행됩니다.</p></header><div class="v21-bulk-result-progress"><span style="width:${progress.toFixed(2)}%"></span></div><div class="v21-bulk-result-stats"><span><small>누적 진행</small><b>${Number(batch*100).toLocaleString()} / 1,000</b></span><span><small>이번 배치 중복</small><b>${duplicates.toLocaleString()}장</b></span><span><small>카드 조각</small><b>+${shards.toLocaleString()}</b></span>${stars?`<span><small>마스터의 별</small><b>+${stars.toLocaleString()}</b></span>`:''}</div><div class="v21-bulk-result-grades">${gradeRows.map(([grade,value])=>`<span><b>${escapeHtml(grade)}</b>${Number(value).toLocaleString()}</span>`).join('')}</div><button type="button" id="v21BulkDrawStop">현재 지급까지 받고 중지</button></section>`;
    document.getElementById('v21BulkDrawStop').onclick=requestStopAutoDraw;
    handleOfficialAutoDrawBatch(results);
    return;
  }
  const special=getTopSpecialResult(results);
  if(special&&(!autoRun||autoDrawState.prefs?.simplified===false))await showSpecialCardReveal(special,user);
  const modal=document.getElementById('modal');
  drawResultRenderCount=Number(count);
  modal.className=`modal show results-modal ${autoRun?'auto-draw-results-modal':''}`;
  const badge=critical?.success?`<div class="critical-result-badge">CRITICAL BONUS +${Number(critical.bonus||0).toFixed(0)}%</div>`:'';
  const shardTotal=results.reduce((sum,item)=>sum+Number(item?.shardGained||0),0),masterStarTotal=results.reduce((sum,item)=>sum+Number(item?.masterStarGained||0),0);
  const rewardSummary=(shardTotal||masterStarTotal)?`<div class="draw-reward-summary">${masterStarTotal?`<b>★ 마스터의 별 +${masterStarTotal}</b>`:''}${shardTotal?`<span>카드 조각 +${Number(shardTotal).toLocaleString()}</span>`:''}</div>`:'';
  const actions=autoRun?`<div class="auto-draw-result-strip"><div><small>AUTO DRAW RUNNING</small><b>${autoDrawState.completedRuns+1} / ${autoDrawState.targetRuns}회차 결과</b><span>${autoDrawStopLabel(autoDrawState.prefs?.stopGrade||'NONE')}</span></div><button type="button" id="autoDrawStopInResult">현재 결과까지 받고 중지</button></div>`:`<div class="result-actions result-actions-top manual-draw-actions"><button class="btn" id="drawAgain">같은 팩 다시 뽑기</button><button class="btn auto-draw-result-start" id="startAutoDrawFromResult">자동 뽑기</button><button class="btn secondary" id="confirmResult">확인</button></div>`;
  modal.innerHTML=`<div class="modal-panel multi-result-panel ${critical?.success?'critical-result-panel':''}">${badge}<div class="result-head"><div><p class="eyebrow">PACK RESULT</p><h2>${escapeHtml(pack.name)} · ${count}장 획득</h2></div><button class="icon-close" id="closeResult">×</button></div>${rewardSummary}${actions}<div class="result-grid count-${count}">${results.map(({card,duplicate,shardGained=0,masterStarGained=0})=>`<div class="result-item"><span class="result-label ${duplicate?'dupe':'new'} ${masterStarGained?'master-star-dupe':''}">${duplicate?(masterStarGained?`<b>마스터의 별 +${masterStarGained}</b><small>카드 조각 +${shardGained}</small>`:`카드 조각 +${shardGained}`):'NEW'}</span>${cardHtml(card,true,'result-card',user)}</div>`).join('')}</div></div>`;
  drawResultRenderCount=0;
  document.querySelectorAll('.result-card').forEach(c=>c.onclick=()=>showDetail(c.dataset.id));
  if(autoRun){
    document.getElementById('closeResult').onclick=requestStopAutoDraw;
    document.getElementById('autoDrawStopInResult').onclick=requestStopAutoDraw;
    handleOfficialAutoDrawBatch(results);
    return;
  }
  document.getElementById('closeResult').onclick=document.getElementById('confirmResult').onclick=()=>renderShell('buy');
  document.getElementById('drawAgain').onclick=()=>{modal.className='modal';openPack(pack.id,count,cost)};
  document.getElementById('startAutoDrawFromResult').onclick=()=>openAutoDrawSetup(pack.id,count);
}


let pvpFeatureEnabled=true;
let pvpState={tab:'match',config:null,battleConfig:null,deckRules:normalizeDeckRules({}),profile:null,myTitle:null,deck:[],presets:{1:[],2:[],3:[]},activePreset:1,selectedPreset:1,presetsLoaded:false,saving:false,characterBonus:{equipmentPve:0,equipmentPvp:0,garagePve:0,garagePvp:0,titlePve:0,pve:0,pvp:0},battleEngine:{active:false,version:'LEGACY',mode:'LEGACY'},opponents:[],history:[],ranking:[],energy:null,energyTimer:null,serverOffset:0,matching:false};
function pvpTabIcon(kind){const paths={match:'<path d="m7 4 10 16M17 4 7 20M5 7l2-3 3 1M19 7l-2-3-3 1"/>',deck:'<path d="M5 4h11v14H5zM8 7h11v13H8"/>',history:'<path d="M12 7v5l3 2M5 5a9 9 0 1 1-1 11M4 5v5h5"/>',ranking:'<path d="M5 20v-7h4v7M10 20V8h4v12M15 20V4h4v16M3 20h18"/>',reward:'<path d="M4 9h16v11H4zM3 5h18v4H3zM12 5v15M12 5c-2-4-6-3-5 0M12 5c2-4 6-3 5 0"/>'};return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[kind]||paths.match}</svg>`}
function pvpTabButtonHtml(kind,label,english){const active=pvpState.tab===kind;return `<button data-pvp="${kind}" class="${active?'active':''}" role="tab" aria-label="랭크전 ${label}" aria-selected="${active?'true':'false'}">${pvpTabIcon(kind)}<span>${label}<small>${english}</small></span></button>`}
function syncPvpTabSelection(tab){document.querySelectorAll('[data-pvp]').forEach(button=>{const active=button.dataset.pvp===tab;button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active))});const shell=document.querySelector('.ranked-live-v2');if(shell){shell.classList.toggle('ranked-match-mode',tab==='match');shell.classList.toggle('ranked-deck-mode',tab==='deck')}}
function pvpView(user){return `${summaryBar(user)}<section class="ranked-live-v2"><picture class="ranked-live-arena" aria-hidden="true"><source srcset="assets/ui/ranked/ranked-arena-v1825.avif" type="image/avif"><img src="assets/ui/ranked/ranked-arena-v1825.webp" alt="" decoding="async" fetchpriority="high"></picture><div class="ranked-live-shade" aria-hidden="true"></div><section class="pvp-cover ranked-cover ranked-season-hud"><div class="pvp-cover-intro"><span class="ranked-hud-index">R-01</span><div><p class="eyebrow" id="pvpSeasonEyebrow">REVERSE CALL RANKED</p><div class="ranked-season-title-row"><h2 id="pvpSeasonTitle">랭크전</h2><span class="ranked-live-chip"><i></i><b id="pvpSeasonStatusLine">연결 중</b></span></div><p id="pvpSeasonDescription">티어와 편성 전투력을 기준으로 상대가 자동 배정됩니다.</p></div></div><div class="pvp-me"><div id="pvpMyTierBadge" class="pvp-tier-badge"></div><div class="ranked-tier-copy"><small>CURRENT TIER</small><span id="pvpMyTier">-</span><b id="pvpMyScore">-</b></div></div><div class="ranked-season-clock"><small>SEASON CLOSE</small><strong id="pvpSeasonTime">시즌 정보 불러오는 중</strong><span>최종 점수 기준 정산</span></div><div class="battle-energy-card pvp-energy-card" aria-label="랭크전 잔여 피로도"><div class="pvp-energy-head"><span>잔여 피로도</span><b id="pvpEnergyCount" aria-live="polite">- / -</b></div><div class="battle-energy-track"><i id="pvpEnergyFill"></i></div><small id="pvpEnergyTimer">불러오는 중...</small></div></section><nav class="pvp-tabs ranked-live-tabs" role="tablist" aria-label="랭크전 메뉴">${pvpTabButtonHtml('match','매칭','MATCH')}${pvpTabButtonHtml('deck','덱 편성','DECK')}${pvpTabButtonHtml('history','전투 기록','ARCHIVE')}${pvpTabButtonHtml('ranking','시즌 랭킹','RANKING')}${pvpTabButtonHtml('reward','시즌 보상','REWARD')}</nav><section id="pvpContent" class="pvp-content ranked-live-content"><div class="empty-recent">랭크전 정보를 불러오는 중...</div></section></section>`}
function pvpCardMini(c,user=loadUser()){
  const power=battleCardPower(c,user,pvpState.battleConfig||battleState.config);
  return `<div class="pvp-card-mini-full">${cardHtml(c,true,'pvp-card-display',user)}<div class="pvp-card-extra compact deck-card-summary"><b>${escapeHtml(c.grade||c.rarity||'C')}</b><strong>${power.toLocaleString()}</strong></div></div>`;
}
const PVP_DECK_FILTER_KEY='cnine_pvp_deck_filter_v1';
function loadPvpDeckFilter(){try{const filter={query:'',grade:'ALL',type:'ALL',sort:'POWER_DESC',...JSON.parse(localStorage.getItem(PVP_DECK_FILTER_KEY)||'{}')};if(!PVP_ALLOWED_GRADES.includes(filter.grade))filter.grade='ALL';return filter}catch{return {query:'',grade:'ALL',type:'ALL',sort:'POWER_DESC'}}}
function savePvpDeckFilter(filter){try{localStorage.setItem(PVP_DECK_FILTER_KEY,JSON.stringify(filter))}catch(_){}}
function renderPvpDeckCardList(list,user=loadUser()){
  const root=document.getElementById('pvpCardPicker');if(!root)return;
  const filter=loadPvpDeckFilter(),deckSet=new Set(pvpState.deck.map(String)),rows=filterDeckCards(list.filter(pvpCardGradeAllowed),filter,user,pvpState.battleConfig||battleState.config),groups=pveDeckGradeGroups(rows);
  mountVirtualCardGroups(root,groups,{kind:'pvp',renderCard:card=>`<button type="button" class="pvp-pick ${deckSet.has(String(card.id))?'selected':''}" data-cid="${card.id}" ${deckSet.has(String(card.id))||pvpState.saving?'disabled':''}>${pvpCardMini(card,user)}${deckSet.has(String(card.id))?'<span class="pve-selected-cover"><b>편성됨</b></span>':''}</button>`,onPick:async button=>{if(pvpState.saving)return;const rules=normalizeDeckRules({...pvpState.deckRules,scope:'PVP'});if(deckCardCount(pvpState.deck)>=rules.deckSize)return showPvpDeckNotice(`랭크전 덱은 ${rules.deckSize}장까지 편성할 수 있습니다.`,true);const card=cards.find(item=>String(item.id)===String(button.dataset.cid)),grade=String(card?.grade||card?.rarity||'').toUpperCase(),hasLimit=Object.prototype.hasOwnProperty.call(rules.gradeLimits,grade),limit=Number(rules.gradeLimits?.[grade]);if(!pvpCardGradeAllowed(card))return showPvpDeckNotice(PVP_MINIMUM_GRADE_MESSAGE,true);if(hasLimit&&deckGradeCount(pvpState.deck,grade)>=limit)return showPvpDeckNotice(`${deckGradeRuleLabel(grade)} 카드는 랭크전 덱에 최대 ${limit}장까지만 편성할 수 있습니다.`,true);fillDeckSlot(pvpState,button.dataset.cid);await rerenderPvpDeckPreserveScroll()}});
  const count=document.getElementById('pvpDeckResultCount');if(count)count.textContent=`${rows.length}장`;
}
function bindPvpDeckFilters(list,user=loadUser()){
  const filter=loadPvpDeckFilter(),search=document.getElementById('pvpDeckSearch'),grade=document.getElementById('pvpDeckGrade'),type=document.getElementById('pvpDeckType'),sort=document.getElementById('pvpDeckSort'),reset=document.getElementById('pvpDeckFilterReset');
  const resetScroll=()=>{const root=document.getElementById('pvpCardPicker');if(root)root.scrollTop=0};
  if(search){search.value=filter.query||'';search.oninput=()=>{filter.query=search.value;savePvpDeckFilter(filter);resetScroll();renderPvpDeckCardList(list,user);search.focus();search.setSelectionRange(search.value.length,search.value.length)}}
  if(grade){grade.value=filter.grade||'ALL';grade.onchange=()=>{filter.grade=grade.value;savePvpDeckFilter(filter);resetScroll();renderPvpDeckCardList(list,user)}}
  if(type){type.value=filter.type||'ALL';type.onchange=()=>{filter.type=type.value;savePvpDeckFilter(filter);resetScroll();renderPvpDeckCardList(list,user)}}
  if(sort){sort.value=filter.sort||'POWER_DESC';sort.onchange=()=>{filter.sort=sort.value;savePvpDeckFilter(filter);resetScroll();renderPvpDeckCardList(list,user)}}
  if(reset)reset.onclick=()=>{const next={query:'',grade:'ALL',type:'ALL',sort:'POWER_DESC'};savePvpDeckFilter(next);bindPvpDeckFilters(list,user);renderPvpDeckCardList(list,user)};
}
function pvpDeckStats(cardIds,user=loadUser()){
  const ids=Array.isArray(cardIds)?cardIds:[],cardPower=ids.reduce((sum,id)=>{const card=cards.find(item=>String(item.id)===String(id));return sum+(card?battleCardPower(card,user,pvpState.battleConfig||battleState.config):0)},0),support=Number(pvpState.characterBonus?.pvp||0);
  return {count:deckCardCount(ids),cardPower,totalPower:deckCardCount(ids)?cardPower+support+Number(globalThis.MercenaryDeckSlot?.power?.('PVP')||0):0};
}
addEventListener('mercenary-deployment:changed',()=>{
  if(document.getElementById('battleDeck'))renderBattleBuilder();
  const box=document.getElementById('pvpContent');if(!box||!pvpState.config)return;
  if(pvpState.tab==='deck')renderPvpDeckTab(box);else if(pvpState.tab==='match')void renderPvpTab();
});
function pvpDeckListsMatch(left,right){const a=Array.isArray(left)?left:[],b=Array.isArray(right)?right:[];return a.length===b.length&&a.every((id,index)=>String(id)===String(b[index]))}
function pvpDeckHasUnsavedChanges(){const no=Math.max(1,Math.min(3,Number(pvpState.selectedPreset||1)));return !pvpDeckListsMatch(pvpState.deck,pvpState.presets?.[no]||[])||!pvpDeckListsMatch(pvpState.magicDraft||[0,0,0,0,0],pvpState.magicPresets?.[no]||[0,0,0,0,0])}
function hydratePvpMagicPresets(d){pvpState.magicPresets=d.magicPresets||{1:[0,0,0,0,0],2:[0,0,0,0,0],3:[0,0,0,0,0]};pvpState.magicDraft=[...(pvpState.magicPresets[pvpState.selectedPreset]||[0,0,0,0,0])];pvpState.magicReady=false;}
async function loadPvpMagicCards(){if(pvpState.magicReady)return;magicSystemState=await apiRequest('magic/status',{}, {ttl:0});pvpState.magicReady=true;}
function renderRankedMagicPreset(box){
  if(!window.MagicWorkbench)return;
  const section=document.createElement('div');section.innerHTML=window.MagicWorkbench.rankedMarkup(pvpState,magicSystemState);
  box.querySelector('.ranked-deck-console')?.after(section.firstElementChild);
  box.querySelectorAll('[data-ranked-magic]').forEach(select=>select.onchange=async()=>{if(pvpState.saving)return;pvpState.magicDraft=[...(pvpState.magicDraft||[0,0,0,0,0])];pvpState.magicDraft[Number(select.dataset.rankedMagic)]=Number(select.value);await rerenderPvpDeckPreserveScroll()});
}
let pvpDeckNoticeTimer=0;
function showPvpDeckNotice(message,error=false){
  const host=document.querySelector('.ranked-deck-builder-v1905')||document.body;if(!host)return;
  clearTimeout(pvpDeckNoticeTimer);document.getElementById('rankedDeckToast')?.remove();
  const toast=document.createElement('div');toast.id='rankedDeckToast';toast.className=`ranked-deck-toast ${error?'error':''}`;toast.setAttribute('role',error?'alert':'status');toast.textContent=String(message||'');host.appendChild(toast);
  requestAnimationFrame(()=>toast.classList.add('show'));pvpDeckNoticeTimer=setTimeout(()=>{toast.classList.remove('show');setTimeout(()=>toast.remove(),180)},3400);
}
function pvpPresetButtonHtml(no,user=loadUser()){
  const deck=pvpState.presets?.[no]||[],stats=pvpDeckStats(deck,user),selected=Number(pvpState.selectedPreset)===no,attack=Number(pvpState.activePreset)===no,status=[];
  status.push(no===1?'기본 방어 덱':'공격 프리셋');if(attack)status.push('공격 사용 중');if(!deck.length)status.push('비어 있음');
  return `<button type="button" data-pvp-preset="${no}" class="ranked-preset-card ${selected?'active':''} ${attack?'is-attack':''}" aria-pressed="${selected?'true':'false'}" ${pvpState.saving?'disabled':''}><span><em>0${no}</em><b>프리셋 ${no}</b></span><small>${status.map(label=>`<i>${label}</i>`).join('')}</small><strong>${stats.count} / 5 <small class="mw-preset-count">· 마법 ${(pvpState.magicPresets?.[no]||[]).filter(Boolean).length}/5</small></strong><u>${stats.totalPower.toLocaleString()} 전투력 · 마법 ${(pvpState.magicPresets?.[no]||[]).filter(Boolean).length}/5</u></button>`;
}
function renderPvpDeckTab(box){
  const user=loadUser(),owned=ownedIds(user),list=collectionSurfaceCards(cards,user).filter(card=>owned.has(card.id)&&pvpCardGradeAllowed(card));
  const stats=pvpDeckStats(pvpState.deck,user),cardPower=stats.cardPower,equipmentPvp=Number(pvpState.characterBonus?.equipmentPvp||0),garagePvp=Number(pvpState.characterBonus?.garagePvp||0),totalPower=stats.totalPower;
  const titlePvp=Number(pvpState.characterBonus?.titlePvp||pvpState.characterBonus?.titlePve||0),rules=normalizeDeckRules({...pvpState.deckRules,scope:'PVP'}),violation=deckGradeLimitViolation(pvpState.deck,rules),ready=deckCardCount(pvpState.deck)===rules.deckSize&&!violation,selectedPreset=Math.max(1,Math.min(3,Number(pvpState.selectedPreset||1))),dirty=pvpDeckHasUnsavedChanges(),active=Number(pvpState.activePreset)===selectedPreset,saving=Boolean(pvpState.saving);
  const syncClass=saving?'saving':violation?'blocked':ready?(dirty?'dirty':active?'synced':'standby'):'editing',syncLabel=saving?'저장 중':violation?'편성 제한':ready?(dirty?'저장 필요':active?'적용 중':'적용 대기'):`${deckCardCount(pvpState.deck)} / ${rules.deckSize}`,saveLabel=saving?'저장 중...':violation?'편성 제한 확인':ready?(dirty?'저장 및 적용':active?'저장 완료':'공격 덱으로 적용'):`${deckCardCount(pvpState.deck)} / ${rules.deckSize} 편성`,canSave=ready&&(dirty||!active)&&!saving;
  box.innerHTML=`<section class="ranked-deck-builder-v1907 ranked-deck-builder-v1905 ${dirty?'is-dirty':'is-synced'}">
    <section class="ranked-preset-command" aria-labelledby="rankedPresetTitle" aria-busy="${saving?'true':'false'}"><header class="ranked-command-title-v1907"><div><span>RANKED LOADOUT</span><h2 id="rankedPresetTitle">랭크전 덱</h2></div><span class="ranked-save-state ${syncClass}" role="status" aria-live="polite"><i></i>${syncLabel}</span></header><div class="ranked-command-main-v1907"><nav class="ranked-preset-grid" aria-label="PVP 덱 프리셋">${[1,2,3].map(no=>pvpPresetButtonHtml(no,user)).join('')}</nav><div class="ranked-preset-actions"><button type="button" class="ranked-deck-restore" id="restorePvpDeck" ${dirty&&!saving?'':'disabled'}><b>되돌리기</b></button><button type="button" class="ranked-deck-clear" id="resetPvpDeck" ${deckCardCount(pvpState.deck)&&!saving?'':'disabled'}><b>비우기</b></button><button type="button" class="ranked-deck-save-primary" id="savePvpDeck" ${canSave?'':'disabled'}><small>PRESET ${selectedPreset}</small><b>${saveLabel}</b></button></div></div></section>
    <section class="ranked-deck-console ranked-squad-console-v1907 ${violation?'has-rule-violation':''}"><header class="ranked-squad-head-v1907"><div><span>${selectedPreset===1?'기본 방어 덱':'공격 덱'}</span><h3>프리셋 ${selectedPreset} · ${deckCardCount(pvpState.deck)}/${rules.deckSize}</h3></div><div class="ranked-squad-power-v1907"><small>덱 전투력</small><strong>${totalPower.toLocaleString()}</strong></div></header><div class="ranked-squad-ruleline-v1907"><div class="pvp-formation-guide"><b>전열 ${rules.formation.front}</b><span>먼저 피격</span><i></i><b>후열 ${rules.formation.back}</b><span>후방 배치</span></div><div class="ranked-rule-summary">${deckGradeRuleSummaryHtml(pvpState.deck,rules,'pvp-grade-rules')}</div></div><p class="ranked-deck-minimum" role="status">일반 카드: FUR 등급 이상만 출전 가능 · FUR·제니스·아이콘 각 최대 2장 / 슈퍼스타 최대 1장${violation?.minimum?' · 하위 등급 카드를 교체해주세요.':''}</p><div id="pvpDeckSlots" class="pvp-deck-slots"></div><div id="pvpHealerPenalty" class="pvp-healer-penalty"></div><details class="ranked-power-details ranked-power-details-v1907"><summary><span>전투력 상세</span><b>카드 · 장비 · 차량 · 칭호</b></summary><footer class="ranked-deck-breakdown"><article><small>카드</small><b>${cardPower.toLocaleString()}</b></article><article><small>장비</small><b>${equipmentPvp.toLocaleString()}</b></article><article><small>차량</small><b>${garagePvp.toLocaleString()}</b></article><article><small>칭호</small><b>${titlePvp.toLocaleString()}</b></article><article class="total"><small>총 전투력</small><b>${totalPower.toLocaleString()}</b></article></footer></details></section>
    <section class="ranked-inventory-console"><header class="ranked-console-head ranked-inventory-head-v1907"><div><small>MY CARDS</small><b>보유 카드</b><span>FUR·제니스·슈퍼스타·아이콘 보유 카드에서 선택하세요.</span></div><strong><b id="pvpDeckResultCount">0장</b></strong></header><div class="deck-filter-toolbar pvp-deck-filter-toolbar"><label class="deck-filter-search"><i>⌕</i><input id="pvpDeckSearch" type="search" autocomplete="off" placeholder="카드명 또는 멤버 검색"></label><label><small>등급</small><select id="pvpDeckGrade"><option value="ALL">전체 등급</option>${['ICON','SUPERSTAR','ZENITH','FUR'].map(grade=>`<option value="${grade}">${grade}</option>`).join('')}</select></label><label><small>유형</small><select id="pvpDeckType"><option value="ALL">전체 유형</option><option value="ATTACK">공격형</option><option value="DEFENSE">방어형</option><option value="SPEED">속도형</option><option value="HP">HP형</option><option value="NONE">기본형</option></select></label><label><small>정렬</small><select id="pvpDeckSort"><option value="POWER_DESC">전투력 높은순</option><option value="GRADE_DESC">등급 높은순</option><option value="NAME_ASC">이름순</option></select></label><div class="deck-filter-result"><span>위 슬롯에서 편성 해제</span><button type="button" id="pvpDeckFilterReset">필터 초기화</button></div></div><div id="pvpCardPicker" class="pvp-card-picker grouped"></div></section>
  </section>`;
  box.querySelectorAll('[data-pvp-preset]').forEach(button=>button.onclick=async()=>{const no=Number(button.dataset.pvpPreset);if(pvpState.saving||no===Number(pvpState.selectedPreset))return;if(pvpDeckHasUnsavedChanges()&&!confirm('저장하지 않은 편성이 있습니다. 변경사항을 버리고 다른 프리셋을 불러올까요?'))return;pvpState.selectedPreset=no;pvpState.deck=[...(pvpState.presets?.[no]||[])];pvpState.magicDraft=[...(pvpState.magicPresets?.[no]||[0,0,0,0,0])];await rerenderPvpDeckPreserveScroll()});
  renderPvpDeckSlots();renderPvpDeckCardList(list,user);bindPvpDeckFilters(list,user);renderRankedMagicPreset(box);
  const restore=document.getElementById('restorePvpDeck'),reset=document.getElementById('resetPvpDeck'),save=document.getElementById('savePvpDeck');
  if(restore)restore.onclick=async()=>{if(pvpState.saving||!pvpDeckHasUnsavedChanges())return;pvpState.deck=[...(pvpState.presets?.[selectedPreset]||[])];pvpState.magicDraft=[...(pvpState.magicPresets?.[selectedPreset]||[0,0,0,0,0])];await rerenderPvpDeckPreserveScroll();showPvpDeckNotice(`프리셋 ${selectedPreset} 덱·마법카드 저장본을 복원했습니다.`)};
  if(reset)reset.onclick=async()=>{if(pvpState.saving||!deckCardCount(pvpState.deck))return;pvpState.deck=[];pvpState.magicDraft=[0,0,0,0,0];await rerenderPvpDeckPreserveScroll();showPvpDeckNotice('현재 덱·마법 편성만 비웠습니다. 서버 저장본은 저장 전까지 유지됩니다.')};
  if(save)save.onclick=savePvpDeck;
}

function stopPvpEnergyTimer(){if(pvpState.energyTimer){clearInterval(pvpState.energyTimer);pvpState.energyTimer=null}}
function pvpEnergyText(ms){const total=Math.max(0,Math.ceil(ms/1000)),m=Math.floor(total/60),s=total%60;return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`}
function pvpRechargeIntervalText(minutes){const seconds=Math.round((Number.isFinite(Number(minutes))&&Number(minutes)>0?Number(minutes):2.5)*60),m=Math.floor(seconds/60),s=seconds%60;return [m?m+'분':'',s?s+'초':''].filter(Boolean).join(' ')}
function rankedMatchButtonLabel(button,label){if(!button)return;const target=button.querySelector('strong');if(target)target.textContent=label;else button.textContent=label}
function rankedLiveDeckHtml(user=loadUser()){const selected=pvpState.deck.map(id=>cards.find(card=>String(card.id)===String(id))),rules=normalizeDeckRules({...pvpState.deckRules,scope:'PVP'}),front=rules.formation.front;return Array.from({length:rules.deckSize},(_,index)=>{const card=selected[index],row=index<front?'front':'back',label=pvpFormationLabel(index);return `<article class="ranked-mini-slot ${row}">${card?cardHtml(card,true,'pvp-card-display ranked-roster-card',user):`<div class="ranked-mini-empty"><b>${index+1}</b><span>EMPTY</span></div>`}<span class="slot-position">${label}</span></article>`}).join('')}
function rankedLiveMatchHtml(){if(window.CNineRankedSeries)return window.CNineRankedSeries.render();const user=loadUser(),rules=normalizeDeckRules({...pvpState.deckRules,scope:'PVP'}),tier=pvpState.profile?.tier||{id:'bronze',name:'브론즈',min:0},score=Number(pvpState.profile?.season_score||0),power=pvpState.deck.reduce((sum,id)=>{const card=cards.find(item=>String(item.id)===String(id));return sum+(card?battleCardPower(card,user,pvpState.battleConfig||battleState.config):0)},0)+Number(pvpState.characterBonus?.pvp||0),violation=deckGradeLimitViolation(pvpState.deck,rules),ready=deckCardCount(pvpState.deck)===rules.deckSize&&!violation,energy=pvpState.energy,accessLabel=energy?.unlimited?'무제한':energy?`${Number(energy.energy||0)} / ${Number(energy.maxEnergy||0)}`:'확인 중',entryLabel=violation?'편성 제한':ready?'READY':'덱 미완성',seasonLabel=escapeHtml(pvpState.config?.seasonName||'RANKED SEASON');
  return `<section class="ranked-match-console ranked-match-v2 ranked-match-v1907" aria-busy="${pvpState.matching?'true':'false'}"><article class="ranked-match-hero ranked-match-hero-v1907"><div class="ranked-match-ambient-v1907" aria-hidden="true"><i></i><i></i><i></i></div><header class="ranked-match-topline-v1907"><span><i></i>매칭 서버 정상</span><b>${seasonLabel}</b></header><div class="ranked-match-radar ranked-match-radar-v1907" aria-hidden="true"><span class="radar-ring ring-a"></span><span class="radar-ring ring-b"></span><picture class="ranked-match-scanner"><source srcset="assets/ui/ranked/ranked-match-scanner-v1826.avif" type="image/avif"><img src="assets/ui/ranked/ranked-match-scanner-v1826.webp" alt="" decoding="async" fetchpriority="high"></picture></div><div class="ranked-match-copy-v1907"><span>RANKED MATCHMAKING</span><h2>랭크전 매칭</h2><p>점수와 편성 전투력 범위에 맞는 상대를 찾습니다.</p></div><div class="ranked-match-status ranked-match-status-v1907"><article><small>현재 티어</small><b>${escapeHtml(tier.name)}</b><span>${score.toLocaleString()}점</span></article><article><small>출전 덱</small><b>${deckCardCount(pvpState.deck)} / ${rules.deckSize}</b><span>${power.toLocaleString()} 전투력</span></article><article class="${ready?'ready':''} ${violation?'blocked':''}"><small>입장 상태</small><b>${entryLabel}</b><span>행동력 ${accessLabel}</span></article></div><button type="button" class="pvp-fight ranked-match-cta ranked-match-start-v1907" id="rankedMatchStart"><span>RANKED BATTLE</span><strong>${ready?'랭크전 매칭 시작':violation?(violation.minimum?'FUR 미만 카드 교체':`${deckGradeRuleLabel(violation.grade)} 편성 제한 확인`):`덱 ${rules.deckSize}장을 먼저 편성하세요`}</strong><i aria-hidden="true">→</i></button><p class="ranked-match-rule-v1907">상대 정보는 매칭 완료 후 공개됩니다.</p><div class="ranked-reform-rules"><b>${window.CNineRankedSeries?.evenScoreText(pvpState.profile)||'현재 티어 기준으로 점수 적용'}</b><span>방어전 점수 변동 없음 · 행동력은 ${pvpRechargeIntervalText(energy?.rechargeMinutes)}마다 1 회복</span><small>버닝의 횟수 증가·충전 단축은 랭크전에 적용되지 않습니다.</small></div></article><aside class="ranked-match-deck-v1907"><header><div><small>현재 출전 덱</small><b>프리셋 ${Math.max(1,Math.min(3,Number(pvpState.activePreset||1)))}</b></div><button type="button" id="rankedDeckShortcut">덱 편성</button></header><div class="ranked-mini-roster" aria-label="현재 출전 덱">${rankedLiveDeckHtml(user)}</div><footer><span><small>덱 전투력</small><b>${power.toLocaleString()}</b></span><p>전열 ${rules.formation.front} · 후열 ${rules.formation.back}</p></footer></aside></section>`}
function renderPvpEnergy(){const e=pvpState.energy,count=document.getElementById('pvpEnergyCount'),fill=document.getElementById('pvpEnergyFill'),timer=document.getElementById('pvpEnergyTimer');if(!e||!count)return;const seriesEnergy=document.getElementById('rsEnergy');if(seriesEnergy)seriesEnergy.textContent=`행동력 ${e.unlimited?'무제한':`${e.energy} / ${e.maxEnergy}`} · 세트당 ${e.costPerBattle} 소모`;count.textContent=e.unlimited?'무제한':`${e.energy} / ${e.maxEnergy}`;if(fill)fill.style.width=`${e.unlimited?100:Math.max(0,Math.min(100,e.energy/e.maxEnergy*100))}%`;if(timer){if(e.unlimited)timer.textContent='무제한 적용';else if(e.energy>=e.maxEnergy)timer.textContent='충전 완료';else if(e.nextRechargeAt){const remain=Date.parse(e.nextRechargeAt)-(Date.now()+pvpState.serverOffset);timer.textContent=remain<=0?'충전 갱신 중...':`다음 충전 ${pvpEnergyText(remain)}`;}else timer.textContent='충전 대기';}const rules=normalizeDeckRules({...pvpState.deckRules,scope:'PVP'});document.querySelectorAll('.pvp-fight').forEach(b=>{const blocked=!e.unlimited&&e.energy<e.costPerBattle,violation=deckGradeLimitViolation(pvpState.deck,rules),incomplete=deckCardCount(pvpState.deck)!==rules.deckSize;const pendingReceipt=b.id==='rankedMatchStart'&&window.CNinePvpRecovery?.read(loadUser()?.serverUserId);const seriesBlocked=b.id==='rankedMatchStart'&&window.CNineRankedSeries&&!window.CNineRankedSeries.ready();b.disabled=pvpState.matching||(!pendingReceipt&&(blocked||incomplete||Boolean(violation)||seriesBlocked));if(b.id==='rankedMatchStart')rankedMatchButtonLabel(b,pendingReceipt?'미확인 경기 결과 확인':violation?(violation.minimum?'FUR 미만 카드 교체':`${deckGradeRuleLabel(violation.grade)} 편성 제한 확인`):incomplete?`덱 ${rules.deckSize}장을 먼저 편성하세요`:seriesBlocked?(Number(pvpState.rankedSeries?.ownedCount||0)<3?'서로 다른 용병 3종 필요':'출전 순서를 저장하세요'):blocked?'횟수 부족':pvpState.matching?'상대 탐색 중...':'랭크전 매칭 시작');else b.textContent=violation?'편성 제한':blocked?'횟수 부족':'도전';});}
function startPvpEnergyTimer(){stopPvpEnergyTimer();renderPvpEnergy();pvpState.energyTimer=setInterval(()=>{if(!document.getElementById('pvpEnergyCount'))return stopPvpEnergyTimer();const e=pvpState.energy;if(e&&!e.unlimited&&e.nextRechargeAt&&Date.parse(e.nextRechargeAt)<=(Date.now()+pvpState.serverOffset)){loadPvpEnergyOnly();return}renderPvpEnergy()},1000)}
async function loadPvpEnergyOnly(){try{const d=await apiRequest('pvp/config');pvpState.energy=d.energy;pvpState.deckRules=normalizeDeckRules(d.deckRules||pvpState.deckRules);pvpState.serverOffset=Date.parse(d.serverNow||new Date().toISOString())-Date.now();startPvpEnergyTimer()}catch(_){renderPvpEnergy()}}
async function loadPvpView(){
  const content=document.getElementById('pvpContent');
  if(pvpState.reopenTimer){clearTimeout(pvpState.reopenTimer);pvpState.reopenTimer=null;}
  if(!API_MODE){if(content)content.innerHTML='<div class="empty-recent">현재 랭크전을 이용할 수 없습니다. 잠시 후 다시 시도해주세요.</div>';return}
  try{
    const d=await apiRequest('pvp/config',{}, {ttl:0,microcache:false}),settling=Boolean(d.lifecycle?.settling),pvpOperational=!settling&&Boolean(d.settings?.enabled);
    pvpFeatureEnabled=Boolean(pvpOperational||settling||d.settings?.scheduledReopenAt);pvpState.rankedSeries=d.rankedSeries||{codes:[],cards:[],ownedCount:0,ready:false,revision:0};pvpState.rankedDraft=[...pvpState.rankedSeries.codes];pvpState.config=d.settings;pvpState.battleConfig=d.battleSettings||null;pvpState.deckRules=normalizeDeckRules(d.deckRules);pvpState.profile=d.profile;pvpState.myTitle=d.title||null;
    const activePreset=Math.max(1,Math.min(3,Number(d.activePreset||1))),incomingPresets={1:[...(d.presets?.[1]||d.deck||[])],2:[...(d.presets?.[2]||[])],3:[...(d.presets?.[3]||[])]};
    pvpState.presets=incomingPresets;pvpState.activePreset=activePreset;pvpState.selectedPreset=activePreset;pvpState.deck=[...(incomingPresets[activePreset]||d.deck||[])];pvpState.presetsLoaded=true;pvpState.saving=false;hydratePvpMagicPresets(d);
    pvpState.characterBonus=d.characterBonus||{equipmentPve:0,equipmentPvp:0,garagePve:0,garagePvp:0,titlePve:0,pve:0,pvp:0};pvpState.battleEngine=d.battleEngine||{active:false,version:'LEGACY',mode:'LEGACY'};pvpState.energy=d.energy||null;pvpState.serverOffset=Date.parse(d.serverNow||new Date().toISOString())-Date.now();
    const eyebrow=document.getElementById('pvpSeasonEyebrow'),desc=document.getElementById('pvpSeasonDescription'),statusLine=document.getElementById('pvpSeasonStatusLine'),title=document.getElementById('pvpSeasonTitle');
    if(eyebrow)eyebrow.textContent=d.settings?.seasonTitle||'REVERSE CALL RANKED';if(title)title.textContent=d.settings?.seasonName||'랭크전';if(desc)desc.textContent=d.settings?.seasonDescription||'티어와 편성 전투력을 기준으로 상대가 자동 배정됩니다.';if(statusLine)statusLine.textContent=`${pvpOperational?'ON':'OFF'} · ${d.settings?.status||(pvpOperational?'진행 중':'중지')}${pvpState.battleEngine?.active?' · PROJECT V V3':''}`;
    if(!pvpOperational){
      const opensAt=d.settings?.scheduledReopenAt;
      if(content)content.innerHTML=opensAt?`<section class="ranked-reopen-notice"><span>RANKED · REOPENING</span><h2>새로운 랭크전이 시작됩니다</h2><strong>${escapeHtml(formatKstDateTime(opensAt))} <small>KST</small></strong><p>시작 점수 ${Number(d.settings.initialScore??1000).toLocaleString()}점 · 시즌 기간 ${Number(d.settings.seasonDurationDays||5)}일</p><div class="ranked-reform-rules"><b>${window.CNineRankedSeries?.evenScoreText(pvpState.profile)||'현재 티어 기준으로 점수 적용'}</b><span>방어전 점수 변동 없음</span><span>기존 행동력 유지 · 버닝 횟수 증가 제외</span></div></section>`:`<div class="empty-recent pvp-disabled-notice"><b>${settling?'랭크전 시즌 정산 중':'랭크전 운영 중지'}</b><span>${escapeHtml(d.settings?.status||'잠시 후 다시 확인해주세요.')}</span></div>`;
      document.querySelectorAll('[data-pvp]').forEach(button=>button.disabled=true);
      if(settling||opensAt)pvpState.reopenTimer=setTimeout(()=>{if(document.getElementById('pvpContent'))loadPvpView()},settling?1500:Math.max(1000,Math.min(60000,Date.parse(opensAt)-(Date.now()+pvpState.serverOffset)+200)));
      return;
    }
    const tier=d.profile?.tier||{id:'bronze',name:'브론즈',color:'#b87333'},tierName=document.getElementById('pvpMyTier'),tierBadge=document.getElementById('pvpMyTierBadge'),score=document.getElementById('pvpMyScore'),seasonTime=document.getElementById('pvpSeasonTime');
    if(tierName)tierName.textContent=tier.name||'브론즈';if(tierBadge)tierBadge.innerHTML=tierEmblem(tier,'small');if(score)score.textContent=`시즌 ${Number(d.profile?.season_score||0).toLocaleString()}점`;if(seasonTime)seasonTime.textContent=d.settings?.endsAt?`${formatKstDateTime(d.settings.endsAt)} KST 종료`:'상시 시즌';
    startPvpEnergyTimer();document.querySelectorAll('[data-pvp]').forEach(button=>{button.disabled=false;button.onclick=()=>{if(pvpState.saving)return;const next=button.dataset.pvp;if(pvpState.tab==='deck'&&next!=='deck'&&pvpDeckHasUnsavedChanges()){if(!confirm('저장하지 않은 편성이 있습니다. 변경사항을 버리고 다른 랭크전 메뉴로 이동할까요?'))return;const selected=Math.max(1,Math.min(3,Number(pvpState.selectedPreset||1)));pvpState.deck=[...(pvpState.presets?.[selected]||[])];pvpState.magicDraft=[...(pvpState.magicPresets?.[selected]||[0,0,0,0,0])]}if(next==='match'){pvpState.selectedPreset=pvpState.activePreset;pvpState.deck=[...(pvpState.presets?.[pvpState.activePreset]||[])];pvpState.magicDraft=[...(pvpState.magicPresets?.[pvpState.activePreset]||[0,0,0,0,0])]}pvpState.tab=next;syncPvpTabSelection(next);renderPvpTab()}});syncPvpTabSelection(pvpState.tab);renderPvpTab();
  }catch(error){if(content)content.textContent=error.message}
}
function rankedSeasonRewardHtml(profile,config){
  const tier=profile.highestTier||profile.tier,tiers=[...(config.tiers||[]),...(config.challengerTier?[config.challengerTier]:[])],rankRewards=config.rankRewards||[],automatic=config.automaticSeasons!==false;
  const tierReward=`◈ ${Number(tier.rewardCoin||0).toLocaleString()} · 조각 ${Number(tier.rewardShards||0).toLocaleString()}${tier.rewardRankedCoins?` · 랭크전 코인 ${Number(tier.rewardRankedCoins).toLocaleString()}개`:""}`;
  const titleReward=tier.id==='challenger'?'챌린저★★★★':tier.id==='grandmaster'?'승부사':tier.id==='master'?'결투가':'-';
  return `<div class="pvp-section-head"><div><p class="eyebrow">SEASON REWARD</p><h2>시즌 보상</h2></div></div>
    <div class="pvp-reward-current"><span>현재 예상 티어 보상</span><b>${escapeHtml(tier.name)}</b><strong>${tierReward}</strong>${automatic?`<small>예상 기간제 칭호 · ${titleReward}</small>`:`<button class="btn" id="claimPvpReward" ${config.tierRewardsEnabled===false?'disabled':''}>티어 보상 받기</button>`}</div>
    <div class="ranked-title-reward ranked-title-reward-wide"><span><b>시즌 최종 1~20위</b> <span class="challenger-title-preview"><span class="challenger-title-name">챌린저</span><span class="challenger-title-stars">★★★★</span></span></span><span><b>그랜드마스터 달성</b> 승부사</span><span><b>마스터 달성</b> 결투가</span><small>챌린저는 최종 순위 기준, 나머지는 시즌 최고 달성 티어 기준 · 다음 시즌 정산까지 활성. 챌린저 보상은 일반 티어 보상을 대체하며 최종 랭킹 보상은 별도로 합산됩니다.</small></div>
    <div class="pvp-tier-rewards">${tiers.map(item=>`<div class="${item.id==='challenger'?'challenger-reward-row':''}"><span>${escapeHtml(item.name)}</span><b>${item.id==='challenger'?'시즌 최종 1~20위':`${Number(item.min).toLocaleString()}점+`}</b><strong>◈ ${Number(item.rewardCoin||0).toLocaleString()} · 조각 ${Number(item.rewardShards||0).toLocaleString()}${item.rewardRankedCoins?`<br>랭크전 코인 ${Number(item.rewardRankedCoins).toLocaleString()}개`:""}</strong></div>`).join('')}</div>
    <div class="pvp-section-head pvp-rank-reward-head"><div><p class="eyebrow">FINAL RANK REWARD</p><h2>최종 랭킹 보상</h2></div></div>
    <div class="pvp-tier-rewards">${rankRewards.map(item=>`<div><span>${item.from===item.to?`${item.from}위`:`${item.from}~${item.to}위`}</span><b>시즌 종료 기준</b><strong>◈ ${Number(item.rewardCoin||0).toLocaleString()} · 조각 ${Number(item.rewardShards||0).toLocaleString()}</strong></div>`).join('')||'<div class="empty-recent">등록된 랭킹 보상이 없습니다.</div>'}</div>
    ${automatic?'<div class="pvp-final-reward-wait"><b>5일마다 자동 정산</b><span>일반 코인·카드조각은 메시지함으로, 랭크전 코인은 상점 잔액으로 자동 지급됩니다. 다음 시즌은 자동 시작됩니다.</span></div>':''}`;
}
async function renderPvpTab(){const box=document.getElementById('pvpContent');if(!box)return;syncPvpTabSelection(pvpState.tab);box.innerHTML='<div class="empty-recent">불러오는 중...</div>';try{if(pvpState.tab==='match'){box.innerHTML=rankedLiveMatchHtml();document.getElementById('rankedMatchStart').onclick=startRankedMatch;window.CNineRankedSeries?.bind();const shortcut=document.getElementById('rankedDeckShortcut');if(shortcut)shortcut.onclick=()=>{pvpState.tab='deck';syncPvpTabSelection('deck');renderPvpTab()};renderPvpEnergy();}
else if(pvpState.tab==='deck'){await loadPvpPresets();await loadPvpMagicCards();renderPvpDeckTab(box);}
else if(pvpState.tab==='history'){const d=await apiRequest('pvp/history');box.innerHTML=`<div class="pvp-section-head"><div><p class="eyebrow">BATTLE HISTORY</p><h2>전투 기록</h2></div></div><div class="pvp-history">${d.history.map(h=>`<div class="pvp-history-row ${h.result.toLowerCase()}"><b>${h.result==='WIN'?'승리':'패배'}</b><span class="public-name-stack">${publicTitleBadgeHtml(h.opponentTitle)}<b>${playerIdentityHtml(h.opponent,Number(h.attacker_id)===Number(loadUser()?.serverUserId)?h.defender_id:h.attacker_id)}</b><small>${h.direction==='ATTACK'?'내가 도전':'상대가 도전'} · ${formatKstDateTime(h.created_at)} KST</small></span><strong>${h.result==='WIN'?'+':'-'}${h.score_change}</strong></div>`).join('')||'<div class="empty-recent">아직 전투 기록이 없습니다.</div>'}</div>`;}
else if(pvpState.tab==='ranking'){const d=await apiRequest('pvp/ranking');box.innerHTML=`<div class="pvp-section-head"><div><p class="eyebrow">SEASON RANKING</p><h2>${escapeHtml(d.settings.seasonName)} 랭킹</h2></div></div>${pvpTierGuideHtml(d.settings?.tiers||[],d.me?.tier,d.settings?.challengerTier)}${d.me?`<div class="pvp-my-rank">${tierEmblem(d.me.tier,'rank')}<span>내 순위 <b>${d.me.rank}위</b><small>${escapeHtml(d.me.tier.name)} · ${Number(d.me.season_score).toLocaleString()}점</small></span></div>`:''}<div class="pvp-ranking">${d.ranking.map(r=>`<div class="pvp-rank-row"><b>${r.rank}</b>${tierEmblem(r.tier,'rank')}<span class="public-name-stack">${publicTitleBadgeHtml(r.title)}<b>${playerIdentityHtml(r.nickname,r.user_id||r.id)}</b><small>${escapeHtml(r.tier.name)} · ${r.wins}승 ${r.losses}패</small></span><strong>${Number(r.season_score).toLocaleString()}</strong></div>`).join('')}</div>`;}
else{if(pvpState.config.automaticSeasons!==false){box.innerHTML=rankedSeasonRewardHtml(pvpState.profile,pvpState.config);return}const t=pvpState.profile.tier,tiers=[...(pvpState.config.tiers||[]),...(pvpState.config.challengerTier?[pvpState.config.challengerTier]:[])],rankRewards=pvpState.config.rankRewards||[],endAt=pvpState.config.endsAt?Date.parse(`${String(pvpState.config.endsAt).replace(' ','T')}Z`):0,seasonEnded=Boolean(endAt&&Number.isFinite(endAt)&&Date.now()>=endAt);box.innerHTML=`<div class="pvp-section-head"><div><p class="eyebrow">SEASON REWARD</p><h2>시즌 보상</h2></div></div><div class="pvp-reward-current"><span>현재 예상 티어 보상</span><b>${escapeHtml(t.name)}</b><strong>◈ ${Number(t.rewardCoin||0).toLocaleString()} · 조각 ${Number(t.rewardShards||0).toLocaleString()}</strong><button class="btn" id="claimPvpReward" ${pvpState.config.tierRewardsEnabled===false?'disabled':''}>티어 보상 받기</button></div><div class="pvp-tier-rewards">${tiers.map(x=>`<div><span>${escapeHtml(x.name)}</span><b>${x.id==='challenger'?'시즌 최종 1~20위':`${Number(x.min).toLocaleString()}점+`}</b><strong>◈ ${Number(x.rewardCoin||0).toLocaleString()} · 조각 ${Number(x.rewardShards||0).toLocaleString()}</strong></div>`).join('')}</div><div class="pvp-section-head pvp-rank-reward-head"><div><p class="eyebrow">FINAL RANK REWARD</p><h2>최종 랭킹 보상</h2></div></div><div class="pvp-tier-rewards">${rankRewards.map(x=>`<div><span>${x.from===x.to?`${x.from}위`:`${x.from}~${x.to}위`}</span><b>시즌 종료 기준</b><strong>◈ ${Number(x.rewardCoin||0).toLocaleString()} · 조각 ${Number(x.rewardShards||0).toLocaleString()}</strong></div>`).join('')||'<div class="empty-recent">등록된 랭킹 보상이 없습니다.</div>'}</div>${seasonEnded?`<div class="pvp-final-reward-ready"><span>시즌이 종료되었습니다. 확정된 최종 순위 보상은 계정당 1회만 받을 수 있습니다.</span><button class="btn pvp-rank-claim" id="claimPvpRankReward" ${pvpState.config.rankRewardsEnabled===false?'disabled':''}>최종 랭킹 보상 받기</button></div>`:`<div class="pvp-final-reward-wait"><b>시즌 종료 후 지급</b><span>최종 랭킹 보상은 시즌 종료 시점의 확정 순위를 기준으로 1회 수령할 수 있습니다.</span></div>`}`;document.getElementById('claimPvpReward').onclick=claimPvpReward;const rankClaim=document.getElementById('claimPvpRankReward');if(rankClaim)rankClaim.onclick=claimPvpRankReward;}}catch(e){box.innerHTML=`<div class="empty-recent">${escapeHtml(e.message)}</div>`}}
async function rerenderPvpDeckPreserveScroll(){const picker=document.getElementById('pvpCardPicker'),pickerTop=picker?.scrollTop||0,pageTop=window.scrollY;await renderPvpTab();requestAnimationFrame(()=>{const next=document.getElementById('pvpCardPicker');if(next)next.scrollTop=pickerTop;window.scrollTo({top:pageTop,left:0,behavior:'auto'})})}
function pvpFormationLabel(index){const front=normalizeDeckRules({...pvpState.deckRules,scope:'PVP'}).formation.front;return index<front?`전열 ${index+1}`:`후열 ${index-front+1}`}
function pvpCardIsHealer(card){const dominant=uniqueAbilityDominant(card),raw=String(card?.powerType??card?.power_type??'').trim().toUpperCase();return dominant?.key==='hp'||raw==='HP'||raw==='HEALTH'||raw==='LIFE'}
function pvpHealerPenaltyState(){const selected=pvpState.deck.map(id=>cards.find(card=>String(card.id)===String(id))).filter(Boolean),count=selected.filter(pvpCardIsHealer).length,rules=normalizeDeckRules({...pvpState.deckRules,scope:'PVP'}),reduction=Number(rules.healerPenalties?.[Math.min(5,count)]||0);return {count,reduction,rules}}
function renderPvpHealerPenalty(){const box=document.getElementById('pvpHealerPenalty');if(!box)return;const state=pvpHealerPenaltyState(),penalties=state.rules.healerPenalties;box.className=`pvp-healer-penalty ${state.reduction?'active':''}`;box.innerHTML=`<b>힐러 ${state.count}장</b><span>${state.reduction?`PVE·PVP 회복량 ${state.reduction}% 감소 적용`:'힐러 2장부터 PVE·PVP 회복 대폭 감소 및 HP형 불굴의 생존 비활성'}</span><small>2장 -${Number(penalties[2]||0)}% · 3장 -${Number(penalties[3]||0)}% · 4장 -${Number(penalties[4]||0)}% · 5장 -${Number(penalties[5]||0)}% · 2장 이상 HP형 불굴의 생존 비활성</small>`}
function renderPvpDeckSlots(){const el=document.getElementById('pvpDeckSlots');if(!el)return;const rules=normalizeDeckRules({...pvpState.deckRules,scope:'PVP'}),front=rules.formation.front;el.innerHTML=Array.from({length:rules.deckSize},(_,i)=>{const c=cards.find(x=>String(x.id)===String(pvpState.deck[i])),position=pvpFormationLabel(i),row=i<front?'front':'back',slot=String(i+1).padStart(2,'0');return c?`<button type="button" class="pvp-deck-slot filled ${row}" data-pvp-remove="${c.id}" aria-label="${position} ${escapeHtml(c.title||c.member||'카드')} 편성 해제" ${pvpState.saving?'disabled':''}><span class="pvp-position-badge"><b>${slot}</b>${position}</span>${pvpCardMini(c,loadUser())}<span class="pvp-remove-hint">카드 제거</span></button>`:`<div class="pvp-deck-slot empty ${row} ${pvpState.deckEditSlot===i?'is-edit-target':''}" data-pvp-empty="${i}" role="button" tabindex="0" aria-label="${position}에 카드 편성"><span class="pvp-position-badge"><b>${slot}</b>${position}</span><div class="pvp-empty-slot"><span>+</span><b>빈 슬롯</b><small>${pvpState.deckEditSlot===i?'이 자리에 카드 선택':'보유 카드에서 선택'}</small></div></div>`}).join('');el.querySelectorAll('[data-pvp-remove]').forEach(button=>button.onclick=async()=>{if(pvpState.saving)return;clearDeckSlot(pvpState,button.dataset.pvpRemove);await rerenderPvpDeckPreserveScroll()});el.querySelectorAll('[data-pvp-empty]').forEach(button=>{const select=()=>{if(pvpState.saving)return;selectEmptyDeckSlot(pvpState,Number(button.dataset.pvpEmpty));renderPvpDeckSlots()};button.onclick=select;button.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();select()}}});renderPvpHealerPenalty()}
async function loadPvpPresets(){if(pvpState.presetsLoaded)return;const d=await apiRequest('pvp/config',{}, {ttl:0});pvpState.deckRules=normalizeDeckRules(d.deckRules||pvpState.deckRules);pvpState.presets=d.presets||{1:d.deck||[],2:[],3:[]};pvpState.activePreset=Math.max(1,Math.min(3,Number(d.activePreset||1)));pvpState.selectedPreset=pvpState.activePreset;pvpState.deck=[...(pvpState.presets[pvpState.activePreset]||d.deck||[])];pvpState.presetsLoaded=true;hydratePvpMagicPresets(d)}
async function savePvpDeck(){
  if(pvpState.saving)return;const rules=normalizeDeckRules({...pvpState.deckRules,scope:'PVP'});
  if(deckCardCount(pvpState.deck)!==rules.deckSize)return showPvpDeckNotice(`보유 카드 ${rules.deckSize}장을 선택하세요.`,true);
  const violation=deckGradeLimitViolation(pvpState.deck,rules);if(violation)return showPvpDeckNotice(violation.minimum?PVP_MINIMUM_GRADE_MESSAGE:`${deckGradeRuleLabel(violation.grade)} 카드는 랭크전 덱에 최대 ${violation.limit}장까지만 편성할 수 있습니다.`,true);
  const presetNo=Math.max(1,Math.min(3,Number(pvpState.selectedPreset||1))),snapshot=[...pvpState.deck],magicSnapshot=[...(pvpState.magicDraft||[0,0,0,0,0])];pvpState.saving=true;await rerenderPvpDeckPreserveScroll();
  try{
    const saved=await apiRequest('pvp/deck',{method:'POST',body:JSON.stringify({cardIds:snapshot,presetNo,magicCardIds:magicSnapshot})});pvpState.presets[presetNo]=snapshot;pvpState.magicPresets={...pvpState.magicPresets,[presetNo]:[...(saved.magicCardIds||magicSnapshot)]};pvpState.magicDraft=[...pvpState.magicPresets[presetNo]];pvpState.activePreset=presetNo;pvpState.deck=[...snapshot];pvpState.saving=false;clearApiCache('pvp/config');clearApiCache('magic/status');await rerenderPvpDeckPreserveScroll();
    showPvpDeckNotice(presetNo===1?'프리셋 1의 덱·마법카드를 저장하고 방어·공격에 적용했습니다.':`프리셋 ${presetNo}의 덱·마법카드를 저장하고 공격에 적용했습니다. 방어는 1번을 유지합니다.`);
  }catch(error){pvpState.saving=false;await rerenderPvpDeckPreserveScroll();showPvpDeckNotice(error.message||'랭크전 덱을 저장하지 못했습니다.',true)}
}
function pvpResultSafeNumber(value,fallback=0){const number=Number(value);return Number.isFinite(number)?number:fallback}
function buildPvpV2ResultHtml(d,myWin,attackerPower,defenderPower,pvpV2Detail=''){
  if(window.ProjectVBattleV3Live?.resultHtml){const report=window.ProjectVBattleV3Live.resultHtml({data:d,mode:'PVP',win:myWin,playerPower:attackerPower,opponentPower:defenderPower});return window.CNineRankedSeries?.decorateResult(report,d.rankedSeries)||report;}
  const scoreChange=pvpResultSafeNumber(d?.scoreChange,0),coinReward=Math.max(0,pvpResultSafeNumber(d?.coinReward,0)),magicReward=Math.max(0,pvpResultSafeNumber(d?.magicReward?.amount,0));
  const multiplier=Number(d?.scoreAdjustment?.multiplier),adjustmentLabel=String(d?.scoreAdjustment?.label||'').trim();
  const adjustmentHtml=adjustmentLabel&&Number.isFinite(multiplier)?`<div class="pvp-result-adjustment"><span>${escapeHtml(adjustmentLabel)}</span><b>${multiplier>0?'+':''}${multiplier.toLocaleString(undefined,{maximumFractionDigits:1})}%</b></div>`:'';
  const reason=String(d?.battleV2?.result?.reason||'');
  const actions=pvpResultSafeNumber(d?.battleV2?.result?.actions,0);
  const finalA=Array.isArray(d?.battleV2?.result?.final?.A)?d.battleV2.result.final.A:[],finalB=Array.isArray(d?.battleV2?.result?.final?.B)?d.battleV2.result.final.B:[];
  const aliveCount=list=>list.filter(card=>Number(card?.hp||0)>0).length;
  const hpPercent=list=>{const current=list.reduce((sum,card)=>sum+Math.max(0,Number(card?.hp||0))+Math.max(0,Number(card?.shield||0)),0),maximum=list.reduce((sum,card)=>sum+Math.max(0,Number(card?.maxHp||0))+Math.max(0,Number(card?.maxShield||0)),0);return maximum>0?current/maximum*100:0};
  const aliveA=aliveCount(finalA),aliveB=aliveCount(finalB),hpA=hpPercent(finalA),hpB=hpPercent(finalB);
  const reasonLabel={ELIMINATION:'전멸 승부',SURVIVOR_COUNT:'생존 수 판정',HP_RATIO_TIEBREAK:'잔여 HP 판정',POWER_TIEBREAK:'전투력 판정',ACTION_LIMIT:'행동 제한',TIME_LIMIT:'시간 제한'}[reason]||'';
  const judged=`${actions>0?`<span>${actions.toLocaleString()} ACTIONS</span>`:''}${reasonLabel?`<span>${reasonLabel}</span>`:''}${finalA.length&&finalB.length?`<span>생존 ${aliveA}:${aliveB}</span><span>HP ${hpA.toFixed(1)}%:${hpB.toFixed(1)}%</span>`:''}`;
  return `<div class="pvp-v2-result ${myWin?'is-win':'is-loss'}">
    <div class="pvp-result-glow" aria-hidden="true"></div>
    <div class="pvp-result-kicker">REVERSE CALL · PVP RESULT</div>
    <strong class="pvp-result-title">${myWin?'VICTORY':'DEFEAT'}</strong>
    <div class="pvp-result-power"><b>${pvpResultSafeNumber(attackerPower,0).toLocaleString()}</b><i>VS</i><b>${pvpResultSafeNumber(defenderPower,0).toLocaleString()}</b></div>
    <div class="pvp-result-meta"><span>PROJECT V V3 · PIXIJS</span>${judged}</div>
    <div class="pvp-result-rewards">
      <div class="pvp-result-reward"><small>SEASON SCORE</small><b>${scoreChange>0?'+':''}${scoreChange.toLocaleString()}</b></div>
      <div class="pvp-result-reward"><small>PVP COIN</small><b>+${coinReward.toLocaleString()}</b></div>
      ${magicReward>0?`<div class="pvp-result-reward"><small>MAGIC CRYSTAL</small><b>✦ +${magicReward.toLocaleString()}</b></div>`:''}
    </div>
    ${window.CNineRankedSeries?.summary(d.rankedSeries)||''}${adjustmentHtml}
    <button type="button" class="btn pvp-result-confirm" id="pvpResultConfirm">랭크전 화면으로 돌아가기</button>
    <em class="pvp-result-tap">화면을 눌러도 돌아갑니다</em>
  </div>`;
}

async function fightPvpV2Live({id,target,mine,pvpPreviewPower,matchToken}){
  const modal=document.getElementById('modal'),user=loadUser();
  const earlyLive=prepareImmediateBattleV3Entry({modal,mode:'PVP',playerName:user?.nickname||'MY PVP TEAM',opponentName:target?.nickname||'OPPONENT'});
  let stage=earlyLive?.stage||null,phase=earlyLive?.phase||null,msg=earlyLive?.msg||null;
  const close=()=>{modal.__battleV2Renderer?.destroy?.();modal.__battleV2Renderer=null;modal.onclick=null;modal.className='modal';modal.innerHTML='';pvpState.tab='match';renderShell('pvp');ACCOUNT_SYNC_PENDING.add('wallet');ACCOUNT_SYNC_PENDING.add('pvp');scheduleAccountSync()};
  try{
    if(phase)phase.textContent='전투 계산';
    const recovery=window.CNinePvpRecovery||(await import('/js/pvp-request-recovery-v1.mjs')).createPvpReceiptStore(sessionStorage);
    const d=await recovery.execute(Number(user?.serverUserId),{matchToken,opponentId:id},apiRequest);
    const receiptEpoch=PLAYER_STATE_MUTATION_EPOCH;
    if(d?.replayed){
      const saved=loadUser();if(saved){if(d.coinAfter!=null)saved.coin=Number(d.coinAfter);if(d.magicCrystalsAfter!=null)saved.magicCrystals=Number(d.magicCrystalsAfter);saveUser(saved);}
      modal.__battleV2Renderer?.destroy?.();modal.__battleV2Renderer=null;modal.className='modal show';
      modal.innerHTML=`<section class="ranked-receipt-result" role="dialog" aria-modal="true" aria-label="처리된 경기 결과"><small>경기 처리 완료</small><h2>${d.result==='WIN'?'승리':'패배'}</h2><p>이미 반영된 경기 결과입니다.</p>${window.CNineRankedSeries?.summary(d.rankedSeries)||''}<strong>시즌 ${Number(d.scoreAfter).toLocaleString()}점</strong><span>이번 경기 ${Number(d.scoreChange)>0?'+':''}${Number(d.scoreChange)}점 · ${Number(d.coinReward||0).toLocaleString()}코인</span><button class="btn" id="pvpReceiptClose">랭크전으로 돌아가기</button></section>`;
      document.getElementById('pvpReceiptClose').onclick=close;document.getElementById('pvpReceiptClose').focus();return;
    }
    if(!d?.battleV2)throw new Error('PROJECT V V3 전투 응답을 받지 못했습니다. CMS 전투엔진 설정을 확인해주세요.');
    d.opponent=d.opponent||target?.nickname||'OPPONENT';
    pvpState.myTitle=d.attackerTitle||pvpState.myTitle;if(target)target.title=d.defenderTitle||target.title;
    const myWin=d.result==='WIN';
    const live=await window.CNineRankedSeries.play({modal,data:d,onView:view=>{stage=view.stage;phase=view.phase;msg=view.msg;},playerName:user?.nickname||'MY PVP TEAM',opponentName:target?.nickname||'OPPONENT'});
    stage=live.stage;phase=live.phase;msg=live.msg;
    await battleSleep(Math.max(24,Math.round(620/1.3)));
    stage.classList.add(myWin?'battle-win-v863':'battle-lose-v863');phase.textContent=myWin?'PVP VICTORY':'PVP DEFEAT';battleSfx(myWin?'victory':'defeat');
    if(d.equipmentReward&&window.showEquipmentDropReward){try{await window.showEquipmentDropReward(d.equipmentReward)}catch(equipmentFxError){console.warn('장비 획득 연출을 표시하지 못했습니다.',equipmentFxError)}}
    if(d.unifiedDrop?.rewards?.length&&window.showUnifiedDropAcquisition){try{await window.showUnifiedDropAcquisition(d.unifiedDrop)}catch(dropFxError){console.warn('통합 드랍 획득 연출을 표시하지 못했습니다.',dropFxError)}}
    const judged=['ACTION_LIMIT','TIME_LIMIT','SURVIVOR_COUNT','HP_RATIO_TIEBREAK','POWER_TIEBREAK'].includes(String(d.battleV2?.result?.reason||''));
    const pvpV2Detail=` · PROJECT V V3${judged?` · ${Number(d.battleV2?.result?.actions||0)}행동 판정`:''}`;
    msg.innerHTML=buildPvpV2ResultHtml(d,myWin,d.attackerPower||pvpPreviewPower,d.defenderPower||0,pvpV2Detail);
    msg.classList.add('is-visible');
    pvpState.profile.season_score=d.scoreAfter;const savedPvpUser=loadUser();if(savedPvpUser&&receiptEpoch===PLAYER_STATE_MUTATION_EPOCH){if(d.coinAfter!=null)savedPvpUser.coin=Number(d.coinAfter);if(d.magicCrystalsAfter!=null)savedPvpUser.magicCrystals=Number(d.magicCrystalsAfter);saveUser(savedPvpUser)}
    pvpState.energy=d.energy||pvpState.energy;pvpState.serverOffset=Date.parse(d.serverNow||new Date().toISOString())-Date.now();
    modal.onclick=e=>{if(!e.target.closest('.v3-battle-report'))close()};const confirmBtn=document.getElementById('pvpResultConfirm');if(confirmBtn){confirmBtn.onclick=e=>{e.stopPropagation();close()};confirmBtn.focus({preventScroll:true})}
  }catch(e){
    if(e.energy)pvpState.energy=e.energy;
    if(msg)Object.assign(msg.style,{top:'40%',bottom:'auto'});
    const failedStatus=stage?.querySelector('.battle-v3-status');if(failedStatus)failedStatus.hidden=true;
    if(phase&&msg){phase.textContent='RANKED ERROR';msg.innerHTML=`<strong>ERROR</strong><span>${escapeHtml(e.message)}</span><button type="button" class="btn pvp-result-confirm" id="pvpErrorConfirm">랭크전 화면으로 돌아가기</button>`;msg.classList.add('is-visible');stage?.classList.add('is-result-visible');modal.classList.remove('battle-v3-preparing');modal.querySelectorAll('.battle-v3-loader').forEach(el=>el.remove());modal.onclick=close;const b=document.getElementById('pvpErrorConfirm');if(b)b.onclick=event=>{event.stopPropagation();close()}}
    else{modal.className='modal';modal.innerHTML='';alert(e.message||'랭크전 전투를 시작하지 못했습니다.');pvpState.tab='match';renderShell('pvp')}
  }
}

async function startRankedMatch(){
  if(pvpState.matching)return;
  const recovery=window.CNinePvpRecovery||(await import('/js/pvp-request-recovery-v1.mjs')).createPvpReceiptStore(sessionStorage),pending=recovery.read(loadUser()?.serverUserId);
  if(pvpState.matching)return;
  if(pending){pvpState.matching=true;try{await ensureFeatureResources('battleV2');await fightPvpV2Live({id:pending.opponentId,target:{nickname:'이전 경기 상대'},mine:[],pvpPreviewPower:0,matchToken:pending.matchToken});}finally{pvpState.matching=false;}return;}
  if(window.CNineRankedSeries&&!window.CNineRankedSeries.ready())return alert(`서로 다른 용병 ${pvpState.rankedSeries?.rosterSize||3}종을 편성하고 저장하세요.`);
  if(pvpState.energy&&!pvpState.energy.unlimited&&pvpState.energy.energy<pvpState.energy.costPerBattle)return alert(`랭크전 횟수가 부족합니다. ${pvpRechargeIntervalText(pvpState.energy.rechargeMinutes)}마다 1회 충전됩니다.`);
  const button=document.getElementById('rankedMatchStart'),consoleEl=document.querySelector('.ranked-match-v1907');pvpState.matching=true;if(consoleEl){consoleEl.classList.add('is-searching');consoleEl.setAttribute('aria-busy','true')}if(button){button.disabled=true;rankedMatchButtonLabel(button,'상대 탐색 중...')}
  try{
    const resources=pvpState.battleEngine?.active?settled(ensureFeatureResources('battleV2')):null;
    const matched=await apiRequest('pvp/match',{method:'POST',body:JSON.stringify({requestId:globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random()}`})});
    pvpState.opponents=[matched.opponent];
    await window.CNineRankedSeries?.preview(matched);
    if(resources){const result=await resources;if(!result.ok)throw result.error;}
    await fightPvp(Number(matched.opponent.id),matched.token);
  }catch(error){alert(error.message);if(error.code==='PVP_SEASON_SETTLING')setTimeout(()=>loadPvpView(),Number(error.retryAfterMs||1500))}finally{pvpState.matching=false;if(consoleEl&&document.body.contains(consoleEl)){consoleEl.classList.remove('is-searching');consoleEl.setAttribute('aria-busy','false')}renderPvpEnergy();if(pvpState.tab==='match')window.CNineRankedSeries?.bind();}
}
async function fightPvp(id,matchToken){
  if(pvpState.energy&&!pvpState.energy.unlimited&&pvpState.energy.energy<pvpState.energy.costPerBattle)return alert(`랭크전 횟수가 부족합니다. ${pvpRechargeIntervalText(pvpState.energy.rechargeMinutes)}마다 1회 충전됩니다.`);
  const target=pvpState.opponents.find(o=>Number(o.id)===Number(id));
  const pvpIntroSpeed=pvpState.battleEngine?.active?1.3:1,pvpPause=ms=>battleSleep(Math.max(24,Math.round(Number(ms||0)/pvpIntroSpeed)));
  let mine=pvpState.deck.map(cid=>cards.find(c=>c.id===cid)).filter(Boolean);
  if(mine.length!==5)return alert('먼저 랭크전 덱 5장을 저장하세요.');
  const pvpPreviewCardPower=mine.reduce((sum,card)=>sum+battleCardPower(card,loadUser(),pvpState.config||battleState.config),0),pvpPreviewPower=pvpPreviewCardPower+Number(pvpState.characterBonus?.pvp||0);
  if(pvpState.battleEngine?.active){
    await ensureFeatureResources('battleV2');
    if(!FEATURE_RESOURCE_MANIFEST.battleV2.ready())throw new Error('랭크전 전투엔진 리소스를 불러오지 못했습니다. 다시 시도해주세요.');
    return fightPvpV2Live({id,target,mine,pvpPreviewPower,matchToken});
  }
  const normalizeBattleCard=x=>({...x,id:String(x?.id||x?.card_id||''),title:x?.title||x?.card_title||'상대 카드',name:x?.name||'',grade:String(x?.rarity||x?.grade||'C').toUpperCase(),rarity:String(x?.rarity||x?.grade||'C').toUpperCase(),image:x?.image||x?.image_url||'',image_url:x?.image_url||x?.image||'',focusX:Number(x?.focusX??x?.focus_x??50),focusY:Number(x?.focusY??x?.focus_y??50),powerType:x?.powerType||x?.power_type||'',breakthroughLevel:Number(x?.breakthroughLevel??x?.breakthrough_level??0),uniqueAbility:x?.uniqueAbility||null});
  const modal=document.getElementById('modal');modal.className='modal show battle-modal pvp-battle-modal';
  modal.innerHTML=`<div class="modal-panel battle-stage pvp-battle-stage intro"><div class="battle-backdrop"></div><div class="battle-fx-layer"></div><div class="battle-topline"><span>REVERSE CALL RANKED</span><b id="battlePhase">MATCH FOUND</b></div><div class="battle-hud"><div class="battle-hp battle-hp-team"><div class="battle-hp-head"><b>${publicTitleBadgeHtml(pvpState.myTitle)}MY RANKED DECK</b><span data-hp-text="team">100 / 100 · 100%</span></div><div class="battle-hp-track"><u data-hp-trail="team"></u><i data-hp-fill="team"></i><em>K.O.</em></div><small>편성 전투력 ${pvpPreviewPower.toLocaleString()} · 시즌 ${Number(pvpState.profile?.season_score||0).toLocaleString()}점</small></div><div class="battle-hp battle-hp-enemy"><div class="battle-hp-head"><b>${publicTitleBadgeHtml(target?.title)}${escapeHtml(target?.nickname||'OPPONENT')}</b><span data-hp-text="enemy">100 / 100 · 100%</span></div><div class="battle-hp-track"><u data-hp-trail="enemy"></u><i data-hp-fill="enemy"></i><em>K.O.</em></div><small>시즌 ${Number(target?.season_score||0).toLocaleString()}점</small></div></div><div class="battle-arena pvp-arena"><div class="battle-side player-side"><div class="battle-team">${mine.map((c,i)=>battleFighterHtml(c,i)).join('')}</div><small>MY TEAM</small></div><div class="battle-center"><strong class="battle-vs-mark">VS</strong><span id="battleCountdown"></span></div><div class="battle-side enemy-side"><div id="pvpEnemyTeam" class="battle-team enemy-team pvp-enemy-loading">상대 덱 불러오는 중...</div><small>${publicTitleBadgeHtml(target?.title)}${escapeHtml(target?.nickname||'OPPONENT')}</small></div></div><div class="battle-impact"><i></i><i></i><i></i></div><div id="battleMessage" class="battle-message"><span>자동 배정된 상대와 랭크전 진행 중</span></div></div>`;
  const stage=modal.querySelector('.battle-stage'),phase=document.getElementById('battlePhase'),count=document.getElementById('battleCountdown'),msg=document.getElementById('battleMessage');ensureBattleSoundButton(stage);
  try{
    battleTone(90,.18,'sawtooth',.035);await pvpPause(450);stage.classList.add('cards-enter');phase.textContent='MY TEAM DEPLOY';await pvpPause(700);
    const fightPromise=apiRequest('pvp/fight',{method:'POST',body:JSON.stringify({requestId:globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random()}`,matchToken})});
    count.textContent='READY';await pvpPause(650);count.textContent='FIGHT';stage.classList.add('fight');battleTone(440,.18,'square',.075);
    const d=await fightPromise;count.textContent='';
    pvpState.myTitle=d.attackerTitle||pvpState.myTitle;if(target)target.title=d.defenderTitle||target.title;
    const myHudName=stage.querySelector('.battle-hp-team .battle-hp-head b'),enemyHudName=stage.querySelector('.battle-hp-enemy .battle-hp-head b'),enemySideName=stage.querySelector('.enemy-side>small');
    if(myHudName)myHudName.innerHTML=`${publicTitleBadgeHtml(pvpState.myTitle)}MY PVP DECK`;if(enemyHudName)enemyHudName.innerHTML=`${publicTitleBadgeHtml(target?.title)}${escapeHtml(target?.nickname||'OPPONENT')}`;if(enemySideName)enemySideName.innerHTML=`${publicTitleBadgeHtml(target?.title)}${escapeHtml(target?.nickname||'OPPONENT')}`;
    const serverMine=(d.attackerDeck||[]).map(normalizeBattleCard);if(serverMine.length===5){mine=serverMine;const myBox=stage.querySelector('.player-side .battle-team');if(myBox)myBox.innerHTML=mine.map((c,i)=>battleFighterHtml(c,i)).join('')}
    const enemyCards=(d.defenderDeck||[]).map(normalizeBattleCard),enemyBox=document.getElementById('pvpEnemyTeam');enemyBox.classList.remove('pvp-enemy-loading');enemyBox.innerHTML=enemyCards.map((c,i)=>battleFighterHtml(c,i,true)).join('');stage.classList.add('enemy-enter');phase.textContent='OPPONENT DEPLOY';await pvpPause(850);
    const pvpTeamPowerLabel=stage.querySelector('.battle-hp-team small');if(pvpTeamPowerLabel)pvpTeamPowerLabel.textContent=`전투력 ${Number(d.attackerPower||pvpPreviewPower).toLocaleString()} · 장비·칭호·차고 +${Number(d.attackerCharacterBonus?.pvp||0).toLocaleString()}`;
    const myWin=d.result==='WIN',useV2=Boolean(d.battleEngine?.active&&d.battleV2&&typeof window.playPvpBattleV2Live==='function');
    if(useV2){
      await window.playPvpBattleV2Live({stage,phase,msg,modal,data:d});
    }else{
      if(d.uniqueAbility?.attacker?.battleEffects?.events?.length){await playUniqueBattleEventSequence(stage,phase,msg,d.uniqueAbility.attacker,mine,false)}
      if(d.uniqueAbility?.defender?.battleEffects?.events?.length){await playUniqueBattleEventSequence(stage,phase,msg,d.uniqueAbility.defender,enemyCards,true)}
      let myHp=100,enemyHp=100,myHit=Math.max(12,Math.min(28,Math.round((Number(d.attackerPower)||1)/(Number(d.defenderPower)||1)*18))),enemyHit=Math.max(12,Math.min(28,Math.round((Number(d.defenderPower)||1)/(Number(d.attackerPower)||1)*18)));
      for(let i=0;i<5;i++){
        battleActivateCard(stage,i,mine[i]?.grade);phase.textContent=`${mine[i]?.grade||'CARD'} MEMBER STRIKE`;stage.classList.add('player-attack');await battleSleep(220);
        enemyHp=Math.max(myWin&&i<4?4:0,enemyHp-myHit);battleSetHp(stage,'enemy',enemyHp);battleBurst(stage,'74%','43%',gradeOrder[mine[i]?.grade]>=gradeOrder.UR?30:18);battleDamage(stage,`-${Math.max(100,Math.round((Number(d.defenderPower)||0)*myHit/100))}`,'enemy',gradeOrder[mine[i]?.grade]>=gradeOrder.UR);battleTriggerUniqueFx(stage,i,'defense',true);battleTone(190+i*25,.1,'square',.05);await battleSleep(520);stage.classList.remove('player-attack');
        if(i<enemyCards.length&&(enemyHp>0||!myWin)){
          phase.textContent=`${enemyCards[i]?.grade||'CARD'} COUNTER`;const ef=stage.querySelector(`[data-enemy-fighter="${i}"]`);if(ef)ef.classList.add('active-attacker');battleTriggerUniqueFx(stage,i,'attack',true);await battleSleep(180);
          myHp=Math.max(!myWin&&i<4?4:0,myHp-enemyHit);battleSetHp(stage,'team',myHp);battleBurst(stage,'27%','43%',gradeOrder[enemyCards[i]?.grade]>=gradeOrder.UR?30:18);battleDamage(stage,`-${Math.max(100,Math.round((Number(d.attackerPower)||0)*enemyHit/100))}`,'player',gradeOrder[enemyCards[i]?.grade]>=gradeOrder.UR);battleTriggerUniqueFx(stage,i,'defense',false);battleTone(78,.18,'sawtooth',.07);await battleSleep(560);if(ef)ef.classList.remove('active-attacker');
        }
      }
      stage.querySelectorAll('.battle-card-fighter').forEach(el=>el.classList.remove('active-attacker'));
      if(myWin){battleSetHp(stage,'enemy',0);battleBurst(stage,'74%','43%',56);battleDamage(stage,'FINISH!','enemy',true);battleTone(620,.32,'sawtooth',.09)}else{battleSetHp(stage,'team',0);battleBurst(stage,'26%','43%',50);battleDamage(stage,'K.O.','player',true);battleTone(48,.38,'square',.09)}
    }
    await pvpPause(950);stage.classList.add(myWin?'battle-win-v863':'battle-lose-v863');phase.textContent=myWin?'PVP VICTORY':'PVP DEFEAT';battleSfx(myWin?'victory':'defeat');
    if(d.equipmentReward&&window.showEquipmentDropReward){try{await window.showEquipmentDropReward(d.equipmentReward)}catch(equipmentFxError){console.warn('장비 획득 연출을 표시하지 못했습니다.',equipmentFxError)}}
    if(d.unifiedDrop?.rewards?.length&&window.showUnifiedDropAcquisition){try{await window.showUnifiedDropAcquisition(d.unifiedDrop)}catch(dropFxError){console.warn('통합 드랍 획득 연출을 표시하지 못했습니다.',dropFxError)}}
    const pvpV2Detail=useV2?` · PROJECT V V3${['ACTION_LIMIT','TIME_LIMIT','SURVIVOR_COUNT','HP_RATIO_TIEBREAK','POWER_TIEBREAK'].includes(String(d.battleV2?.result?.reason||''))?` · ${Number(d.battleV2?.result?.actions||0)}행동 판정`:''}`:'';
    msg.innerHTML=buildPvpV2ResultHtml(d,myWin,d.attackerPower,d.defenderPower,pvpV2Detail);
    pvpState.profile.season_score=d.scoreAfter;const savedPvpUser=loadUser();if(savedPvpUser){if(d.coinAfter!=null)savedPvpUser.coin=Number(d.coinAfter);if(d.magicCrystalsAfter!=null)savedPvpUser.magicCrystals=Number(d.magicCrystalsAfter);saveUser(savedPvpUser)}
    pvpState.energy=d.energy||pvpState.energy;pvpState.serverOffset=Date.parse(d.serverNow||new Date().toISOString())-Date.now();
    const exitPvpBattle=()=>{modal.__battleV2Renderer?.destroy?.();modal.__battleV2Renderer=null;modal.onclick=null;modal.className='modal';modal.innerHTML='';pvpState.tab='match';renderShell('pvp')};setTimeout(()=>{modal.onclick=()=>exitPvpBattle();const confirmBtn=document.getElementById('pvpResultConfirm');if(confirmBtn)confirmBtn.onclick=e=>{e.stopPropagation();exitPvpBattle()}},250);
  }catch(e){
    if(e.energy)pvpState.energy=e.energy;msg.innerHTML=`<span>${escapeHtml(e.message)}</span><button type="button" class="btn pvp-result-confirm" id="pvpErrorConfirm">랭크전 화면으로 돌아가기</button>`;const close=()=>{modal.__battleV2Renderer?.destroy?.();modal.__battleV2Renderer=null;modal.onclick=null;modal.className='modal';modal.innerHTML='';pvpState.tab='match';renderShell('pvp')};modal.onclick=close;const b=document.getElementById('pvpErrorConfirm');if(b)b.onclick=e=>{e.stopPropagation();close()}
  }
}

async function claimPvpReward(){try{const d=await apiRequest('pvp/reward/claim',{method:'POST'});saveUser(apiUserToLocal(d.user));alert(`${d.tier.name} 달성 보상으로 ${Number(d.rewardCoin||0).toLocaleString()}코인과 카드조각 ${Number(d.rewardShards||0).toLocaleString()}개를 받았습니다.`);renderShell('pvp')}catch(e){alert(e.message)}}
async function claimPvpRankReward(){try{const d=await apiRequest('pvp/rank-reward/claim',{method:'POST'});saveUser(apiUserToLocal(d.user));alert(`${d.rank}위 시즌 랭킹 보상으로 ${Number(d.rewardCoin||0).toLocaleString()}코인과 카드조각 ${Number(d.rewardShards||0).toLocaleString()}개를 받았습니다.`);renderShell('pvp')}catch(e){alert(e.message)}}

// V1103: 수동 전투는 전체화면 잠금을 유지하되, PVE 자동전투는 외부 iframe 바깥 스크롤 연결을 막지 않는다.
function syncBattleScreenLock(){
  const visibleModal=app.querySelector('#modal.show');
  const battleModal=visibleModal?.classList.contains('battle-modal')?visibleModal:null;
  const autoBattleOpen=Boolean(battleModal?.classList.contains('auto-battle-modal'));
  // V1110: 대장전의 경기 준비/실전 화면은 외부 iframe 바깥으로 스크롤할 수 있어야 한다.
  const captainScrollOpen=Boolean(visibleModal&&(visibleModal.classList.contains('captain-v3-battle-modal')||visibleModal.classList.contains('captain-v4-battle-modal')));
  const hardLock=Boolean(battleModal)&&!autoBattleOpen&&!captainScrollOpen;
  document.body.classList.toggle('battle-screen-open',hardLock);
  document.body.classList.toggle('auto-battle-screen-open',autoBattleOpen);
  document.documentElement.classList.toggle('auto-battle-screen-open',autoBattleOpen);
  document.body.classList.toggle('captain-battle-scroll-open',captainScrollOpen);
  document.documentElement.classList.toggle('captain-battle-scroll-open',captainScrollOpen);
}
const battleScreenObserver=new MutationObserver(records=>{
  // Combat particles, clocks and card classes do not change the modal's scroll
  // policy. Only the modal class or insertion/removal needs a fresh app search.
  const affected=records.some(record=>record.type==='attributes'
    ?record.target.id==='modal'
    :[...record.addedNodes,...record.removedNodes].some(node=>node.nodeType===1&&(node.id==='modal'||node.querySelector?.('#modal'))));
  if(affected)syncBattleScreenLock();
});
battleScreenObserver.observe(app,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
syncBattleScreenLock();

window.addEventListener('storage',event=>{if(event.key!==BURNING_EVENT_SYNC_KEY||document.hidden)return;void refreshBurningEventState({forceFresh:true,rerender:true}).finally(()=>scheduleBurningEventWatch())});
window.addEventListener('cnine:martial-changed',()=>{
  invalidateBattleViewConfig();clearApiCache('pvp/config');
  if(document.getElementById('battleEnergyCount'))void loadBattleEnergyOnly();
  if(document.getElementById('pvpEnergyCount'))void loadPvpEnergyOnly();
});
let foregroundRefreshTimer=null,foregroundRefreshBusy=false,foregroundRefreshQueued=false;
function setBackgroundActivityState(){document.documentElement.classList.toggle('app-backgrounded',document.hidden)}
function scheduleForegroundRefresh(){
  if(document.hidden||!loadUser())return;
  clearTimeout(foregroundRefreshTimer);
  foregroundRefreshTimer=setTimeout(async()=>{
    if(foregroundRefreshBusy){foregroundRefreshQueued=true;return}
    foregroundRefreshBusy=true;
    try{
      const tasks=[];
      if(API_MODE&&API_TOKEN)tasks.push(pollRuntimeCommand());
      tasks.push(refreshBurningEventState({forceFresh:true,rerender:true}));
      const raid=document.getElementById('pveRaidView'),raidHub=document.getElementById('pveRaidHubView');
      if(raid&&!raid.hidden&&!raidHub?.hidden)tasks.push(loadRaidView());
      await Promise.allSettled(tasks);
    }finally{
      foregroundRefreshBusy=false;
      scheduleBurningEventWatch();
      if(foregroundRefreshQueued){foregroundRefreshQueued=false;scheduleForegroundRefresh()}
    }
  },250);
}
window.addEventListener('focus',scheduleForegroundRefresh);
document.addEventListener('visibilitychange',()=>{
  setBackgroundActivityState();
  if(document.hidden){clearTimeout(foregroundRefreshTimer);stopRaidTimer();stopBurningEventWatch();stopBurningCountdownWatch();return}
  startBurningCountdownWatch();
  scheduleForegroundRefresh();
});
setBackgroundActivityState();
// V1830: 호송작전은 독립 모듈로 유지하되, 인증·캐시·V3 수명주기는 메인 앱의
// 단일 구현만 사용한다. 같은 기능을 복제해 세션/로딩 상태가 갈라지는 것을 막는다.
window.CNineEscortBridge=Object.freeze({
  apiRequest,loadUser,saveUser,apiUserToLocal,ensureFeatureResources,
  ensureBattleSoundButton,battleSfx,cardHtml,escapeHtml
});
// Core Protocol only coordinates the raid sub-tab and mechanic overlay. The
// legacy raid renderer remains owned by this file and is always the fallback.
window.CNineCoreRaidBridge=Object.freeze({
  apiRequest,loadUser,saveUser,apiUserToLocal,ensureFeatureResources,escapeHtml,
  activateLegacyRaid:()=>loadRaidView(),
  stopLegacyRaid:()=>{stopRaidTimer();if(raidState.statusController){raidState.statusController.abort();raidState.statusController=null}}
});
init();
// V1785: 첫 화면이 자리를 잡은 뒤 유휴 시간에 V3 전투 번들을 미리 받아둔다.
prefetchBattleBundleWhenIdle();

window.AccountRankBridge={loadUser,saveUser,apiRequest,loadBattleView,escapeHtml};

// PLAY DK owns SOOP consent. This UI stores only that the notice was shown.
let soopWatchConsentPromise=null;
async function openSoopWatchConsent(options={}){
  if(!API_MODE||!API_TOKEN||!loadUser()?.serverUserId)return false;
  const account=Number(loadUser().serverUserId),session=API_TOKEN;
  try{
    if(!soopWatchConsentPromise)soopWatchConsentPromise=import('/js/soop-watch-consent-v1.mjs?v=20261028-repeat-v1').then(({createSoopWatchConsent})=>window.SoopWatchConsent=createSoopWatchConsent({getUser:loadUser,getSession:()=>API_TOKEN,request:path=>apiRequest(path,{}, {ttl:0,microcache:false,timeoutMs:10000})})).catch(error=>{soopWatchConsentPromise=null;throw error;});
    const controller=await soopWatchConsentPromise;
    if(Number(loadUser()?.serverUserId)!==account||API_TOKEN!==session)return false;
    if(options.automatic&&!options.verificationResult&&document.querySelector('soop-adventure-lobby')?.shadowRoot?.querySelector('#guide-welcome[open],#guide-dialog[open]'))return false;
    return controller.open(options);
  }catch(error){if(!options.automatic)alert('시청시간 동의 안내를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');return false;}
}
