import {SEORYEONG_CODE,SEORYEONG_ART,SEORYEONG_SKILLS} from '../shared/mercenary-seoryeong-v1.mjs';
import {AWAKENED_PRIME_CODE,AWAKENED_PRIME_ART,AWAKENED_PRIME_SKILLS} from '../shared/mercenary-awakened-prime-v1.mjs';
import {JOKSIN_CODE,JOKSIN_ART,JOKSIN_SKILLS} from '../shared/mercenary-joksin-v1.mjs';
import {ODIN_CODE,ODIN_ART,ODIN_SKILLS} from '../shared/mercenary-odin-v1.mjs';
import {SERKA_CODE,SERKA_ART,SERKA_SKILLS} from '../shared/mercenary-serka-v1.mjs';
import {SAINT_CODE,SAINT_ART,SAINT_SKILLS} from '../shared/mercenary-lightning-saint-v1.mjs?v=20261126-hatsu';
import {RYUJIN_CODE,RYUJIN_COMBAT,RYUJIN_ART} from '../shared/mercenary-ryujin-v1.mjs';
import {SHIRANUI_MIN_ACCOUNT_LEVEL} from '../shared/mercenary-shiranui-v1.mjs';
import {ZERO_ART} from '../shared/mercenary-zero-v1.mjs';
import {ASTRA_CODE,ASTRA_ART,ASTRA_SKILLS} from '../shared/mercenary-astra-v1.mjs';
import {BLUE_GEAR} from '../shared/mercenary-blue-gear-v1.mjs';
import {JIN_JOKRO_CODE,JIN_JOKRO_COMBAT,JIN_JOKRO_ART} from '../shared/mercenary-jin-jokro-v1.mjs';
import {HELIOS_KING_CODE,HELIOS_KING_COMBAT,HELIOS_KING_ART} from '../shared/mercenary-helios-king-v1.mjs';
import {HAKUYA_CODE,HAKUYA_COMBAT,HAKUYA_ART} from '../shared/mercenary-hakuya-v1.mjs';
import {HEUKMU_CODE,HEUKMU_ART,HEUKMU_COMBAT} from '../shared/mercenary-heukmu-v1.mjs';
import {KAMISHIRO_CODE,KAMISHIRO_ART,KAMISHIRO_COMBAT} from '../shared/mercenary-kamishiro-v1.mjs';
import {CARDGU_CODE,CARDGU_ART,CARDGU_COMBAT} from '../shared/mercenary-cardgu-v1.mjs';
import {REVAN_CODE,REVAN_COMBAT,REVAN_ART} from '../shared/mercenary-revan-v1.mjs';
import {BLOODMOON_COMBAT} from '../shared/mercenary-bloodmoon-combat-v1.mjs?balance=20261027-v2';
import {BLACKCROWN_CODEX_DETAILS} from '../shared/mercenary-blackcrown-codex-v2.mjs';
import {BLACKCROWN_SERVER_LIMIT} from '../shared/mercenary-blackcrown-catalog-v1.mjs?codex=20261027-live-v1';
import {AWAKENED_OMEGA_CODE,AWAKENED_OMEGA_SKILLS,AWAKENED_OMEGA_COMBAT} from '../shared/mercenary-awakened-omega-v1.mjs';
import {RAZAK_CODE,RAZAK_COMBAT,RAZAK_SKILLS} from '../shared/mercenary-razak-v1.mjs?v=20261025-bloodmoon-expansion-v1';
import {NAMSUDAENG_CODE,NAMSUDAENG_SKILLS} from '../shared/mercenary-bloodmoon-namsudaeng-v1.mjs';
import {EUNSEOL_CODE,EUNSEOL_COMBAT,EUNSEOL_AREA_SKILL} from '../shared/mercenary-eunseol-v1.mjs';
import {CRYVERN_CODE} from '../shared/mercenary-cryvern-v1.mjs';
import {BLOODMOON_CODES,BLOODMOON_SERVER_LIMIT,BLOODMOON_BASE_POWER} from '../shared/mercenary-bloodmoon-catalog-v1.mjs';
import {AZANT_CODE} from '../shared/mercenary-azant-v1.mjs';
import {JOKRO_PACK_SERVER_LIMIT} from '../shared/mercenary-jokro-v1.mjs?jokroPower=20261025-v3&codexStock=20261023-halloween-stock-v1';
export const RANKS=['C','B','A','S','SS','SSS'];
export const POSITIONS={FRONT:'전열',MIDDLE:'중열',REAR:'후열'};
export const FRAME='/assets/ui/card-frames/mercenary-contract-frame-premium-v2.png';
export const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function asset(path){if(typeof path!=='string'||!/^assets\/ui\/(?:project-v\/[A-Za-z0-9_./-]+\.(?:png|webp|jpg|jpeg)|packs\/(?:black-crown-20261027-v1\/v-95[0-5]|blue-gear-live-v1\/(?:hiheeya|bongsoon|diim|sudaeng|joeun|V-976|V-967))-(?:320|640)\.webp)$/.test(path)||path.split('/').includes('..'))throw Error('용병 리소스 경로를 확인하세요.');return '/'+path;}
export const thumb=code=>`/assets/ui/project-v/mercenaries/codex-v1/${code.toLowerCase()}-art-320.webp`;
export function validateCatalog(data,{forDisplay=false}={}){
  if(data?.version!=='mercenary-codex-2098'||!Number.isSafeInteger(data.revision)||!Array.isArray(data.cards)||!data.cards.length||new Set(data.cards.map(c=>c.code)).size!==data.cards.length)throw Error('용병 정보 형식을 확인하세요.');
  for(const c of data.cards){const titleDeferred=c.edition==='LIMITED'&&c.titleStatus==='DEFERRED_BY_USER';if(!/^V-\d{3}$/.test(c.code)||!c.name||((c.code===CRYVERN_CODE||titleDeferred)?c.title!=='':c.code===AZANT_CODE?typeof c.title!=='string':!c.title)||(!POSITIONS[c.position]&&!(c.artOnly===true&&c.position===null))||!data.roles?.[c.role]||(c.rank!==null&&!RANKS.includes(c.rank))||!Array.isArray(c.skills))throw Error('용병 설정을 확인하세요.');asset(c.sourceArt);if(c.thumbnailArt)asset(c.thumbnailArt);if(c.displayArt)asset(c.displayArt);if(c.battleSprite)asset(c.battleSprite);
    if(c.code===ASTRA_CODE&&(c.name!==ASTRA_ART.name||c.rank!=='SSS'||c.edition!=='STANDARD'||c.basePower!==1250000||c.acquisition!=='BLUE_GEAR_PACK'||c.stockPolicy!=='UNLIMITED'||!c.deploymentEnabled||c.skills.length!==3||c.skills.some((x,i)=>x.id!==ASTRA_SKILLS[i].id)))throw Error('아스트라의 전투력·기술·블루기어팩 획득을 확인하세요.');
    if(c.code===RAZAK_CODE&&(c.name!=='라자크'||c.rank!=='SSS'||c.edition!=='STANDARD'||c.basePower!==RAZAK_COMBAT.basePower||c.acquisition!=='BLOODMOON_PACK'||c.acquisitionEnabled!==false||c.packAcquisitionEnabled!==true||c.skills.length!==3||c.skills.some((s,i)=>s.id!==RAZAK_SKILLS[i].id)))throw Error('라자크의 승인 등급·전투력·블러드문팩 전용 획득을 확인하세요.');
    if(c.edition==='LIMITED'){
      const hasPackLimit=Number.isSafeInteger(c.serverLimit)&&c.serverLimit>=0;
      const blue=BLUE_GEAR[c.code],blueReady=Boolean(blue)&&c.season==='BLUE_GEAR'&&c.rank==='SS'&&c.basePower===blue.basePower&&c.deploymentEnabled===true&&c.acquisition==='BLUE_GEAR_PACK'&&hasPackLimit&&c.skills.length===2&&c.skills.every((skill,i)=>skill.id===blue.skills[i].id&&skill.visualMode===blue.skills[i].visualMode);
      if(blue&&!blueReady)throw Error('블루기어의 전투력·기술·발행 한도를 확인하세요.');
      const blueLegend=['V-976',HAKUYA_CODE,SAINT_CODE,SERKA_CODE].includes(c.code)&&c.releaseStatus==='BATTLE_RELEASED'&&c.acquisition==='BLUE_GEAR_PACK'&&c.packAcquisitionEnabled===true&&hasPackLimit;
      const blackcrown=BLACKCROWN_CODEX_DETAILS[c.code];
      const blackcrownReady=Boolean(blackcrown)&&c.season==='BLACKCROWN'&&c.rank==='SS'&&c.artOnly===false&&c.releaseStatus==='BATTLE_RELEASED'&&c.acquisition==='BLACKCROWN_PACK'&&c.acquisitionEnabled===true&&c.packAcquisitionEnabled===true&&c.deploymentEnabled===true&&c.serverLimit===BLACKCROWN_SERVER_LIMIT&&c.basePower===356400&&c.battleSprite===blackcrown.battleSprite&&c.skills.length===2&&c.skills.every((s,i)=>s.id===blackcrown.skills[i].id&&s.ready===true&&s.codexOnly===false&&JSON.stringify(s.balance)===JSON.stringify(blackcrown.skills[i].balance))&&c.battlePresentation?.facing==='RIGHT_TOWARD_ENEMY'&&c.battlePresentation?.motionSpeed===2;
      if((blackcrown||c.season==='BLACKCROWN')&&!blackcrownReady)throw Error('블랙크라운 도감의 스킬·전투 준비 상태를 확인하세요.');
      const awakenedOmegaReady=c.code===AWAKENED_OMEGA_CODE&&c.name==='각성 오메가'&&c.rank==='SSS'&&c.basePower===AWAKENED_OMEGA_COMBAT.basePower&&c.releaseStatus==='CRAFT_ONLY_RELEASED'&&c.acquisition==='CRAFT_ONLY'&&c.artOnly===false&&c.deploymentEnabled===true&&c.acquisitionEnabled===true&&c.craftAcquisitionEnabled===true&&c.packAcquisitionEnabled===false&&c.skills.length===4&&c.skills.every((s,i)=>s.id===AWAKENED_OMEGA_SKILLS[i].id&&s.ready===true);
      if(c.code===AWAKENED_OMEGA_CODE&&!awakenedOmegaReady)throw Error('각성 오메가의 등급·전투력·제작 전용 획득을 확인하세요.');
      const namsudaengReady=c.code===NAMSUDAENG_CODE&&c.season==='BLOODMOON'&&c.rank==='SS'&&c.artOnly===false&&c.releaseStatus==='BATTLE_RELEASED_PACK_PENDING'&&c.acquisition==='BLOODMOON_PACK'&&c.acquisitionEnabled===false&&c.packAcquisitionEnabled===true&&c.deploymentEnabled===true&&c.packOpeningEnabled===false&&c.serverLimit===BLOODMOON_SERVER_LIMIT&&c.basePower===356400&&c.skills.length===3&&c.skills.every((s,i)=>s.id===NAMSUDAENG_SKILLS[i].id&&s.ready===true);
      const bloodmoonReady=Object.hasOwn(BLOODMOON_COMBAT,c.code)&&c.season==='BLOODMOON'&&c.rank==='SS'&&c.artOnly===false&&c.releaseStatus==='BATTLE_RELEASED_PACK_PENDING'&&c.acquisition==='BLOODMOON_PACK'&&c.acquisitionEnabled===false&&c.packAcquisitionEnabled===true&&c.deploymentEnabled===true&&c.packOpeningEnabled===false&&c.serverLimit===BLOODMOON_SERVER_LIMIT&&c.basePower===BLOODMOON_BASE_POWER&&c.skills.length===1&&c.skills[0].ready===true&&c.skills[0].id===BLOODMOON_COMBAT[c.code].skill.id;
      if(bloodmoonReady&&(!c.battleSpriteViewport||['x','y','width','height','imageWidth','imageHeight'].some(k=>!Number.isFinite(c.battleSpriteViewport[k])||c.battleSpriteViewport[k]<0)||['width','height','imageWidth','imageHeight'].some(k=>c.battleSpriteViewport[k]===0)))throw Error('블러드문 전신 표시 영역을 확인하세요.');
      const battleReady=c.releaseStatus==='OWNER_PACK_CONTROLLED'&&(c.season==='HALLOWEEN'||c.code==='V-989'||c.code==='V-979')&&c.deploymentEnabled===true&&Number.isSafeInteger(c.basePower)&&c.basePower>0&&c.skills.length>0;
      const jokroReady=c.code==='V-979'&&battleReady&&c.artOnly===false&&c.packAcquisitionEnabled===true&&c.exclusiveGrant===false&&c.excludedFromLimitedCount===false&&c.serverLimit===JOKRO_PACK_SERVER_LIMIT&&c.skills.length===1;
      const leonelReady=c.code==='V-978'&&c.releaseStatus==='BATTLE_RELEASED_ACQUISITION_LOCKED'&&c.artOnly===false&&c.acquisition==='LOCKED'&&c.deploymentEnabled===true&&Number.isSafeInteger(c.basePower)&&c.basePower>=2300000&&c.skills.length===1;
      const shiranuiReady=c.code==='V-987'&&c.releaseStatus==='RANK_REWARD_RELEASED'&&c.acquisition==='ACCOUNT_RANK_REWARD'&&c.minimumAccountLevel===SHIRANUI_MIN_ACCOUNT_LEVEL&&c.artOnly===false&&c.acquisitionEnabled===true&&c.packAcquisitionEnabled===false&&c.deploymentEnabled===true&&Number.isSafeInteger(c.basePower)&&c.basePower>0&&c.skills.length===1;
      const workshopAcquisition=c.packAcquisitionEnabled===false&&(
        (c.acquisition==='LOCKED'&&c.releaseStatus==='BATTLE_RELEASED_ACQUISITION_LOCKED'&&c.acquisitionEnabled===false&&c.craftAcquisitionEnabled===false)||
        (c.acquisition==='CRAFT_ONLY'&&c.releaseStatus==='CRAFT_ONLY_RELEASED'&&typeof c.craftAcquisitionEnabled==='boolean'&&c.acquisitionEnabled===c.craftAcquisitionEnabled));
      const jinJokroReady=c.code===JIN_JOKRO_CODE&&c.name==='진 족로'&&c.rank==='SSS'&&workshopAcquisition&&c.artOnly===false&&c.deploymentEnabled===true&&c.basePower===JIN_JOKRO_COMBAT.basePower&&c.skills.length===6&&c.skills.every((skill,i)=>skill.id===JIN_JOKRO_ART.skills[i].id&&skill.ready===true&&JSON.stringify(skill.balance)===JSON.stringify(JIN_JOKRO_ART.skills[i].balance));
      const serkaReady=c.code===SERKA_CODE&&c.name===SERKA_ART.name&&c.title===''&&c.position===SERKA_ART.position&&c.role===SERKA_ART.role&&c.rank===SERKA_ART.rank&&c.edition===SERKA_ART.edition&&
        c.basePower===SERKA_ART.basePower&&c.deploymentEnabled===true&&c.acquisitionEnabled===false&&c.craftAcquisitionEnabled===false&&c.artOnly===false&&
        (blueLegend||(c.acquisition==='LOCKED'&&c.packAcquisitionEnabled===false&&c.releaseStatus===SERKA_ART.releaseStatus))&&
        c.skills.length===SERKA_SKILLS.length&&c.skills.every((skill,i)=>skill.id===SERKA_SKILLS[i].id&&skill.ready===true);
      if(c.code===SERKA_CODE&&!serkaReady)throw Error(`${SERKA_ART.name}의 등급·전투력·스킬 정보를 확인하세요.`);
      const seoryeongReady=c.code===SEORYEONG_CODE&&c.name===SEORYEONG_ART.name&&c.rank===SEORYEONG_ART.rank&&c.edition===SEORYEONG_ART.edition&&
        c.basePower===SEORYEONG_ART.basePower&&c.deploymentEnabled===true&&c.artOnly===false&&c.releaseStatus===SEORYEONG_ART.releaseStatus&&
        c.acquisition==='LOCKED'&&c.acquisitionEnabled===false&&c.packAcquisitionEnabled===false&&c.craftAcquisitionEnabled===false&&
        c.skills.length===SEORYEONG_SKILLS.length&&c.skills.every((s,i)=>s.ready&&s.id===SEORYEONG_SKILLS[i].id&&s.balance?.damageRatio===SEORYEONG_SKILLS[i].balance.damageRatio);
      if(c.code===SEORYEONG_CODE&&!seoryeongReady)throw Error('서령의 전투력과 스킬 정보를 확인하세요.');
      const awakenedPrimeReady=c.code===AWAKENED_PRIME_CODE&&c.name===AWAKENED_PRIME_ART.name&&c.rank===AWAKENED_PRIME_ART.rank&&c.edition===AWAKENED_PRIME_ART.edition&&
        c.basePower===AWAKENED_PRIME_ART.basePower&&c.deploymentEnabled===true&&c.artOnly===false&&c.releaseStatus===AWAKENED_PRIME_ART.releaseStatus&&
        c.acquisition==='LOCKED'&&c.acquisitionEnabled===false&&c.packAcquisitionEnabled===false&&c.craftAcquisitionEnabled===false&&
        c.skills.length===AWAKENED_PRIME_SKILLS.length&&c.skills.every((s,i)=>s.ready&&s.id===AWAKENED_PRIME_SKILLS[i].id&&s.balance?.damageRatio===AWAKENED_PRIME_SKILLS[i].balance.damageRatio);
      if(c.code===AWAKENED_PRIME_CODE&&!awakenedPrimeReady)throw Error('각성 프라임의 전투력과 스킬 정보를 확인하세요.');
      const joksinReady=c.code===JOKSIN_CODE&&c.name===JOKSIN_ART.name&&c.rank===JOKSIN_ART.rank&&c.edition===JOKSIN_ART.edition&&
        c.basePower===JOKSIN_ART.basePower&&c.deploymentEnabled===true&&c.artOnly===false&&c.releaseStatus===JOKSIN_ART.releaseStatus&&
        c.acquisition==='LOCKED'&&c.acquisitionEnabled===false&&c.packAcquisitionEnabled===false&&c.craftAcquisitionEnabled===false&&
        c.skills.length===JOKSIN_SKILLS.length&&c.skills.every((s,i)=>s.ready&&s.id===JOKSIN_SKILLS[i].id&&s.balance?.damageRatio===JOKSIN_SKILLS[i].balance.damageRatio);
      if(c.code===JOKSIN_CODE&&!joksinReady)throw Error('족신의 전투력과 스킬 정보를 확인하세요.');
      const odinReady=c.code===ODIN_CODE&&c.name===ODIN_ART.name&&c.rank===ODIN_ART.rank&&c.edition===ODIN_ART.edition&&
        c.basePower===ODIN_ART.basePower&&c.deploymentEnabled===true&&c.acquisition==='LOCKED'&&c.acquisitionEnabled===false&&
        c.packAcquisitionEnabled===false&&c.craftAcquisitionEnabled===false&&c.artOnly===false&&c.releaseStatus===ODIN_ART.releaseStatus&&
        c.skills.length===ODIN_SKILLS.length&&c.skills.every((skill,i)=>skill.id===ODIN_SKILLS[i].id&&skill.ready===true);
      if(c.code===ODIN_CODE&&!odinReady)throw Error(`${ODIN_ART.name}의 등급·전투력·스킬 정보를 확인하세요.`);
      const saintReady=c.code===SAINT_CODE&&c.name===SAINT_ART.name&&c.rank===SAINT_ART.rank&&c.edition===SAINT_ART.edition&&
        c.basePower===SAINT_ART.basePower&&c.deploymentEnabled===true&&c.acquisitionEnabled===false&&c.craftAcquisitionEnabled===false&&c.artOnly===false&&
        (blueLegend||(c.acquisition==='LOCKED'&&c.packAcquisitionEnabled===false&&c.releaseStatus===SAINT_ART.releaseStatus))&&
        c.skills.length===SAINT_SKILLS.length&&c.skills.every((skill,i)=>skill.id===SAINT_SKILLS[i].id&&skill.ready===true);
      if(c.code===SAINT_CODE&&!saintReady)throw Error(`${SAINT_ART.name}의 등급·전투력·스킬 정보를 확인하세요.`);
      const ryujinReady=c.code===RYUJIN_CODE&&c.name==='류진'&&c.rank==='SSS'&&workshopAcquisition&&c.artOnly===false&&c.deploymentEnabled===true&&c.basePower===RYUJIN_COMBAT.basePower&&c.skills.length===6&&c.skills.every((skill,i)=>skill.id===RYUJIN_ART.skills[i].id&&skill.ready===true&&JSON.stringify(skill.balance)===JSON.stringify(RYUJIN_ART.skills[i].balance));
      const heliosKingReady=c.code===HELIOS_KING_CODE&&c.name==='헬리오스 킹'&&c.rank==='SSS'&&workshopAcquisition&&c.artOnly===false&&c.deploymentEnabled===true&&c.basePower===HELIOS_KING_COMBAT.basePower&&c.skills.length===4&&c.skills.every((skill,i)=>skill.id===HELIOS_KING_ART.skills[i].id&&skill.ready===true&&JSON.stringify(skill.balance)===JSON.stringify(HELIOS_KING_ART.skills[i].balance));
      if(c.code===RYUJIN_CODE&&!ryujinReady)throw Error('류진의 전투력·스킬·제작 정보를 확인하세요.');
      if(c.code===JIN_JOKRO_CODE&&!jinJokroReady)throw Error('진 족로의 승인 전투력·스킬·획득 잠금을 확인하세요.');
      if(c.code===HELIOS_KING_CODE&&!heliosKingReady)throw Error('헬리오스 킹의 승인 전투력·스킬·획득 잠금을 확인하세요.');
      const hakuyaReady=c.code===HAKUYA_CODE&&c.name==='하쿠야 신'&&c.rank==='SSS'&&(blueLegend||(c.releaseStatus===HAKUYA_ART.releaseStatus&&c.acquisition==='LOCKED'&&c.packAcquisitionEnabled===false))&&c.artOnly===false&&c.deploymentEnabled===true&&c.basePower===HAKUYA_COMBAT.basePower&&c.acquisitionEnabled===false&&c.craftAcquisitionEnabled===false&&c.skills.length===4&&c.skills.every((skill,i)=>skill.id===HAKUYA_ART.skills[i].id&&skill.ready===true&&JSON.stringify(skill.balance)===JSON.stringify(HAKUYA_ART.skills[i].balance));
      if(c.code===HAKUYA_CODE&&!hakuyaReady)throw Error('하쿠야 신의 승인 전투력·스킬·획득 잠금을 확인하세요.');
      const revanReady=c.code===REVAN_CODE&&c.name==='레반'&&c.rank==='SSS'&&c.releaseStatus==='BATTLE_RELEASED_PACK_PENDING'&&c.artOnly===false&&c.acquisition==='BLACKCROWN_PACK'&&c.serverLimit===5&&c.stockPolicy==='PACK_ONLY'&&c.deploymentEnabled===true&&c.basePower===REVAN_COMBAT.basePower&&c.acquisitionEnabled===false&&c.packAcquisitionEnabled===true&&c.craftAcquisitionEnabled===false&&c.skills.length===4&&c.skills.every((skill,i)=>skill.id===REVAN_ART.skills[i].id&&skill.ready===true&&JSON.stringify(skill.balance)===JSON.stringify(REVAN_ART.skills[i].balance));
      if(c.code===REVAN_CODE&&!revanReady)throw Error('레반의 승인 전투력·스킬·획득 잠금을 확인하세요.');
      const eunseolReady=c.code===EUNSEOL_CODE&&c.releaseStatus==='BATTLE_RELEASED_ACQUISITION_LOCKED'&&c.artOnly===false&&c.acquisition==='LOCKED'&&c.deploymentEnabled===true&&c.basePower===EUNSEOL_COMBAT.basePower&&c.acquisitionEnabled===false&&c.packAcquisitionEnabled===false&&c.skills.length===1&&c.skills[0].id===EUNSEOL_AREA_SKILL.id;
      const heukmuReady=c.code===HEUKMU_CODE&&c.name===HEUKMU_ART.name&&c.rank==='SSS'&&workshopAcquisition&&c.artOnly===false&&c.deploymentEnabled===true&&c.basePower===HEUKMU_COMBAT.basePower&&c.skills.length===4&&c.skills.every((s,i)=>s.id===HEUKMU_ART.skills[i].id&&s.ready===true&&JSON.stringify(s.balance)===JSON.stringify(HEUKMU_ART.skills[i].balance));
      if(c.code===HEUKMU_CODE&&!heukmuReady)throw Error('흑무의 전투력·스킬·획득 잠금을 확인하세요.');
      const kamishiroReady=c.code===KAMISHIRO_CODE&&c.name===KAMISHIRO_ART.name&&c.rank==='SSS'&&c.releaseStatus==='BATTLE_RELEASED_ACQUISITION_LOCKED'&&c.artOnly===false&&c.acquisition==='LOCKED'&&c.deploymentEnabled===true&&c.basePower===KAMISHIRO_COMBAT.basePower&&c.acquisitionEnabled===false&&c.packAcquisitionEnabled===false&&c.craftAcquisitionEnabled===false&&c.skills.length===5&&c.skills.every((s,i)=>s.id===KAMISHIRO_ART.skills[i].id&&s.ready===true&&JSON.stringify(s.balance)===JSON.stringify(KAMISHIRO_ART.skills[i].balance));
      if(c.code===KAMISHIRO_CODE&&!kamishiroReady)throw Error('카미시로의 전투력·스킬·획득 잠금을 확인하세요.');
      const cardguReady=c.code===CARDGU_CODE&&c.name===CARDGU_ART.name&&c.rank==='SSS'&&c.releaseStatus==='BATTLE_RELEASED_PACK_PENDING'&&c.artOnly===false&&c.acquisition==='BLACKCROWN_PACK'&&c.serverLimit===5&&c.stockPolicy==='PACK_ONLY'&&c.deploymentEnabled===true&&c.basePower===CARDGU_COMBAT.basePower&&c.acquisitionEnabled===false&&c.packAcquisitionEnabled===true&&c.skills.length===4&&c.skills.every((s,i)=>s.id===CARDGU_ART.skills[i].id&&s.ready===true);
      if(c.code===CARDGU_CODE&&!cardguReady)throw Error('카드구의 전투력·스킬·획득 상태를 확인하세요.');
      const generalJokReady=c.code==='V-974'&&c.releaseStatus==='BATTLE_RELEASED_ACQUISITION_LOCKED'&&c.artOnly===false&&c.acquisition==='LOCKED'&&c.deploymentEnabled===true&&c.basePower===2700000&&c.packAcquisitionEnabled===false&&c.skills.length===8;
      const primeReady=c.code==='V-975'&&c.releaseStatus==='BATTLE_RELEASED_ACQUISITION_LOCKED'&&c.artOnly===false&&c.acquisition==='LOCKED'&&c.deploymentEnabled===true&&c.basePower===3000000&&c.packAcquisitionEnabled===false&&c.skills.length===7;
      const zeroReady=c.code==='V-976'&&(blueLegend||(c.releaseStatus==='BATTLE_RELEASED_ACQUISITION_LOCKED'&&c.acquisition==='LOCKED'&&c.packAcquisitionEnabled===false))&&c.artOnly===false&&c.deploymentEnabled===true&&c.basePower===3000000&&c.skills.length===ZERO_ART.skills.length&&c.skills.every((skill,i)=>skill.id===ZERO_ART.skills[i].id);
      if(!seoryeongReady&&!awakenedPrimeReady&&!joksinReady&&!odinReady&&!serkaReady&&!saintReady&&!ryujinReady&&!blueReady&&!jinJokroReady&&!heliosKingReady&&!hakuyaReady&&!heukmuReady&&!kamishiroReady&&!cardguReady&&!blackcrownReady&&!awakenedOmegaReady&&!namsudaengReady&&!revanReady&&!eunseolReady&&!generalJokReady&&!bloodmoonReady&&!jokroReady&&!primeReady&&!zeroReady&&!leonelReady&&!shiranuiReady&&(c.artOnly!==true||(!battleReady&&(c.basePower!==null||c.skills.length||c.releaseStatus!=='LIMITED_PREVIEW'))||c.acquisitionEnabled!==false||typeof c.deploymentEnabled!=='boolean'))throw Error('리미티드 획득 정보는 조회만 가능합니다.');
      if(c.acquisitionEnabled!==false&&!blueReady&&!blackcrownReady&&!shiranuiReady&&!awakenedOmegaReady&&!jinJokroReady&&!heliosKingReady&&!heukmuReady&&!ryujinReady)throw Error('리미티드 획득은 잠금 상태입니다.');
      asset(c.frame);if(!c.artWindow||['left','top','width','height'].some(k=>!Number.isFinite(c.artWindow[k])||c.artWindow[k]<0||c.artWindow[k]>100))throw Error('리미티드 프레임 배치를 확인하세요.');
    }else if(c.artOnly===true&&(c.basePower!==null||c.battleSprite!==null||c.skills.length||c.releaseStatus!=='ART_RELEASED'))throw Error('원화 공개 용병의 전투 정보는 아직 제공되지 않습니다.');
    const deployed=c.deployedCombat;
    if(deployed&&(!['V-996','V-999','V-988'].includes(c.code)||c.deploymentEnabled!==true||!Number.isSafeInteger(deployed.basePower)||deployed.basePower<=0||deployed.skills?.length!==1||deployed.skills[0]?.id!=='MS-'+c.code.slice(2)))throw Error('편성 전투 정보를 확인하세요.');
    for(const s of [...c.skills,...(deployed?.skills||[])])if(!/^MS-\d{3,4}$/.test(s.id)||!s.name||!s.balance||typeof s.ready!=='boolean')throw Error('스킬 설정을 확인하세요.');
  }
  return forDisplay?{...data,cards:data.cards.map(c=>c.deployedCombat?{...c,basePower:c.deployedCombat.basePower,skills:c.deployedCombat.skills}:c)}:data;
}
const normalize=value=>String(value||'').normalize('NFC').toLocaleLowerCase('ko').replace(/[\s_-]/g,'');
const initials=value=>[...value].map(c=>{const n=c.charCodeAt(0)-0xac00;return n>=0&&n<11172?'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'[Math.floor(n/588)]:c;}).join('');
export function filterCatalog(cards,filters,favorites){const query=normalize(filters.q);return cards.filter(c=>{
  const haystack=normalize([c.name,c.title,c.code,...c.skills.map(s=>s.name)].join(' '));
  return (!query||haystack.includes(query)||initials(haystack).includes(query))&&(!filters.position||filters.position===c.position)&&(!filters.rank||filters.rank===c.rank)&&(!filters.saved||favorites.has(c.code));
}).sort((a,b)=>filters.sort==='newest'?b.code.localeCompare(a.code):filters.sort==='name'?a.name.localeCompare(b.name,'ko'):filters.sort==='power'?(b.basePower||0)-(a.basePower||0)||a.code.localeCompare(b.code):a.code.localeCompare(b.code));}
