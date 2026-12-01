// Remap the original luminance of each fold from ink navy through indigo to silver violet.
const indigo = [
  [0,4,8,19], [16,10,18,42], [34,22,38,81], [54,42,65,122],
  [77,66,90,151], [105,97,119,178], [145,137,154,201], [205,188,197,222], [255,226,230,241],
];
const palette = Array.from({length:256}, (_,level) => {
  const hi = Math.max(1, indigo.findIndex(stop => stop[0] >= level));
  const a = indigo[hi-1], b = indigo[hi], t = (level-a[0])/(b[0]-a[0]);
  return a.slice(1).map((channel,i) => channel + (b[i+1]-channel)*t);
});
function ramp(lo, hi, value) {
  const u = Math.max(0, Math.min(1, (value-lo)/(hi-lo)));
  return u*u*(3-2*u);
}

// The banks contain both baked slashes and the actor. Register the costume per cel and
// protect the blade's full bevel, including dark steel the colour key alone cannot reject.
export function paintDyeCell(layer, source, stride, rect, spans, blade, guardMask) {
  const [sx,sy,w,h] = rect;
  let dx=0, dy=0, length=0;
  if (blade) {
    dx=blade[2]-blade[0]; dy=blade[3]-blade[1]; length=Math.hypot(dx,dy);
    if (length) { dx/=length; dy/=length; }
  }
  for (let y=0; y<h; y++) {
    const row = spans?.[y];
    if (!row && !guardMask) continue;
    for (let x=0; x<w; x++) {
      const off=4*((sy+y)*stride+sx+x);
      if (!source[off+3]) continue;
      const r=source[off], g=source[off+1], b=source[off+2];
      const warm=r-g, amber=g-b;
      let coverage;
      if (guardMask) {
        coverage=guardMask[y*w+x]/255;
      } else {
        const u=(x-row.left)*row.invWidth, v=row.v;
        const center=1-ramp(.23,.53,Math.abs(u-.5));
        coverage=ramp(-.45,-.19,u)*(1-ramp(1.19,1.45,u))*(1-ramp(.82+.09*center,.90+.075*center,v));
        // Bright sword arcs can cross the torso. Skin and hair are warmer than the
        // shoulder plates, even on the small foreshortened combo cels.
        coverage*=1-(1-ramp(.15,.41,v))*ramp(8,25,warm)*ramp(34,85,g);
      }
      if (!coverage) continue;
      if (!guardMask && length) {
        const bx=x-blade[0], by=y-blade[1], along=bx*dx+by*dy;
        if (along>0 && along<length+1) coverage*=ramp(blade[4]*.86,blade[4]*1.28+1,Math.abs(by*dx-bx*dy));
      }
      coverage*=1-ramp(12,36,amber)*ramp(62,144,g);
      coverage*=1-ramp(151,202,g);
      // Keep deep shadows in the copper brocade but bring its lit threads into the lining palette.
      const lining=ramp(9,42,warm);
      const level=Math.min(255,Math.round(.28*r+.58*g+.14*b+lining*8));
      const color=palette[level];
      const violet=lining*ramp(13,62,level);
      layer[off]=Math.round(color[0]+17*violet);
      layer[off+1]=Math.round(color[1]-5*violet);
      layer[off+2]=Math.round(color[2]+10*violet);
      layer[off+3]=Math.round(coverage*source[off+3]);
    }
  }
}

export function transferDye(source, layer) {
  // The mask is sampled in premultiplied space on resize. Dividing by the original
  // silhouette coverage applies pigment all the way to the edge without growing it.
  for (let i=0; i<source.length; i+=4) {
    if (!layer[i+3] || !source[i+3]) continue;
    const mix=Math.min(1,layer[i+3]/source[i+3]);
    for (let channel=0; channel<3; channel++) {
      source[i+channel]=Math.round(source[i+channel]+(layer[i+channel]-source[i+channel])*mix);
    }
  }
  return source;
}
