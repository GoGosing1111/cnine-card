import {SEORYEONG_CODE} from './mercenary-seoryeong-v1.mjs';
import {AWAKENED_PRIME_CODE} from './mercenary-awakened-prime-v1.mjs';
import {JOKSIN_CODE} from './mercenary-joksin-v1.mjs';
import {ODIN_CODE} from './mercenary-odin-v1.mjs';
import {SERKA_CODE} from './mercenary-serka-v1.mjs';
import {SAINT_CODE} from './mercenary-lightning-saint-v1.mjs';
import {RYUJIN_CODE} from './mercenary-ryujin-v1.mjs';
import {ASTRA_CODE} from './mercenary-astra-v1.mjs';
import {JIN_JOKRO_CODE} from './mercenary-jin-jokro-v1.mjs';
import {HELIOS_KING_CODE} from './mercenary-helios-king-v1.mjs';
import {HAKUYA_CODE} from './mercenary-hakuya-v1.mjs';
import {HEUKMU_CODE} from './mercenary-heukmu-v1.mjs';
import {KAMISHIRO_CODE} from './mercenary-kamishiro-v1.mjs';
import {CARDGU_CODE} from './mercenary-cardgu-v1.mjs';
import {REVAN_CODE} from './mercenary-revan-v1.mjs';
import {AWAKENED_OMEGA_CODE} from './mercenary-awakened-omega-v1.mjs';
import {RAZAK_CODE} from './mercenary-razak-v1.mjs';
import {EUNSEOL_CODE} from './mercenary-eunseol-v1.mjs';
import {GENERAL_JOK_CODE} from './mercenary-general-jok-v1.mjs';
import {PRIME_CODE} from './mercenary-prime-requiem-v1.mjs';
import {ZERO_CODE} from './mercenary-zero-v1.mjs';
import {LEONEL_CODE} from './mercenary-leonel-v1.mjs';
import {JOKRO_CODE} from './mercenary-jokro-v1.mjs';
import {SHIRANUI_CODE} from './mercenary-shiranui-v1.mjs';
// CMS weight zero is the single acquisition OFF setting. Missing weights keep
// their existing registration defaults; ownership and combat are independent.
import {isLimitedMercenary} from './mercenary-limited-catalog-v1.mjs';
import {KAIRON_CODE} from './mercenary-kairon-v1.mjs';
export const mercenaryAcquisitionEnabled=(code,rules)=>code!==ASTRA_CODE&&code!==JIN_JOKRO_CODE&&code!==SEORYEONG_CODE&&code!==AWAKENED_PRIME_CODE&&code!==JOKSIN_CODE&&code!==ODIN_CODE&&code!==SERKA_CODE&&code!==SAINT_CODE&&code!==RYUJIN_CODE&&code!==HELIOS_KING_CODE&&code!==HAKUYA_CODE&&code!==HEUKMU_CODE&&code!==KAMISHIRO_CODE&&code!==CARDGU_CODE&&code!==AWAKENED_OMEGA_CODE&&code!==RAZAK_CODE&&code!==REVAN_CODE&&code!==EUNSEOL_CODE&&code!==GENERAL_JOK_CODE&&code!==PRIME_CODE&&code!==ZERO_CODE&&code!==LEONEL_CODE&&code!==JOKRO_CODE&&code!==SHIRANUI_CODE&&code!==KAIRON_CODE&&!isLimitedMercenary(code)&&rules?.cardWeights?.[code]!==0;
export function assertMercenaryAcquisitionEnabled(code,rules){
 if(!mercenaryAcquisitionEnabled(code,rules))throw Object.assign(Error('현재 획득이 중지된 용병입니다.'),{code:'MERCENARY_ACQUISITION_DISABLED',status:409,terminal:true});
}
