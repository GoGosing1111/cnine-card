// The idle coat keeps native-resolution embroidery. Trim the other cels to the
// visible inlay before packing them below the two existing emissive planes.
import sharp from 'sharp';

// Warp only the loose end of the painted silk. The sewn end stays registered
// throughout the twelve-frame loop, including the wrap from the last cel to the first.
export async function packCoatTrains(source, layout) {
  const {width, height, frames, columns, gap} = layout;
  const fabric = await sharp(source).resize(width, height, {fit:'fill'}).ensureAlpha().raw().toBuffer();
  const tiles = [];
  for (let frame = 0; frame < frames; frame++) {
    const phase = 2 * Math.PI * frame / frames;
    const data = Buffer.alloc(fabric.length);
    for (let x = 0; x < width; x++) {
      const u = x / (width - 1);
      const bend = u * (4.3 * Math.sin(phase - 4.5*u) + 1.8 * Math.sin(2*phase - 7*u));
      const spread = 1 + .13 * u * Math.sin(phase - 3*u);
      for (let y = 0; y < height; y++) {
        const sy = (y - height/2 - bend) / spread + height/2;
        if (sy < 0 || sy >= height-1) continue;
        const lo = Math.floor(sy), t = sy-lo;
        const a = 4 * (lo*width+x), b = a+width*4, dst = 4 * (y*width+x);
        const aa = (1-t)*fabric[a+3], ab = t*fabric[b+3], alpha = aa+ab;
        if (alpha < .5) continue;
        for (let c=0;c<3;c++) data[dst+c] = Math.round((aa*fabric[a+c]+ab*fabric[b+c])/alpha);
        data[dst+3] = Math.round(alpha);
      }
    }
    const input = await sharp(data,{raw:{width,height,channels:4}}).png().toBuffer();
    tiles.push({input, left:layout.x+(frame%columns)*(width+gap), top:layout.y+Math.floor(frame/columns)*(height+gap)});
  }
  return tiles;
}

export async function trimInlay(data, width, height, key, guard, pins, wings) {
  let left = width, right = -1, top = height, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[4 * (y * width + x) + 3] < 8) continue;
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
  }
  if (right < left) return null;
  const w = right - left + 1, h = bottom - top + 1;
  // Small combo cels are enlarged in game. Preserve their original thread width.
  const ratio = key === guard ? 1 : Math.min(1, 62 / w, 69 / h);
  const tw = Math.max(1, Math.round(w * ratio)), th = Math.max(1, Math.round(h * ratio));
  const image = await sharp(data, { raw: { width, height, channels: 4 } })
    .extract({ left, top, width: w, height: h }).resize(tw, th).png().toBuffer();
  return {key, image, tw, th, crop: [left, top, w, h], pins, wings};
}

export function packInlays(inlays, count, width, startY) {
  const rects = Array(count).fill(null), tiles = [];
  let x = 2, y = startY + 2, rowHeight = 0;
  for (const cel of inlays.filter(Boolean).sort((a, b) => b.th - a.th || a.key - b.key)) {
    if (x + cel.tw + 2 > width) {
      x = 2; y += rowHeight + 4; rowHeight = 0;
    }
    rects[cel.key] = [x, y, cel.tw, cel.th, ...cel.crop, cel.pins, cel.wings];
    tiles.push({input: cel.image, left: x, top: y});
    x += cel.tw + 4;
    rowHeight = Math.max(rowHeight, cel.th);
  }
  const height = Math.ceil((y + rowHeight + 2) / 2) * 2;
  return {rects, tiles, height};
}
