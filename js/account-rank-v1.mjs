import {POLICY,RANKS,rankForLevel,rankIconUrl,percent} from '../shared/account-ranks-v1.mjs?v=20261130-high-command-frame1';
import {jointAccountRequest as request} from './joint-account-transport.mjs';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const art=(r,size=96)=>rankIconUrl(r.code,size,(r.index??RANKS.find(x=>x.code===r.code)?.index)>=15&&matchMedia('(prefers-reduced-motion: reduce)').matches);
const fallbackBridge={loadUser:()=>{try{return JSON.parse(localStorage.getItem('cnine_card_user_v10')||'null');}catch{return null;}},saveUser:user=>{localStorage.setItem('cnine_card_user_v10',JSON.stringify(user));dispatchEvent(new Event('cnine:player-updated'));}};
const bridge=()=>window.AccountRankBridge||fallbackBridge;
if(![...document.querySelectorAll('link[rel=stylesheet]')].some(l=>l.href.includes('/css/account-rank-v1.css'))){const link=document.createElement('link');link.rel='stylesheet';link.href='/css/account-rank-v1.css?v=2123';document.head.append(link);}
let me=null,accountId=0,flight=null,lastRead=0,dialog=null,selected=null,presets=[],busy=false,returnFocus=null;
function current(){const user=bridge()?.loadUser();if(Number(user?.serverUserId)!==accountId){accountId=Number(user?.serverUserId)||0;me=null;lastRead=0;}return user?.accountRank||me;}
function badge(r){return r?`<img src="${art(r)}" alt="${esc(r.name)} 계급장" width="36" height="36"><span><b>Lv.${Number(r.level)} · ${esc(r.name)}</b><small>계급·혜택</small></span>`:'';}
function progressMarkup(r){
  const p=r?.progress;if(!p)return '<section class="ar-progress" aria-label="내 경험치">경험치를 확인하는 중입니다.</section>';
  const format=n=>Number(n||0).toLocaleString('ko-KR',{maximumFractionDigits:3}),ratio=Math.max(0,Math.min(100,Number(p.percent)||0));
  const text=p.maxed?'최고 레벨 달성':`${format(p.current)} / ${format(p.required)} EXP`;
  return `<section class="ar-progress" aria-label="내 경험치"><div><b>Lv.${Number(r.level)} · ${esc(r.name)}</b><span>${text}</span></div><div class="ar-progress-track" role="progressbar" aria-label="계정 경험치" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${ratio}" aria-valuetext="${text}"><span style="width:${ratio}%"></span></div><small>${p.maxed?'MAX LEVEL':`다음 레벨까지 ${format(Math.max(0,p.required-p.current))} EXP · ${format(ratio)}%`}</small></section>`;
}
function identityHtml(id){const r=current();return Number(id)===accountId&&r?`<span class="account-rank-inline" title="Lv.${Number(r.level)} ${esc(r.name)}"><img src="${art(r)}" alt="${esc(r.name)}" width="28" height="28"></span>`:'';}
async function refresh(){
  if(flight)return flight;if(!bridge()?.loadUser()?.serverUserId)return;
  const uid=Number(bridge().loadUser().serverUserId);lastRead=Date.now();
  flight=request('account-rank/status').then(data=>{
    const user=bridge()?.loadUser();if(Number(user?.serverUserId)!==uid)return;
    accountId=uid;me=data.accountRank;
    if(JSON.stringify(user.accountRank)!==JSON.stringify(me))bridge().saveUser({...user,accountRank:me});
    mount();if(dialog){if(dialog.dataset.level!==String(me.level))render();else dialog.querySelector('.ar-progress')?.replaceWith(progressElement(me));}
  }).catch(()=>{}).finally(()=>{flight=null;});return flight;
}
function progressElement(r){const template=document.createElement('template');template.innerHTML=progressMarkup(r);return template.content.firstElementChild;}
function mount(){
  const r=current();
  for(const host of document.querySelectorAll('.login-summary-row,.adventure-player-identity,.adventure-lobby-player')){
    if(!r)continue;
    let button=host.querySelector('[data-account-rank-open]');
    if(!button){button=document.createElement('button');button.type='button';button.className='account-rank-open';button.dataset.accountRankOpen='';button.addEventListener('click',()=>open());host.append(button);}
    const signature=`${accountId}:${r.level}:${r.code}`;if(button.dataset.rank!==signature){button.dataset.rank=signature;button.innerHTML=badge(r);}
  }
  const deck=document.getElementById('battleDeck');
  for(const owner of document.querySelectorAll('[data-v3-roster-owner]')){
    const explicit=owner.hasAttribute('data-v3-roster-owner-id');
    const level=Number(owner.dataset.v3RosterOwnerRankLevel);
    const snapshot=Number.isInteger(level)&&level>=1&&level<=POLICY.maxLevel?{...rankForLevel(level),level}:null;
    const mine=explicit?accountId>0&&Number(owner.dataset.v3RosterOwnerId)===accountId:
      !owner.closest('.is-cooperative,.is-duo')&&owner.closest('[data-v3-roster-side="A"]');
    const rank=snapshot||(mine?r:null);
    let mark=owner.querySelector('.account-rank-inline');
    if(!rank){mark?.remove();continue;}
    if(!mark){mark=document.createElement('span');mark.className='account-rank-inline';mark.innerHTML='<img width="28" height="28">';owner.prepend(mark);}
    const signature=`${owner.dataset.v3RosterOwnerId||accountId}:${rank.level}:${rank.code}`;
    if(mark.dataset.rank!==signature){mark.dataset.rank=signature;mark.title=`Lv.${rank.level} ${rank.name}`;const img=mark.querySelector('img');img.src=art(rank);img.alt=`${rank.name} 계급장`;}
  }
  if(deck&&!deck.parentElement.querySelector('[data-account-rank-presets]')){
    const button=document.createElement('button');button.type='button';button.className='account-rank-preset-entry';button.dataset.accountRankPresets='';button.textContent='내 편성 보관함';button.addEventListener('click',()=>open(true));deck.after(button);
  }
  if(accountId&&!flight&&Date.now()-lastRead>30000)void refresh();
}
function detail(){
  const r=selected||rankForLevel(current()?.level||1),own=current(),isMine=r.code===own?.code;
  return `<div class="ar-stage" data-tone="${r.tone}"><span class="ar-stage-label">${esc(r.group)} 계급장</span><img src="${art(r,384)}" alt="${esc(r.name)} 계급장" width="280" height="280"><div class="ar-stage-title"><span>${isMine?'현재 계급':r.min>(own?.level||1)?'미달성 계급':'달성 계급'}</span><h3>${esc(r.name)}</h3><b>Lv.${r.min}${r.max!==r.min?`–${r.max}`:''}</b></div></div><section class="ar-effects"><h3>계급 혜택</h3><dl><div><dt>개인 전투 공격력</dt><dd>+${percent(r.attackBp)}</dd></div><div><dt>개인 전투 최대 HP</dt><dd>+${percent(r.hpBp)}</dd></div><div><dt>개인 PVE 기본 코인</dt><dd>+${percent(r.coinBp)}</dd></div><div><dt>개인 PVE 아이템 드랍률</dt><dd>+${percent(r.dropBp)}</dd></div></dl><p>상사~원수 공격력 +10%·HP +15%<br>대원수 +20%·+30% / 총사령관 +30%·+45% / 제국원수 +50%·+75%<br>소령부터 코인 +5%, 계급마다 +0.25%p<br>준장부터 드랍 증가율 +1%, 계급마다 +1%p</p><p>공격력·HP: 토벌·아포칼립스·호송·폐차장<br>코인: 위 콘텐츠와 차원의 균열<br>드랍: 개인 PVE의 확률형 아이템·재료 보상. 기본 확률에 대한 상대 증가이며, 확정 보상·포탈 발견·뽑기·제작에는 적용되지 않습니다.<br>PVP·클랜전·영토전·공동 레이드·봉인전·공성·탑에는 적용되지 않습니다.</p><small>표시된 수치는 해당 계급의 최종 혜택입니다. 레벨이 오를수록 다음 레벨에 필요한 경험치가 증가합니다.</small></section>`;
}
function presetMarkup(){
  const slots=current()?.presetSlots||1;
  return `<section class="ar-presets" id="ar-presets"><div><h3>내 편성 보관함 <em>${slots} / 5</em></h3><p>현재 저장된 PVE 일반 카드 5장을 보관합니다.</p></div>${Array.from({length:5},(_,i)=>{
    const slot=i+1,p=presets.find(x=>x.slot===slot),locked=slot>slots;
    return `<div class="ar-preset-row"><strong>${String(slot).padStart(2,'0')}</strong><span><b>${locked?'계급 달성 시 개방':esc(p?.name||'빈 편성')}</b><small>${locked?`${RANKS.find(r=>r.presetSlots>=slot).name}부터 사용`:p?'일반 카드 5장 저장됨':'PVE 덱에서 편성을 먼저 저장하세요'}</small></span><button type="button" data-save="${slot}" ${locked?'disabled':''}>${p?'덮어쓰기':'보관'}</button><button type="button" data-apply="${slot}" ${locked||!p?'disabled':''}>적용</button></div>`;
  }).join('')}</section>`;
}
function render(){
  if(!dialog)return;const r=current();selected=selected||rankForLevel(r?.level||1);
  dialog.dataset.level=String(r?.level||1);
  dialog.innerHTML=`<header class="ar-head"><div><small>리버스콜 계급</small><h2 id="ar-title">계급과 혜택</h2></div><div class="ar-current">${r?badge(r):''}</div><button type="button" data-close aria-label="계급 창 닫기">×</button></header><div class="ar-body"><nav class="ar-list" aria-label="전체 계급">${RANKS.map(x=>`<button type="button" data-rank="${x.code}" aria-pressed="${x.code===selected.code}"><img src="${art(x)}" alt="" width="40" height="40" loading="lazy"><span><b>${esc(x.name)}</b><small>Lv.${x.min}${x.max!==x.min?`–${x.max}`:''}</small></span>${r?.code===x.code?'<em>현재</em>':''}</button>`).join('')}</nav><main class="ar-main">${progressMarkup(r)}<div class="ar-detail">${detail()}</div>${dialog.dataset.showPresets==='true'?presetMarkup():''}</main></div><footer class="ar-footer" role="status" aria-live="polite">${r?`내 계급 · Lv.${Number(r.level)} ${esc(r.name)}`:'계급 정보를 불러오는 중입니다.'}</footer>`;
}
async function open(showPresets=false){
  if(dialog)return;returnFocus=document.activeElement;
  dialog=document.createElement('dialog');dialog.className='account-rank-dialog';dialog.dataset.showPresets=String(showPresets);dialog.setAttribute('aria-labelledby','ar-title');document.body.append(dialog);
  selected=rankForLevel(current()?.level||1);render();dialog.showModal();
  dialog.addEventListener('close',()=>{dialog.remove();dialog=null;returnFocus?.focus();});
  dialog.addEventListener('click',async e=>{
    const button=e.target.closest('button');if(!button)return;
    if(button.hasAttribute('data-close')){dialog.close();return;}
    if(button.dataset.rank){selected=RANKS.find(r=>r.code===button.dataset.rank);dialog.querySelectorAll('[data-rank]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));dialog.querySelector('.ar-detail').innerHTML=detail();return;}
    if(busy)return;
    const save=button.dataset.save,apply=button.dataset.apply;if(!save&&!apply)return;
    busy=true;button.disabled=true;const footer=dialog.querySelector('.ar-footer');footer.textContent='편성을 저장하는 중입니다.';
    try{
      await request(apply?'account-rank/presets/apply':'account-rank/presets',{method:'POST',body:{slot:Number(save||apply)}});
      const data=await request('account-rank/presets');presets=data.presets;
      if(!dialog)return;dialog.querySelector('.ar-presets').outerHTML=presetMarkup();footer.textContent=apply?'PVE 편성을 적용했습니다.':'현재 PVE 편성을 보관했습니다.';
      if(apply&&document.getElementById('battleDeck'))await bridge()?.loadBattleView?.();
    }catch(error){if(dialog)footer.textContent=error.message;}finally{busy=false;if(button.isConnected)button.disabled=false;}
  });
  const opened=dialog,uid=Number(bridge()?.loadUser()?.serverUserId);
  try{
    const data=await request('account-rank/status'),user=bridge()?.loadUser();if(dialog!==opened||Number(user?.serverUserId)!==uid)return;me=data.accountRank;
    if(user)bridge().saveUser({...user,accountRank:me});
    if(showPresets)presets=(await request('account-rank/presets')).presets;
    if(dialog!==opened)return;selected=rankForLevel(me.level);render();if(showPresets)dialog.querySelector('.ar-presets').scrollIntoView({block:'start'});
  }catch(error){if(dialog)dialog.querySelector('.ar-footer').textContent=error.message;}
}
window.AccountRank=Object.freeze({open,identityHtml,refresh,art});
let queued=false;const observer=new MutationObserver(()=>{if(queued)return;queued=true;queueMicrotask(()=>{queued=false;mount();});});
observer.observe(document.body,{subtree:true,childList:true});mount();
addEventListener('cnine:player-updated',mount);addEventListener('focus',()=>{if(Date.now()-lastRead>30000)void refresh();});
// Read once after a successful account action, including responses without a profile.
let mutationRefresh;
addEventListener('cnine:account-mutation',()=>{clearTimeout(mutationRefresh);mutationRefresh=setTimeout(async()=>{if(flight)await flight;await refresh();},300);});
addEventListener('pagehide',()=>observer.disconnect());
addEventListener('pageshow',()=>{observer.observe(document.body,{subtree:true,childList:true});mount();});

const rankingNumber = new Intl.NumberFormat('ko-KR', {maximumFractionDigits:3});

function rankingRow(entry) {
  const rank = rankForLevel(entry.level);
  const insignia = rankIconUrl(rank.code, 96, rank.index >= 15);
  const place = rankingNumber.format(entry.place);
  const xp = entry.maxed ? '최고 레벨' : rankingNumber.format(entry.experience);
  return `<tr class="${entry.isMe ? 'lr-mine' : ''}" data-place="${Number(entry.place)}"${entry.isMe ? ' tabindex="-1"' : ''}>
    <td class="lr-place">${place}</td>
    <th scope="row"><div class="lr-player"><img src="${insignia}" width="42" height="42" alt="" loading="lazy">
      <div><strong>${esc(entry.nickname)}${entry.isMe ? '<small class="lr-me-mark">나</small>' : ''}</strong><span>${esc(rank.name)}</span></div></div></th>
    <td class="lr-level">${rankingNumber.format(entry.level)}</td><td class="lr-exp">${xp}</td></tr>`;
}

class AccountLevelRanking extends HTMLElement {
  connectedCallback() {
    if (this.ready) return;
    this.ready = true;
    this.innerHTML = `<section class="lr-board" aria-labelledby="lr-title">
      <header class="lr-mast"><div class="lr-intro">
        <div class="lr-symbol" aria-hidden="true">${window.SoopTacticalIcons?.html('rank') || ''}</div>
        <div><h1 id="lr-title">레벨 랭킹</h1><p>같은 레벨은 경험치순, 경험치까지 같으면 공동 순위입니다.</p></div></div>
        <button type="button" class="lr-personal" data-where hidden><span>내 순위</span><strong></strong><span class="lr-locate">목록에서 보기</span></button>
      </header>
      <div class="lr-section"><div class="lr-tools"><h2>전체 순위 <span data-count></span></h2>
        <nav class="lr-pager" aria-label="순위 페이지"><button type="button" data-prev disabled>이전</button>
          <span data-page>–</span><button type="button" data-next disabled>다음</button></nav></div>
        <p class="lr-status" role="status" aria-live="polite"></p>
        <button type="button" class="lr-retry" hidden>다시 불러오기</button>
        <table class="lr-table" aria-label="레벨별 플레이어 순위"><thead><tr><th scope="col">순위</th><th scope="col">플레이어</th><th scope="col">레벨</th><th scope="col">현재 경험치</th></tr></thead>
          <tbody></tbody></table></div></section>`;
    this.onclick = event => {
      const button = event.target.closest('button');
      if (!button || button.disabled) return;
      if (button.hasAttribute('data-prev')) void this.load(this.data.page - 1);
      if (button.hasAttribute('data-next')) void this.load(this.data.page + 1);
      if (button.classList.contains('lr-retry')) void this.load(this.requested);
      if (button.hasAttribute('data-where')) {
        if (this.data.me.page === this.data.page) this.focusMine();
        else void this.load('me', true);
      }
    };
    void this.load(1);
  }
  disconnectedCallback() {
    // The shell reparents an already-mounted route into its navigation chrome.
    queueMicrotask(() => {
      if (this.isConnected) return;
      this.inflight?.abort();
      this.ready = false;
    });
  }
  focusMine() {
    const row = this.querySelector('.lr-mine');
    if (row) {
      row.focus({preventScroll:true});
      row.scrollIntoView({block:'center',behavior:'instant'});
    }
  }
  async load(page, locate = false) {
    this.inflight?.abort();
    const controller = new AbortController();
    this.inflight = controller;
    this.requested = page;
    const table = this.querySelector('table'), status = this.querySelector('[role=status]');
    const prev = this.querySelector('[data-prev]'), next = this.querySelector('[data-next]');
    const mine = this.querySelector('[data-where]'), retry = this.querySelector('.lr-retry');
    prev.disabled = next.disabled = mine.disabled = true;
    retry.hidden = true;
    table.setAttribute('aria-busy','true');
    status.classList.remove('lr-sr-only');
    status.textContent = '순위를 불러오는 중입니다.';
    try {
      const data = await request('account-rank/ranking?page=' + page, {signal:controller.signal,timeoutMs:15000});
      if (controller.signal.aborted || !this.isConnected) return;
      this.data = data;
      this.querySelector('[data-count]').textContent = rankingNumber.format(data.total) + '명';
      this.querySelector('[data-page]').textContent = data.page + ' / ' + data.pages;
      table.tBodies[0].innerHTML = data.entries.map(rankingRow).join('');
      mine.hidden = !data.me;
      if (data.me) mine.querySelector('strong').textContent = rankingNumber.format(data.me.place) + '위';
      mine.disabled = !data.me;
      prev.disabled = data.page <= 1;
      next.disabled = data.page >= data.pages;
      status.textContent = data.entries.length ? data.page + '페이지 순위를 표시했습니다.' : '표시할 플레이어가 없습니다.';
      status.classList.toggle('lr-sr-only', data.entries.length > 0);
      if (locate) this.focusMine();
    } catch (error) {
      if (controller.signal.aborted || !this.isConnected) return;
      status.textContent = '순위를 불러오지 못했습니다. 다시 시도해 주세요.';
      retry.hidden = false;
      if (this.data) {
        prev.disabled = this.data.page <= 1;
        next.disabled = this.data.page >= this.data.pages;
        mine.disabled = !this.data.me;
      }
    } finally {
      if (this.inflight === controller) table.setAttribute('aria-busy','false');
    }
  }
}
if (!customElements.get('rc-level-ranking')) customElements.define('rc-level-ranking', AccountLevelRanking);
