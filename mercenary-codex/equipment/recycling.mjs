import {jointAccountRequest as request} from '../../js/joint-account-transport.mjs';
import {EQUIPMENT_SHARD, RECYCLING_ART, RECYCLING_TIERS} from '../../shared/mercenary-equipment-recycling-v1.mjs?v=20261129-common';
import {ascendantEquipment} from '../../shared/mercenary-ascendant-equipment-v1.mjs';
import {LABELS} from './ui.mjs?v=20261122-rank';

const endpoint = 'mercenaries/v3/equipment/recycling';
const byId = id => document.getElementById(id);
const dialog = byId('recyclingDialog'), confirmDialog = byId('recyclingConfirm');
const choices = byId('recyclingChoices'), tierSelect = byId('recyclingTier'), slotFilter = byId('recyclingSlot');
const submit = byId('recyclingSubmit'), more = byId('recyclingMore');
const modes = [...dialog.querySelectorAll('[data-recycling-mode]')];
const format = value => value.toLocaleString('ko-KR') + '개';
const percent = new Intl.NumberFormat('ko-KR', {style: 'percent', maximumFractionDigits: 2});
const selected = new Map();
let accountId, refreshArmory, mode = 'dismantle', state, lastFusion, pending;
let activeRead, submitting = false, readFailed = false;
const selectedYield = () => [...selected.values()].reduce((sum, item) => sum + item.shardYield, 0);
const storageKey = () => 'cnine.equipment.recycling.v2:' + accountId;

for (const tier of RECYCLING_TIERS) tierSelect.add(new Option(tier.tier + '단계 · ' + tier.name, tier.tier));
for (const [slot, label] of Object.entries(LABELS)) slotFilter.add(new Option(label, slot));

function remember(value) {
  pending = value;
  try {
    if (value) sessionStorage.setItem(storageKey(), JSON.stringify(value));
    else sessionStorage.removeItem(storageKey());
  } catch { /* The current tab can still retry the same in-memory request. */ }
}

function feedback(message = '', error = false) {
  const element = byId('recyclingFeedback');
  element.textContent = message;
  element.classList.toggle('error', error);
}

function dismantleChoice(row) {
  const item = ascendantEquipment(row.code);
  const label = document.createElement('label'), input = document.createElement('input');
  const art = document.createElement('img'), text = document.createElement('span');
  const title = document.createElement('b'), caption = document.createElement('small');
  label.className = 'recycling-choice';
  input.type = 'checkbox';
  input.name = 'recycling-input';
  input.value = row.instanceId;
  input.checked = selected.has(row.instanceId);
  art.src = item.image;
  art.alt = '';
  art.loading = 'lazy';
  title.textContent = item.tier + '단계 · ' + item.name;
  caption.textContent = `조각 +${row.shardYield}개 · 강화 +${row.level} · 연마 ${row.polishAttempts}회 · #${row.instanceId}`;
  text.append(title, caption);
  label.append(art, text, input);
  return label;
}

function probabilityRow(group) {
  const row = document.createElement('div'), art = document.createElement('img');
  const label = document.createElement('span'), tier = document.createElement('small'), name = document.createElement('b');
  const odds = document.createElement('strong');
  row.className = 'recycling-odds-row';
  art.src = ascendantEquipment(group.codes[0]).image;
  art.alt = '';
  tier.textContent = group.tier + '단계';
  name.textContent = RECYCLING_TIERS[group.tier - 1].name;
  odds.textContent = percent.format(group.weight / state.offer.totalWeight);
  label.append(tier, name);
  row.append(art, label, odds);
  row.title = group.codes.map(code => ascendantEquipment(code).name).join(', ');
  return row;
}

function renderChoices() {
  const dismantling = mode === 'dismantle';
  byId('recyclingPickTitle').textContent = dismantling ? '분해할 미착용 장비' : '단계별 획득 확률';
  byId('recyclingTierFilter').hidden = !dismantling;
  byId('recyclingCost').hidden = dismantling;
  byId('recyclingCostAmount').textContent = state ? '장비 조각 ' + format(state.fusionCost) : '—';
  slotFilter.hidden = !dismantling;
  more.hidden = !dismantling || !state?.nextCursor;
  const rows = dismantling ? state?.items : state?.offer.groups;
  choices.classList.toggle('recycling-odds', !dismantling);
  const summary = byId('recyclingPoolSummary');
  summary.hidden = dismantling || !rows?.length;
  if (!summary.hidden) summary.textContent = '장비 ' + rows.reduce((n, group) => n + group.codes.length, 0) + '종 · 같은 단계 안에서는 부위별 확률이 같습니다.';
  if (!rows?.length) {
    const note = document.createElement('p');
    note.className = 'recycling-empty';
    note.textContent = activeRead ? '장비를 불러오는 중…' : readFailed ? '장비 목록을 불러오지 못했습니다.' :
      dismantling ? '이 조건에 맞는 미착용 장비가 없습니다.' : '현재 재융합으로 얻을 수 있는 장비가 없습니다.';
    choices.replaceChildren(note);
    return;
  }
  choices.replaceChildren(...rows.map(dismantling ? dismantleChoice : probabilityRow));
}

