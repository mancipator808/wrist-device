import * as THREE from 'three';
export const SLOTS = 10;
const HUES = [18, 42, 190, 265, 330, 5, 60, 210, 300, 160];
export const slotColor = (i) => new THREE.Color().setHSL(HUES[i % SLOTS] / 360, 0.85, 0.62);

// Placeholder: a numbered rosette with a different petal count per slot.
function placeholder(ctx, i) {
  const petals = 3 + i, c = 128;
  ctx.strokeStyle = '#' + slotColor(i).getHexString(); ctx.lineWidth = 7;
  ctx.beginPath();
  for (let k = 0; k <= 360; k++) {
    const a = (k / 180) * Math.PI, r = 98 + 14 * Math.cos(a * petals);
    ctx.lineTo(c + Math.sin(a) * r, c - Math.cos(a) * r);
  }
  ctx.closePath(); ctx.stroke();
  ctx.fillStyle = '#fff6ea'; ctx.font = '600 104px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), c, c + 6);
}

export function nameFromFile(file) {
  const base = file.split('/').pop().replace(/\.[^.]+$/, '');
  return base.replace(/^\d+[\s._-]*/, '').replace(/[_-]+/g, ' ').trim() || base;
}
export const sortIcons = (files) => [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

async function drawImage(ctx, blob) {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const w = img.naturalWidth || 256, h = img.naturalHeight || 256, s = 236 / Math.max(w, h);
    ctx.drawImage(img, 128 - (w * s) / 2, 128 - (h * s) / 2, w * s, h * s);
    // A dark cut-out would vanish on the dark dial, so show it in light ink instead.
    const d = ctx.getImageData(0, 0, 256, 256).data; let lum = 0, solid = 0, clear = 0;
    for (let p = 0; p < d.length; p += 16) {
      if (d[p + 3] > 128) { lum += 0.3 * d[p] + 0.59 * d[p + 1] + 0.11 * d[p + 2]; solid++; } else clear++;
    }
    if (solid && clear > solid * 0.35 && lum / solid < 60) {
      ctx.globalCompositeOperation = 'source-in'; ctx.fillStyle = '#fff6ea';
      ctx.fillRect(0, 0, 256, 256); ctx.globalCompositeOperation = 'source-over';
    }
  } finally { URL.revokeObjectURL(url); }
}

// icon: { name, blob } or undefined
export async function makeSlot(i, icon) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  let name = `Slot ${i + 1}`, custom = false;
  if (icon) {
    try { await drawImage(ctx, icon.blob); name = icon.name; custom = true; }
    catch { ctx.clearRect(0, 0, 256, 256); }
  }
  if (!custom) placeholder(ctx, i);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  return { name, canvas, texture, custom, failed: !!icon && !custom, color: slotColor(i) };
}
