(() => {
  'use strict';

  const PLAYBACK_SPEED = 1.3;
  // Static GPU resources are scoped to a context, so cache them per context.
  const MAGIC_WEBGL_CACHE = new WeakMap();
  const FAKER_CHAMPIONSHIP_CARD_ID = 'CN-0B48C6FF8F9B4AC5';
  const MOBILE_LOW_FX = matchMedia('(max-width: 800px), (pointer: coarse)').matches;
  const MAGIC_EFFECT_RESOURCES = Object.freeze({
    OPENING_ATTACK:{ kind:'attack', label:'선봉 공격', target:'enemy' },
    GUARD_BARRIER:{ kind:'defense', label:'수호 결계', target:'ally' },
    LIFE_AMPLIFY:{ kind:'hp', label:'생명 증폭', target:'ally' },
    CRISIS_HEAL:{ kind:'hp', label:'위기 회복', target:'ally' },
    PUNISH_TRAP:{ kind:'attack', label:'응징 함정', target:'enemy' },
    ARCANE_COUNTER:{ kind:'defense', label:'비전 반격', target:'enemy' },
    FOLLOWUP_HASTE:{ kind:'speed', label:'연계 가속', target:'ally' },
    ARCANE_SEAL:{ kind:'defense', label:'마법 봉인', target:'enemy' },
    DOOM_MARK:{ kind:'attack', label:'파멸 낙인', target:'enemy' },
    SHIELD_SIPHON:{ kind:'defense', label:'보호막 강탈', target:'enemy' },
    TIME_DISTORTION:{ kind:'speed', label:'시간 왜곡', target:'enemy' },
    PHOENIX_REVIVE:{ kind:'hp', label:'불사조 부활', target:'ally' },
    PURIFY_LIGHT:{ kind:'hp', label:'성광 정화', target:'ally' },
    CHAIN_ECHO:{ kind:'attack', label:'연쇄 잔영', target:'enemy' }
  });
  const esc = value => String(value ?? '').replace(/[&<>'"]/g, ch => ({ '&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;' }[ch]));
  const number = value => Math.max(0, Math.round(Number(value || 0))).toLocaleString();
  const sleep = ms => new Promise(resolve => setTimeout(resolve, Math.max(24, Math.round(Number(ms || 0) / PLAYBACK_SPEED))));
  const typeKey = type => ({ ATTACK:'attack', DEFENSE:'defense', HP:'hp', SPEED:'speed' })[String(type || '').toUpperCase()] || '';
  const typeIcon = type => ({ ATTACK:'⚔', DEFENSE:'⬡', HP:'♥', SPEED:'↯', NONE:'◇' })[String(type || '').toUpperCase()] || '◇';

  function encodePathPart(part) {
    if (!part) return '';
    try { return encodeURIComponent(decodeURIComponent(part)); }
    catch { return encodeURIComponent(part); }
  }

  function assetUrl(value) {
    let raw = String(value || '').trim();
    if (!raw) return '/assets/ui/brand/reverse-call-20261016/icon-512.png';
    if (/^(?:data:|blob:)/i.test(raw)) return raw;
    // V1803: 카드 원본(평균 334KB)을 전투에서 그대로 받던 것을 도감과 같은 384px 변형(약 13KB)으로 돌린다.
    // 전투 카드는 화면에서 58~112px 이라 화질 손실이 없고, 도감을 본 적 있으면 캐시에서 바로 나온다.
    // 매핑이 없는 이미지(몬스터·이펙트·UI)는 그대로 통과한다.
    try { const mapped = window.cnineBattleSpriteUrl?.(raw); if (mapped && mapped !== raw) raw = mapped; } catch (_) { /* 무시 */ }
    raw = raw.replace(/\\/g, '/').replace(/#/g, '%23');
    if (/^https?:\/\//i.test(raw)) {
      try {
        const url = new URL(raw);
        url.pathname = url.pathname.split('/').map(encodePathPart).join('/');
        return url.href;
      } catch { return raw; }
    }
    const qIndex = raw.indexOf('?');
    const query = qIndex >= 0 ? raw.slice(qIndex) : '';
    let path = qIndex >= 0 ? raw.slice(0, qIndex) : raw;
    path = path.replace(/^(?:\.\.\/)+/, '').replace(/^\.\//, '').replace(/^\/+/, '');
    return `/${path.split('/').map(encodePathPart).join('/')}${query}`;
  }

  window.battleV2ImageFallback = image => {
    if (!image || image.dataset.fallbackApplied === '1') return;
    image.dataset.fallbackApplied = '1';
    image.classList.add('is-fallback');
    image.src = '/assets/ui/brand/reverse-call-20261016/icon-512.png';
  };

  function uniqueFxMarkup(type) {
    if (type === 'attack') return '<div class="unique-card-fx" aria-hidden="true"><i class="unique-fx-core"></i><i class="unique-fx-arc a1"></i><i class="unique-fx-arc a2"></i><i class="unique-fx-velocity v1"></i><i class="unique-fx-velocity v2"></i><i class="unique-fx-velocity v3"></i><b>ATTACK CORE</b></div>';
    if (type === 'defense') return '<div class="unique-card-fx" aria-hidden="true"><i class="unique-fx-hex"></i><i class="unique-fx-shield"></i><i class="unique-fx-guard-ring"></i><b>BARRIER FIELD</b></div>';
    if (type === 'speed') return '<div class="unique-card-fx" aria-hidden="true"><i class="unique-fx-afterimage a1"></i><i class="unique-fx-afterimage a2"></i><i class="unique-fx-speed-line s1"></i><i class="unique-fx-speed-line s2"></i><i class="unique-fx-speed-line s3"></i><b>VELOCITY</b></div>';
    if (type === 'hp') return '<div class="unique-card-fx" aria-hidden="true"><i class="unique-fx-life-flash"></i><i class="unique-fx-heal-ring"></i><i class="unique-fx-plus p1">＋</i><i class="unique-fx-plus p2">＋</i><i class="unique-fx-plus p3">＋</i><b>LIFE PULSE</b></div>';
    return '';
  }

  function uniqueBadgeHtml(card) {
    const type = typeKey(card.type);
    if (!type || !card.uniqueAbility) return '';
    return `<span class="card-unique-badge unique-type-${type}" title="${esc(card.uniqueAbility.effectDescription || card.uniqueAbility.effectName || card.typeLabel)}"><i>${typeIcon(card.type)}</i><b>${esc(card.typeLabel)}</b><small>${esc(card.uniqueAbility.effectName || '')}</small></span>`;
  }

  function frameHtml(card) {
    const grade = String(card.grade || 'C').toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const level = Math.max(0, Math.min(grade === 'FUR' ? 15 : 13, Number(card.breakthroughLevel || 0)));
    const breakthroughClass = level > 0 ? ` breakthrough-${level}` : '';
    const isFakerChampionship = String(card.cardId || card.id || '') === FAKER_CHAMPIONSHIP_CARD_ID;
    const tierFrameSrc = grade === 'FUR' && level >= 14 && !isFakerChampionship
      ? `/assets/ui/card-frames/fur-tier-frame-${level}-v20261002.png` : '';
    return `<div class="card-frame grade-${grade}${breakthroughClass}${tierFrameSrc ? ` bt-tier-${level} has-tier-frame` : ''}${isFakerChampionship ? ' faker-championship-card' : ''} battle-v2-card-frame">
      ${tierFrameSrc ? `<img class="tier-card-frame" src="${tierFrameSrc}" alt="" aria-hidden="true">` : ''}
      ${level > 0 ? `<div class="breakthrough-badge">★${level}</div>` : ''}
      ${uniqueBadgeHtml(card)}
      <div class="card-holo"></div><div class="breakthrough-effect"></div>
      <div class="card-inner">
        <div class="card-header"><span>${esc(grade)}</span><b class="card-brand-mark"><img class="card-brand-logo" src="/assets/ui/brand/reverse-call-20261016/icon-128.png" alt="리버스콜" width="18" height="18" decoding="async"></b></div>
        <div class="card-art"><img src="${assetUrl(card.image)}" alt="${esc(card.title)}" style="object-position:${Number(card.focusX ?? 50)}% ${Number(card.focusY ?? 50)}%" onerror="window.battleV2ImageFallback(this)"></div>
        <div class="card-footer"><div><small>${esc(card.memberName || '')}</small><div class="card-title-row"><div class="card-title">${esc(card.title)}</div></div></div><img src="/assets/ui/brand/reverse-call-20261016/icon-512.png" class="card-mini-logo" alt="리버스콜"></div>
      </div>
      ${isFakerChampionship ? '<img class="faker-championship-frame" src="/assets/ui/card-frames/faker-t1-championship-frame-v2.png" alt="" aria-hidden="true"><img class="faker-t1-mark" src="/assets/ui/brands/t1-logo-red-official-cropped.png" alt="T1"><img class="faker-signature-mark" src="/assets/ui/card-frames/faker-wordmark-clear-v2.svg" alt="FAKER"><span class="faker-t1-subtitle">THE UNKILLABLE DEMON KING</span>' : ''}
    </div>`;
  }

  function cardHtml(card, focus = false) {
    const hpPct = Math.max(0, Math.min(100, Number(card.hp || 0) / Math.max(1, Number(card.maxHp || 1)) * 100));
    const shieldPct = Number(card.maxShield || 0) > 0 ? Math.max(0, Math.min(100, Number(card.shield || 0) / Number(card.maxShield) * 100)) : 0;
    const fxType = typeKey(card.type);
    const idAttr = focus ? `data-focus-fighter-id="${esc(card.id)}"` : `data-fighter-id="${esc(card.id)}"`;
    return `<article class="battle-card-v2${focus ? ' focus-battle-card' : ''}${fxType ? ` unique-card-fx-host unique-fx-${fxType}` : ''}" ${idAttr} data-side="${esc(card.side)}" data-effect-type="${fxType}">
      ${fxType ? uniqueFxMarkup(fxType) : ''}
      <div class="battle-v2-frame-shell">${frameHtml(card)}</div>
      <div class="stat-pills"><span>HP ${number(card.maxHp)}</span><span>ATK ${number(card.attack)}</span><span>DEF ${number(card.defense)}</span><span>SPD ${number(card.speed)}</span></div>
      <div class="hp-stack"><div class="hp-caption"><b>${card.row === 'FRONT' ? '전열' : '후열'}</b><span class="hp-value">${number(card.hp)} / ${number(card.maxHp)}</span></div>
        ${Number(card.maxShield || 0) > 0 ? `<div class="shield-track"><i style="width:${shieldPct}%"></i></div>` : ''}<div class="hp-track"><i style="width:${hpPct}%"></i></div></div>
      <div class="gauge-ring" style="--gauge:${Math.max(0, Math.min(100, Number(card.gauge || 0)))}"></div>
    </article>`;
  }

  function miniCardHtml(card, activeId) {
    const hpPct = Math.max(0, Math.min(100, Number(card.hp || 0) / Math.max(1, Number(card.maxHp || 1)) * 100));
    const shieldPct = Number(card.maxShield || 0) > 0 ? Math.max(0, Math.min(100, Number(card.shield || 0) / Number(card.maxShield) * 100)) : 0;
    const gaugePct = Math.max(0, Math.min(100, Number(card.gauge || 0)));
    return `<div class="focus-mini-card side-${String(card.side).toLowerCase()}${String(card.id) === String(activeId || '') ? ' is-active' : ''}${Number(card.hp || 0) <= 0 ? ' is-ko' : ''}" data-mini-fighter-id="${esc(card.id)}">
      <div class="focus-mini-image"><img src="${assetUrl(card.image)}" alt="${esc(card.title)}" onerror="window.battleV2ImageFallback(this)"><b>${typeIcon(card.type)}</b></div>
      <div class="focus-mini-info"><strong>${esc(card.title)}</strong><small>${card.row === 'FRONT' ? '전열' : '후열'} · ${esc(card.typeLabel || '균형')}</small><div class="focus-mini-bars"><i class="mini-hp" style="--value:${hpPct}%"></i><i class="mini-shield" style="--value:${shieldPct}%"></i><i class="mini-gauge" style="--value:${gaugePct}%"></i></div></div>
    </div>`;
  }

  function teamSummaryHtml(team, label, nickname) {
    const summary = team.summary || {};
    return `<header><div><small>${esc(label)}</small><strong>${esc(nickname)}</strong></div><b>${number(summary.power)}</b></header><dl>
      <div><dt>총 HP</dt><dd>${number(summary.maxHp)}</dd></div><div><dt>총 공격</dt><dd>${number(summary.attack)}</dd></div><div><dt>총 방어</dt><dd>${number(summary.defense)}</dd></div><div><dt>평균 속도</dt><dd>${number(summary.averageSpeed)}</dd></div></dl>`;
  }

  function isEmbedded() { try { return window.self !== window.top; } catch { return true; } }
  function resolveLayout() {
    const viewport=window.visualViewport;
    const width = Number(viewport?.width || window.innerWidth || document.documentElement.clientWidth || 0);
    const height = Number(viewport?.height || window.innerHeight || document.documentElement.clientHeight || 0);
    if (width <= 760) return width > height ? 'mobile-landscape' : 'mobile-portrait';
    if (width >= 1080) return 'desktop';
    if (isEmbedded()) return 'wago';
    return 'desktop';
  }
  function layoutCopy(mode) {
    if (mode === 'wago') return ['와고 집중 전투', '100% 폭·1750px iframe 기준 · 활성 카드 2장과 양 팀 미니 덱 표시'];
    if (mode === 'mobile-portrait') return ['모바일 세로', '상대 카드 상단 · 내 카드 하단 · 카드 프레임과 고유효과 유지'];
    if (mode === 'mobile-landscape') return ['모바일 가로', '활성 카드 좌우 대치 · 미니 덱과 행동 순서 표시'];
    return ['PC 전체 전장', '전체 카드 배치 · 프레임과 모든 이펙트 유지'];
  }

  window.prepareBattleV2LiveLoading = ({ modal, mode = 'PVE', playerName = 'MEMBER TEAM', opponentName = 'OPPONENT', autoText = '' } = {}) => {
    if (window.ProjectVBattleV3Live?.ready?.()) {
      return window.ProjectVBattleV3Live.prepareLoading({ modal, mode, playerName, opponentName, autoText });
    }
    if (!modal) throw new Error('전투 모달을 준비하지 못했습니다.');
    const layout = resolveLayout();
    modal.className = `modal show battle-modal ${mode === 'PVP' ? 'pvp-battle-modal' : ''}`;
    modal.innerHTML = `<div class="modal-panel battle-stage battle-v2-shell battle-v2-live-shell battle-v2-live-loading layout-${layout}">
      <header class="battle-v2-live-header"><div><h1>${mode === 'PVE' ? '몬스터 토벌' : 'PVP 대전'}</h1></div></header>
      <section class="battle-v2-scoreboard"><article class="team-summary team-a"><header><div><small>${mode === 'PVE' ? 'MEMBER TEAM' : 'MY PVP TEAM'}</small><strong>${esc(playerName)}</strong></div><b>READY</b></header><div class="v2-loading-stat-grid"><i></i><i></i><i></i><i></i></div></article><div class="battle-v2-center-mark"><strong>VS</strong></div><article class="team-summary team-b"><header><div><small>${mode === 'PVE' ? 'MONSTER' : 'OPPONENT TEAM'}</small><strong>${esc(opponentName)}</strong></div><b>READY</b></header><div class="v2-loading-stat-grid"><i></i><i></i><i></i><i></i></div></article></section>
      <div class="battle-v2-layout-note battle-v2-phase-only"><em id="battlePhase" class="battle-v2-live-phase">전투 준비 중</em></div>
      <section class="battle-v2-arena v2-loading-arena"><div class="arena-glow"></div><div class="action-order"><small>실제 덱·장비·고유효과 확인 중</small></div><div class="v2-loading-card-line side-a">${Array.from({length:5},(_,i)=>`<i style="--delay:${i}"></i>`).join('')}</div><div class="battle-v2-message desktop-message"><small>TACTICAL BATTLE</small><strong>CALCULATING</strong><span>${esc(autoText || '전투 타임라인을 서버에서 계산하고 있습니다.')}</span></div><div class="v2-loading-card-line side-b">${Array.from({length:mode === 'PVE' ? 1 : 5},(_,i)=>`<i style="--delay:${i}"></i>`).join('')}</div></section>
      <section class="battle-v2-live-footer"><div id="battleMessage" class="battle-message battle-v2-live-result"></div></section>
    </div>`;
    const stage = modal.querySelector('.battle-stage');
    const phase = modal.querySelector('#battlePhase');
    const msg = modal.querySelector('#battleMessage');
    return { stage, phase, msg };
  };

  function createRenderer({ stage, phase, msg, modal, data, mode, monster, playUltimateCinematics = true }) {
    const damageFontReady=new Promise(resolve=>{
      const timer=setTimeout(()=>resolve(false),1500);
      import('/shared/battle-damage-font.mjs?v=20261007-russo-v1').then(module=>module.ensureDamageFont()).catch(()=>false)
        .then(ready=>{clearTimeout(timer);resolve(ready);});
    });
    const v2 = data.battleV2;
    const state = {
      cards: new Map(), cursor: 0, activeAId: '', activeBId: '', layout: '', destroyed: false,
      playerName: String(loadUser?.()?.nickname || 'MEMBER TEAM'),
      opponentName: mode === 'PVE' ? String(monster?.name || v2.teams?.B?.cards?.[0]?.title || 'MONSTER') : String((typeof data.opponent === 'string' ? data.opponent : data.opponent?.nickname) || 'OPPONENT')
    };
    const cardsA = (v2.teams?.A?.cards || []).map(card => ({ ...card }));
    const cardsB = (v2.teams?.B?.cards || []).map(card => ({ ...card }));
    [...cardsA, ...cardsB].forEach(card => state.cards.set(String(card.id), card));

    const preservedPhase = phase;
    const preservedMsg = msg;
    stage.className = 'modal-panel battle-stage battle-v2-shell battle-v2-live-shell';
    stage.innerHTML = `<header class="battle-v2-live-header"><div><h1>${mode === 'PVE' ? '몬스터 토벌' : 'PVP 대전'}</h1></div></header>
      <section class="battle-v2-scoreboard"><article class="team-summary team-a" data-live-summary="A"></article><div class="battle-v2-center-mark"><strong>VS</strong></div><article class="team-summary team-b" data-live-summary="B"></article></section>
      <div class="battle-v2-layout-note battle-v2-phase-only"><em data-live-phase-slot></em></div>
      <section class="battle-v2-arena" data-live-arena aria-live="polite"><div class="arena-glow"></div><div class="action-order" data-live-order></div><div class="team-field team-field-a" data-live-field="A"></div><div class="battle-v2-message desktop-message" data-live-message><small>TACTICAL BATTLE</small><strong>READY</strong><span>전투 데이터를 배치하는 중</span></div><div class="team-field team-field-b" data-live-field="B"></div>
        <div class="focus-battle" data-live-focus aria-hidden="true"><div class="focus-roster focus-roster-b" data-live-roster="B"></div><div class="focus-duel"><div class="focus-slot focus-slot-a" data-live-focus-slot="A"></div><div class="battle-v2-message focus-message" data-live-focus-message><small>TACTICAL BATTLE</small><strong>READY</strong><span>현재 행동 카드를 집중 표시합니다.</span></div><div class="focus-slot focus-slot-b" data-live-focus-slot="B"></div></div><div class="focus-roster focus-roster-a" data-live-roster="A"></div></div><div class="battle-v2-fx" data-live-fx></div>
      </section>
      <section class="battle-v2-live-footer"><div data-live-result-slot></div></section>`;

    const root = stage;
    const arena = root.querySelector('[data-live-arena]');
    const fxRoot = root.querySelector('[data-live-fx]');
    const desktopMessage = root.querySelector('[data-live-message]');
    const focusMessage = root.querySelector('[data-live-focus-message]');
    const resultSlot = root.querySelector('[data-live-result-slot]');
    const phaseSlot = root.querySelector('[data-live-phase-slot]');
    if (preservedPhase) { preservedPhase.className = 'battle-v2-live-phase'; phaseSlot.appendChild(preservedPhase); }
    if (preservedMsg) {
      preservedMsg.className = 'battle-message battle-v2-live-result';
      preservedMsg.innerHTML = '';
      resultSlot.appendChild(preservedMsg);
      new MutationObserver(() => preservedMsg.classList.toggle('is-visible', Boolean(preservedMsg.textContent.trim()))).observe(preservedMsg, { childList:true, subtree:true, characterData:true });
    }

    root.querySelector('[data-live-summary="A"]').innerHTML = teamSummaryHtml(v2.teams.A, mode === 'PVE' ? 'MEMBER TEAM' : 'MY PVP TEAM', state.playerName);
    root.querySelector('[data-live-summary="B"]').innerHTML = teamSummaryHtml(v2.teams.B, mode === 'PVE' ? (monster?.isBoss ? 'BOSS MONSTER' : 'MONSTER') : 'OPPONENT TEAM', state.opponentName);
    root.querySelector('[data-live-field="A"]').innerHTML = cardsA.map(card => cardHtml(card)).join('');
    root.querySelector('[data-live-field="B"]').innerHTML = cardsB.map(card => cardHtml(card)).join('');

    const fighterState = id => state.cards.get(String(id)) || null;
    const fighterNodes = id => [...root.querySelectorAll('.battle-card-v2')].filter(node => node.dataset.fighterId === String(id) || node.dataset.focusFighterId === String(id));
    const isFocus = () => true;
    const fighterNode = id => {
      if (isFocus()) {
        const focus = [...root.querySelectorAll('[data-focus-fighter-id]')].find(node => node.dataset.focusFighterId === String(id) && node.offsetParent !== null);
        if (focus) return focus;
      }
      return [...root.querySelectorAll('[data-fighter-id]')].find(node => node.dataset.fighterId === String(id)) || null;
    };
    const firstLiving = side => [...state.cards.values()].find(card => card.side === side && Number(card.hp || 0) > 0) || [...state.cards.values()].find(card => card.side === side) || null;

    function updateNode(node, card) {
      if (!node || !card) return;
      const hp = Math.max(0, Number(card.hp || 0));
      const hpPct = hp / Math.max(1, Number(card.maxHp || 1)) * 100;
      const shield = Math.max(0, Number(card.shield || 0));
      const shieldPct = Number(card.maxShield || 0) > 0 ? shield / Number(card.maxShield) * 100 : 0;
      const hpFill = node.querySelector('.hp-track i'); if (hpFill) hpFill.style.width = `${Math.max(0, Math.min(100, hpPct))}%`;
      const shieldFill = node.querySelector('.shield-track i'); if (shieldFill) shieldFill.style.width = `${Math.max(0, Math.min(100, shieldPct))}%`;
      const hpValue = node.querySelector('.hp-value'); if (hpValue) hpValue.textContent = `${number(hp)} / ${number(card.maxHp)}`;
      node.querySelector('.gauge-ring')?.style.setProperty('--gauge', Math.max(0, Math.min(100, Number(card.gauge || 0))));
      node.classList.toggle('is-ko', hp <= 0);
    }
    function updateCard(id, changes = {}) {
      const card = fighterState(id); if (!card) return null;
      Object.assign(card, changes); fighterNodes(id).forEach(node => updateNode(node, card)); syncRosters(card.side); return card;
    }
    function syncRosters(side) {
      const active = side === 'A' ? state.activeAId : state.activeBId;
      const roster = root.querySelector(`[data-live-roster="${side}"]`);
      if (roster) roster.innerHTML = [...state.cards.values()].filter(card => card.side === side).map(card => miniCardHtml(card, active)).join('');
    }
    function syncFocus(side) {
      const slot = root.querySelector(`[data-live-focus-slot="${side}"]`);
      if (!slot) return;
      let id = side === 'A' ? state.activeAId : state.activeBId;
      let card = fighterState(id) || firstLiving(side);
      if (!card) return;
      if (side === 'A') state.activeAId = String(card.id); else state.activeBId = String(card.id);
      slot.innerHTML = cardHtml(card, true);
    }
    function syncFocusStage() { syncFocus('A'); syncFocus('B'); syncRosters('A'); syncRosters('B'); }
    function setActive(actorId, targetId) {
      const actor = fighterState(actorId), target = fighterState(targetId);
      if (actor?.side === 'A') state.activeAId = String(actor.id); if (actor?.side === 'B') state.activeBId = String(actor.id);
      if (target?.side === 'A') state.activeAId = String(target.id); if (target?.side === 'B') state.activeBId = String(target.id);
      if (isFocus()) syncFocusStage();
    }
    function focusTarget(id) { const card = fighterState(id); if (!card) return; if (card.side === 'A') state.activeAId = String(card.id); else state.activeBId = String(card.id); if (isFocus()) syncFocusStage(); }
    function applyLayout(force = false) {
      const next = resolveLayout(); if (!force && next === state.layout) return;
      state.layout = next; root.classList.remove('layout-desktop','layout-wago','layout-mobile-portrait','layout-mobile-landscape'); root.classList.add(`layout-${next}`);
      const [label, detail] = layoutCopy(next); const badge=root.querySelector('[data-layout-badge]'); const detailNode=root.querySelector('[data-layout-detail]'); if(badge) badge.textContent=label; if(detailNode) detailNode.textContent=detail;
      root.querySelector('[data-live-focus]')?.setAttribute('aria-hidden', next === 'desktop' ? 'true' : 'false'); syncFocusStage();
    }
    function setMessage(kicker, title, detail) { const html = `<small>${esc(kicker)}</small><strong>${esc(title)}</strong><span>${esc(detail)}</span>`; desktopMessage.innerHTML = html; focusMessage.innerHTML = html; }
    function renderOrder(cursor) {
      const upcoming = (v2.result?.timeline || []).slice(cursor).filter(event => event.type === 'TURN' || event.type === 'COUNTER').slice(0, 11);
      if(MOBILE_LOW_FX && cursor % 2) return;
      root.querySelector('[data-live-order]').innerHTML = upcoming.map(event => { const card = fighterState(event.actorId); return card ? `<span class="order-chip ${String(card.side).toLowerCase()}" title="${esc(card.title)}"><img src="${assetUrl(card.image)}" alt="" onerror="window.battleV2ImageFallback(this)"></span>` : ''; }).join('') || '<small>행동 순서 계산 완료</small>';
    }
    function pointFor(node) { const ar = arena.getBoundingClientRect(), r = node?.getBoundingClientRect?.(); return r ? { x:r.left-ar.left+r.width/2, y:r.top-ar.top+r.height/2 } : { x:ar.width/2, y:ar.height/2 }; }
    function magicPointFor(node,host){const hr=host.getBoundingClientRect(),r=node?.getBoundingClientRect?.(),margin=Math.min(132,Math.max(76,Math.min(hr.width,hr.height)*.16)),rawX=r?r.left-hr.left+r.width/2:hr.width*.7,rawY=r?r.top-hr.top+r.height/2:hr.height*.46;return{x:Math.max(margin,Math.min(hr.width-margin,rawX)),y:Math.max(margin,Math.min(hr.height-margin,rawY))};}
    function damageNumber(node, value, className = '') {
      if (!node) return;
      const p=pointFor(node),el=document.createElement('b'),critical=className==='critical';
      const shown=critical?String(value).replace(/^CRITICAL\s+/,''):value;
      el.className=`damage-number ${className}`;el.style.left=`${p.x}px`;el.style.top=`${p.y}px`;el.textContent=shown;
      if(critical){
        const color=document.createElement('span');color.className='damage-number-color';color.setAttribute('aria-hidden','true');color.textContent=shown;
        const tag=document.createElement('small');tag.className='damage-number-tag';tag.textContent='CRITICAL';el.append(color,tag);
      }
      fxRoot.appendChild(el);setTimeout(()=>el.remove(),700);
    }
    function pulse(node, cls, duration=420) { if (!node) return; node.classList.remove(cls);void node.offsetWidth;node.classList.add(cls);setTimeout(()=>node.classList.remove(cls),Math.round(duration/PLAYBACK_SPEED)); }
    function triggerFx(node, type, event='attack') { if (!node || !type) return; node.classList.remove('unique-fx-active','unique-fx-attack-active','unique-fx-defense-active','unique-fx-low-hp-active');void node.offsetWidth;node.classList.add('unique-fx-active',`unique-fx-${event}-active`,'unique-fx-source-active');clearTimeout(node._v2Fx);node._v2Fx=setTimeout(()=>node.classList.remove('unique-fx-active',`unique-fx-${event}-active`,'unique-fx-source-active'),Math.round((type==='hp'?1450:1100)/PLAYBACK_SPEED)); }
    function impactFx(actorNode,targetNode,type='attack',label='') { if(!actorNode||!targetNode)return;if(MOBILE_LOW_FX){const t=pointFor(targetNode),beam=document.createElement('i');beam.className=`battle-v2-burst burst-${type}`;beam.style.left=`${t.x}px`;beam.style.top=`${t.y}px`;fxRoot.appendChild(beam);setTimeout(()=>beam.remove(),360);return;}const s=pointFor(actorNode),t=pointFor(targetNode),mx=(s.x+t.x)/2,my=(s.y+t.y)/2,d=Math.max(90,Math.hypot(t.x-s.x,t.y-s.y)),angle=Math.atan2(t.y-s.y,t.x-s.x)*180/Math.PI,host=document.createElement('div'),size=Math.min(190,Math.max(118,d*.32));host.className=`unique-stage-fx unique-card-fx-host unique-fx-${type} unique-fx-active unique-fx-attack-active${type==='attack'?' unique-fx-between-targets':''}`;host.style.left=`${mx-size/2}px`;host.style.top=`${my-size/2}px`;host.style.width=`${size}px`;host.style.height=`${size}px`;host.style.setProperty('--unique-fx-angle',`${angle}deg`);if(t.x<s.x)host.classList.add('unique-fx-reverse');host.innerHTML=uniqueFxMarkup(type);if(label)host.querySelector('b')?.replaceChildren(document.createTextNode(label));fxRoot.appendChild(host);const beam=document.createElement('i');beam.className=`battle-v2-impact impact-${type}`;beam.style.left=`${s.x}px`;beam.style.top=`${s.y}px`;beam.style.width=`${d}px`;beam.style.setProperty('--impact-angle',`${angle}deg`);fxRoot.appendChild(beam);setTimeout(()=>{host.remove();beam.remove()},Math.round(1100/PLAYBACK_SPEED)); }
    function burstFx(node,type='attack',critical=false){if(!node)return;if(MOBILE_LOW_FX&&fxRoot.childElementCount>5)return;const p=pointFor(node),b=document.createElement('i');b.className=`battle-v2-burst burst-${type}${critical?' is-critical':''}`;b.style.left=`${p.x}px`;b.style.top=`${p.y}px`;fxRoot.appendChild(b);setTimeout(()=>b.remove(),Math.round(850/PLAYBACK_SPEED));}

    function startMagicWebGL(canvas,targetNode,kind,effectType){
      if(!canvas||MOBILE_LOW_FX)return()=>{};
      const gl=canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:true});if(!gl)return()=>{};
      const palette={attack:[.72,.22,1],defense:[.2,.82,1],hp:[.22,1,.58],speed:[1,.82,.2]},modes={OPENING_ATTACK:0,GUARD_BARRIER:1,LIFE_AMPLIFY:2,CRISIS_HEAL:3,PUNISH_TRAP:4,ARCANE_COUNTER:5,FOLLOWUP_HASTE:6,ARCANE_SEAL:4,DOOM_MARK:0,SHIELD_SIPHON:5,TIME_DISTORTION:6,PHOENIX_REVIVE:2,PURIFY_LIGHT:3,CHAIN_ECHO:0},color=palette[kind]||palette.attack,mode=modes[String(effectType||'').toUpperCase()]??0,started=performance.now();let frame=0,dead=false;
      let resources=MAGIC_WEBGL_CACHE.get(gl);
      const shader=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s)||'magic shader');return s;};
      const program=(vs,fs)=>{const p=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,vs));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p)||'magic program');return p;};
      try{if(!resources){
        const field=program('attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}',`precision mediump float;uniform vec2 r,t;uniform float u,m;uniform vec3 c;void main(){vec2 q=(gl_FragCoord.xy-t)/min(r.x,r.y);float d=length(q),a=atan(q.y,q.x),open=smoothstep(.08,.34,u)*smoothstep(1.,.7,u);float sides=m<.5?3.:m<1.5?6.:m<2.5?5.:m<3.5?8.:m<4.5?4.:m<5.5?12.:10.;float glyph=cos(a*sides+m)*.016;float seal=exp(-95.*abs(d-.18-glyph))*open;float spiral=exp(-42.*abs(fract(d*(3.+mod(m,3.))-a*(.42+m*.09)-u*(1.4+m*.12))-.5))*(1.-smoothstep(.05,.43,d))*open;float spokes=pow(max(0.,cos(a*sides+u*3.)),18.)*exp(-8.*d)*open;float core=exp(-36.*d)*smoothstep(.48,.72,u)*smoothstep(1.,.82,u);float flash=exp(-18.*d)*smoothstep(.78,.83,u)*smoothstep(.96,.84,u);float alpha=(seal*.62+spiral*.2+spokes*.3+core*.55+flash)*smoothstep(.5,.3,d);gl_FragColor=vec4(mix(c,vec3(1.),flash+core*.28),alpha);}`);
        const particles=program(`attribute vec3 s;uniform vec2 r,t;uniform float u,m;varying float a;void main(){float phase=s.x*6.2831+u*(2.+s.z*2.);float collapse=smoothstep(.5,.82,u),radius=mix(.42,.07,collapse)*(.55+s.y*.55);vec2 orbit=vec2(cos(phase),sin(phase))*radius;orbit.y*=.72;if(m<.5){orbit.y-=mix(.35,0.,collapse)*(s.y+.2);}else if(m<1.5){float k=floor(s.x*6.)/6.*6.2831;orbit=vec2(cos(k),sin(k))*radius;}else if(m<2.5){orbit.y+=sin(phase*2.)*.08*(1.-collapse);}else if(m<3.5){orbit*=.72+.28*sin(phase*3.);orbit.y-=.08*(1.-collapse);}else if(m<4.5){float k=floor(s.x*4.)/4.*6.2831;orbit=vec2(cos(k),sin(k))*radius;}else if(m<5.5){orbit.x=abs(orbit.x)*(s.x>.5?1.:-1.);orbit.y*=1.3;}else{radius=mix(.45,.09,collapse)*(.65+s.y*.35);orbit=vec2(cos(phase+s.y*3.),sin(phase+s.y*3.))*radius;}vec2 pos=t+orbit*min(r.x,r.y),clip=pos/r*2.-1.;gl_Position=vec4(clip,0.,1.);gl_PointSize=(2.5+s.z*5.)*(1.+smoothstep(.7,.84,u)*1.8);a=smoothstep(.34,.48,u)*smoothstep(1.,.84,u);}`,`precision mediump float;uniform vec3 c;varying float a;void main(){float d=length(gl_PointCoord-.5),glow=smoothstep(.5,0.,d);gl_FragColor=vec4(mix(c,vec3(1.),glow*.6),glow*glow*a);}`);
        const quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
        const seeds=new Float32Array(220*3);for(let i=0;i<seeds.length;i++)seeds[i]=Math.random();const cloud=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,cloud);gl.bufferData(gl.ARRAY_BUFFER,seeds,gl.STATIC_DRAW);
        resources={field,particles,quad,cloud};MAGIC_WEBGL_CACHE.set(gl,resources);
      }}catch(error){console.warn('Magic WebGL fallback',error);return()=>{};}
      const {field,particles,quad,cloud}=resources;
      const resize=()=>{const d=Math.min(1.5,devicePixelRatio||1),w=Math.max(1,Math.round(canvas.clientWidth*d)),h=Math.max(1,Math.round(canvas.clientHeight*d));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}return d;};
      let unregisterCleanup=()=>{};
      const stop=()=>{if(dead)return;dead=true;cancelAnimationFrame(frame);canvas.removeEventListener('cnine:canvas-suspend',stop);unregisterCleanup()};
      canvas.addEventListener('cnine:canvas-suspend',stop,{once:true});
      unregisterCleanup=window.CNineRuntime?.registerCleanup?.(stop)||(()=>{});
      const draw=now=>{if(dead)return;const dpr=resize(),rect=canvas.getBoundingClientRect(),tr=targetNode?.getBoundingClientRect?.(),margin=Math.min(canvas.width,canvas.height)*.16,rawX=((tr?tr.left+tr.width/2:rect.left+rect.width*.7)-rect.left)*dpr,rawY=(rect.bottom-(tr?tr.top+tr.height/2:rect.top+rect.height*.45))*dpr,x=Math.max(margin,Math.min(canvas.width-margin,rawX)),y=Math.max(margin,Math.min(canvas.height-margin,rawY)),u=Math.min(1,(now-started)/1050);gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(field);gl.bindBuffer(gl.ARRAY_BUFFER,quad);const fp=gl.getAttribLocation(field,'p');gl.enableVertexAttribArray(fp);gl.vertexAttribPointer(fp,2,gl.FLOAT,false,0,0);gl.uniform2f(gl.getUniformLocation(field,'r'),canvas.width,canvas.height);gl.uniform2f(gl.getUniformLocation(field,'t'),x,y);gl.uniform1f(gl.getUniformLocation(field,'u'),u);gl.uniform1f(gl.getUniformLocation(field,'m'),mode);gl.uniform3fv(gl.getUniformLocation(field,'c'),color);gl.drawArrays(gl.TRIANGLES,0,6);
        gl.useProgram(particles);gl.bindBuffer(gl.ARRAY_BUFFER,cloud);const ps=gl.getAttribLocation(particles,'s');gl.enableVertexAttribArray(ps);gl.vertexAttribPointer(ps,3,gl.FLOAT,false,0,0);gl.uniform2f(gl.getUniformLocation(particles,'r'),canvas.width,canvas.height);gl.uniform2f(gl.getUniformLocation(particles,'t'),x,y);gl.uniform1f(gl.getUniformLocation(particles,'u'),u);gl.uniform1f(gl.getUniformLocation(particles,'m'),mode);gl.uniform3fv(gl.getUniformLocation(particles,'c'),color);gl.drawArrays(gl.POINTS,0,220);if(u<1)frame=requestAnimationFrame(draw);else stop();};frame=requestAnimationFrame(draw);
      return stop;
    }

    async function playMagicCardSummon(event,kind){
      const effectType=String(event.effectType||'').toUpperCase(),resource=MAGIC_EFFECT_RESOURCES[effectType],effect=effectType.toLowerCase().replace(/_/g,'-'),level=Math.max(0,Math.min(9,Number(event.magicEnhancementLevel||0))),signature=Boolean(resource),overlay=document.createElement('div');
      kind=resource?.kind||kind;
      overlay.className=`magic-card-cinematic magic-kind-${kind} magic-effect-${effect} magic-enhance-${level} ${signature?'magic-signature-resource':'magic-generic-resource'}`;
      overlay.innerHTML=`<div class="magic-cinematic-dim"></div>${signature?'':`<canvas class="magic-gl-layer" aria-hidden="true"></canvas><div class="magic-cinematic-runes"><i></i><i></i><i></i></div><div class="magic-target-seal"><i>ᚱ</i><i>ᛉ</i><i>ᚨ</i><i>ᛟ</i><b></b></div>`}<div class="magic-unique-stage" aria-hidden="true">${'<i></i>'.repeat(12)}<b></b></div><div class="magic-cinematic-card${event.magicImageUrl?' has-card-art':''}"><div class="magic-cinematic-frame"><div class="magic-cinematic-art">${event.magicImageUrl?`<img src="${assetUrl(event.magicImageUrl)}" alt="${esc(event.magicName||'마법카드')}" onerror="this.closest('.magic-cinematic-card')?.classList.remove('has-card-art');this.remove()">`:'<b>✦</b>'}</div><small>강화 +${level} · MAGIC CARD</small><strong>${esc(event.magicName||event.magicCode||'마법카드')}</strong></div></div>${signature?'':`<div class="magic-cinematic-release"><i></i><i></i><i></i><b>${esc(event.magicName||'MAGIC')}</b></div>`}`;
      arena.appendChild(overlay);void overlay.offsetWidth;overlay.classList.add('is-playing');setMessage('MAGIC CARD',event.magicName||event.magicCode||'마법카드','마력이 전장에 전개됩니다.');
      await sleep(1120);const targetNode=fighterNode(event.targetId||event.actorId),targetPoint=magicPointFor(targetNode,overlay);overlay.style.setProperty('--magic-target-x',`${targetPoint.x}px`);overlay.style.setProperty('--magic-target-y',`${targetPoint.y}px`);overlay.classList.add('is-releasing');const stopGL=signature?()=>{}:startMagicWebGL(overlay.querySelector('.magic-gl-layer'),targetNode,kind,effectType);await sleep(1900);stopGL();overlay.remove();
    }

    async function eventPlay(event) {
      renderOrder(state.cursor);
      // V1319: 판정·타임라인은 그대로 유지하고 후반부 재생 시간만 단계적으로 압축한다.
      const base = state.cursor >= 80 ? 260 : state.cursor >= 40 ? 330 : 420;
      if(event.type==='MAGIC_SEAL_BLOCK'){
        const targetId=event.targetId||event.actorId;focusTarget(targetId);const node=fighterNode(targetId);pulse(node,'is-shield',760);burstFx(node,'defense',true);damageNumber(node,'MAGIC BLOCK','shield');setMessage('ARCANE SEAL','마법 발동 봉인',event.magicName||'다음 마법이 봉인되었습니다.');await sleep(base*.8);return;
      }
      if(event.type==='MAGIC_CARD'){
        const kind=MAGIC_EFFECT_RESOURCES[String(event.effectType||'').toUpperCase()]?.kind||'attack',targetId=event.targetId||event.actorId;
        focusTarget(targetId);await playMagicCardSummon(event,kind);
        const target=updateCard(targetId,{hp:event.hpAfter??event.targetHpAfter,shield:event.targetShieldAfter,gauge:event.gaugeAfter}),actor=event.actorShieldAfter==null?null:updateCard(event.actorId,{shield:event.actorShieldAfter}),actorNode=fighterNode(event.actorId),targetNode=fighterNode(targetId);
        if(event.revived)targetNode?.classList.remove('is-ko');
        arena.classList.remove('magic-field-attack','magic-field-defense','magic-field-hp','magic-field-speed');void arena.offsetWidth;arena.classList.add(`magic-field-${kind}`);setTimeout(()=>arena.classList.remove(`magic-field-${kind}`),1100);
        triggerFx(actorNode,kind,kind==='defense'?'defense':kind==='hp'?'low-hp':'attack');pulse(actorNode,'is-acting',900);
        if(event.damage||event.absorbed){burstFx(targetNode,kind,true);damageNumber(targetNode,`-${number(Number(event.damage||0)+Number(event.absorbed||0))}`,'critical');}
        else if(event.amount){burstFx(targetNode,'hp');damageNumber(targetNode,`+${number(event.amount)}`,'heal');}
        else if(event.shieldStolen){burstFx(actorNode,'defense',true);damageNumber(actorNode,`SHIELD +${number(event.shieldStolen)}`,'shield');}
        else burstFx(targetNode||actorNode,kind,true);
        setMessage('MAGIC RELEASE',event.magicName||event.magicCode||'마법카드',`${target?.title||''} · 전장 효과 발동`);await sleep(base*1.35);return;
      }
      if (event.type === 'START_EFFECT') { focusTarget(event.targetId); const target=updateCard(event.targetId,{shield:event.shieldAfter});const node=fighterNode(event.targetId);triggerFx(node,'defense','defense');pulse(node,'is-shield',800);damageNumber(node,`SHIELD +${number(event.amount)}`,'shield');setMessage('UNIQUE DEFENSE','선봉 방벽',`${target?.title||''} · 피해 흡수 ${number(event.amount)}`);await sleep(base*.95);return; }
      if (event.type === 'MAGIC_CARD') { const kind=MAGIC_EFFECT_RESOURCES[String(event.effectType||'').toUpperCase()]?.kind||'attack';const targetId=event.targetId||event.actorId;focusTarget(targetId);const target=updateCard(targetId,{hp:event.hpAfter??event.targetHpAfter,shield:event.targetShieldAfter,gauge:event.gaugeAfter});const actorNode=fighterNode(event.actorId),targetNode=fighterNode(targetId);triggerFx(actorNode,kind,kind==='defense'?'defense':kind==='hp'?'low-hp':'attack');pulse(actorNode,'is-acting',900);if(event.damage||event.absorbed){impactFx(actorNode,targetNode,kind,'MAGIC');burstFx(targetNode,kind,true);damageNumber(targetNode,`-${number(Number(event.damage||0)+Number(event.absorbed||0))}`,'critical');}else if(event.amount){burstFx(targetNode,'hp');damageNumber(targetNode,`+${number(event.amount)}`,'heal');}else damageNumber(actorNode,`MAGIC +${number(event.value)}%`,kind==='defense'?'shield':'heal');setMessage('MAGIC CARD',event.magicName||event.magicCode||'마법카드',`${target?.title||''} · ${event.activation||1}/${event.maxActivations||1}회 발동`);await sleep(base*.95);return; }
      if (event.type === 'PVE_ULTIMATE') { const target=fighterState(event.targetId);focusTarget(event.targetId);if (playUltimateCinematics && data.activatedUltimate && mode==='PVE') { const ult={...data.activatedUltimate,playbackRate:PLAYBACK_SPEED,durationMs:Math.max(500,Math.round(Number(data.activatedUltimate.durationMs||3000)/PLAYBACK_SPEED))};try{await playBattleUltimate(root,ult,event.damage||data.ultimateDamage)}catch{}}const visualHp=(mode==='PVE'&&data.result!=='WIN'&&target?.side==='B')?Math.max(1,Number(event.targetHpAfter||0)):event.targetHpAfter;updateCard(event.targetId,{hp:visualHp,shield:event.targetShieldAfter});const node=fighterNode(event.targetId);impactFx(fighterNode(state.activeAId),node,'attack','ULTIMATE');burstFx(node,'attack',true);damageNumber(node,`-${number(Number(event.damage||0)+Number(event.absorbed||0))}`,'critical');setMessage('ULTIMATE','ULTIMATE HIT',target?.title||'MONSTER');await sleep(Math.max(420, base));return; }
      if (event.type === 'BOSS_ULTIMATE') { const apocalypse=Boolean(data.bossUltimate?.apocalypseExclusive||data.bossUltimateState?.apocalypseExclusive||data.difficulty?.isApocalypse||data.monster?.apocalypse||String(data.difficulty?.difficulty||data.monster?.difficulty||'').toUpperCase()==='APOCALYPSE');if(!apocalypse&&playUltimateCinematics&&data.bossUltimate&&mode==='PVE'){const ult={...data.bossUltimate,playbackRate:PLAYBACK_SPEED,durationMs:Math.max(500,Math.round(Number(data.bossUltimate.durationMs||2400)/PLAYBACK_SPEED))};try{await playBossBattleUltimate(root,preservedPhase,ult)}catch{}}for(const hit of event.hits||[])updateCard(hit.targetId,{hp:hit.targetHpAfter,shield:hit.targetShieldAfter});setMessage(apocalypse?'APOCALYPSE SKILL':'BOSS ULTIMATE',data.bossUltimate?.name||'광역 공격',`${(event.hits||[]).length}명 타격`);await sleep(Math.max(440, base));return; }
      if (event.type === 'MONSTER_MULTI_ATTACK_READY') { focusTarget(event.actorId);setMessage('APOCALYPSE ASSAULT',`${Number(event.attackCount||2)}연속 공격`,event.label||'몬스터가 연속 행동을 준비합니다.');await sleep(base*.55);return; }
      if (event.type === 'SINGLE_HEALER_AURA') { for(const item of event.targets||[])updateCard(item.targetId,{hp:item.hpAfter,maxHp:item.maxHp});focusTarget(event.actorId);const node=fighterNode(event.actorId);triggerFx(node,'hp','low-hp');pulse(node,'is-heal',900);setMessage('LIFE LINK','단일 힐러 생명 연결',`아군 전체 최대 HP +${number(event.teamHpPercent)}%`);await sleep(base*.9);return; }
      if (event.type === 'TEAM_HEAL') { focusTarget(event.targetId);const target=updateCard(event.targetId,{hp:event.hpAfter,maxHp:event.maxHp});const actorNode=fighterNode(event.actorId),node=fighterNode(event.targetId);triggerFx(actorNode,'hp','low-hp');pulse(node,'is-heal',900);burstFx(node,'hp');damageNumber(node,`+${number(event.amount)}`,'heal');setMessage('LIFE LINK',event.crisis?'위기 집중 회복':'아군 회복',`${target?.title||''} · ${number(event.activation)}/${number(event.maxActivations)}회`);await sleep(base*.9);return; }
      if (event.type === 'REGEN' || event.type === 'EMERGENCY_HEAL' || event.type === 'SURVIVE') { focusTarget(event.targetId);const target=updateCard(event.targetId,{hp:event.hpAfter});const node=fighterNode(event.targetId);node?.classList.remove('is-ko');triggerFx(node,'hp','low-hp');pulse(node,'is-heal',820);burstFx(node,'hp');damageNumber(node,`+${number(event.amount||event.hpAfter)}`,'heal');setMessage('LIFE EFFECT',event.type==='REGEN'?'지속 회복':event.type==='SURVIVE'?'불굴의 생존':'긴급 회복',target?.title||'');await sleep(base*.9);return; }
      if (event.type === 'TURN' || event.type === 'COUNTER') { setActive(event.actorId,event.targetId);const actor=fighterState(event.actorId),target=fighterState(event.targetId),an=fighterNode(event.actorId),tn=fighterNode(event.targetId),actorType=typeKey(actor?.type)||'attack';pulse(an,'is-acting',720);triggerFx(an,actorType,event.type==='COUNTER'?'defense':'attack');arena.classList.remove('flash-a','flash-b');void arena.offsetWidth;arena.classList.add(actor?.side==='A'?'flash-a':'flash-b');if(event.dodge){triggerFx(tn,'speed','attack');pulse(tn,'is-dodge',720);impactFx(an,tn,'speed','DODGE');damageNumber(tn,'DODGE','shield');setMessage('SPEED EFFECT','DODGE',`${target?.title||''}이 공격을 회피했습니다.`);await sleep(base);return;}impactFx(an,tn,event.type==='COUNTER'?'defense':actorType,event.type==='COUNTER'?'COUNTER':actor?.typeLabel||'HIT');await sleep(180);pulse(tn,event.absorbed>0?'is-guard-hit':'is-hit',520);if(event.absorbed>0||target?.type==='DEFENSE')triggerFx(tn,'defense','defense');burstFx(tn,event.absorbed>0?'defense':actorType,event.critical);updateCard(event.actorId,{gauge:event.actorGaugeAfter??actor?.gauge??0});const visualHp=(mode==='PVE'&&data.result!=='WIN'&&target?.side==='B')?Math.max(1,Number(event.targetHpAfter||0)):event.targetHpAfter;updateCard(event.targetId,{hp:visualHp,shield:event.targetShieldAfter,gauge:event.targetGaugeAfter??target?.gauge??0});const total=Number(event.damage||0)+Number(event.absorbed||0);damageNumber(tn,`${event.critical?'CRITICAL ':''}-${number(total)}`,event.critical?'critical':event.absorbed>0?'shield':'');setMessage(event.type==='COUNTER'?'DEFENSE EFFECT':`${actor?.typeLabel||'BATTLE'} ACTION`,event.type==='COUNTER'?'COUNTER':event.critical?'CRITICAL':event.execute?'EXECUTE':'ATTACK',`${actor?.title||''} → ${target?.title||''}${event.penetration?` · 관통 ${event.penetration}%`:''}`);await sleep(base);return; }
      if (event.type === 'KO') { const current=fighterState(event.targetId);if(mode==='PVE'&&data.result!=='WIN'&&current?.side==='B'){focusTarget(event.targetId);updateCard(event.targetId,{hp:Math.max(1,Number(current.hp||1)),gauge:0});setMessage('BATTLE STATE','MONSTER SURVIVED',current?.title||'MONSTER');await sleep(base*.45);return;}focusTarget(event.targetId);const target=updateCard(event.targetId,{hp:0,gauge:0});const node=fighterNode(event.targetId);node?.classList.add('is-ko');pulse(node,'is-ko-burst',900);burstFx(node,'ko',true);setMessage('BATTLE STATE','K.O.',target?.title||'');await sleep(base*.72);return; }
      if (event.type === 'FRONTLINE_BREAK') { arena.classList.add(event.side==='A'?'front-break-a':'front-break-b');setMessage('FORMATION BREAK','전열 붕괴',event.label||'후열이 노출됩니다.');await sleep(base*1.05);arena.classList.remove('front-break-a','front-break-b');return; }
      if (event.type === 'RESULT') { const winner=event.winner==='A'?state.playerName:event.winner==='B'?state.opponentName:'무승부';const survived=event.reason==='MONSTER_SURVIVED';setMessage('BATTLE RESULT',event.winner==='DRAW'?'DRAW':event.winner==='A'?'VICTORY':'DEFEAT',survived?`${state.opponentName} 생존 · 제한 행동 내 처치 실패`:`${winner} · ${event.actions}회 행동 · 생존 HP ${event.teamAHpPercent}% : ${event.teamBHpPercent}%`);arena.classList.add(event.winner==='A'?'result-a':event.winner==='B'?'result-b':'result-draw');await sleep(base*1.25); }
    }

    state.activeAId=String(firstLiving('A')?.id||'');state.activeBId=String(firstLiving('B')?.id||'');
    const onResize=()=>applyLayout(); window.__battleV2LiveCleanup?.(); window.__battleV2LiveCleanup=()=>{window.removeEventListener('resize',onResize);window.visualViewport?.removeEventListener('resize',onResize)};window.addEventListener('resize',onResize,{passive:true});window.visualViewport?.addEventListener('resize',onResize,{passive:true});
    applyLayout(true);syncFocusStage();renderOrder(0);setMessage('TACTICAL BATTLE','READY','HP·공격·방어·속도와 고유효과 전투 준비 완료');

    return {
      async play() { await damageFontReady;const timeline=v2.result?.timeline||[];for(let i=0;i<timeline.length;i++){if(!document.documentElement.contains(root))break;state.cursor=i;await eventPlay(timeline[i]);} },
      async previewMagicEffect(card={}) {
        if(state.magicPreviewing||!document.documentElement.contains(root))return false;
        const effectType=String(card.effectType||'').toUpperCase(),resource=MAGIC_EFFECT_RESOURCES[effectType];if(!resource)return false;
        const actor=firstLiving('A'),target=resource.target==='enemy'?firstLiving('B'):actor;if(!actor||!target)return false;
        state.magicPreviewing=true;
        try{
          focusTarget(target.id);
          await playMagicCardSummon({actorId:actor.id,targetId:target.id,effectType,magicName:card.name||resource.label,magicCode:card.code||effectType,magicImageUrl:card.imageUrl||card.image_url||'',magicEnhancementLevel:Number(card.enhancementLevel||0)},resource.kind);
          setMessage('MAGIC EFFECT RESOURCE',card.name||resource.label,`${resource.label} · 실전 V2 발동 이펙트`);
          return true;
        } finally { state.magicPreviewing=false; }
      },
      showResult() { preservedMsg?.classList.add('is-visible'); },
      destroy() { window.__battleV2LiveCleanup?.(); }
    };
  }

  function authoritativeBattleSuitResult(data = {}) {
    const battle = data?.battleV2 || {};
    const supports = [
      ...(Array.isArray(battle?.result?.supports?.A) ? battle.result.supports.A : []),
      ...(Array.isArray(battle?.teams?.A?.supports) ? battle.teams.A.supports : [])
    ];
    const support = supports.find(item => String(item?.actorKind || '').trim().toUpperCase() === 'BATTLE_SUIT') || null;
    const runtime = data?.battleSuitRuntime || data?.battleEngine?.battleSuitLive || {};
    const authority = String(battle?.rules?.battleSuitDamageAuthority || support?.damageAuthority || runtime?.damageAuthority || '').trim().toUpperCase();
    if (!support || authority !== 'SERVER_TIMELINE') return null;
    const suit = data?.equippedBattleSuit || data?.characterBonus?.equippedBattleSuit || {};
    const damage = Math.max(0, Number(data?.damageBreakdown?.battleSuit ?? battle?.result?.damageBreakdown?.battleSuit ?? support?.damageDealt ?? 0));
    return {
      name: String(suit?.name || runtime?.suitCode || support?.title || '배틀슈트'),
      damage,
      actions: Math.max(0, Number(runtime?.actions ?? support?.actions ?? 0)),
      authoritative: runtime?.authoritative !== false
    };
  }

  async function finishPve({ stage, phase, msg, modal, data, renderer }) {
    const win = data.result === 'WIN';
    const sweeping = Boolean(battleState.autoRunning);
    const reason = String(data.battleV2?.result?.reason || '');
    const actions = Math.max(0, Number(data.battleV2?.result?.actions || 0));
    stage.classList.add(win ? 'battle-win-v863' : 'battle-lose-v863');
    phase.textContent = win ? 'MISSION CLEAR' : reason === 'MONSTER_SURVIVED' ? 'MISSION FAILED · MONSTER SURVIVED' : 'MISSION FAILED';
    battleSfx(win ? 'victory' : 'defeat');
    // 소탕은 첫 전투의 개별 드랍 팝업도 잠시 보류했다가, 잔여 회차와 함께
    // 하나의 합산 결과 화면으로 보여준다. 수동 1회 전투의 기존 획득 연출은 유지한다.
    if (!sweeping && data.cowTicket) window.showCowTicketAcquisition?.(data.cowTicket, data.apocalypseChallenge || data.difficulty?.isApocalypse ? 'APOCALYPSE' : 'MONSTER_HUNT');
    if (!sweeping && data.equipmentReward && window.showEquipmentDropReward) { try { await window.showEquipmentDropReward(data.equipmentReward); } catch (error) { console.warn(error); } }
    if (!sweeping && data.unifiedDrop?.rewards?.length && window.showUnifiedDropAcquisition) { try { await window.showUnifiedDropAcquisition(data.unifiedDrop); } catch (error) { console.warn(error); } }
    const playerPower = Number(data.playerPower || data.battleV2?.teams?.A?.summary?.power || 0);
    const monsterPower = Number(data.monsterPower || data.battleV2?.teams?.B?.summary?.power || 0);
    const coinReward = Math.max(0, Number(data.reward || 0));
    const magicReward = Math.max(0, Number(data.magicReward?.amount || 0));
    const actionMeta = actions > 0 ? `<span>${number(actions)} ACTIONS</span>` : '';
    const survivedMeta = reason === 'MONSTER_SURVIVED' ? '<span>MONSTER SURVIVED</span>' : '';
    const cardRewardHtml = data.cardReward ? `<div class="pvp-result-reward pve-card-result-reward"><small>CARD REWARD</small><b>${esc(data.cardReward.card.grade)} · ${esc(data.cardReward.card.title)}</b><span>${data.cardReward.duplicate ? `중복 카드 · 조각 +${number(data.cardReward.shardGained)}` : '신규 카드 획득'}</span></div>` : '';
    const battleSuitResult = authoritativeBattleSuitResult(data);
    const battleSuitResultHtml = battleSuitResult ? `<div class="pve-battle-suit-contribution" data-battle-suit-live-result="SERVER_TIMELINE"><small>BATTLE SUIT · INDEPENDENT DAMAGE</small><b>${number(battleSuitResult.damage)}</b><span>${esc(battleSuitResult.name)} · ${number(battleSuitResult.actions)}회 사격 · 서버 타임라인 판정</span></div>` : '';
    msg.innerHTML = window.ProjectVBattleV3Live?.resultHtml && stage.classList.contains('battle-v3-live-shell')
      ? window.ProjectVBattleV3Live.resultHtml({data,mode:'PVE',win,playerPower,opponentPower:monsterPower,battleSuit:battleSuitResult})
      : `<div class="pvp-v2-result pve-v2-result ${win?'is-win':'is-loss'}">
      <div class="pvp-result-glow" aria-hidden="true"></div>
      <div class="pvp-result-kicker">REVERSE CALL · PVE RESULT</div>
      <strong class="pvp-result-title">${win?'VICTORY':'DEFEAT'}</strong>
      <div class="pvp-result-power"><b>${number(playerPower)}</b><i>VS</i><b>${number(monsterPower)}</b></div>
      <div class="pvp-result-meta"><span>PROJECT V V3 · PIXIJS</span>${actionMeta}${survivedMeta}</div>
      ${battleSuitResultHtml}
      <div class="pvp-result-rewards">
        <div class="pvp-result-reward"><small>PVE COIN</small><b>${win?'+':''}${number(coinReward)}</b></div>
        ${magicReward>0?`<div class="pvp-result-reward"><small>MAGIC CRYSTAL</small><b>✦ +${number(magicReward)}</b></div>`:''}
        ${cardRewardHtml}
      </div>
      ${win?'':`<div class="pve-result-tip">${reason==='MONSTER_SURVIVED'?'제한 행동 안에 몬스터를 처치하지 못했습니다.':'장비·강화·전열 구성을 조정한 뒤 다시 도전하세요.'}</div>`}
      <button type="button" class="btn pvp-result-confirm" id="pveResultConfirm">PVE 화면으로 돌아가기</button>
      <em class="pvp-result-tap">화면을 눌러도 돌아갑니다</em>
    </div>`;
    renderer.showResult();

    if(typeof window.applyPveEnergyResponse==='function')window.applyPveEnergyResponse(data);else battleState.energy=data.energy||battleState.energy;
    battleState.serverOffset = Date.parse(data.serverNow || new Date().toISOString()) - Date.now();
    saveUser(apiUserToLocal(data.user));
    if (battleState.autoRunning && typeof window.completePveSweepAfterAnimatedBattle === 'function') {
      // V1989: 첫 1회는 위에서 기존 V3 타임라인을 끝까지 재생했다. 이후 회차는
      // 새 전장을 반복 생성하지 않고 서버 소탕 API로 독립 승패/보상을 일괄 판정한다.
      await window.completePveSweepAfterAnimatedBattle({data,modal,msg,renderer});
    } else {
      const close=()=>{renderer.destroy();modal.onclick=null;renderShell('battle')};
      modal.onclick=null;
      const confirm=msg.querySelector('#pveResultConfirm');
      if(confirm){confirm.onclick=event=>{event.stopPropagation();close()};confirm.focus({preventScroll:true})}
      if (data.blueprintDrop) {
        if (!window.HuntResults || !stage.classList.contains('battle-v3-live-shell')) {
          const item=document.createElement('p');item.textContent=data.blueprintDrop.name+' 1개 획득';confirm?.before(item);
        }
        void import('/js/blueprint-acquisition-v1.mjs?v=1').then(module=>module.showBlueprintAcquisition(data.blueprintDrop,'apocalypse',msg)).catch(console.warn);
      }
      if(data.cowTicket){const item=document.createElement('p');item.textContent=data.cowTicket.name+' 1장 획득';confirm?.before(item);}
    }
  }

  window.playPveBattleV2Live = async options => {
    const challenge=options.data?.apocalypseChallenge?await import('./apocalypse-challenge-v1.mjs?v=20261006-foreground&zsGuard=20261130-v3'):null;
    const attempt=options.apocalypseAttempt;let renderer;
    try{
      if(challenge){
        if(!attempt)throw new Error('아포칼립스 전투를 다시 시작하세요.');
        attempt.attach(options.stage);saveUser(apiUserToLocal(options.data.user));
        if(typeof window.applyPveEnergyResponse==='function')window.applyPveEnergyResponse(options.data);
        options.afterDeployment=()=>challenge.playDodge(options);
      }
      const v3=Boolean(window.ProjectVBattleV3Live?.ready?.());
      if(challenge&&!v3)throw new Error('아포칼립스 V3 전투 화면을 불러오지 못했습니다.');
      renderer=v3?await window.ProjectVBattleV3Live.createRenderer({...options,mode:'PVE'}):createRenderer({...options,mode:'PVE'});
      options.modal.__battleV2Renderer=renderer;
      const played=await renderer.play();
      if(played===false)throw new Error('V3 전투 연출이 완료되지 않았습니다.');
      if(challenge){await challenge.claimBonus(options);attempt.ensure();attempt.finish();}
      await sleep(v3?120:420);
    }catch(error){attempt?.abandon();renderer?.destroy();throw error;}
    await finishPve({...options,renderer});
  };
  window.playPvpBattleV2Live = async options => {
    const renderer=window.ProjectVBattleV3Live?.ready?.()
      ?await window.ProjectVBattleV3Live.createRenderer({...options,mode:'PVP'})
      :createRenderer({...options,mode:'PVP'});
    options.modal.__battleV2Renderer=renderer;const played=await renderer.play();if(played===false)throw new Error('V3 랭크전 연출이 완료되지 않았습니다.');await sleep(window.ProjectVBattleV3Live?.ready?.()?120:320);renderer.showResult();
  };
  window.playSiegeBattleV2Live = async options => {
    const renderer=window.ProjectVBattleV3Live?.ready?.()
      ?await window.ProjectVBattleV3Live.createRenderer({...options,mode:'SIEGE'})
      :createRenderer({...options,mode:'PVE'});
    options.modal.__battleV2Renderer=renderer;const played=await renderer.play();if(played===false)throw new Error('V3 공성전 연출이 완료되지 않았습니다.');await sleep(window.ProjectVBattleV3Live?.ready?.()?120:320);renderer.showResult();return renderer;
  };
})();
