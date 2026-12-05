import {readFileSync} from 'node:fs';
import {execFileSync,spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {mkdtemp,mkdir,link,copyFile,symlink,realpath,rm,readFile,writeFile,lstat,open} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
// Node-only build/balance commands have no browser consumers. Preserve them in
// Git while the three new ICON live modules fit the existing Pages file cap.
const iconFourNodeOnly=new Set(['raid/lich-king/build-inline.mjs','tests/dual-cooperative-balance-20261028.mjs','tools/balance-harness-v1903/battle-suit-growth-audit-20261005.mjs','tools/balance-harness-v1903/speed-reform-20260930.mjs']);
import {buildClientManifest} from './build-windows-client-manifest.mjs';
// Local grip-edit originals and prompts stay in Git. Three audited, Node-only
// Solar authoring commands free the slots for the new ready/fire textures.
const generalJokGripNodeOnly=new Set(['extract-approved-blade.mjs','inspect-assets.mjs','pack-assets.mjs'].map(name=>'preview/mercenary-limited-solar-sword-20261009-v1/'+name));
const generalJokGripAuthoringOnly=file=>generalJokGripNodeOnly.has(file)||(file.startsWith('assets/ui/project-v/mercenaries/general-jok-grip-20261025/')&&file!=='assets/ui/project-v/mercenaries/general-jok-grip-20261025/ready.png');
// Preserve originals, preview pages and fixture imports. Executable test runners
// and QA audit reports stay in Git/release checks without consuming Pages assets.
// Game/preview code has no docs/qa imports; approved assets and previews stay intact.
// Jokro reads packed atlases in both preview and live play. The 132 individual
// extraction frames remain in Git for QA; approved source sheets and atlases ship.
// Martial-law authoring originals/prompts and isolated QA stay in Git. Only
// its WebP images, manifest and runtime code consume the bounded Pages budget.
const martialAuthoringOnly=new Set(['assets/ui/martial-law-20261018/illustration-source.png','assets/ui/martial-law-20261018/ui-source.png','assets/ui/martial-law-20261018/prompts.json','tests/helpers/martial-law-fixture.mjs','docs/martial-law-20261018.md']);
// These isolated DB fixtures have no runtime or preview consumers. Keep their
// sources for regression tests without spending the last Pages asset slots.
export const isolatedQaFixtures=new Set(['admin-forge-ticket-fixture','auction-fixture-20260926','funding-gift-fixture','worm-contest-gift-fixture','supporter-pass-fixture','supporter-application-fixture','server-support-fixture','seal-star-fixture','recruitment-gift-fixture','pingdu-thanks-gift-fixture'].map(name=>'tests/helpers/'+name+'.mjs'));
isolatedQaFixtures.add('tests/fixtures/tower-expansion-20261102.json');
isolatedQaFixtures.add('tests/helpers/hideout-raid-rewards.mjs');
isolatedQaFixtures.add('tests/fixtures/pingdu-bread-v1.mjs');
isolatedQaFixtures.add('tests/fixtures/inventory-ui-v2125.mjs');
// Keep local mercenary QA inputs in Git; reserve their Pages slots for polish UI assets.
isolatedQaFixtures.add('tests/fixtures/mercenary-operating-roster-20260922.json');
isolatedQaFixtures.add('tests/fixtures/jokro-craft-three-grant-20261027.json');
// Keep the encounter test inputs in Git and use their five Pages slots for the RC display art.
for(const file of ['apocalypse-playback-20261012','cooperative-mixed-speed-20261004','limited-shard-all-plus5-20261027','pve-reform-baseline-20261008','ss-limited-unchanged-20261010']){
 isolatedQaFixtures.add('tests/fixtures/'+file+'.json');
}
// The offline rear-line balance fixture leaves a Pages slot for the wall clock sprite.
isolatedQaFixtures.add('tests/fixtures/s-rear-pve-20261010.json');
// These offline balance fixtures make room for the three live Dwaejigu pet images.
for(const name of ['apocalypse-grade-balance-20261008','blackcrown-sss-reference-20261027','ss-rear-pve-20261008']){
 isolatedQaFixtures.add('tests/fixtures/'+name+'.json');
}
// scripts/qa-* are Node/Playwright runners, not browser imports. Keep them in Git
// alongside the other unshipped runners so new game art fits the Pages file cap.
// One-off scripts/ops tools and receipts also run only from the repository;
// no game or preview imports them, and they are not desktop resources.
// Leonel V1 is rejected history. V2 uses packed atlases in combat and its forty
// composed frames in the preview gallery. Uncomposed body frames and QA remain
// in Git without consuming Pages assets.
const leonelAuthoringOnly=file=>file.startsWith('preview/mercenary-leonel-sss-limited-20261018-v1/')||['qa/','assets/body-frames/'].some(part=>file.startsWith('preview/mercenary-leonel-sss-limited-20261018-v2/'+part));
// The combined equipment-set preview replaces the local Emperor-only review.
// Keep that review and exact PNG authoring originals in Git; ship the six WebPs
// and combined browser preview within Pages' existing 20,000-file budget.
const equipmentSetAuthoringOnly=file=>file.startsWith('preview/emperor-set-v3-20261019/')||/^assets\/effects\/equipment-sets-20261019\/(?:emperor|arden)\/source\//.test(file)||['preview/equipment-sets-v3-20261019/build-fixture.mjs','preview/equipment-sets-v3-20261019/serve.mjs','scripts/build-equipment-set-fx-20261019.mjs'].includes(file);
// Ranked design/verification notes and exact art originals stay in Git; the
// runtime uses the WebPs and manifest. No game imports these authoring files.
// Duo originals, DB benchmark reports and Node-only QA entry points stay in
// Git. The live UI consumes the two WebPs; no browser imports these sources.
const duoAuthoringOnly=file=>/^assets\/ui\/ranked-duo\/random-20261020\/(?:.*-source\.png|prompts\.json|manifest\.json)$/.test(file)||/^docs\/benchmarks\/ranked-duo-[^/]+\.json$/.test(file)||/^docs\/ranked-duo-(?:start|background)-recovery-[^/]+\.json$/.test(file)||/^scripts\/(?:bench-ranked-duo(?:-weekly|-seasons)?|serve-ranked-duo-qa)\.mjs$/.test(file);
const rankedAuthoringOnly=file=>duoAuthoringOnly(file)||/^docs\/ranked-[^/]+\.md$/.test(file)||/^assets\/ui\/ranked\/series-20261019\/(?:console|frame)-source\.png$/.test(file);
// Bathory's body drawings, source prompts and packing/QA scripts stay in Git.
// Combat loads packed atlases; the codex and review use only the idle frame.
const bathoryAuthoringOnly=file=>file.startsWith('preview/mercenary-bathory-halloween-20261019-v1/')&&(
 /\/(?:qa|assets\/body|assets\/thumbs)\//.test(file)||/\/assets\/frames\/(?!idle-01\.png$)/.test(file)||
 /\/(?:build|pack-assets|components|extract-approved-blade|inspect-assets|inspect-reference|measure-balance|read-live-preflight|qa-[^/]+)\.mjs$/.test(file)||
 /\/(?:cut|rupture)-v1\.png$/.test(file)||/\.prompt\.json$/.test(file));
// Node-only build and simulation commands have no browser imports. Keep all
// their outputs and source history; do not spend the Pages file budget on CLIs.
// Historical performance audit notes stay in Git; no game or preview reads them.
const performanceAuditOnly=new Set(['PERF-AUDIT-v2044.md','CNINE-v1415-performance-report.md']);
// Historical operator balance and integration notes remain in Git. The armory
// ships one independently cached image for each of the fifteen unique items.
const mercenaryEquipmentArchive = new Set([
  'acquisition-switch-20260927', 'berkan-live-20260927', 'berkan-twin-20260927',
  'cheonga-pvp-nerf-20260918', 'cheonga-tier-20260918', 'cheonga-upper-s-20260918',
  'cryvern-live-20260924', 'cryvern-release-preparation-20260922', 'fusion-cms-20260925',
  'fusion-live-20260925', 'loading-cms-20260925', 'ranged-pvp-balance-20260917',
  'solvain-ss-balance-20260917', 'wolryeong-target-fix-20260917', 'sss-weighting-20260922'
].map(name=>'docs/mercenary-'+name+'.md'));
const nodeBuildCommand=file=>/^scripts\/(?:qa\/)?(?:build|measure)-[^/]+\.mjs$/.test(file);
// Zero uses the packed atlases directly in both live combat and its frame gallery.
// Authoring originals, prompts, rejected variants and QA remain preserved in Git.
const zeroRoot='preview/mercenary-cyan-knight-battle-20261020-v1/';
const zeroManifest=readReleaseJson(zeroRoot+'manifest.json');
const zeroRuntimeFiles=new Set(['index.html','battle.html','preview.css','preview.bundle.js','manifest.json','motion.mjs','array-motion-v4.mjs','live-approval-20261020.json','appearance-approval-20261020.json','prompt-zero-blade-wings-v1.json','zero-blade-wings-review-v1.json','assets/thumbs/idle-01.png',zeroManifest.sourceArt,zeroManifest.weapon.url,zeroManifest.appearance.url,zeroManifest.summonedWeapons.url,...Object.values(zeroManifest.motion).map(s=>s.url),...Object.values(zeroManifest.effects).map(s=>s.url),...Object.values(zeroManifest.backdropVariants).flatMap(s=>[s.url,s.effect?.url].filter(Boolean))].map(p=>zeroRoot+p));
const zeroAuthoringOnly=file=>file.startsWith(zeroRoot)&&!file.startsWith(zeroRoot+'source/')&&!zeroRuntimeFiles.has(file);
// Rank potions load only three WebPs. Keep exact PNG originals, prompts and
// provenance/implementation notes in Git without spending Pages asset slots.
const rankPotionAuthoringOnly=file=>['docs/rank-exp-potions-20261020.md','docs/rank-exp-potion-distribution-20261020.md'].includes(file)||/^assets\/items\/rank-exp-potions-20261020\/(?:.*-source\.png|prompts\.json|manifest\.json)$/.test(file);
// Concurrent releases added these audit receipts after their runtime deploys.
// They have no browser/preview imports; preserve them in Git with the QA records.
// Land's scheduler ships in its Worker bundle, not as a Pages browser asset.
const operationAuditOnly=new Set(['docs/equipment-power-20261020.md','docs/equipment-power-double-20261020.md','docs/equipment-power-double-notice-20261020.txt','docs/support-package-prediction-20261020.md','docs/support-package-20261020.md','docs/cooperative-energy-entry-20261020-release.json','docs/support-package-20261020-catalog.json','docs/support-package-20261020-release.json','docs/pingdu-owner-energy-pass-20261020.md','docs/pingdu-owner-energy-pass-20261020-release.json','workers/clan-draft/src/land-daily.js']);
// Energy implementation notes and deployment receipts have no browser imports.
// Preserve them in Git; ship the shared policy modules within the Pages limit.
for(const file of ['docs/content-energy-20261020.md','docs/content-energy-20261020-release.json','docs/content-energy-clock-fix-20261020.md','docs/content-energy-clock-fix-20261020-release.json','docs/legion-hunt-daily-energy-20261021.md'])operationAuditOnly.add(file);
for(const file of ['database/migrations/account-deletion-requests-v1.sql','scripts/ops/fulfill-account-deletion.mjs','tests/account-deletion-20261126.test.mjs'])operationAuditOnly.add(file);
// The five legacy regions load their optimized WebPs. Their original image sheets and generator manifest are authoring material.
operationAuditOnly.add('preview/legion-regions-v1/asset-manifest.json');
for(const region of ['coast','desert','theatre','viscera','sky']){
  for(const kind of ['background','equipment','monsters']){
    operationAuditOnly.add(`preview/legion-regions-v1/sources/${region}-${kind}-source-v1.png`);
  }
}
// Repository-only operation notes leave five public slots for the Citadel fighters.
for(const file of ['jokro-cooperative-dialogue-20261018','retired-tax-idle-legion-menu-20261001',
 'v3-mercenary-equipment-joint-release-20260912','emperor-equipment-cms-20260909','emperor-equipment-forge-reveal-20261004']){
 operationAuditOnly.add('docs/'+file+'.md');
}
// Faction implementation/QA notes are repository records, not game resources.
for(const file of ['docs/organization-faction-20261015.md','docs/organization-faction-ui-20261019.md'])operationAuditOnly.add(file);
// Prime authoring notes and the Superstar contention audit have no browser
// consumers. Preserve both in Git; reserve delivery slots for the new material.
for(const file of ['docs/prime-requiem-blood-skills-20261021.md','docs/superstar-pack-contention-20261006.json'])operationAuditOnly.add(file);
// Preserve the historical contention notes in Git; the live exact-coin helper uses this asset slot.
operationAuditOnly.add('docs/superstar-pack-contention-20261006.md');
// The prior core catalog audit stays in Git; its Pages slot ships the new SX core icon.
operationAuditOnly.add('docs/battle-suit-core-7-20261006.json');
// Helpers are Node-only database/simulation fixtures. Browser previews consume
// their generated JSON payloads, never the test helper modules themselves.
// Dragon Slayer uses the 512px WebP. Keep the exact PNG and prompt/hash record in Git.
const dragonSlayerAuthoringOnly=file=>/^assets\/ui\/player-card\/dragon-slayer-20261020\/(?:dragon-slayer-v1\.png|prompts\.json|manifest\.json)$/.test(file);
// Diim's incident notes and anonymous regression input have no browser imports.
// Preserve them in Git; the live client uses the shared combat modules.
const diimGrowthQaOnly=new Set(['docs/mercenary-halloween-diim-level11-review-20261020.md','docs/mercenary-diim-growth-duo-20261020.md','tests/fixtures/mercenary-diim-growth-20261020.json']);
const primeRoot='preview/prime-requiem-blood-skills-20261021-v1/';
const primeManifest=readReleaseJson(primeRoot+'manifest.json');
const primeRuntimeFiles=new Set(['index.html','preview.css','battle-skin.css','battle-preview.bundle.js','manifest.json','live-approval-20261021.json','prompts-idle-v7.json','prompts-showcase-v3.json','prime-requiem-idle-v7.webm','prime-requiem-showcase-v3.webm','prime-requiem-five-skills.webm',primeManifest.sourceArt.path,primeManifest.approvedOriginal.path,primeManifest.battleSprite.path,...Object.values(primeManifest.sheets).map(s=>s.path)].map(p=>primeRoot+p));
const primeAuthoringOnly=file=>file.startsWith(primeRoot)&&!file.startsWith(primeRoot+'source/')&&!primeRuntimeFiles.has(file)&&!/^assets\/(?:icon-[^/]+\.png|ui-blood-forged-frame\.png|blood-sanctum\.png)$/.test(file.slice(primeRoot.length));
// Manual grant receipts have no browser imports. Keep their source history in
// Git and reserve the limited Pages asset slots for live artwork and runtimes.
const grantAuditOnly=file=>/^docs\/[^/]+-grant-\d{8}\.(?:md|json)$/.test(file);
// Organization UI authoring originals and operations notes stay in Git; only the WebP is runtime.
const organizationAuthoringOnly=file=>/^assets\/ui\/organization\/hunts-20261023\/(?:.*-source\.png|prompts\.json|manifest\.json)$/.test(file)||/^assets\/ui\/organization\/command-20261021\/(?:seoul-source\.png|prompt\.json|manifest\.json)$/.test(file)||/^docs\/organization-[^/]+\.md$/.test(file);
// Seal Battle consumes six WebPs and the two browser previews plus their fixture.
// Exact PNGs, prompts, hashes and QA stay in Git; no browser imports those files.
const sealPreviewRoot='preview/seal-battle-rework-20261021/';
// Six Node-only art/renderer regression runners have no browser imports.
// Preserve them in Git and use their Pages slots for the three new orb sprites
// and their matching PNG fallbacks; never remove the legacy artwork itself.
export const sealOrbQaOnly=new Set(['project-v-v3-target-reselection-v1','project-v-v3-session-reset-v1','project-v-v3-public-preview-v1','project-v-v3-production-routing-v1','project-v-superstar-sd-assets-v1','project-v-prestige-sd-assets-v1'].map(name=>'tests/'+name+'.mjs'));
// The Tower preview loads app.bundle.js. Keep its unbundled authoring source and
// implementation notes in Git; the linked limit-push design document still ships.
const towerAuthoringOnly=new Set(['docs/cow-tower-live-on-2092-20260913.md','docs/infinite-tower-v3-economy-draft-20260911.md','docs/pve-combat-only-2094-20260913.md','preview/infinite-tower-v3-v1/README.md','preview/infinite-tower-v3-v1/source/app.mjs']);
// The four legacy Node regression runners and bundled dragon source remain in
// Git/builds. Browsers load the bundles and four dragon assets, never these files.
const sealAuthoringOnly=file=>['docs/seal-battle-rework-20261021.md','assets/ui/seal-battle/ritual-20261021/manifest.json','preview/project-v-v3/source/battle/SealDragonPlayback.js','tests/seal-v3-crystal-orb-v1778.mjs','tests/project-v-v3-live-payload-v1.mjs','tests/project-v-tier-battle-art-adapter-v1.mjs','tests/project-v-zenith-sd-assets-v1.mjs'].includes(file)||(file.startsWith(sealPreviewRoot)&&!['index.html','admin.html','fixture.js'].includes(file.slice(sealPreviewRoot.length)));
// These eight Node-only regression runners have no browser consumers. Preserve
// them in Git/npm checks; the disguise feature uses their Pages asset slots.
export const cityDisguiseQaOnly=new Set(['admin-scrapyard-ticket-grant-v1697','avatar-v1863','burning-command-v1871','coin-prediction-history-v1813','draw-receipt-retention-v1723','equipment-vehicle-100-draw-v1724','faker-flat-power-v1720','live-operations-v1868'].map(name=>'tests/'+name+'.mjs'));
// Tower replacement art uses sixteen slots. These Node-only regression runners
// have no game/preview imports; retain them in Git and keep every legacy sprite.
export const towerMonsterQaOnly=new Set(["project-v-approved-mercenary-cards-v1","project-v-v3-effect-layer-v1","project-v-v3-combat-fx-v1","project-v-v3-battlefields-v1","project-v-monster-krieg-escanor-v1","project-v-mercenary-system-v1","project-v-v3-entry-return-v1","battle-v2-speed-time-limit","battle-action-lock-retry-v1","deck-rules-api-contract-v1","followup-haste-retaliation-guard-v1724","feature-lazy-load-v1728","fast-entry-v1703","high-grade-static-frame-v1885","scrapyard-pve-unique-monsters-v1698","auction-hunt-responsive-v1592"].map(name=>'tests/'+name+'.mjs'));
// Prime's archived entry investigation stays in Git; its Pages slot holds the new live FX.
// Sig Hunter ships three WebPs and its UI/policy modules. Exact generated PNGs,
// prompts and hash records stay in Git. Six Node-only tests have no browser imports.
export const sigHunterQaOnly=new Set(['black-miracle-probability-notice-v1','clan-v3-v1820','clan-war-review-v1','idle-dungeon-daily-cap-v1732','mobile-pve-ranked-energy-v1870','navigation-contract-v1'].map(name=>'tests/'+name+'.mjs'));
// Pumpkin pets ship their exact approved PNGs. Keep their approval metadata and
// these two Node-only loopback QA runners in Git without using Pages asset slots.
const pumpkinPetAuthoringOnly=new Set(['tests/qa-core-reward-v2-live.mjs','tests/serve-core-rewards-qa.mjs','assets/ui/pets/pumpkin-duo-20261022/approval-20261022.json']);
// Bloodmoon codex ships exact approved originals, corrected idle sprites and
// display derivatives. Keep its local review/authoring files and these Node-only
// test runners in Git, outside the bounded Pages artifact.
export const bloodmoonNodeQaOnly=new Set(["tests/navigation-deck-ui-v1880.mjs","tests/owner-user-grant-admin-log-visibility-v1806.mjs","tests/playdk-daily-quest-v1804.mjs","tests/playdk-secondary-verification-v1780.mjs","tests/postgres-route-smoke.mjs","tests/pve-nightmare-progression-v1696.mjs","tests/pve-nightmare-v1692.mjs","tests/pve-support-power-boss-ultimate-v1726.mjs","tests/pvp-survivor-equipment-v1777.mjs","tests/pwa-performance-v1727.mjs","tests/qa-master-star-mine.mjs","tests/qa-seal-master-star-20260925.mjs","tests/qa-supporter-blue-beast-titles-20261003.mjs","tests/ranked-deck-renewal-v1905.mjs","tests/restricted-admin-permissions-v1734.mjs","tests/scrapyard-daily-counter-v1882.mjs","tests/scrapyard-independent-drops-v1722.mjs","tests/scrapyard-public-v1720.mjs","tests/scrapyard-responsive-entry-v1699.mjs","tests/serve-chicken-event-v1.mjs","tests/serve-core-raid-abandon-qa.mjs","tests/serve-golden-axe-v1.mjs","tests/serve-icon-fusion-qa.mjs","tests/serve-mercenary-fusion-qa.mjs","tests/storage-retention-v1739.mjs","tests/superstar-grade-v1851.mjs","tests/territory-100-attack-inventory-reward-v1916.mjs","tests/territory-attack-dedup-v1823.mjs","tests/territory-coin-sync-v1995.mjs","tests/territory-command-table-repair-v1823.mjs"]);
// Browser scenes load built bundles and art. These audited Node-only build/QA
// commands stay in Git and local previews; excluding them preserves the asset cap.
export const previewNodeAuthoringOnly=new Set(JSON.parse(readFileSync(new URL('./preview-node-authoring-only-20261023.json',import.meta.url),'utf8')));
// Pumpkin choice UI loads three WebPs. Exact sources, prompts and hashes stay in Git.
const pumpkinChoiceAuthoringOnly=file=>file==='docs/pumpkin-pet-choice-20261023.md'||(file.startsWith('assets/items/pumpkin-pet-choice-20261023/')&&!['ticket.webp','panel.webp','button.webp'].includes(file.split('/').at(-1)));
// Trophy UI loads three WebPs. Exact PNG originals, prompts and hash records
// remain in Git; only this new authoring directory is excluded from Pages.
const trophyAuthoringOnly=file=>/^assets\/ui\/player-card\/(?:renewal-20261101|milestones-20261023|cnine-vip-20261118|nox-20261121|nox-hell-20261204)\/(?:[^/]+\.png|prompts\.json|manifest\.json)$/.test(file);
// Three historical Node filesystem validators have no browser consumers.
// Retain the exact scripts in Git; their slots hold the three trophy WebPs.
export const trophyNodeQaOnly=new Set(['scripts/validate-v1676.mjs','scripts/validate-v1677.mjs','scripts/validate-v1680.mjs']);
// Audited Node-only commands and tests stay in Git and release checks. None is
// imported by the game; excluding them provides slots for codex display images.
export const codexLoadingNodeOnly=new Set(JSON.parse(readFileSync(new URL('./node-command-authoring-only-20261024.json',import.meta.url),'utf8')));
// Exact Node-only authoring commands remain in Git. The approved NamSuDaeng
// textures use their Pages slots; all original images and browser previews stay.
export const namsudaengNodeOnly=new Set(JSON.parse(readFileSync(new URL('./namsudaeng-node-authoring-only-20261024.json',import.meta.url),'utf8')));
// Growth guide uses the WebP and /ui/growth-guide runtime. Preserve its exact
// source/provenance and the replaced tutorial's unused scripts/styles in Git.
// The legacy index and redirect bridge still ship for existing bookmarks.
const growthGuideAuthoringOnly=new Set(['assets/ui/growth-guide-20261024/guide-plate-source.png','assets/ui/growth-guide-20261024/manifest.json','preview/lobby-clarity-v1/tutorial/app.js','preview/lobby-clarity-v1/tutorial/style.css']);
// ICON enhancement source PNGs and prompts stay in Git; WebPs ship to the game.
// Daengsoryong ships the exact approved PNG. Prompts, approval provenance and
// authoring records stay in Git and do not occupy Pages asset slots.
const daengsoryongAuthoringOnly=file=>file.startsWith('preview/pet-daengsoryong-20261024-v1/')||file==='assets/ui/pets/daengsoryong-20261024/approval-20261024.json';
// Pet equipment implementation notes have no browser imports. Preserve the
// document in Git and use its Pages delivery slot for Heukgu's approved PNG.
operationAuditOnly.add('docs/pet-equipment-gugugaga-20261002.md');
// The user's transparent correction replaces delivery of the white-background
// original; retain that exact original in Git as provenance.
operationAuditOnly.add('assets/ui/pets/heukgu-20261025/pet-heukgu-approved.png');
// Keep the previous transparent portrait available to battles already in progress.
// An implementation note remains in Git instead of taking the new portrait's Pages slot.
operationAuditOnly.add('docs/pet-live-magnet-20261006.md');
// Keep this historical pet UI implementation note in Git, making room for
// Pepegu's exact uploaded PNG within the existing Pages asset count limit.
operationAuditOnly.add('docs/pet-equipment-ui-meta-20261002.md');
// Keep the historical protection-grant QA note in Git; its Pages slot ships the new scroll icon.
operationAuditOnly.add('docs/eumju-player-forge-protection-check-20261002.md');
// Title art provenance stays in Git. The game reads the finished WebPs only;
// these two authoring records leave room for the new chat-squad plaque on Pages.
operationAuditOnly.add('assets/ui/titles/administration-command-prompt-v2.json');
operationAuditOnly.add('assets/ui/titles/administration-command-v2.json');
// Keep the JVM-only client test in the repository and use its Pages slot for the champions' title emblem.
operationAuditOnly.add('tests/android-native/ClientCoreTest.java');
// The forge CMS QA fixture stays in Git. The illustrated champions nameplate ships on Pages.
operationAuditOnly.add('tests/fixtures/equipment-forge-cms-20260922.json');
// CLI-only PostgreSQL loading/verification commands stay in Git. Browsers never
// import these Python files; their two Pages slots hold the faction standings UI.
const postgresCommandOnly=new Set(['scripts/postgres-load.py','scripts/postgres-verify.py']);
// Raid implementation/audit Markdown and exact Blackwing authoring PNGs stay in Git.
// The live game uses the four packed atlases, idle WebP and dedicated UI WebPs.
export const raidAuditOnly=new Set(["docs/core-raid-abandon-defeat-20260922.md", "docs/core-raid-choice-rewards-20260925.md", "docs/core-raid-coin-cap-20260923.md", "docs/core-raid-entry-balance-20260924.md", "docs/core-raid-mechanics-mobile-v2085.md", "docs/core-raid-mobile-entry-recovery-20261015.md", "docs/core-raid-random-two-v2086.md", "docs/core-raid-reward-v2-release-20260925.md", "docs/core-raid-weekly-return-v2112-20260914.md", "docs/lich-raid-beginner-guide-20261001.md", "docs/lich-raid-cooperative-20261002.md", "docs/lich-raid-feedback-20261003.md", "docs/lich-raid-inline-entry-20260929.md", "docs/lich-raid-live-test-20260928.md", "docs/lich-raid-loadout-timing-20261001.md", "docs/lich-raid-lobby-redesign-20261001.md", "docs/madara-raid-fullscreen-20261013.md", "docs/madara-raid-live-20261011.md", "docs/madara-raid-lobby-presentation-20261011.md", "docs/madara-raid-preparation-20261011.md", "docs/madara-raid-role-decisions-20261011.md", "docs/raid-mystic-clear-bonus-v2067.md", "docs/raid-population-balance-20260922.md", "docs/raid-reward-client-state-20261011.md", "docs/raid-weekly-reset-tickets-20261017.md", "docs/verified-lich-tickets-raid-weekly-reset-20261008.md", "docs/weekly-raid-boss-overhaul-v2140.md", "docs/world-raid-combat-renewal-20261008.md", "docs/world-raid-original-ip-display-20261017.md"]);
// Internal integration/effect/release standards remain in Git and local QA.
// Their four delivery slots now carry the battlefield module and three props.
const blackwingFieldAuthoringOnly=new Set(["docs/core-protocol-raid-v3-integration-standard.md","docs/project-v-skill-effects-standard.md","docs/scoped-release-policy-20260923.md","docs/project-v-motion-effects-production-standard-20260927.md"]);
// The V3.5 production instructions added since the last game release are local
// authoring records. Preserve them in Git without publishing four unused assets.
for(const file of ['docs/project-v35-battle-production-standard.md','docs/v35-jin-jokro-pilot-20261101.md','.agents/skills/cnine-v35-battle-production/SKILL.md','.agents/skills/cnine-v35-battle-production/agents/openai.yaml'])blackwingFieldAuthoringOnly.add(file);
const blackwingAuthoringOnly=file=>blackwingFieldAuthoringOnly.has(file)||file.startsWith('assets/raids/blackwing-20261024/originals/')||file==='assets/raids/blackwing-20261024/prompts.json';
// Exact local Node authoring commands remain in Git; their delivery slots hold Razak's approved assets.
export const razakNodeOnly=new Set(JSON.parse(readFileSync(new URL('./razak-node-authoring-only-20261024.json',import.meta.url),'utf8')));
// Keep exact authoring sources in Git; the released Omega uses packed atlases.
export const awakenedOmegaNodeOnly=new Set(JSON.parse(readFileSync(new URL('./awakened-omega-node-authoring-only-20261024.json',import.meta.url),'utf8')));
const awakenedOmegaAuthoringOnly=file=>awakenedOmegaNodeOnly.has(file)||file==='scripts/awakened-omega-node-authoring-only-20261024.json'||file.startsWith('assets/ui/project-v/mercenaries/awakened-omega-20261024/originals/')||['assets/ui/project-v/mercenaries/awakened-omega-20261024/approval-20261024.json','assets/ui/project-v/mercenaries/awakened-omega-20261024/manifest.json','preview/project-v-v3/source/battle/AwakenedOmegaCombatPlayback.js'].includes(file)||file.startsWith('preview/project-v-v3/source/battle/awakened-omega/');
// The mercenary reveal consumes four WebPs; retain source PNGs and prompts in Git.
const mercenaryAtelierAuthoringOnly=file=>file.startsWith('assets/ui/workshop/mercenary-atelier-20261025/')&&!/^assets\/ui\/workshop\/mercenary-atelier-20261025\/(?:chamber|relic|action|action-track-v6)\.webp$/.test(file);
// Packed Bloodmoon frames replace delivery slots used by local Node authoring commands.
// Keep originals, commands and provenance in Git; browser consumers use the built bundles.
const bloodmoonDeploymentNodeOnly=new Set(JSON.parse(readFileSync(new URL('./bloodmoon-deployment-node-only-20261025.json',import.meta.url),'utf8')));
// Experience transfer loads the WebP. Keep its exact PNG/provenance and five
// Python-only recording/packaging commands in Git, outside the Pages artifact.
export const experienceTransferAuthoringOnly=new Set(['assets/items/mercenary-experience-transfer-20261025/original.png','assets/items/mercenary-experience-transfer-20261025/manifest.json','scripts/record-mercenary-attachment-points.py','scripts/record-mercenary-skill-audio.py','scripts/render-territory-war-round11-poster.py','scripts/extract-scrapyard-sd-v1.py']);
// Three offline Python asset generators stay in Git; their generated images/audio
// remain public. This reserves the three slots used by the CNINE board runtime.
const cnineRosterAuthoringOnly=new Set(['scripts/generate-responsive-card-images.py','scripts/generate-responsive-ui-images.py','scripts/generate-project-v-advancement-sfx-v1.py']);
// Scheduled jobs ship inside the Worker bundle; browser assets never import these sources.
// These private runtime sources are delivered in the Worker bundle. Retain Git
// originals without public Pages copies; reserve slots for the four chat UI assets.
const warChatWorkerOnly=new Set(['workers/api-runtime/src/war-chat.js','workers/api-runtime/src/cooperative.js','workers/api-runtime/src/account-sync.js','workers/api-runtime/src/monster-defense.js','workers/api-runtime/src/index.js']);
const stockScheduleWorkerOnly=new Set(['workers/clan-draft/src/mercenary-stock-schedule.js','workers/clan-draft/src/ranked-reopen.js','workers/clan-draft/src/city-rotation.js','workers/clan-draft/src/organization-schedule.js','workers/clan-draft/src/duo-schedule.js']);
// Standalone store packaging and its native test do not belong to the Pages game artifact.
const storePackagingOnly=file=>file.startsWith('packaging/android-direct/')||file.startsWith('packaging/onestore/')||file.startsWith('scripts/onestore/')||file==='tests/android-native/StoreDistributionTest.java'||file==='tests/onestore-windows-20261030.native.mjs';
const blackcrownAuthoringOnly=new Set(JSON.parse(readFileSync(new URL('./blackcrown-authoring-only-20261027.json',import.meta.url),'utf8')));
// Node-only image authoring commands remain in Git; reserve Pages slots for six codex sprites.
export const blackcrownCodexNodeOnly=new Set(JSON.parse(readFileSync(new URL('./blackcrown-codex-node-only-20261027.json',import.meta.url),'utf8')));
// The live Black Crown manifest and authoring modules are embedded in every V3
// bundle; exact Node-only tools stay in Git while their runtime outputs ship.
export const blackcrownLiveNodeOnly=new Set(JSON.parse(readFileSync(new URL('./blackcrown-live-node-only-20261027.json',import.meta.url),'utf8')));
const blackcrownLiveBundledOnly=new Set(['preview/project-v-v3/source/battle/BlackCrownCombatPlayback.js','preview/project-v-v3/source/battle/blackcrown/BlackCrownFX.js','preview/project-v-v3/source/battle/blackcrown/skills.mjs','assets/ui/project-v/mercenaries/black-crown-battle-20261027-v2/motion-manifest.json']);
// Revan runtime consumes its shipped PNGs/manifest and the existing V3 bundles.
// Preserve bundled source, local Node commands and historical audit notes in Git,
// without publishing these authoring-only files as individual Pages assets.
export const revanAuthoringOnly=new Set(["preview/project-v-v3/source/battle/RevanCombatPlayback.js","preview/project-v-v3/source/battle/revan/RevanFX.js","preview/project-v-v3/source/battle/revan/AtlasEdgeFilter.js","preview/project-v-v3/source/battle/revan/skill.mjs","assets/ui/project-v/mercenaries/revan-20261027/live-approval.json","tests/revan-live-20261027.qa-server.mjs","scripts/refresh-blackcrown-buttons-cache-20261027.mjs","preview/project-v-advancement-fx-v1/build-advancement-atlases.cjs","CODEX-COMMIT-v1934.md","CODEX-COMMIT-v1935.md","CODEX-COMMIT-v1936.md","CODEX-COMMIT-v2060.md","CODEX-COMMIT-v2062.md","CODEX-COMMIT-v2063.md","CODEX-HANDOFF-FX-AND-AWAKEN.md","CODEX-HANDOFF-v1990.md","CODEX-VERIFY-v1936-DEPLOY.md","CODEX-WORKSPLIT.md"]);
// Cardgu ships thirteen approved textures. Historical test receipts remain in Git;
// embedded Cardgu modules ship inside all eleven runtime bundles.
export const cardguAuditOnly=new Set(JSON.parse(readFileSync(new URL('./cardgu-audit-only-20261027.json',import.meta.url),'utf8')));
const cardguBundledOnly=file=>file==='preview/project-v-v3/source/battle/CardguCombatPlayback.js'||file.startsWith('preview/project-v-v3/source/battle/cardgu/');
// The SSS review stays available locally. Runtime code is embedded in all ten
// bundles; the three build receipts are consumed only by Node QA. Preserve every
// source and report in Git while shipping the five new frame images under 20k.
const sssCutinBundledOnly=new Set(['shared/mercenary-area-cutins-v1.mjs','preview/project-v-v3/source/battle/MercenaryAreaCutinPlayback.js','preview/project-v-v3/source/battle/MercenaryAreaDialogueStyle.js','preview/project-v-v3/grid-build-report.json','preview/battle-suit-skill-chip-v1/build-report.json','preview/sustained-hunt-v2/engine-build.json']);
const sssCutinAuthoringOnly=file=>file.startsWith('preview/sss-area-cutscenes-20261028/')||sssCutinBundledOnly.has(file);
// The tactical layout is embedded in all eleven V3 bundles. The internal rank
// growth model is test-only and already blocked by the public scripts route. Keep both in Git, reserving Pages for the HUD.
const tacticalHudRepositoryOnly=new Set(['preview/project-v-v3/source/battle/TacticalHudLayout.js','scripts/internal/account-rank-growth-v1.mjs']);
// Keep the historical admin-limit audit in Git; its delivery slot holds Bloodmoon personal odds.
operationAuditOnly.add('docs/admin-master-star-limit-20261006.json');
// Retain these one-off operations in Git; the two citadel textures, lobby module
// and stylesheet take their Pages slots. None are client runtime dependencies.
for(const p of ['docs/aizen-eight-plus15-20261006.json','docs/aizen-extra-plus15-20261006.json','docs/aizen-six-plus15-20261006.json','docs/aizen-three-plus15-20261007.json'])operationAuditOnly.add(p);
// Preserve Kamishiro runtime sources and historical QA reports in Git; ship their compiled code and approved PNGs.
export const kamishiroAuditOnly=new Set(JSON.parse(readFileSync(new URL('./kamishiro-audit-only-20261028.json',import.meta.url),'utf8')));
const kamishiroBundledOnly=file=>file==='preview/project-v-v3/source/battle/KamishiroCombatPlayback.js'||file.startsWith('preview/project-v-v3/source/battle/kamishiro/');
// One-off operational tools and receipts stay in Git; no browser imports them.
// This lobby is bundled into the existing runtime; retain its authoring preview in Git.
const lobbyObservatoryAuthoringOnly=file=>file.startsWith('preview/lobby-observatory-20261029/')||file==='ui/adventure-lobby/observatory.html'||file==='ui/adventure-lobby/observatory.css';
// Historical equipment/legion implementation notes stay in Git and local QA.
// They have no runtime consumers; these delivery slots carry the 50 new pieces.
const legionEquipmentAuditOnly=new Set(JSON.parse(readFileSync(new URL('./legion-equipment-authoring-only-20261029.json',import.meta.url),'utf8')));
export const heukmuAuditOnly=new Set(JSON.parse(readFileSync(new URL('./heukmu-audit-only-20261029.json',import.meta.url),'utf8')));
const heukmuBundledOnly=file=>file==='tests/heukmu-live-20261029.qa-server.mjs'||file==='preview/project-v-v3/source/battle/HeukmuCombatPlayback.js'||file.startsWith('preview/project-v-v3/source/battle/heukmu/');
// Exact icon images and authoring sources remain in Git; the game receives their byte-identical embedded bundle.
const tacticalUiAuthoringOnly=file=>file.startsWith('output/imagegen/tactical-ui-20261030/')||(file.startsWith('assets/ui/tactical-20261030/')&&!['assets/ui/tactical-20261030/panel-flat.webp','assets/ui/tactical-20261030/auction.webp','assets/ui/tactical-20261030/hideoutPlunder.webp'].includes(file))||['js/tactical-icons-20261030.js','ui/adventure-lobby/tactical.css','ui/adventure-lobby/component.js','ui/adventure-lobby/operations.js','ui/adventure-lobby/operations.css','scripts/prepare-tactical-ui-20261030.mjs'].includes(file);
// Internal agent instructions stay in Git; this public delivery slot holds the escort boss sprite.
const rankedShopNativeTools=new Set(["scripts/android-direct/build-apk.ps1","scripts/play-store/build-android.ps1","scripts/build-battle-suit-imagegen-atlases-v6.ps1","scripts/build-battle-suit-imagegen-atlases-v7.ps1","scripts/d1-copy-export.py","scripts/d1-to-postgres.py","scripts/neon-bootstrap.py","scripts/generate-v3-event-sfx-preview-v2.py"]);
// Draft announcements remain in Git until separately published.
// Historical trophy implementation notes remain in Git; only runtime art ships.
export const trophyHistoricalNotesOnly=new Set(["docs/champions-trophy-v2109-20260914.md","docs/trophy-milestones-20261011.md","docs/trophy-milestones-20261011.json","docs/pet-trophy-reward-bonuses-20261014.md"]);
// The historical grant note remains in Git; its public slot carries VIP art.
trophyHistoricalNotesOnly.add('docs/pink-all-trophies-20261014.md');
// These November 1–2 art studies are local authoring work, not released game assets.
// Keep every original, native Spine file, prompt and preview in Git and on disk.
const novemberArtStudyOnly=file=>[
 'preview/v35-effects-production-20261102/',
 'preview/v35-v3-upgrade-20261101/',
 'preview/v35-whitecoat-swordsman-20261102/',
 'preview/v35-character-baseline-20261101/',
 'preview/spine-professional-verification-20261101/',
 'assets/ui/project-v/art-references/style-reset-20261101/',
 'output/imagegen/mercenary-golden-crown-knight-20261101/',
 'output/imagegen/mercenary-white-coat-retouch-20261101/'
].some(prefix=>file.startsWith(prefix));
// These historical implementation notes stay in Git and local review. No game imports them; the approved quest NPC and UI use their Pages slots.
const questCommandRepositoryOnly=new Set(["docs/Postgres-이관-전수조사-v1811.md","docs/V3-전투엔진-작업-주의사항.md","docs/account-level-rank-proposal-20260916.md","docs/account-rank-benefits-cleanup-20260925.md","docs/account-rank-live-20260916.md","docs/account-rank-reform-20261008.md","docs/achievement-titles-20260927.md","docs/administration-title-20261012.md","docs/android-back-navigation-20261017.md","docs/android-direct-apk-20261017.md","docs/android-native-client-20261017.md","docs/api-runtime-placement-20260929.md","docs/apocalypse-completion-land-inbox-20261005.md","docs/apocalypse-grade-balance-20261008.md","docs/apocalypse-legion-v2127-release.md","docs/apocalypse-playback-progress-20261012.md","docs/apocalypse-sahyeon-20261019.md","docs/apocalypse-sahyeon-live-20261019.md","docs/apocalypse-shanks-shisui-20261003.md","docs/apocalypse-ultimate-tuning-20260919.md","docs/project-quest-command-standard.md"]);
// Preserve historical implementation/verification notes in Git; no game imports them.
const auctionHistoricalNotesOnly=new Set(["docs/auction-bgm-bids-20260926.md", "docs/auction-bgm-limit-80-20260926.md", "docs/arden-blueprint-materials-20261016.md", "docs/arden-energy-secret-blueprints-20261011.md", "docs/arden-equipment-live-20261011.md", "docs/armored-hypercar-resources-20261006.md", "docs/apocalypse-completion-production-verification-20261005.json", "docs/apocalypse-grade-balance-release-20261008.json", "docs/apocalypse-grade-balance-report-20261008.json"]);
// Eighteen new auction MP3s use these historical audit-note delivery slots.
// Exact notes remain in Git and local review; no runtime source references them.
for(const note of ["clan-faction-sessions-preparation-20260921","clan-faction-tax-20260920","clan-faction-war-20260917","clan-final-organization-20261012","clan-hanwha-diim-avatar-20261003","clan-hanwha-samsung-avatars-20261001","clan-master-kick-20260919","clan-participation-positive-v2040","clan-pig-round-rewards-20260918","clan-prison-camp-v2083","clan-redraft-20260916","clan-regular-schedule-20260922","clan-round6-delay-20260926","clan-season-end-gift-20260928","clan-three-admissions-20260930","clan-war-item-rewards-20260929","companion-preparation-v2-20261002","completionist-icon-exclusion-20260930"])auctionHistoricalNotesOnly.add('docs/'+note+'.md');
// Two original auction MP3s use internal historical audit-note delivery slots.
auctionHistoricalNotesOnly.add('docs/diim-rescue-verified-star-20261003.md');
auctionHistoricalNotesOnly.add('docs/diim-sx-revoke-20261008.md');
const auctionRepositoryOnly=file=>auctionHistoricalNotesOnly.has(file)||file.startsWith('preview/auction-user-20261103/')||file==='docs/project-user-auction-standard-20261103.md'||file==='assets/items/auction-host-ticket-20261103-v1.manifest.json';
// Exact PNGs/provenance and four historical gift implementation notes stay in Git.
// CNINE ships its two WebPs, opening module and shared contents within the Pages cap.
const cnineStreamerNotesOnly=new Set(['docs/reversecall-streamer-gift-20261021.md','docs/funding-gift-contents-20260929.md','docs/funding-gift-open-lock-fix-20260930.md','docs/inventory-gift-popup-fix-20261001.md']);
const cnineStreamerAuthoringOnly=file=>cnineStreamerNotesOnly.has(file)||(file.startsWith('assets/ui/packs/cnine-streamer-box-20261103/')&&!['gift-768.webp','gift-256.webp'].includes(file.slice('assets/ui/packs/cnine-streamer-box-20261103/'.length)));
// Jjanggu Heeya approval/provenance stays in docs/qa; this historical note stays in Git.
const streamerPackNotesOnly=new Set(["docs/assassin-moag-omega-once-20260928.md","docs/aura-vehicle-cms-20261007.md","docs/avatar-cms-grant-v2079.md","docs/avatar-daeng-murasaki-20261013.md","docs/avatar-iyejun-20261018.md"]);
const streamerPackAuthoringOnly=file=>streamerPackNotesOnly.has(file)||['js/reversecall-streamer-pack-live.mjs','admin/reversecall-streamer-pack-admin.mjs'].includes(file)||/^assets\/ui\/packs\/reversecall-streamer-20261105-v[123]\//.test(file)||(file.startsWith('assets/ui/packs/reversecall-streamer-20261105-v4/')&&!['pack-320.webp','pack-768.webp'].includes(file.split('/').at(-1)));
// Preserve source modules and historical audit notes in Git; only bundled code and approved runtime assets ship.
const hakuyaAuditOnly=new Set(JSON.parse(readFileSync(new URL('./hakuya-audit-only-20261105.json',import.meta.url),'utf8')));
const hakuyaBundledOnly=file=>file==='preview/project-v-v3/source/battle/HakuyaCombatPlayback.js'||file.startsWith('preview/project-v-v3/source/battle/hakuya/');
const heliosKingAuditOnly=new Set(JSON.parse(readFileSync(new URL('./helios-king-audit-only-20261106.json',import.meta.url),'utf8')));
const heliosKingBundledOnly=file=>file==='preview/project-v-v3/source/battle/HeliosKingCombatPlayback.js'||file.startsWith('preview/project-v-v3/source/battle/helios-king/');
// Historical operation notes remain in Git; approved trio art occupies these Pages slots.
const apocalypseTrioRepositoryOnly=new Set(["docs/chuseok-events-20260923.md","docs/chuseok-repair-message-20260924.md","docs/chuseok-story-winners-20260925.md","docs/chuseok-verified-gift-20260924.md","docs/chuseok-verified-gift-20260925.md","docs/clan-avatar-hanbok-20260927.md","docs/clan-balanced-draft-20260929.md","docs/clan-champions-followup-20260928.md","docs/clan-champions-schedule-20260928.md","docs/clan-champions-v2071.md","docs/clan-dk-master-transfer-20261001.md","docs/clan-draft-30s-20260915.md","docs/clan-faction-captains-20260918.md","docs/clan-faction-cooldowns-20260922.md","docs/clan-faction-extra-rewards-20261001.md","docs/clan-faction-pause-recovery-20260925.md","docs/clan-faction-sessions-live-20260922.md"]);
const apocalypseTrioBundledOnly=file=>file==='preview/project-v-v3/source/battle/TrioPlayback.js'||file.startsWith('preview/project-v-v3/source/battle/trio/');
// The 12 X-BODY assembly parts replace only historical note delivery slots.
// Notes remain in Git and local review; no game or preview source reads them.
const xBodyAssemblyRepositoryOnly=new Set(["docs/combat-lobby-ui-v2110.md","docs/coop-defense-v1-20261016.md","docs/cooperative-battleground-20261001.md","docs/cooperative-cms-20261002.md","docs/cooperative-energy-entry-20261020.md","docs/cooperative-inventory-fix-20261012.md","docs/cooperative-loading-formation-20261014.md","docs/cooperative-player-ranks-20261014.md","docs/cooperative-rewards-camera-20261013.md","docs/cooperative-roster-20261012.md","docs/cooperative-sidebar-20261013.md","docs/cooperative-stages-20261002.md","docs/coupon-300eok-20261014.md","docs/cow-room-economy-approved-20260913.md","docs/cow-room-portal-entry-20260913.md","docs/cow-room-record-size-20261008.md","docs/cow-room-result-freeze-20260929.md","docs/cryvern-defense-scale-20260925.md","docs/cryvern-parity-20261004.md","docs/daeji-halloween-ss-once-20261017.md","docs/daily-quest-100eok-20260919.md","docs/daily-weekly-quest-20260924.md","docs/dc-hi-heeya-avatar-20260917.md","docs/diim-recruitment-gift-20261001.md"]);
const jinJokroAuditOnly=new Set(JSON.parse(readFileSync(new URL('./jin-jokro-audit-only-20261106.json',import.meta.url),'utf8')));
const jinJokroBundledOnly=file=>file==='preview/project-v-v3/source/battle/JinJokroCombatPlayback.js'||file.startsWith('preview/project-v-v3/source/battle/jin-jokro/');
// Database migrations and S1 authoring inputs run from the repository. Retired operational notes have no game links.
const seasonLaunchNotes=new Set(JSON.parse(readFileSync(new URL('./season-s1-launch-audit-only.json',import.meta.url),'utf8')));
const seasonLaunchRepositoryOnly=file=>seasonLaunchNotes.has(file)||file==='scripts/season-s1-launch-audit-only.json'||
 /^database\/migrations\/[^/]+\.sql$/.test(file)||(file.startsWith('assets/items/season-s1-immortal-king/')&&!file.endsWith('-v3.webp'))||/^assets\/ui\/character-runes\/v[1234]\/manifest\.json$/.test(file)||file==='assets/ui/season-s1-immortal-king/v3/manifest.json'||file==='js/season-s1.js'||file==='js/season-s1-labels-v3.mjs'||file==='scripts/build-season-s1.mjs'||file==='tests/helpers/season-s1-db.mjs';
// Historical territory operation records and art briefs remain available in the repository.
const territoryPreviewGuides=new Set(['territory-artillery-fx-20261003','territory-formation-20261013-v1','territory-renewal-20261013-v1'].map(name=>'preview/'+name+'/README.md'));
const territoryFrontlineArchive=file=>territoryPreviewGuides.has(file)||/^preview\/territory-formation-20261013-v1\/assets\/button-(?:danger|primary|secondary)-v2-source\.png$/.test(file)||/^docs\/territory-(?!war-patch-notes)[^/]+-2026(?:09|10)\d{2}(?:-release)?\.(?:md|json)$/.test(file)||
 file==='docs/art-prompts/territory-war-pure-vs-sexy-v1.md'||file==='docs/monster-siege-territory-war-standard.md';
// Keep archived growth and equipment implementation notes in Git. Only the inventory dialog and its artwork ship.
const inventoryChoiceNotes=new Set([
 'docs/mercenary-level-preparation-20261005.md','docs/mercenary-level-rules-20261014.md',
 'docs/mercenary-level-ui-20261006.md','docs/mercenary-level-v2-20261015.md','docs/sx-equipment-cms-20261007.md'
]);
// The game consumes the compiled renderer and runtime atlases. Offline mercenary QA
// reports and renderer source remain in Git and are excluded from the public file budget.
const mercenaryReviewFile=file=>/^preview\/mercenary-[^/]+\/qa\/.*(?:report|verification)\.json$/.test(file)||
  file.startsWith('preview/project-v-v3/source/battle/mercenary-advancement/')||file.startsWith('docs/qa/mercenary-advancement-20261113/');
// Historical Markdown is served at its original URL through the existing docs
// middleware. Packing these small notes together leaves Pages slots for live art.
const packedNotes=new Set(JSON.parse(readFileSync(new URL('../functions/_data/blue-gear-release-note-paths.json',import.meta.url),'utf8')));
const packedNoteFile='docs/archive/blue-gear-release-notes-v1.json';
const blueGearBundledOnly=file=>file.startsWith('preview/project-v-v3/source/battle/astra/')||file==='preview/project-v-v3/source/battle/AstraCombatPlayback.js'||file==='assets/ui/project-v/mercenaries/astra-20261115/manifest.json'||file.startsWith('preview/project-v-v3/source/battle/blue-gear/')||
 file==='preview/project-v-v3/source/battle/BlueGearCombatPlayback.js'||file==='js/mercenary-blue-gear-pack-live.mjs';
// Avatar authoring READMEs stay in Git; only the actual review/game artwork is delivered.
// Historical equipment audit stays in Git; its Pages slot serves the live defense policy.
// Isgen's build report stays in Git; the browser loads its generated bundle.
const repositoryReadmeOnly=file=>/^preview\/avatar-[^/]+\/README\.md$/.test(file)||file==='docs/pve-equipment-upgrade-fix-20261002.md'||file==='preview/lich-king-raid-v1/build-report.json';
const iphoneBattleAuditOnly=new Set(JSON.parse(readFileSync(new URL('./iphone-battle-audit-only-20261114.json',import.meta.url),'utf8')));
// Historical notes remain in Git; no game or preview imports these documents.
// Keep pet authoring originals, prompt sidecars and local QA in Git. Only runtime assets ship.
const petGrowthNodeOnly=new Set(JSON.parse(readFileSync(new URL('./pet-growth-node-only-20261114.json',import.meta.url),'utf8')));
const petGrowthAuthoring=file=>file.startsWith('.impeccable/')||file.startsWith('preview/pet-rework-20261114/')&&file!=='preview/pet-rework-20261114/fx-preview.bundle.mjs'||file.startsWith('assets/ui/pets/rework-20261114/')&&(/-source\.png$|\.webp\.json$/.test(file)||file.endsWith('/manifest.json'));
// The turret spritesheet also loads its frame manifest at runtime.
const personalHideoutAuthoringOnly=file=>file!=='assets/ui/personal-hideout-20261116/turret-turn-v3.json'&&(/^assets\/ui\/personal-hideout-20261116\/room-(?:1440|960)\.webp$/.test(file)||file.startsWith('assets/ui/personal-hideout-20261116/')&&!/^assets\/ui\/personal-hideout-20261116\/[^/]+\.webp$/.test(file));
// These offline Node combat analysis commands have no browser consumers. Keep them
// available for reproducibility without sending executable QA to Pages clients.
const hideoutOfflineCommands=new Set('ablate advancement-v1937 autopsy aw2 bfinal bfix bfix2 break break3 build comp counter diag dmgcurve final harness league meta parity s0 s0verify s1FINAL tune verify why'.split(' ').map(name=>'tools/balance-harness-v1903/'+name+'.mjs'));
// Nox live assets replace publication slots occupied by unreferenced historic
// operation receipts. Original files remain tracked, byte-for-byte.
export const noxHistoricalAuditOnly=new Set([
  "docs/aizen-commenters-plus15-20261006.json",
  "docs/aizen-ohseunghwan-plus15-20261007.json",
  "docs/assassin-moag-omega-once-20260928.json",
  "docs/assassin-recruitment-gift-check-20261002.json",
  "docs/attendance-top100-gift-20261006.json",
  "docs/ayoon-pinball-gift-20260928-batch2.json",
  "docs/ayoon-pinball-gift-20260928-batch3.json",
  "docs/ayoon-pinball-gift-20260928-batch4.json",
  "docs/ayoon-pinball-gift-20260928-batch5.json",
  "docs/ayoon-pinball-gift-20260928-batch6.json",
  "docs/ayoon-pinball-gift-20260928.json",
  "docs/ayoon-pinball-gift-current-status-20260928.json",
  "docs/ayoon-recruitment-gift-20261003.json",
  "docs/bini-bongsoon-limited-grants-20261013.json",
  "docs/bini-gift-transfer-20261003.json",
  "docs/bongsoon-aizen-plus14-upgrade-20261003.json",
  "docs/bongsoon-overlord-revoke-20261007.json",
  "docs/bongsoon-recruitment-gift-20261002.json",
  "docs/bongsoon-x-body-revoke-20261002.json",
  "docs/chanho-tournament-gift-20260928.json",
  "docs/diim-mission-gifts-20261014.json",
  "docs/diim-recruitment-gift-20261001.json",
  "docs/diim-recruitment-gift-avatar-hold-20261002.json",
  "docs/diim-sx-revoke-20261008.json",
  "docs/euak-cryvern-third-once-20260928.json",
  "docs/euak-valter-chicken-once-20261011.json",
  "docs/eumsuni-aizen-plus14-20261002.json",
  "docs/eumsuni-aizen-plus15-20261003.json",
  "docs/eumsuni-cheetah-plus15-20261002.json",
  "docs/eumsuni-fur-iyejun-plus15-20261002.json",
  "docs/funding-gift-art-20260929.json",
  "docs/ganjang-iyejun-fur-plus15-20261017.json",
  "docs/hakbeol-hatsi-blackcastle-extra-gift-20261002.json",
  "docs/heeya-jinmu-revoke-20261015.json",
  "docs/heeya-room-thanks-gift-20261003.json",
  "docs/heeya-worm-tournament-gift-20261014.json",
  "docs/omega-revoked-history-recovery-20261002.json",
  "docs/orikkung-gift-20261007.json",
  "docs/orikkung-gift-additional-two-20261007.json",
  "docs/orikkung-gift-blackcastle-20261007.json",
  "docs/pet-codex-grants-20261009-release.json",
  "docs/pinball-gifts-20261010.json",
  "docs/pingdu-thanks-gift-20261002-art.json",
  "docs/pingdu-thanks-gift-opening-fix-20261002.json",
  "docs/pink-valter-chicken-once-20261008.json",
  "docs/pinklight-fur-plus15-20261002.json",
  "docs/rafie-goodgun-extra-gift-20261002.json",
  "docs/recruitment-gift-art-20260929.json",
  "docs/recruitment-gift-corrections-20261002.json",
  "docs/saitama-fur-iyejun-plus15-20261007.json"
]);
for(const file of noxHistoricalAuditOnly)operationAuditOnly.add(file);

// Ryujin's editable source and integrity receipt stay in Git; all 13 runtime
// textures/Spine files ship, with the source already included in the V3 bundles.
const ryujinBundledOnly=file=>file==='preview/project-v-v3/source/battle/RyujinCombatPlayback.js'||file.startsWith('preview/project-v-v3/source/battle/ryujin/')||file==='assets/ui/project-v/mercenaries/ryujin-20261119/manifest.json';
// Nox's art lease ships inside battle.bundle.js; its chart authoring helper
// produces the shared chart. Keep both editable sources in Git, not as unused
// public files beyond the Pages asset cap.
const noxBundledOnly=file=>file==='raid/nox/assets.mjs'||file==='scripts/lib/nox-chart-authoring.mjs';

// These manifests record art prompts, originals, and hashes for repository QA.
// The store reads the released images directly.
const packArtManifests=new Set([
 // Workshop build and QA reports are read by local tools.
 'preview/workshop-assembly-v1/build-report.json',
 'preview/workshop-assembly-v1/live-build-report.json',
 'preview/workshop-assembly-v1/live-qa-report.json',
 // Defense clients load the built catalog and art directly.
 'preview/coop-defense-v1/build-report.json',
 'preview/coop-defense-v1/assets/manifest-v2.json',
 'preview/coop-defense-v1/assets/prompts-v2.json',
 'preview/coop-defense-v1/assets/lobby-v4/manifest.json',
 'preview/coop-defense-v1/assets/lobby-v4/prompt.json',
 'preview/coop-defense-v1/assets/lobby-v4/prompt-ready-button.json',
 'preview/coop-defense-v1/assets/ui-v5/prompts.json',
 // Source briefs stay in Git. Only their finished art is consumed by the game.
 'assets/effects/equipment-sets-20261019/prompts.json',
 'assets/items/icon-card-choice-20261020/prompts.json',
 'assets/ui/clan/war-operations-20261005/prompts.json',
 'assets/ui/cooperative-arke-v1/prompts.json',
 'assets/ui/cooperative-roster-v3/prompts.json',
 'assets/ui/events/golden-axe-v1/prompts.json',
 'assets/ui/icon-fusion-20261004/prompts.json',
 'assets/ui/loading/reverse-call-purple-20261024/prompts.json',
 'assets/ui/master-star-mine-v1/prompts.json',
 'assets/ui/packs/halloween-auto-20261017/manifest.json',
 'assets/ui/packs/halloween-limited-20261011-v2/manifest.json',
 'assets/ui/packs/new-hyperdrive-v1/manifest.json',
 'assets/ui/packs/reverse-call-20261016/prompts.json',
 'assets/ui/packs/reversecall-streamer-gift-20261021/prompts.json',
 'assets/ui/packs/reverse-call-20261016/manifest.json'
]);
// Historical QA receipts remain in Git and do not need public asset slots.
for(const file of [
 'docs/apocalypse-alive-defeat-20261005.json',
 'docs/apocalypse-alt-tab-playback-20261006.json',
 'docs/apocalypse-burning-fixed-rewards-20261005.json',
 'docs/apocalypse-settlement-backdrop-20261005.json',
 'docs/asura-title-completionist-20261007.json',
 'docs/cheetah-hp-counter-recheck-20261002.json',
])operationAuditOnly.add(file);
const retiredCowClient=file=>file.startsWith('preview/cow-room-v3-v1/')||file==='js/cow-room-live.mjs'||file==='js/cow-room-portal.mjs';
// Historical battle verification receipts stay in Git alongside the authored vehicle sources.
for (const file of [
 'docs/arden-equipment-live-20261011.json',
 'docs/aura-vehicle-cms-20261007.json',
 'docs/cooperative-battleground-balance-20261001.json',
 'docs/cooperative-mercenary-motion-fix-20261004.json',
 'docs/cooperative-responsive-combat-20261005.json',
 'docs/emperor-equipment-forge-release-20261004.json',
 'docs/equipment-polish-production-verification-20261005.json',
 'docs/legion-hunt-background-20261011.json',
 'docs/legion-hunt-drop-visibility-release-20261003.json',
 'docs/legion-region-monster-upright-20261009.json',
 'docs/legion-regions-balance-20261008.json',
 'docs/legion-regions-production-20261008.json',
 'docs/mercenary-berkan-release-tests-20260927.json',
 'docs/mercenary-berkan-twin-release-tests-20260927.json',
 'docs/mercenary-level-rules-20261014-measurements.json',
 'docs/ranked-matchmaking-relax-20261007.json',
 'docs/ranked-matchmaking-variety-20261013-measurements.json',
 'docs/ranked-matchmaking-variety-20261013-release.json',
 'docs/ranked-mercenary-merit-20261014-live.json',
 'docs/ranked-mercenary-merit-20261014-measurements.json',
 'docs/ranked-repeat-opponent-20261011.json',
]) operationAuditOnly.add(file);
const vehicleSupportReviewOnly = file => /^preview\/project-v-v3\/source\/battle\/(?:AetherZeroSupportFX|GarageSupportFloor|HeliosRSupportFX|MercenaryVehicleSupportFX|VehicleSupportFloor|VehicleTransitFX)\.js$/.test(file) ||
  /^preview\/(?:helios-r|aether-zero)-support-v1\//.test(file) ||
  /^assets\/effects\/(?:helios-r|aether-zero|vehicle-transit|garage-support)-v1\/(?:originals\/|manifest\.json$)/.test(file);
// Native Effekseer projects and full-resolution spell masters are offline sources.
const quantumDirectory='preview/battle-suit-quantum-bomb-v1/';
const quantumPublic=new Set(['index.html','assets/flight.webp','assets/impact.webp','review/quantum-bomb.mp4']);
const chipAuthoringFiles=new Set([
  'assets/ui/project-v/skill-chips/quantum-bomb-v1.png',
  'preview/battle-suit-skill-chip-v1/source/skill-chip-lab.src.js',
  'preview/battle-suit-skill-chip-v1/QA.md',
  'preview/battle-suit-octaseeker-v1/source/lab.src.js',
  'preview/battle-suit-octaseeker-v1/build-report.json',
  'preview/battle-suit-octaseeker-v1/QA.md',
  'preview/battle-suit-octaseeker-v1/assets/generated/chip-source.png'
]);
const chipAuthoringOnly=file=>chipAuthoringFiles.has(file)||
  (file.startsWith(quantumDirectory)&&!quantumPublic.has(file.slice(quantumDirectory.length)));
export const isProductionFile=file=>file!=='preview/project-v-v3/source/battle/SeoryeongCombatPlayback.js'&&file!=='preview/project-v-v3/source/battle/AwakenedPrimeCombatPlayback.js'&&file!=='preview/project-v-v3/source/battle/JoksinField.mjs'&&file!=='preview/project-v-v3/source/battle/JoksinCombatPlayback.js'&&file!=='preview/project-v-v3/source/battle/OdinCombatPlayback.js'&&file!=='preview/project-v-v3/source/battle/SerkaCombatPlayback.js'&&!vehicleSupportReviewOnly(file)&&!file.startsWith('preview/project-v-v3/source/battle/lightning-saint/')&&file!=='preview/project-v-v3/source/battle/LightningSaintCombatPlayback.js'&&!chipAuthoringOnly(file)&&!personalHideoutAuthoringOnly(file)&&!hideoutOfflineCommands.has(file)&&file!=='scripts/qa/measure-apocalypse-knights.mjs'&&!file.startsWith('preview/apocalypse-knights-fx-20261124/')&&!packArtManifests.has(file)&&!retiredCowClient(file)&&!noxBundledOnly(file)&&!ryujinBundledOnly(file)&&!petGrowthAuthoring(file)&&!petGrowthNodeOnly.has(file)&&file!=='scripts/pet-growth-node-only-20261114.json'&&!iphoneBattleAuditOnly.has(file)&&file!=='scripts/iphone-battle-audit-only-20261114.json'&&file!=='preview/project-v-v3/source/battle/BattleMobileImages.mjs'&&!repositoryReadmeOnly(file)&&!packedNotes.has(file)&&!blueGearBundledOnly(file)&&!mercenaryReviewFile(file)&&!inventoryChoiceNotes.has(file)&&!mercenaryEquipmentArchive.has(file)&&!territoryFrontlineArchive(file)&&!seasonLaunchRepositoryOnly(file)&&!xBodyAssemblyRepositoryOnly.has(file)&&!jinJokroAuditOnly.has(file)&&file!=='scripts/jin-jokro-audit-only-20261106.json'&&!jinJokroBundledOnly(file)&&file!=='assets/ui/project-v/mercenaries/jin-jokro-20261106/manifest.json'&&!apocalypseTrioRepositoryOnly.has(file)&&!apocalypseTrioBundledOnly(file)&&!heliosKingAuditOnly.has(file)&&file!=='scripts/helios-king-audit-only-20261106.json'&&!heliosKingBundledOnly(file)&&file!=='assets/ui/project-v/mercenaries/helios-king-20261106/manifest.json'&&!hakuyaAuditOnly.has(file)&&file!=='scripts/hakuya-audit-only-20261105.json'&&!hakuyaBundledOnly(file)&&file!=='assets/ui/project-v/mercenaries/hakuya-shin-20261105/manifest.json'&&!streamerPackAuthoringOnly(file)&&file!=='docs/pet-codex-grants-20261009.md'&&!cnineStreamerAuthoringOnly(file)&&!file.startsWith('operations/')&&!auctionRepositoryOnly(file)&&!questCommandRepositoryOnly.has(file)&&!tacticalHudRepositoryOnly.has(file)&&!file.startsWith('.impeccable/')&&!novemberArtStudyOnly(file)&&!trophyHistoricalNotesOnly.has(file)&&!file.startsWith('output/announcements/')&&!rankedShopNativeTools.has(file)&&file!=='AGENTS.md'&&file!=='PRODUCT.md'&&!performanceAuditOnly.has(file)&&!tacticalUiAuthoringOnly(file)&&!heukmuAuditOnly.has(file)&&file!=='scripts/heukmu-audit-only-20261029.json'&&!heukmuBundledOnly(file)&&!legionEquipmentAuditOnly.has(file)&&file!=='scripts/legion-equipment-authoring-only-20261029.json'&&!lobbyObservatoryAuthoringOnly(file)&&!iconFourNodeOnly.has(file)&&!file.startsWith('operations/')&&!kamishiroAuditOnly.has(file)&&file!=='scripts/kamishiro-audit-only-20261028.json'&&!kamishiroBundledOnly(file)&&!sssCutinAuthoringOnly(file)&&!cardguAuditOnly.has(file)&&file!=='scripts/cardgu-audit-only-20261027.json'&&!cardguBundledOnly(file)&&!revanAuthoringOnly.has(file)&&!blackcrownLiveNodeOnly.has(file)&&file!=='scripts/blackcrown-live-node-only-20261027.json'&&!blackcrownLiveBundledOnly.has(file)&&!blackcrownCodexNodeOnly.has(file)&&file!=='scripts/blackcrown-codex-node-only-20261027.json'&&!blackcrownAuthoringOnly.has(file)&&file!=='scripts/blackcrown-authoring-only-20261027.json'&&!storePackagingOnly(file)&&!warChatWorkerOnly.has(file)&&!stockScheduleWorkerOnly.has(file)&&!cnineRosterAuthoringOnly.has(file)&&!generalJokGripAuthoringOnly(file)&&!experienceTransferAuthoringOnly.has(file)&&!bloodmoonDeploymentNodeOnly.has(file)&&file!=='scripts/bloodmoon-deployment-node-only-20261025.json'&&file!=='preview/project-v-v3/source/battle/BloodmoonCombatPlayback.js'&&file!=='assets/ui/project-v/mercenaries/bloodmoon-live-20261025/manifest.json'&&!mercenaryAtelierAuthoringOnly(file)&&!awakenedOmegaAuthoringOnly(file)&&!razakNodeOnly.has(file)&&file!=='scripts/razak-node-authoring-only-20261024.json'&&!raidAuditOnly.has(file)&&!blackwingAuthoringOnly(file)&&!postgresCommandOnly.has(file)&&!daengsoryongAuthoringOnly(file)&&!namsudaengNodeOnly.has(file)&&file!=='scripts/namsudaeng-node-authoring-only-20261024.json'&&!growthGuideAuthoringOnly.has(file)&&!file.startsWith('preview/icon-enhancement-20261024/')&&!codexLoadingNodeOnly.has(file)&&file!=='scripts/node-command-authoring-only-20261024.json'&&!trophyNodeQaOnly.has(file)&&!trophyAuthoringOnly(file)&&!pumpkinChoiceAuthoringOnly(file)&&file!=='scripts/preview-node-authoring-only-20261023.json'&&!previewNodeAuthoringOnly.has(file)&&!file.startsWith('preview/mercenary-bloodmoon-battle-20261023-v1/')&&!bloodmoonNodeQaOnly.has(file)&&!pumpkinPetAuthoringOnly.has(file)&&!file.startsWith('preview/sig-hunter-box-20261022/')&&!sigHunterQaOnly.has(file)&&file!=='docs/prime-requiem-pve-entry-20261021.md'&&!towerMonsterQaOnly.has(file)&&!cityDisguiseQaOnly.has(file)&&!sealOrbQaOnly.has(file)&&!towerAuthoringOnly.has(file)&&!sealAuthoringOnly(file)&&!organizationAuthoringOnly(file)&&!grantAuditOnly(file)&&!primeAuthoringOnly(file)&&!diimGrowthQaOnly.has(file)&&!dragonSlayerAuthoringOnly(file)&&!file.startsWith('tests/helpers/')&&!zeroAuthoringOnly(file)&&!rankPotionAuthoringOnly(file)&&!operationAuditOnly.has(file)&&!nodeBuildCommand(file)&&!bathoryAuthoringOnly(file)&&!rankedAuthoringOnly(file)&&!equipmentSetAuthoringOnly(file)&&!leonelAuthoringOnly(file)&&! /^(?:tests|preview)\/.*(?:\.test\.[cm]?js|\.browser\.mjs)$/.test(file)&&! /^scripts\/qa-[^/]+\.[cm]?js$/.test(file)&&!file.startsWith('scripts/ops/')&&!file.startsWith('packaging/windows-client/')&&!file.startsWith('docs/qa/')&&!file.startsWith('preview/mercenary-jokro-iaido-20261017-v1/assets/frames/')&&!martialAuthoringOnly.has(file)&&!isolatedQaFixtures.has(file);
// A sparse checkout deliberately omits tracked files. Only unchanged, regular
// skip-worktree entries may fall back to HEAD; ordinary missing files and staged
// changes must still fail instead of silently deploying an older version.
function sparseReleaseIndex(root){
 const git=args=>execFileSync('git',args,{cwd:root,maxBuffer:40e6}).toString();
 const index=new Map(git(['ls-files','-v','-s','-z']).split('\0').filter(Boolean).map(row=>{
  const match=row.match(/^([A-Za-z?]) (\d+) ([0-9a-f]+) (\d+)\t([\s\S]+)$/);
  if(!match)throw Error('Invalid Git index entry');
  return [match[5],{tag:match[1],mode:match[2],oid:match[3],stage:match[4]}];
 }));
 const head=new Map(git(['ls-tree','-r','-z','HEAD']).split('\0').filter(Boolean).map(row=>{
  const match=row.match(/^(\d+) (\w+) ([0-9a-f]+)\t([\s\S]+)$/);
  return [match[4],{mode:match[1],type:match[2],oid:match[3]}];
 }));
 const common=git(['rev-parse','--path-format=absolute','--git-common-dir']).trim();
 const primary=path.basename(common)==='.git'?path.dirname(common):null;
 const algorithm=git(['rev-parse','--show-object-format']).trim();
 return {primary,algorithm,entry(file){
  const entry=index.get(file),committed=head.get(file);
  if(!entry||entry.tag.toUpperCase()!=='S'||entry.stage!=='0'||!/^100(?:644|755)$/.test(entry.mode)||committed?.type!=='blob'||entry.oid!==committed.oid||entry.mode!==committed.mode)
   throw Error('Refusing to restore missing release file unless its skip-worktree entry matches HEAD: '+file);
  return entry;
 }};
}
function readReleaseFile(file,root=fileURLToPath(new URL('../',import.meta.url))){
 try{return readFileSync(path.join(root,file));}catch(error){
  if(error.code!=='ENOENT')throw error;
  const entry=sparseReleaseIndex(root).entry(file);
  return execFileSync('git',['cat-file','blob',entry.oid],{cwd:root,maxBuffer:40e6});
 }
}
function readReleaseJson(file){return JSON.parse(readReleaseFile(file).toString('utf8'));}
// Keep one Git process for all absent assets rather than launching one process
// per image. Stream bounded chunks directly into staging, never into the sparse
// worktree or .codex storage.
function gitBlobWriter(root){
 const child=spawn('git',['cat-file','--batch'],{cwd:root,stdio:['pipe','pipe','pipe']});
 let errors='',pending=Buffer.alloc(0),closed=false;
 child.stderr.on('data',chunk=>{errors=(errors+chunk).slice(-4000);});
 const finished=new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',code=>code===0?resolve():reject(Error('git cat-file failed: '+errors)));});
 finished.catch(()=>{});
 const chunks=child.stdout[Symbol.asyncIterator]();
 async function more(){const next=await chunks.next();if(next.done)throw Error('Unexpected end of Git blob stream: '+errors);pending=Buffer.concat([pending,next.value]);}
 async function take(size){while(pending.length<size)await more();const value=pending.subarray(0,size);pending=pending.subarray(size);return value;}
 return {async write(oid,target,mode){
  child.stdin.write(oid+'\n');
  while(!pending.includes(10))await more();
  const end=pending.indexOf(10),header=pending.subarray(0,end).toString();pending=pending.subarray(end+1);
  const match=header.match(/^([0-9a-f]+) blob (\d+)$/);
  if(!match||match[1]!==oid)throw Error('Git did not return the requested release blob: '+header);
  let remaining=Number(match[2]);
  const output=await open(target,'wx',mode==='100755'?0o755:0o644);
  try{while(remaining){const chunk=await take(Math.min(remaining,65536));await output.writeFile(chunk);remaining-=chunk.length;}}finally{await output.close();}
  if((await take(1))[0]!==10)throw Error('Invalid Git blob separator');
 },async close(){if(!closed){closed=true;child.stdin.end();}await finished;},async abort(){if(!closed){closed=true;child.kill();}await finished.catch(()=>{});}};
}
export async function prepareProductionAssets({root=process.cwd(),files,tempRoot=tmpdir(),dependencies}={}){
 files||=execFileSync('git',['ls-files','-z'],{cwd:root,maxBuffer:40e6}).toString().split('\0').filter(Boolean);
 const notes=files.filter(file=>packedNotes.has(file));
 const selected=files.filter(isProductionFile);
 let assetCount=(notes.length?1:0)+selected.filter(f=>!f.startsWith('functions/')&&!['_headers','_redirects','_routes.json','_worker.js'].includes(f)).length+1;
 if(assetCount>20000)throw Error('Pages asset count exceeds the verified 20,000-file limit: '+assetCount);
 const directory=await mkdtemp(path.join(tempRoot,'cnine-release-')),prefix=path.resolve(root)+path.sep;
 let sparse,blobs;
 const restored={hardlinked:0,gitBlobs:0};
 async function dispose(){
  const actual=await realpath(directory),parent=await realpath(tempRoot);
  if(path.dirname(actual)!==parent||!path.basename(actual).startsWith('cnine-release-'))throw Error('Refusing cleanup outside the release staging directory');
  await rm(actual,{recursive:true,force:true});
 }
 try{
  for(const file of selected){
   const source=path.resolve(root,file),target=path.resolve(directory,file);
   if(!source.startsWith(prefix)||!target.startsWith(directory+path.sep))throw Error('Invalid release path');
   await mkdir(path.dirname(target),{recursive:true});
   let missing=false;
   try{await lstat(source);}catch(error){if(error.code!=='ENOENT')throw error;missing=true;}
   if(!missing){try{await link(source,target);}catch{await copyFile(source,target);}continue;}
   sparse||=sparseReleaseIndex(root);
   const entry=sparse.entry(file),candidate=sparse.primary&&path.resolve(sparse.primary,file);
   let reused=false;
   // A primary checkout can be ahead, behind or dirty. Compare raw Git blob
   // bytes before reuse; a mismatch always reads the exact committed object.
   if(candidate&&candidate!==source){
    try{
     if((await lstat(candidate)).isFile()){
      const bytes=await readFile(candidate),hash=createHash(sparse.algorithm).update('blob '+bytes.length+'\0').update(bytes).digest('hex');
      if(hash===entry.oid){
       try{await link(candidate,target);}catch{await copyFile(candidate,target);}
       // Recheck the staged inode in case the other checkout changed while
       // it was being read/linked. Never ship an unverified sibling asset.
       const staged=await readFile(target);
       if(createHash(sparse.algorithm).update('blob '+staged.length+'\0').update(staged).digest('hex')!==entry.oid)throw Error('Reused release asset changed during staging: '+file);
       reused=true;restored.hardlinked++;
      }
     }
    }catch(error){if(error.code!=='ENOENT')throw error;}
   }
   if(!reused){blobs||=gitBlobWriter(root);await blobs.write(entry.oid,target,entry.mode);restored.gitBlobs++;}
  }
  await blobs?.close();
  if(notes.length){
   const archive={};
   for(const name of notes){
    try{archive[name]=await readFile(path.join(root,name),'utf8');}
    catch(error){if(error.code!=='ENOENT')throw error;archive[name]=execFileSync('git',['show','HEAD:'+name],{cwd:root,encoding:'utf8'});}
   }
   await mkdir(path.dirname(path.join(directory,packedNoteFile)),{recursive:true});
   await writeFile(path.join(directory,packedNoteFile),JSON.stringify(archive));
  }
  let nativeFiles=[];
  if(selected.includes('onestore/index.html') && selected.includes('index.html')){
   const {stageNativeStoreShell,verifyStoreWebRelease}=await import('./onestore/native-shell.mjs');
   const readPackaging=file=>readReleaseFile(file,root);
   await verifyStoreWebRelease({directory,manifest:JSON.parse(readPackaging('packaging/onestore/web-build.json')),readPackaging});
   nativeFiles=await stageNativeStoreShell({root,directory,files:selected,readPackaging});
   assetCount+=nativeFiles.length;
   if(assetCount>20000)throw Error('Pages asset count exceeds the verified 20,000-file limit: '+assetCount);
  }
  await buildClientManifest({root:directory,files:[...selected,...nativeFiles],writeTo:path.join(directory,'client/windows/manifest.json')});
  dependencies||=path.dirname(path.dirname(createRequire(import.meta.url).resolve('pg/package.json')));
  await symlink(dependencies,path.join(directory,'node_modules'),process.platform==='win32'?'junction':'dir');
  return {directory,assetCount,excluded:files.length-selected.length,restored,dispose};
 }catch(error){await blobs?.abort();await dispose();throw error;}
}
