import {MERCENARY_UNIQUE_TIER1_BOX, mercenaryEquipmentBox} from '../shared/mercenary-unique-box-v1.mjs?v=20261201-genesis';

export function openMercenaryEquipmentBox({host, userId, token, apiRequest, ownedQuantity, refresh, onClose, itemCode = MERCENARY_UNIQUE_TIER1_BOX.code}) {
  if (!host?.isConnected || host.querySelector('.unique-gear-box')) return;
  const box = mercenaryEquipmentBox(itemCode);
  if (!box) throw Error('장비 상자를 확인해 주세요.');
  const session = token();
  if (!userId || !session) throw Error('로그인 후 상자를 열 수 있습니다.');
  const key = `cnine:${box.key}:${userId}:pending`;
  const pending = localStorage.getItem(key);
  const odds = (1 / box.equipment.length).toLocaleString('ko-KR', {style:'percent', maximumFractionDigits:2});
  const dialog = document.createElement('dialog');
  dialog.className = 'iv25-dialog cn-command-ui unique-gear-box';
  dialog.setAttribute('aria-labelledby', 'unique-gear-box-title');
  dialog.innerHTML = `<div class="cn-ui-panel"><header class="iv25-dialog-head"><h2 id="unique-gear-box-title">${box.name}</h2>
    <button type="button" data-box-close aria-label="닫기">×</button></header>
    <div class="gear-box-body"><section data-box-content>
      <img class="gear-box-art" src="/${box.image}" alt="">
      <p>${box.family} 장비 ${box.equipment.length}종 중 <strong>1개</strong> 획득 · 각 ${odds}</p>
      <ul class="gear-box-pool">${box.equipment.map(piece =>
        `<li><img src="${piece.image}" alt=""><span>${piece.name.replace(box.family + ' ', '')}</span></li>`).join('')}</ul>
      <small>보유 ${Number(ownedQuantity).toLocaleString('ko-KR')}개 · 획득 장비는 경매 등록 불가</small>
    </section><p class="gear-box-status" role="status" aria-live="polite"></p>
    <button type="button" class="cn-ui-button primary" data-box-open>${pending ? '이전 개봉 결과 확인' : '상자 1개 열기'}</button></div></div>`;
  const button = dialog.querySelector('[data-box-open]');
  const closeButton = dialog.querySelector('[data-box-close]');
  const status = dialog.querySelector('[role="status"]');
  let busy = false, finished = false;
  closeButton.onclick = () => dialog.close();
  dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
  dialog.addEventListener('close', () => { dialog.remove(); onClose(); }, {once:true});
  button.disabled = !pending && ownedQuantity < 1;
  button.onclick = async () => {
    if (finished) return dialog.close();
    if (busy) return;
    if (token() !== session) return dialog.close();
    busy = true;
    button.disabled = closeButton.disabled = true;
    dialog.classList.add('is-opening');
    status.textContent = '개봉 결과를 확인하고 있습니다…';
    let requestId;
    try {
      requestId = localStorage.getItem(key) || crypto.randomUUID();
      localStorage.setItem(key, requestId);
      const result = await apiRequest('inventory/use', {
        method:'POST', body:JSON.stringify({itemCode:box.code, count:1, requestId})
      });
      if (!dialog.isConnected || token() !== session) return;
      const piece = box.equipment.find(item => item.code === result.reward?.code);
      if (!piece || result.itemCode !== box.code || result.requestId !== requestId || result.reward.quantity !== 1) {
        throw Error('장비 지급 기록을 다시 확인해 주세요.');
      }
      dialog.querySelector('[data-box-content]').innerHTML = `<div class="gear-box-reveal">
        <img src="/${box.openImage}" alt=""><img class="gear-box-prize" src="${piece.image}" alt=""></div>
        <h3>${piece.name} 획득</h3><p>${box.family} · ${box.tierLabel} · 강화 +0</p>`;
      status.textContent = result.replayed ? '이전에 개봉한 상자의 결과입니다.' : '용병 장비함에 1개 지급되었습니다.';
      button.textContent = '확인';
      finished = true;
    } catch (error) {
      if (!dialog.isConnected || token() !== session) return;
      status.textContent = error.message || '개봉 결과를 확인하지 못했습니다.';
      finished = ['MERCENARY_BOX_EMPTY', 'JOINT_OPERATION_SUPERSEDED', 'JOINT_REQUEST_CONFLICT', 'JOINT_REQUEST_ID'].includes(error.code);
      button.textContent = finished ? '닫기' : '같은 개봉 결과 다시 확인';
    } finally {
      busy = false;
      dialog.classList.remove('is-opening');
      button.disabled = closeButton.disabled = false;
      if (finished) {
        if (localStorage.getItem(key) === requestId) localStorage.removeItem(key);
        if (token() === session) void refresh();
      }
      if (dialog.open) button.focus();
    }
  };
  host.append(dialog);
  dialog.showModal();
  button.focus();
}

export {openMercenaryEquipmentBox as openMercenaryUniqueBox};
