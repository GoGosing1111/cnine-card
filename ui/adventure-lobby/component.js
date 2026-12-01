// The reviewed lobby lives in a shadow tree so legacy feature styles cannot
// change its layout. Existing live operations stay in a light-DOM slot: the
// original polling, countdowns, auction handlers and route binders own them.
(function(global){
  'use strict';
  const template=global.__ADVENTURE_LOBBY_TEMPLATE__;
  // Register the codex font in the document; @font-face inside a shadow tree
  // does not make the font available to the lobby or its native dialog slots.
  const codexFontHref="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.css";
  function ensureCodexFont(){
    if(!document.getElementById('lobby-tactical-fonts')){
      const headings=document.createElement('link');headings.id='lobby-tactical-fonts';headings.rel='stylesheet';headings.href='https://fonts.googleapis.com/css2?family=Black+Han+Sans&family=Barlow+Condensed:wght@500;600;700;800&display=swap';document.head.append(headings);
    }
    if([...document.querySelectorAll('link[rel="stylesheet"]')].some(link=>link.href===codexFontHref))return;
    const link=document.createElement('link');link.rel='stylesheet';link.href=codexFontHref;link.dataset.lobbyFont='pretendard';document.head.append(link);
  }
  const fallbackArt='/assets/responsive/ui/chief-supreme-commander-lobby-v1-1024.webp';
  const safeArt=value=>{try{const url=new URL(String(value||fallbackArt).replace(/\\/g,'/'),location.origin);return url.origin===location.origin&&/^\/(assets|preview)\//.test(url.pathname)?url.href:fallbackArt;}catch{return fallbackArt;}};
  const compact=n=>{if(Number(n)<0)return '−'+compact(-Number(n));const v=Math.max(0,Number(n)||0);return v>=1e12?(v/1e12).toLocaleString('ko-KR',{maximumFractionDigits:1})+'조':v>=1e8?(v/1e8).toLocaleString('ko-KR',{maximumFractionDigits:1})+'억':v>=1e4?(v/1e4).toLocaleString('ko-KR',{maximumFractionDigits:1})+'만':v.toLocaleString('ko-KR');};
  let plunderEnabled=false,serverStamp=0,serverOffset=0,raidWindow=null,windowStamp=0;
  const plunderSeen=new Map();
  const plunderKey=id=>'cnine:hideout-plunder-invite:'+id;
  const serverTime=()=>Date.now()+serverOffset;
  function rememberWindow(win,stamp){
    if(win&&stamp>=windowStamp){raidWindow=win;windowStamp=stamp;}
  }
  const territoryDay=day=>raidWindow?.day===day&&raidWindow.territoryDay===true;
  function updatePlunder(summary){
    const stamp=Date.parse(summary.serverNow);
    if(!Number.isFinite(stamp)||stamp<=serverStamp)return;
    serverStamp=stamp;serverOffset=stamp-Date.now();
    plunderEnabled=summary.hideoutPlunderEnabled===true;
    rememberWindow(summary.hideoutPlunderWindow,stamp);
    global.dispatchEvent(new Event('cnine:plunder-schedule'));
  }
  function seenPlunder(id,day){
    if(plunderSeen.get(id)===day)return true;
    try{return localStorage.getItem(plunderKey(id))===day;}catch{return false;}
  }
  function bindPlunderInvite(host,getUser,navigate,signal){
    const root=host.shadowRoot,dialog=root.getElementById('plunder-invite');
    let timer,checking=false,invitation;
    const userId=()=>{const u=getUser();return Number(u?.serverUserId||u?.id||u?.userId||0);};
    const blocked=()=>document.hidden||document.body.classList.contains('prison-locked')||
      root.querySelector('dialog[open]:not(#menu-dialog)')||document.querySelector('dialog[open],#modal.show,.modal.open,.battle-running');
    const later=delay=>{clearTimeout(timer);if(!signal.aborted&&!document.hidden)timer=setTimeout(check,Math.max(100,delay));};
    const close=()=>{if(dialog.open)dialog.close();invitation=null;};
    async function readRaid(){
      const token=localStorage.getItem('cnine_card_api_token')||sessionStorage.getItem('cnine_card_api_token');
      if(!token)return null;
      const timeout=AbortSignal.timeout(12000);
      const response=await fetch('/api/hideout/raid',{cache:'no-store',headers:{authorization:'Bearer '+token},signal:AbortSignal.any?AbortSignal.any([signal,timeout]):timeout});
      return response.ok?response.json():null;
    }
    async function check(){
      clearTimeout(timer);
      const id=userId();
      if(invitation&&(invitation.id!==id||!plunderEnabled||territoryDay(invitation.day)||serverTime()>=invitation.endsAt))close();
      if(signal.aborted||checking||!plunderEnabled||!id||document.hidden)return;
      checking=true;
      try{
        if(invitation&&dialog.open){
          const active=invitation;
          if(serverTime()>=active.recheckAt){
            const state=await readRaid();
            if(active!==invitation||signal.aborted)return;
            if(state){
              rememberWindow(state.window,state.now);
              if(!state.window?.open||state.window.day!==active.day||territoryDay(active.day)||state.mine)close();
            }
            active.recheckAt=serverTime()+60000;
          }
          if(invitation){later(Math.min(active.recheckAt,active.endsAt)-serverTime());return;}
        }
        const {plunderWindow}=await import('/shared/hideout-plunder-v1.mjs');
        const now=serverTime(),win=plunderWindow(now);
        if(signal.aborted)return;
        if(!win.open){later(win.nextStart-now);return;}
        // A manual cancellation can reopen today. Revalidate a closed day
        // periodically while a visible lobby is inside the usual raid hours.
        const recheckAt=windowStamp+5*60000;
        if(territoryDay(win.day)&&now<recheckAt){later(Math.min(win.endsAt,recheckAt)-now);return;}
        if(seenPlunder(id,win.day)){later(win.endsAt-now);return;}
        if(blocked()){later(4000);return;}
        const show=async()=>{
          const ready=()=>!signal.aborted&&plunderEnabled&&userId()===id&&!blocked()&&
            serverTime()<win.endsAt&&!seenPlunder(id,win.day);
          if(!ready())return;
          const state=await readRaid();
          if(!state)return;
          rememberWindow(state.window,state.now);
          if(!ready()||state.window?.day!==win.day||territoryDay(win.day)||!state.window.open||state.now>=state.window.endsAt)return;
          if(state.mine||!state.level||!state.durability){plunderSeen.set(id,win.day);return;}
          const end=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(state.window.endsAt);
          root.getElementById('plunder-invite-detail').textContent='한국시간 '+end+'까지 참가할 수 있습니다.'+(state.rules?.rewardsEnabled===false?' 이번 회차는 무보상 테스트입니다.':'');
          dialog.showModal();
          invitation={id,day:win.day,endsAt:state.window.endsAt,recheckAt:serverTime()+60000};
          plunderSeen.set(id,win.day);
          try{localStorage.setItem(plunderKey(id),win.day);}catch{}
        };
        if(navigator.locks)await navigator.locks.request(plunderKey(id),{signal},show);
        else await show();
        if(invitation)later(Math.min(invitation.recheckAt,invitation.endsAt)-serverTime());
        else later(seenPlunder(id,win.day)?win.endsAt-serverTime():territoryDay(win.day)?300000:60000);
      }catch{later(60000);}finally{checking=false;}
    }
    dialog.querySelector('[data-plunder-later]').addEventListener('click',close,{signal});
    dialog.querySelector('[data-plunder-enter]').addEventListener('click',()=>{
      const active=invitation?.id===userId()&&!territoryDay(invitation.day)&&serverTime()<invitation.endsAt&&plunderEnabled;
      close();
      if(active){
        const menu=root.getElementById('menu-dialog');if(menu.open)menu.close();
        Promise.resolve(navigate('hideoutPlunder')).catch(error=>global.alert(error.message));
      }
    },{signal});
    dialog.addEventListener('close',()=>{invitation=null;},{signal});
    global.addEventListener('cnine:plunder-schedule',()=>{host.refreshMenus();void check();},{signal});
    document.addEventListener('visibilitychange',check,{signal});
    global.addEventListener('pageshow',check,{signal});
    signal.addEventListener('abort',()=>{clearTimeout(timer);close();},{once:true});
    void check();
  }
  class AdventureLobby extends HTMLElement{
    constructor(){super();this.attachShadow({mode:'open'});this.shadowRoot.innerHTML=template;this.model={};}
    connectedCallback(){
      ensureCodexFont();
      if(global.hideoutPlunderSchedule)updatePlunder(global.hideoutPlunderSchedule);
      this.seasonPassVisible=false;
      const root=this.shadowRoot,scroller=root.querySelector('.lobby-body');this.lifecycle=new AbortController();
      const settings=this.navigationOptions||{},getUser=settings.getUser||(()=>global.loadUser?.()||{}),user=getUser();
      const isRouteVisible=id=>['world','equipmentForge','mercenaryEquipment','mercenaryGrowth','pingduBread'].includes(id)||global.SoopketmonV21ExactShell?.isRouteVisible(id)!==false;
      this.controls=global.SoopLobbyInteractions.mount(root,{scroller,accountId:user.serverUserId||user.id||'player',
        getAccountId:()=>{const current=getUser();return current.serverUserId||current.id;},
        favoriteRequest:async body=>{
          const token=global.localStorage.getItem('cnine_card_api_token')||global.sessionStorage.getItem('cnine_card_api_token')||'';
          const response=await fetch('/api/me/menu-favorites',{method:body?'POST':'GET',cache:'no-store',headers:{'content-type':'application/json',authorization:token?'Bearer '+token:''},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(8000)});
          if(!response.ok)throw Error('즐겨찾기 요청에 실패했습니다.');
          return response.json();
        },
        isRouteVisible,
        navigate:async(id,href)=>{if(href){location.assign(href);return;}return global.SoopketmonV21ExactShell.navigate(id);},
        openChief:()=>global.SoopketmonV21ExactShell.openChief(),openAccount:()=>global.showAccountPanel?.(),...settings,
        isSeasonPassVisible:()=>this.seasonPassVisible===true,
        openSeasonPass:opener=>this.supportNavigation?.openSeasonPass(opener)
      });
      const supportSignal=this.lifecycle.signal;
      bindPlunderInvite(this,getUser,settings.navigate||(id=>global.SoopketmonV21ExactShell.navigate(id)),supportSignal);
      void import('/js/server-support-v1.mjs?v=20261121-package-stars-v1').then(({mountServerSupportNavigation})=>{
        if(!supportSignal.aborted)this.supportNavigation=mountServerSupportNavigation({root,getUser,signal:supportSignal,onOpenMessages:()=>settings.navigate?settings.navigate('messages'):global.SoopketmonV21ExactShell.navigate('messages'),onSeasonPassVisibilityChange:visible=>{this.seasonPassVisible=visible;this.controls?.refreshMenus();}});
      }).catch(()=>{});
      const listen=(target,event,handler)=>target.addEventListener(event,handler,{signal:this.lifecycle.signal});
      listen(global,'cnine:player-updated',()=>this.update({user:getUser()}));
      listen(global,'storage',event=>{this.controls?.storageChanged(event.key);this.update({user:getUser()});});
      listen(global,'cnine:messages-updated',event=>this.updateUnread(event.detail?.count));
      listen(global,'resize',()=>this.update(this.model));
      root.querySelector('.skip-link').onclick=event=>{event.preventDefault();const target=this.dataset.standalone?global.document.querySelector('body main'):this.dataset.view==='route'?this.parentElement.querySelector('.v21-route-body'):root.getElementById('main');if(target){target.tabIndex=-1;target.focus();}};
      root.getElementById('fullscreen-button').onclick=()=>global.SoopketmonV21ExactShell.toggleFullscreen();
      root.getElementById('account-rank-button').onclick=async()=>{if(!global.AccountRank)await import('/js/account-rank-v1.mjs?v=2122&benefits=20261130-high-command');global.AccountRank.open();};
      const setMode=mode=>{const pvp=mode==='pvp';for(const tab of root.querySelectorAll('[data-mode]')){const selected=tab.dataset.mode===mode;tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;}root.getElementById('departure').setAttribute('aria-labelledby','mode-'+mode);root.getElementById('depart-button').dataset.category=mode;root.getElementById('depart-title').textContent=pvp?'대전 출전':'모험 출전';root.getElementById('depart-kicker').textContent=pvp?'BATTLE / PVP':'EXPEDITION / PVE';root.getElementById('depart-description').textContent=pvp?'랭크전 · 듀오 · 영토전':'토벌 · 레이드 · 원정';root.querySelector('.depart-watermark').textContent=pvp?'PVP':'PVE';};
      for(const tab of root.querySelectorAll('[data-mode]')){listen(tab,'click',()=>setMode(tab.dataset.mode));listen(tab,'keydown',event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();const mode=event.key==='Home'?'pve':event.key==='End'?'pvp':tab.dataset.mode==='pve'?'pvp':'pve';setMode(mode);root.getElementById('mode-'+mode).focus();});}
      const immersive=enabled=>{root.getElementById('lobby').classList.toggle('immersive',enabled);root.getElementById('restore-ui').hidden=!enabled;root.getElementById('hide-ui').setAttribute('aria-pressed',String(enabled));(enabled?root.getElementById('restore-ui'):root.getElementById('hide-ui')).focus({preventScroll:true});};
      listen(root.getElementById('hide-ui'),'click',()=>immersive(true));listen(root.getElementById('restore-ui'),'click',()=>immersive(false));listen(root,'keydown',event=>{if(event.key==='Escape'&&root.getElementById('lobby').classList.contains('immersive')){event.preventDefault();immersive(false);}});
      for(const wallet of root.querySelectorAll('[data-wallet-info]'))listen(wallet,'click',()=>global.showAccountPanel?.());
      this.updateUnread(Number((global.document.querySelector('[data-message-new-badge]')?.textContent||'').match(/\d+/)?.[0]||0));
      this.update({user});
      global.dispatchEvent(new CustomEvent('cnine:pig-wallet-mounted'));
      this.setRoute(this.dataset.route||'home');
      this.layoutObserver=new ResizeObserver(()=>this.measureChrome());
      for(const el of root.querySelectorAll('.topbar,.sidebar,.mobile-dock'))this.layoutObserver.observe(el);
      this.measureChrome();
      global.SoopLobbyOperations?.refresh();
    }
    measureChrome(){
      const frame=this.parentElement;if(!frame)return;
      for(const [selector,key] of [['.topbar','header-height'],['.sidebar','rail-width'],['.mobile-dock','dock-height']]){
        const box=this.shadowRoot.querySelector(selector).getBoundingClientRect(),value=Math.ceil(key==='rail-width'?box.width:box.height)+'px';
        if(frame.style.getPropertyValue('--adventure-'+key)!==value)frame.style.setProperty('--adventure-'+key,value);
      }
    }
    setRoute(route){this.dataset.route=route;this.dataset.view=route==='home'?'home':'route';this.controls?.setRoute(route);}
    openMenu(category='all'){this.controls?.openMenu(category);}
    openRoutes(routes){this.controls?.openRoutes(routes);}
    update(model={}){
      this.model={...this.model,...model};const {user={},chief={}}=this.model,root=this.shadowRoot;
      const player=root.getElementById('player-name');player.textContent=user.nickname||'플레이어';player.title=user.nickname||'플레이어';
      let rankButton=root.getElementById('account-rank-button');
      if(!rankButton){
        rankButton=document.createElement('button');rankButton.id='account-rank-button';rankButton.type='button';rankButton.title='계급과 혜택';
        rankButton.className='account-rank-button';
        rankButton.addEventListener('click',async()=>{if(!global.AccountRank)await import('/js/account-rank-v1.mjs?v=2122&benefits=20261130-high-command-frame1');global.AccountRank.open();});
        const shortcut=root.getElementById('account-shortcut'),group=document.createElement('div');group.className='profile-summary account-identity';shortcut.className='account-name-shortcut';shortcut.before(group);group.append(shortcut,rankButton);
      }
      const accountRank=user.accountRank;
      if(accountRank){
        const still=Number(accountRank.level)>=200&&global.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const rankArt=document.createElement('img');
        const base='/assets/ui/account-ranks-v2/'+String(accountRank.code).toLowerCase().replace(/[^a-z_]/g,'')+'-96';
        const apiIcon=String(accountRank.icon||'');
        rankArt.src=global.AccountRank?.art?.(accountRank)||(!still&&apiIcon.startsWith(base+'.webp?')?apiIcon:base+(still?'-still':'')+'.webp');
        rankArt.width=48;rankArt.height=48;rankArt.alt=accountRank.name+' 계급장';
        const rankLabel=document.createElement('span');rankLabel.className='account-rank-label';const rankLevel=document.createElement('span'),rankName=document.createElement('span');rankLevel.className='account-rank-level';rankName.className='account-rank-name';rankLevel.textContent='Lv.'+Number(accountRank.level);rankName.textContent=accountRank.name;rankLabel.append(rankLevel,rankName);
        const progress=accountRank.progress,xp=document.createElement('span');xp.className='account-rank-xp';
        const caption=document.createElement('span'),track=document.createElement('span'),fill=document.createElement('span');caption.className='account-rank-xp-caption';track.className='account-rank-xp-track';fill.className='account-rank-xp-fill';
        const ratio=Math.max(0,Math.min(100,Number(progress?.percent)||0)),format=n=>Number(n||0).toLocaleString('ko-KR',{maximumFractionDigits:3});
        caption.textContent=progress?.maxed?'MAX LEVEL':progress?`EXP ${format(progress.current)} / ${format(progress.required)}`:'EXP 확인 중';
        track.setAttribute('role','progressbar');track.setAttribute('aria-label','계정 경험치');track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','100');if(progress)track.setAttribute('aria-valuenow',String(ratio));track.setAttribute('aria-valuetext',progress?.maxed?'최고 레벨':caption.textContent);fill.style.width=ratio+'%';track.append(fill);xp.append(caption,track);
        rankButton.title=`Lv.${Number(accountRank.level)} ${accountRank.name} · ${caption.textContent} · 계급과 혜택`;rankButton.replaceChildren(rankArt,rankLabel,xp);rankButton.hidden=false;
      }else rankButton.hidden=true;
      for(const [id,key] of [['wallet-coin','coin'],['wallet-shards','cardShards'],['wallet-stars','masterStars']]){const el=root.getElementById(id),amount=key==='coin'?(Number(user[key])||0):Math.max(0,Number(user[key])||0);el.textContent=compact(amount);el.parentElement.title=amount.toLocaleString('ko-KR');el.setAttribute('aria-label',amount.toLocaleString('ko-KR'));}
      root.getElementById('change-avatar').hidden=global.SoopketmonV21ExactShell?.isRouteVisible('avatar')===false;
      const name=root.getElementById('chief-name'),shortcut=root.getElementById('chief-shortcut');
      name.textContent=chief.state==='suspended'||chief.state==='removed'?chief.nickname:chief.state==='active'?chief.nickname:chief.state==='vacant'?'선출 대기':chief.state==='unavailable'?'확인 불가':'확인 중';
      shortcut.dataset.chiefState=chief.state||'loading';
      const general=chief.reignStyle==='GENERAL',label=general?'장군':'여왕',term=general?'집권':'재위',ceremony=general?'집권식':'즉위식';
      shortcut.dataset.reignStyle=general?'GENERAL':'QUEEN';
      shortcut.classList.toggle('general-command-plaque',general);
      root.querySelector('.queen-plaque-title').textContent=chief.state==='active'?`현 ${label}`:label;
      const insignia=root.querySelector('.queen-plaque-crown img');
      insignia.src=general?'/assets/ui/chief/general-insignia-v1.svg':'/assets/ui/chief/queen-crown-v1.svg';
      insignia.width=28;insignia.height=32;
      const ordinal=Number(chief.ordinal),hasOrdinal=Number.isInteger(ordinal)&&ordinal>0&&ordinal<=9999;
      const ordinalText=root.getElementById('chief-ordinal'),termLabel=root.getElementById('chief-term-label'),termText=root.getElementById('chief-term');
      ordinalText.textContent=hasOrdinal?`제 ${ordinal}대`:'';ordinalText.hidden=chief.state!=='active'||!hasOrdinal;
      termLabel.textContent=term+' ';termLabel.hidden=chief.state!=='active';
      termText.textContent=chief.state==='active'?chief.remaining:chief.state==='suspended'?'직무정지 · 국민 재판 진행 중':chief.state==='removed'?`파면 · ${term} 종료`:chief.remaining||'집권 정보를 불러옵니다';
      shortcut.title=chief.state==='active'?`${hasOrdinal?`제 ${ordinal}대 · `:''}현 ${label} ${chief.nickname} · ${term} ${chief.remaining} · ${ceremony} 및 ${term} 정보`:`${label} ${term} 정보 · ${name.textContent} · ${termText.textContent}`;
      shortcut.setAttribute('aria-label',shortcut.title);
      const avatar=chief.viewerAvatar||(general?{name:'최고사령부 여성 장군',lobbyImage:'/assets/ui/chief/general-command-v1.png'}:chief.avatar),art=root.querySelector('.stage-character');
      art.hidden=!avatar&&(!chief.state||chief.state==='loading'||chief.state==='unavailable');
      if(art.hidden)art.removeAttribute('src');
      else{
        const src=safeArt(innerWidth<=759?(avatar?.lobbyMobileImage||avatar?.lobbyImage):avatar?.lobbyImage);
        if(art.src!==new URL(src,location.origin).href)art.src=src;
      }
      root.getElementById('hero-name').textContent=avatar?.name||'로비 아바타';
      art.alt=avatar?.name?`${avatar.name} · 로비 아바타`:'공용 로비 일러스트';
      this.controls?.refreshMenus();
    }
    updateUnread(value){const count=Math.max(0,Number(value)||0),badge=this.shadowRoot.getElementById('inbox-count');badge.textContent='';badge.title=count+'개 새 메시지';badge.hidden=!count;badge.parentElement.setAttribute('aria-label',count?`메시지함 · 새 메시지 ${count}개`:'메시지함');}
    refreshMenus(){this.controls?.refreshMenus();}
    disconnectedCallback(){this.lifecycle?.abort();this.layoutObserver?.disconnect();this.controls?.destroy();this.controls=null;}
  }
  customElements.define('soop-adventure-lobby',AdventureLobby);
  global.SoopAdventureLobby=Object.freeze({updatePlunder,get plunderEnabled(){return plunderEnabled;},create(options={}){const element=global.document.createElement('soop-adventure-lobby');element.navigationOptions=options;return element;}});
})(window);
