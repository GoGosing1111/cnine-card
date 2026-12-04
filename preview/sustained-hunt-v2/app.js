(() => {
  const $=id=>document.getElementById(id),api=window.ProjectVPixiBattle,originalMount=api.mountForBattle;
  const liveMode=document.body.dataset.legionLive==='true';
  const coinHud=document.createElement('div');coinHud.id='hunt-coins';coinHud.hidden=true;
  coinHud.innerHTML='<span>이번 토벌 획득 코인</span><strong id="hunt-coins-total">0</strong><small id="hunt-coins-cap"></small><i id="hunt-coin-gain" aria-hidden="true"></i>';
  (document.querySelector('.hunt-readout')||document.body).append(coinHud);
  let coinTotal=0,coinGainTimer=null;
  const coinText=n=>Number(n||0).toLocaleString('ko-KR');
  function showCoins(data={}){
    const total=Number(data.earnedCoins||0),gain=Math.max(0,total-coinTotal);coinTotal=total;
    coinHud.hidden=!data.coinCap;
    $('hunt-coins-total').textContent=coinText(total);
    $('hunt-coins-cap').textContent=data.coinLive===false?'TEST · 미지급':data.coinEligible===false?'수급 대기·횟수 소진':'최대 '+coinText(Number(data.coinCap||0)/100000000)+'억';
    if(gain){
      notifyParent('legion-hunt-rewards-changed');clearTimeout(coinGainTimer);
      $('hunt-coin-gain').textContent='+'+coinText(gain);coinHud.classList.remove('collected');void coinHud.offsetWidth;coinHud.classList.add('collected');
      coinGainTimer=setTimeout(()=>coinHud.classList.remove('collected'),1600);
    }
  }
  const ownerMode=liveMode||new URLSearchParams(location.search).get('owner')==='1'||!['localhost','127.0.0.1'].includes(location.hostname);
  const ownerTransport=ownerMode?import('/js/joint-account-transport.mjs'):null;
  let ownerRequests=Promise.resolve();
  let engine,renderer,session,csrf,payload,policies=[],epoch=0,playing=false,paused=false,ending=false,finishing=false,ack=0,kills=0,bosses=0,renderedAt=0,picked=0;
  let reveals=Promise.resolve(),pendingReveals=[],finishTimer=null,clockTimer=null,toastTimer=null,starting=false,liveDifficulty='normal',liveRegion=null,entryReceived=false,failed=false,entries=null;
  const areaCasts=new Set();
  let backgrounded=document.hidden;
  const hudHidden=()=>backgrounded||document.hidden||engine?.huntBackground;
  function stopClock(){clearInterval(clockTimer);clockTimer=null;}
  function syncClock(){
    stopClock();
    if(playing&&!paused&&!ending&&!finishing&&!hudHidden())clockTimer=setInterval(updateClock,250);
  }
  const notifyParent=(type,extra={})=>{if(liveMode&&window.parent!==window)window.parent.postMessage({type,...extra},location.origin);};
  const message=t=>{$('hunt-message').textContent=t;};
  const interruption=(kind,detail='')=>{
    if(!$('hunt-interruption'))return;
    $('hunt-interruption').hidden=!kind;
    if(!kind)return;
    $('hunt-interruption-title').textContent=kind==='pause'?'전투 일시정지':'전투를 이어갈 수 없습니다';
    $('hunt-interruption-detail').textContent=detail;
    $('hunt-resume').hidden=kind!=='pause';$('hunt-retry').hidden=kind!=='error';
  };
  function playbackFailed(error){
    playing=paused=starting=false;failed=true;clearInterval(clockTimer);engine?.setHuntPaused(false);engine?.cancelTimelines();
    message(errorText(error));interruption('error',errorText(error)+' · 같은 원정을 다시 불러오거나 입장 화면으로 돌아가세요.');buttons();
  }
  const time=ms=>String(Math.floor(Math.max(0,ms)/60000)).padStart(2,'0')+':'+String(Math.floor(Math.max(0,ms)/1000)%60).padStart(2,'0');
  const remainingTime=ms=>time(Math.ceil(Math.max(0,ms)/1000)*1000);
  api.mountForBattle=async(...args)=>{engine=await originalMount(...args);return engine;};
  window.cnineBattleSpriteUrl=path=>{const key=String(path||'').replace(/^\/+/, '').split('?')[0];return window.CNineResponsiveBattleSprites?.[key]||(window.CNineResponsiveCardImages?.[key]?window.CNineResponsiveCardImages[key]+'-384.webp':path);};
  async function request(action,body={}){
    if(ownerMode){
      // Reveals and manual pickup can happen together. Queue this window's writes
      // so they do not compete for the same account mutation lock.
      const next=ownerRequests.then(async()=>{
        const transport=await ownerTransport;
        for(let attempt=0;;attempt++){
          try{return await transport.jointAccountRequest('legion-hunt/'+action,{method:'POST',body});}
          catch(error){
            const retry=error.code==='JOINT_LOCK_BUSY'||['finish','reveal'].includes(action)&&(error.retryable||!error.status||error.status>=500||error.code==='HUNT_SESSION_CONFLICT');
            if(!retry||attempt>=2)throw error;await new Promise(resolve=>setTimeout(resolve,300*(attempt+1)));
          }
        }
      });
      ownerRequests=next.catch(()=>{});return next;
    }
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
    try{const response=await fetch('/__hunt/'+action,{method:'POST',headers:{'content-type':'application/json','x-preview-token':csrf},body:JSON.stringify(body),signal:controller.signal});
      const data=await response.json();if(!response.ok)throw Error(data.error||'원정 요청 실패');return data;
    }finally{clearTimeout(timer);}
  }
  const errorText=e=>({DROP_EXPIRED:'아이템이 사라졌습니다.',DROP_CLICK_RATE_LIMIT:'잠시 후 다시 클릭하세요.',DROP_POSITION_MISMATCH:'아이템 위치를 다시 확인해 주세요.'}[e.message]||e.message);
  function queueDropReveal(event,{caughtUp=false}={}){
    const token=epoch,id=session,slot=engine.instances?.get(event.targetId)?.slot;
    const position=!caughtUp&&Number.isInteger(slot)?engine.station('cards',slot,'ENEMY'):null;
    pendingReveals.push({seq:event.seq,position});
    reveals=reveals.then(async()=>{
      if(token!==epoch||!pendingReveals.length)return;
      // Collect one frame of simultaneous deaths into one session read/write.
      // Manual claims enter the same write queue before the next reveal batch.
      await new Promise(resolve=>setTimeout(resolve,16));
      if(token!==epoch)return;
      const batch=pendingReveals.splice(0,24),seqs=batch.map(row=>row.seq),r=await request('reveal',{id,seqs});
      if(token===epoch)showCoins(r);
      if(token!==epoch||!playing||finishing)return;
      if(r.coinDelta>0)void engine.groundDrops?.collectCoins(batch.map(row=>row.position).filter(Boolean));
      if(r.inventory)inventory(r.inventory);
      const automatic=new Map((r.autoClaims||[]).map(receipt=>[receipt.dropId,{...receipt,inventory:r.inventory,picked:r.picked,pendingRewards:r.pendingRewards===true}]));
      // A texture download is cosmetic. Holding this receipt queue on it also
      // held every later KO and finish, leaving an empty field after boss KO.
      // GroundDrops owns its revision guard when an old load completes later.
      void Promise.all((r.drops||[]).filter(Boolean).map(drop=>engine.groundDrops.add(drop,r.serverNow,automatic.get(drop.id))))
        .catch(e=>{if(token===epoch&&playing&&!finishing)message(errorText(e));});
      if(r.drops?.some(Boolean))message(automatic.size?'자석 펫이 드랍 아이템을 흡수했습니다. 종료 시 획득 보상을 정산합니다.':'아이템 드랍 · 필드의 빛나는 아이템을 직접 클릭하세요.');
    }).catch(e=>{if(token===epoch)message(errorText(e));});
  }
  function buttons(){
    $('hunt-start').disabled=(!engine&&!liveMode)||playing||finishing||starting;$('hunt-start').textContent=liveMode?'다시 준비':engine?'사냥 시작':'전장 준비 중';
    if(liveMode)$('hunt-start').hidden=!failed;
    $('hunt-pause').disabled=!playing||ending||finishing;$('hunt-pause').textContent=paused?'계속 사냥':'일시정지';
    $('hunt-stop').disabled=!playing||finishing;$('hunt-stop').textContent=ending?'전리품 정산':'철수';
    if(!liveMode){$('hunt-difficulty').disabled=playing||!engine||starting;$('hunt-party').disabled=playing||!engine||starting;$('hunt-setup').hidden=playing;}
  }
  function inventory(rows=[]){
    if($('hunt-loot-bag'))$('hunt-loot-bag').dataset.empty=String(!rows.length);
    $('bag-items').replaceChildren();
    if(!rows.length){$('bag-items').textContent='아직 획득한 아이템이 없습니다';return;}
    for(const row of rows){const span=document.createElement('span'),img=document.createElement('img');img.src=row.image;img.alt='';span.append(img,document.createTextNode(row.name+' ×'+row.quantity));$('bag-items').append(span);}
  }
  function toast(text){clearTimeout(toastTimer);$('hunt-pickup-toast').textContent=text;$('hunt-pickup-toast').classList.add('show');toastTimer=setTimeout(()=>$('hunt-pickup-toast').classList.remove('show'),1800);}
  function updatePolicy(){
    if(liveMode)return;
    const p=policies.find(d=>d.id===$('hunt-difficulty').value);if(!p)return;
    $('difficulty-description').textContent=p.description+' · 총 '+Math.round(p.limitMs/60000)+'분 / '+time(p.huntDurationMs)+'에 최종 보스 출현';
    $('hunt-threat').textContent=p.name+' · 전멸 / 보스 제한 시간 초과 시 실패';
  }
  async function prepare(reuse=false){
    const token=++epoch,oldSession=session,oldPayload=payload;clearInterval(finishTimer);clearInterval(clockTimer);finishTimer=null;playing=paused=ending=finishing=starting=failed=false;ack=kills=bosses=renderedAt=picked=0;reveals=Promise.resolve();pendingReveals=[];
    interruption(null);areaCasts.clear();clearTimeout(toastTimer);$('hunt-pickup-toast').classList.remove('show');$('hunt-pickup-toast').textContent='';
    coinTotal=0;clearTimeout(coinGainTimer);coinHud.classList.remove('collected');coinHud.hidden=true;
    engine?.setHuntPaused(false);renderer?.destroy();api.destroy();engine=null;session=null;buttons();
    if(oldSession&&!reuse)await request('cancel',{id:oldSession}).catch(()=>{});
    $('hunt-kills').textContent=$('hunt-bosses').textContent=$('hunt-picked').textContent='0';$('hunt-boss-hud').hidden=true;
    $('hunt-time').textContent='07:00';if($('hunt-time-label'))$('hunt-time-label').textContent='남은 전투 시간';if($('hunt-progress-fill'))$('hunt-progress-fill').style.width='0%';
    $('hunt-stage').textContent='전투 준비 중';$('hunt-objective').textContent='계속 밀려오는 군단을 처치하세요';inventory();updatePolicy();message('원정대와 몬스터를 배치하고 있습니다.');
    const data=reuse&&oldSession&&oldPayload?{id:oldSession,payload:oldPayload,entries}:await request('start',{difficulty:liveMode?liveDifficulty:$('hunt-difficulty').value,...(ownerMode?{version:5,...(liveRegion?{regionId:liveRegion}:{})}:{party:$('hunt-party').value})});
    if(token!==epoch){void request('cancel',{id:data.id});return;}
    session=data.id;payload=data.payload;entries=data.entries||null;notifyParent('legion-hunt-session',{id:session});window.cnineCardCatalog=()=>payload.cards;
    showCoins({...data,coinCap:data.coinCap||payload.huntPolicy.coinCap});
    if($('hunt-difficulty-label'))$('hunt-difficulty-label').textContent=payload.huntPolicy.name;
    if($('hunt-region-label'))$('hunt-region-label').textContent=payload.regionName||'잊혀진 섬';
    document.title=payload.title||'군단토벌';
    if($('hunt-suit-skill')){$('hunt-suit-skill').hidden=!payload.battleV2.teams.A.supports.some(s=>s.cardId==='BATTLE_SUIT:BATTLE_SUIT_Z_BODY');$('hunt-suit-skill').textContent='Z-BODY · 뇌검 집행 대기';}
    const playerName=payload.accountNickname||'원정대';
    const modal=$('hunt-modal'),prepared=ProjectVBattleV3Live.prepareLoading({modal,mode:'HUNT',playerName,opponentName:'몬스터 군단',autoText:(payload.regionName||'잊혀진 섬')+'에 진입하고 있습니다.'});
    prepared.stage.querySelector('.battle-v3-canvas-host').style.backgroundImage='none';
    renderer=await ProjectVBattleV3Live.createRenderer({...prepared,modal,data:payload,mode:'HUNT',playerName,playUltimateCinematics:false,continuousPlayback:true});
    if(token!==epoch)return;
    document.removeEventListener('visibilitychange',engine.onVisibility);
    engine.setHuntBackground(backgrounded||document.hidden);
    engine.previewSpeed=1;engine.paceScale=1;
    prepared.stage.querySelector('.battle-v3-header strong').textContent=(payload.regionName||'잊혀진 섬')+' · '+payload.huntPolicy.name;
    prepared.stage.querySelector('#battlePhase').textContent='군단 토벌 → 최종 보스 · 총 '+Math.round(payload.huntPolicy.limitMs/60000)+'분';
    await api.restoreDeployedFormation();
    engine.attachGroundDrops({
      claim:drop=>request('claim',{id:session,dropId:drop.id,token:drop.token,x:drop.position.x,y:drop.position.y}),
      onPicked:r=>{picked=Number.isSafeInteger(r.picked)?Math.max(picked,r.picked):picked+1;if(r.liveRewards&&picked===1)notifyParent('legion-hunt-rewards-changed');$('hunt-picked').textContent=picked;inventory(r.inventory);toast((r.automatic?'자석 흡수 · ':'')+r.item.name+' +'+r.item.quantity+(r.pendingRewards?' · 종료 후 지급':r.liveRewards?' · 계정 지급':' · 검수 획득'));},
      onExpired:()=>{if(playing)message('드랍이 사라졌습니다. 다음 아이템은 다른 위치에 나타납니다.');},
      onError:e=>message(errorText(e))
    });
    $('hunt-stage').textContent=Math.round(payload.huntPolicy.limitMs/60000)+'분 연속 토벌';$('hunt-time').textContent=time(payload.huntPolicy.limitMs);$('hunt-threat').textContent=payload.huntPolicy.name+' · '+time(payload.huntPolicy.huntDurationMs)+'에 최종 보스 출현';message(payload.pet?.magnet?'자석 펫 장착 · 드랍 아이템을 자동 흡수합니다.':'아이템은 필드에서 직접 클릭해야 획득합니다.');buttons();
  }
  function updateClock(){
    if(hudHidden()||!payload)return;
    const at=Math.max(renderedAt,engine?.huntRun?.timeMs||0,(engine?.skillChipPlayback?.clock.time||0)*1000);
    const remaining=remainingTime(payload.huntPolicy.limitMs-at);
    if($('hunt-time').textContent!==remaining)$('hunt-time').textContent=remaining;
    if($('hunt-time-label')&&$('hunt-time-label').textContent!=='남은 전투 시간')$('hunt-time-label').textContent='남은 전투 시간';
    if($('hunt-progress-fill'))$('hunt-progress-fill').style.width=Math.min(100,at/payload.huntPolicy.limitMs*100)+'%';
  }
  function bossHud(){
    if(hudHidden())return;
    const a=engine.enemies.filter(a=>engine.isAlive(a)&&a.isBoss).at(-1);
    $('hunt-boss-hud').hidden=!a;if(!a)return;
    $('boss-name').textContent=a.name;$('boss-percent').textContent=Math.max(0,Math.ceil(a.hp))+'%';$('boss-fill').style.width=Math.max(0,a.hp)+'%';
  }
  function onEvent(event,{caughtUp=false}={}){
    ack=event.seq;renderedAt=Math.min(payload.huntPolicy.limitMs,Math.max(renderedAt,event.combatAtMs||0));
    updateClock();
    if(event.finalBoss){$('hunt-stage').textContent='최종 보스';$('hunt-objective').textContent=(event.name||'최종 보스')+' 처치';$('hunt-threat').textContent='보스 제한 시간 '+Math.round(payload.huntPolicy.bossLimitMs/1000)+'초';}
    if(event.type==='LEGION_PATTERN'&&!caughtUp){$('hunt-objective').textContent=event.label||'보스 패턴 전개';toast(event.label||'보스 패턴 전개');}
    if(event.huntKill){
      $('hunt-kills').textContent=++kills;if(event.boss)$('hunt-bosses').textContent=++bosses;
      if(ownerMode&&!payload.huntPolicy.coinCap&&!payload.regionId&&!payload.huntPolicy.items?.some(item=>item.enabled!==false&&item.weight>0)){bossHud();return;}
      queueDropReveal(event,{caughtUp});
    }
    if(!caughtUp&&event.type==='ENEMY_SPAWN'&&event.boss)toast(event.name+' 출현');
    if(!caughtUp&&event.type==='SKILL_CHIP_CAST'&&event.chipCode==='BATTLE_SUIT_Z_THUNDER_JUDGMENT')toast('Z-BODY · 뇌검 집행 / 적 전체');
    if(event.type==='SKILL_CHIP_HIT'&&event.chipCode==='BATTLE_SUIT_Z_THUNDER_JUDGMENT'&&!areaCasts.has(event.castId)){
      areaCasts.add(event.castId);if($('hunt-suit-skill'))$('hunt-suit-skill').textContent='Z-BODY · 뇌검 집행 '+areaCasts.size+'회';
    }
    bossHud();
  }
  async function start(){
    if(playing||starting||!engine)return;const token=epoch;starting=true;buttons();
    try{
      const begun=await request('begin',{id:session});showCoins(begun);entries=begun.entries||entries;starting=false;playing=true;buttons();message('몬스터 처치 코인은 자동 습득합니다. '+(payload.pet?.magnet?'자석 펫이 아이템도 자동으로 흡수합니다.':'아이템은 필드에서 직접 주워 주세요.'));
      await engine.initialArrival();if(token!==epoch||!playing)return;
      if(!engine.huntBackground)engine.startAccountBattleUnitSustainedFire();
      syncClock();
      const completed=await engine.playEvents(payload.battleV2.result.timeline,{sequential:true,afterEvent:onEvent,isPaused:()=>paused});
      if(token!==epoch||!playing||finishing)return;
      if(!completed)throw Error('전투 재생이 중단됐습니다. 같은 원정을 다시 불러와 주세요.');
      engine.stopAccountBattleUnitSustainedFire();
      updateClock();
      if(engine.huntRun?.deadlineReached){await finish();return;}
      clearInterval(clockTimer);ending=true;await reveals;buttons();
      message('전투가 끝났습니다. 남은 드랍을 클릭하세요. 사라지면 자동 정산합니다.');
      finishTimer=setInterval(()=>{engine.groundDrops.expire();if(!engine.groundDrops.rows.size){clearInterval(finishTimer);finishTimer=null;void finish();}},200);
    }catch(e){if(token===epoch)playbackFailed(e);}
  }
  function pause(){
    if(!playing||ending)return;paused=!paused;engine.setHuntPaused(paused);syncClock();updateClock();buttons();
    message(paused?'전투 일시정지 · 드랍 소멸 시간은 계속 흐릅니다.':'사냥을 이어갑니다.');
    interruption(paused?'pause':null,'일시정지 중입니다. 계속 사냥을 누르면 화면을 내려놓아도 사냥이 이어집니다. 드랍 소멸 시간은 계속 흐릅니다.');
  }
  async function finish(){
    if(!playing||finishing)return;finishing=true;buttons();clearInterval(finishTimer);clearInterval(clockTimer);finishTimer=null;
    interruption(null);paused=false;engine.setHuntPaused(false);engine.completePlayback();
    message('전투가 종료되었습니다. 전리품을 정산하고 있습니다.');
    try{
      await reveals;const receipt=await request('finish',{id:session,seq:ack});playing=false;ending=false;entries=receipt.entries||entries;
      showCoins(receipt);
      if(receipt.liveRewards)notifyParent('legion-hunt-rewards-changed');
      const labels={CLEAR:['사냥 클리어','제한 시간 안에 최종 보스를 처치했습니다.'],DEFEAT:['원정 실패','전력이 부족해 끝까지 돌파하지 못했습니다.'],TIME_LIMIT:['시간 초과','제한 시간이 종료되어 토벌을 마쳤습니다.'],RETREAT:['원정 철수','사냥을 중단했습니다. 획득한 전리품을 집계합니다.']};
      const [title,reason]=labels[receipt.reason];$('result-title').textContent=title;$('result-reason').textContent=reason;$('result-eyebrow').textContent=payload.huntPolicy.name+' · 원정 결과';
      const note=$('hunt-result').querySelector('.review-note');if(note)note.textContent=receipt.liveRewards?'코인은 사냥 중 이미 지급됐습니다. 주운 아이템은 종료 정산으로 지급했습니다.':'TEST · 검수용 획득 기록입니다. 계정에는 보상이 지급되지 않습니다.';
      if(!$('result-coins')){const row=document.createElement('div');row.innerHTML='<dt>총 획득 코인</dt><dd id="result-coins"></dd>';$('hunt-result').querySelector('dl').prepend(row);}
      $('result-coins').textContent=coinText(receipt.earnedCoins);
      $('result-kills').textContent=receipt.kills+'마리 · 보스 '+receipt.bosses+' / 1';
      $('hunt-again').disabled=entries?.remaining===0;$('hunt-again').textContent=entries?.remaining===0?'오늘 입장 횟수 소진':'같은 난이도 재도전';
      $('result-picked').textContent=receipt.picked+'개';$('result-missed').textContent=receipt.missed+'개';$('result-time').textContent=time(receipt.combatMs);
      $('result-items').replaceChildren();for(const r of receipt.inventory){const p=document.createElement('p');p.textContent=r.name+' ×'+r.quantity;$('result-items').append(p);}
      if(!receipt.inventory.length)$('result-items').textContent='획득한 전리품 없음';
      $('hunt-result').showModal();message('원정 결과가 정산됐습니다.');
    }catch(e){ending=true;message(errorText(e)+' · 전리품 정산을 다시 누르거나 입장 화면으로 돌아가면 재확인합니다.');}
    finally{finishing=false;buttons();}
  }
  async function enterBattle(reuse=false){try{await prepare(reuse);await start();}catch(e){playbackFailed(e);}}
  async function again(play){$('hunt-result').close();if(liveMode&&!play){notifyParent('legion-hunt-return');return;}try{await prepare();if(play)await start();}catch(e){failed=true;message(errorText(e));buttons();}}
  $('hunt-start').onclick=()=>void(liveMode?enterBattle(true):start());$('hunt-pause').onclick=pause;$('hunt-stop').onclick=()=>void finish();
  if(!liveMode)$('hunt-difficulty').onchange=$('hunt-party').onchange=()=>void prepare().catch(e=>message(errorText(e)));
  $('hunt-again').onclick=()=>void again(true);$('hunt-review').onclick=()=>void again(false);
  const background=hidden=>{backgrounded=hidden;engine?.setHuntBackground(hidden);syncClock();if(payload&&engine){updateClock();bossHud();}};
  document.addEventListener('visibilitychange',()=>background(document.hidden));
  document.addEventListener('freeze',()=>background(true));
  document.addEventListener('resume',()=>background(document.hidden));
  window.addEventListener('pageshow',()=>background(document.hidden));
  window.addEventListener('pagehide',event=>{
    if(event.persisted){background(true);return;}
    ++epoch;playing=paused=starting=false;clearInterval(finishTimer);clearInterval(clockTimer);clearTimeout(toastTimer);clearTimeout(coinGainTimer);engine?.setHuntPaused(false);api.destroy();engine=null;
  });
  window.HuntPreviewV2={diagnostics:()=>({playing,paused,ending,ack,kills,bosses,picked,renderedAt,session,canvasCount:document.querySelectorAll('canvas').length,engine:engine?.diagnostics()})};
  if(liveMode){
    $('hunt-return').onclick=()=>notifyParent('legion-hunt-return');
    $('hunt-resume').onclick=pause;$('hunt-retry').onclick=()=>void enterBattle(true);$('hunt-interruption-return').onclick=()=>notifyParent('legion-hunt-return');
    $('hunt-result').addEventListener('cancel',event=>{event.preventDefault();void again(false);});
    window.addEventListener('message',event=>{
      if(entryReceived||event.origin!==location.origin||event.source!==window.parent||event.data?.type!=='legion-hunt-enter')return;
      if(!['normal','hard','nightmare','inferno','calamity','ruin'].includes(event.data.difficulty))return;
      if(event.data.regionId&&!['coast','desert','theatre','viscera','sky','cow-room','eclipse-observatory'].includes(event.data.regionId))return;
      if(!event.data.regionId&&['calamity','ruin'].includes(event.data.difficulty))return;
      if(event.data.regionId==='cow-room'&&event.data.difficulty!=='calamity')return;
      if(event.data.regionId==='eclipse-observatory'&&event.data.difficulty!=='ruin')return;
      entryReceived=true;liveDifficulty=event.data.difficulty;liveRegion=event.data.regionId||null;void enterBattle();
    });
    message('저장된 편성으로 전장을 준비합니다.');notifyParent('legion-hunt-ready');return;
  }
  const bootstrap=ownerMode?ownerTransport.then(t=>t.jointAccountRequest('legion-hunt/bootstrap')):fetch('/__hunt/bootstrap').then(r=>r.json());
  bootstrap.then(async data=>{csrf=data.csrf;policies=data.difficulties;
    if(ownerMode){document.querySelector('.preview-badge').textContent='OWNER';$('hunt-party').closest('label').hidden=true;document.querySelector('.review-note').textContent='저장된 계정 편성 · 실계정 보상 지급 OFF';}
    await prepare();if(ownerMode&&!data.activeItems)message('CMS → 군단토벌에서 드랍 후보를 추가하고 사용을 켜면 다음 원정부터 반영됩니다.');
  }).catch(e=>{message(errorText(e));$('hunt-start').textContent='다시 불러오기';$('hunt-start').disabled=false;$('hunt-start').onclick=()=>location.reload();});
})();
