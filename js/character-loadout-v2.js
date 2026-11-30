/* REVERSE CALL CHARACTER LOADOUT V2
 * Production candidate: consumes the live character/loadout contract and the
 * existing equip/unequip endpoints. Preview pages inject only a fixture request
 * adapter; the renderer and interaction code are shared with production.
 */
(() => {
  'use strict';

  const STANDARD_SLOT_ORDER = ['WEAPON', 'ACCESSORY', 'TOP', 'BOTTOM', 'SHOES'];
  const BATTLE_SUIT_SLOT = 'BATTLE_SUIT';
  const SLOT_ORDER = [...STANDARD_SLOT_ORDER, BATTLE_SUIT_SLOT];
  const SLOT_LABELS = { WEAPON: '무기', ACCESSORY: '장신구', TOP: '상의', BOTTOM: '하의', SHOES: '신발', BATTLE_SUIT: '배틀슈트' };
  const SLOT_CODES = { WEAPON: 'WP', ACCESSORY: 'AC', TOP: 'TP', BOTTOM: 'BT', SHOES: 'SH', BATTLE_SUIT: 'BS' };
  const RARITY_ORDER = ['MYTHIC', 'LEGENDARY', 'EPIC', 'RARE', 'MAGIC', 'NORMAL'];
  const RARITY_LABELS = { NORMAL: '일반', MAGIC: '고급', RARE: '희귀', EPIC: '영웅', LEGENDARY: '전설', MYTHIC: '신화' };
  const TAB_LABELS = { equipment: '장비', title: '칭호', garage: '이동수단', skillChips: '스킬칩' };
  const TUNING_PATH = 'character/garage/tuning';
  const TUNING_SLOTS = {
    frame: { label: '프레임', effect: '긴급 구난' },
    engine: { label: '엔진', effect: '재점화' },
    tire: { label: '타이어', effect: '위기 이탈' }
  };
  const TITLE_STYLE_LABELS = { DEFAULT: '기본', FOREST: '숲', FLAME: '화염', FROST: '서리', STORM: '폭풍', SHADOW: '그림자', GOLD: '황금', RAINBOW: '무지개', VOID: '심연', CRIMSON: '진홍', CHALLENGER: '챌린저', COMPLETIONIST: '도감의 정점', TROPHY_HUNTER: '승리의 증명', GAMBLING_KING: '천 번의 적중', ASURA_BALBALTA: '만 번의 적중', SUPPORTER_VIP: '운영에 도움을 주신', BLUE_BEAST: '챌린저 누적 10회 달성', BUS_DRIVER: '행정부 정직원', CHAT_SQUAD:'채팅부대 · 함께 만드는 함성', CHAMPIONS_RULER:'챔스의 지배자', SPECIAL_OPS_COMMANDER:'특공사령관', SECRET_POLICE: '핑두의 비밀경찰', ADMINISTRATION: '헌신의 증표', FLAG_BRIGADE: '끝까지 깃발을 지켜낸 자', IMMORTAL_HEIR: '불멸의 왕 · 시즌 1' };
  const UNLOCK_LABELS = { MANUAL: '운영 지급', COLLECTION_COUNT: '도감 달성', GRADE_COUNT: '등급 도감', MEMBER_COMPLETE: '멤버 도감', CARD_SET: '카드 세트', CONTENT_CLEAR: '콘텐츠 클리어', COLLECTION_MASTERY: '카드 도감 100% · 대상 차량 90% 이상 (신규 4종 제외)', TROPHY_KINDS: '서로 다른 트로피 4종', PREDICTION_HITS: '승부예측 누적 적중 1,000회', CHALLENGER_TOTAL: '챌린저 누적 10회 달성', TERRITORY_VICTORIES: '영토전 30승 · 개인 교전 8,000승' };

  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[char]));
  const formatNumber = (value) => Number(value || 0).toLocaleString('ko-KR');
  const normalizeRarity = (value) => RARITY_LABELS[String(value || '').toUpperCase()] ? String(value).toUpperCase() : 'NORMAL';
  const rarityClass = (value) => `is-${normalizeRarity(value).toLowerCase()}`;
  const titleStyleClass = (value) => `is-title-${String(value || 'DEFAULT').toLowerCase().replace(/[^a-z0-9_-]/g, '')}`;
  const titleFontClass = (value) => {
    const preset = String(value || 'DEFAULT').toLowerCase().replace(/[^a-z0-9_-]/g, '');
    return `is-font-${preset} title-font-${preset}`;
  };

  const icon = (name) => {
    const paths = {
      equipment: '<path d="m5 4 14 16M19 4 5 20M4 7l2-3 4 1M20 7l-2-3-4 1"/>',
      title: '<path d="M7 4h10v4c0 3-2.2 5.5-5 6-2.8-.5-5-3-5-6V4Zm-3 1h3v3c0 2-1.2 3-3 3V5Zm16 0h-3v3c0 2 1.2 3 3 3V5ZM12 14v5m-4 1h8"/>',
      garage: '<path d="M4 15h16l-1-5-2-2H7l-2 2-1 5Zm2 0v3m12-3v3M8 12h8M7 8l1-3h8l1 3"/>',
      avatar: '<path d="M8.5 8.5c.7-2.8 2-4.3 3.5-4.3s2.8 1.5 3.5 4.3l-1.2 3.2-2.3 1.6-2.3-1.6-1.2-3.2Z"/><path d="M5 21c.6-4.8 2.9-7.5 7-7.5s6.4 2.7 7 7.5M8 15.2l4 3.4 4-3.4"/>',
      skillChips: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4"/><rect x="10" y="10" width="4" height="4"/>',
      filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
      power: '<path d="M13 2 5 13h6l-1 9 8-12h-6l1-8Z"/>',
      shield: '<path d="m12 3 7 3v5c0 4.5-2.8 7.8-7 10-4.2-2.2-7-5.5-7-10V6l7-3Z"/>',
      close: '<path d="M6 6l12 12M18 6 6 18"/>',
      previous: '<path d="m15 6-6 6 6 6"/>',
      next: '<path d="m9 6 6 6-6 6"/>',
      check: '<path d="m5 12 4 4L19 6"/>'
    };
    return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.equipment}</svg>`;
  };

  function create(root, options = {}) {
    if (!root) throw new Error('장비 시스템을 표시할 영역이 없습니다.');

    const state = {
      data: null,
      tab: options.initialTab || new URL(window.location.href).searchParams.get('tab') || 'equipment',
      slot: 'ALL',
      rarity: 'ALL',
      sort: 'POWER',
      search: '',
      busy: false,
      chipSlot: 1,
      garagePreviewId: null,
      garageFilter: null,
      titleProgress: {},
      notice: null,
      noticeTimer: 0
    };
    const suitCatalog = { open: false, suits: null, pending: false, failed: false };
    let destroyed = false;
    let loadGeneration = 0;
    let quantitiesLoading = false;
    let quantitiesFailed = false;
    let quantitiesCursor = 0;
    const tuning = { snapshot: null, pending: null, slot: null, invoker: null, stage: 0, notice: '', error: '', loadError: '', saving: false };
    if (!TAB_LABELS[state.tab]) state.tab = 'equipment';

    const profile = options.profile || (typeof window.loadUser === 'function' ? window.loadUser() : null) || { nickname: '플레이어' };
    const request = options.request || ((path, init = {}) => {
      if (typeof window.apiRequest !== 'function') return Promise.reject(new Error('API 연결을 찾을 수 없습니다.'));
      return window.apiRequest(path, init);
    });
    const runes = options.createRuneSockets?.({
      request, profile,
      getInstance(id) { return state.data?.instances?.find(row => Number(row.instanceId) === Number(id)); },
      onRender() { if (!destroyed && state.data) render(); },
      onFocusSocket(id) { if (!destroyed) root.querySelector(`[data-rune-instance="${Number(id)}"]`)?.focus({ preventScroll: true }); },
      onChange(runeState, response) { options.onChange?.(state.data, { ...response, runes: runeState }); }
    }) || null;
    const assetBase = String(options.assetBase || '');
    const resolveAsset = (path) => {
      const value = String(path || '').replace(/\\/g, '/');
      if (!value || /^(?:https?:|data:|blob:|\/)/i.test(value)) return value;
      return `${assetBase}${value.replace(/^\.\//, '')}`;
    };

    const equippedInstance = (slot) => {
      const id = Number(state.data?.loadout?.[slot] || 0);
      return state.data?.instances?.find((row) => Number(row.instanceId) === id) || null;
    };
    const equippedTitle = () => {
      const id = Number(state.data?.equippedTitleId || 0);
      if (state.data?.equippedTitleId === null) return null;
      return state.data?.titles?.find((row) => Number(row.id) === id) || state.data?.bonuses?.title || null;
    };
    const equippedVehicle = () => {
      const id = Number(state.data?.equippedVehicleId || 0);
      if (state.data?.equippedVehicleId === null) return null;
      return state.data?.vehicles?.find((row) => Number(row.id) === id) || state.data?.bonuses?.garage || null;
    };
    const garageRows = () => state.data?.vehicles || [];
    const garageVehicle = () => garageRows().find(row => Number(row.id) === state.garagePreviewId)
      || equippedVehicle() || garageRows().find(row => row.owned) || garageRows()[0] || null;
    const activeGarageId = () => Number(state.data?.equippedVehicleId || 0);
    const garageStatus = row => Number(row.id) === activeGarageId() ? '장착 중' : row.owned ? '보유' : '미획득';

    function recalculate() {
      if (!state.data) return;
      let equipmentPve = 0;
      let equipmentPvp = 0;
      let battleSuitPve = 0;
      state.data.instances = (state.data.instances || []).map((row) => {
        const equipped = Number(state.data.loadout?.[row.item?.slot] || 0) === Number(row.instanceId);
        if (equipped) {
          if (row.item?.slot === BATTLE_SUIT_SLOT) battleSuitPve += Number(row.item?.pvePower || 0);
          else {
            equipmentPve += Number(row.item?.pvePower || 0);
            equipmentPvp += Number(row.item?.pvpPower || 0);
          }
        }
        return { ...row, equipped };
      });
      const title = equippedTitle();
      const vehicle = equippedVehicle();
      const titlePve = Number(title?.pvePower || 0);
      const garagePve = Number(vehicle?.pvePower || 0);
      const garagePvp = Number(vehicle?.pvpPower || 0);
      state.data.bonuses = {
        ...(state.data.bonuses || {}), equipmentPve, equipmentPvp, battleSuitPve, titlePve, titlePvp: titlePve,
        garagePve, garagePvp, pve: equipmentPve + battleSuitPve + titlePve + garagePve, pvp: equipmentPvp + titlePve + garagePvp
      };
    }

    function showNotice(message, error = false) {
      window.clearTimeout(state.noticeTimer);
      state.notice = { message, error };
      renderNotice();
      state.noticeTimer = window.setTimeout(() => {
        state.notice = null;
        renderNotice();
      }, error ? 2600 : 1400);
    }

    function renderNotice() {
      const host = root.querySelector('[data-loadout-notice]');
      if (!host) return;
      if (!state.notice) {
        host.className = 'clv2-notice';
        host.textContent = '';
        return;
      }
      host.className = `clv2-notice is-visible${state.notice.error ? ' is-error' : ''}`;
      host.textContent = state.notice.message;
    }

    const itemImage = item => window.SoopketmonEquipmentThumbnails?.[String(item?.image || '').replace(/\\/g,'/').replace(/^\.?\//,'').split(/[?#]/)[0]] || item?.image;
    const art = (item, eager = false, row = null) => item?.image
      ? `<img class="clv2-art-image" src="${escapeHtml(resolveAsset(runes?.artSource(row)||itemImage(item)))}" alt="${escapeHtml(item.name || '')}" loading="${eager ? 'eager' : 'lazy'}" decoding="async">`
      : '<span class="clv2-art-empty" aria-hidden="true"></span>';

    const equipmentName = row => `${row?.item?.name || '미장착'}${row?.enhancement ? ` +${Number(row.enhancement.level || 0)}` : ''}`;
    // Decoration belongs only to this equipment view, never rarity/card frames.
    const glowLevel = row => STANDARD_SLOT_ORDER.includes(row?.item?.slot) && [8, 9, 10, 11, 12, 13, 14, 15].includes(Number(row?.enhancement?.level)) ? Number(row.enhancement.level) : 0;
    const glowAttribute = row => glowLevel(row) ? `data-enhancement-glow="${glowLevel(row)}"${glowLevel(row) >= 11 ? ' data-enhancement-tier="advanced"' : ''}` : '';
    const equipmentArtAttributes = row => [glowAttribute(row), runes?.artAttributes(row)].filter(Boolean).join(' ');
    const glowArt = row => glowLevel(row) ? `<span class="clv2-enhancement-light" aria-hidden="true">${glowLevel(row) >= 13 ? '<i class="clv2-enhancement-tracer"></i>' : ''}${glowLevel(row) >= 14 ? '<i class="clv2-enhancement-sparks"></i>' : ''}</span><b class="clv2-enhancement-level" aria-hidden="true">+${glowLevel(row)}</b>` : '';
    function slotCard(slot) {
      const row = equippedInstance(slot);
      const item = row?.item;
      const isBattleSuit = slot === BATTLE_SUIT_SLOT;
      return `<article class="clv2-equip-slot slot-${slot.toLowerCase()} ${item ? `is-filled ${rarityClass(item.rarity)}` : 'is-empty'}" data-slot-card="${slot}">
        <span class="clv2-slot-index">${SLOT_CODES[slot]}</span>
        <span class="clv2-slot-label">${SLOT_LABELS[slot]}</span>
        <button class="clv2-slot-hit" type="button" data-slot-filter="${slot}" aria-label="${SLOT_LABELS[slot]} 장비 보기"></button>
        <div class="clv2-item-art clv2-slot-art" ${equipmentArtAttributes(row)}>${runes?.layers(row)||''}${item ? art(item, true, row) : `<span class="clv2-slot-ghost">${icon(slot === 'ACCESSORY' || isBattleSuit ? 'shield' : 'equipment')}</span>`}${glowArt(row)}${runes?.fx(row)||''}${runes?.socket(row,slot)||''}</div>
        <div class="clv2-slot-caption"><strong>${escapeHtml(equipmentName(row))}</strong><small>${item ? `${RARITY_LABELS[normalizeRarity(item.rarity)]} · ${isBattleSuit ? 'PVE 전용' : 'PVE'} +${formatNumber(item.pvePower)}` : isBattleSuit ? 'PVE 전용 외형 슬롯' : '슬롯을 선택해 장착'}</small>${runes?.caption(row)||''}</div>
        ${item ? `<button class="clv2-slot-remove" type="button" data-unequip="${slot}" aria-label="${SLOT_LABELS[slot]} 장착 해제">${icon('close')}</button>` : ''}
      </article>`;
    }

    function filteredEquipment() {
      let rows = [...(state.data?.instances || [])];
      if (state.slot !== 'ALL') rows = rows.filter((row) => row.item?.slot === state.slot);
      if (state.rarity !== 'ALL') rows = rows.filter((row) => normalizeRarity(row.item?.rarity) === state.rarity);
      if (state.search) {
        const query = state.search.toLocaleLowerCase('ko-KR');
        rows = rows.filter((row) => `${row.item?.name || ''} ${row.item?.description || ''}`.toLocaleLowerCase('ko-KR').includes(query));
      }
      const rarityIndex = (value) => RARITY_ORDER.indexOf(normalizeRarity(value));
      rows.sort((a, b) => {
        if (state.sort === 'RECENT') return String(b.acquiredAt || '').localeCompare(String(a.acquiredAt || ''));
        if (state.sort === 'RARITY') return rarityIndex(a.item?.rarity) - rarityIndex(b.item?.rarity) || Number(b.item?.totalPower || 0) - Number(a.item?.totalPower || 0);
        if (state.sort === 'NAME') return String(a.item?.name || '').localeCompare(String(b.item?.name || ''), 'ko-KR');
        return Number(b.item?.totalPower || 0) - Number(a.item?.totalPower || 0);
      });
      return rows;
    }

    function equipmentItem(row) {
      const item = row.item || {};
      const isBattleSuit = item.slot === BATTLE_SUIT_SLOT;
      const quantityKnown = Number.isFinite(row.quantity) || !state.data.equipmentQuantitiesPending;
      const quantity = quantityKnown ? Math.max(0, Number(row.quantity ?? 1)) : null;
      return `<article class="clv2-inventory-item ${rarityClass(item.rarity)}${row.equipped ? ' is-equipped' : ''}${isBattleSuit ? ' is-battle-suit' : ''}">
        <button type="button" class="clv2-inventory-hit" data-equip="${row.instanceId}" ${row.equipped ? 'disabled' : ''} aria-label="${escapeHtml(item.name)} 장비 장착"></button>
        <span class="clv2-item-grade">${RARITY_LABELS[normalizeRarity(item.rarity)]}</span>
        <div class="clv2-item-art clv2-inventory-art" ${equipmentArtAttributes(row)}>${runes?.layers(row)||''}${art(item, false, row)}${glowArt(row)}${runes?.fx(row)||''}${runes?.socket(row)||''}<span data-equipment-quantity="${item.id}" data-equipment-instance="${row.instanceId}" class="clv2-item-quantity" aria-label="${quantityKnown ? `보유 수량 ${formatNumber(quantity)}개` : '보유 수량 확인 중'}">${quantityKnown ? `×${formatNumber(quantity)}` : '…'}</span></div>
        <span class="clv2-equipped-mark">${icon('check')} 장착</span>
        <span class="clv2-item-copy"><strong>${escapeHtml(equipmentName(row))}</strong><small>${SLOT_LABELS[item.slot] || item.slot || ''} · ${isBattleSuit ? 'PVE 전용' : 'PVE'} +${formatNumber(item.pvePower)}</small>${Number(row.enhancement?.level)>0||row.polish?.attempts?`<small>개별 장비 · #${escapeHtml(row.instanceId)}</small>`:''}${row.polish?.attempts?`<small class="clv2-growth">연마 ${row.polish.attempts}회 · ${escapeHtml(row.polishSummary)}</small>`:''}${row.regionEquipment?`<small class="clv2-growth">${escapeHtml(row.regionEquipment.description)}</small>${row.regionEquipment.kind==='SET'?`<small>2세트 · ${escapeHtml(row.regionEquipment.two)}<br>4세트 · ${escapeHtml(row.regionEquipment.four)}</small>`:''}`:''}</span>
        ${runes?.caption(row)||''}
      </article>`;
    }

    function profilePanel() {
      const bonuses = state.data?.bonuses || {};
      const title = equippedTitle();
      return `<aside class="clv2-profile-panel">
        <header class="clv2-panel-heading"><span>OPERATOR STATUS</span><i>01</i></header>
        <div class="clv2-profile-name"><small>현재 계정</small><strong>${escapeHtml(profile.nickname || '플레이어')}</strong>${titleBadge(title)}</div>
        <div class="clv2-power-core"><span>통합 전투 보너스</span><strong>${formatNumber(Number(bonuses.pve || 0) + Number(bonuses.pvp || 0))}</strong><small>배틀슈트는 PVE에만 반영</small></div>
        <dl class="clv2-stat-list">
          <div><dt>PVE 전투력</dt><dd>+${formatNumber(bonuses.pve)}</dd></div>
          <div><dt>PVP 전투력</dt><dd>+${formatNumber(bonuses.pvp)}</dd></div>
          <div><dt>일반 장비 (PVE)</dt><dd>+${formatNumber(bonuses.equipmentPve)}</dd></div>
          <div class="clv2-battle-suit-stat"><dt>배틀슈트 (PVE 전용)</dt><dd>+${formatNumber(bonuses.battleSuitPve)}</dd></div>
          <div><dt>칭호 보너스</dt><dd>+${formatNumber(bonuses.titlePve)}</dd></div>
          <div><dt>이동수단</dt><dd>+${formatNumber(bonuses.garagePve)}</dd></div>
        </dl>
        ${bonuses.pveEquipmentRuntime?.summary?`<div class="clv2-active-growth"><b>PVE 장비 효과</b><p>${escapeHtml(bonuses.pveEquipmentRuntime.summary)}</p><small>${escapeHtml([...(bonuses.pveEquipmentRuntime.sets||[]).map(s=>s.name+' '+s.count+'부위'),...(bonuses.pveEquipmentRuntime.defenseSets||[]).map(s=>s.name+' '+s.count+'/'+s.required+' · '+(s.active?'방어 세트 완성':'완성 효과 미적용'))].join(' · '))}</small></div>`:''}
        ${runes?.optionPanel()||''}
        <div class="clv2-profile-foot"><i></i><span>LIVE LOADOUT</span><b>${SLOT_ORDER.filter((slot) => equippedInstance(slot)).length} / ${SLOT_ORDER.length}</b></div>
      </aside>`;
    }

    function battleSuitCatalog() {
      if (state.slot !== BATTLE_SUIT_SLOT) return '';
      let content = '';
      if (suitCatalog.open) {
        if (suitCatalog.pending) content = '<p role="status">배틀슈트 목록을 불러오는 중입니다.</p>';
        else if (suitCatalog.failed) content = '<button type="button" data-retry-suit-catalog>다시 불러오기</button>';
        else {
          const rows = suitCatalog.suits || [];
          content = rows.length ? '<ul>' + rows.map(suit => `<li>${art(suit)}<strong>${escapeHtml(suit.name)}</strong><span>PVE +${formatNumber(suit.pvePower)}</span></li>`).join('') + '</ul>' : '<p>공개된 배틀슈트가 없습니다.</p>';
        }
      }
      return `<section class="clv2-suit-catalog"><button type="button" data-suit-catalog aria-expanded="${suitCatalog.open}" aria-controls="clv2-public-suits">배틀슈트 도감</button><div id="clv2-public-suits">${content}</div></section>`;
    }

    async function toggleSuitCatalog(retry = false) {
      suitCatalog.open = retry || !suitCatalog.open;
      if (!suitCatalog.open || suitCatalog.suits || suitCatalog.pending) { render(); return; }
      suitCatalog.pending = true;
      suitCatalog.failed = false;
      render();
      try { suitCatalog.suits = (await request('character/battle-suits')).suits; }
      catch { suitCatalog.failed = true; }
      finally { suitCatalog.pending = false; if (!destroyed) render(); }
    }

    function inventoryPanel() {
      const rows = filteredEquipment();
      return `<aside class="clv2-inventory-panel">
        <header class="clv2-panel-heading"><span>OWNED EQUIPMENT</span><i data-equipment-total>${equipmentQuantityLabel()}</i></header>
        <div class="clv2-inventory-toolbar">
          <label class="clv2-search"><span>장비 검색</span><input type="search" value="${escapeHtml(state.search)}" placeholder="장비명 검색" data-equipment-search></label>
          <label><span>등급</span><select data-equipment-rarity><option value="ALL">전체 등급</option>${RARITY_ORDER.map((rarity) => `<option value="${rarity}"${state.rarity === rarity ? ' selected' : ''}>${RARITY_LABELS[rarity]}</option>`).join('')}</select></label>
          <label><span>정렬</span><select data-equipment-sort><option value="POWER"${state.sort === 'POWER' ? ' selected' : ''}>전투력 높은 순</option><option value="RARITY"${state.sort === 'RARITY' ? ' selected' : ''}>등급 높은 순</option><option value="RECENT"${state.sort === 'RECENT' ? ' selected' : ''}>최근 획득 순</option><option value="NAME"${state.sort === 'NAME' ? ' selected' : ''}>이름 순</option></select></label>
        </div>
        <div class="clv2-slot-filters" role="group" aria-label="장비 부위 필터">
          <button type="button" class="${state.slot === 'ALL' ? 'is-active' : ''}" data-slot-filter="ALL">전체</button>
          ${SLOT_ORDER.map((slot) => `<button type="button" class="${state.slot === slot ? 'is-active' : ''}" data-slot-filter="${slot}">${SLOT_LABELS[slot]}</button>`).join('')}
        </div>
        ${battleSuitCatalog()}
        <div class="clv2-inventory-grid">${rows.length ? rows.map(equipmentItem).join('') : '<div class="clv2-empty-state"><b>조건에 맞는 장비가 없습니다.</b><span>필터를 변경해 주세요.</span></div>'}</div>
      </aside>`;
    }

    function equipmentView() {
      const avatar = state.data?.equippedAvatar || null;
      const battleSuit = equippedInstance(BATTLE_SUIT_SLOT)?.item || null;
      const operatorImage = avatar?.equipmentImage || 'assets/ui/character-loadout-v2/quartermaster-v1.webp';
      const operatorAlt = avatar?.name ? `${avatar.name} 장착 아바타` : '장비 관리 오퍼레이터';
      return `<section class="clv2-view clv2-equipment-view">
        ${profilePanel()}
        <article class="clv2-armory-stage${avatar?.equipmentImage ? ' has-equipped-avatar' : ''}" data-avatar-code="${escapeHtml(avatar?.code || '')}">
          <header class="clv2-stage-status"><span><i></i> EQUIPMENT LINK ONLINE</span><b>LOADOUT 06</b></header>
          <div class="clv2-armory-backdrop" aria-hidden="true"></div>
          <div class="clv2-reactor" aria-hidden="true"><i></i><i></i><i></i></div>
          <img class="clv2-quartermaster${avatar?.equipmentImage ? ' is-equipped-avatar' : ''}" src="${escapeHtml(resolveAsset(operatorImage))}" alt="${escapeHtml(operatorAlt)}" loading="eager" decoding="async">
          ${battleSuit ? `<div class="clv2-battle-suit-readout"><small>EQUIPPED BATTLE SUIT · PVE ONLY</small><strong>${escapeHtml(battleSuit.name)}</strong><span>PVE 전투력 +${formatNumber(battleSuit.pvePower)}</span></div>` : ''}
          ${SLOT_ORDER.map(slotCard).join('')}
          <div class="clv2-stage-readout"><small>ACTIVE CONFIGURATION</small><strong>${SLOT_ORDER.filter((slot) => equippedInstance(slot)).length} SLOT LINKED</strong><span>배틀슈트는 장비창 인물 외형을 바꾸지 않고 PVE 전투력만 적용합니다.</span></div>
        </article>
        ${inventoryPanel()}
      </section>`;
    }

    function titleBadge(row) {
      const style = String(row?.stylePreset || 'DEFAULT').toLowerCase().replace(/[^a-z0-9_-]/g, '');
      if(row?.code==='COMMON_S1_TITLE'||style==='immortal_heir'){
        if(typeof window.publicTitleBadgeHtml==='function')return window.publicTitleBadgeHtml(row,{compact:false});
        return '<span class="public-title-badge title-style-immortal_heir"><img src="/assets/ui/titles/immortal-heir-nameplate-v2.webp" alt="불멸의 계승자" width="1040" height="308"></span>';
      }
      const appearance = ['completionist','trophy_hunter','gambling_king','asura_balbalta','challenger','supporter_vip','blue_beast','bus_driver','chat_squad','champions_ruler','special_ops_commander','secret_police','administration','flag_brigade'].includes(style) ? 'public-title-badge title-style-' + style : titleStyleClass(row?.stylePreset);
      return '<span class="' + appearance + ' ' + titleFontClass(row?.fontPreset) + '">[' + escapeHtml(row?.badgeText || row?.name || '칭호 없음') + ']</span>';
    }

    function titleBonusLabel(row) {
      if (row?.code === 'COMMON_S1_TITLE') return 'PVE·PVP 전투력 +' + formatNumber(row.pvePower);
      if (['RAID_BUS_DRIVER','ADMINISTRATION'].includes(row?.code) && !row.pvePower) return '명예 칭호 · 전투력 보너스 없음';
      if (['COLLECTION_MASTERY','TROPHY_KINDS'].includes(row?.unlockType) && !row.pvePower) return '업적 칭호';
      return '전체 전투 +' + formatNumber(row?.pvePower);
    }

    function titleProgress(row) {
      const progress = state.titleProgress[row.code];
      if (row.owned || !progress) return '';
      if (row.unlockType === 'TERRITORY_VICTORIES') {
        const items=[['영토전 승리',progress.roundWins,progress.roundGoal],['개인 교전 승리',progress.battleWins,progress.battleGoal]];
        return '<div class="clv2-title-progress clv2-title-progress-territory">'+items.map(([label,value,goal])=>{
          const current=Math.max(0,Number(value)||0),target=Math.max(1,Number(goal)||1),percent=Math.min(100,current/target*100);
          return '<span>'+label+' <b>'+formatNumber(current)+' / '+formatNumber(target)+'승</b></span><div class="clv2-title-progress-track" role="progressbar" aria-label="'+label+'" aria-valuemin="0" aria-valuemax="'+target+'" aria-valuenow="'+Math.min(current,target)+'"><i style="width:'+percent+'%"></i></div>';
        }).join('')+'<small>두 조건 모두 달성 시 획득 · 개인 교전은 공격·방어 승리 합산</small></div>';
      }
      if (row.unlockType === 'CHALLENGER_TOTAL') return '<div class="clv2-title-progress"><span>챌린저 누적 <b>' + formatNumber(progress.owned) + ' / ' + formatNumber(progress.goal) + '회</b></span><div class="clv2-title-progress-track" role="progressbar" aria-label="챌린저 누적 달성 횟수" aria-valuemin="0" aria-valuemax="' + Number(progress.goal) + '" aria-valuenow="' + Math.min(Number(progress.owned),Number(progress.goal)) + '"><i style="width:' + Math.min(100,Math.max(0,Number(progress.owned)/Number(progress.goal)*100)) + '%"></i></div></div>';
      if (row.unlockType === 'COLLECTION_MASTERY') return '<div class="clv2-title-progress"><span>카드 <b>' + formatNumber(progress.cards.owned) + ' / ' + formatNumber(progress.cards.total) + '</b></span><span>대상 차량 <b>' + formatNumber(progress.vehicles.owned) + ' / ' + formatNumber(Math.ceil(progress.vehicles.total * .9)) + '</b></span></div>';
      if (row.unlockType === 'PREDICTION_HITS') return '<div class="clv2-title-progress"><span>누적 적중 <b>' + formatNumber(progress.owned) + ' / ' + formatNumber(progress.goal) + '회</b></span><div class="clv2-title-progress-track" role="progressbar" aria-label="승부예측 적중 횟수" aria-valuemin="0" aria-valuemax="' + Number(progress.goal) + '" aria-valuenow="' + Math.min(Number(progress.owned),Number(progress.goal)) + '"><i style="width:' + Math.min(100,Math.max(0,Number(progress.owned)/Number(progress.goal)*100)) + '%"></i></div></div>';
      if (row.unlockType === 'TROPHY_KINDS') return '<div class="clv2-title-progress"><span>트로피 종류 <b>' + formatNumber(progress.owned) + ' / 4</b></span></div>';
      return '';
    }

    function titleRequirement(row) {
      if(row.code==='COMMON_S1_TITLE')return 'S1 PVE 또는 PVP Lv.50 · 같은 모드 20일 참여 · 해당 시즌 24일차부터 왕좌의 가루 100개로 제작';
      const cfg = row.unlockConfig || {};
      if (row.unlockType === 'TERRITORY_VICTORIES') return `영토전 ${formatNumber(cfg.roundWins || 30)}승 + 영토전 내 개인 교전 ${formatNumber(cfg.battleWins || 8000)}승 모두 달성`;
      if (row.unlockType === 'CHALLENGER_TOTAL') return `챌린저 누적 ${formatNumber(cfg.count || 10)}회 달성`;
      if (row.unlockType === 'PREDICTION_HITS') return `승부예측 누적 적중 ${formatNumber(cfg.count || 1000)}회`;
      if (row.unlockType === 'COLLECTION_COUNT') return `도감 ${formatNumber(cfg.count || 1)}장`;
      if (row.unlockType === 'GRADE_COUNT') return `${escapeHtml(cfg.grade || '지정 등급')} ${formatNumber(cfg.count || 1)}장`;
      return UNLOCK_LABELS[row.unlockType] || '운영 지급';
    }

    function titleView() {
      const rows = state.data?.titles || [];
      const active = equippedTitle();
      const owned = rows.filter((row) => row.owned).length;
      return `<section class="clv2-view clv2-title-view">
        <article class="clv2-title-showcase ${titleStyleClass(active?.stylePreset)}">
          ${active?.code === 'COMMON_S1_TITLE' ? '' : `<div class="clv2-title-sigil${active?.image ? ' has-emblem' : ''}" aria-hidden="true">${active?.image ? '<img src="' + escapeHtml(resolveAsset(active.image)) + '" alt="" width="256" height="256">' : icon('title')}</div>
          <p>ACTIVE TITLE SIGNATURE</p>`}
          <h2 class="${titleFontClass(active?.fontPreset)}">${titleBadge(active)}</h2>
          <span>${active ? escapeHtml(active.description || '장착 중인 칭호가 계정과 전투 화면에 적용됩니다.') : '보유 칭호에서 하나를 선택해 장착하세요.'}</span>
          <strong>${active ? titleBonusLabel(active) : '칭호 미장착'}</strong>
          ${active ? '<button type="button" data-title-unequip>칭호 해제</button>' : ''}
        </article>
        <aside class="clv2-title-collection">
          <header class="clv2-panel-heading"><span>TITLE ARCHIVE</span><i>${owned} / ${rows.length}</i></header>
          <div class="clv2-title-grid">${rows.map((row) => `<article class="clv2-title-card ${row.owned ? 'is-owned' : 'is-locked'} ${row.equipped ? 'is-equipped' : ''} ${titleStyleClass(row.stylePreset)}">
            <span>${TITLE_STYLE_LABELS[String(row.stylePreset || 'DEFAULT').toUpperCase()] || '기본'}</span>
            ${row.image ? '<span class="clv2-title-emblem-wrap"><img class="clv2-title-emblem" src="' + escapeHtml(resolveAsset(row.image)) + '" alt="" width="88" height="88" loading="lazy"></span>' : ''}
            <strong class="${titleFontClass(row.fontPreset)}">${titleBadge(row)}</strong>
            <small>${row.owned || ['SUPPORTER','BLUE_BEAST','RAID_BUS_DRIVER','TITLE_CHAT_SQUAD','CLAN_CHAMPIONS_RULER','SPECIAL_OPS_COMMANDER','ADMINISTRATION'].includes(row.code) ? escapeHtml(row.description || '보유 칭호') : titleRequirement(row)}</small>
            ${titleProgress(row)}
            <em>${titleBonusLabel(row)}</em>
            ${row.owned ? (row.equipped ? '<button type="button" disabled>장착 중</button>' : `<button type="button" data-title-equip="${row.id}">장착</button>`) : '<button type="button" disabled>미획득</button>'}
          </article>`).join('') || '<div class="clv2-empty-state"><b>등록된 칭호가 없습니다.</b></div>'}</div>
        </aside>
      </section>`;
    }

    function vehicleCard(row, selectedId) {
      const id = Number(row.id);
      const status = garageStatus(row);
      return `<button type="button" class="clv2-vehicle-card ${rarityClass(row.rarity)}" data-garage-preview="${id}" aria-pressed="${id === selectedId}" aria-label="${escapeHtml(row.name)} · ${status}">
        <span class="clv2-vehicle-thumb">${row.image ? `<img src="${escapeHtml(resolveAsset(itemImage(row)))}" loading="lazy" decoding="async" alt="">` : icon('garage')}</span>
        <span class="clv2-vehicle-card-name">${escapeHtml(row.name)}</span>
        <span class="clv2-vehicle-card-meta"><span>${RARITY_LABELS[normalizeRarity(row.rarity)]}</span><span>${status}</span></span>
      </button>`;
    }

    const tuningVehicleId = () => state.tab === 'garage' && Number(garageVehicle()?.id) === activeGarageId() ? activeGarageId() : 0;
    const tuningSnapshot = () => tuning.snapshot?.vehicleId === tuningVehicleId() ? tuning.snapshot : null;
    const tuningArt = (slot, stage) => `<img src="${escapeHtml(resolveAsset(`assets/ui/garage/tuning-v2/${slot}-${stage}.webp`))}" alt="" draggable="false" decoding="async">`;

    function tuningSlots() {
      const snapshot = tuningSnapshot();
      return Object.entries(TUNING_SLOTS).map(([slot, { label }]) => {
        const stage = Number(snapshot?.equipped[slot]) || 0;
        const status = stage ? `${stage}단계` : snapshot ? '미장착' : tuning.loadError ? '다시 확인' : '확인 중';
        return `<button type="button" class="clv2-tuning-slot clv2-tuning-slot-${slot}" data-tuning-slot="${slot}" data-part-stage="${stage}" aria-label="${label} · ${status}" aria-haspopup="dialog">
          ${tuningArt(slot, stage || 1)}<b>${label}</b><span>${status}</span>
        </button>`;
      }).join('');
    }

    function renderTuningSlots() {
      const slots = root.querySelector('[data-tuning-slots]');
      if (!slots) return;
      const focusedSlot = document.activeElement?.dataset.tuningSlot;
      slots.innerHTML = tuningSlots();
      if (focusedSlot) slots.querySelector(`[data-tuning-slot="${focusedSlot}"]`)?.focus({ preventScroll: true });
    }

    function renderTuningDialog(focus) {
      const dialog = root.querySelector('[data-tuning-dialog]');
      if (!dialog || !tuning.slot) return;
      const { label, effect } = TUNING_SLOTS[tuning.slot];
      const snapshot = tuningSnapshot();
      const parts = snapshot?.parts.filter(part => part.slot === tuning.slot) || [];
      const installed = snapshot?.equipped[tuning.slot] || 0;
      const selected = parts.find(part => part.stage === tuning.stage) || parts.find(part => part.stage === installed) || parts.find(part => part.owned) || parts[0];
      tuning.stage = selected?.stage || 0;
      const previousFocus = dialog.contains(document.activeElement) ? document.activeElement : null;
      const previousStage = previousFocus?.dataset.tuningStage;
      const previousSlot = previousFocus?.dataset.tuningSwitch;
      const stateLabel = part => part.stage === installed ? '장착 중' : part.owned ? '보유' : part.available ? '미획득' : '사용 불가';
      const canEquip = selected?.owned && selected.stage !== installed;
      dialog.innerHTML = `<header class="clv2-tuning-heading">
        <div><h2 id="clv2-tuning-title">차량 튜닝</h2><p>${escapeHtml(equippedVehicle()?.name)}</p></div>
        <button type="button" class="clv2-tuning-button clv2-tuning-close" data-tuning-close aria-label="닫기" autofocus>${icon('close')}</button>
      </header>
      <div class="clv2-tuning-categories" role="group" aria-label="튜닝 부위">
        ${Object.entries(TUNING_SLOTS).map(([slot, category]) => {
          const mounted = snapshot?.equipped[slot];
          return `<button type="button" data-tuning-switch="${slot}" aria-pressed="${slot === tuning.slot}" ${tuning.saving ? 'disabled' : ''}>
            <b>${category.label}</b><span>${mounted ? `${mounted}단계 장착` : snapshot ? '미장착' : '확인 중'}</span>
          </button>`;
        }).join('')}
      </div>${selected ? `
        <div class="clv2-tuning-detail" data-part-stage="${selected.stage}">
          <div class="clv2-tuning-preview">${tuningArt(tuning.slot, selected.stage)}</div>
          <div class="clv2-tuning-part-copy">
            <h3>${escapeHtml(selected.name)}</h3>
            <p class="clv2-tuning-part-meta"><b>${selected.stage}단계</b> <span>${stateLabel(selected)}</span></p>
            <div class="clv2-tuning-effect"><p><strong>${effect}</strong> <span>예정 효과</span></p>
              <p>${escapeHtml(selected.effect)}</p>
              ${selected.extraEffect ? `<p>${escapeHtml(selected.extraEffect)}</p>` : ''}
            </div>
          </div>
        </div>
        <div class="clv2-tuning-stages" role="group" aria-label="${label} 단계">
          ${parts.map(part => `<button type="button" class="clv2-tuning-stage" data-tuning-stage="${part.stage}" data-part-stage="${part.stage}" aria-pressed="${part.stage === tuning.stage}" ${tuning.saving ? 'disabled' : ''}>
            ${tuningArt(tuning.slot, part.stage)}<b>${part.stage}단계</b><span>${stateLabel(part)}</span>
          </button>`).join('')}
        </div>
        ${tuning.error ? `<p class="clv2-tuning-error" role="alert">${escapeHtml(tuning.error)}</p>` : ''}
        <footer class="clv2-tuning-actions">
          <span class="clv2-tuning-notice" role="status">${escapeHtml(tuning.notice)}</span>
          ${installed ? `<button type="button" class="clv2-tuning-button" data-tuning-remove ${tuning.saving ? 'disabled' : ''}>장착 해제</button>` : ''}
          <button type="button" class="clv2-tuning-button is-primary" data-tuning-apply ${tuning.saving || !canEquip ? 'disabled' : ''}>${tuning.saving ? '저장 중…' : canEquip ? `${selected.stage}단계 장착` : stateLabel(selected)}</button>
        </footer>` : tuning.loadError ? `
        <p class="clv2-tuning-error" role="alert">${escapeHtml(tuning.loadError)}</p>
        <button type="button" class="clv2-tuning-button" data-tuning-retry>다시 시도</button>` : '<p class="clv2-tuning-pending" role="status">부품을 불러오는 중…</p>'}`;
      if (!dialog.open) dialog.showModal();
      const selector = focus || (previousStage ? `[data-tuning-stage="${previousStage}"]` : previousSlot ? `[data-tuning-switch="${previousSlot}"]` : '[data-tuning-close]');
      if (selector) dialog.querySelector(selector)?.focus({ preventScroll: true });
    }

    function closeTuning() {
      const slot = tuning.invoker;
      tuning.slot = null;
      tuning.invoker = null;
      root.querySelector('[data-tuning-dialog]')?.close();
      if (slot) root.querySelector(`[data-tuning-slot="${slot}"]`)?.focus({ preventScroll: true });
    }

    function cancelTuningRead() {
      tuning.pending?.controller.abort();
      tuning.pending = null;
    }

    function readTuningResponse(response, vehicleId) {
      const snapshot = response?.tuning;
      if (snapshot?.vehicleId !== vehicleId || !Array.isArray(snapshot.parts) || !snapshot.equipped ||
          snapshot.parts.some(part => !Object.hasOwn(TUNING_SLOTS, part?.slot) || !Number.isInteger(part.stage) || part.stage < 1 || part.stage > 5)) {
        throw new Error('차고지 튜닝 정보를 확인할 수 없습니다.');
      }
      return snapshot;
    }

    async function loadTuning(force = false) {
      const vehicleId = tuningVehicleId();
      if (!vehicleId || destroyed || tuning.saving || (!force && (tuningSnapshot() || tuning.pending?.vehicleId === vehicleId))) return;
      cancelTuningRead();
      const pending = { vehicleId, controller: new AbortController() };
      tuning.pending = pending;
      tuning.loadError = '';
      renderTuningDialog();
      try {
        const response = await request(`${TUNING_PATH}?vehicleId=${vehicleId}`, { signal: pending.controller.signal });
        if (tuning.pending !== pending || tuningVehicleId() !== vehicleId) return;
        tuning.snapshot = readTuningResponse(response, vehicleId);
      } catch (error) {
        if (tuning.pending === pending && tuningVehicleId() === vehicleId) tuning.loadError = error?.message || '부품을 불러오지 못했습니다.';
      } finally {
        if (tuning.pending === pending) {
          tuning.pending = null;
          if (tuningVehicleId() === vehicleId) {
            renderTuningSlots();
            renderTuningDialog();
          }
        }
      }
    }

    function selectTuningSlot(slot, fromShowcase = false) {
      if (!tuningVehicleId() || !Object.hasOwn(TUNING_SLOTS, slot) || state.busy) return;
      if (fromShowcase) tuning.invoker = slot;
      tuning.slot = slot;
      tuning.stage = 0;
      tuning.notice = '';
      tuning.error = '';
      renderTuningDialog(fromShowcase ? '[data-tuning-close]' : `[data-tuning-switch="${slot}"]`);
      if (!tuning.loadError) void loadTuning();
    }

    async function saveTuning(action) {
      const snapshot = tuningSnapshot();
      const slot = tuning.slot;
      if (state.busy || !snapshot || !slot) return;
      const installed = snapshot.equipped[slot];
      const stage = action === 'unequip' ? installed : tuning.stage;
      if (!stage || (action === 'equip' && (stage === installed || !snapshot.parts.some(part => part.slot === slot && part.stage === stage && part.owned)))) return;
      cancelTuningRead();
      state.busy = true;
      tuning.saving = true;
      tuning.notice = '';
      tuning.error = '';
      renderTuningDialog('[data-tuning-close]');
      const { vehicleId } = snapshot;
      let refresh = false;
      try {
        const response = await request(TUNING_PATH, { method: 'POST', body: JSON.stringify({ vehicleId, slot, stage, action }) });
        if (destroyed || tuningVehicleId() !== vehicleId) return;
        tuning.snapshot = readTuningResponse(response, vehicleId);
        const updated = tuning.snapshot.equipped[slot];
        const applied = action === 'equip' ? updated === stage : !updated;
        renderTuningSlots();
        const { label } = TUNING_SLOTS[slot];
        const message = applied
          ? `${label} ${action === 'equip' ? `${stage}단계 장착 완료` : '장착 해제'}`
          : `${label}의 최신 장착 상태를 불러왔습니다.`;
        if (tuning.slot) tuning.notice = message;
        else showNotice(message);
      } catch (error) {
        if (destroyed || tuningVehicleId() !== vehicleId) return;
        tuning.error = error?.message || '부품 장착을 처리하지 못했습니다.';
        if (!tuning.slot) showNotice(tuning.error, true);
        refresh = true;
      } finally {
        state.busy = false;
        tuning.saving = false;
        if (!destroyed) renderTuningDialog();
        if (refresh) void loadTuning(true);
      }
    }

    function garageView() {
      const vehicle = garageVehicle();
      const rows = garageRows();
      const owned = rows.filter(row => row.owned);
      const filter = state.garageFilter || (owned.length ? 'owned' : 'all');
      const listed = filter === 'owned' ? owned : rows;
      const id = Number(vehicle?.id) || 0;
      const hasTuning = Boolean(tuningVehicleId());
      const action = hasTuning
        ? '<button type="button" class="clv2-garage-action" data-garage-action data-garage-unequip>차량 장착 해제</button>'
        : vehicle?.owned ? `<button type="button" class="clv2-garage-action is-primary" data-garage-action data-garage-equip="${id}">차량 장착</button>` : '';
      return `<section class="clv2-view clv2-garage-view" aria-label="차고지">
        <article class="clv2-garage-bay ${vehicle ? rarityClass(vehicle.rarity) : 'is-empty'}" aria-labelledby="clv2-garage-vehicle-name">
          <header class="clv2-garage-heading">
            <h2 id="clv2-garage-vehicle-name">${escapeHtml(vehicle?.name || '차고지')}</h2>
            ${vehicle ? `<p><b>${RARITY_LABELS[normalizeRarity(vehicle.rarity)]}</b><span${hasTuning ? ' class="is-equipped"' : ''}>${garageStatus(vehicle)}</span></p>` : ''}
          </header>
          ${vehicle ? `<div class="clv2-garage-display"><div class="clv2-garage-stage">
            ${vehicle.image ? `<img class="clv2-garage-vehicle" src="${escapeHtml(resolveAsset(vehicle.image))}" alt="${escapeHtml(vehicle.name)}" loading="eager" decoding="async" fetchpriority="high">` : '<div class="clv2-garage-empty"><p>차량 이미지 준비 중</p></div>'}
            ${hasTuning ? `<div class="clv2-tuning-slots" data-tuning-slots role="group" aria-label="이동수단 부품 슬롯">${tuningSlots()}</div>` : ''}
          </div></div>
          <div class="clv2-garage-caption">
            ${vehicle.description ? `<p>${escapeHtml(vehicle.description)}</p>` : ''}
            <dl class="clv2-garage-power">
              <div><dt>PvE 전투력</dt><dd>+${formatNumber(vehicle.pvePower)}</dd></div>
              <div><dt>PvP 전투력</dt><dd>+${formatNumber(vehicle.pvpPower)}</dd></div>
            </dl>${action}
          </div>` : `<div class="clv2-garage-empty">${icon('garage')}<p>등록된 이동수단이 없습니다.</p></div>`}
        </article>
        ${rows.length ? `<section class="clv2-vehicle-collection" aria-labelledby="clv2-garage-collection-title">
          <header class="clv2-vehicle-collection-head">
            <h3 id="clv2-garage-collection-title">차량 보관함</h3>
            <div class="clv2-garage-controls">
              <div class="clv2-garage-filters" role="group" aria-label="차량 보유 여부">
                <button type="button" data-garage-filter="owned" aria-pressed="${filter === 'owned'}">보유 <b>${formatNumber(owned.length)}</b></button>
                <button type="button" data-garage-filter="all" aria-pressed="${filter === 'all'}">전체 <b>${formatNumber(rows.length)}</b></button>
              </div>
              ${listed.length > 1 ? `<button type="button" class="clv2-garage-page" data-garage-page="-1" aria-label="이전 차량 목록" disabled>${icon('previous')}</button><button type="button" class="clv2-garage-page" data-garage-page="1" aria-label="다음 차량 목록">${icon('next')}</button>` : ''}
            </div>
          </header>
          ${listed.length ? `<div class="clv2-vehicle-list" data-garage-list role="group" aria-label="차량 목록">${listed.map(row => vehicleCard(row, id)).join('')}</div>` : '<p class="clv2-vehicle-empty">보유한 이동수단이 없습니다.</p>'}
        </section>` : ''}
        ${hasTuning ? '<dialog class="clv2-tuning-dialog" data-tuning-dialog aria-labelledby="clv2-tuning-title"></dialog>' : ''}
      </section>`;
    }

    function chipEquipAction(chip) {
      if (chip.equipped) return { disabled: true, label: '장착 중' };
      if (!chip.owned) return { disabled: true, label: '미보유' };
      if (!chip.active) return { disabled: true, label: '사용 중지' };
      const slot = state.chipSlot;
      const loadout = state.data.skillChips.loadout;
      const peerSlot = chip.exclusiveWith ? loadout.indexOf(chip.exclusiveWith) + 1 : 0;
      if (peerSlot && peerSlot !== slot) return { disabled: true, label: `${peerSlot}번 슬롯에서 교체 가능` };
      return { disabled: false, label: peerSlot ? `${slot}번 슬롯의 칩과 교체` : `${slot}번 슬롯에 장착` };
    }

    function skillChipView() {
      const system = state.data?.skillChips || {}, chips = system.catalog || [], loadout = system.loadout || [null, null, null];
      const chipAt = (slot) => chips.find((chip) => chip.code === loadout[slot - 1]);
      const slotCount = Math.min(3, Math.max(1, Number(system.maxSlots || 3)));
      return `<section class="clv2-view clv2-skill-chip-view">
        <header class="clv2-chip-heading"><div><small>BATTLE SUIT / SKILL CHIP</small><h2>전술 스킬 인터페이스</h2><p>최대 3개 장착 · 동일 칩 중복 불가 · 헬기폭격과 양자폭탄 중 1개 선택</p></div><span>${system.battleEnabled ? 'PVE LINK ACTIVE' : '전투 연결 대기'}</span></header>
        <div class="clv2-chip-slots" aria-label="스킬칩 장착 슬롯">${Array.from({ length: slotCount }, (_, index) => {
          const slot = index + 1, chip = chipAt(slot);
          return `<article class="clv2-chip-slot${chip ? ' is-filled' : ''}${state.chipSlot === slot ? ' is-selected' : ''}">
            <button type="button" data-chip-slot="${slot}" aria-pressed="${state.chipSlot === slot}" aria-label="스킬칩 ${slot}번 슬롯 선택"><small>SLOT 0${slot}</small><div class="clv2-chip-slot-art">${chip ? art(chip, true) : icon('skillChips')}</div><strong>${escapeHtml(chip?.name || '빈 슬롯')}</strong><span>${chip ? `별도 피해 ×${chip.damageMultiplier}` : '장착할 슬롯을 선택하세요'}</span></button>
            ${chip ? `<button type="button" class="clv2-chip-remove" data-chip-unequip="${escapeHtml(chip.code)}" data-chip-remove-slot="${slot}" aria-label="${escapeHtml(chip.name)} 장착 해제">${icon('close')}</button>` : ''}
          </article>`;
        }).join('')}</div>
        <div class="clv2-chip-selection-note"><span>장착 대상 <b>0${state.chipSlot}번 슬롯</b></span><span>${loadout.filter(Boolean).length} / ${slotCount} LINKED</span></div>
        <section class="clv2-chip-library"><header class="clv2-panel-heading"><span>SKILL CHIP COLLECTION</span><i>${chips.filter((chip) => chip.owned).length}종 보유</i></header>
          <div class="clv2-chip-catalog">${chips.map((chip) => {
            const action = chipEquipAction(chip);
            return `<article class="clv2-chip-card${chip.equipped ? ' is-equipped' : ''}${chip.owned ? '' : ' is-locked'}"><div class="clv2-chip-card-art">${art(chip)}</div><div class="clv2-chip-card-copy"><small>${chip.equipped ? `${chip.slot}번 슬롯 장착 중` : chip.owned ? `보유 ${formatNumber(chip.quantity)}개` : '미보유'}</small><h3>${escapeHtml(chip.name)}</h3><p>${escapeHtml(chip.description)}</p><dl><div><dt>별도 피해 배율</dt><dd>×${chip.damageMultiplier}</dd></div><div><dt>발동 주기</dt><dd>${system.balanceStatus ? '확인 중' : `${Number(chip.intervalMs || 0) / 1000}초`}</dd></div></dl>
              <button type="button" data-chip-equip="${escapeHtml(chip.code)}"${action.disabled ? ' disabled' : ''}>${escapeHtml(action.label)}</button></div></article>`;
          }).join('') || '<div class="clv2-empty-state"><b>등록된 스킬칩이 없습니다.</b></div>'}</div>
        </section>
        <footer class="clv2-chip-policy"><strong>독립 스킬 시스템</strong><span>일반 덱 5장과 장비 전투력은 유지됩니다. 스킬칩은 소모되지 않으며 새 스킬은 이 목록에 추가됩니다.</span>${system.battleEnabled ? '<span>배틀슈트 장착 PVE 전투에 적용됩니다. 매 전투 시작 시 발동 대기시간만 새로 시작하며, 보유 칩과 장착 상태는 유지됩니다.</span>' : '<span>피해 기준과 발동 주기 확정 후 전투에 연결됩니다.</span>'}</footer>
      </section>`;
    }

    async function updateSkillChip(code, removeSlot = null) {
      if (state.busy) return;
      const chip = state.data?.skillChips?.catalog?.find((entry) => entry.code === code);
      if (!chip || (removeSlot === null && chipEquipAction(chip).disabled)) return;
      const slot = removeSlot === null ? state.chipSlot : removeSlot;
      state.busy = true; root.classList.add('is-busy');
      try {
        const response = await request(`character/skill-chips/${removeSlot === null ? 'equip' : 'unequip'}`, { method: 'POST', body: JSON.stringify({ code, slot }) });
        if (!Array.isArray(response?.skillChips?.loadout)) throw new Error('스킬칩 장착 응답을 확인할 수 없습니다. 새로고침해 주세요.');
        state.data.skillChips = response.skillChips;
        render(); showNotice(`${chip.name} ${removeSlot === null ? '장착 완료' : '장착 해제'}`);
        options.onChange?.(state.data, response);
      } catch (error) { showNotice(error?.message || '스킬칩 장착을 처리하지 못했습니다.', true); }
      finally { state.busy = false; root.classList.remove('is-busy'); }
    }

    function menuIcon(name) {
      const names = {equipment:'attack', title:'title', garage:'vehicle', avatar:'avatar', skillChips:'skill-chip'};
      return '<i class="ep-icon" data-icon="' + (names[name] || name) + '" aria-hidden="true"></i>';
    }

    function shell() {
      const activeTitle = equippedTitle();
      const avatarEntry = state.data?.avatarFeature?.visible === true && typeof options.onOpenAvatarShop === 'function'
        ? `<button type="button" class="clv2-avatar-entry" data-open-avatar-shop aria-label="아바타 컬렉션과 상점 열기">${menuIcon('avatar')}<span>아바타</span></button>`
        : '';
      const chipEntry = state.data?.skillChips?.visible === true
        ? `<button type="button" class="${state.tab === 'skillChips' ? 'is-active' : ''}" data-tab="skillChips" aria-selected="${state.tab === 'skillChips'}">${menuIcon('skillChips')}<span>스킬칩</span></button>` : '';
      return `<div class="clv2-shell" data-active-tab="${state.tab}">
        <header class="clv2-command-header">
          <div class="clv2-brand-block">${menuIcon('equipment')}<strong>장비 시스템</strong></div>
          <nav class="clv2-tabs${avatarEntry ? ' has-avatar-entry' : ''}${chipEntry ? ' has-skill-chip-entry' : ''}" aria-label="캐릭터 성장 메뉴">${Object.entries(TAB_LABELS).filter(([tab]) => tab !== 'skillChips').map(([tab, label]) => `<button type="button" class="${state.tab === tab ? 'is-active' : ''}" data-tab="${tab}" aria-selected="${state.tab === tab}">${menuIcon(tab)}<span>${label}</span></button>`).join('')}${avatarEntry}${chipEntry}</nav>
          <div class="clv2-live-status"><small>${titleBadge(activeTitle)}</small><b>${escapeHtml(profile.nickname || '플레이어')}</b></div>
        </header>
        ${options.forgePublicEntry === true && state.tab !== 'garage' ? `<div class="clv2-growth-links"><a class="clv2-growth-link" href="/equipment-forge/">${menuIcon('forge')}<div><b>장비 강화</b><span>강화 · 보호 · 복구</span></div></a><a class="clv2-growth-link" href="/equipment-polish/">${menuIcon('polish-stone')}<div><b>장비 연마</b><span>랜덤 옵션 성장</span></div></a></div>` : ''}
        <main class="clv2-content">${state.tab === 'equipment' ? equipmentView() : state.tab === 'title' ? titleView() : state.tab === 'skillChips' ? skillChipView() : garageView()}</main>
        <div class="clv2-notice" data-loadout-notice role="status" aria-live="polite"></div>
      </div>`;
    }

    function render() {
      const garageScroll = state.tab === 'garage' ? (root.querySelector('[data-garage-list]')?.scrollLeft || 0) : 0;
      root.innerHTML = shell();
      if (state.tab === 'garage') {
        const list = root.querySelector('[data-garage-list]');
        if (list) list.scrollLeft = garageScroll;
        updateGaragePages();
      }
      renderNotice();
      runes?.mount(root);
      renderTuningDialog();
    }

    async function mutate(action, optimistic, rollback, successMessage) {
      if (state.busy) return;
      state.busy = true;
      root.classList.add('is-busy');
      optimistic();
      render();
      try {
        const response = await action();
        if (response?.bonuses) state.data.bonuses = { ...(state.data.bonuses || {}), ...response.bonuses };
        recalculate();
        render();
        showNotice(successMessage);
        options.onChange?.(state.data, response);
        void runes?.load();
      } catch (error) {
        rollback();
        recalculate();
        render();
        showNotice(error?.message || '요청을 처리하지 못했습니다.', true);
      } finally {
        state.busy = false;
        root.classList.remove('is-busy');
      }
    }

    function equip(instanceId) {
      const row = state.data.instances.find((entry) => Number(entry.instanceId) === Number(instanceId));
      if (!row || row.equipped) return;
      const slot = row.item.slot;
      const previous = state.data.loadout?.[slot] || null;
      mutate(
        () => request('character/equipment/equip', { method: 'POST', body: JSON.stringify({ instanceId: Number(instanceId) }) }),
        () => { state.data.loadout = { ...(state.data.loadout || {}), [slot]: Number(instanceId) }; recalculate(); },
        () => { state.data.loadout = { ...(state.data.loadout || {}) }; if (previous) state.data.loadout[slot] = previous; else delete state.data.loadout[slot]; },
        `${row.item.name} 장착 완료`
      );
    }

    function unequip(slot) {
      const previous = state.data.loadout?.[slot] || null;
      if (!previous) return;
      mutate(
        () => request('character/equipment/unequip', { method: 'POST', body: JSON.stringify({ slot }) }),
        () => { state.data.loadout = { ...(state.data.loadout || {}) }; delete state.data.loadout[slot]; recalculate(); },
        () => { state.data.loadout = { ...(state.data.loadout || {}), [slot]: previous }; },
        `${SLOT_LABELS[slot]} 장착 해제`
      );
    }

    function setTitle(titleId) {
      const previous = state.data.equippedTitleId || null;
      const row = state.data.titles.find((entry) => Number(entry.id) === Number(titleId) && entry.owned);
      if (!row) return;
      mutate(
        () => request('character/title/equip', { method: 'POST', body: JSON.stringify({ titleId: Number(titleId) }) }),
        () => { state.data.equippedTitleId = Number(titleId); state.data.titles.forEach((entry) => { entry.equipped = Number(entry.id) === Number(titleId); }); recalculate(); },
        () => { state.data.equippedTitleId = previous; state.data.titles.forEach((entry) => { entry.equipped = Number(entry.id) === Number(previous); }); },
        `${row.badgeText || row.name} 칭호 장착 완료`
      );
    }

    function clearTitle() {
      const previous = state.data.equippedTitleId || null;
      mutate(
        () => request('character/title/unequip', { method: 'POST', body: '{}' }),
        () => { state.data.equippedTitleId = null; state.data.titles.forEach((entry) => { entry.equipped = false; }); recalculate(); },
        () => { state.data.equippedTitleId = previous; state.data.titles.forEach((entry) => { entry.equipped = Number(entry.id) === Number(previous); }); },
        '칭호 장착 해제'
      );
    }

    async function setVehicle(vehicleId) {
      if (state.busy) return;
      const previous = state.data.equippedVehicleId || null;
      const row = state.data.vehicles.find((entry) => Number(entry.id) === Number(vehicleId) && entry.owned);
      if (!row) return;
      state.garagePreviewId = Number(row.id);
      await mutate(
        () => request('character/garage/equip', { method: 'POST', body: JSON.stringify({ vehicleId: Number(vehicleId) }) }),
        () => { state.data.equippedVehicleId = Number(vehicleId); state.data.vehicles.forEach((entry) => { entry.equipped = Number(entry.id) === Number(vehicleId); }); recalculate(); },
        () => { state.data.equippedVehicleId = previous; state.data.vehicles.forEach((entry) => { entry.equipped = Number(entry.id) === Number(previous); }); },
        `${row.name} 장착 완료`
      );
      if (tuning.pending?.vehicleId !== tuningVehicleId()) cancelTuningRead();
      void loadTuning();
      root.querySelector('[data-garage-action]')?.focus({ preventScroll: true });
    }

    async function clearVehicle() {
      if (state.busy) return;
      const previous = state.data.equippedVehicleId || null;
      state.garagePreviewId = Number(garageVehicle()?.id) || null;
      await mutate(
        () => request('character/garage/unequip', { method: 'POST', body: '{}' }),
        () => { state.data.equippedVehicleId = null; state.data.vehicles.forEach((entry) => { entry.equipped = false; }); recalculate(); },
        () => { state.data.equippedVehicleId = previous; state.data.vehicles.forEach((entry) => { entry.equipped = Number(entry.id) === Number(previous); }); },
        '이동수단 장착 해제'
      );
      if (!tuningVehicleId()) cancelTuningRead();
      void loadTuning();
      root.querySelector('[data-garage-action]')?.focus({ preventScroll: true });
    }

    function updateGaragePages() {
      const list = root.querySelector('[data-garage-list]');
      if (!list) return;
      const max = list.scrollWidth - list.clientWidth;
      for (const button of root.querySelectorAll('[data-garage-page]')) {
        button.hidden = max <= 1;
        button.disabled = button.dataset.garagePage === '-1' ? list.scrollLeft <= 1 : list.scrollLeft >= max - 1;
      }
    }

    function onGarageScroll(event) {
      if (event.target?.matches?.('[data-garage-list]')) updateGaragePages();
    }

    function refreshGarage(focus) {
      if (tuning.pending?.vehicleId !== tuningVehicleId()) cancelTuningRead();
      tuning.loadError = '';
      render();
      root.querySelector(focus)?.focus({ preventScroll: true });
      void loadTuning();
    }

    function selectGarageFilter(filter) {
      if (state.busy || !['owned', 'all'].includes(filter)) return;
      state.garageFilter = filter;
      if (filter === 'owned' && !garageVehicle()?.owned) {
        state.garagePreviewId = Number(equippedVehicle()?.id || garageRows().find(row => row.owned)?.id) || null;
      }
      const list = root.querySelector('[data-garage-list]');
      if (list) list.scrollLeft = 0;
      refreshGarage(`[data-garage-filter="${filter}"]`);
    }

    function setTab(tab) {
      if (!TAB_LABELS[tab] || (tab === 'skillChips' && state.data?.skillChips?.visible !== true) || state.tab === tab) return;
      cancelTuningRead();
      tuning.snapshot = null;
      tuning.slot = null;
      tuning.invoker = null;
      tuning.loadError = '';
      state.tab = tab;
      render();
      void loadTuning();
    }

    function onTuningCancel(event) {
      if (!event.target.matches('[data-tuning-dialog]')) return;
      event.preventDefault();
      closeTuning();
    }

    function onClick(event) {
      const target = event.target.closest('button');
      if (!target || !root.contains(target)) return;
      if (runes?.handleClick(target)) return;
      if (target.dataset.tuningSlot) selectTuningSlot(target.dataset.tuningSlot, true);
      else if (target.dataset.tuningSwitch) selectTuningSlot(target.dataset.tuningSwitch);
      else if (target.dataset.garagePreview) {
        const id = Number(target.dataset.garagePreview);
        if (state.busy || !garageRows().some(row => Number(row.id) === id)) return;
        state.garagePreviewId = id;
        refreshGarage(`[data-garage-preview="${id}"]`);
      } else if (target.dataset.garageFilter) selectGarageFilter(target.dataset.garageFilter);
      else if (target.dataset.garagePage) {
        const list = root.querySelector('[data-garage-list]');
        list?.scrollBy({ left: Number(target.dataset.garagePage) * list.clientWidth });
      }
      else if (target.hasAttribute('data-tuning-close')) closeTuning();
      else if (target.hasAttribute('data-tuning-retry')) void loadTuning(true);
      else if (target.hasAttribute('data-tuning-apply')) void saveTuning('equip');
      else if (target.hasAttribute('data-tuning-remove')) void saveTuning('unequip');
      else if (target.dataset.tuningStage) {
        tuning.stage = Number(target.dataset.tuningStage);
        tuning.notice = '';
        tuning.error = '';
        renderTuningDialog(`[data-tuning-stage="${tuning.stage}"]`);
      } else if (target.hasAttribute('data-open-avatar-shop')) {
        options.onOpenAvatarShop?.();
      } else if (target.hasAttribute('data-suit-catalog') || target.hasAttribute('data-retry-suit-catalog')) {
        void toggleSuitCatalog(target.hasAttribute('data-retry-suit-catalog'));
      } else if (target.hasAttribute('data-quantities-retry')) {
        void loadQuantities();
      } else if (target.dataset.tab) {
        setTab(target.dataset.tab);
        const url = new URL(window.location.href);
        url.searchParams.set('tab', state.tab);
        history.replaceState(null, '', url);
      } else if (target.dataset.slotFilter) {
        state.slot = target.dataset.slotFilter;
        render();
      } else if (target.dataset.chipSlot) {
        state.chipSlot = Number(target.dataset.chipSlot); render();
      } else if (target.dataset.chipEquip) {
        updateSkillChip(target.dataset.chipEquip);
      } else if (target.dataset.chipUnequip) {
        updateSkillChip(target.dataset.chipUnequip, Number(target.dataset.chipRemoveSlot));
      } else if (target.dataset.equip) equip(Number(target.dataset.equip));
      else if (target.dataset.unequip) unequip(target.dataset.unequip);
      else if (target.dataset.titleEquip) setTitle(Number(target.dataset.titleEquip));
      else if (target.hasAttribute('data-title-unequip')) clearTitle();
      else if (target.dataset.garageEquip) setVehicle(Number(target.dataset.garageEquip));
      else if (target.hasAttribute('data-garage-unequip')) clearVehicle();
    }

    function onChange(event) {
      if (event.target.matches('[data-equipment-rarity]')) { state.rarity = event.target.value; render(); }
      else if (event.target.matches('[data-equipment-sort]')) { state.sort = event.target.value; render(); }
    }

    function onInput(event) {
      if (!event.target.matches('[data-equipment-search]')) return;
      state.search = event.target.value;
      const cursor = event.target.selectionStart;
      render();
      const next = root.querySelector('[data-equipment-search]');
      next?.focus({ preventScroll: true });
      next?.setSelectionRange(cursor, cursor);
    }

    async function load() {
      const generation = ++loadGeneration;
      cancelTuningRead();
      quantitiesLoading = false;
      quantitiesFailed = false;
      quantitiesCursor = 0;
      root.innerHTML = '<div class="clv2-loading"><i></i><strong>장비 연결 중</strong><span>보유 장비와 장착 정보를 불러옵니다.</span></div>';
      try {
        const data = options.data ? structuredClone(options.data) : await request('character/loadout');
        if (destroyed || generation !== loadGeneration) return;
        state.data = data;
        state.data.loadout ||= {};
        state.data.instances ||= [];
        state.data.titles ||= [];
        state.data.vehicles ||= [];
        state.data.bonuses ||= {};
        if (state.tab === 'skillChips' && state.data.skillChips?.visible !== true) state.tab = 'equipment';
        recalculate();
        render();
        void loadTuning(true);
        options.onLoad?.(state.data);
        void runes?.load();
        if (state.data.equipmentQuantitiesPending) void loadQuantities(generation);
      } catch (error) {
        if (destroyed || generation !== loadGeneration) return;
        root.innerHTML = `<div class="clv2-load-error"><b>장비 정보를 불러오지 못했습니다.</b><span>${escapeHtml(error?.message || '잠시 후 다시 시도해 주세요.')}</span><button type="button" data-retry>다시 시도</button></div>`;
        root.querySelector('[data-retry]')?.addEventListener('click', load, { once: true });
      }
    }

    function equipmentQuantityLabel() {
      const count = formatNumber(state.data?.equipmentTypeCount ?? new Set((state.data?.instances || []).map(row=>row.item.id)).size);
      if (quantitiesFailed) return `${count}종 · <button type="button" data-quantities-retry>수량 다시 확인</button>`;
      if (state.data?.equipmentQuantitiesPending) return `${count}종 · 수량 확인 중`;
      const total = state.data?.equipmentTotalQuantity ?? (state.data?.instances || []).reduce((sum,row)=>sum+Math.max(1,Number(row.quantity||1)),0);
      return `${count}종 · ${formatNumber(total)}개`;
    }

    async function loadQuantities(generation = loadGeneration) {
      if (quantitiesLoading || destroyed) return;
      quantitiesLoading = true;
      quantitiesFailed = false;
      try {
        do {
          const result = await request(`character/equipment/quantities${quantitiesCursor ? `?after=${quantitiesCursor}` : ''}`);
          if (destroyed || generation !== loadGeneration) return;
          if (!Array.isArray(result?.quantities) || result.quantities.some(row=>!Number.isSafeInteger(row.equipmentId)||!Number.isSafeInteger(row.quantity)||row.quantity<0)) throw new Error('수량 응답을 확인하세요.');
          const next = result.nextEquipmentId ?? null;
          if (next !== null && (!Number.isSafeInteger(next) || next <= quantitiesCursor)) throw new Error('수량 조회 위치를 확인하세요.');
          const byId = new Map(result.quantities.map(row => [row.equipmentId, row.quantity]));
          for (const row of state.data.instances) if (!row.quantityFixed && byId.has(Number(row.item.id))) row.quantity = Math.max(0, byId.get(Number(row.item.id)) - Number(row.quantityOffset || 0));
          const byInstance = new Map(state.data.instances.map(row=>[Number(row.instanceId), row.quantity]));
          // Patch just the counters, preserving focus, scrolling and mutations.
          root.querySelectorAll('[data-equipment-quantity]').forEach(node => {
            const quantity = node.dataset.equipmentInstance ? byInstance.get(Number(node.dataset.equipmentInstance)) : byId.get(Number(node.dataset.equipmentQuantity));
            if (quantity === undefined) return;
            node.textContent = `×${formatNumber(quantity)}`;
            node.setAttribute('aria-label', `보유 수량 ${formatNumber(quantity)}개`);
          });
          quantitiesCursor = next;
        } while (quantitiesCursor !== null);
        for (const row of state.data.instances) if (!Number.isFinite(row.quantity)) row.quantity = 0;
        state.data.equipmentTotalQuantity = state.data.instances.reduce((sum, row) => sum + row.quantity, 0);
        state.data.equipmentQuantitiesPending = false;
      } catch (_) {
        if (destroyed || generation !== loadGeneration) return;
        quantitiesFailed = true;
      } finally {
        if (!destroyed && generation === loadGeneration) {
          quantitiesLoading = false;
          const total = root.querySelector('[data-equipment-total]');
          if (total) total.innerHTML = equipmentQuantityLabel();
        }
      }
    }

    root.addEventListener('click', onClick);
    root.addEventListener('cancel', onTuningCancel, true);
    root.addEventListener('scroll', onGarageScroll, true);
    root.addEventListener('change', onChange);
    root.addEventListener('input', onInput);
    window.addEventListener?.('resize', updateGaragePages);
    load();

    return {
      reload: load,
      setTitleProgress(progress) { state.titleProgress = progress || {}; if (state.data && state.tab === 'title' && !destroyed) render(); },
      setTab,
      getState() { return structuredClone(state.data); },
      destroy() {
        destroyed = true;
        loadGeneration++;
        cancelTuningRead();
        runes?.destroy();
        window.clearTimeout(state.noticeTimer);
        root.removeEventListener('click', onClick);
        root.removeEventListener('cancel', onTuningCancel, true);
        root.removeEventListener('scroll', onGarageScroll, true);
        root.removeEventListener('change', onChange);
        root.removeEventListener('input', onInput);
        window.removeEventListener?.('resize', updateGaragePages);
        root.innerHTML = '';
      }
    };
  }

  window.SoopketmonCharacterLoadoutV2 = { create };
})();
