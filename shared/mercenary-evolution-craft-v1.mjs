export const EVOLUTION_CRAFT = Object.freeze({
  opensAt: Date.parse('2026-11-30T00:00:00+09:00'),
  cooldownMs: 28 * 24 * 60 * 60 * 1000,
  successRate: 10,
  pityAfter: 10,
  level: 21,
  coinCost: 2_000_000_000_000_000,
  masterStarCost: 10_000_000_000,
  energyCode: 'ARDEN_ENERGY',
  energyQuantity: 10
});

export const EVOLUTION_RECIPES = Object.freeze([
  {recipeCode:'WORKSHOP_HEUKMU', inputCode:'V-989', inputName:'진무', code:'V-968'},
  {recipeCode:'WORKSHOP_HELIOS_KING', inputCode:'V-999', inputName:'헬리오스', code:'V-966'},
  {recipeCode:'WORKSHOP_JIN_JOKRO', inputCode:'V-979', inputName:'족로', code:'V-959'}
].map(Object.freeze));

export const evolutionRecipe = code => EVOLUTION_RECIPES.find(recipe => recipe.recipeCode === code);
export const isEvolutionOutput = code => EVOLUTION_RECIPES.some(recipe => recipe.code === code);
export const previousEvolutionStarCost = 15_000_000_000;
export const evolutionCostText = `${(EVOLUTION_CRAFT.coinCost / 1_000_000_000_000).toLocaleString('ko-KR')}조 코인, 아르덴 에너지 ${EVOLUTION_CRAFT.energyQuantity}개, 마스터의 별 ${EVOLUTION_CRAFT.masterStarCost / 100_000_000}억 개`;
export const evolutionDescription = name =>
  `11월 30일 0시(한국시간) 개방 · ${name} 21레벨 1장과 1레벨 중복카드 1장, ${evolutionCostText}. 실패 시 21레벨 용병 보존. 선택한 용병은 실패 즉시 재도전할 수 있고, 다른 용병은 선택일로부터 4주 뒤에 도전할 수 있습니다. 성공하면 세 용병 모두 성공일로부터 4주간 대기합니다. 성공률 10%, 10회 연속 실패 후 다음 제작 확정. 경매장 등록 불가.`;

export const evolutionCraftDraft = () => ({
  revision:0, isActive:false, isPublic:false, coinCost:EVOLUTION_CRAFT.coinCost,
  masterStarCost:EVOLUTION_CRAFT.masterStarCost, successRate:EVOLUTION_CRAFT.successRate,
  pityAfter:EVOLUTION_CRAFT.pityAfter,
  materials:[{itemCode:EVOLUTION_CRAFT.energyCode, quantity:EVOLUTION_CRAFT.energyQuantity}]
});
