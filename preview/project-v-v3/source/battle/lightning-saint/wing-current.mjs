import {clamp,smooth} from './effects/paint.mjs';

// Distance along the conductor, then lateral offset. The cap bends upward;
// the vanes have two short angular kinks where the enamel changes facet.
const cap = [[0,0],[.24,.034],[.36,.012],[.54,.045],[.72,.017],[1,0]];
const veins = [
  [[0,0],[.24,.07],[.38,.04],[.48,.12],[.61,-.01],[.70,.06],[.83,.02],[1,0]],
  [[0,0],[.24,.06],[.39,.13],[.48,.03],[.59,.10],[.68,-.03],[.82,.035],[1,0]],
  [[0,0],[.21,.02],[.34,.10],[.47,.03],[.59,.13],[.68,0],[.80,.04],[1,0]],
];
// The leader lifts off one vane and returns to a second metal tip. Alternate the
// stepped route once per discharge; between frames its endpoints stay attached.
const air = [
  [[0,0],[.09,.19,-.17],[.18,.17,-.08],[.28,.46,-.42],[.35,.41,-.28],[.44,.87,-.59],
   [.53,.65,-.36],[.63,.73,-.17],[.72,.34,-.16],[.80,.42,-.09],[.91,.13,-.07],[1,0]],
  [[0,0],[.11,.29,-.18],[.21,.23,-.08],[.32,.53,-.27],[.43,.43,-.20],[.55,.85,-.44],
   [.64,.62,-.18],[.71,.65,-.03],[.79,.29,-.09],[.87,.35,-.03],[1,0]],
];

// Append the moving section of a polyline to one canvas path. Each colour pass
// then strokes all the visible vanes together, even on the compact renderer.
function trace(ctx, knots, x, y, dx, dy, ox, oy, from, to) {
  if (to<=from) return false;
  let begun=false;
  for (let i=1; i<knots.length; i++) {
    const [a,va,sa=0]=knots[i-1], [b,vb,sb=0]=knots[i];
    const lo=Math.max(a,from), hi=Math.min(b,to);
    if (hi<=lo) continue;
    const slope=(vb-va)/(b-a), slip=(sb-sa)/(b-a);
    if (!begun) {
      const offset=va+(lo-a)*slope, along=lo+sa+(lo-a)*slip;
      ctx.moveTo(x+dx*along+ox*offset,y+dy*along+oy*offset);
      begun=true;
    }
    const offset=va+(hi-a)*slope, along=hi+sa+(hi-a)*slip;
    ctx.lineTo(x+dx*along+ox*offset,y+dy*along+oy*offset);
  }
  return begun;
}

function silverCurrent(ctx, span, airGap=false) {
  ctx.strokeStyle=airGap?'rgba(81,91,201,.29)':'rgba(64,106,188,.28)';
  ctx.lineWidth=span*.145; ctx.stroke();
  ctx.strokeStyle=airGap?'#8acbff':'#69b6ef'; ctx.lineWidth=span*.054; ctx.stroke();
  ctx.strokeStyle='rgba(222,242,255,.80)'; ctx.lineWidth=span*.024; ctx.stroke();
}

