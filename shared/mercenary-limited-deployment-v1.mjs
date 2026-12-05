import {SEORYEONG_CODE,seoryeongDeploymentSnapshot} from './mercenary-seoryeong-v1.mjs';
import {AWAKENED_PRIME_CODE,awakenedPrimeDeploymentSnapshot} from './mercenary-awakened-prime-v1.mjs';
import {JOKSIN_CODE,joksinDeploymentSnapshot} from './mercenary-joksin-v1.mjs';
import {ODIN_CODE,odinDeploymentSnapshot} from './mercenary-odin-v1.mjs';
import {SERKA_CODE,serkaDeploymentSnapshot} from './mercenary-serka-v1.mjs';
import {SAINT_CODE,saintDeploymentSnapshot} from './mercenary-lightning-saint-v1.mjs';
import {RYUJIN_CODE,ryujinDeploymentSnapshot} from './mercenary-ryujin-v1.mjs';
import {ASTRA_CODE,astraDeploymentSnapshot} from './mercenary-astra-v1.mjs';
import {BLUE_GEAR_MERCENARIES} from './mercenary-blue-gear-catalog-v1.mjs';
import {blueGearProfile,blueGearDeploymentSnapshot} from './mercenary-blue-gear-v1.mjs';
import {JIN_JOKRO_CODE,jinJokroDeploymentSnapshot} from './mercenary-jin-jokro-v1.mjs';
import {HELIOS_KING_CODE,heliosKingDeploymentSnapshot} from './mercenary-helios-king-v1.mjs';
import {HAKUYA_CODE,hakuyaDeploymentSnapshot} from './mercenary-hakuya-v1.mjs';
import {HEUKMU_CODE,heukmuDeploymentSnapshot} from './mercenary-heukmu-v1.mjs';
import {KAMISHIRO_CODE,kamishiroDeploymentSnapshot} from './mercenary-kamishiro-v1.mjs';
import {CARDGU_CODE,cardguDeploymentSnapshot} from './mercenary-cardgu-v1.mjs';
import {REVAN_CODE,revanDeploymentSnapshot} from './mercenary-revan-v1.mjs';
import {BLACKCROWN_MERCENARIES} from './mercenary-blackcrown-catalog-v1.mjs';
import {BLACKCROWN_COMBAT,BLACKCROWN_COMBAT_VERSION} from './mercenary-blackcrown-combat-v1.mjs';
import {AWAKENED_OMEGA_CODE,awakenedOmegaDeploymentSnapshot} from './mercenary-awakened-omega-v1.mjs';
import {BLOODMOON_MERCENARIES} from './mercenary-bloodmoon-catalog-v1.mjs';
import {BLOODMOON_COMBAT,BLOODMOON_COMBAT_VERSION} from './mercenary-bloodmoon-combat-v1.mjs';
import {RAZAK_CODE,razakDeploymentSnapshot} from './mercenary-razak-v1.mjs';
import {NAMSUDAENG_CODE,namsudaengDeploymentSnapshot} from './mercenary-bloodmoon-namsudaeng-v1.mjs';
import {EUNSEOL_CODE,eunseolDeploymentSnapshot} from './mercenary-eunseol-v1.mjs';
import {GENERAL_JOK_CODE,generalJokDeploymentSnapshot} from './mercenary-general-jok-v1.mjs';
import {PRIME_CODE,primeDeploymentSnapshot} from './mercenary-prime-requiem-v1.mjs';
import {ZERO_CODE,zeroDeploymentSnapshot} from './mercenary-zero-v1.mjs';
import {LEONEL_CODE,leonelDeploymentSnapshot} from './mercenary-leonel-v1.mjs';
import {BATHORY_CODE,bathoryDeploymentSnapshot} from './mercenary-bathory-v1.mjs';
import {JOKRO_CODE,jokroDeploymentSnapshot} from './mercenary-jokro-v1.mjs';
import {HALLOWEEN_MERCENARIES} from './mercenary-halloween-catalog-v1.mjs';
import {HALLOWEEN_COMBAT,HALLOWEEN_COMBAT_VERSION} from './mercenary-halloween-combat-v1.mjs';
import {SHIRANUI_CODE,shiranuiDeploymentSnapshot} from './mercenary-shiranui-v1.mjs';
import {LIMITED_MERCENARIES} from './mercenary-limited-catalog-v1.mjs';
import {SS_LIMITED_COMBAT,SS_LIMITED_BALANCE_VERSION} from './mercenary-ss-limited-v1.mjs';
import {VALTER_CODE,VALTER_COMBAT,VALTER_AREA_SKILL} from './mercenary-valter-v1.mjs';
import {HELIOS_CODE,HELIOS_COMBAT,HELIOS_AREA_SKILL} from './mercenary-helios-v1.mjs';

import {JINMU_CODE,jinmuDeploymentSnapshot} from './mercenary-jinmu-v1.mjs';
import {KAIRON_CODE,kaironDeploymentSnapshot} from './mercenary-kairon-v1.mjs';

