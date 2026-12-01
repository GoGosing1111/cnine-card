// The idle coat keeps native-resolution embroidery. Trim the other cels to the
// visible inlay before packing them below the two existing emissive planes.
import sharp from 'sharp';

export async function trimInlay(data, width, height, key, guard) {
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
  const ratio = key === guard ? 1 : Math.min(1, 64 / w, 72 / h);
  const tw = Math.max(1, Math.round(w * ratio)), th = Math.max(1, Math.round(h * ratio));
  const image = await sharp(data, { raw: { width, height, channels: 4 } })
    .extract({ left, top, width: w, height: h }).resize(tw, th).png().toBuffer();
  return {key, image, tw, th, crop: [left, top, w, h]};
}

export function packInlays(inlays, count, width, startY) {
  const rects = Array(count).fill(null), tiles = [];
  let x = 2, y = startY + 2, rowHeight = 0;
  for (const cel of inlays.filter(Boolean).sort((a, b) => b.th - a.th || a.key - b.key)) {
    if (x + cel.tw + 2 > width) {
      x = 2; y += rowHeight + 4; rowHeight = 0;
    }
    rects[cel.key] = [x, y, cel.tw, cel.th, ...cel.crop];
    tiles.push({input: cel.image, left: x, top: y});
    x += cel.tw + 4;
    rowHeight = Math.max(rowHeight, cel.th);
  }
  const height = Math.ceil((y + rowHeight + 2) / 2) * 2;
  return {rects, tiles, height};
}
