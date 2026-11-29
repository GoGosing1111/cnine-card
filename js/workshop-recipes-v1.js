/* Shared inventory-recipe presentation. The server alone spends and rolls. */
(() => {
  'use strict';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function formatAmount(value) {
    let amount;
    try { amount = BigInt(typeof value === 'number' ? Math.trunc(value) : String(value || 0)); }
    catch (_) { return '0'; }
    const sign = amount < 0n ? '-' : ''; if (amount < 0n) amount = -amount;
    for (const [unit, label] of [[10000000000000000n,'경'],[1000000000000n,'조'],[100000000n,'억'],[10000n,'만']]) {
      if (amount >= unit) { const fraction = String(amount % unit * 100n / unit).padStart(2,'0').replace(/0+$/,''); return sign + (amount / unit).toLocaleString('ko-KR') + (fraction ? '.' + fraction : '') + label; }
    }
    return sign + amount.toLocaleString('ko-KR');
  }
  const fmt = formatAmount;
  const currencyIcon = code => `<img src="/${({COIN:'assets/ui/icon-fusion-20261004/coin.webp',MASTER_STAR:'assets/ui/icon-fusion-20261004/master-star.webp',CARD_SHARD:'assets/items/mercenary-sss-card-shard-v1.png'})[code] || 'assets/items/weapon-enhancement-scroll-v1.webp'}" alt="" width="40" height="40" decoding="async">`;
  function image(value) {
    const raw = String(value || '').trim().replace(/\\/g, '/');
    if (!raw || /^(?!https?:)[a-z][a-z\d+.-]*:/i.test(raw) || raw.startsWith('//')) return '';
    let key = raw.replace(/^\/+/, '');
    try { key = decodeURIComponent(key); } catch (_) {}
    if (window.SoopketmonWorkshopThumbnails?.[key]) return '/' + window.SoopketmonWorkshopThumbnails[key];
    return /^https?:/i.test(raw) ? raw : '/' + raw.replace(/^\/+/, '').replace(/#/g, '%23');
  }
  function paymentFor(recipe, choice = 'COIN') {
    const mode = recipe.payment_mode || 'COIN_OR_MASTER_STAR';
    const type = mode === 'COIN_ONLY' ? 'COIN' : mode === 'MASTER_STAR_ONLY' ? 'MASTER_STAR' : ['BOTH','COIN_AND_CARD_SHARD'].includes(mode) ? mode : choice === 'MASTER_STAR' ? choice : 'COIN';
    return {type, coin: ['COIN','BOTH','COIN_AND_CARD_SHARD'].includes(type) ? Number(recipe.coin_cost || 0) : 0,
      stars: ['MASTER_STAR','BOTH'].includes(type) ? Number(recipe.master_star_cost || 0) : 0,
      shards: type === 'COIN_AND_CARD_SHARD' ? Number(recipe.card_shard_cost || 0) : 0};
  }
  function equipmentInputs(policy) {
    const ids=Array.isArray(policy?.inputEquipmentIds)?policy.inputEquipmentIds:[policy?.inputEquipmentId];
    return ids.map(Number).filter(id=>Number.isSafeInteger(id)&&id>0).map(id=>{
      const item=policy?.inputOptions?.find(row=>Number(row.id)===id);
      return item||{id,name:policy?.inputName||'대상 장비',image:policy?.inputImage};
    });
  }
  function requirements(recipe, state, choice, attempts = 1) {
    const cost = paymentFor(recipe, choice), rows = [];
    if (recipe.evolutionInput) {
      const input = recipe.evolutionInput, card = state.evolutionCraft?.inputs?.[input.code];
      rows.push({code:input.code + ':main',name:input.level+'레벨 '+input.name,image:input.image,owned:card?.level===input.level?1:0,required:1},
        {code:input.code + ':duplicate',name:'1레벨 '+input.name+' 중복카드',image:input.image,owned:card?.duplicates||0,required:1});
    }
    if (recipe.category === 'ITEM_SYNTHESIS' && recipe.output_type === 'EQUIPMENT') {
      const policy = recipe.equipmentCraft, choices=equipmentInputs(policy);
      rows.push({code:'EQUIPMENT', name:'+' + Number(policy?.requiredLevel??10) + ' ' + (choices.map(row=>row.name).join(' 또는 ') || '대상 장비'), image:policy?.inputImage,
        owned:(state.equipmentCraft?.instances || []).filter(row => choices.some(item=>item.id===Number(row.equipmentId)) && Number(row.level??10) === Number(policy?.requiredLevel??10)).length, required:1});
    }
    for (const material of recipe.materials || []) {
      const code = material.item_code, item = state.inventory?.[code] || {};
      rows.push({code, name:material.item_name || item.name || code, image:material.image_url || item.image_url,
        owned:Number(item.quantity || 0), required:Number(material.quantity || 0)});
    }
    const add = (code, name, owned, required) => {
      const existing = rows.find(row => row.code === code);
      if (existing) existing.required += required;
      else if (required > 0) rows.push({code, name, owned:Number(owned || 0), required});
    };
    add('COIN', '코인', state.wallet?.coin, cost.coin);
    add('MASTER_STAR', '마스터의 별', state.wallet?.masterStars, cost.stars);
    add('CARD_SHARD', '카드 조각', state.wallet?.cardShards, cost.shards);
    return rows.map(row => ({...row, required:row.required * attempts, missing:Math.max(0, row.required * attempts - row.owned)}));
  }
  function describe(recipe, state, choice, attempts = 1) {
    const rows = requirements(recipe, state, choice, attempts), unit = paymentFor(recipe, choice);
    return {cost:{type:unit.type, coin:unit.coin * attempts, stars:unit.stars * attempts, shards:unit.shards * attempts}, rows, ready:!recipe.craftLocked && !recipe.owned && rows.every(row => Number.isSafeInteger(row.required) && row.missing === 0),
      shortage:recipe.craftLocked ? recipe.lockReason||'제작 잠금' : recipe.owned ? '이미 보유한 차량' : rows.filter(row => row.missing).map(row => `${row.name} ${fmt(row.missing)}개 부족`).join(' · ')};
  }
  function costRows(rows) {
    return rows.map(row => `<article class="ws22-cost ${row.missing ? 'short' : 'ready'}">${row.image ? `<img src="${esc(image(row.image))}" alt="" width="40" height="40" loading="lazy" decoding="async">` : `<i class="ws22-currency" aria-hidden="true">${currencyIcon(row.code)}</i>`}<div><b>${esc(row.name)}</b><span title="${esc(row.owned)}">보유 ${fmt(row.owned)}</span></div><strong title="${esc(row.required)}"><span>필요 ${fmt(row.required)}</span><small>${row.missing ? `${fmt(row.missing)} 부족` : '충족'}</small></strong></article>`).join('');
  }
  function matches(recipe, query) {
    const normalize = value => String(value || '').normalize('NFKC').toLowerCase().replace(/\s+/g, '');
    return normalize([recipe.name, recipe.output_name, recipe.output_rarity, recipe.code, ...(recipe.materials || []).map(row => row.item_name || row.item_code)].join(' ')).includes(normalize(query));
  }
  window.WorkshopRecipes = Object.freeze({equipmentInputs,paymentFor, requirements, describe, costRows, matches, image, formatAmount});
})();
