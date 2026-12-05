// Cryvern defense: refresh the runtime that preserves the original body scale.
// Ragniel SSS: approved SD, dash, sword contact and platinum sanctuary.
// Mangisa SS: approved horizontal AK sprite and authoritative six-shot timeline.
// Z-BODY dash V2: approved 245 ms contact, 640 ms motion and authored wake/cut FX.
// Inventory UI v2125: shared navy panels and compact item selection.
// S-BODY / Z-BODY resources v2124; battle scripts keep network-first refresh.
importScripts('/js/image-delivery-map-20261015.js');
const SHELL_CACHE='soop-card-shell-vmercenary-sss-video-20261125-lightning-saint-storm-v1-hatsu-field-v2-20261128-salvage-operations-daily5-serka-20261129-cnine-zzam2da-v19-odin-20261130-v2-zs-body-20261130-v3-hideout-territory-days-hatsu-coat-20261202-v4-joksin-20261202-field3-awak-prime-v1-joksin-pve4-awak-balance3-serka-balance-20261205-seoryeong-450-pet-sssplus-20261205';
const CONTENT_CACHE='soop-card-content-v4-lossless-media';
const APPROVED_CNINE_CREST='/assets/ui/brand/cnine-crowned-c9.webp';
const RETIRED_LOGO_PATHS=new Set([
  '/assets/ui/cninelogo.png',
  '/assets/responsive/ui/cninelogo-240.avif',
  '/assets/responsive/ui/cninelogo-240.webp',
  '/assets/responsive/ui/cninelogo-480.avif',
  '/assets/responsive/ui/cninelogo-480.webp',
]);
const OFFLINE_URL='/offline.html?v=1744-renewal-only';
const APP_SHELL_URL='/index.html';
// Renderer contracts can change while an installed client keeps old versioned URLs.
const FRESH_BATTLE_SCRIPTS=new Set(['/js/app.js','/js/battle-v3-live.js','/preview/project-v-v3/project-v-pixi-battle.bundle.js','/pve-v3/battle.bundle.js','/preview/sustained-hunt-v2/battle.bundle.js','/preview/sustained-hunt-v2/app.js','/js/legion-hunt-entry-v1.mjs']);
const UPDATED_SPINE_BUNDLES=new Set(['/preview/scrapyard-v3-v1/battle.bundle.js','/preview/cow-room-v3-v1/battle.bundle.js','/preview/infinite-tower-v3-v1/battle.bundle.js','/preview/v3-wide-grid-v1/battle.bundle.js','/preview/boss-resources-v2048/lab.bundle.js','/preview/battle-suit-skill-chip-v1/skill-chip-lab.bundle.js','/preview/project-v-mercenary-system-v1/skills.bundle.js','/preview/coop-defense-v1/defense.bundle.js']);
for(const path of ['/js/battle-v3-hud.mjs','/css/battle-v3-live.css','/css/pve-apocalypse-v1952.css','/js/apocalypse-challenge-v1.mjs'])FRESH_BATTLE_SCRIPTS.add(path);
for(const path of ['/preview/lich-king-raid-v1/battle.bundle.js','/preview/lich-king-raid-v1/mechanics.css','/raid/lich-king/inline.css'])FRESH_BATTLE_SCRIPTS.add(path);
const FRESH_ACCOUNT_SCRIPTS=new Set(['/js/martial-law-v1.js','/css/martial-law-v1.css','/shared/martial-law-v1.mjs','/shared/ranked-reform-v1.mjs','/admin/martial-law-admin.js','/js/character-loadout-v2.js','/js/character-loadout-v2-live.js','/js/equipment-thumbnails-v1.js','/js/adventure-lobby-v2107.js','/js/adventure-navigation-standalone.js','/js/soopketmon-v21-exact-shell-adapter.js','/js/player-card-v2052.js','/js/account-rank-v1.mjs','/js/joint-account-transport.mjs','/js/soopketmon-v21-runtime-router.js','/js/clan-v1.js','/js/clan-faction-v1.mjs']);
for(const path of ['/js/account-sync-client-v1.mjs','/shared/account-sync-v1.mjs','/shared/server-clock-v1.mjs','/js/pvp-request-recovery-v1.mjs','/js/cooperative-battleground-entry.js','/raid/cooperative/live.mjs','/raid/cooperative/battle.mjs'])FRESH_ACCOUNT_SCRIPTS.add(path);
for(const path of ['/js/auction-user-entry.js','/js/auction-user-live.mjs','/js/auction-user-v1.mjs','/js/auction-user-bgm-v1.mjs','/shared/auction-user-policy-v1.mjs','/css/auction-user-v1.css','/admin/auction-user-admin-v1.mjs','/admin/auction-user-admin-v1.css','/admin/ranked-shop-admin-v1.mjs'])FRESH_ACCOUNT_SCRIPTS.add(path);
FRESH_ACCOUNT_SCRIPTS.add('/js/server-support-v1.mjs');
for(const path of ['/js/ranked-shop-v1.mjs','/js/ranked-shop-presentation-v1.mjs','/js/pet-growth-extras-v2.mjs'])FRESH_ACCOUNT_SCRIPTS.add(path);
FRESH_ACCOUNT_SCRIPTS.add('/js/tower-abyss-ui.js');
for(const path of ['/js/soop-watch-consent-v1.mjs','/css/soop-watch-consent-v1.css'])FRESH_ACCOUNT_SCRIPTS.add(path);
for(const path of ['/js/support-package-v1.mjs','/js/support-package-alerts-v1.mjs','/shared/support-package-v1.mjs','/css/support-package-v1.css'])FRESH_ACCOUNT_SCRIPTS.add(path);
for(const path of ['/js/ultimate-pack-bulk.mjs','/shared/ultimate-pack-bulk-v1.mjs',
  '/shared/coin-integer-v1.mjs','/shared/superstar-pack-bulk-v1.mjs','/css/ultimate-pack-bulk.css'])FRESH_ACCOUNT_SCRIPTS.add(path);