function renderOrder() {
  const dismantling = mode === 'dismantle';
  const locked = submitting || Boolean(pending);
  const amount = dismantling ? selectedYield() : -(state?.fusionCost ?? 0);
  const shortage = state && !dismantling ? Math.max(0, -amount - state.balance) : 0;
  const ready = Boolean(state) && (dismantling ? selected.size > 0 : state.offer.groups.length > 0 && shortage === 0);
  modes.forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.recyclingMode === mode));
    button.disabled = locked;
  });
  tierSelect.disabled = slotFilter.disabled = locked;
  more.disabled = locked || Boolean(activeRead);
  for (const input of choices.querySelectorAll('input')) {
    input.disabled = locked || (!input.checked && dismantling && selected.size >= state.selectionLimit);
  }
  byId('recyclingBalance').textContent = state ? format(state.balance) : '—';
  byId('recyclingOrderTitle').textContent = dismantling ? '분해 결과' : lastFusion ? '방금 획득한 장비' : '재융합 결과';
  byId('recyclingRewardArt').src = dismantling ? EQUIPMENT_SHARD.image : lastFusion?.image || RECYCLING_ART + 'fusion.webp';
  byId('recyclingReward').textContent = dismantling ? EQUIPMENT_SHARD.name : lastFusion?.name || '무작위 용병 장비 1개';
  byId('recyclingYield').textContent = !state ? '' : dismantling ?
    `장비 ${selected.size}개 → 공용 조각 ${amount}개` : lastFusion ? `${lastFusion.tier}단계 · ${LABELS[lastFusion.slot]} · 강화 +0` : '단계와 부위를 무작위로 결정합니다.';
  const showReceipt = !dismantling && Boolean(lastFusion);
  byId('recyclingAfterLabel').textContent = showReceipt ? '현재 남은 조각' : '작업 후 조각';
  const after = showReceipt ? state?.balance : state && !shortage ? state.balance + amount : null;
  byId('recyclingAfter').textContent = after == null ? '—' : format(after);
  const condition = byId('recyclingCondition');
  condition.classList.toggle('short', Boolean(shortage));
  condition.textContent = !state ? '' : dismantling ?
    `한 번에 최대 ${state.selectionLimit}개를 분해할 수 있습니다.` :
    shortage ? `장비 조각이 ${shortage}개 더 필요합니다.` : '새 장비는 강화 +0, 연마 0회로 지급됩니다.';
  submit.disabled = submitting || Boolean(activeRead) || (!pending && !readFailed && !ready);
  submit.textContent = submitting ? '처리 중…' : pending ? '이전 작업 결과 확인' : readFailed ? '다시 불러오기' :
    dismantling ? (selected.size ? selected.size + '개 분해 확인' : '분해할 장비 선택') : '무작위 재융합';
  byId('recyclingClose').disabled = submitting;
}

async function load({append = false, keepSelection = false} = {}) {
  activeRead?.abort();
  const controller = new AbortController();
  activeRead = controller;
  const params = new URLSearchParams({mode});
  if (mode === 'dismantle' && tierSelect.value) params.set('tier', tierSelect.value);
  if (mode === 'dismantle' && slotFilter.value) params.set('slot', slotFilter.value);
  if (append && state?.nextCursor) params.set('cursor', state.nextCursor);
  if (!append) { state = null; if (!keepSelection) selected.clear(); }
  readFailed = false;
  if (!append) renderChoices();
  renderOrder();
  let restoreMoreFocus = false;
  try {
    const next = await request(endpoint + '?' + params, {signal: controller.signal});
    if (controller.signal.aborted || !dialog.open) return;
    if (next.accountId !== accountId) throw Error('계정이 변경됐습니다. 공방을 닫고 다시 여세요.');
    if (append) {
      const seen = new Set(state.items.map(item => item.instanceId));
      next.items = [...state.items, ...next.items.filter(item => !seen.has(item.instanceId))];
      restoreMoreFocus = document.activeElement === more && !next.nextCursor;
    }
    state = next;
  } catch (error) {
    if (controller.signal.aborted) return;
    readFailed = !append;
    feedback(error.message, true);
  } finally {
    if (activeRead === controller) {
      activeRead = null;
      if (dialog.open) {
        renderChoices();
        renderOrder();
        if (restoreMoreFocus) choices.querySelector('label:last-child input')?.focus();
      }
    }
  }
}

