const artRoot = 'assets/items/awakening-material-pack-v1';

export const AWAKENING_MATERIAL_PACK = Object.freeze({
  code: 'AWAKENING_MATERIAL_PACK',
  name: '각성 재료 팩',
  subtitle: 'AWAKENING MATERIAL PACK',
  description: '족로, 천룡검황 진무, 헬리오스 중 원하는 용병 카드 1장을 선택해 획득합니다.',
  category: 'SUPPLY_BOX',
  rarity: 'LIMITED',
  image: `/${artRoot}/pack.webp`
});

// These are the original mercenaries consumed by the evolution recipes.
export const AWAKENING_MATERIAL_CHOICES = Object.freeze([
  {code: 'V-979', name: '족로', image: `/${artRoot}/jokro.webp`},
  {code: 'V-989', name: '천룡검황 진무', image: `/${artRoot}/jinmu.webp`},
  {code: 'V-999', name: '헬리오스', image: `/${artRoot}/helios.webp`}
].map(Object.freeze));