// User release: 2026-10-09. Ownership is still checked by the account service.
// Artwork provenance, acquisition and pack release remain separate contracts.
export const LIMITED_DEPLOYMENT_VERSION='20261012-helios-deployment-v1';
export function limitedDeploymentSnapshot(code){
 if(blueGearProfile(code))return {...BLUE_GEAR_MERCENARIES.find(c=>c.code===code),...blueGearDeploymentSnapshot(code)};
 if(Object.hasOwn(BLACKCROWN_COMBAT,code)){
  const art=BLACKCROWN_MERCENARIES.find(c=>c.code===code),profile=BLACKCROWN_COMBAT[code];
  return {...art,actorKind:'MERCENARY',level:1,statMode:'RANK_FIXED',position:profile.position,role:profile.role,attackStyle:profile.attackStyle,
   skills:structuredClone(art.skills),pendingSkillIds:[],blackcrownPolicyVersion:BLACKCROWN_COMBAT_VERSION,deploymentVersion:BLACKCROWN_COMBAT_VERSION};
 }
 if(Object.hasOwn(BLOODMOON_COMBAT,code)){
  const art=BLOODMOON_MERCENARIES.find(c=>c.code===code),profile=BLOODMOON_COMBAT[code];
  return {...art,actorKind:'MERCENARY',level:1,statMode:'RANK_FIXED',position:profile.position,role:profile.role,attackStyle:profile.attackStyle,
   skills:structuredClone(art.skills),pendingSkillIds:[],bloodmoonPolicyVersion:BLOODMOON_COMBAT_VERSION,deploymentVersion:BLOODMOON_COMBAT_VERSION};
 }
 if(code===AWAKENED_OMEGA_CODE)return awakenedOmegaDeploymentSnapshot();
 if(code===ASTRA_CODE)return astraDeploymentSnapshot();
 if(code===RAZAK_CODE)return razakDeploymentSnapshot();
 if(code===NAMSUDAENG_CODE)return namsudaengDeploymentSnapshot();
 if(code===JIN_JOKRO_CODE)return jinJokroDeploymentSnapshot();
 if(code===SEORYEONG_CODE)return seoryeongDeploymentSnapshot();
 if(code===AWAKENED_PRIME_CODE)return awakenedPrimeDeploymentSnapshot();
 if(code===JOKSIN_CODE)return joksinDeploymentSnapshot();
 if(code===ODIN_CODE)return odinDeploymentSnapshot();
 if(code===SERKA_CODE)return serkaDeploymentSnapshot();
 if(code===SAINT_CODE)return saintDeploymentSnapshot();
 if(code===RYUJIN_CODE)return ryujinDeploymentSnapshot();
 if(code===HELIOS_KING_CODE)return heliosKingDeploymentSnapshot();
 if(code===HAKUYA_CODE)return hakuyaDeploymentSnapshot();
 if(code===REVAN_CODE)return revanDeploymentSnapshot();
 if(code===EUNSEOL_CODE)return eunseolDeploymentSnapshot();
 if(code===CARDGU_CODE)return cardguDeploymentSnapshot();
 if(code===KAMISHIRO_CODE)return kamishiroDeploymentSnapshot();
 if(code===HEUKMU_CODE)return heukmuDeploymentSnapshot();
 if(code===GENERAL_JOK_CODE)return generalJokDeploymentSnapshot();
 if(code===PRIME_CODE)return primeDeploymentSnapshot();
 if(code===ZERO_CODE)return zeroDeploymentSnapshot();
 if(code===BATHORY_CODE)return bathoryDeploymentSnapshot();
 if(code===LEONEL_CODE)return leonelDeploymentSnapshot();
 if(code===JOKRO_CODE)return jokroDeploymentSnapshot();
 if(code===SHIRANUI_CODE)return shiranuiDeploymentSnapshot();
 if(code===KAIRON_CODE)return kaironDeploymentSnapshot();
 if(code===JINMU_CODE)return jinmuDeploymentSnapshot();
 const art=[...LIMITED_MERCENARIES,...HALLOWEEN_MERCENARIES].find(c=>c.code===code);if(!art)return null;
 const profile=SS_LIMITED_COMBAT[code]||HALLOWEEN_COMBAT[code],valter=code===VALTER_CODE,helios=code===HELIOS_CODE;
 if(!valter&&!helios&&!profile)return null;
 return {code,name:art.name,title:art.title,rank:art.rank,edition:'LIMITED',actorKind:'MERCENARY',
  sourceArt:art.sourceArt,battleSprite:art.battleSprite,level:1,statMode:'RANK_FIXED',
  basePower:helios?HELIOS_COMBAT.basePower:valter?VALTER_COMBAT.basePower:profile.basePower,
  position:valter||helios?'FRONT':profile.position,role:valter||helios?'VANGUARD':profile.role,
  attackStyle:valter||helios?'MELEE':profile.attackStyle,
  skills:[structuredClone(helios?HELIOS_AREA_SKILL:profile?profile.skill:VALTER_AREA_SKILL)],pendingSkillIds:[],
  ...(helios?{heliosPolicyVersion:HELIOS_COMBAT.version}:valter?{valterPolicyVersion:VALTER_COMBAT.version}:{ssLimitedPolicyVersion:SS_LIMITED_BALANCE_VERSION,...(HALLOWEEN_COMBAT[code]?{halloweenPolicyVersion:HALLOWEEN_COMBAT_VERSION}:{})}),
  deploymentEnabled:true,deploymentVersion:LIMITED_DEPLOYMENT_VERSION};
}