for(const path of ['/admin/loot-shop-admin-v1.mjs','/admin/loot-shop-admin-v1.css','/shared/loot-shop-policy-v1.mjs','/js/loot-shop-v1.mjs','/js/loot-shop-presentation-v2.mjs','/css/loot-shop-command-v2.css'])FRESH_ACCOUNT_SCRIPTS.add(path);
for(const path of ['/sss-miracle-cube/app.mjs','/sss-miracle-cube/style.css','/shared/sss-miracle-cube-v1.mjs','/shared/sss-miracle-cube-stock-v1.mjs'])FRESH_ACCOUNT_SCRIPTS.add(path);
for(const path of ['/js/ranked-duo-v1.mjs','/js/ranked-duo-random-v4.mjs','/css/ranked-duo-random-v4.css','/shared/ranked-duo-v1.mjs','/shared/ranked-duo-weekly-v3.mjs','/shared/ranked-duo-random-v4.mjs','/admin/ranked-duo-v1.mjs','/admin/ranked-duo-v1.css'])FRESH_ACCOUNT_SCRIPTS.add(path);
for(const path of ['/shared/content-energy-v1.mjs','/shared/legion-hunt-energy-v1.mjs','/shared/cooperative-rewards-v1.mjs','/shared/reward-reveal-contents-v1.mjs','/admin/cooperative-admin.mjs','/admin/cooperative-rewards.mjs','/admin/legion-hunt-admin-v1.mjs','/admin/server-support-admin-v1.mjs'])FRESH_ACCOUNT_SCRIPTS.add(path);
for(const path of ['/js/organization-api-v1.mjs','/js/organization-faction-v1.mjs','/js/organization-faction-entry-v1.mjs','/shared/organization-faction-v1.mjs','/admin/organization-admin-v1.mjs'])FRESH_ACCOUNT_SCRIPTS.add(path);
for(const path of ['/js/organization-headquarters-v1.mjs','/js/organization-dashboard-v1.mjs','/js/organization-embed-size-v1.mjs','/shared/organization-headquarters-v1.mjs','/js/organization-preparation-v1.js','/js/organization-public-v1.mjs','/js/organization-system-v1.mjs','/js/organization-admission-v1.mjs','/shared/organization-public-v1.mjs','/shared/organization-interview-v1.mjs','/shared/organization-system-v1.mjs','/shared/organization-preparation-v1.mjs'])FRESH_ACCOUNT_SCRIPTS.add(path);
for(const path of ['/js/mercenary-pack-live.mjs','/js/image-delivery-map-20261015.js','/js/image-delivery-v1.js'])FRESH_ACCOUNT_SCRIPTS.add(path);
for(const path of ['/js/pet-deck-slot-v1.mjs','/js/pet-equipment-window-v1.mjs','/pet-codex/app.mjs','/shared/pet-cms-v1.mjs','/shared/collection-bonuses-v1.mjs','/shared/trophy-bonuses-v1.mjs','/admin/companion-admin-v2.mjs','/admin/trophy-bonuses-v1.mjs'])FRESH_ACCOUNT_SCRIPTS.add(path);
FRESH_ACCOUNT_SCRIPTS.add('/js/territory-vote-alert-v1.js');
for(const path of ['/js/blackwing-raid-entry-v1.js','/js/core-protocol-raid-v1924.js','/raid/blackwing/inline.mjs','/raid/blackwing/commands.mjs','/raid/blackwing/battle.mjs','/raid/blackwing/presentation.mjs','/raid/blackwing/live.css','/raid/blackwing/ui.css','/css/command-ui-v1.css','/mercenary-codex/command.css','/raid/blackwing/lobby-ui.mjs','/admin/blackwing-raid-admin-v1.mjs'])FRESH_ACCOUNT_SCRIPTS.add(path);
for(const path of ['/preview/coop-defense-v1/defense.bundle.js','/preview/coop-defense-v1/defense.css','/preview/coop-defense-v1/workshop.css','/preview/coop-defense-v1/staging.css','/preview/coop-defense-v1/image-skin.css','/preview/coop-defense-v1/formation.css', '/preview/coop-defense-v1/rooms.css','/preview/defense-roguelike-v2/preview.bundle.js','/shared/monster-defense-growth-v2.mjs','/defense/asset-catalog.json','/shared/monster-defense-v1.mjs','/admin/monster-defense.mjs','/admin/monster-defense.css'])FRESH_ACCOUNT_SCRIPTS.add(path);
FRESH_ACCOUNT_SCRIPTS.add('/js/territory-war-v1811.js');
FRESH_ACCOUNT_SCRIPTS.add('/js/mercenary-deck-slot.mjs');
FRESH_ACCOUNT_SCRIPTS.add('/mercenary-codex/equipment/app.mjs');
for(const path of ['/mercenary-codex/equipment/ui.mjs','/shared/mercenary-equipment-rank-v1.mjs','/shared/equipment-defense-v1.mjs','/shared/equipment-growth-text-v1.mjs'])FRESH_ACCOUNT_SCRIPTS.add(path);
FRESH_ACCOUNT_SCRIPTS.add('/shared/legion-regions-v1.mjs');
for(const path of ['/js/legion-citadel-v1.mjs','/shared/legion-hunt-energy-v1.mjs'])FRESH_ACCOUNT_SCRIPTS.add(path);
for(const path of ['/mercenary-codex/sss-reroll/app.mjs','/mercenary-codex/sss-reroll/client.mjs','/shared/mercenary-sss-reroll-v1.mjs'])FRESH_ACCOUNT_SCRIPTS.add(path);
for(const path of ['/equipment-forge/app.mjs','/shared/equipment-forge-policy-v1.mjs','/shared/equipment-forge-resources-v1.mjs','/shared/equipment-forge-advanced-v1.mjs','/admin/equipment-forge-admin-v1.js','/admin/equipment-forge-advanced-editor-v1.mjs'])FRESH_ACCOUNT_SCRIPTS.add(path);
FRESH_ACCOUNT_SCRIPTS.add('/js/supporter-season-pass-v1.mjs');
FRESH_ACCOUNT_SCRIPTS.add('/shared/mercenary-level-v1.mjs');
FRESH_ACCOUNT_SCRIPTS.add('/js/clan-faction-sessions-v1.mjs');
FRESH_ACCOUNT_SCRIPTS.add('/js/clan-war-reform-v1.mjs');
FRESH_ACCOUNT_SCRIPTS.add('/js/magic-workbench-v1.js');
FRESH_ACCOUNT_SCRIPTS.add('/js/workshop-v1881.js');
FRESH_ACCOUNT_SCRIPTS.add('/js/icon-fusion-v1.bundle.js');
FRESH_ACCOUNT_SCRIPTS.add('/js/project-v-tier-battle-art-adapter-v1.js');
FRESH_ACCOUNT_SCRIPTS.add('/js/workshop-recipes-v1.js');
FRESH_ACCOUNT_SCRIPTS.add('/js/pingdu-thanks-gift-v1.js');
for(const path of ['/js/reversecall-streamer-gift-v1.js','/css/reversecall-streamer-gift-v1.css','/shared/reversecall-streamer-gift-v1.mjs'])FRESH_ACCOUNT_SCRIPTS.add(path);
FRESH_ACCOUNT_SCRIPTS.add('/js/lobby-bgm-v1803.js');
FRESH_ACCOUNT_SCRIPTS.add('/js/supporter-screen-guard-v1.mjs');
FRESH_ACCOUNT_SCRIPTS.add('/js/supporter-application-v1.mjs');
FRESH_ACCOUNT_SCRIPTS.add('/admin/supporter-application-admin-v1.mjs');
FRESH_ACCOUNT_SCRIPTS.add('/js/supporter-message-expiry-v1.mjs');
for(const path of ['/js/new-user-gift-v2075.js','/admin/new-user-gift-v2075.js'])FRESH_ACCOUNT_SCRIPTS.add(path);
for(const path of ['/js/project-v-monster-battle-art-adapter-v1.js','/assets/ui/project-v/monsters/hunt-tower/manifest-v1.json','/js/madara-raid-entry-v1.js','/js/lich-king-raid-entry-v1.js','/js/core-protocol-raid-v1924.js','/raid/madara/inline.mjs','/raid/madara/runtime.mjs','/raid/lich-king/inline.mjs','/raid/lich-king/live.mjs','/raid/lich-king/request-retry.mjs'])FRESH_BATTLE_SCRIPTS.add(path);
for(const path of ['/js/content-reward-reveal-v1.mjs','/js/core-raid-reward-stage-v2.mjs','/js/core-raid-reward-picker-v2.mjs','/shared/core-raid-reward-policy-v1.mjs','/shared/reward-reveal-contents-v1.mjs','/admin/reward-reveal-admin-v1.mjs','/admin/core-raid-rewards-v1.mjs'])FRESH_ACCOUNT_SCRIPTS.add(path);
for(const path of ['/js/cooperative-battleground-entry.js', '/raid/cooperative/live.mjs', '/raid/cooperative/battle.mjs', '/raid/cooperative/style.css', '/shared/cooperative-battleground-v1.mjs', '/shared/cooperative-settings-v1.mjs', '/shared/cooperative-rewards-v1.mjs', '/shared/cooperative-roster-v3.mjs', '/admin/cooperative-admin.mjs', '/admin/cooperative-rewards.mjs'])FRESH_ACCOUNT_SCRIPTS.add(path);
const PWA_BRAND='/assets/ui/brand/reverse-call-20261016/';
const PWA_ICONS={
  'icon-192.png': PWA_BRAND+'icon-192.png?v=20261128-pwa',
  'icon-512.png': PWA_BRAND+'icon-512.png?v=20261128-pwa',
  'maskable-512.png': PWA_BRAND+'pwa-20261128/maskable-512.png',
  'apple-touch-icon-180.png': PWA_BRAND+'apple-touch-icon-180.png?v=20261018-transparent',
  'favicon-32.png': PWA_BRAND+'favicon-32.png?v=20261018-transparent',
  'favicon-48.png': PWA_BRAND+'favicon-48.png?v=20261018-transparent'
};
const PWA_ICON_BY_PATH=new Map([
  ['/assets/ui/pwa-icon.svg', PWA_ICONS['icon-512.png']],
  ['/assets/ui/pwa-icon-maskable.svg', PWA_ICONS['maskable-512.png']],
  [PWA_BRAND+'maskable-512.png', PWA_ICONS['maskable-512.png']]
]);
for(const [filename,source] of Object.entries(PWA_ICONS)){
  PWA_ICON_BY_PATH.set(source.split('?')[0],source);
  PWA_ICON_BY_PATH.set('/assets/ui/pwa/soop-20261010/'+filename,source);
}
const SHELL_CORE=[
  OFFLINE_URL,
  APP_SHELL_URL,
  '/manifest.webmanifest',
  ...Object.values(PWA_ICONS)
];
const CONTENT_CACHE_LIMIT=320;
let contentWritesUntilTrim=24;

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(SHELL_CACHE).then(cache=>cache.addAll(SHELL_CORE)));
  self.skipWaiting();
});