export function drawWingCurrent(ctx, contacts, time, charge, far=false, strength=1) {
  if (!contacts) return;
  const [gem,bend,rim,outer,middle,inner]=contacts;
  const tip=outer||middle||inner;
  const span=Math.hypot(tip[0]-gem[0],tip[1]-gem[1]);
  if (span<4) return;
  const cycle=time/1.38+(far ? .105 : .035), phase=cycle-Math.floor(cycle);
  const strike=smooth((charge-.82)/.18), sign=far?-1:1;
  ctx.save(); ctx.globalCompositeOperation='lighter';
  ctx.lineCap='round'; ctx.lineJoin='round';
  const opacity=ctx.globalAlpha*strength;

  const rail=phase/.32;
  const railStart=clamp(rail-.69)*(1-strike), railEnd=Math.max(clamp(rail),strike);
  const back=(phase-.57)/.23, returnStart=1-clamp(back), returnEnd=1-clamp(back-.49);
  const rails=rim?[gem,bend,rim]:[gem,bend];
  ctx.beginPath();
  let gold=false;
  for (let i=1;i<rails.length;i++) {
    const start=rails[i-1], dx=rails[i][0]-start[0], dy=rails[i][1]-start[1];
    const count=rails.length-1, j=i-1;
    const forward=trace(ctx,cap,start[0],start[1],dx,dy,-dy*sign,dx*sign,clamp(railStart*count-j),clamp(railEnd*count-j));
    const backfeed=trace(ctx,cap,start[0],start[1],dx,dy,-dy*sign,dx*sign,clamp(returnStart*count-j),clamp(returnEnd*count-j));
    gold=gold||forward||backfeed;
  }
  if (gold) {
    ctx.globalAlpha=opacity*(.72+.24*charge);
    ctx.strokeStyle='rgba(215,154,67,.37)'; ctx.lineWidth=span*.11; ctx.stroke();
    ctx.strokeStyle='#ffdf9c'; ctx.lineWidth=span*.041; ctx.stroke();
  }

  ctx.beginPath();
  let live=false;
  const tips=[outer,middle,inner];
  for (let i=0; i<tips.length; i++) {
    const contact=tips[i];
    if (!contact) continue;
    const start=.90-.39*i;
    const x=gem[0]+(bend[0]-gem[0])*start, y=gem[1]+(bend[1]-gem[1])*start;
    const vx=contact[0]-x, vy=contact[1]-y, progress=(phase-.12-i*.074)/.32;
    const drawn=trace(ctx,veins[i],x,y,vx,vy,-vy*sign,vx*sign,
      clamp((progress-.77)/.76)*(1-strike),Math.max(clamp(progress),strike));
    live=live||drawn;
  }
  if (live) {
    ctx.globalAlpha=opacity*(.75+.23*charge);
    silverCurrent(ctx,span);
  }

  const landing=tip===outer?(inner||middle):(tip===middle?inner:null);
  const gap=landing?Math.hypot(landing[0]-tip[0],landing[1]-tip[1]):0;
  if (gap>=2) {
    const leader=(phase-.43)/.32, variant=Math.floor(cycle)&1;
    const tail=clamp((leader-.84)/.55)*(1-strike);
    const head=Math.max(clamp(leader*1.42),strike);
    const vx=landing[0]-tip[0], vy=landing[1]-tip[1];
    // Use the outward normal of the two tips. A straight extension of a single
    // quill folds the return over the leader and turns both into one white line.
    const direction=Math.sign(-vy*(tip[0]-gem[0])+vx*(tip[1]-gem[1]))||sign;
    const reach=Math.min(span*.89,gap*1.48)*(.68+.32*charge+.13*strike);
    const ox=-vy/gap*direction*reach, oy=vx/gap*direction*reach;
    ctx.beginPath();
    if (trace(ctx,air[variant],tip[0],tip[1],vx,vy,ox,oy,tail,head)) {
      ctx.globalAlpha=opacity*(.72+.22*charge);
      silverCurrent(ctx,span*(.87+.16*charge),true);
      const [t,lift,slip]=air[variant][5];
      if (head>t && tail<t) {
        const x=tip[0]+(t+slip)*vx+lift*ox, y=tip[1]+(t+slip)*vy+lift*oy;
        const fork=clamp((head-t)/.19);
        ctx.beginPath(); ctx.moveTo(x,y);
        ctx.lineTo(x+fork*(.11*ox-.24*vx),y+fork*(.11*oy-.24*vy));
        ctx.lineTo(x+fork*(.36*ox-.18*vx),y+fork*(.36*oy-.18*vy));
        ctx.strokeStyle='#a7daff'; ctx.lineWidth=span*.027; ctx.stroke();
      }
    }
  }
  ctx.restore();
}
