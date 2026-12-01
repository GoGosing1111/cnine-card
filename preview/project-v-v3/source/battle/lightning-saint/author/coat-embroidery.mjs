// Register the inlay to the dark coat on each cel. Crops also contain the moving blade
// and sometimes a large baked sword trail, so their outer bounds cannot locate the cloth.
const unit = value => Math.max(0, Math.min(1, value));

function quantile(counts, total, fraction) {
  const limit = total * fraction;
  let count = 0;
  for (let i = 0; i < counts.length; i++) {
    count += counts[i];
    if (count >= limit) return i;
  }
  return counts.length - 1;
}

export function registerCoat(src, pageWidth, [sx, sy, width, height]) {
  const fabric = new Uint8Array(width * height);
  const rows = new Uint32Array(height);
  let total = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 2; x < width - 2; x++) {
      const i = 4 * ((sy + y) * pageWidth + sx + x);
      const r = src[i], g = src[i + 1], b = src[i + 2];
      // A broad patch of opaque, low-chroma cloth. Fine blade edges and sparks
      // would otherwise pull the embroidery towards the weapon during a swing.
      if (src[i + 3] < 185 || g > 116 || r - g > 31 || g - b > 14 || b - r > 34) continue;
      if (src[i - 5] < 160 || src[i + 11] < 160) continue;
      fabric[y * width + x] = 1;
      rows[y]++;
      total++;
    }
  }
  if (total < 40) return null;
  const top = quantile(rows, total, .016), bottom = quantile(rows, total, .988);
  if (bottom - top < 12) return null;
  const heights = [0, .12, .23, .35, .45, .57, .70, .83, .94, 1];
  const bands = heights.map(fraction => {
    const center = top + fraction * (bottom - top);
    const radius = Math.max(2, (bottom - top) * .052);
    const counts = new Uint32Array(width);
    let count = 0;
    for (let y = Math.max(0, Math.floor(center - radius)); y <= Math.min(height - 1, center + radius); y++) {
      for (let x = 0; x < width; x++) {
        if (fabric[y * width + x]) { counts[x]++; count++; }
      }
    }
    return { y: center, left: quantile(counts, count, .04), right: quantile(counts, count, .96) };
  });
  const spans = new Array(height);
  let band = 0;
  for (let y = top; y <= bottom; y++) {
    while (band < bands.length - 2 && y > bands[band + 1].y) band++;
    const a = bands[band], b = bands[band + 1], t = (y - a.y) / (b.y - a.y);
    const left = a.left + t * (b.left - a.left);
    const right = a.right + t * (b.right - a.right);
    if (right > left + 2) spans[y] = { left, invWidth: 1 / (right - left), v: (y - top) / (bottom - top) };
  }
  return spans;
}

export function lightCoatThread(cloth, off, src, row, x, steel, pattern, detail, dst) {
  if (!row) return;
  const u = (x - row.left) * row.invWidth;
  if (u < 0 || u >= 1) return;
  const r = src[off], g = src[off + 1], b = src[off + 2];
  // The applied stitch disappears under hair, bright skin, the blade and any
  // slash already painted over a coat tail. Silhouette alpha comes from the cel.
  const dye = unit((151 - g) / 32) * unit((38 - (r - g)) / 14) * unit((24 - (g - b)) / 12);
  if (!dye) return;
  const px = Math.floor(u * pattern.info.width);
  const py = Math.min(pattern.info.height - 1, Math.floor(row.v * pattern.info.height));
  const p = 4 * (py * pattern.info.width + px);
  const ink = pattern.data[p + 3] / 255 * (src[off + 3] / 255) * dye * (1 - steel);
  if (!ink) return;
  // Shade the opaque braid with the folds of the original fabric. The wider,
  // dimmer emissive pass underneath it carries the travelling light.
  const shade = .66 + .32 * unit((g - 14) / 98);
  const emission = ink * .49;
  const under = cloth[off + 3] / 255 * (1 - emission);
  const alpha = emission + under;
  for (let c = 0; c < 3; c++) {
    detail[dst + c] = Math.round(pattern.data[p + c] * shade);
    cloth[off + c] = Math.round((pattern.data[p + c] * emission + cloth[off + c] * under) / alpha);
  }
  detail[dst + 3] = Math.round(255 * ink);
  cloth[off + 3] = Math.round(255 * alpha);
}