self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const names=await caches.keys();
    await Promise.all(names.filter(name=>
      name.startsWith('soop-card-static-')||
      (name.startsWith('soop-card-shell-')&&name!==SHELL_CACHE)||
      (name.startsWith('soop-card-content-')&&name!==CONTENT_CACHE)
    ).map(name=>caches.delete(name)));
    const shell=await caches.open(SHELL_CACHE);
    const media=await caches.open(CONTENT_CACHE);
    await Promise.all((await media.keys()).filter(request=>{
      const path=new URL(request.url).pathname;
      return path.startsWith(PWA_BRAND)||PWA_ICON_BY_PATH.has(path);
    }).map(request=>media.delete(request)));
    await Promise.all((await shell.keys()).filter(request=>{
      const url=new URL(request.url),path=url.pathname;
      if(path==='/manifest.webmanifest'&&url.search)return true;
      if(PWA_ICON_BY_PATH.has(path)&&path+url.search!==PWA_ICON_BY_PATH.get(path))return true;
      return FRESH_BATTLE_SCRIPTS.has(path)||FRESH_ACCOUNT_SCRIPTS.has(path)||UPDATED_SPINE_BUNDLES.has(path);
    }).map(request=>shell.delete(request)));
    await Promise.all([...RETIRED_LOGO_PATHS].map(path=>media.delete(path,{ignoreSearch:true})));
    await self.clients.claim();
  })());
});

