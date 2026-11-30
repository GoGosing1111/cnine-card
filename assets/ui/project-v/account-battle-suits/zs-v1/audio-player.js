(function(scope){
'use strict';
// All sources are short, recorded, pre-edited pieces from a single PCM atlas.
function create(data,{context,output,enabled=()=>true,baseURL}){
 let buffer=null,decoded=null,pending=null,revision=0;
 const nodes=new Set();
 function stop(){
  ++revision;
  for(const n of nodes){try{n.stop();}catch{}}
  nodes.clear();
 }
 async function prepare(){
  if(!enabled())return null;
  const ctx=context();if(!ctx||ctx.state!=='running')return null;
  if(ctx===decoded&&buffer)return buffer;
  if(!pending){
   pending=(async()=>{
    const bytes=data.soundPCM
     ?Uint8Array.from(atob(data.soundPCM),c=>c.charCodeAt(0)).buffer
     :await (await fetch(new URL(data.sound.file,baseURL))).arrayBuffer();
    buffer=await ctx.decodeAudioData(bytes);decoded=ctx;return buffer;
   })().finally(()=>{pending=null;});
  }
  return pending;
 }
 async function play(events,readTime,rate=1){
  stop();
  if(!events.length||!enabled())return;
  const ticket=revision,bank=await prepare();
  if(!bank||ticket!==revision||!enabled())return;
  const ctx=decoded,now=ctx.currentTime,position=readTime(),bus=output?.()||ctx.destination;
  for(const event of events){
   const clip=data.sound.clips[event.clip],skip=Math.max(0,position-event.t);
   if(skip>=clip.duration)continue;
   const node=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner();
   node.buffer=bank;node.playbackRate.value=rate;
   gain.gain.value=.8*event.gain;pan.pan.value=event.pan;
   node.connect(gain).connect(pan).connect(bus);nodes.add(node);
   node.onended=()=>{nodes.delete(node);node.disconnect();gain.disconnect();pan.disconnect();};
   node.start(now+Math.max(0,event.t-position)/rate,clip.offset+skip,clip.duration-skip);
  }
 }
 return {stop,prepare,play,active:()=>nodes.size};
}
scope.HongryeonSound={create};
})(globalThis);