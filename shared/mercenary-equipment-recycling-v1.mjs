import {ASCENDANT_EQUIPMENT_SETS} from './mercenary-ascendant-equipment-v1.mjs';

export const RECYCLING_ART = '/assets/ui/mercenary-equipment/recycling/';
export const EQUIPMENT_SHARD = Object.freeze({
  code: 'MERC_EQUIPMENT_SHARD',
  name: '장비 조각',
  image: RECYCLING_ART + 'shard.webp',
});
export const SHARDS_PER_FUSION = 10;
export const MAX_DISMANTLE_ITEMS = 20;
// One basis point is 0.01% of the full ten-tier pool.
const fusionBasisPoints = [2513, 2010, 1508, 1206, 1005, 704, 502, 301, 201, 50];

export const RECYCLING_TIERS = Object.freeze(ASCENDANT_EQUIPMENT_SETS.map(set => Object.freeze({
  tier: set.tier,
  name: set.name,
  setId: set.setId,
  shardYield: set.tier,
  fusionWeight: fusionBasisPoints[set.tier - 1],
})));