function sameOriginGet(request,url){
  return request.method==='GET'&&url.origin===self.location.origin&&!url.pathname.startsWith('/api/');
}

function isVersioned(url){
  return url.searchParams.has('v')||/-v\d+(?:[.-]|$)/i.test(url.pathname);
}

function validMediaResponse(request,response){
  if(!response?.ok)return false;
  const type=String(response.headers.get('content-type')||'').toLowerCase();
  if(type.includes('text/html'))return false;
  if(request.destination==='image'){
    if(type.startsWith('image/'))return true;
    if(type.includes('application/octet-stream'))return /\.(?:avif|gif|jpe?g|jfif|png|svg|webp)$/i.test(new URL(request.url).pathname);
    return false;
  }
  if(request.destination==='video')return type.startsWith('video/')||type.includes('application/octet-stream');
  if(request.destination==='audio')return type.startsWith('audio/')||type.includes('application/octet-stream');
  return true;
}

function invalidMediaResponse(){
  return new Response('Asset not found',{status:404,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});
}

async function trimCache(cacheName,maxEntries){
  const cache=await caches.open(cacheName),keys=await cache.keys();
  if(keys.length<=maxEntries)return;
  await Promise.all(keys.slice(0,keys.length-maxEntries).map(key=>cache.delete(key)));
}

