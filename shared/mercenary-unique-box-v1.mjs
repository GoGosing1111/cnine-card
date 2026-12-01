import {UNIQUE_MERCENARY_EQUIPMENT} from './mercenary-unique-equipment-v1.mjs';

const equipment = Object.freeze(UNIQUE_MERCENARY_EQUIPMENT.filter(item => item.tier === 1));

export const MERCENARY_UNIQUE_TIER1_BOX = Object.freeze({
  code: 'MERCENARY_UNIQUE_TIER1_BOX',
  name: '용병 유니크 1단계 장비 상자',
  image: 'assets/items/mercenary-unique-tier1-box-v1.webp',
  openImage: 'assets/items/mercenary-unique-tier1-box-open-v1.webp',
  description: `새벽별 세트의 유니크 1단계 용병 장비 ${equipment.length}종 중 1개를 동일한 확률로 획득합니다.`,
  equipment
});