function confirmDismantle() {
  const names = [...selected.values()].map(row => {
    const item = ascendantEquipment(row.code);
    const li = document.createElement('li');
    li.textContent = `${item.tier}단계 ${item.name} #${row.instanceId} · 조각 +${row.shardYield}개 · 강화 +${row.level} · 연마 ${row.polishAttempts}회`;
    return li;
  });
  byId('recyclingConfirmText').textContent = `장비 ${selected.size}개를 분해해 공용 장비 조각 ${format(selectedYield())}를 얻습니다. 분해하면 장비와 강화·연마 기록이 사라집니다.`;
  byId('recyclingConfirmItems').replaceChildren(...names);
  confirmDialog.showModal();
}

async function send() {
  if (submitting) return;
  if (!pending) {
    const body = {requestId: crypto.randomUUID(), accountId};
    if (mode === 'dismantle') body.items = [...selected.values()].map(({instanceId, code, level, polishRolls}) => ({instanceId, code, level, polishRolls}));
    else body.offerId = state.offer.id;
    remember({action: mode, body});
  }
  const operation = pending;
  submitting = true;
  feedback();
  renderOrder();
  try {
    const result = await request(endpoint + '/' + operation.action, {method: 'POST', body: operation.body});
    remember(null);
    lastFusion = result.output;
    feedback(result.output ? `${result.output.tier}단계 ${result.output.name} 1개를 획득했습니다.` :
      `장비 ${result.count}개 분해 완료 · 장비 조각 ${format(result.shardDelta)} 획득`);
    try { localStorage.setItem('cnine.mercenary.loadout.changed', String(Date.now())); } catch {}
    await Promise.allSettled([load(), refreshArmory()]);
  } catch (error) {
    const terminal = error.retryable === false || (error.status >= 400 && error.status < 500 && ![408, 429].includes(error.status) && !error.retryable);
    if (terminal) {
      remember(null);
      await load();
    }
    feedback(terminal ? error.message : error.message + ' 이전 작업 결과를 확인해 주세요.', true);
  } finally {
    submitting = false;
    renderOrder();
  }
}

export function openEquipmentRecycling(id, refresh) {
  if (dialog.open || submitting) return;
  if (id !== accountId) { pending = null; mode = 'dismantle'; tierSelect.value = ''; }
  lastFusion = null;
  accountId = id;
  refreshArmory = refresh;
  try { pending = JSON.parse(sessionStorage.getItem(storageKey()) || 'null') ?? pending; } catch {}
  if (pending) mode = pending.action;
  slotFilter.value = '';
  feedback(pending ? '이전 작업의 처리 결과를 확인해 주세요.' : '');
  dialog.showModal();
  void load();
}

modes.forEach(button => button.addEventListener('click', () => {
  if (mode === button.dataset.recyclingMode) return;
  mode = button.dataset.recyclingMode;
  lastFusion = null;
  feedback();
  void load();
}));
for (const select of [tierSelect, slotFilter]) select.addEventListener('change', () => { feedback(); void load({keepSelection: true}); });
choices.addEventListener('change', event => {
  const input = event.target;
  if (!state || !input.matches('input')) return;
  if (input.checked) selected.set(input.value, state.items.find(item => item.instanceId === input.value));
  else selected.delete(input.value);
  feedback();
  renderOrder();
});
more.addEventListener('click', () => void load({append: true}));
submit.addEventListener('click', event => {
  if (event.detail > 1) return;
  if (pending) void send();
  else if (readFailed) { feedback(); void load(); }
  else if (mode === 'dismantle') confirmDismantle();
  else void send();
});
byId('recyclingCancel').addEventListener('click', () => confirmDialog.close());
byId('recyclingAccept').addEventListener('click', () => { confirmDialog.close(); void send(); });
byId('recyclingClose').addEventListener('click', () => dialog.close());
dialog.addEventListener('cancel', event => { if (submitting) event.preventDefault(); });
dialog.addEventListener('close', () => { activeRead?.abort(); selected.clear(); });