async function cacheFirst(request,cacheName){
  const cache=await caches.open(cacheName),cached=await cache.match(request);
  if(cached&&validShellResponse(request,cached))return cached;
  if(cached)await cache.delete(request);
  const response=await fetch(request);
  if(validShellResponse(request,response))try{await cache.put(request,response.clone())}catch(_){}
  return response;
}
function validShellResponse(request,response){
  if(!response?.ok)return false;
  const type=String(response.headers.get('content-type')||'').toLowerCase();
  if(request.destination==='style')return type.includes('text/css');
  if(['script','worker'].includes(request.destination))return /javascript|ecmascript/.test(type);
  return !type.includes('text/html');
}

function staleWhileRevalidate(event,request,cacheName){
  const update=(async()=>{
    const cache=await caches.open(cacheName),response=await fetch(request);
    if(validMediaResponse(request,response)){
      await cache.put(request,response.clone());
      contentWritesUntilTrim--;
      if(contentWritesUntilTrim<=0){contentWritesUntilTrim=24;await trimCache(cacheName,CONTENT_CACHE_LIMIT)}
      return response;
    }
    await cache.delete(request);
    return invalidMediaResponse();
  })().catch(()=>null);
  event.waitUntil(update);
  return caches.open(cacheName).then(async cache=>{
    const cached=await cache.match(request);
    if(cached&&validMediaResponse(request,cached))return cached;
    if(cached)await cache.delete(request);
    return (await update)||Response.error();
  });
}

async function networkFirst(request,cacheName,fallback=null){
  const cache=await caches.open(cacheName);
  try{
    const response=await fetch(request,{cache:'no-cache'});
    if(response.ok)await cache.put(request,response.clone());
    return response;
  }catch(_){
    return (await cache.match(request))||(fallback?await caches.match(fallback):null)||Response.error();
  }
}

