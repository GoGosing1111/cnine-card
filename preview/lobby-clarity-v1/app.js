(function(global){
  'use strict';
  function mount(document,options={}){
  const lifecycle=new AbortController(),listen=(target,event,handler,settings={})=>target.addEventListener(event,handler,{...settings,signal:lifecycle.signal});
  const scroller=options.scroller||window,scrollPosition=()=>scroller===window?scrollY:scroller.scrollTop;
  const jumpTo=(node,offset=18)=>{const box=node.getBoundingClientRect();scroller.scrollTo({top:Math.max(0,scrollPosition()+box.top-offset),behavior:'instant'});};
  const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const paths={home:'<path d="m3 11 9-8 9 8M5 10v11h14V10M9 21v-7h6v7"/>',swords:'<path d="m4 3 7 7-3 3-7-7ZM20 3l-7 7 3 3 7-7ZM6 11l-4 4m9 2-4 4m-4-1 6-6M18 11l4 4m-9 2 4 4m4-1-6-6"/>',cards:'<rect x="7" y="3" width="14" height="18" rx="2"/><path d="M4 6H3v15h2M11 8h6m-6 4h6m-6 4h3"/>',bag:'<rect x="4" y="7" width="16" height="14" rx="2"/><path d="M8 8V6a4 4 0 0 1 8 0v2M4 13h16M10 13v3h4v-3"/>',gift:'<path d="M3 9h18v12H3zM2 5h20v4H2zM12 5v16M12 5C5 5 6 0 9 1c2 0 3 4 3 4Zm0 0c7 0 6-5 3-4-2 0-3 4-3 4Z"/>',clan:'<path d="m12 2 8 4v6c0 5-8 10-8 10S4 17 4 12V6Z"/><path d="m8 12 3 3 5-6"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',shield:'<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6Z"/><path d="M12 7v10M8 12h8"/>',forge:'<path d="M3 6h18l-4 5H6ZM8 11v4l-4 6h16l-4-6v-4M11 3h7"/>'};
  paths.administration='<path d="m3 9 9-6 9 6ZM3 21h18M5 11v7m5-7v7m4-7v7m5-7v7M3 18h18"/>';
  paths.favorites='<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9Z"/>';
  paths.world='<path d="M12 5C9 3 5 3 2 4v15c3-1 7-1 10 1 3-2 7-2 10-1V4c-3-1-7-1-10 1Zm0 0v15M5 8h4m-4 4h4m6-4h4m-4 4h4"/>';
  const icon=name=>global.SoopTacticalIcons?global.SoopTacticalIcons.html(name):`<svg viewBox="0 0 24 24" aria-hidden="true">${global.SoopLobbyRouteIcons?.[name]||paths[name]||paths.cards}</svg>`;
  function paintIcons(root=document){root.querySelectorAll('[data-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.icon);});}paintIcons();
  const contract=globalThis.SoopketmonV21NavigationContract;
  const categories={world:{title:'세계관',icon:'world',description:'용병과 보스, 레이드로 이어지는 리버스콜의 이야기.'},inventory:{title:'인벤토리',icon:'inventory'},pve:{title:'모험 · PVE',icon:'hunt',description:'몬스터를 상대하는 토벌·레이드·원정 콘텐츠입니다.'},pvp:{title:'대전 · PVP',icon:'swords',description:'다른 유저와 순위·영토를 두고 경쟁하는 콘텐츠입니다.'},cards:{title:'카드·용병·펫',icon:'cards',description:'카드·용병·펫의 도감과 보유 현황, 강화·편성을 확인합니다.'},equipment:{title:'장비 - 제작',icon:'forge',description:'장비·아바타·차량의 장착·강화·제작을 확인합니다.'},shop:{title:'상점·교환',icon:'bag'},rewards:{title:'보상',icon:'gift'},social:{title:'클랜',icon:'clan'},administration:{title:'행정부',icon:'administration'}};
  const descriptions={hideout:'나만의 공간 · 가구 배치·트로피 진열·부품 업그레이드',citadel:'불타는 성채 · 2인 파티로 7분간 군단 사냥',comeback:'복귀 보급품과 카미시로 합류 임무',defense:'2~3인 협동 디펜스 · 용병 2명 + 카드 1장',coop:'3인 협동 전투 · 난이도별 클리어 보상',masterStarMine:'드릴을 선택하고 4시간 뒤 마스터의 별 수령',rankedShop:'랭크전·듀오 시즌 보상 코인으로 상품 교환',lootShop:'피그 코인으로 계정 한정 전리품 확정 교환',buy:'카드팩·장비·이동수단을 획득하는 상점',inventory:'보유 아이템과 카드팩 확인',dex:'카드 수집 현황과 보유 카드의 능력치 확인',mercenaryDex:'보유 용병 확인·편성과 전체 용병 정보',petDex:'전체 펫과 보유 현황·시작 버프 확인 및 장착',upgrade:'일반 카드 여러 장을 한 번에 강화',evolution:'재료를 모아 카드의 다음 단계에 도전',magic:'전투를 돕는 마법카드 확인과 편성',battle:'PVE 전투 콘텐츠와 덱 편성 모아 보기',deck:'보유 일반 카드 5장을 선택하고 출전 덱 저장',hunt:'몬스터를 고르고 내 덱으로 토벌',raid:'다른 플레이어와 월드 레이드 참여',escort:'호송작전에 참여하고 보상 확인',siege:'전황 지도에서 몬스터 군단과 진영전',seal:'봉인전 입장과 진행 상황 확인',legion:'잊혀진 섬에서 군단을 돌파하고 최종 보스에 도전',tower:'한 층씩 도전하는 무한의탑',scrapyard:'구역을 선택해 무료로 원정 출발',pvp:'상대 플레이어와 랭크전 대결',rank:'시즌 순위와 랭크 기록 확인',clan:'클랜 본부·아지트 · 시즌 모집 일정',clanWar:'정규 클랜전 대진과 전투에 바로 진입',clanFaction:'서울 세력전 전황과 부대 편성에 바로 진입',coup:'황궁 영토전 · 족장팀과 반란군 · 국민 재판',territory:'진영과 함께 영토를 두고 경쟁',character:'장비·칭호·차량을 장착하고 전투력 확인',avatar:'캐릭터 외형과 보유 아바타 확인',vehicle:'재료를 사용해 차량 제작',fusion:'장비·차량·슈트·재료의 제작과 합성을 한곳에서',alchemy:'연금술 재료와 제작 항목 확인',attendance:'접속 보상과 수령 상태 확인',dailyquest:'일일·주간 목표와 콘텐츠 참여 보상 확인',messages:'운영 소식과 도착한 보상 확인',mineral:'보유 재료와 교환 항목 확인',chicken:'핑두의 배민권으로 치킨 주문 · 랜덤 사은품',goldenAxe:'낡은도끼로 금도끼·은도끼 이벤트 참가',prediction:'경기 일정을 보고 결과 예측',auction:'다른 플레이어와 아이템 거래',soopketland:'리버스랜드 입장권과 이용 정보 확인',prison:'감옥 수감 상태와 관련 정보 확인',prisoncamp:'포로수용소와 수감 현황 확인',mercenaryEquipment:'용병 전용 무기·방어구 장착 · PVE/PVP 무장 구성',equipmentForge:'장비 강화·보호·파괴 기록 복구 확인'};
  const tips={attendance:'먼저 수령할 수 있는 보상이 있는지 확인하세요. 도착한 보상은 메시지함에서도 확인할 수 있어요.',dex:'카드가 없다면 상점이나 보유 카드팩부터 확인하세요. 이미 있는 카드로 먼저 덱을 만들 수 있어요.',deck:'추천 덱 자동 편성으로 보유 카드 5장을 채운 뒤 덱을 저장하세요. 토벌 용병은 별도로 최대 2명까지 편성할 수 있어요.',hunt:'저장한 덱과 상대 정보를 확인한 뒤 도전하세요. 입장 조건과 보상은 해당 전투 화면에서 확인할 수 있어요.',equipmentForge:'강화 가능 여부와 필요한 재료는 운영 화면에서 확인하세요. 시안에서 강화를 실행하지 않습니다.',mercenaryDex:'첫 화면에서 내 용병과 현재 편성을 확인하고, 같은 상세 화면에서 바로 편성·해제할 수 있어요.'};
  descriptions.levelRanking='계정 레벨과 현재 경험치 순위';
  descriptions.hideoutPlunder='20:30–22:00 · 영토전 진행일 제외';
  function categoryOf(id,group){if(id==='inventory')return 'inventory';if(group==='administration')return 'administration';if(id==='clan')return 'social';if(group==='pve'||group==='pvp')return group;if(['store','market'].includes(group)||id==='mineral')return 'shop';if(group==='rewards')return 'rewards';if(group==='equipment'||group==='crafting'||id==='equipmentForge')return 'equipment';return 'cards';}
  const entries=contract?contract.menuGroupOrder.flatMap(group=>contract.groups[group].routes.map(id=>({id,title:contract.routes[id].title,category:categoryOf(id,group),description:descriptions[id]||contract.routes[id].title}))):[];
  const mercenaryIndex=entries.findIndex(entry=>entry.id==='mercenaryDex');
  entries.splice(mercenaryIndex+1,0,
    {id:'mercenaryGrowth',title:'용병 성장',category:'cards',description:'보유 용병의 경험치 전수와 레벨 돌파'},
    {id:'mercenaryEquipment',title:'용병 장비',category:'equipment',alsoIn:'cards',description:descriptions.mercenaryEquipment}
  );
  entries.push({id:'equipmentForge',title:'장비 강화',category:'equipment',description:descriptions.equipmentForge});
  entries.push({id:'world',title:'세계관',category:'world',description:'돌아올 사람의 자리 · 본편 2부와 용병 이야기 7편'});
  entries.push({id:'seasonPass',title:'시즌패스',category:'rewards',description:'후원 적용일부터 30일 · 당일 보상 수령'});
  entries.push({id:'pingduBread',title:'핑두의 붕어빵 트럭',category:'rewards',description:'게시판 작성 · 씨나인 시청시간 정산 · 붕어빵 개봉'});
  const byId=new Map(entries.map(e=>[e.id,e]));
  categories.favorites={title:'즐겨찾기',icon:'favorites',description:'자주 쓰는 메뉴를 모아 바로 열어 보세요. 메뉴 옆 별표로 추가하거나 해제할 수 있어요.'};
  let favoriteStorage=null;try{favoriteStorage=global.localStorage;}catch{}
  const favorites=global.SoopMenuFavorites.create({getAccountId:options.getAccountId||(()=>options.accountId),routeIds:[...byId.keys()],request:options.favoriteRequest,storage:favoriteStorage,onChange:renderDirectory});
  const hrefs={world:'/world/',defense:'/defense/',mercenaryGrowth:'/mercenary-codex/leveling/',mercenaryEquipment:'/mercenary-codex/equipment/',chicken:'/events/chicken/',pingduBread:'/events/pingdu-bread/',masterStarMine:'/master-star-mine/',rankedShop:'/ranked-shop/',lootShop:'/loot-shop/',mercenaryDex:'/mercenary-codex/',petDex:'/pet-codex/',equipmentForge:'/equipment-forge/'};
  const keywords={hideout:'은신처 꾸미기 가구 트로피 진열 작업대 냉장고 차고 무기고 부품 확장',citadel:'군단토벌 파티 불타는 성채 2인 협동 사냥 파밍 모집 성문 내성 왕좌',comeback:'복귀 휴면 휴면유저 컴백 카미시로',world:'세계관 스토리 이야기 리버스콜 서막 최초의 호출 지도에 없는 역 용병 보스 레이드 베스페라 베르칸 아잔트 크라이베른 이스겐 세드릭',defense:'몬스터 디펜스 수호석 방어 보스 입문 보통 어려움 악몽 재앙 테스트',coop:'협동전 협동 3인 파티 일반 격전 극한 보상',mercenaryEquipment:'용병 무장고 무기 방어구 장신구 군단토벌 장착 장비 전투력',masterStarMine:'마별 채굴 전동드릴 태양광드릴 황금드릴 방치 광산',lootShop:'피그 코인 고급 전리품 확정 상점',attendance:'출석 출첵 출석체크',inventory:'인벤 가방 아이템 사용 개봉',buy:'뽑기 하이퍼팩 구매',dex:'보유카드 내카드 도감',mercenaryDex:'내용병 용병 선택 편성 지휘소',petDex:'펫 동료 도감 수집 보유 장착 시작 버프 봉순 조은 희야 디임 구수댕 시바 고양이',deck:'팀 파티 덱 편성 저장',equipmentForge:'무기 방어구 강화 복구 보호권',messages:'우편 선물 소식',dailyquest:'일퀘 주간퀘스트 주퀘 임무 미션',vehicle:'자동차 이동수단 제작',character:'착용 무기 방어구 장착'};
  let category='pve',activeRoute='home',query='',destinationOpener,lastResults='',guideOpener,menuOpener,fromAll=false;
  const routeCategory=id=>byId.get(id)?.category||categoryOf(id,contract?.routes[id]?.group);
  function highlight(value){document.querySelectorAll('.side-link,.all-menu,.mobile-dock button').forEach(b=>{const dockFallback=b.closest('.mobile-dock')&&!['home','inventory','pve','pvp','favorites'].includes(value),selected=value==='home'?b.hasAttribute('data-home'):dockFallback?b.dataset.category==='all':b.dataset.category===value||b.dataset.route===value;b.toggleAttribute('aria-current',selected);if(selected)b.setAttribute('aria-current','page');});}
  function setRoute(id){
    activeRoute=id||'home';
    if(!$('menu-dialog').open)highlight(activeRoute==='home'?'home':routeCategory(activeRoute));
    if(activeRoute==='home')showWelcome();
    else if($('guide-welcome').open)$('guide-welcome').close();
  }
  const normalize=value=>value.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
  function renderDirectory(){
    const favoriteState=favorites.snapshot(),saved=new Set(favoriteState.routes);
    const tokens=query.trim().split(/\s+/).filter(Boolean).map(normalize);
    const available=entries.filter(e=>e.id==='seasonPass'?options.isSeasonPassVisible?.()===true:options.isRouteVisible?.(e.id)!==false);
    const shown=available.filter(e=>(category==='all'||(category==='favorites'?saved.has(e.id):category===e.category||category===e.alsoIn))&&tokens.every(t=>normalize([e.title,e.description,e.id,keywords[e.id]||''].join(' ')).includes(t)));
    if(category==='favorites')shown.sort((a,b)=>favoriteState.routes.indexOf(a.id)-favoriteState.routes.indexOf(b.id));
    const selected=categories[category]||{title:'전체 메뉴',icon:'search'};
    $('directory-title').textContent=selected.title;
    $('directory-description').textContent=selected.description||'';$('directory-description').hidden=!selected.description;
    $('directory-icon').innerHTML=icon(selected.icon);
    $('menu-dialog').dataset.menuCategory=category;
    $('menu-search').placeholder=selected.title+'에서 찾기';
    $('menu-search').setAttribute('aria-label',selected.title+' 검색');
    $('menu-all').hidden=category==='all'||!fromAll;
    document.querySelector('slot[name="streamer-lounge"]').hidden=!['social','all'].includes(category)||!!query;
    $('result-count').textContent=`${shown.length}개 메뉴`;
    $('clear-search').hidden=!query;
    const emptyFavorites=category==='favorites'&&!query&&!shown.length;
    $('empty-favorites').hidden=!emptyFavorites;
    $('empty-search').hidden=shown.length>0||emptyFavorites;
    const favoriteCount=available.filter(e=>saved.has(e.id)).length;
    document.querySelectorAll('[data-favorite-count]').forEach(el=>{el.textContent=String(favoriteCount);el.hidden=!favoriteCount;});
    $('menu-favorites').setAttribute('aria-pressed',String(category==='favorites'));
    document.querySelectorAll('.menu-quick-access [data-category]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.category===category)));
    const categoryNav=$('menu-categories');
    if(categoryNav){
      const visibleCategories=Object.entries(categories).filter(([key])=>key!=='favorites'&&available.some(e=>e.category===key||e.alsoIn===key)),navKey=visibleCategories.map(([key])=>key).join('|');
      if(categoryNav.dataset.categories!==navKey){categoryNav.innerHTML=visibleCategories.map(([key,group])=>`<button type="button" data-category="${key}" aria-pressed="false">${esc(group.title)}</button>`).join('');categoryNav.dataset.categories=navKey;}
      categoryNav.querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.category===category)));
    }
    $('favorites-status').textContent=favoriteState.error||(favoriteState.loading?'즐겨찾기를 불러오는 중입니다.':favoriteState.pending.size?'즐겨찾기를 저장하고 있습니다.':'');
    $('favorites-status').hidden=!$('favorites-status').textContent;
    $('favorites-retry').hidden=!favoriteState.error;
    const resultKey=category+':'+shown.map(e=>e.id+':'+Number(saved.has(e.id))+':'+Number(favoriteState.pending.has(e.id))).join('|')+':'+favoriteState.loading;
    if(resultKey!==lastResults||!$('menu-results').childElementCount){
      const focusedFavorite=document.activeElement?.dataset?.favoriteRoute;
      const row=e=>`<div class="menu-result-row"><button class="menu-result" data-route="${esc(e.id)}" data-menu-category="${category===e.alsoIn?category:e.category}"><span class="menu-route-icon" data-icon="${esc(e.id)}"></span><span><b>${esc(e.title)}</b><small>${esc(e.description)}</small></span><i aria-hidden="true">↗</i></button>${e.id==='world'?'':`<button type="button" class="menu-favorite-toggle" data-favorite-route="${esc(e.id)}" aria-pressed="${saved.has(e.id)}" aria-label="${esc(e.title)} 즐겨찾기 ${saved.has(e.id)?'해제':'추가'}" title="즐겨찾기 ${saved.has(e.id)?'해제':'추가'}" aria-disabled="${favoriteState.loading||favoriteState.pending.has(e.id)}">${icon('favorites')}</button>`}</div>`;
      $('menu-results').innerHTML=category==='all'?Object.entries(categories).map(([key,group])=>{const items=shown.filter(e=>e.category===key);return items.length?`<h3 class="category-divider"><button class="category-jump" data-category="${key}"><span class="category-name">${esc(group.title)}</span><span class="category-meta">${items.length}개 <span class="category-action">분류 보기</span></span></button></h3>`+items.map(row).join(''):'';}).join(''):shown.map(row).join('');
      paintIcons($('menu-results'));lastResults=resultKey;
      if(focusedFavorite)(document.querySelector(`[data-favorite-route="${focusedFavorite}"]:not(:disabled)`)||document.querySelector('.menu-favorite-toggle:not(:disabled)')||$('menu-favorites')).focus({preventScroll:true});
    }
    if(!contract){$('result-count').textContent='메뉴 정보를 불러오지 못했습니다. 새로고침해 주세요.';}
  }
  function selectCategory(value){if(value!=='all'&&!categories[value])return;if(!$('menu-dialog').open)fromAll=value==='all';category=value;query='';$('menu-search').value='';renderDirectory();void favorites.refresh(value==='favorites');highlight(value);($('menu-content')||$('menu-dialog')).scrollTop=0;openMenu();if(value==='pve')global.prepareCitadelFinder?.();}
  function openDestination(id,opener){const item=byId.get(id);if(!item||options.isRouteVisible?.(id)===false&&id!=='seasonPass')return;if(id==='seasonPass'){if(options.isSeasonPassVisible?.()===true)void options.openSeasonPass?.(opener);return;}if(options.navigate){if($('menu-dialog').open)$('menu-dialog').close();if($('guide-dialog').open)$('guide-dialog').close();void Promise.resolve().then(()=>options.navigate(id,hrefs[id])).catch(error=>{$('lobby-message').textContent=error.message||'화면을 열지 못했습니다. 다시 시도해 주세요.';$('lobby-message').hidden=false;jumpTo($('lobby-message'));});return;}destinationOpener=opener;$('destination-title').textContent=item.title;$('destination-description').textContent=item.description;$('destination-tip').textContent=tips[id]||'처음부터 모든 콘텐츠를 이용할 필요는 없어요. 필요한 순간에 이 메뉴를 찾아오세요.';$('destination-location').textContent=`로비 → ${categories[item.category].title} → ${item.title}`;$('destination-link').href=hrefs[id]||'/?screen='+encodeURIComponent(id);$('destination-dialog').showModal();}
  function closeDestination(){$('destination-dialog').close();destinationOpener?.focus({preventScroll:true});}
  listen(document,'click',event=>{
    const b=event.target.closest('button,a.brand');if(!b)return;
    if(b.dataset.favoriteRoute){event.preventDefault();if(b.getAttribute('aria-disabled')!=='true')void favorites.toggle(b.dataset.favoriteRoute);return;}
    if(b.hasAttribute('data-home')||b.matches('a.brand')){
      event.preventDefault();if($('menu-dialog').open)closeMenu();
      if(options.navigate)void options.navigate('home');else setRoute('home');
      scroller.scrollTo({top:0,behavior:'instant'});return;
    }
    if(b.dataset.route)return openDestination(b.dataset.route,b);
    if(b.dataset.category)return selectCategory(b.dataset.category);
    if(b.hasAttribute('data-close-destination'))return closeDestination();
    if(b.hasAttribute('data-start-guide'))return openGuide(b);
  });
  listen($('destination-dialog'),'cancel',event=>{event.preventDefault();closeDestination();});
  listen($('menu-search'),'input',()=>{query=$('menu-search').value;renderDirectory();if(query&&document.querySelector('#menu-results [data-route="citadel"]'))global.prepareCitadelFinder?.();});
  function clearSearch(){query='';$('menu-search').value='';renderDirectory();$('menu-search').focus({preventScroll:true});}
  $('clear-search').onclick=clearSearch;$('reset-search').onclick=clearSearch;
  $('favorites-retry').onclick=()=>void favorites.refresh(true);
  listen(document,'keydown',event=>{if(event.key==='/'&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&!event.target.matches('input,textarea,[contenteditable=true]')&&!document.querySelector('dialog[open]')){event.preventDefault();selectCategory(category);$('menu-search').focus();}});
  $('chief-shortcut').onclick=()=>options.openChief?options.openChief():selectCategory('administration');
  $('account-shortcut').onclick=()=>options.openAccount?.();

  // Menus and the production growth guide open only on explicit interaction.
  function openMenu(){if($('menu-dialog').open)return;menuOpener=document.activeElement;$('menu-dialog').showModal();$('close-menu').focus({preventScroll:true});}
  function closeMenu(){$('menu-dialog').close();fromAll=false;setRoute(activeRoute);menuOpener?.focus({preventScroll:true});}
  $('close-menu').onclick=closeMenu;listen($('menu-dialog'),'cancel',event=>{event.preventDefault();closeMenu();});
  function openGuide(opener){
    guideOpener=opener;
    const frame=$('guide-frame'),url=new URL(frame.dataset.src,location.origin);
    url.searchParams.set('account',String(options.getAccountId?.()||options.accountId||'guest'));
    if(frame.src!==url.href)frame.src=url.href;
    $('guide-dialog').showModal();
    $('close-guide').focus({preventScroll:true});
  }
  function closeGuide(){$('guide-dialog').close();guideOpener?.focus({preventScroll:true});}
  const welcome=$('guide-welcome');
  let invitedAccount, welcomeBlocker;
  function showWelcome(){
    const id=options.getAccountId?.();
    if(welcome.open && id!==invitedAccount)welcome.close();
    if(activeRoute!=='home'||!global.NewCharacterGuide?.pending(id)||!welcome.isConnected)return;
    const blocker=document.querySelector('dialog[open]')||global.document.querySelector('dialog[open],#modal.show');
    if(blocker){
      welcomeBlocker?.disconnect();
      welcomeBlocker=new MutationObserver(()=>{welcomeBlocker.disconnect();showWelcome();});
      welcomeBlocker.observe(blocker,{attributes:true,attributeFilter:['open','class']});
      return;
    }
    invitedAccount=id;
    $('welcome-hide').checked=false;
    welcome.showModal();
    global.NewCharacterGuide.markShown(id);
    $('welcome-read').focus({preventScroll:true});
  }
  function dismissWelcome(read){
    if($('welcome-hide').checked)global.NewCharacterGuide?.hide(invitedAccount);
    welcome.close();
    const opener=$('start-tutorial');
    if(read)openGuide(opener);
    else opener.focus({preventScroll:true});
  }
  $('welcome-read').onclick=()=>dismissWelcome(true);
  $('welcome-later').onclick=()=>dismissWelcome(false);
  listen(welcome,'cancel',event=>{event.preventDefault();dismissWelcome(false);});
  lifecycle.signal.addEventListener('abort',()=>welcomeBlocker?.disconnect(),{once:true});
  $('start-tutorial').onclick=event=>openGuide(event.currentTarget);$('close-guide').onclick=closeGuide;
  listen($('guide-dialog'),'cancel',event=>{event.preventDefault();closeGuide();});
  listen(window,'message',event=>{if(event.origin!==location.origin||event.source!==$('guide-frame').contentWindow)return;if(event.data?.type==='cnine:lobby-guide:close')closeGuide();if(event.data?.type==='cnine:lobby-guide:navigate'&&byId.has(event.data.route))openDestination(event.data.route,$('start-tutorial'));});
  $('fullscreen-button').onclick=()=>{const d=global.document;void Promise.resolve(d.fullscreenElement?d.exitFullscreen():d.documentElement.requestFullscreen()).catch(()=>{});};
  renderDirectory();
  void favorites.refresh();
  return {refreshMenus(){renderDirectory();void favorites.refresh();},storageChanged:key=>favorites.storageChanged(key),setRoute,openMenu:selectCategory,openRoutes(routes){const groups=[...new Set(routes.map(routeCategory))];selectCategory(groups.length===1?groups[0]:'all');},destroy(){favorites.destroy();lifecycle.abort();document.querySelectorAll('dialog[open]').forEach(el=>el.close());}};
  }
  global.SoopLobbyInteractions=Object.freeze({mount});
  if(global.document.getElementById('menu-results'))mount(global.document);
})(window);
