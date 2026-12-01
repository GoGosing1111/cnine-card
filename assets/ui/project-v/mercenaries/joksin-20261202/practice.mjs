import {loadJoksinV3} from './v3-adapter.mjs';

const field=document.getElementById('field'),menu=document.getElementById('skill'),rate=document.getElementById('rate');
const button=document.getElementById('play'),slider=document.getElementById('frame'),status=document.getElementById('status');
let generation=0,clip=null,scene=null,bank=null,seconds=0,playing=false;

function paint(){
  if(!clip)return;
  clip.fit(scene.app.screen.width,scene.app.screen.height);
  slider.value=String(clip.seek(seconds));
}
function setPlaying(on){
  playing=on;
  button.textContent=on?'일시정지':clip&&seconds>=clip.data.duration?'다시 재생':'재생';
}
function tick(t){
  if(!clip||!playing)return;
  seconds=Math.min(clip.data.duration,seconds+t.deltaMS/1000*Number(rate.value));
  paint();
  if(seconds>=clip.data.duration)setPlaying(false);
}
async function selectSkill(){
  const token=++generation;
  setPlaying(false);button.disabled=true;slider.disabled=true;status.textContent='기술 불러오는 중';
  const old=clip;clip=null;await old?.destroy();
  if(token!==generation)return;
  try{
    const next=await bank.prepare(menu.value);
    if(token!==generation){await next.destroy();return;}
    clip=next;seconds=0;scene.effectLayer.addChild(next.root);slider.max=String(next.data.frameCount-1);
    button.disabled=false;slider.disabled=false;status.textContent='';paint();setPlaying(true);
  }catch{if(token===generation){status.textContent='기술을 불러오지 못했습니다.';button.textContent='다시 불러오기';button.disabled=false;}}
}
async function start(){
  if(document.readyState!=='complete')await new Promise(resolve=>window.addEventListener('load',resolve,{once:true}));
  const api=globalThis.ProjectVPixiBattle;
  scene=await api.mountEffectScene(field);await scene.setVisible(true);
  scene.app.ticker.add(tick);scene.onEffectResize=paint;
  bank=await loadJoksinV3(api.fxRuntime,new URL('./v3/manifest.json',import.meta.url),{mobile:matchMedia('(max-width:700px)').matches});
  for(const item of bank.manifest.clips)menu.add(new Option(item.label,item.id));
  menu.value='orbit';menu.disabled=false;
  menu.onchange=selectSkill;
  button.onclick=()=>{if(!clip){void selectSkill();return;}if(seconds>=clip.data.duration)seconds=0;setPlaying(!playing);paint();};
  slider.oninput=()=>{if(!clip)return;setPlaying(false);seconds=Number(slider.value)/clip.data.fps;paint();};
  await selectSkill();
}
start().catch(()=>{status.textContent='전장을 불러오지 못했습니다. 새로고침해 주세요.';});
window.addEventListener('pagehide',event=>{
  if(event.persisted)return;
  generation++;setPlaying(false);
  if(scene){scene.app.ticker.remove(tick);const old=clip;clip=null;void old?.destroy();globalThis.ProjectVPixiBattle.releaseEffectScene(scene);}
});
