(() => {
  'use strict';

  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
  const amountFormat = new Intl.NumberFormat('ko-KR', {notation:'compact', maximumFractionDigits:2, roundingMode:'trunc'});
  const fmt = value => window.WorkshopRecipes?.formatAmount ? window.WorkshopRecipes.formatAmount(value) : Math.abs(Number(value || 0)) < 10000 ? Number(value || 0).toLocaleString('ko-KR') : amountFormat.format(Number(value || 0));
  const asset = value => {
    const raw = String(value || '').trim().replace(/\\/g, '/');
    if (!raw) return '';
    if (/^(?:https?:|data:|blob:)/i.test(raw)) return raw;
    let key = raw.replace(/^\/+/, '');
    try { key = decodeURIComponent(key); } catch (_) {}
    const thumbnail = window.SoopketmonWorkshopThumbnails?.[key];
    if (thumbnail) return '/' + thumbnail;
    return `/${raw.replace(/^\/+/, '').replace(/#/g, '%23').replace(/ /g, '%20')}`;
  };
  const normalizeImages = root => root?.querySelectorAll?.('img[src]')?.forEach(image => {
    const normalized = asset(image.getAttribute('src'));
    if (normalized && normalized !== image.getAttribute('src')) image.setAttribute('src', normalized);
  });
  const api = (path, options = {}) => window.apiRequest(path, options, { ttl: 0, timeoutMs: 45000 });
  const rid = prefix => `${prefix}-${Date.now()}-${crypto.randomUUID?.() || Math.random().toString(36).slice(2)}`;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const sessionIdentity = () => {
    try {
      return String(localStorage.getItem('cnine_card_api_token') || sessionStorage.getItem('cnine_card_api_token') || '');
    } catch (_) {
      return '';
    }
  };

  const PARTS = [
    ['VEHICLE_PART_TIRE', '타이어', 'assets/ui/workshop/vehicle-part-tire-v1668.png'],
    ['VEHICLE_PART_FRAME', '프레임', 'assets/ui/workshop/vehicle-part-frame-v1668.png'],
    ['VEHICLE_PART_ENGINE', '엔진', 'assets/ui/workshop/vehicle-part-engine-v1668.png']
  ];
  const MYSTIC_ENERGY_CODE = 'STARLIGHT_ARMOR_CORE';
  const MYSTIC_ENERGY_IMAGE = 'assets/items/starlight-armor-core-v1749.png';
  const MATERIAL_PAYMENT_MODE = 'COIN_AND_CARD_SHARD';
  const MAX_EQUIPMENT_SYNTHESIS_ATTEMPTS = 100;
  const MAX_MATERIAL_CRAFT_ATTEMPTS = 100;
  const materialCardShardCost = recipe => Number(recipe?.card_shard_cost ?? recipe?.cardShardCost ?? 0);

  let workshopState = null;
  let workshopClockOffset = 0;
  let evolutionTimer;
  const workshopNow = () => Date.now() + workshopClockOffset;
  const koreanTime = value => new Intl.DateTimeFormat('ko-KR', {timeZone:'Asia/Seoul', year:'numeric', month:'long', day:'numeric', hour:'2-digit', minute:'2-digit', hourCycle:'h23'}).format(value);
  function acceptWorkshopState(state) {
    workshopState = state;
    const serverTime = Date.parse(state?.serverNow);
    workshopClockOffset = Number.isFinite(serverTime) ? serverTime - Date.now() : 0;
  }
  let scrapyardState = null;
  let workshopSection = 'VEHICLE';
  let synthesisMode = 'READY';
  let selectedVehicleRecipe = 0;
  let selectedSynthesisRecipe = 0;
  let selectedBattleSuitRecipe = 0;
  let selectedMaterialRecipe = 0;
  let selectedCraftInstance = '';
  let recipeQuery = '';
  let readyOnly = false;
  let requestedSynthesisAttempts = 1;
  let requestedMaterialAttempts = 1;
  let payment = 'COIN';
  let battleSuitPayment = 'COIN';
  let workshopBusy = false;
  let scrapyardBusy = false;
  let activeScrapRun = '';
  let selectedZone = 'OUTER', selectedSalvageRoute = 'SORT';
  let scrapyardSyncVersion = 0;
  let routeEpoch = 0;
  let workshopLoadVersion = 0;
  let scrapyardLoadVersion = 0;
  let workshopActionVersion = 0;
  let scrapyardActionVersion = 0;
  let pendingVehicleRequest = null;
  let pendingSynthesisRequest = null;
  let pendingMaterialRequest = null;
  let pendingBattleSuitRequest = null;
  let pendingScrapyardRequest = null;
  let pendingRequestsLoaded = false;

  const PENDING_REQUESTS_KEY = 'cnine_pending_workshop_requests_v1881';
  const mutationSession = () => {
    const raw = sessionIdentity();
    let hash = 5381;
    for (let index = 0; index < raw.length; index += 1) hash = ((hash << 5) + hash) ^ raw.charCodeAt(index);
    return `${raw.length}:${hash >>> 0}`;
  };
  function mutationSlot(kind, value) {
    if (arguments.length > 1) {
      if (kind === 'vehicle') pendingVehicleRequest = value;
      else if (kind === 'synthesis') pendingSynthesisRequest = value;
      else if (kind === 'material') pendingMaterialRequest = value;
      else if (kind === 'battleSuit') pendingBattleSuitRequest = value;
      else if (kind === 'scrapyard') pendingScrapyardRequest = value;
    }
    if (kind === 'vehicle') return pendingVehicleRequest;
    if (kind === 'synthesis') return pendingSynthesisRequest;
    if (kind === 'material') return pendingMaterialRequest;
    if (kind === 'battleSuit') return pendingBattleSuitRequest;
    if (kind === 'scrapyard') return pendingScrapyardRequest;
    return null;
  }
  function persistPendingRequests() {
    try {
      sessionStorage.setItem(PENDING_REQUESTS_KEY, JSON.stringify({ vehicle: pendingVehicleRequest, synthesis: pendingSynthesisRequest, material: pendingMaterialRequest, battleSuit: pendingBattleSuitRequest, scrapyard: pendingScrapyardRequest }));
    } catch (_) {}
  }
  function loadPendingRequests() {
    if (pendingRequestsLoaded) return;
    pendingRequestsLoaded = true;
    try {
      const saved = JSON.parse(sessionStorage.getItem(PENDING_REQUESTS_KEY) || '{}');
      pendingVehicleRequest = saved.vehicle || null;
      pendingSynthesisRequest = saved.synthesis || null;
      pendingMaterialRequest = saved.material || null;
      pendingBattleSuitRequest = saved.battleSuit || null;
      pendingScrapyardRequest = saved.scrapyard || null;
    } catch (_) {}
  }
  function prepareMutationRequest(kind, target, prefix) {
    const current = currentMutationRequest(kind);
    const normalizedTarget = String(target);
    if (current && current.target !== normalizedTarget) return { blocked: true, current };
    if (current) return { ...current, reused: true };
    const next = { requestId: rid(prefix), target: normalizedTarget, session: mutationSession(), createdAt: Date.now() };
    mutationSlot(kind, next);
    persistPendingRequests();
    return next;
  }
  function currentMutationRequest(kind) {
    loadPendingRequests();
    const session = mutationSession();
    let current = mutationSlot(kind);
    if (current && (current.session !== session || Date.now() - Number(current.createdAt || 0) > 86400000)) {
      mutationSlot(kind, null);
      current = null;
      persistPendingRequests();
    }
    return current;
  }
  function clearMutationRequest(kind, requestId) {
    loadPendingRequests();
    const current = mutationSlot(kind);
    if (!current || current.requestId !== requestId) return;
    mutationSlot(kind, null);
    persistPendingRequests();
  }
  const mutationStillProcessing = error => /같은 .*처리 중|처리 중입니다/i.test(String(error?.message || ''));
  const mutationTransportUncertain = error => !Number(error?.status) || mutationStillProcessing(error);
  const mutationRetryMessage = label => `${label} 결과 응답을 아직 확인하지 못했습니다.\n재료·재화가 다시 소모되지 않도록 요청번호를 보존했습니다. 잠시 후 같은 버튼을 누르면 동일 요청을 안전하게 재확인합니다.`;
  const scrapyardTransportUncertain = error => mutationTransportUncertain(error) || error?.retryable === true || error?.code === 'USER_ACTION_IN_PROGRESS' || [408, 425, 429].includes(Number(error?.status)) || Number(error?.status) >= 500;

  async function requestScrapyardResult(ticket, isActive) {
    // A lost POST response may already have committed. Read its receipt before
    // resuming the same request, and let a live 120-second server lease finish.
    const deadline = Date.now() + 150000;
    let readResult = Boolean(ticket.reused), transportFailures = 0;
    for (let attempt = 0; attempt < 100 && Date.now() < deadline; attempt += 1) {
      if (!isActive()) return null;
      let retryAfterMs = 1500;
      try {
        const result = readResult
          ? await api(`scrapyard/v3/result?requestId=${encodeURIComponent(ticket.requestId)}`)
          : await api('scrapyard/v3/run', { method: 'POST', body: JSON.stringify({ difficulty: ticket.target, route: ticket.route, requestId: ticket.requestId }) });
        if (!isActive()) return null;
        if (result.status === 'COMPLETED') return result;
        if (result.status === 'NOT_FOUND') readResult = false;
        else if (result.status === 'RUNNING') {
          if (result.requestId && result.requestId !== ticket.requestId) {
            ticket.requestId = result.requestId;
            ticket.target = String(result.difficulty || ticket.target);
            mutationSlot('scrapyard', { ...ticket });
            persistPendingRequests();
          }
          readResult = result.canResume !== true && result.code !== 'SCRAPYARD_V3_SETTLEMENT_PENDING';
          retryAfterMs = Math.max(1000, Math.min(5000, Number(result.retryAfterMs) || 1500));
        } else throw Object.assign(new Error('원정 결과를 확인하고 있습니다.'), { status: 502 });
        transportFailures = 0;
      } catch (error) {
        if (!scrapyardTransportUncertain(error) || ++transportFailures >= 6) throw error;
        readResult = true;
        retryAfterMs = Math.min(5000, 1000 * transportFailures);
      }
      if (!isActive()) return null;
      await wait(retryAfterMs);
    }
    throw new Error('같은 폐차장 원정의 결과를 확인 중입니다. 요청번호는 보존됩니다.');
  }

  window.matchMedia('(max-width:800px)').addEventListener('change',event => {
    if (!event.matches) { const catalog = document.getElementById('wsRecipeCatalog'); if (catalog) catalog.open = true; }
  });

  const workshopMounted = () => Boolean(document.getElementById('workshopRootV1881'));
  const scrapyardMounted = () => Boolean(document.getElementById('scrapyardRootV1881'));

  window.addEventListener('cnine:route-will-change', () => {
    clearTimeout(evolutionTimer);
    routeEpoch += 1;
    workshopLoadVersion += 1;
    scrapyardLoadVersion += 1;
    scrapyardSyncVersion += 1;
    window.WorkshopAssemblyLive?.cancel();
  });

  function workshopView(_user, {workshopSection: section} = {}) {
    if (['VEHICLE', 'SYNTHESIS'].includes(section) && workshopSection !== section) {
      workshopSection = section;
      recipeQuery = ''; readyOnly = false;
    }
    return `<section class="ws76 ws81-workshop"><div id="workshopRootV1881" class="ws76-root ws81-root"><div class="ws76-loading" role="status"><i></i><b>제작소를 불러오는 중</b><span>제작품과 보유 재료를 확인하고 있습니다.</span></div></div></section>`;
  }

  function scrapyardView() {
    return `<section class="ws76 ws81-scrapyard"><div id="scrapyardRootV1881" class="ws76-root ws81-root"><div class="ws76-loading"><i></i><b>SALVAGE OPERATION</b><span>폐차장 원정 정보를 동기화하고 있습니다.</span></div></div></section>`;
  }

  function workshopHeader() {
    return `<header class="ws76-header ws81-header">
      <div class="ws81-header-code" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 6h18l-4 5H6ZM8 11v4l-4 6h16l-4-6v-4M11 3h7"/></svg></div>
      <div><h1>제작소</h1><p>제작품을 고르고, 재료와 성공 확률을 확인하세요.</p></div>
      <aside>
        <span><img src="/assets/ui/icon-fusion-20261004/coin.webp" alt=""><small>보유 코인</small><b>${fmt(workshopState?.wallet?.coin)}</b></span>
        <span><img src="/assets/items/mercenary-sss-card-shard-v1.png" alt=""><small>카드 조각</small><b>${fmt(workshopState?.wallet?.cardShards)}</b></span>
        <span><img src="/assets/ui/icon-fusion-20261004/master-star.webp" alt=""><small>마스터의 별</small><b>${fmt(workshopState?.wallet?.masterStars)}</b></span>
      </aside>
    </header>`;
  }

  function scrapyardHeader() {
    const {access,deckPower} = scrapyardState;
    return `<header class="sy-header"><div><h1>폐차장 원정</h1><p>구역을 고르고 수호기에서 차량 부품을 회수하세요.</p></div>
      <dl><div><dt>편성 전투력</dt><dd>${fmt(deckPower)}</dd></div><div><dt>오늘 남은 무료 입장</dt><dd>${fmt(access.remainingRuns)} <small>/ ${fmt(access.dailyRuns)}회</small></dd></div></dl></header>`;
  }

  function workshopNav() {
    const sections = [
      ['VEHICLE','차량 제작','assets/ui/workshop/vehicle-part-engine-v1668.png'],
      ['SYNTHESIS','장비 합성','assets/ui/project-v/account-battle-suits/weapons/infinity-ak-v1.png'],
      ['MATERIAL_CRAFT','재료 제작','assets/items/starlight-armor-core-v1749.png'],
      ['BATTLE_SUIT_CRAFT','배틀슈트 제작','assets/ui/project-v/account-battle-suits/suits/z-body-v2124.png'],
      ['SUIT_CORE_SYNTHESIS','슈트코어 합성','assets/items/suit-core-7-20261006.png'],
      ['ITEM_SYNTHESIS','장비 제작','assets/items/weapon-enhancement-scroll-v1.webp'],
      ['MERCENARY_CRAFT','용병 제작','assets/items/sss-limited-shard-20261020/item.webp']
    ];
    return `<nav class="ws76-nav ws81-nav" aria-label="제작소 설비 선택">${sections.map(([key,label,icon]) => `<button type="button" data-ws-section="${key}" class="${workshopSection === key ? 'active' : ''}"><img src="/${icon}" alt="" width="52" height="52" decoding="async"><span><b>${label}</b></span></button>`).join('')}</nav>`;
  }

  function workshopToolbar() {
    return `<div class="ws22-toolbar"><label class="ws22-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/></svg><input id="wsRecipeSearch" type="search" maxlength="80" aria-label="현재 분류 레시피 검색" placeholder="이름 · 결과물 · 재료 검색" value="${esc(recipeQuery)}"></label>${workshopSection !== 'SYNTHESIS' ? `<button type="button" data-ws-ready aria-pressed="${readyOnly}">제작 가능한 것만</button>` : ''}<button type="button" data-ws-reset>필터 초기화</button><button type="button" class="ws22-refresh" data-ws-refresh ${workshopBusy ? 'disabled' : ''}>새로고침</button></div>`;
  }

  function filterRecipes(rows, kind) {
    const pending = currentMutationRequest(kind), pendingId = Number(String(pending?.target || '').split(':')[0]);
    const choice = kind === 'battleSuit' ? battleSuitPayment : payment;
    return rows.filter(row => Number(row.id) === pendingId || (window.WorkshopRecipes.matches(row, recipeQuery) && (!readyOnly || (row.evolutionInput ? materialCraftInfo(row).ready : window.WorkshopRecipes.describe(row, workshopState, choice).ready))));
  }

  function noRecipeMatch() {
    return '<div class="ws22-empty" role="status"><h2>조건에 맞는 레시피가 없습니다</h2><p>검색어를 바꾸거나 필터를 초기화해 전체 레시피를 확인하세요.</p><button type="button" data-ws-clear>전체 레시피 보기</button></div>';
  }

  function vehiclePartsBank() {
    return `<section class="ws81-parts-bank" aria-label="차량 제작 부품 보유량">
      <header><div><small>VEHICLE COMPONENT STORAGE</small><h2>차량 제작 부품</h2></div><p>차량 제작 설비에서만 조회되는 전용 재료입니다.</p></header>
      <div>${PARTS.map(([code, fallbackName, fallbackImage]) => {
        const item = workshopState?.inventory?.[code] || {};
        return `<article data-part-code="${code}"><img decoding="async" src="${esc(asset(item.image_url || fallbackImage))}" alt=""><span><small>보유 부품</small><b>${esc(item.name || fallbackName)}</b></span><strong>${fmt(item.quantity)}</strong></article>`;
      }).join('')}</div>
    </section>`;
  }

  function vehiclePanel() {
    const recipes = filterRecipes((workshopState?.recipes || []).filter(row => row.category === 'VEHICLE'), 'vehicle');
    const pending = currentMutationRequest('vehicle');
    const [pendingRecipeId, pendingPayment] = String(pending?.target || '').split(':');
    if (pending && ['COIN', 'MASTER_STAR'].includes(pendingPayment)) payment = pendingPayment;
    const recipe = recipes.find(row => Number(row.id) === Number(pendingRecipeId)) || recipes.find(row => Number(row.id) === Number(selectedVehicleRecipe)) || recipes[0];
    if (!recipe) return `${vehiclePartsBank()}${noRecipeMatch()}`;
    selectedVehicleRecipe = Number(recipe.id);
    const owned = code => Number(workshopState?.inventory?.[code]?.quantity || 0);
    const info = window.WorkshopRecipes.describe(recipe, workshopState, payment);
    const recovering = pending?.target ? Number(pendingRecipeId) === Number(recipe.id) : false;
    const ready = recovering || info.ready;
    return `${vehiclePartsBank()}<div class="ws76-craft-layout ws81-craft-layout">
      <aside class="ws76-blueprints">
        <small>VEHICLE BLUEPRINTS</small><h2>차량 설계도</h2>
        ${recipes.map(row => `<button type="button" data-recipe="${row.id}" class="${Number(row.id) === Number(recipe.id) ? 'active' : ''}"><img loading="lazy" decoding="async" src="${esc(asset(row.output_image))}" alt=""><span><b>${esc(row.name)}</b><small>${Number(row.success_rate)}% · ${row.owned ? '보유 중' : window.WorkshopRecipes.describe(row, workshopState, payment).ready ? '제작 가능' : '재료 부족'}</small></span></button>`).join('')}
      </aside>
      <section class="ws76-vehicle-stage">
        <header><div><small>선택한 제작 설계도</small><h2>${esc(recipe.name)}</h2><p>${esc(recipe.description)}</p></div><em>성공 확률 ${Number(recipe.success_rate)}%</em></header>
        <div class="ws76-vehicle-preview"><i></i><img decoding="async" src="${esc(asset(recipe.output_image))}" alt=""><span>${esc(recipe.output_name)} · PVE +${fmt(recipe.output_pve)}</span></div>
        <h3 class="ws26-cost-heading">1회 제작 소모량</h3><div class="ws76-material-grid">${window.WorkshopRecipes.costRows(info.rows.filter(row => !['COIN','MASTER_STAR','CARD_SHARD'].includes(row.code)))}</div>
        ${recipe.payment_mode === 'COIN_OR_MASTER_STAR' ? `<div class="ws76-pay" role="group" aria-label="결제 재화 선택"><button type="button" data-pay="COIN" class="${payment === 'COIN' ? 'active' : ''}">코인 ${fmt(recipe.coin_cost)}</button><button type="button" data-pay="MASTER_STAR" class="${payment === 'MASTER_STAR' ? 'active' : ''}">마스터의 별 ${fmt(recipe.master_star_cost)}</button></div>` : ''}<div class="ws22-vehicle-costs">${window.WorkshopRecipes.costRows(info.rows.filter(row => ['COIN','MASTER_STAR','CARD_SHARD'].includes(row.code)))}</div>
        <p class="ws22-risk">실패 시에도 선택한 재화와 투입 재료는 소모됩니다.</p>
        ${!ready && !recipe.owned ? `<p class="ws22-status">${esc(info.shortage)}</p>` : ''}
        <button type="button" id="wsVehicleCraft" class="ws76-primary" ${ready && !workshopBusy ? '' : 'disabled'}>${workshopBusy ? '조립 공정 진행 중' : recovering ? '이전 차량 제작 결과 확인' : recipe.owned ? '이미 보유한 차량' : '차량 조립 시작'}</button>
      </section>
    </div>`;
  }

  const synthStockLabel = (recipe, quantity = Number(recipe?.quantity || 0)) => `${fmt(quantity)}개${recipe?.quantity_capped ? ' 이상' : ''}`;
  const synthRequired = recipe => Math.max(1, Number(recipe?.input_quantity || 3));
  const synthMaterialRequired = recipe => String(recipe?.material_code || '').trim() ? Math.max(1, Number(recipe?.material_quantity || 1)) : 0;
  const synthMaterialOwned = recipe => Math.max(0, Number(recipe?.material_owned || 0));
  const canSynthesize = recipe => Number(recipe?.quantity || 0) >= synthRequired(recipe) && (!synthMaterialRequired(recipe) || Number(recipe?.material_active) === 1 && synthMaterialOwned(recipe) >= synthMaterialRequired(recipe));
  const synthMaxAttempts = recipe => Math.min(MAX_EQUIPMENT_SYNTHESIS_ATTEMPTS, Math.floor(Number(recipe?.quantity || 0) / synthRequired(recipe)), synthMaterialRequired(recipe) ? Math.floor(synthMaterialOwned(recipe) / synthMaterialRequired(recipe)) : MAX_EQUIPMENT_SYNTHESIS_ATTEMPTS);
  const synthShortage = recipe => {
    const shortages = [], equipmentMissing = Math.max(0, synthRequired(recipe) - Number(recipe?.quantity || 0)), materialRequired = synthMaterialRequired(recipe), materialMissing = Math.max(0, materialRequired - synthMaterialOwned(recipe));
    if (equipmentMissing) shortages.push(`${String(recipe?.name || '장비')} ${fmt(equipmentMissing)}개`);
    if (materialRequired && (Number(recipe?.material_active) !== 1 || materialMissing)) shortages.push(`${String(recipe?.material_name || recipe?.material_code || '추가 재료')} ${fmt(materialMissing || materialRequired)}개`);
    return shortages.join(' · ') || '합성 가능';
  };

  function pendingSynthesisSelection() {
    const rawTarget = String(currentMutationRequest('synthesis')?.target || '');
    const [rawRecipeId, rawAttempts] = rawTarget.split(':');
    return {
      rawTarget,
      recipeId: Number(rawRecipeId || 0),
      attempts: Math.max(1, Math.min(MAX_EQUIPMENT_SYNTHESIS_ATTEMPTS, Math.floor(Number(rawAttempts) || 1)))
    };
  }

  function synthesisRows() {
    const all = workshopState?.synthesis || [];
    const pendingId = pendingSynthesisSelection().recipeId;
    const rows = synthesisMode === 'READY' ? all.filter(row => canSynthesize(row) || Number(row.recipe_id) === pendingId) : all;
    return rows.filter(row => Number(row.recipe_id) === pendingId || (window.WorkshopRecipes.matches(row, recipeQuery) && (!readyOnly || canSynthesize(row))));
  }

  function lineageItem(recipe) {
    const available = canSynthesize(recipe), maxAttempts = synthMaxAttempts(recipe);
    return `<button type="button" data-synth="${recipe.recipe_id}" class="ws81-lineage-item ${Number(recipe.recipe_id) === Number(selectedSynthesisRecipe) ? 'active' : ''} ${available ? 'ready' : 'locked'}"><img loading="lazy" decoding="async" src="${esc(asset(recipe.output_image))}" alt=""><span><b>${esc(recipe.output_name)}</b><small>${Number(recipe.success_rate ?? 100)}% · ${available ? `최대 ${fmt(maxAttempts)}회 가능` : '재료 부족'}</small><small>투입: ${esc(recipe.name)} × ${fmt(synthRequired(recipe))}</small></span></button>`;
  }

  function synthesisDetail(recipe) {
    const required = synthRequired(recipe), materialRequired = synthMaterialRequired(recipe);
    const materialOwned = synthMaterialOwned(recipe), available = canSynthesize(recipe);
    const maxAttempts = synthMaxAttempts(recipe), recovering = pendingSynthesisSelection().recipeId === Number(recipe.recipe_id);
    const rows = [{code:'EQUIPMENT',name:recipe.name,image:recipe.image_url,owned:Number(recipe.quantity || 0),required}];
    if (materialRequired) rows.push({code:recipe.material_code,name:recipe.material_name || recipe.material_code,image:recipe.material_image,owned:materialOwned,required:materialRequired});
    return `<section class="ws78-synth-stage ws81-synth-detail"><div class="ws27-synth-requirements">
      <h3>1회 합성 소모량</h3>${window.WorkshopRecipes.costRows(rows.map(row => ({...row,missing:Math.max(0,row.required-row.owned)})))}
      <p class="ws22-status">${available ? '필요한 장비와 재료가 준비되었습니다.' : esc(synthShortage(recipe))}</p>
      <div class="ws27-bulk"><b>일괄 ${fmt(maxAttempts)}회 가능</b><span>장비 ${fmt(required*maxAttempts)}개${materialRequired ? ` · ${esc(recipe.material_name || recipe.material_code)} ${fmt(materialRequired*maxAttempts)}개` : ''} 소모</span><small>장착·강화 장비 제외 · 매회 독립 판정</small></div>
      <p class="ws78-risk">실패한 회차도 투입 장비${materialRequired ? '와 추가 재료' : ''}는 소모됩니다. 일괄 합성 후 남은 장비 ${synthStockLabel(recipe,Math.max(0,Number(recipe.quantity || 0)-required*maxAttempts))}${materialRequired ? `와 재료 ${fmt(Math.max(0,materialOwned-materialRequired*maxAttempts))}개` : ''}는 유지됩니다.</p>
      <div class="ws81-synth-actions"><button type="button" id="wsSynthStart" class="ws76-primary" ${workshopBusy || (!available && !recovering) ? 'disabled' : ''}>${workshopBusy ? '계보 재검증 중' : recovering ? '이전 장비 합성 결과 확인' : '1회 합성'}</button><button type="button" id="wsSynthBulk" class="ws76-primary ws81-bulk-button" data-synth-attempts="${maxAttempts}" ${workshopBusy || recovering || maxAttempts < 2 ? 'disabled' : ''}>${workshopBusy ? '계보 재검증 중' : recovering ? '이전 결과 확인 후 이용' : maxAttempts > 1 ? `${fmt(maxAttempts)}회 중복 전부 합성` : '일괄 합성 재료 부족'}</button></div>
    </div></section>`;
  }

  function synthesisPanel() {
    const all = workshopState?.synthesis || [];
    const readyCount = all.filter(canSynthesize).length;
    const visible = synthesisRows();
    let recipe = visible.find(row => Number(row.recipe_id) === Number(selectedSynthesisRecipe)) || visible[0];
    if (recipe) selectedSynthesisRecipe = Number(recipe.recipe_id);
    return `<div class="ws76-synth ws81-synth">
      <header class="ws81-synth-command">
        <div><small>EQUIPMENT SYNTHESIS ARCHIVE</small><h2>장비 합성 계보</h2><p>장착·강화 장비는 제외합니다. 대량 보유는 2,001개 이상으로 표시하며, 합성 직전에 다시 검증합니다.</p></div>
        <div class="ws81-synth-modes" role="tablist" aria-label="합성 계보 보기 방식">
          <button type="button" role="tab" data-synth-mode="READY" aria-selected="${synthesisMode === 'READY'}" class="${synthesisMode === 'READY' ? 'active' : ''}"><span>활성화</span><b>${fmt(readyCount)}</b><small>지금 합성 가능</small></button>
          <button type="button" role="tab" data-synth-mode="ALL" aria-selected="${synthesisMode === 'ALL'}" class="${synthesisMode === 'ALL' ? 'active' : ''}"><span>전체보기</span><b>${fmt(all.length)}</b><small>공개 계보 전체</small></button>
        </div>
      </header>
      ${visible.length ? `<section class="ws81-lineage-browser"><header><div><small>${synthesisMode === 'READY' ? 'ACTIVE LINEAGES' : 'FULL LINEAGE ARCHIVE'}</small><h3>${synthesisMode === 'READY' ? '현재 합성 가능한 계보' : '전체 장비 합성 계보'}</h3></div><span>${fmt(visible.length)}개 계보</span></header><div class="ws81-lineage-list">${visible.map(lineageItem).join('')}</div></section>${synthesisDetail(recipe)}` : `<section class="ws81-no-ready"><span>ACTIVE LINEAGE 0</span><h3>현재 바로 합성 가능한 장비가 없습니다.</h3><p>장착 중인 장비는 재료 수량에서 제외됩니다. 전체 계보에서 필요한 장비와 부족 수량을 확인할 수 있습니다.</p><button type="button" data-synth-show-all>전체 계보 보기</button></section>`}
    </div>`;
  }

  function materialCraftInfo(recipe) {
    const bulk = ['MATERIAL_CRAFT', 'SUIT_CORE_SYNTHESIS'].includes(recipe.category) && recipe.output_type === 'INVENTORY_ITEM';
    const pending = currentMutationRequest('material');
    const [pendingId, pendingPayment, pendingAttempts, pendingInstance] = String(pending?.target || '').split(':');
    const recovering = pendingId === String(recipe.id);
    const attempts = recovering ? Number(pendingAttempts || 1) : bulk ? requestedMaterialAttempts : 1;
    const choice = recovering ? pendingPayment : payment;
    const valid = Number.isInteger(attempts) && attempts >= 1 && attempts <= MAX_MATERIAL_CRAFT_ATTEMPTS;
    const info = window.WorkshopRecipes.describe(recipe, workshopState, choice, valid ? attempts : 1);
    const omega = recipe.code === 'WORKSHOP_AWAKENED_OMEGA';
    const evolution = Boolean(recipe.evolutionInput);
    const progress = workshopState.evolutionCraft;
    let evolutionBlock = '';
    if (evolution) {
      if (!progress) evolutionBlock = '제작 정보를 다시 불러오세요.';
      else if (workshopNow() < progress.opensAt || (workshopNow() < progress.nextAvailableAt && recipe.code !== progress.retryRecipeCode)) {
        evolutionBlock = (progress.retryRecipeCode ? '다른 용병은 ' : '') + koreanTime(progress.nextAvailableAt) + ' (한국시간)부터 제작할 수 있습니다.';
      }
      else evolutionBlock = progress.inputs[recipe.evolutionInput.code]?.blockedReason || '';
    }
    const equipment = recipe.category === 'ITEM_SYNTHESIS' && recipe.output_type === 'EQUIPMENT';
    const candidates = equipment ? (workshopState.equipmentCraft?.instances || []).filter(row => window.WorkshopRecipes.equipmentInputs(recipe.equipmentCraft).some(item=>item.id===Number(row.equipmentId)) && Number(row.level??10) === Number(recipe.equipmentCraft?.requiredLevel??10)) : [];
    if (equipment) selectedCraftInstance = recovering ? pendingInstance || '' : candidates.some(row => row.id === selectedCraftInstance) ? selectedCraftInstance : candidates[0]?.id || '';
    const pity = (evolution ? progress : omega ? workshopState.awakenedOmegaCraft : workshopState.equipmentCraft?.pity?.[recipe.id]) || {failures:0,pityAfter:recipe.craftPityAfter??recipe.equipmentCraft?.pityAfter,guaranteed:false};
    const unit = window.WorkshopRecipes.describe(recipe, workshopState, choice);
    const maxAttempts = Math.max(0, Math.min(MAX_MATERIAL_CRAFT_ATTEMPTS, ...unit.rows.filter(row => row.required > 0).map(row => Math.floor(Math.min(row.owned, Number.MAX_SAFE_INTEGER) / row.required))));
    return {...info, omega, evolution, equipment, candidates, instanceId:equipment ? selectedCraftInstance : null, pity, bulk, attempts, maxAttempts, recovering, valid, ready:valid && info.ready && !evolutionBlock && (!omega || Boolean(workshopState.awakenedOmegaCraft && !workshopState.awakenedOmegaCraft.blockedReason)) && (!equipment || Boolean(recipe.equipmentCraft && selectedCraftInstance)),
      shortage:valid ? (evolutionBlock || omega && workshopState.awakenedOmegaCraft?.blockedReason || info.shortage) : '제작 횟수를 1~100회 사이의 정수로 입력하세요.'};
  }

  function equipmentCraftPanel(recipe, recipes, info) {
    const policy = recipe.equipmentCraft, name = recipe.output_name || recipe.name;
    const level=Number(policy?.requiredLevel??10),costNames=Number(recipe.master_star_cost)>0?'재료·마스터의 별·코인':'재료·코인';
    if (!policy) return '<section class="ws22-empty"><h2>장비 조합식 설정 중</h2><p>투입 장비와 천장 기준을 설정한 뒤 제작할 수 있습니다.</p></section>';
    const {pity, recovering} = info;
    const inputOptions=window.WorkshopRecipes.equipmentInputs(policy),selectedEquipment=info.candidates.find(row=>row.id===info.instanceId);
    const inputFor=row=>inputOptions.find(item=>item.id===Number(row?.equipmentId))||inputOptions[0]||{name:policy.inputName,image:policy.inputImage};
    const selectedInput=inputFor(selectedEquipment);
    const failureDescription=policy.failureInputPolicy==='CONSUME'?(policy.failureRepairable?`실패 시 +${level} 장비가 소모되며 리페어권으로 복구할 수 있습니다.`:`실패 시 +${level} 장비가 소모됩니다.`):`실패 시 +${level} 장비는 보존됩니다.`;
    const progress = Math.min(100, Math.max(0, pity.failures / policy.pityAfter * 100));
    return `<div class="ws22-item-layout"><aside class="ws22-recipe-list" aria-label="장비제작 조합식 목록">${recipes.map(row=>`<button type="button" data-material-recipe="${row.id}" class="${row.id===recipe.id?'active':''}" aria-pressed="${row.id===recipe.id}"><img src="${esc(asset(row.output_image))}" alt="" loading="lazy"><span><b>${esc(row.output_name||row.name)}</b><small>${workshopState.equipmentCraft?.pity?.[row.id]?.guaranteed?'이번 제작 100%':'기본 성공률 '+Number(row.success_rate)+'%'}</small></span></button>`).join('')}</aside><section class="ws22-item-stage ws28-equipment-stage ${pity.guaranteed ? 'is-guaranteed' : ''}">
      <header class="ws22-item-head"><div><small>+${level} EQUIPMENT FORGE</small><h2>${esc(name)}</h2><p>+${level} 장비와 ${costNames}을 사용합니다. ${failureDescription}</p></div><div class="ws22-rate"><small>${pity.guaranteed ? '천장 도달 · 이번 제작' : '기본 성공 확률'}</small><b>${pity.guaranteed ? 100 : Number(recipe.success_rate)}%</b></div></header>
      <div class="ws28-forge-chain"><figure><span class="ws28-forge-tag">투입 장비 · ${policy.failureInputPolicy==='CONSUME'?`+${level} 소모 주의`:`+${level} 보존`}</span><img src="${esc(asset(selectedInput.image))}" alt="${esc(selectedInput.name)}"><figcaption><b>+${level} ${esc(selectedInput.name)}</b><small>${policy.failureInputPolicy==='CONSUME'?(policy.failureRepairable?'실패 시 소모 · 리페어 복구 가능':`실패 시 투입 +${level} 장비 소모`):'실패 시 장비·강화 단계 보존'}</small></figcaption></figure><span class="ws28-forge-arrow" aria-hidden="true">→</span><figure><span class="ws28-forge-tag">제작 결과</span><img src="${esc(asset(recipe.output_image))}" alt="${esc(name)}"><figcaption><b>${esc(name)}</b><small>성공 시 투입 장비 소모 · 결과 +0</small></figcaption></figure></div>
      <section class="ws28-forge-pity" aria-live="polite"><div><span>${pity.guaranteed ? '확정 제작 준비 완료' : '실패 누적 천장'} · 최대 ${fmt(policy.pityAfter+1)}회</span><strong>${fmt(pity.failures)}<small> / ${fmt(policy.pityAfter)}회</small></strong></div><div class="ws28-pity-track" role="progressbar" aria-label="실패 누적" aria-valuemin="0" aria-valuemax="${policy.pityAfter}" aria-valuenow="${Math.min(policy.pityAfter,pity.failures)}"><i style="width:${progress}%"></i></div><p>${pity.guaranteed ? '<b>이번 제작은 100% 성공합니다.</b>' : `실패 ${fmt(Math.max(0,policy.pityAfter-pity.failures))}회 추가 누적 후, 다음 제작이 100% 성공합니다.`} 재접속·장비 교체 후에도 유지되며 성공 시 초기화됩니다.</p></section>
      <div class="ws28-forge-config"><label for="wsCraftEquipment">투입할 +${level} 장비 선택</label><select id="wsCraftEquipment" ${workshopBusy || recovering ? 'disabled' : ''}>${info.candidates.length ? info.candidates.map(row=>`<option value="${esc(row.id)}" ${row.id===info.instanceId?'selected':''}>+${level} ${esc(inputFor(row).name)} · #${esc(row.id)}</option>`).join('') : `<option value="">사용 가능한 +${level} 장비 없음</option>`}</select><small>${inputOptions.length>1?'두 종류 중 장비 1개를 선택해 투입합니다. ':''}장착한 장비는 표시하지 않습니다.${workshopState.equipmentCraft?.capped ? ' 사용 가능한 장비 중 앞 1,000개를 표시합니다.' : ''}</small><h3>1회 제작 비용</h3><div class="ws28-forge-costs">${window.WorkshopRecipes.costRows(info.rows.filter(row=>row.code!=='EQUIPMENT'))}</div><p class="ws22-status">${recovering ? '이전 제작 결과를 확인합니다. 같은 요청으로 중복 차감되지 않습니다.' : info.ready ? '장비와 제작 재료가 준비되었습니다.' : esc(info.shortage || `대상 +${level} 장비를 선택하세요.`)}</p></div>
      <footer class="ws22-item-footer"><p class="ws22-risk"><b class="${policy.failureInputPolicy==='CONSUME'?'ws28-forge-policy-danger':''}">실패 시 +${level} 장비 ${policy.failureInputPolicy==='CONSUME'?'소모':'보존'}</b>${policy.failureInputPolicy==='CONSUME'&&policy.failureRepairable?`<br>소모된 +${level} 장비는 강화 센터의 파괴 기록에서 리페어권으로 복구할 수 있습니다.`:''}<br>${costNames}은 결과와 관계없이 소모됩니다. 천장 제작에도 동일한 비용이 필요합니다.</p><button type="button" id="wsMaterialCraft" class="ws76-primary" ${workshopBusy || (!info.ready && !recovering) ? 'disabled' : ''}>${workshopBusy ? '제작 결과 확인 중' : recovering ? '이전 제작 결과 확인' : pity.guaranteed ? '100% 확정 제작' : '장비 제작 · 성공률 ' + Number(recipe.success_rate) + '%'}</button></footer>
    </section></div>`;
  }

  function kaironCraftPanel(recipe) {
    const stock=recipe?.craftStock,soldOut=stock?.soldOut===true;
    const locked=!recipe||recipe.craftLocked||!recipe.is_active||!stock,info=recipe?materialCraftInfo(recipe):null;
    const recovering=info?.recovering,rate=recipe?.success_rate;
    const stockText=stock?`<span>서버 전체 ${fmt(stock.limit)}장 한정</span><strong>남은 ${fmt(stock.remaining)}장 <small>/ ${fmt(stock.limit)}장</small></strong>`:'<span>남은 수량 확인 중</span>';
    return `<section class="ws-kairon-forge" aria-label="카이론 용병 제작"><div class="ws-kairon-art"><img src="/assets/ui/project-v/mercenaries/kairon-20261014/source-art.png" alt="쌍우지를 사격하는 장발의 카이론"><span>SSS <small>LIMITED</small></span></div><div class="ws-kairon-contract"><small>CRAFT EXCLUSIVE · 흑탄의 집행관</small><h2>카이론</h2><p class="ws-kairon-lead">두 개의 총구. 하나의 섬멸 명령.</p><div class="ws-kairon-facts"><span>제작 전용</span><span>팩 획득 불가</span>${recipe?.output_pve?`<span>전투력 ${fmt(recipe.output_pve)}</span>`:''}</div><p class="ws-kairon-stock" aria-live="polite">${stockText}</p><p>직선 일제사격과 양자 탄도 폭쇄로 적진을 제압합니다.</p><div class="ws-kairon-condition"><b>${soldOut?'한정 제작 종료':locked?'제작 잠금':'계약 제작 조건'}</b><span>${rate==null?'성공 확률 미설정':`성공 확률 ${rate}%`}</span></div>${locked?`<p class="ws-kairon-lock">${esc(recipe?.lockReason||(!stock?'제작 수량을 확인한 뒤 다시 시도해 주세요.':'제작 재료·수량·비용·성공 확률을 준비 중입니다. 조건 설정이 완료되면 제작할 수 있습니다.'))}</p>`:window.WorkshopRecipes.costRows(info.rows)}<button id="wsMaterialCraft" type="button" class="ws76-primary" ${workshopBusy||!recovering&&(locked||!info?.ready)?'disabled':''}>${workshopBusy?'제작 결과 확인 중':recovering?'이전 제작 결과 확인':soldOut?'한정 수량 소진':locked?'제작 잠금':info.ready?'카이론 제작':'재료 또는 재화 부족'}</button><small class="ws-kairon-note">${locked?'제작 잠금 중에는 재료와 재화가 소모되지 않습니다.':'성공·실패 모두 표시된 재료와 비용을 소모합니다. 성공 시 카이론 1장을 획득하며, 남은 수량이 줄어듭니다.'}</small></div></section>`;
  }


  function jokroCraftPanel(recipe) {
    const stock=recipe.craftStock,info=materialCraftInfo(recipe),soldOut=stock?.soldOut===true;
    const locked=recipe.craftLocked||!recipe.is_active||!stock,recovering=info.recovering;
    const readyCosts=recipe.coin_cost!==null&&recipe.master_star_cost!==null&&recipe.materials.every(m=>m.quantity!==null);
    return `<section class="ws-kairon-forge ws-jokro-forge" aria-label="족로 용병 제작"><div class="ws-kairon-art"><img src="/${esc(recipe.output_image)}" alt="족로 승인 원화"><span>SSS <small>LIMITED</small></span></div><div class="ws-kairon-contract"><small>EMERALD DRAGON · 청룡의 발도</small><h2>족로</h2><p class="ws-kairon-lead">청룡의 기운을 깨우는 한 번의 발도.</p><p class="ws-jokro-facts">SSS 리미티드 · 전투력 ${fmt(recipe.output_pve)}<br>제작 한도는 팩 한도와 별도로 집계됩니다.</p><p class="ws-kairon-stock" aria-live="polite">${stock?`<span>서버 전체 ${fmt(stock.limit)}장 제작 한정</span><strong>남은 ${fmt(stock.remaining)}장 <small>/ ${fmt(stock.limit)}장</small></strong>`:'<span>남은 수량 확인 중</span>'}</p><div class="ws-kairon-condition"><b>${soldOut?'한정 제작 종료':locked?'제작 준비 · OFF':'1회 제작 조건'}</b><span>${recipe.success_rate==null?'성공 확률 미설정':`성공 확률 ${recipe.success_rate}%`}</span></div>${readyCosts?window.WorkshopRecipes.costRows(info.rows):''}${locked?`<p class="ws-kairon-lock">${esc(recipe.lockReason||'제작 준비 중')}</p>`:''}<button id="wsMaterialCraft" type="button" class="ws76-primary" ${workshopBusy||!recovering&&(locked||!info.ready)?'disabled':''}>${workshopBusy?'제작 결과 확인 중':recovering?'이전 제작 결과 확인':soldOut?'한정 수량 소진':locked?'제작 준비 중':info.ready?'족로 제작':'재료 또는 재화 부족'}</button><small class="ws-kairon-note">성공·실패 모두 표시된 재료와 비용을 소모합니다.<br>성공 시 족로 1장 획득 · 제작 성공분만 한도에서 차감됩니다.${locked?'<br>현재 제작 OFF · 재료와 재화가 소모되지 않습니다.':''}</small></div></section>`;
  }

  function primeCraftPanel(recipe) {
    const material=recipe.materials.find(m=>m.item_code==='MERCENARY_PRIME_DEPLETED_CARD');
    const owned=workshopState?.inventory?.[material?.item_code]?.quantity||0;
    const info=materialCraftInfo(recipe),locked=recipe.craftLocked||!recipe.is_active;
    const readyCosts=recipe.coin_cost!==null&&recipe.master_star_cost!==null&&recipe.materials.every(m=>m.quantity!==null);
    return `<section class="ws-kairon-forge ws-prime-forge cn-command-ui" aria-label="프라임 레퀴엠 용병 제작"><div class="ws-kairon-art"><img src="/${esc(recipe.output_image)}" alt="프라임 레퀴엠"><span>SSS <small>LIMITED</small></span></div><div class="ws-kairon-contract cn-ui-panel"><small>PRIME REQUIEM · 용병 제작</small><h2>프라임 레퀴엠</h2><p class="ws-kairon-lead">잠든 프라임의 기운을 되살립니다.</p><p class="ws-jokro-facts">SSS 리미티드 · 전투력 ${fmt(recipe.output_pve)}</p><div class="ws-prime-material"><img src="/${esc(material?.image_url)}" alt="기운잃은 프라임 카드"><div><b>기운잃은 프라임 카드</b><span>블러드문팩 획득 재료 · 보유 ${fmt(owned)}장</span><span>필요 수량 ${material?.quantity==null?'미정':fmt(material.quantity)+'장'}</span></div><strong aria-hidden="true">→</strong><span>프라임 레퀴엠<br>완제 용병 카드</span></div><div class="ws-kairon-condition"><b>${locked?'제작 준비 · OFF':'1회 제작 조건'}</b><span>${recipe.success_rate==null?'성공 확률 미정':`성공 확률 ${recipe.success_rate}%`}</span></div>${readyCosts?window.WorkshopRecipes.costRows(info.rows):'<p class="ws-kairon-lock">추가 비용 미정</p>'}${locked?`<p class="ws-kairon-lock">${esc(recipe.lockReason||'제작 준비 중')}</p>`:''}<button id="wsMaterialCraft" type="button" class="ws76-primary cn-ui-button primary" ${workshopBusy||!info.recovering&&(locked||!info.ready)?'disabled':''}>${workshopBusy?'제작 결과 확인 중':info.recovering?'이전 제작 결과 확인':locked?'제작 잠금':info.ready?'프라임 레퀴엠 제작':'재료 또는 재화 부족'}</button><small class="ws-kairon-note">${locked?'제작 잠금 중에는 재료와 재화가 소모되지 않습니다.':'성공·실패 모두 표시된 재료와 비용을 소모합니다. 성공 시 프라임 레퀴엠 1장을 획득합니다.'}</small></div></section>`;
  }

  function awakenedOmegaCraftPanel(recipe) {
    const info=materialCraftInfo(recipe),pity=info.pity,locked=recipe.craftLocked||!recipe.is_active;
    const failures=Number(pity.failures||0),guaranteed=pity.guaranteed===true;
    return `<section class="ws-kairon-forge ws-omega-forge cn-command-ui" aria-label="각성 오메가 용병 제작"><div class="ws-kairon-art"><img src="${esc(asset(recipe.output_image))}" alt="각성 오메가"><span>SSS <small>LIMITED</small></span></div><div class="ws-kairon-contract cn-ui-panel"><small>AWAKENED OMEGA · 용병 제작</small><h2>각성 오메가</h2><p class="ws-jokro-facts">SSS 리미티드 · 전투력 ${fmt(recipe.output_pve)}</p><div class="ws-kairon-condition"><b>1회 제작 조건</b><span>${guaranteed?'천장 도달 · 이번 성공률 100%':'기본 성공률 10%'}</span></div>${window.WorkshopRecipes.costRows(info.rows)}<section class="ws28-forge-pity" aria-live="polite"><div><span>실패 누적</span><strong>${failures}<small> / 10회</small></strong></div><div class="ws28-pity-track" role="progressbar" aria-label="각성 오메가 실패 누적" aria-valuemin="0" aria-valuemax="10" aria-valuenow="${failures}"><i style="width:${failures*10}%"></i></div><p>${guaranteed?'<b>이번 제작은 100% 성공합니다.</b>':'10회 연속 실패하면 11회째 제작은 확정 성공합니다.'}<br>계정별 누적 · 재접속 후에도 유지 · 성공 시 초기화</p></section>${locked?`<p class="ws-kairon-lock">${esc(recipe.lockReason)}</p>`:info.shortage?`<p class="ws-kairon-lock">${esc(info.shortage)}</p>`:''}<button id="wsMaterialCraft" type="button" class="ws76-primary cn-ui-button primary" ${workshopBusy||!info.recovering&&(locked||!info.ready)?'disabled':''}>${workshopBusy?'제작 결과 확인 중':info.recovering?'이전 제작 결과 확인':locked?'제작 잠금':guaranteed?'100% 확정 제작':'각성 오메가 제작 · 10%'}</button><small class="ws-kairon-note">성공·실패 모두 오메가-X 50장과 100조 코인을 소모합니다.<br>확정 제작에도 같은 비용이 필요하며, 성공 시 각성 오메가 1장을 획득합니다.<br>보유 오메가-X가 정확히 50장이면 PVE·PVP 편성을 먼저 해제하세요. 저장된 성장 상태는 유지됩니다.</small></div></section>`;
  }

  function evolutionCraftPanel(recipe) {
    const info = materialCraftInfo(recipe), {pity} = info, name = esc(recipe.output_name), input = esc(recipe.evolutionInput.name);
    const rate = pity.guaranteed ? 100 : Number(recipe.success_rate);
    return `<section class="ws-kairon-forge ws-omega-forge cn-command-ui" aria-label="${name} 용병 제작">
      <div class="ws-kairon-art"><img src="${esc(asset(recipe.output_image))}" alt="${name}"><span>SSS <small>LIMITED</small></span></div>
      <div class="ws-kairon-contract cn-ui-panel"><h2>${name}</h2><p class="ws-jokro-facts">경매장 등록 불가 · 실패 시 같은 용병 즉시 재도전 · 성공 후 4주 대기</p>
      <div class="ws-kairon-condition"><b>1회 제작 재료</b><span>이번 성공률 ${rate}%</span></div>
      ${window.WorkshopRecipes.costRows(info.rows)}
      <p>실패하면 21레벨 ${input}은 보존됩니다. 1레벨 중복카드와 재화는 매 시도 소모됩니다.</p>
      <section class="ws28-forge-pity" aria-live="polite"><div><span>세 용병 공통 연속 실패</span><strong>${fmt(pity.failures)}<small> / ${fmt(pity.pityAfter)}회</small></strong></div>
      <p>${pity.guaranteed?'이번 제작은 확정 성공합니다.':'10회 연속 실패하면 11번째 제작은 확정 성공합니다.'} 성공하면 누적이 초기화됩니다.</p></section>
      ${info.shortage?`<p class="ws-kairon-lock">${esc(info.shortage)}</p>`:''}
      <button id="wsMaterialCraft" type="button" class="ws76-primary cn-ui-button primary" ${workshopBusy||!info.recovering&&!info.ready?'disabled':''}>${info.recovering?'이전 제작 결과 확인':name+' 제작 · '+rate+'%'}</button></div></section>`;
  }

  function ryujinCraftPanel(recipe) {
    const info=materialCraftInfo(recipe),name=esc(recipe.output_name);
    const locked=recipe.craftLocked||!recipe.is_active;
    const available=info.recovering||(!locked&&info.ready);
    const button=info.recovering?'이전 제작 결과 확인':locked?'제작 잠금':info.ready?'류진 제작':'재료 또는 재화 부족';
    return `<section class="ws-kairon-forge cn-command-ui" aria-label="${name} 용병 제작">
      <div class="ws-kairon-art"><img src="${esc(asset(recipe.output_image))}" alt="${name}"><span>SSS <small>LIMITED</small></span></div>
      <div class="ws-kairon-contract cn-ui-panel"><h2>${name}</h2><p>종언의 주파수 레이드 재료로 제작하는 SSS 리미티드 용병입니다.</p>
      <div class="ws-kairon-condition"><b>1회 제작 조건</b><span>성공률 ${Number(recipe.success_rate)}% · 천장 없음</span></div>
      ${window.WorkshopRecipes.costRows(info.rows)}
      <p class="ws-kairon-note">성공하면 류진 1장을 획득합니다. 실패해도 표시된 재료와 재화를 모두 소모합니다.</p>
      <button id="wsMaterialCraft" type="button" class="ws76-primary" ${workshopBusy||!available?'disabled':''}>${workshopBusy?'제작 결과 확인 중':button}</button></div></section>`;
  }

  function mercenaryCraftSelector(recipes,selectedId) {
    if(!recipes.length)return '';
    return `<nav class="ws-mercenary-select cn-command-ui" aria-label="제작할 용병 선택">${recipes.map(r=>`<button type="button" class="cn-ui-button${Number(r.id)===selectedId?' primary':''}" data-material-recipe="${r.id}" aria-pressed="${Number(r.id)===selectedId}"><img src="/${esc(r.output_image)}" alt="" loading="lazy" decoding="async"><span><b>${esc(r.output_name)}</b><small>${r.evolutionInput?'21레벨 '+esc(r.evolutionInput.name):r.craftScope==='AWAKENED_OMEGA'?'오메가-X 카드':r.craftScope==='PRIME_MATERIAL'?'기운잃은 프라임 카드':r.craftScope==='SSS_LIMITED_SHARD'?'리미티드 조각':r.craftScope==='RYUJIN'?'종언 레이드 재료':'일반 조각'}</small><small>${r.craftStock?.soldOut?'한정 수량 소진':r.craftLocked?'제작 OFF':(r.evolutionInput||r.craftScope==='RYUJIN')?(materialCraftInfo(r).ready?'제작 가능':'제작 조건 확인'):['AWAKENED_OMEGA','PRIME_MATERIAL'].includes(r.craftScope)?'제작 가능':`남은 ${fmt(r.craftStock?.remaining)} / ${fmt(r.craftStock?.limit)}장`}</small></span></button>`).join('')}</nav>`;
  }

  function limitedShardCraftPanel(recipe) {
    const stock=recipe.craftStock,info=materialCraftInfo(recipe),soldOut=stock?.soldOut===true;
    const locked=recipe.craftLocked||!recipe.is_active||!stock,name=recipe.output_name;
    const readyCosts=recipe.coin_cost!==null&&recipe.master_star_cost!==null&&recipe.materials.every(m=>m.quantity!==null);
    const restriction=recipe.output_ref==='V-987'?'시라누이는 준장(Lv.215) 이상이거나 버스기사 칭호를 보유하면 편성할 수 있습니다.':'';
    return `<section class="cn-command-ui ws-shard-craft" aria-label="${esc(name)} SSS 리미티드 조각 제작"><div class="cn-ui-panel ws-shard-art"><img src="/${esc(recipe.output_image)}" alt="${esc(name)} 승인 원화"></div><div class="cn-ui-panel ws-shard-contract"><small>SSS LIMITED · SHARD CRAFT</small><h2>${esc(name)}</h2><p>SSS 리미티드 조각 전용 제작 · 전투력 ${fmt(recipe.output_pve)}</p><div class="shard-craft-stock" aria-live="polite"><h3>SSS 리미티드 조각 발행수량</h3><p>한도 ${fmt(stock?.limit)}장 · 제작 발행 ${fmt(stock?.crafted)}장</p><strong>남은 ${fmt(stock?.remaining)}장</strong><small>일반 조각 제작·팩·직접 지급과 별도</small></div><p>${recipe.success_rate==null?'성공 확률 미설정':`성공 확률 ${recipe.success_rate}%`}</p>${readyCosts?window.WorkshopRecipes.costRows(info.rows):''}${locked?`<p class="ws-kairon-lock">${esc(recipe.lockReason||'제작 준비 중')}</p>`:''}${restriction?`<p>${restriction}</p>`:''}<button id="wsMaterialCraft" type="button" class="cn-ui-button primary" ${workshopBusy||!info.recovering&&(locked||!info.ready)?'disabled':''}>${workshopBusy?'제작 결과 확인 중':info.recovering?'이전 제작 결과 확인':soldOut?'한정 수량 소진':locked?'제작 잠금':info.ready?esc(name)+' 제작':'재료 또는 재화 부족'}</button><p class="ws-shard-note">${locked?'제작 잠금 중에는 재료와 재화가 소모되지 않습니다.':'성공·실패 모두 표시한 재료와 비용을 소모합니다. 성공 시 용병 1장을 획득하며 전용 발행 잔여 수량이 1장 줄어듭니다.'}</p></div></section>`;
  }

  function materialCraftPanel() {
    const category = ['SUIT_CORE_SYNTHESIS', 'ITEM_SYNTHESIS', 'MERCENARY_CRAFT'].includes(workshopSection) ? workshopSection : 'MATERIAL_CRAFT';
    const all = (workshopState?.recipes || []).filter(row => row.category === category);
    const recipes = filterRecipes(all, 'material'), pending = currentMutationRequest('material');
    const [pendingId, pendingPayment] = String(pending?.target || '').split(':');
    if (pending && ['COIN', 'MASTER_STAR'].includes(pendingPayment)) payment = pendingPayment;
    const recipe = recipes.find(row => String(row.id) === pendingId) || recipes.find(row => Number(row.id) === selectedMaterialRecipe) || recipes[0];
    if (category === 'MERCENARY_CRAFT' && !recipe) return all.length ? noRecipeMatch() : '<section class="ws22-empty"><h2>용병 제작 준비 중</h2><p>공개된 용병 제작 레시피가 없습니다.</p></section>';
    if (category === 'MERCENARY_CRAFT') { if(recipe)selectedMaterialRecipe=Number(recipe.id);return mercenaryCraftSelector(recipes,selectedMaterialRecipe)+(recipe?.craftScope==='RYUJIN'?ryujinCraftPanel(recipe):recipe?.evolutionInput?evolutionCraftPanel(recipe):recipe?.code==='WORKSHOP_AWAKENED_OMEGA'?awakenedOmegaCraftPanel(recipe):recipe?.code==='WORKSHOP_PRIME_REQUIEM'?primeCraftPanel(recipe):recipe?.craftScope==='SSS_LIMITED_SHARD'?limitedShardCraftPanel(recipe):recipe?.code==='WORKSHOP_JOKRO'?jokroCraftPanel(recipe):kaironCraftPanel(recipe)); }
    if (!recipe) {
      if (all.length) return noRecipeMatch();
      const core = category === 'SUIT_CORE_SYNTHESIS';
      return `<section class="ws22-empty"><h2>${core ? '슈트코어 합성 준비 중' : category === 'ITEM_SYNTHESIS' ? '장비제작 준비 중' : '재료 제작 준비 중'}</h2><p>공개된 레시피가 아직 없습니다. 운영 설정이 완료되면 이곳에서 재료와 확률을 확인하고 합성할 수 있습니다.</p>${core ? `<div class="ws22-formula"><span><img decoding="async" src="${esc(asset('assets/items/suit-core-1-v2004.png'))}" alt="">슈트 코어 1 × 10</span><b>+</b><span>코인 + 마스터의 별<small>수량 설정 예정</small></span><b>→</b><span><img decoding="async" src="${esc(asset('assets/items/suit-core-2-v2004.png'))}" alt="">슈트 코어 2<small>확률 설정 예정</small></span></div><small>확장 예시입니다. 아직 제작할 수 없으며 재료는 소모되지 않습니다.</small>` : ''}</section>`;
    }
    selectedMaterialRecipe = Number(recipe.id);
    const info = materialCraftInfo(recipe);
    if (info.equipment) return equipmentCraftPanel(recipe, recipes, info);
    const recovering = String(recipe.id) === pendingId;
    const output = workshopState?.inventory?.[recipe.output_ref] || {};
    const name = recipe.output_name || recipe.name;
    return `<div class="ws22-item-layout"><aside class="ws22-recipe-list" aria-label="아이템 제작 레시피 목록">${recipes.map(row => {
      const status = window.WorkshopRecipes.describe(row, workshopState, payment);
      return `<button type="button" data-material-recipe="${row.id}" class="${Number(row.id) === selectedMaterialRecipe ? 'active' : ''}" aria-pressed="${Number(row.id) === selectedMaterialRecipe}"><img decoding="async" src="${esc(asset(row.output_image))}" alt="" loading="lazy"><span><b>${esc(row.output_name || row.name)}</b><small>${Number(row.success_rate)}% · ${status.ready ? '제작 가능' : '재료 부족'}</small></span></button>`;
    }).join('')}</aside><section class="ws22-item-stage" aria-label="선택한 제작 레시피"><header class="ws22-item-head"><div><h2>${esc(name)}</h2><p>${esc(recipe.description)}</p></div><div class="ws22-rate"><small>1회 성공 확률</small><b>${Number(recipe.success_rate)}%</b></div></header><div class="ws22-item-body"><figure class="ws22-item-output"><img decoding="async" src="${esc(asset(recipe.output_image || output.image_url))}" alt="${esc(name)}"><figcaption><small>1회 성공 시 획득</small><b>${esc(name)} × ${fmt(recipe.output_quantity || 1)}</b><span>현재 보유 ${fmt(output.quantity)}개</span></figcaption></figure><section class="ws22-requirements">
      ${info.bulk ? `<div class="ws28-material-quantity"><label for="wsMaterialAttempts">제작 횟수 <small>한 번에 최대 100회</small></label><div><button type="button" id="wsMaterialLess" aria-label="제작 횟수 줄이기" ${workshopBusy || recovering || info.attempts <= 1 ? 'disabled' : ''}>−</button><input id="wsMaterialAttempts" type="number" inputmode="numeric" min="1" max="100" step="1" value="${Number.isFinite(info.attempts) ? info.attempts : ''}" aria-describedby="wsMaterialQuantityHint" ${workshopBusy || recovering ? 'disabled' : ''}><button type="button" id="wsMaterialMore" aria-label="제작 횟수 늘리기" ${workshopBusy || recovering || info.attempts >= 100 ? 'disabled' : ''}>+</button><button type="button" id="wsMaterialMax" data-max="${info.maxAttempts}" ${workshopBusy || recovering || !info.maxAttempts ? 'disabled' : ''}>최대</button></div><p id="wsMaterialQuantityHint">보유 재료로 최대 ${fmt(info.maxAttempts)}회 제작 가능 · 매회 독립 판정</p></div>` : ''}
      <h3>${info.valid ? fmt(info.attempts) : '선택한 횟수'}회 제작 총 소모량</h3>${recipe.payment_mode === 'COIN_OR_MASTER_STAR' ? `<div class="ws76-pay"><button type="button" data-pay="COIN" class="${payment === 'COIN' ? 'active' : ''}" ${recovering ? 'disabled' : ''}>코인 사용</button><button type="button" data-pay="MASTER_STAR" class="${payment === 'MASTER_STAR' ? 'active' : ''}" ${recovering ? 'disabled' : ''}>마스터의 별 사용</button></div>` : ''}${window.WorkshopRecipes.costRows(info.rows)}<p class="ws22-status" aria-live="polite">${recovering ? '응답이 끊긴 이전 요청을 재확인합니다. 재료를 중복 소모하지 않습니다.' : info.ready ? '필요한 재료와 재화를 모두 보유하고 있습니다.' : esc(info.shortage)}</p></section></div><footer class="ws22-item-footer"><p class="ws22-risk">제작 횟수는 시도 횟수입니다. 실패한 횟수도 재료와 재화가 소모되며, 실제 획득량은 성공 횟수에 따라 달라집니다.</p><button type="button" id="wsMaterialCraft" class="ws76-primary" ${workshopBusy || (!info.ready && !recovering) ? 'disabled' : ''}>${workshopBusy ? '제작 결과 확인 중' : recovering ? '이전 제작 결과 확인' : !info.valid ? '제작 횟수 확인' : info.ready ? esc(name) + ' ' + fmt(info.attempts) + '회 제작' : '재료 또는 재화 부족'}</button></footer></section></div>`;
  }

  function battleSuitCraftPanel() {
    const recipes = filterRecipes((workshopState?.recipes || []).filter(row => row.category === 'BATTLE_SUIT_CRAFT'), 'battleSuit');
    const pending = currentMutationRequest('battleSuit');
    const [pendingRecipeId, pendingPayment] = String(pending?.target || '').split(':');
    if (['COIN', 'MASTER_STAR'].includes(pendingPayment)) battleSuitPayment = pendingPayment;
    const recipe = recipes.find(row => String(row.id) === pendingRecipeId)
      || recipes.find(row => Number(row.id) === Number(selectedBattleSuitRecipe))
      || recipes[0];
    if (!recipe) {
      if ((workshopState?.recipes || []).some(row => row.category === 'BATTLE_SUIT_CRAFT')) return noRecipeMatch();
      return `<section class="ws81-material-empty ws81-suit-empty"><span>BATTLE SUIT FORGE · 04</span><h2>배틀슈트 제작 설비 준비 중</h2><p>현재 공개된 배틀슈트 제작 레시피가 없습니다.</p></section>`;
    }
    selectedBattleSuitRecipe = Number(recipe.id);
    const owned = code => Number(workshopState?.inventory?.[code]?.quantity || 0);
    const coinOwned = Number(workshopState?.wallet?.coin || 0);
    const starOwned = Number(workshopState?.wallet?.masterStars || 0);
    const info = window.WorkshopRecipes.describe(recipe, workshopState, battleSuitPayment);
    const {coin:coinCost, stars:starCost} = info.cost;
    const coinReady = coinOwned >= coinCost;
    const starReady = starOwned >= starCost;
    const recovering = pendingRecipeId === String(recipe.id);
    const ready = recovering || info.ready;
    const choiceRequired = recipe.payment_mode === 'COIN_OR_MASTER_STAR';
    const paymentDescription = choiceRequired ? '전용 슈트 코어와 선택한 결제 재화로 고성능 전투 외장을 제작합니다.' : '전용 슈트 코어와 레시피에 표시된 재화로 고성능 전투 외장을 제작합니다.';
    const core = (recipe.materials || [])[0] || {};
    return `<section class="ws81-suit-craft" aria-label="배틀슈트 제작">
      <header class="ws81-suit-command"><div><small>BATTLE SUIT FORGE · FACILITY 04</small><h2>배틀슈트 제작</h2><p>${paymentDescription}</p></div><span>${Number(recipe.success_rate ?? 100)}% 독립 판정</span></header>
      <div class="ws81-suit-layout">
        <aside class="ws81-suit-blueprints"><small>SUIT BLUEPRINTS</small><h3>제작 설계도</h3>${recipes.map(row => {
          const material = (row.materials || [])[0] || {};
          return `<button type="button" data-suit-recipe="${row.id}" class="${Number(row.id) === Number(recipe.id) ? 'active' : ''}"><img loading="lazy" decoding="async" src="${esc(asset(row.output_image || material.image_url))}" alt=""><span><b>${esc(row.output_name || row.name)}</b><small>${Number(row.success_rate ?? 100)}% · ${window.WorkshopRecipes.describe(row, workshopState, battleSuitPayment).ready ? '제작 가능' : '재료 부족'}</small></span><em>${Number(row.success_rate ?? 100)}%</em></button>`;
        }).join('')}</aside>
        <section class="ws81-suit-stage">
          <div class="ws81-suit-visual"><span>성공 시 획득 · ${esc(recipe.output_rarity || 'MYTHIC')}</span><div aria-hidden="true"><i></i><i></i><i></i></div><img decoding="async" src="${esc(asset(recipe.output_image))}" alt="${esc(recipe.output_name || recipe.name)}"><b>${esc(recipe.output_name || recipe.name)}</b><small>PVE +${fmt(recipe.output_pve)} · PVP +${fmt(recipe.output_pvp)}</small></div>
          <div class="ws81-suit-requirements">
            <header><div><small>FORGE REQUIREMENTS</small><h3>${esc(recipe.name)}</h3><p>${esc(recipe.description)}</p></div><div class="ws22-rate"><small>1회 성공 확률</small><b>${Number(recipe.success_rate ?? 100)}%</b></div></header>
            ${choiceRequired ? `<div class="ws76-pay ws81-suit-pay" role="group" aria-label="배틀슈트 결제 방식"><button type="button" data-suit-pay="COIN" aria-pressed="${battleSuitPayment === 'COIN'}" class="${battleSuitPayment === 'COIN' ? 'active' : ''}" ${recovering ? 'disabled' : ''}>코인 ${fmt(recipe.coin_cost)}</button><button type="button" data-suit-pay="MASTER_STAR" aria-pressed="${battleSuitPayment === 'MASTER_STAR'}" class="${battleSuitPayment === 'MASTER_STAR' ? 'active' : ''}" ${recovering ? 'disabled' : ''}>마스터의 별 ${fmt(recipe.master_star_cost)}</button></div>` : ''}
            <h3 class="ws26-cost-heading">1회 제작 소모량</h3><div class="ws81-suit-costs ${choiceRequired ? 'choice' : ''}">${window.WorkshopRecipes.costRows(info.rows)}</div>
            <p class="ws22-status" aria-live="polite">${recovering ? '이전 제작 결과를 재확인합니다.' : info.ready ? '필요한 재료와 재화가 준비되었습니다.' : esc(info.shortage)}</p>
            <div class="ws81-suit-notice"><span>성공하면 배틀슈트가 장비창에 즉시 지급됩니다. 실패해도 투입한 슈트 코어와 재화는 반환되지 않습니다.</span></div>
            <button type="button" id="wsBattleSuitCraft" class="ws76-primary" ${ready && !workshopBusy ? '' : 'disabled'}>${workshopBusy ? '배틀슈트 제작 공정 진행 중' : recovering ? '이전 배틀슈트 제작 결과 확인' : ready ? `${esc(recipe.output_name || '배틀슈트')} 제작` : `${esc(core.item_name || '슈트 코어')} 또는 재화 부족`}</button>
          </div>
        </section>
      </div>
    </section>`;
  }

  function salvageCheckpoints(points, completed) {
    return `<ol class="sy-checkpoints">${points.map((point,i) => `<li class="${i < completed ? 'secured' : ''}">
      <b>${esc(point.name)}</b><span>${fmt(point.defeats)}기 격파</span><strong>${completed == null ? '' : i < completed ? '확보 · ' : '미도달 · '}${fmt(point.coin)} 코인</strong>
    </li>`).join('')}</ol>`;
  }

  function scrapyardPanel() {
    const {access,settings,deckCards=[],parts=[],best={}} = scrapyardState;
    const zones = settings.difficulties || [], pending = currentMutationRequest('scrapyard');
    const zone = zones.find(row => row.id === (pending?.target || selectedZone)) || zones[0];
    if (!zone) return '<p class="sy-empty">현재 출전할 수 있는 구역이 없습니다.</p>';
    const routes = zone.routes || [], route = routes.find(row => row.key === (pending?.route || selectedSalvageRoute)) || routes[0];
    const recovering = pending?.target === zone.id, choosingLocked = scrapyardBusy || Boolean(pending);
    const ready = recovering || access.allowed && access.remainingRuns > 0 && deckCards.length === 5;
    const label = scrapyardBusy ? '전투 연결 중' : recovering ? '이전 원정 결과 확인' : !access.allowed ? '현재 입장 불가' :
      access.remainingRuns <= 0 ? '오늘 입장 완료' : deckCards.length !== 5 ? 'PVE 덱 5장 필요' : '원정 출발';
    return `<div class="sy-console"><nav class="sy-zones" aria-label="회수 구역"><h2>회수 구역</h2>
      ${zones.map((row,i) => `<button type="button" data-sy-zone="${esc(row.id)}" aria-pressed="${row.id===zone.id}" ${choosingLocked?'disabled':''}>
        <span>${String(i+1).padStart(2,'0')}</span><b>${esc(row.name)}</b></button>`).join('')}</nav>
      <div class="sy-plan"><section class="sy-scene">
        ${zone.boss ? `<img class="sy-guardian" src="${esc(asset(zone.boss.image))}" alt="">` : ''}
        <div><small>${zone.boss ? `수호기 · ${esc(zone.boss.name)}` : '수색 목표'}</small><h2>${esc(zone.name)}</h2>
        <p>${route ? `일반기 ${fmt(route.normalCount)}기 · 수호기 1기` : `${fmt(zone.waves)} 웨이브`}</p></div>
      </section><section class="sy-work"><h3>작업 방식</h3>
        <div class="sy-routes" role="group" aria-label="작업 방식">${routes.map(row => `<button type="button" data-sy-route="${esc(row.key)}" aria-pressed="${row.key===route?.key}" ${choosingLocked?'disabled':''}>
          <b>${esc(row.name)}</b><small>${row.key==='SORT'?'중간 회수 우선':'완주 보상 우선'}</small></button>`).join('')}</div>
        <dl class="sy-stats"><div><dt>첫 교전 전투력</dt><dd>${fmt(route?.powerStart ?? zone.requiredPowerStart)}</dd></div><div><dt>수호기 전투력</dt><dd>${fmt(route?.bossPower ?? zone.requiredPowerEnd)}</dd></div><div><dt>구역 최고 진행률</dt><dd>${Math.min(100, Math.floor(100 * (Number(best[zone.id]) || 0) / Math.max(1, zone.waves)))}%</dd></div></dl>
        <h3>회수 지점별 누적 기본 코인</h3>${route ? salvageCheckpoints(route.checkpoints) : `<p>완주 보상 ${fmt(zone.clearCoin)} 코인</p>`}
        <p>마지막으로 확보한 지점의 코인을 받습니다. 수호기를 해체하면 추가 전리품을 추첨합니다.</p>
        <button type="button" class="sy-launch" data-scrap-run="${esc(zone.id)}" ${!ready||scrapyardBusy?'disabled':''}>${label}</button>
      </section></div></div><details class="sy-inventory"><summary>출전 편성 ${deckCards.length}장 · 보유 차량 부품</summary>
        <div class="sy-card-row">${deckCards.map(card=>`<figure><img src="${esc(asset(card.image))}" alt=""><figcaption>${esc(card.title)}</figcaption></figure>`).join('')}</div>
        <ul>${parts.map(part=>`<li>${esc(part.name)} <b>${fmt(part.quantity)}개</b></li>`).join('')}</ul></details>`;
  }

  function prepareWorkshopLayout(root) {
    const buttons = [...root.querySelectorAll('[data-recipe],[data-synth],[data-suit-recipe],[data-material-recipe]')];
    const selected = buttons.find(button => button.classList.contains('active') || button.getAttribute('aria-pressed') === 'true');
    const detail = root.querySelector('.ws76-vehicle-stage,.ws81-synth-detail,.ws22-item-stage,.ws81-suit-stage,.ws-shard-craft,.ws-kairon-forge');
    const id = workshopSection === 'SYNTHESIS' ? selectedSynthesisRecipe : workshopSection === 'VEHICLE' ? selectedVehicleRecipe : workshopSection === 'BATTLE_SUIT_CRAFT' ? selectedBattleSuitRecipe : selectedMaterialRecipe;
    const recipe = workshopSection === 'SYNTHESIS' ? workshopState.synthesis?.find(row => Number(row.recipe_id) === id) : workshopState.recipes?.find(row => Number(row.id) === id && row.category === workshopSection);
    const catalog = document.createElement('details'); catalog.className = 'ws27-catalog'; catalog.id = 'wsRecipeCatalog';
    catalog.open = !window.matchMedia('(max-width:800px)').matches || Boolean(recipeQuery) || readyOnly;
    const title = recipe?.output_name || recipe?.name || '제작품 선택';
    catalog.innerHTML = `<summary><img src="${esc(asset(recipe?.output_image || 'assets/ui/project-v/account-battle-suits/weapons/infinity-ak-v1.png'))}" alt=""><span><b>제작품 선택 <small>${buttons.length}종</small></b><em>${esc(title)}</em></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary>`;
    catalog.querySelector('summary').addEventListener('click',event => { if (!window.matchMedia('(max-width:800px)').matches) event.preventDefault(); });
    const toolbar = root.querySelector('.ws22-toolbar'); if (toolbar) catalog.append(toolbar);
    const modes = root.querySelector('.ws81-synth-modes');
    if (modes) { modes.setAttribute('role','group'); catalog.append(modes); }
    const list = document.createElement('div'); list.className = 'ws27-recipe-grid'; list.setAttribute('aria-label','제작품 목록');
    buttons.forEach(button => {
      button.classList.add('ws27-recipe'); button.classList.toggle('active',button === selected);
      button.setAttribute('aria-pressed', String(button === selected));
      button.addEventListener('click',() => {
        if (workshopBusy || !window.matchMedia('(max-width:800px)').matches) return;
        queueMicrotask(() => {
          const nextCatalog = root.querySelector('#wsRecipeCatalog'); if (nextCatalog) nextCatalog.open = false;
          const nextDetail = root.querySelector('#wsSelectedRecipe'); nextDetail?.focus({preventScroll:true}); nextDetail?.scrollIntoView({block:'start'});
        });
      });
      list.append(button);
    });
    catalog.append(list);
    const workspace = document.createElement('div'); workspace.className = 'ws27-workspace'; workspace.append(catalog);
    if (detail && recipe) {
      detail.id = 'wsSelectedRecipe'; detail.tabIndex = -1; detail.classList.add('ws27-workbench'); detail.setAttribute('aria-label','선택한 제작품과 제작 조건');
      const info = workshopSection === 'SYNTHESIS' ? null : ['VEHICLE','BATTLE_SUIT_CRAFT'].includes(workshopSection) ? window.WorkshopRecipes.describe(recipe,workshopState,workshopSection === 'VEHICLE' ? payment : battleSuitPayment) : materialCraftInfo(recipe);
      const guaranteed = info?.pity?.guaranteed === true, rate = guaranteed ? 100 : recipe.success_rate;
      const product = document.createElement('section'); product.className = 'ws27-product';
      const oldArt = detail.querySelector('.ws-kairon-art>img,.ws-shard-art>img');
      const output = workshopState.inventory?.[recipe.output_ref];
      const power = recipe.output_pve ?? recipe.output_pve_power, pvp = recipe.output_pvp ?? recipe.output_pvp_power;
      product.innerHTML = `<header><h2>${esc(title)}</h2>${recipe.description ? `<p>${esc(recipe.description)}</p>` : ''}</header><figure><img src="${esc(oldArt?.getAttribute('src') || asset(recipe.output_image))}" alt="${esc(title)}" decoding="async"><figcaption><b>성공 시 ${fmt(recipe.output_quantity || 1)}${recipe.output_type === 'MERCENARY' ? '장' : '개'} 획득</b>${output ? `<span>현재 보유 ${fmt(output.quantity)}개</span>` : recipe.owned ? '<span>현재 보유 중</span>' : ''}${power != null ? `<span>PVE +${fmt(power)}${pvp != null ? ` · PVP +${fmt(pvp)}` : ''}</span>` : ''}</figcaption></figure>`;
      const order = document.createElement('section'); order.className = 'ws27-order';
      order.innerHTML = `<header><h3>${workshopSection === 'SYNTHESIS' ? '합성 조건' : '제작 조건'}</h3><div class="ws22-rate"><small>${guaranteed ? '천장 도달 · 이번 제작' : '1회 성공 확률'}</small><b>${rate == null ? '미설정' : esc(rate)+'%'}</b></div></header>`;
      if (workshopSection === 'VEHICLE') {
        [...detail.children].filter(node => !node.matches('header,.ws76-vehicle-preview')).forEach(node => order.append(node));
      } else if (workshopSection === 'SYNTHESIS') {
        order.append(detail.querySelector('.ws27-synth-requirements'));
      } else if (workshopSection === 'BATTLE_SUIT_CRAFT') {
        const requirements = detail.querySelector('.ws81-suit-requirements'); requirements.querySelector('header')?.remove(); order.append(requirements);
      } else if (detail.matches('.ws28-equipment-stage')) {
        const input = detail.querySelector('.ws28-forge-chain figure'); if (input) {input.classList.add('ws27-input-equipment');product.append(input);}
        order.append(detail.querySelector('.ws28-forge-config'),detail.querySelector('.ws28-forge-pity'),detail.querySelector('.ws22-item-footer'));
      } else if (workshopSection === 'MERCENARY_CRAFT') {
        const contract = detail.querySelector('.ws-shard-contract,.ws-kairon-contract');
        const extra = document.createElement('details'); extra.className = 'ws27-lore'; extra.innerHTML = '<summary>용병 상세</summary>';
        [...contract.children].forEach(node => {
          if (node.matches('h2') || node.matches('small:not(.ws-kairon-note)')) return;
          if (node.matches('.ws-kairon-condition') || (node.matches('p') && /^성공 확률/.test(node.textContent.trim()))) return;
          if (node.matches('.ws-kairon-lead,.ws-kairon-facts,.ws-jokro-facts') || (node.matches('p:not([class])') && !/편성/.test(node.textContent))) extra.append(node);
          else order.append(node);
        });
        if (extra.children.length > 1) product.append(extra);
        const action = order.querySelector('#wsMaterialCraft'); if (action) { action.classList.add('ws76-primary'); order.append(action); }
      } else {
        order.append(detail.querySelector('.ws22-requirements'),detail.querySelector('.ws22-item-footer'));
      }
      detail.replaceChildren(product,order); workspace.append(detail);
    } else {
      const empty = root.querySelector('.ws22-empty,.ws81-no-ready,.ws81-material-empty'); if (empty) workspace.append(empty);
    }
    const header = root.querySelector('.ws81-header'), nav = root.querySelector('.ws81-nav');
    root.replaceChildren(header,nav,workspace);
    root.querySelectorAll('[data-pay]').forEach(button => button.setAttribute('aria-pressed',String(button.dataset.pay === payment)));
    root.querySelectorAll('[data-synth-mode]').forEach(button => {button.removeAttribute('role');button.setAttribute('aria-pressed',button.getAttribute('aria-selected'));button.removeAttribute('aria-selected');});
  }

  function renderWorkshop() {
    clearTimeout(evolutionTimer);
    const waitMs = (workshopState?.evolutionCraft?.nextAvailableAt || 0) - workshopNow();
    if (workshopMounted() && workshopSection === 'MERCENARY_CRAFT' && waitMs > 0) {
      evolutionTimer = setTimeout(() => { if (workshopMounted()) renderWorkshop(); }, Math.min(waitMs + 1, 2_147_400_000));
    }
    const root = document.getElementById('workshopRootV1881');
    if (!root || !workshopState) return;
    const focus = root.contains(document.activeElement) ? document.activeElement : null;
    const catalogOpen = root.querySelector('#wsRecipeCatalog')?.open;
    const focusId = focus?.id, searchCaret = focusId === 'wsRecipeSearch' ? focus.selectionStart : null;
    const focusAttribute = ['data-ws-section','data-recipe','data-synth','data-suit-recipe','data-suit-pay','data-material-recipe','data-pay','data-synth-mode','data-ws-ready','data-ws-reset'].find(key => focus?.hasAttribute(key));
    const focusValue = focusAttribute ? focus.getAttribute(focusAttribute) : null;
    const scrolls = ['.ws27-recipe-grid','.ws81-nav'].map(selector => [selector, root.querySelector(selector)?.scrollTop || 0, root.querySelector(selector)?.scrollLeft || 0]);
    const panel = workshopSection === 'SYNTHESIS'
      ? synthesisPanel()
      : ['MATERIAL_CRAFT', 'SUIT_CORE_SYNTHESIS', 'ITEM_SYNTHESIS', 'MERCENARY_CRAFT'].includes(workshopSection)
        ? materialCraftPanel()
        : workshopSection === 'BATTLE_SUIT_CRAFT'
          ? battleSuitCraftPanel()
          : vehiclePanel();
    root.innerHTML = workshopHeader() + '<button type="button" class="ws81-season-entry" data-ws-season><img src="/assets/items/season-s1-immortal-king/immortal-seal-v3.webp" alt="" width="44" height="44"><span>S1 불멸의 왕 · 시즌 제작소</span></button>' + workshopNav() + workshopToolbar() + panel;
    prepareWorkshopLayout(root);
    if (window.matchMedia('(max-width:800px)').matches && catalogOpen != null && !focus?.hasAttribute('data-ws-section')) root.querySelector('#wsRecipeCatalog').open = catalogOpen;
    normalizeImages(root);
    bindWorkshopControls(root);
    root.querySelectorAll('[data-ws-section]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.wsSection === workshopSection)));
    root.setAttribute('aria-busy', String(workshopBusy));
    if (workshopBusy) root.querySelectorAll('button,input,select').forEach(control => { control.disabled = true; });
    for (const [selector, top, left] of scrolls) { const node = root.querySelector(selector); if (node) { node.scrollTop = top; node.scrollLeft = left; } }
    const nextFocus = focusId ? document.getElementById(focusId) : focusAttribute ? [...root.querySelectorAll('[' + focusAttribute + ']')].find(node => node.getAttribute(focusAttribute) === focusValue) : null;
    nextFocus?.focus({preventScroll:true});
    if (nextFocus && searchCaret !== null) nextFocus.setSelectionRange(searchCaret, searchCaret);
  }

  function renderScrapyard() {
    const root = document.getElementById('scrapyardRootV1881');
    if (!root || !scrapyardState) return;
    if(scrapyardState.fieldOperations && !currentMutationRequest('scrapyard')){
      const state=scrapyardState;
      void import('/pve/field-operations/entry.mjs?v=20261128-daily5').then(({renderOperationEntry})=>{
        if(root.isConnected&&state===scrapyardState&&!currentMutationRequest('scrapyard'))renderOperationEntry(root,{mode:'yard',state,api,refresh:bindScrapyardView});
      }).catch(error=>{root.textContent=error.message;});
      return;
    }
    root.innerHTML = scrapyardHeader() + scrapyardPanel();
    normalizeImages(root);
    bindScrapyardControls(root);
  }

  function bindWorkshopControls(root) {
    root.querySelector('[data-ws-season]')?.addEventListener('click',()=>{if(!workshopBusy&&typeof renderShell==='function')renderShell('season');});
    root.querySelector('#wsCraftEquipment')?.addEventListener('change', event => { if (!workshopBusy) { selectedCraftInstance = event.target.value; renderWorkshop(); } });
    root.querySelector('#wsRecipeSearch')?.addEventListener('input', event => { recipeQuery = event.target.value; renderWorkshop(); });
    root.querySelector('[data-ws-ready]')?.addEventListener('click', () => { readyOnly = !readyOnly; if (workshopSection === 'SYNTHESIS') synthesisMode = readyOnly ? 'READY' : 'ALL'; renderWorkshop(); });
    root.querySelectorAll('[data-ws-reset],[data-ws-clear]').forEach(button => button.addEventListener('click', () => { recipeQuery = ''; readyOnly = false; synthesisMode = 'ALL'; renderWorkshop(); }));
    root.querySelector('[data-ws-refresh]')?.addEventListener('click', () => { if (!workshopBusy) void bindWorkshopView({fresh:true}); });
    root.querySelectorAll('[data-material-recipe]').forEach(button => button.onclick = () => { if (workshopBusy) return; selectedMaterialRecipe = Number(button.dataset.materialRecipe); requestedMaterialAttempts = 1; renderWorkshop(); });
    root.querySelectorAll('[data-ws-section]').forEach(button => button.onclick = () => {
      if (workshopBusy || workshopSection === button.dataset.wsSection) return;
      workshopSection = button.dataset.wsSection;
      const catalog = root.querySelector('#wsRecipeCatalog'); if (catalog && window.matchMedia('(max-width:800px)').matches) catalog.open = false;
      recipeQuery = ''; readyOnly = false;
      renderWorkshop();
    });
    root.querySelectorAll('[data-recipe]').forEach(button => button.onclick = () => {
      if (workshopBusy) return;
      selectedVehicleRecipe = Number(button.dataset.recipe);
      renderWorkshop();
    });
    root.querySelectorAll('[data-pay]').forEach(button => button.onclick = () => {
      if (workshopBusy) return;
      payment = button.dataset.pay;
      renderWorkshop();
    });
    root.querySelectorAll('[data-synth-mode]').forEach(button => button.onclick = () => {
      synthesisMode = button.dataset.synthMode;
      readyOnly = synthesisMode === 'READY';
      const visibleIds = new Set(synthesisRows().map(row => Number(row.recipe_id)));
      if (!visibleIds.has(Number(selectedSynthesisRecipe))) selectedSynthesisRecipe = 0;
      renderWorkshop();
    });
    root.querySelectorAll('[data-synth]').forEach(button => button.onclick = () => {
      if (workshopBusy) return;
      selectedSynthesisRecipe = Number(button.dataset.synth);
      renderWorkshop();
    });
    root.querySelector('[data-synth-show-all]')?.addEventListener('click', () => {
      synthesisMode = 'ALL';
      selectedSynthesisRecipe = 0;
      renderWorkshop();
    });
    root.querySelectorAll('[data-suit-recipe]').forEach(button => button.onclick = () => {
      if (workshopBusy) return;
      selectedBattleSuitRecipe = Number(button.dataset.suitRecipe);
      renderWorkshop();
    });
    root.querySelectorAll('[data-suit-pay]').forEach(button => button.onclick = () => {
      if (workshopBusy || currentMutationRequest('battleSuit')) return;
      battleSuitPayment = button.dataset.suitPay;
      renderWorkshop();
    });
    root.querySelector('#wsVehicleCraft')?.addEventListener('click', craftVehicle);
    root.querySelector('#wsSynthStart')?.addEventListener('click', () => {
      requestedSynthesisAttempts = 1;
      void synthesizeEquipment();
    });
    root.querySelector('#wsSynthBulk')?.addEventListener('click', event => {
      requestedSynthesisAttempts = Math.max(2, Math.min(MAX_EQUIPMENT_SYNTHESIS_ATTEMPTS, Number(event.currentTarget.dataset.synthAttempts) || 2));
      void synthesizeEquipment();
    });
    root.querySelector('#wsMaterialCraft')?.addEventListener('click', craftMaterial);
    root.querySelector('#wsMaterialAttempts')?.addEventListener('input', event => {
      if (workshopBusy || currentMutationRequest('material')) return;
      requestedMaterialAttempts = event.currentTarget.valueAsNumber;
      renderWorkshop();
    });
    for (const [id, change] of [['wsMaterialLess', -1], ['wsMaterialMore', 1], ['wsMaterialMax', 0]]) {
      root.querySelector('#' + id)?.addEventListener('click', event => {
        if (workshopBusy || currentMutationRequest('material')) return;
        requestedMaterialAttempts = change ? Math.max(1, Math.min(MAX_MATERIAL_CRAFT_ATTEMPTS, (Number(requestedMaterialAttempts) || 1) + change)) : Number(event.currentTarget.dataset.max);
        renderWorkshop();
      });
    }
    root.querySelector('#wsBattleSuitCraft')?.addEventListener('click', craftBattleSuit);
  }

  function bindScrapyardControls(root) {
    root.querySelectorAll('[data-sy-zone],[data-sy-route]').forEach(button => button.onclick = () => {
      if (button.dataset.syZone) selectedZone = button.dataset.syZone;
      else selectedSalvageRoute = button.dataset.syRoute;
      const selector = button.dataset.syZone ? '[data-sy-zone][aria-pressed="true"]' : '[data-sy-route][aria-pressed="true"]';
      renderScrapyard();
      root.querySelector(selector)?.focus({preventScroll:true});
    });
    root.querySelectorAll('[data-scrap-run]').forEach(button => button.onclick = () => {
      if (button.dataset.scrapLocked === '1') return alert('폐차장은 현재 점검·테스트 중으로 입장할 수 없습니다.');
      runScrapyard(button.dataset.scrapRun);
    });
  }

  async function bindWorkshopView({fresh=false} = {}) {
    const root = document.getElementById('workshopRootV1881');
    if (!root) return;
    const loadVersion = ++workshopLoadVersion;
    const epoch = routeEpoch;
    const session = sessionIdentity();
    try {
      const nextState = await (window.consumeWorkshopEntryRead ? window.consumeWorkshopEntryRead({fresh}) : api('workshop'));
      if (loadVersion !== workshopLoadVersion || epoch !== routeEpoch || session !== sessionIdentity() || !workshopMounted()) return;
      acceptWorkshopState(nextState);
      renderWorkshop();
    } catch (error) {
      if (loadVersion !== workshopLoadVersion || epoch !== routeEpoch || session !== sessionIdentity() || !workshopMounted()) return;
      root.innerHTML = `<div class="ws76-error" role="alert"><b>제작소 정보를 불러오지 못했습니다</b><span>${esc(error.message)}</span><button type="button" class="ws76-primary">다시 시도</button></div>`;
      root.querySelector('button')?.addEventListener('click', () => bindWorkshopView({fresh:true}));
    }
  }

  async function bindScrapyardView() {
    const root = document.getElementById('scrapyardRootV1881');
    if (!root) return;
    const loadVersion = ++scrapyardLoadVersion;
    const syncVersion = ++scrapyardSyncVersion;
    const epoch = routeEpoch;
    try {
      const nextState = await api('scrapyard/status');
      if (loadVersion !== scrapyardLoadVersion || syncVersion !== scrapyardSyncVersion || epoch !== routeEpoch || !scrapyardMounted()) return;
      scrapyardState = nextState;
      renderScrapyard();
      void resumeScrapyardOnEntry(loadVersion, syncVersion, epoch);
    } catch (error) {
      if (loadVersion !== scrapyardLoadVersion || syncVersion !== scrapyardSyncVersion || epoch !== routeEpoch || !scrapyardMounted()) return;
      root.innerHTML = `<div class="ws76-error"><b>폐차장 연결 실패</b><span>${esc(error.message)}</span><button type="button">다시 시도</button></div>`;
      root.querySelector('button')?.addEventListener('click', bindScrapyardView);
    }
  }

  async function resumeScrapyardOnEntry(loadVersion, syncVersion, epoch) {
    const session = sessionIdentity();
    const active = () => session === sessionIdentity() && loadVersion === scrapyardLoadVersion && syncVersion === scrapyardSyncVersion && epoch === routeEpoch && scrapyardMounted() && !scrapyardBusy;
    try {
      let pending = currentMutationRequest('scrapyard');
      if (!pending) {
        const recovery = await api('scrapyard/v3/status');
        if (!active() || recovery.status !== 'RUNNING') return;
        pending = { requestId: recovery.requestId, target: String(recovery.difficulty), session: mutationSession(), createdAt: Date.now() };
        mutationSlot('scrapyard', pending);
        persistPendingRequests();
      }
      if (active()) await runScrapyard(pending.target);
    } catch (error) { console.warn('[scrapyard] recovery lookup failed', error); }
  }

  async function craftVehicle() {
    const recipe = (workshopState?.recipes || []).find(row => Number(row.id) === Number(selectedVehicleRecipe));
    if (!recipe || workshopBusy) return;
    const pending = currentMutationRequest('vehicle');
    const recovering = String(pending?.target || '').split(':')[0] === String(recipe.id);
    const info = window.WorkshopRecipes.describe(recipe, workshopState, payment);
    if (!recovering && !info.ready) return alert(info.shortage);
    const paymentType = recovering ? String(pending.target).split(':')[1] : info.cost.type;
    const successRate = Number(recipe.success_rate ?? 100);
    if (!confirm(recovering ? `${recipe.name} 제작 결과를 동일 요청번호로 재확인합니다.` : `${recipe.name}\n${info.rows.map(row => `${row.name} ${fmt(row.required)}`).join(' + ')}를 사용합니다.\n제작 성공 확률 ${successRate}% · 실패 시 투입한 재료와 재화는 반환되지 않습니다.\n동일한 제작 요청은 중복 지급되지 않습니다. 제작하시겠습니까?`)) return;
    const ticket = prepareMutationRequest('vehicle', recovering ? pending.target : `${recipe.id}:${paymentType}`, 'WORKSHOP');
    if (ticket.blocked) return alert('이전 차량 제작 결과를 먼저 확인해야 합니다. 이전에 선택한 차량과 결제 방식으로 다시 시도해 주세요.');
    const actionVersion = ++workshopActionVersion;
    const epoch = routeEpoch;
    const session = sessionIdentity();
    const ownsAction = () => actionVersion === workshopActionVersion;
    const sameSession = () => session === sessionIdentity();
    const canPresent = () => ownsAction() && sameSession() && epoch === routeEpoch && workshopMounted();
    workshopBusy = true;
    renderWorkshop();
    let reconcile = false;
    try {
      const data = await api('workshop/craft', { method: 'POST', body: JSON.stringify({ recipeId: recipe.id, paymentType, requestId: ticket.requestId }) });
      clearMutationRequest('vehicle', ticket.requestId);
      if (!ownsAction()) return;
      if (canPresent()) {
        workshopLoadVersion += 1;
        acceptWorkshopState(data.state);
        syncWorkshopBalances(data);
        await presentWorkshopAssembly(data, recipe, canPresent, () => showVehicleResult(data));
      }
    } catch (error) {
      const uncertain = mutationTransportUncertain(error);
      if (uncertain) reconcile = true;
      else clearMutationRequest('vehicle', ticket.requestId);
      if (canPresent()) alert(uncertain ? mutationRetryMessage('차량 제작') : error.message);
    } finally {
      if (ownsAction()) {
        workshopBusy = false;
        if (workshopMounted()) {
          if (reconcile) void bindWorkshopView({fresh:true});
          else if (canPresent()) renderWorkshop();
          else void bindWorkshopView({fresh:true});
        }
      }
    }
  }

  function showVehicleResult(data) {
    const modal = document.getElementById('modal');
    if (!modal) return;
    const success = data?.success === true && data?.output;
    const recipeName = data?.output?.name || data?.recipeName || '차량 제작';
    modal.className = `modal show ws76-simple-result ${success ? 'is-success' : 'is-failed'}`;
    modal.innerHTML = success
      ? `<section><small>ASSEMBLY COMPLETE</small><h2>차량 제작 완료</h2><img decoding="async" src="${esc(asset(data.output.image))}" alt="${esc(recipeName)}"><b>${esc(recipeName)}</b><p>제작 차량이 차고에 정상 지급되었습니다.</p><button type="button">확인</button></section>`
      : `<section><small>ASSEMBLY FAILED</small><h2>차량 제작 실패</h2><div class="ws76-result-failure-mark" aria-hidden="true"><i></i><b>FAILED</b></div><b>${esc(recipeName)}</b><p>제작 판정에 실패했습니다. 투입한 재료와 재화는 반환되지 않습니다.</p><button type="button">확인</button></section>`;
    normalizeImages(modal);
    modal.querySelector('button').onclick = () => { modal.className = 'modal'; modal.innerHTML = ''; };
  }

  async function presentWorkshopAssembly(data, recipe, canPresent, fallback) {
    // Presentation failure is NOT an uncertain crafting transaction. The
    // receipt was already saved and the pending request cleared by the caller.
    const showFallback = () => { if (canPresent()) { try { fallback(); } catch (error) { console.warn('Workshop result view unavailable:', error); } } };
    try {
      const savedRecipe = (data.state?.recipes || []).find(row => Number(row.id) === Number(data.recipeId)) || recipe;
      const handled = await window.WorkshopAssemblyLive?.play({ data, recipe: savedRecipe, isActive: canPresent });
      if (!handled) showFallback();
    } catch (error) {
      console.warn('Saved workshop result presentation failed:', error);
      showFallback();
    }
  }

  async function presentEquipmentCraft(data, recipe, canPresent) {
    // A presentation error must never turn a completed transaction into a retry.
    try {
      const handled = await window.EquipmentCraftReveal?.play({data, recipe, isActive:canPresent});
      if (!handled && canPresent()) showMaterialResult(data);
    } catch (error) {
      window.EquipmentCraftReveal?.cancel();
      console.warn('Saved equipment result presentation failed:', error);
      if (canPresent()) { try { showMaterialResult(data); } catch (_) {} }
    }
  }

  async function presentMercenaryCraft(data, recipe, canPresent) {
    // A saved result remains valid even if an optional visual resource fails.
    try {
      const handled = await window.MercenaryCraftReveal?.play({data, recipe, isActive:canPresent});
      if (!handled && canPresent()) showMaterialResult(data);
    } catch (error) {
      window.MercenaryCraftReveal?.cancel();
      console.warn('Saved mercenary result presentation failed:', error);
      if (canPresent()) { try { showMaterialResult(data); } catch (_) {} }
    }
  }

  async function craftMaterial() {
    const recipe = (workshopState?.recipes || []).find(row => ['MATERIAL_CRAFT','SUIT_CORE_SYNTHESIS','ITEM_SYNTHESIS','MERCENARY_CRAFT'].includes(row.category) && Number(row.id) === selectedMaterialRecipe);
    if (!recipe || workshopBusy) return;
    const pending = currentMutationRequest('material');
    const recovering = String(pending?.target || '').split(':')[0] === String(recipe.id);
    const info = materialCraftInfo(recipe);
    const attempts = info.attempts;
    const paymentType = recipe.payment_mode === MATERIAL_PAYMENT_MODE ? MATERIAL_PAYMENT_MODE : info.cost.type;
    if (!recovering && !info.ready) {
      return alert('재료 제작에 필요한 재료 또는 재화가 부족합니다: ' + info.shortage);
    }
    const outputName = recipe.output_name || '미스틱 에너지';
    const inputName = info.equipment ? window.WorkshopRecipes.equipmentInputs(recipe.equipmentCraft).find(item => item.id === Number(info.candidates.find(row => row.id === info.instanceId)?.equipmentId))?.name || recipe.equipmentCraft?.inputName || '대상 장비' : '';
    const prompt = recovering
      ? `${outputName} 제작 결과를 동일 요청번호로 안전하게 재확인합니다.`
      : info.evolution ? `${outputName} 제작 · 이번 성공률 ${info.pity.guaranteed?100:recipe.success_rate}%\n${info.rows.map(row=>row.name+' '+fmt(row.required)).join(' + ')}\n성공하면 두 카드가 모두 소모됩니다. 실패하면 21레벨 ${recipe.evolutionInput.name}은 보존되고 같은 용병에 즉시 재도전할 수 있습니다. 제작하시겠습니까?`
      : recipe.craftScope==='RYUJIN' ? `${outputName} 1장 제작\n${info.rows.map(row=>row.name+' '+fmt(row.required)).join(' + ')}\n성공률 ${Number(recipe.success_rate)}% · 천장 없음. 실패해도 재료와 재화를 모두 소모합니다. 제작하시겠습니까?`
      : info.omega ? `각성 오메가 제작\n오메가-X 50장 + 100조 코인\n이번 성공률 ${info.pity.guaranteed?100:10}% · 실패 누적 ${info.pity.failures} / 10회\n10회 연속 실패 후 11회째 확정 성공, 성공 시 누적 초기화.\n성공·실패 모두 카드 50장과 코인이 소모됩니다.${workshopState.awakenedOmegaCraft.quantity===50?' 보유한 오메가-X 50장 전부를 소모합니다.':''} 제작하시겠습니까?`
      : info.equipment ? `${outputName} 장비 제작\n이번 성공 확률 ${info.pity.guaranteed ? 100 : 10}% · 실패 누적 ${fmt(info.pity.failures)} / ${fmt(info.pity.pityAfter)}회\n투입 장비 #${info.instanceId} · +${Number(recipe.equipmentCraft.requiredLevel??10)} ${inputName}\n${info.rows.filter(row=>row.code!=='EQUIPMENT').map(row=>`${row.name} ${fmt(row.required)}`).join(' + ')}\n${recipe.equipmentCraft.failureInputPolicy==='CONSUME'?(recipe.equipmentCraft.failureRepairable?`실패하면 투입한 +${Number(recipe.equipmentCraft.requiredLevel??10)} 장비가 소모되며 리페어권으로 복구할 수 있습니다. 복구 비용은 강화 센터에서 확인하세요. 제작 재료·재화는 반환되지 않습니다.`:`주의: 실패하면 투입한 +${Number(recipe.equipmentCraft.requiredLevel??10)} 장비도 영구 소모됩니다. 재료·재화도 소모됩니다.`):`실패 시 +${Number(recipe.equipmentCraft.requiredLevel??10)} 장비는 보존되고 나머지 재료·재화는 소모됩니다.`} 성공 시 투입 장비를 소모하고 결과 장비 +0을 획득합니다.\n제작하시겠습니까?`
      : `${outputName} ${fmt(attempts)}회 제작\n1회 성공 시 ${fmt(recipe.output_quantity || 1)}개 획득 · 매회 성공 확률 ${Number(recipe.success_rate ?? 100)}%\n총 ${info.rows.map(row => `${row.name} ${fmt(row.required)}`).join(' + ')}를 사용합니다.\n실패 시 투입 재료·재화는 반환되지 않으며, 동일한 제작 요청은 중복 차감되지 않습니다. 제작하시겠습니까?`;
    if (!confirm(prompt)) return;
    if (info.evolution && !recovering) {
      const warning = `최종 확인 · ${outputName} 제작\n\n흑무, 헬리오스 킹, 진 족로 중 ${outputName}에 도전합니다. 실패하면 같은 용병은 즉시 재도전할 수 있고, 다른 용병은 선택일로부터 4주 뒤에 도전할 수 있습니다. 성공하면 세 용병 모두 성공일로부터 4주간 대기합니다.\n\n지금 제작하시겠습니까?`;
      if (!confirm(warning)) return;
    }
    const ticket = prepareMutationRequest('material', recovering ? pending.target : `${recipe.id}:${paymentType}:${attempts}${info.equipment ? ':' + info.instanceId : ''}`, 'WORKSHOP-MATERIAL');
    if (ticket.blocked) return alert('이전 재료 제작 결과를 먼저 확인해야 합니다. 이전에 선택한 재료 제작으로 다시 시도해 주세요.');
    const actionVersion = ++workshopActionVersion;
    const epoch = routeEpoch;
    const session = sessionIdentity();
    const ownsAction = () => actionVersion === workshopActionVersion;
    const sameSession = () => session === sessionIdentity();
    const canPresent = () => ownsAction() && sameSession() && epoch === routeEpoch && workshopMounted();
    workshopBusy = true;
    renderWorkshop();
    let reconcile = false;
    try {
      const data = await api(info.evolution ? 'workshop/evolution-craft' : info.omega ? 'workshop/awakened-omega-craft' : info.equipment ? 'workshop/equipment-craft' : 'workshop/craft', { method: 'POST', body: JSON.stringify({ recipeId: recipe.id, ...(info.equipment ? {instanceId:info.instanceId} : {paymentType}), attempts, requestId: ticket.requestId }) });
      clearMutationRequest('material', ticket.requestId);
      if (!ownsAction()) return;
      if (canPresent()) {
        workshopLoadVersion += 1;
        acceptWorkshopState(data.state);
        syncWorkshopBalances(data);
        if (info.equipment) await presentEquipmentCraft(data, recipe, canPresent);
        else if (data?.category === 'MERCENARY_CRAFT') await presentMercenaryCraft(data, recipe, canPresent);
        else showMaterialResult(data);
      }
    } catch (error) {
      const uncertain = mutationTransportUncertain(error) || ((info.equipment || info.omega || info.evolution) && (Number(error?.status) >= 500 || [408,425,429].includes(Number(error?.status))));
      if (uncertain) reconcile = true;
      else clearMutationRequest('material', ticket.requestId);
      if (canPresent()) alert(uncertain ? mutationRetryMessage('재료 제작') : error.message);
    } finally {
      if (ownsAction()) {
        workshopBusy = false;
        if (workshopMounted()) {
          if (reconcile) void bindWorkshopView({fresh:true});
          else if (canPresent()) renderWorkshop();
          else void bindWorkshopView({fresh:true});
        }
      }
    }
  }

  function syncWorkshopBalances(data) {
    try {
      const wallet = data?.state?.wallet;
      const user = window.loadUser?.();
      if (wallet && user) {
        user.coin = Number(wallet.coin ?? user.coin ?? 0);
        user.cardShards = Number(wallet.cardShards ?? user.cardShards ?? 0);
        user.masterStars = Number(wallet.masterStars ?? user.masterStars ?? 0);
        user.masterStarQuantity = Number(wallet.masterStars ?? user.masterStarQuantity ?? 0);
        window.saveUser?.(user);
      }
      window.clearApiCache?.('inventory');
      if(data?.category==='MERCENARY_CRAFT'){window.clearApiCache?.('mercenary/account');window.clearApiCache?.('mercenaries');}
      if (data?.equipmentCraft) window.clearApiCache?.('equipment');
      window.clearApiCache?.('shell/summary');
      window.clearApiCache?.('me/summary');
      window.dispatchEvent(new CustomEvent('cnine:workshop-crafted', { detail: data }));
    } catch (_) {}
  }

  function showMaterialResult(data) {
    const modal = document.getElementById('modal');
    if (!modal) return;
    const success = data?.success === true && data?.output;
    const output = data?.output || {};
    const outputName = output.name || data?.recipeName || '미스틱 에너지';
    const attempts = Number(data?.attempts || 1), successCount = Number(data?.successCount ?? (success ? 1 : 0));
    const summary = `<div class="ws28-material-summary"><span>제작 <b>${fmt(attempts)}회</b></span><span>성공 <b>${fmt(successCount)}회</b></span><span>실패 <b>${fmt(data?.failureCount ?? attempts - successCount)}회</b></span></div>`;
    if (data?.category === 'MERCENARY_CRAFT') {
      const evolutionTiming = data.evolutionCraft
        ? `<p>${success ? '다음 제작 · ' + esc(koreanTime(data.nextAvailableAt)) + ' (한국시간)' : '같은 용병은 재료를 갖추면 즉시 재도전할 수 있습니다.'}</p>`
        : '';
      modal.className = `modal show ws76-simple-result ws81-material-result ${success ? 'is-success' : 'is-failed'}`;
      modal.innerHTML = `<section><small>SSS LIMITED · MERCENARY CRAFT</small><h2>${success?'용병 제작 성공':'용병 제작 실패'}</h2>${success?`<img src="${esc(asset(output.image))}" alt="${esc(outputName)}"><b>${esc(outputName)}</b><p>용병 보관함에 ${esc(outputName)} ${fmt(output.quantity || 1)}장이 지급되었습니다.</p>`:`<div class="ws76-result-failure-mark"><b>FAILED</b></div><b>${esc(outputName)}</b><p>${data.evolutionCraft?'21레벨 '+esc(data.input.name)+' 보존 · 1레벨 중복카드와 재화 소모':'투입한 재료와 비용이 소모되었습니다.'}</p>`}${evolutionTiming}${data.awakenedOmegaCraft||data.evolutionCraft?`<p>실패 누적 ${fmt(data.pity.failures)} / 10회 · ${data.pity.guaranteed?'다음 제작 100% 성공':success?'성공으로 누적 초기화':'재접속 후에도 유지'}</p>`:''}<button type="button">확인</button></section>`;
      modal.querySelector('button').onclick=()=>{modal.className='modal';modal.innerHTML='';renderWorkshop();};return;
    }
    if (data?.equipmentCraft) {
      modal.className = `modal show ws76-simple-result ws81-material-result ${success ? 'is-success' : 'is-failed'}`;
      modal.innerHTML = `<section><small>EQUIPMENT FORGE · ${data.guaranteed ? 'GUARANTEED' : '10% CHANCE'}</small><h2>${success ? '장비 제작 성공' : '장비 제작 실패'}</h2>${success ? `<img src="${esc(asset(output.image))}" alt="${esc(outputName)}"><b>${esc(outputName)} +0 획득</b><p>투입 장비가 소모되었으며, 실패 누적이 초기화되었습니다.</p>` : `<div class="ws76-result-failure-mark" aria-hidden="true"><i></i><b>FAILED</b></div><b>+${Number(data.input?.level??10)} ${esc(data.input?.name)} ${data.input?.preserved===false?'소모':'보존'}</b>${data.input?.repairRecordId?`<p>강화 센터 → 파괴 기록에서 리페어권으로 +${Number(data.input?.level??10)} 장비를 복구할 수 있습니다.</p>`:''}<p>${Number(data.masterStarSpent)>0?'재료·마스터의 별·코인':'재료·코인'}은 소모되었습니다.<br>실패 누적 ${fmt(data.pity.failures)} / ${fmt(data.pity.pityAfter)}회<br>${data.pity.guaranteed ? '<strong>다음 제작 100% 성공</strong>' : '누적 횟수는 다음 제작으로 이어집니다.'}</p>`}<button type="button">확인</button></section>`;
      normalizeImages(modal);
      modal.querySelector('button').onclick = () => { modal.className = 'modal'; modal.innerHTML = ''; renderWorkshop(); };
      return;
    }
    modal.className = `modal show ws76-simple-result ws81-material-result ${success ? 'is-success' : 'is-failed'}`;
    modal.innerHTML = success
      ? `<section><small>MATERIAL FABRICATION COMPLETE</small><h2>재료 제작 완료</h2><img decoding="async" src="${esc(asset(output.image || MYSTIC_ENERGY_IMAGE))}" alt="${esc(outputName)}"><b>${esc(outputName)} × ${fmt(output.quantity || 1)}</b>${summary}<p>제작된 아이템이 인벤토리에 정상 지급되었습니다.</p><button type="button">확인</button></section>`
      : `<section><small>MATERIAL FABRICATION FAILED</small><h2>재료 제작 실패</h2><div class="ws76-result-failure-mark" aria-hidden="true"><i></i><b>FAILED</b></div><b>${esc(outputName)}</b>${summary}<p>획득한 재료가 없습니다. 투입된 재료와 재화는 반환되지 않습니다.</p><button type="button">확인</button></section>`;
    normalizeImages(modal);
    modal.querySelector('button').onclick = () => { modal.className = 'modal'; modal.innerHTML = ''; renderWorkshop(); };
  }

  async function craftBattleSuit() {
    const recipe = (workshopState?.recipes || []).find(row => row.category === 'BATTLE_SUIT_CRAFT' && Number(row.id) === Number(selectedBattleSuitRecipe));
    if (!recipe || workshopBusy) return;
    const pending = currentMutationRequest('battleSuit');
    const [pendingRecipeId, pendingPayment] = String(pending?.target || '').split(':');
    const recovering = pendingRecipeId === String(recipe.id);
    const info = window.WorkshopRecipes.describe(recipe, workshopState, battleSuitPayment);
    const paymentType = recovering ? pendingPayment || 'BOTH' : info.cost.type;
    if (!recovering && !info.ready) {
      return alert('배틀슈트 제작에 필요한 슈트 코어 또는 재화가 부족합니다.');
    }
    const outputName = recipe.output_name || recipe.name || '배틀슈트';
    const paymentLabel = [info.cost.coin > 0 ? `코인 ${fmt(info.cost.coin)}` : '', info.cost.stars > 0 ? `마스터의 별 ${fmt(info.cost.stars)}개` : ''].filter(Boolean).join(' + ');
    const prompt = recovering
      ? `${outputName} 제작 결과를 동일 요청번호로 안전하게 재확인합니다.`
      : `${outputName}\n성공 확률 ${Number(recipe.success_rate ?? 100)}% · 투입: 슈트 코어 ${fmt((recipe.materials || [])[0]?.quantity || 1)}개${paymentLabel ? ' + ' + paymentLabel : ''}\n실패 시 모든 투입 재료와 재화는 반환되지 않습니다. 제작하시겠습니까?`;
    if (!confirm(prompt)) return;
    const ticket = prepareMutationRequest('battleSuit', recovering ? pending.target : `${recipe.id}:${paymentType}`, 'WORKSHOP-BATTLE-SUIT');
    if (ticket.blocked) return alert('이전 배틀슈트 제작 결과를 먼저 확인해야 합니다. 이전에 선택한 설계도로 다시 시도해 주세요.');
    const actionVersion = ++workshopActionVersion;
    const epoch = routeEpoch;
    const session = sessionIdentity();
    const ownsAction = () => actionVersion === workshopActionVersion;
    const sameSession = () => session === sessionIdentity();
    const canPresent = () => ownsAction() && sameSession() && epoch === routeEpoch && workshopMounted();
    workshopBusy = true;
    renderWorkshop();
    let reconcile = false;
    try {
      const data = await api('workshop/craft', { method: 'POST', body: JSON.stringify({ recipeId: recipe.id, paymentType, requestId: ticket.requestId }) });
      clearMutationRequest('battleSuit', ticket.requestId);
      if (!ownsAction()) return;
      if (canPresent()) {
        workshopLoadVersion += 1;
        acceptWorkshopState(data.state);
        syncWorkshopBalances(data);
        await presentWorkshopAssembly(data, recipe, canPresent, () => showBattleSuitResult(data, outputName));
      }
    } catch (error) {
      const uncertain = mutationTransportUncertain(error);
      if (uncertain) reconcile = true;
      else clearMutationRequest('battleSuit', ticket.requestId);
      if (canPresent()) alert(uncertain ? mutationRetryMessage('배틀슈트 제작') : error.message);
    } finally {
      if (ownsAction()) {
        workshopBusy = false;
        if (workshopMounted()) {
          if (reconcile) void bindWorkshopView({fresh:true});
          else if (canPresent()) renderWorkshop();
          else void bindWorkshopView({fresh:true});
        }
      }
    }
  }

  function showBattleSuitResult(data, fallbackName) {
    const modal = document.getElementById('modal');
    if (!modal) return;
    const success = data?.success === true && data?.output;
    const output = data?.output || {};
    const outputName = output.name || fallbackName || data?.recipeName || '배틀슈트';
    modal.className = `modal show ws76-simple-result ws81-suit-result ${success ? 'is-success' : 'is-failed'}`;
    modal.innerHTML = success
      ? `<section><small>BATTLE SUIT FORGE COMPLETE</small><h2>배틀슈트 제작 성공</h2><img decoding="async" src="${esc(asset(output.image))}" alt="${esc(outputName)}"><b>${esc(outputName)}</b><p>완성된 배틀슈트가 장비창에 정상 지급되었습니다.</p><button type="button">확인</button></section>`
      : `<section><small>BATTLE SUIT FORGE FAILED</small><h2>배틀슈트 제작 실패</h2><div class="ws76-result-failure-mark" aria-hidden="true"><i></i><b>FAILED</b></div><b>${esc(outputName)}</b><p>제작 판정에 실패했습니다. 투입된 슈트 코어와 재화는 반환되지 않습니다.</p><button type="button">확인</button></section>`;
    normalizeImages(modal);
    modal.querySelector('button').onclick = () => { modal.className = 'modal'; modal.innerHTML = ''; renderWorkshop(); };
  }

  async function synthesizeEquipment() {
    if (workshopBusy) return;
    let ticket = null;
    let reconcile = false;
    const actionVersion = ++workshopActionVersion;
    const epoch = routeEpoch;
    const session = sessionIdentity();
    const ownsAction = () => actionVersion === workshopActionVersion;
    const sameSession = () => session === sessionIdentity();
    const canPresent = () => ownsAction() && sameSession() && epoch === routeEpoch && workshopMounted();
    workshopBusy = true;
    renderWorkshop();
    try {
      const nextState = await api('workshop');
      if (!ownsAction()) return;
      if (!canPresent()) return;
      workshopState = nextState;
      const recipe = (workshopState?.synthesis || []).find(row => Number(row.recipe_id) === Number(selectedSynthesisRecipe));
      renderWorkshop();
      if (!recipe) return alert('현재 공개된 합성 레시피가 아닙니다.');
      const required = synthRequired(recipe);
      const materialRequired = synthMaterialRequired(recipe);
      const pending = pendingSynthesisSelection();
      const recovering = pending.recipeId === Number(recipe.recipe_id);
      const maxAttempts = synthMaxAttempts(recipe);
      const attempts = recovering ? pending.attempts : Math.max(1, Math.min(maxAttempts, requestedSynthesisAttempts));
      const totalRequired = required * attempts;
      const totalMaterialRequired = materialRequired * attempts;
      const materialLine = materialRequired ? `\n추가 재료 ${recipe.material_name || recipe.material_code} ${fmt(totalMaterialRequired)}개도 함께 소모됩니다.` : '';
      if (!canSynthesize(recipe) && !recovering) return alert(`합성 재료가 부족합니다: ${synthShortage(recipe)}`);
      if (!recovering && attempts > maxAttempts) return alert(`현재 일괄 합성은 최대 ${fmt(maxAttempts)}회까지 가능합니다.`);
      const confirmation = recovering
        ? `${recipe.name} ${fmt(attempts)}회 합성 결과를 동일 요청번호로 안전하게 재확인합니다.`
        : attempts > 1
          ? `${recipe.name} 중복 장비 ${fmt(totalRequired)}개를 투입해 ${fmt(attempts)}회를 한 번에 합성합니다.${materialLine}\n각 회차 성공 확률 ${Number(recipe.success_rate ?? 100)}% · 실패한 회차도 모든 투입 재료는 소모됩니다.`
          : `${recipe.name} ${fmt(required)}개를 투입해 ${recipe.output_name} 합성을 시도합니다.${materialLine}\nCMS 최신 성공 확률 ${Number(recipe.success_rate ?? 100)}% · 실패해도 모든 투입 재료는 소모됩니다.`;
      if (!confirm(confirmation)) return;
      const requestTarget = recovering ? pending.rawTarget : `${recipe.recipe_id}:${attempts}`;
      ticket = prepareMutationRequest('synthesis', requestTarget, 'SYNTH');
      if (ticket.blocked) return alert('이전 장비 합성 결과를 먼저 확인해야 합니다. 이전에 선택한 합성 계보로 다시 시도해 주세요.');
      const data = await api('workshop/synthesis', { method: 'POST', body: JSON.stringify({ recipeId: recipe.recipe_id, attempts, requestId: ticket.requestId }) });
      clearMutationRequest('synthesis', ticket.requestId);
      if (!ownsAction()) return;
      if (canPresent()) {
        workshopLoadVersion += 1;
        acceptWorkshopState(data.state);
        if (Number(data.attempts || attempts) > 1) showBulkSynthesisResult(data, canPresent);
        else await showSynthesisReveal(data, required, canPresent);
      }
    } catch (error) {
      const uncertain = ticket && mutationTransportUncertain(error);
      if (uncertain) reconcile = true;
      else if (ticket) clearMutationRequest('synthesis', ticket.requestId);
      if (canPresent()) alert(uncertain ? mutationRetryMessage('장비 합성') : error.message);
    } finally {
      if (ownsAction()) {
        workshopBusy = false;
        requestedSynthesisAttempts = 1;
        if (workshopMounted()) {
          if (reconcile) void bindWorkshopView({fresh:true});
          else if (canPresent()) renderWorkshop();
          else void bindWorkshopView({fresh:true});
        }
      }
    }
  }

  function showBulkSynthesisResult(data, isCurrent = () => true) {
    const modal = document.getElementById('modal');
    if (!modal || !isCurrent()) return;
    const input = data.input || {};
    const material = data.material || null;
    const output = data.output || {};
    const attempts = Math.max(1, Number(data.attempts || 1));
    const successCount = Math.max(0, Number(data.successCount || 0));
    const failureCount = Math.max(0, Number(data.failureCount ?? attempts - successCount));
    const outcomes = Array.isArray(data.outcomes) && data.outcomes.length
      ? data.outcomes
      : Array.from({ length: attempts }, (_, index) => ({ attempt: index + 1, success: index < successCount }));
    const resultClass = successCount === attempts ? 'is-perfect' : successCount ? 'is-mixed' : 'is-all-failed';
    modal.className = `modal show ws81-bulk-result-modal ${resultClass}`;
    modal.innerHTML = `<section class="ws81-bulk-result" style="--bulk-slide:0;--bulk-open:0">
      <header><div><small id="ws81BulkEyebrow">BATCH LINEAGE FUSION · RESULT SEALED</small><h2>${esc(data.recipeName || '장비 일괄 합성')}</h2><p id="ws81BulkDescription">${fmt(attempts)}회 판정 결과가 봉인됐습니다.${data.replayed ? ' 안전하게 복구한 기존 결과입니다.' : ''}</p></div><span id="ws81BulkPhase">LOCKED</span></header>
      <div class="ws81-bulk-verdict" aria-live="polite"><span id="ws81BulkRound">RESULT LOCK</span><strong id="ws81BulkVerdict">판정 결과 봉인</strong><small id="ws81BulkVerdictDetail">먼저 손잡이를 끝까지 밀어 잠금을 해제하세요.</small></div>
      <div class="ws81-bulk-score">
        <article class="total"><small>총 합성</small><b>${fmt(attempts)}</b><em>회</em></article>
        <article class="success"><small>공개된 성공</small><b id="ws81BulkSuccess">0</b><em>회</em></article>
        <article class="failure"><small>공개된 실패</small><b id="ws81BulkFailure">0</b><em>회</em></article>
      </div>
      <div class="ws81-bulk-equipment">
        <figure><span>CONSUMED</span><img decoding="async" src="${esc(asset(input.image))}" alt=""><figcaption><b>${esc(input.name || '투입 장비')}</b><small>${fmt(input.quantity || attempts * Number(input.perAttempt || 1))}개 소모</small></figcaption></figure>
        <i aria-hidden="true">→</i>
        <figure class="output"><span>RESULT SEALED</span><img decoding="async" src="${esc(asset(output.image))}" alt=""><figcaption><b>${esc(output.name || '결과 장비')}</b><small id="ws81BulkOutputCount">획득 수량 잠금</small></figcaption></figure>
      </div>
      ${material ? `<div class="ws81-bulk-material"><img decoding="async" src="${esc(asset(material.image))}" alt=""><span><small>ADDITIONAL MATERIAL CONSUMED</small><b>${esc(material.name || material.code)} × ${fmt(material.quantity)}</b></span></div>` : ''}
      <section class="ws81-bulk-outcomes"><header><b>회차별 판정</b><span id="ws81BulkOutcomeMeta">공개 0 / ${fmt(attempts)}</span></header><div>${outcomes.map((outcome, index) => `<span class="pending" data-bulk-roll="${index}" title="${fmt(outcome?.attempt || index + 1)}회차 판정 대기"><i>${fmt(outcome?.attempt || index + 1)}</i><b>대기</b></span>`).join('')}</div></section>
      <div class="ws81-bulk-slider"><span id="ws81BulkInstruction">밀어서 회차별 합성 판정을 시작하세요</span><div id="ws81BulkTrack" tabindex="0" role="slider" aria-label="일괄 합성 결과 잠금 해제" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i id="ws81BulkHandle">➜</i><b>밀어서 결과 잠금 해제</b></div></div>
      <p class="ws81-bulk-note">장착 중인 장비는 소모 대상에서 제외됩니다. 잠금 해제 후 1회차부터 성공·실패가 순서대로 공개되며, 실패한 회차의 장비${material ? '와 추가 재료' : ''}는 반환되지 않습니다.</p>
      <button type="button" id="ws81BulkClose" disabled>회차별 판정 진행 전</button>
    </section>`;
    normalizeImages(modal);
    const panel = modal.querySelector('.ws81-bulk-result');
    const eyebrow = modal.querySelector('#ws81BulkEyebrow');
    const description = modal.querySelector('#ws81BulkDescription');
    const phase = modal.querySelector('#ws81BulkPhase');
    const round = modal.querySelector('#ws81BulkRound');
    const verdict = modal.querySelector('#ws81BulkVerdict');
    const verdictDetail = modal.querySelector('#ws81BulkVerdictDetail');
    const shownSuccess = modal.querySelector('#ws81BulkSuccess');
    const shownFailure = modal.querySelector('#ws81BulkFailure');
    const outcomeMeta = modal.querySelector('#ws81BulkOutcomeMeta');
    const outputLabel = modal.querySelector('.ws81-bulk-equipment figure.output>span');
    const outputCount = modal.querySelector('#ws81BulkOutputCount');
    const slider = modal.querySelector('.ws81-bulk-slider');
    const instruction = modal.querySelector('#ws81BulkInstruction');
    const track = modal.querySelector('#ws81BulkTrack');
    const handle = modal.querySelector('#ws81BulkHandle');
    const trackLabel = track.querySelector('b');
    const close = modal.querySelector('#ws81BulkClose');
    let dragging = false;
    let unlocked = false;

    const playOutcomeSequence = async () => {
      const pace = Math.max(52, Math.min(230, Math.floor(5200 / attempts)));
      const lockBeat = Math.max(35, Math.floor(pace * .34));
      let successShown = 0;
      let failureShown = 0;
      await wait(260);
      for (let index = 0; index < outcomes.length; index += 1) {
        if (!isCurrent() || !panel?.isConnected) return;
        const outcome = outcomes[index] || {};
        const attempt = Number(outcome.attempt || index + 1);
        const roll = modal.querySelector(`[data-bulk-roll="${index}"]`);
        phase.textContent = `JUDGEMENT ${fmt(attempt)} / ${fmt(attempts)}`;
        round.textContent = `${fmt(attempt)}회차 판정`;
        verdict.textContent = '판정 중';
        verdictDetail.textContent = `${String(input.name || '장비')}${material ? ` + ${String(material.name || material.code)}` : ''} 계보 코어 확인`;
        roll?.classList.remove('pending');
        roll?.classList.add('resolving');
        if (roll?.querySelector('b')) roll.querySelector('b').textContent = '판정';
        roll?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
        panel.classList.remove('strike-success', 'strike-failure');
        await wait(lockBeat);
        if (!isCurrent() || !panel?.isConnected) return;
        const successful = outcome.success === true;
        if (successful) successShown += 1;
        else failureShown += 1;
        roll?.classList.remove('resolving');
        roll?.classList.add(successful ? 'success' : 'failure');
        roll?.setAttribute('title', `${fmt(attempt)}회차 ${successful ? '성공' : '실패'}`);
        if (roll?.querySelector('b')) roll.querySelector('b').textContent = successful ? '성공' : '실패';
        shownSuccess.textContent = fmt(successShown);
        shownFailure.textContent = fmt(failureShown);
        outcomeMeta.textContent = `공개 ${fmt(index + 1)} / ${fmt(attempts)} · 성공 ${fmt(successShown)} · 실패 ${fmt(failureShown)}`;
        verdict.textContent = successful ? 'SUCCESS' : 'FAILED';
        verdictDetail.textContent = successful ? `${String(output.name || '결과 장비')} 1개 확보` : `투입 장비 ${fmt(input.perAttempt || 1)}개${material ? ` + ${String(material.name || material.code)} ${fmt(material.perAttempt || 1)}개` : ''} 소멸`;
        panel.classList.add(successful ? 'strike-success' : 'strike-failure');
        navigator.vibrate?.(successful ? 32 : [44, 18, 44]);
        await wait(Math.max(20, pace - lockBeat));
        panel.classList.remove('strike-success', 'strike-failure');
      }
      await wait(320);
      if (!isCurrent() || !panel?.isConnected) return;
      panel.classList.remove('sequence-running');
      panel.classList.add('sequence-complete');
      panel.style.setProperty('--bulk-open', 1);
      eyebrow.textContent = 'BATCH LINEAGE FUSION · COMPLETE';
      description.textContent = `${fmt(attempts)}회 판정과 최종 결과 공개가 완료됐습니다.${data.replayed ? ' 안전하게 복구한 기존 결과입니다.' : ''}`;
      phase.textContent = 'BATCH RESULT COMPLETE';
      round.textContent = `${fmt(attempts)}회 판정 완료`;
      verdict.textContent = successCount ? `${fmt(successCount)}회 성공` : '전체 실패';
      verdictDetail.textContent = `성공 ${fmt(successCount)} · 실패 ${fmt(failureCount)}`;
      outputLabel.textContent = 'ACQUIRED';
      outputCount.textContent = `${fmt(output.quantity ?? successCount)}개 획득`;
      instruction.textContent = `최종 결과 공개 완료 · ${String(output.name || '결과 장비')} ${fmt(output.quantity ?? successCount)}개`;
      trackLabel.textContent = '회차별 판정 공개 완료';
      close.textContent = '일괄 합성 결과 확인';
      close.disabled = false;
      navigator.vibrate?.(successCount ? [45, 30, 90] : [90, 35, 130]);
    };

    const unlock = () => {
      if (unlocked || !isCurrent() || !panel?.isConnected) return;
      unlocked = true;
      panel.style.setProperty('--bulk-slide', 100);
      panel.classList.add('unlocked', 'sequence-running');
      slider.classList.add('spent');
      track.setAttribute('aria-valuenow', '100');
      track.setAttribute('aria-disabled', 'true');
      track.tabIndex = -1;
      eyebrow.textContent = 'BATCH LINEAGE FUSION · UNLOCKED';
      description.textContent = '결과 잠금이 해제됐습니다. 회차별 판정을 순서대로 공개합니다.';
      phase.textContent = 'UNLOCKED';
      round.textContent = 'RESULT UNLOCKED';
      verdict.textContent = '회차별 판정 개시';
      verdictDetail.textContent = '1회차부터 결과를 순서대로 공개합니다.';
      instruction.textContent = '잠금 해제 완료 · 판정 시퀀스 진행 중';
      trackLabel.textContent = '잠금 해제 완료 · 판정 시작';
      close.textContent = '회차별 판정 진행 중';
      navigator.vibrate?.([35, 20, 60]);
      void playOutcomeSequence();
    };

    const move = clientX => {
      if (unlocked) return;
      const box = track.getBoundingClientRect();
      const usable = Math.max(1, box.width - handle.offsetWidth - 12);
      const percent = Math.max(0, Math.min(100, (clientX - box.left - handle.offsetWidth / 2 - 6) / usable * 100));
      panel.style.setProperty('--bulk-slide', percent);
      track.setAttribute('aria-valuenow', String(Math.round(percent)));
      if (percent >= 94) unlock();
    };
    handle.onpointerdown = event => { if (!unlocked) { dragging = true; handle.setPointerCapture(event.pointerId); move(event.clientX); } };
    handle.onpointermove = event => { if (dragging) move(event.clientX); };
    handle.onpointerup = handle.onpointercancel = () => { dragging = false; };
    track.onpointerdown = event => { if (event.target !== handle) move(event.clientX); };
    track.onkeydown = event => { if (!unlocked && ['ArrowRight', 'Enter', ' '].includes(event.key)) { event.preventDefault(); move(track.getBoundingClientRect().right); } };
    close.onclick = () => { modal.className = 'modal'; modal.innerHTML = ''; renderWorkshop(); };
  }

  async function showSynthesisReveal(data, required, isCurrent = () => true) {
    const modal = document.getElementById('modal');
    if (!modal || !isCurrent()) return;
    const input = data.input || {};
    const material = data.material || null;
    const output = data.output || {};
    const success = data.success !== false;
    modal.className = 'modal show ws76-reveal-modal ws77-modal';
    modal.innerHTML = `<section class="ws77-reveal ws81-reveal" style="--slide:0;--open:0"><header><div><small>LINEAGE FUSION · ${Number(data.successRate ?? 100)}% PROTOCOL</small><h2>${esc(data.recipeName || '장비 계보 합성')}</h2></div><span id="ws81Phase">투입 장비 동기화 중</span></header><div class="ws77-chamber"><div class="ws77-scanlines"></div><div class="ws77-inputs">${Array.from({ length: Math.min(required, 5) }, (_, index) => `<figure style="--i:${index}"><span>${esc(input.rarity || 'EQUIPMENT')}</span><img decoding="async" src="${esc(asset(input.image))}" alt=""><figcaption>${esc(input.name || '투입 장비')}</figcaption></figure>`).join('')}${material ? `<figure class="ws81-reveal-material" style="--i:${Math.min(required, 5)}"><span>${esc(material.rarity || 'MATERIAL')}</span><img decoding="async" src="${esc(asset(material.image))}" alt=""><figcaption>${esc(material.name || material.code)} × ${fmt(material.quantity)}</figcaption></figure>` : ''}</div><div class="ws77-reactor"><i></i><b id="ws81Charge">0%</b><small>CORE CHARGE</small></div><div class="ws77-output"><figure><span>${esc(output.rarity || 'EQUIPMENT')}</span><img decoding="async" src="${esc(asset(output.image))}" alt=""><figcaption><small>LINEAGE RESULT</small><b>${esc(output.name)}</b><em>PVE +${fmt(output.pvePower)} · PVP +${fmt(output.pvpPower)}</em></figcaption></figure></div><div class="ws77-failure"><strong>FUSION FAILED</strong><span>투입 장비 ${fmt(required)}개${material ? `와 ${esc(material.name || material.code)} ${fmt(material.quantity)}개가` : '가'} 소멸했습니다.</span></div><div class="ws77-shutter left"></div><div class="ws77-shutter right"></div><div class="ws77-flash"></div></div><div class="ws77-progress"><i></i><span id="ws81ProgressText">계보 데이터 결속 0%</span></div><div class="ws77-slider locked"><span id="ws81Instruction">합성로 충전이 완료될 때까지 기다려 주세요</span><div id="ws81Track" tabindex="0" role="slider" aria-label="합성 결과 공개" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i id="ws81Handle">➜</i><b>밀어서 결과 개방</b></div></div><button id="ws81Close" disabled>합성 결과 확인 완료</button></section>`;
    normalizeImages(modal);
    const panel = modal.querySelector('.ws81-reveal');
    const phase = modal.querySelector('#ws81Phase');
    const charge = modal.querySelector('#ws81Charge');
    const progress = modal.querySelector('.ws77-progress i');
    const progressText = modal.querySelector('#ws81ProgressText');
    const slider = modal.querySelector('.ws77-slider');
    const instruction = modal.querySelector('#ws81Instruction');
    const track = modal.querySelector('#ws81Track');
    const handle = modal.querySelector('#ws81Handle');
    const close = modal.querySelector('#ws81Close');
    let ready = false;
    let dragging = false;
    let revealed = false;
    for (const step of [{ p: 18, t: '장비 서명 분석', d: 220 }, { p: 46, t: '동일 장비 분해', d: 280 }, { p: 72, t: '계보 코어 결속', d: 320 }, { p: 100, t: '합성 판정 봉인', d: 380 }]) {
      await wait(step.d);
      if (!isCurrent() || !panel?.isConnected) return;
      charge.textContent = `${step.p}%`;
      progress.style.width = `${step.p}%`;
      progressText.textContent = `${step.t} ${step.p}%`;
      phase.textContent = step.t;
      if (step.p >= 46) panel.classList.add('consume');
      if (step.p >= 72) panel.classList.add('critical');
    }
    ready = true;
    panel.classList.add('charged');
    slider.classList.remove('locked');
    instruction.textContent = '손잡이를 끝까지 밀어 합성 판정을 확인하세요';
    phase.textContent = 'RESULT SEALED';
    const move = clientX => {
      if (!ready || revealed) return;
      const box = track.getBoundingClientRect();
      const usable = Math.max(1, box.width - handle.offsetWidth - 12);
      const percent = Math.max(0, Math.min(100, (clientX - box.left - handle.offsetWidth / 2 - 6) / usable * 100));
      panel.style.setProperty('--slide', percent);
      track.setAttribute('aria-valuenow', String(Math.round(percent)));
      if (percent < 94) return;
      revealed = true;
      panel.style.setProperty('--slide', 100);
      panel.style.setProperty('--open', 1);
      panel.classList.add('revealed', success ? 'succeeded' : 'failed');
      phase.textContent = success ? 'SYNTHESIS COMPLETE' : 'SYNTHESIS FAILED';
      instruction.textContent = success ? `${output.name} 획득` : `합성 실패 · 투입 장비 ${fmt(required)}개${material ? ` + ${String(material.name || material.code)} ${fmt(material.quantity)}개` : ''} 소모`;
      close.disabled = false;
      navigator.vibrate?.(success ? [45, 30, 45, 30, 120] : [120, 55, 180]);
    };
    handle.onpointerdown = event => { if (ready) { dragging = true; handle.setPointerCapture(event.pointerId); move(event.clientX); } };
    handle.onpointermove = event => { if (dragging) move(event.clientX); };
    handle.onpointerup = handle.onpointercancel = () => { dragging = false; };
    track.onpointerdown = event => { if (event.target !== handle) move(event.clientX); };
    track.onkeydown = event => { if (ready && ['ArrowRight', 'Enter', ' '].includes(event.key)) { event.preventDefault(); move(track.getBoundingClientRect().right); } };
    close.onclick = () => { modal.className = 'modal'; modal.innerHTML = ''; renderWorkshop(); };
  }

  function applyScrapyardResult(result) {
    const scrap = scrapyardState;
    if (!scrap || !result || result.replayed) return;
    const access = { ...(scrap.access || {}) };
    const best = { ...(scrap.best || {}) };
    access.usedRuns = Number(access.usedRuns || 0) + 1;
    access.remainingRuns = Math.max(0, Number(access.remainingRuns || 0) - 1);
    best[result.difficulty?.id] = Math.max(Number(best[result.difficulty?.id] || 0), Number(result.wavesCleared || 0));
    const rewardMap = new Map((result.rewards || []).map(reward => [String(reward.rewardRef || reward.itemCode || ''), Number(reward.quantity || 0)]));
    const parts = (scrap.parts || []).map(item => rewardMap.has(String(item.code)) ? { ...item, quantity: Number(item.quantity || 0) + rewardMap.get(String(item.code)) } : item);
    scrapyardState = { ...scrap, access, best, parts, deckPower: Number(result.baseDeckPower ?? scrap.deckPower ?? 0), deckCards: result.deckCards || scrap.deckCards };
  }

  async function showScrapyardConnecting(difficultyId, isActive=()=>true) {
    await globalThis.ensureFeatureResources('battleV2');
    if(!isActive())return false;
    const modal=document.getElementById('modal'),difficulty=scrapyardState?.settings?.difficulties?.find(row=>row.id===difficultyId);
    if(!modal||!globalThis.ProjectVBattleV3Live?.ready?.())throw Error('V3 전투 화면을 준비하지 못했습니다. 다시 도전해 주세요.');
    const view=globalThis.ProjectVBattleV3Live.prepareLoading({modal,mode:'PVE',playerName:loadUser?.()?.nickname||'원정대',opponentName:difficulty?.name||'폐차장',autoText:'폐차장 전장을 준비하고 있습니다.'});
    modal.classList.add('ws98-entry-connecting');
    view.stage.querySelector('.battle-v3-header strong').textContent='폐차장';
    view.stage.querySelector('.battle-v3-header small').textContent='연속 교전 · 부품 회수';
    return true;
  }

  function closeScrapyardConnecting() {
    const modal = document.getElementById('modal');
    if (modal?.classList.contains('ws98-entry-connecting')) { modal.className = 'modal'; modal.innerHTML = ''; }
  }

  async function refreshScrapyard(version) {
    const epoch = routeEpoch;
    try {
      const next = await api('scrapyard/status');
      if (version !== scrapyardSyncVersion || epoch !== routeEpoch || !scrapyardMounted()) return;
      scrapyardState = next;
      if (!scrapyardBusy && document.getElementById('scrapyardRootV1881')) renderScrapyard();
    } catch (error) {
      console.warn('[scrapyard] background refresh failed', error);
    }
  }

  async function runScrapyard(difficulty) {
    if (scrapyardBusy) return;
    const ticket = prepareMutationRequest('scrapyard', difficulty, 'SCRAP');
    if (ticket.blocked) return alert('이전 폐차장 원정 결과를 먼저 확인해야 합니다. 이전에 선택한 난이도로 다시 시도해 주세요.');
    if (!ticket.reused) {
      const routes = scrapyardState.settings?.difficulties?.find(zone => zone.id === difficulty)?.routes;
      ticket.route = routes?.find(route => route.key === selectedSalvageRoute)?.key || routes?.[0]?.key;
      persistPendingRequests();
    }
    const actionVersion = ++scrapyardActionVersion;
    const epoch = routeEpoch;
    const session = sessionIdentity();
    const ownsAction = () => actionVersion === scrapyardActionVersion;
    const sameSession = () => session === sessionIdentity();
    const canPresent = () => ownsAction() && sameSession() && epoch === routeEpoch && scrapyardMounted();
    scrapyardBusy = true;
    activeScrapRun = difficulty;
    renderScrapyard();
    let reconcile = false,resultHasBeenReceived=false,receivedResult=null;
    try {
      if(!await showScrapyardConnecting(difficulty,canPresent))return;
      const result = await requestScrapyardResult(ticket, canPresent);
      if (!result) return;
      receivedResult = result;
      resultHasBeenReceived=true;
      if (!ownsAction()) return;
      if (canPresent()) {
        scrapyardLoadVersion += 1;
        applyScrapyardResult(result);
        scrapyardBusy = false;
        activeScrapRun = '';
        renderScrapyard();
        const syncVersion = ++scrapyardSyncVersion;
        const refreshPromise = refreshScrapyard(syncVersion);
        if (typeof window.playScrapyardBattleV1698 === 'function') {
          await window.playScrapyardBattleV1698(result, { asset, esc, fmt, normalizeImages, wait, isActive: canPresent, showResult: (modal, battleResult) => { if (canPresent()) showScrapResult(modal, battleResult); } });
        } else {
          showScrapResult(document.getElementById('modal'), result);
        }
        void refreshPromise;
      }
    } catch (error) {
      const uncertain = scrapyardTransportUncertain(error);
      if (uncertain) reconcile = true;
      else if(!resultHasBeenReceived)clearMutationRequest('scrapyard', ticket.requestId);
      if (canPresent()) {
        closeScrapyardConnecting();
        if(resultHasBeenReceived){
          const modal=document.getElementById('modal');
          try { modal.__battleV2Renderer?.destroy(); } catch (_) {}
          modal.className='modal';modal.innerHTML='';
          showScrapResult(modal, receivedResult);
        } else alert(uncertain ? mutationRetryMessage('폐차장 원정') : error.message);
      }
    } finally {
      if (ownsAction()) {
        scrapyardBusy = false;
        activeScrapRun = '';
        if (scrapyardMounted()) {
          if (reconcile) void refreshScrapyard(++scrapyardSyncVersion);
          else if (canPresent()) renderScrapyard();
          else void bindScrapyardView();
        }
      }
    }
  }

  function showScrapResult(modal, result) {
    if (!modal) return;
    const rewards = result.rewards || [];
    const salvage = result.salvage;
    const title = result.success ? '폐차장 완주 성공' : salvage?.completed ? '중간 회수 완료' : '원정 종료';
    modal.className = 'modal show ws76-battle-modal';
    modal.innerHTML = `<section class="ws76-operation-result sy-result ${result.success ? 'success' : 'failed'}" role="dialog" aria-label="폐차장 원정 결과">
      <small>${esc(result.difficulty?.name)}${salvage ? ' · '+esc(salvage.name) : ''}</small><h2>${title}</h2>
      <p>${salvage ? `${fmt(result.defeated)} / ${fmt(result.enemiesTotal)}기 격파 · 회수 지점 ${fmt(salvage.completed)} / 3` : `${fmt(result.wavesCleared)} / ${fmt(result.difficulty?.waves)} 웨이브`}</p>
      ${salvage ? salvageCheckpoints(salvage.checkpoints,salvage.completed) : ''}
      <div>${result.entryTicket?.consumed ? '<article><b>폐차장 출입 허가증</b><strong>1장 사용</strong></article>' : ''}
      ${rewards.map(reward => `<article><b>${esc(reward.rewardName||reward.rewardRef||reward.rewardType)}</b><strong>+${fmt(reward.quantity)}</strong></article>`).join('')}
      ${rewards.length ? '' : '<p>이번 원정에서 회수한 보상이 없습니다.</p>'}</div><button type="button">폐차장으로 돌아가기</button></section>`;
    if(result.presentationIssue){const notice=document.createElement('p');notice.textContent=result.presentationIssue;modal.querySelector('button').before(notice);}
    modal.querySelector('button').onclick = () => { clearMutationRequest('scrapyard',result.requestId||currentMutationRequest('scrapyard')?.requestId);modal.className = 'modal'; modal.innerHTML = '';renderScrapyard(); };
  }

  window.workshopView = workshopView;
  window.bindWorkshopView = bindWorkshopView;
  window.scrapyardView = scrapyardView;
  window.bindScrapyardView = bindScrapyardView;
})();
