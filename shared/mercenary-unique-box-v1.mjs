import {UNIQUE_MERCENARY_EQUIPMENT} from './mercenary-unique-equipment-v1.mjs';
import {ASCENDANT_EQUIPMENT, ascendantSet} from './mercenary-ascendant-equipment-v1.mjs';

const equipment = Object.freeze(UNIQUE_MERCENARY_EQUIPMENT.filter(item => item.tier === 1));

export const MERCENARY_UNIQUE_TIER1_BOX = Object.freeze({
  code: 'MERCENARY_UNIQUE_TIER1_BOX',
  name: '용병 유니크 1단계 장비 상자',
  key: 'mercenary-unique-tier1-box',
  family: equipment[0].family,
  tierLabel: equipment[0].tierLabel,
  rarity: 'UNIQUE',
  sortOrder: 61,
  image: 'assets/items/mercenary-unique-tier1-box-v1.webp',
  openImage: 'assets/items/mercenary-unique-tier1-box-open-v1.webp',
  description: `새벽별 세트의 유니크 1단계 용병 장비 ${equipment.length}종 중 1개를 동일한 확률로 획득합니다.`,
  equipment
});

const genesisSet = ascendantSet('MERC_ASC_10');
const genesisEquipment = Object.freeze(ASCENDANT_EQUIPMENT.filter(item => item.setId === genesisSet.setId));

export const MERCENARY_GENESIS_TIER10_BOX = Object.freeze({
  code: 'MERCENARY_GENESIS_TIER10_BOX',
  name: '용병 10단계 창세 장비 상자',
  key: 'mercenary-genesis-tier10-box',
  family: genesisSet.name,
  tierLabel: `${genesisSet.tier}단계`,
  rarity: genesisEquipment[0].rarity,
  sortOrder: 62,
  image: 'assets/items/mercenary-genesis-tier10-box-v1.webp',
  openImage: 'assets/items/mercenary-genesis-tier10-box-open-v1.webp',
  description: `${genesisSet.name} 세트의 10단계 용병 장비 ${genesisEquipment.length}종 중 1개를 동일한 확률로 획득합니다. 획득한 장비는 경매장에 등록할 수 없습니다.`,
  equipment: genesisEquipment
});

export const MERCENARY_GENESIS_TIER10_CHOICE_BOX = Object.freeze({
  code: 'MERCENARY_GENESIS_TIER10_CHOICE_BOX',
  name: '유니크 10단계 창세 장비 선택상자',
  family: genesisSet.name,
  category: 'SUPPLY_BOX',
  rarity: 'UNIQUE',
  sortOrder: 63,
  image: 'assets/items/mercenary-genesis-tier10-choice-box-v1.webp',
  description: '창세의 왕관 무기·상의·하의·신발·장신구 중 원하는 한 부위를 선택해 강화 +0 장비 1개를 받습니다. 획득한 장비는 경매장에 등록할 수 없습니다.',
  equipment: genesisEquipment,
  requiresChoice: true
});

export const MERCENARY_EQUIPMENT_BOXES = Object.freeze([
  MERCENARY_UNIQUE_TIER1_BOX, MERCENARY_GENESIS_TIER10_BOX, MERCENARY_GENESIS_TIER10_CHOICE_BOX
]);
export const mercenaryEquipmentBox = code => MERCENARY_EQUIPMENT_BOXES.find(box => box.code === code);