async function optimizedImage(event,request,target){
 const url=new URL(target,request.url),optimized=new Request(url,{credentials:'same-origin'}),cache=await caches.open(CONTENT_CACHE),cached=await cache.match(optimized);
 if(cached&&validMediaResponse(request,cached))return cached;
 try{const response=await fetch(optimized);if(validMediaResponse(request,response)){
   const write=(async()=>{try{await cache.put(optimized,response.clone());if(--contentWritesUntilTrim<=0){contentWritesUntilTrim=24;await trimCache(CONTENT_CACHE,CONTENT_CACHE_LIMIT);}}catch(_){}})();
   event.waitUntil(write);return response;
 }}catch(_){}
 return staleWhileRevalidate(event,request,CONTENT_CACHE);
}
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(!sameOriginGet(request,url))return;
  if(url.pathname==='/manifest.webmanifest'){
    event.respondWith(networkFirst(request,SHELL_CACHE,'/manifest.webmanifest'));
    return;
  }
  const pwaIcon=PWA_ICON_BY_PATH.get(url.pathname);
  if(pwaIcon){
    // Resolve old installs before the media cache or the old image optimization map.
    event.respondWith(cacheFirst(new Request(new URL(pwaIcon,url.origin)),SHELL_CACHE));
    return;
  }
  if(RETIRED_LOGO_PATHS.has(url.pathname)){
    event.respondWith(Response.redirect(new URL(APPROVED_CNINE_CREST,url.origin),301));
    return;
  }

  // The H5 edition owns its document policy; never replace it with the PWA shell.
  if(url.pathname==='/onestore'||url.pathname.startsWith('/onestore/'))return;

  // V1802: 관리자 콘솔은 서비스워커가 절대 손대지 않는다.
  // admin 스크립트는 파일명(-v1065-)과 ?v= 때문에 isVersioned() 가 참이 되어 cacheFirst 로 잡혔고,
  // 서버가 /admin/* 에 no-store 를 줘도 워커 캐시의 옛 파일이 계속 나갔다.
  // (CMS 를 고쳐 배포해도 운영자 화면이 그대로인 원인)
  if(url.pathname==='/admin'||url.pathname.startsWith('/admin/'))return;

  const optimizedTarget=globalThis.CNineImageDeliveryMap?.map?.[url.pathname];
  if(optimizedTarget&&!url.searchParams.has('original')){event.respondWith(optimizedImage(event,request,optimizedTarget));return;}
  if(url.pathname.startsWith('/assets/optimized/')){event.respondWith(optimizedImage(event,request,url.href));return;}

  if(request.mode==='navigate'){
    event.respondWith((async()=>{
      // A standalone codex/preview must never overwrite the cached game index.
      // Query-only game routes share index; other documents keep their own key.
      const documentKey=url.pathname==='/'||url.pathname==='/index.html'?APP_SHELL_URL:url.pathname;
      try{
        const response=await fetch(request,{cache:'no-store'});
        if(response.ok&&String(response.headers.get('content-type')||'').toLowerCase().includes('text/html')){
          const cache=await caches.open(SHELL_CACHE);
          try{await cache.put(documentKey,response.clone())}catch(_){}
        }
        return response;
      }catch(_){
        const cache=await caches.open(SHELL_CACHE);
        return (await cache.match(documentKey))||(await cache.match(OFFLINE_URL))||Response.error();
      }
    })());
    return;
  }

  if(['script','style','worker'].includes(request.destination)){
    if(FRESH_BATTLE_SCRIPTS.has(url.pathname)){event.respondWith(networkFirst(request,SHELL_CACHE));return;}
    if(FRESH_ACCOUNT_SCRIPTS.has(url.pathname)){event.respondWith(networkFirst(request,SHELL_CACHE));return;}
    // Only an explicit release query opts in. A legacy -vNN file name is not
    // immutable. A new shell cache per release also refreshes unchanged URLs.
    event.respondWith(url.searchParams.get('v')?cacheFirst(request,SHELL_CACHE):networkFirst(request,SHELL_CACHE));
    return;
  }

  if(request.destination==='font'){
    event.respondWith(isVersioned(url)?cacheFirst(request,SHELL_CACHE):networkFirst(request,SHELL_CACHE));
    return;
  }

  if(request.destination==='image'){
    event.respondWith(staleWhileRevalidate(event,request,CONTENT_CACHE));
    return;
  }

  // Range 응답을 Cache Storage에 넣으면 긴 음원·영상 탐색이 깨질 수 있다.
  if(['audio','video'].includes(request.destination)&&!request.headers.has('range')){
    event.respondWith(staleWhileRevalidate(event,request,CONTENT_CACHE));
  }
});

// V-980 selected Halloween art and static SD refresh through the existing network-first path.
for(const path of ['/shared/mercenary-halloween-catalog-v1.mjs','/shared/mercenary-harlequin-skill-v1.mjs','/shared/mercenary-halloween-pool-v3.mjs','/mercenary-codex/app.mjs'])FRESH_ACCOUNT_SCRIPTS.add(path);
