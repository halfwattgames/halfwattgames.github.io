// Everything painted by hand in code: signs, stripes, wood, eyes, the mouth and the printed card.
import * as THREE from 'three';

export const INK = '#0f4456', CORAL = '#e8553f', CREAM = '#fff1d6', SUN = '#ffc02e', SEA = '#27b3c4';

function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h); return c;
}
export function texture(w, h, draw, { repeat, flip = false, color = true } = {}) {
  const t = new THREE.CanvasTexture(canvas(w, h, draw));
  t.flipY = flip; t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(4711);

export const candyStripe = () => texture(128, 128, (g, w, h) => {
  g.fillStyle = '#fff3dd'; g.fillRect(0, 0, w, h); g.fillStyle = CORAL;
  for (let k = -1; k < 2; k++) { g.beginPath(); g.moveTo(k * w, h); g.lineTo(k * w + w * .46, h); g.lineTo(k * w + w * 1.46, 0); g.lineTo(k * w + w, 0); g.fill(); }
}, { repeat: [1, 5] });

export const robeStripe = (n = 15) => texture(256, 64, (g, w, h) => {
  g.fillStyle = '#fffaf0'; g.fillRect(0, 0, w, h); g.fillStyle = '#4fb3dc'; g.fillRect(w * .1, 0, w * .4, h);
  g.fillStyle = '#e8553f'; g.fillRect(w * .72, 0, w * .055, h);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(20,40,60,${rnd() * .05})`; g.fillRect(rnd() * w, rnd() * h, 1, 3 + rnd() * 6); }
}, { repeat: [n, 1] });

export const curtainCloth = () => texture(512, 512, (g, w, h) => {
  g.fillStyle = '#0b5a74'; g.fillRect(0, 0, w, h);
  const star = (x, y, r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = Math.PI * i / 5 - Math.PI / 2, q = i % 2 ? r * .42 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); };
  g.fillStyle = '#e7b75a';
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const px = x * 128 + (y % 2 ? 96 : 32), py = y * 128 + 64; if ((x + y) % 3 === 0) { g.beginPath(); g.arc(px, py, 17, .6, 5.1); g.arc(px + 8, py - 3, 13, 4.9, .8, true); g.fill(); } else star(px, py, (x + y) % 3 === 1 ? 15 : 9); }
}, { repeat: [3, 2.6] });

export const shellTint = () => texture(64, 512, (g, w, h) => {
  const l = g.createLinearGradient(0, h, 0, 0); l.addColorStop(0, '#fff0d8'); l.addColorStop(.3, '#ffc3a0'); l.addColorStop(.72, '#ff7f66'); l.addColorStop(1, '#f2604a'); g.fillStyle = l; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) { const y = h * (1 - (i / 26) ** .8); g.fillStyle = `rgba(${i % 2 ? '255,235,215' : '180,50,40'},${.05 + rnd() * .1})`; g.fillRect(0, y, w, 2 + rnd() * 9); }
});

export const planks = () => texture(1024, 1024, (g, w, h) => {
  const rows = 8, rh = h / rows;
  for (let r = 0; r < rows; r++) {
    const b = 178 + rnd() * 34, warm = rnd() * 16; g.fillStyle = `rgb(${b + 8},${b - 2 - warm * .3},${b - 18 - warm})`; g.fillRect(0, r * rh, w, rh);
    for (let i = 0; i < 95; i++) { const y = r * rh + rnd() * rh, x = rnd() * w, len = 120 + rnd() * 700; g.strokeStyle = `rgba(${rnd() > .4 ? '86,66,48' : '255,246,230'},${.05 + rnd() * .16})`; g.lineWidth = .6 + rnd() * 1.6; for (const o of [0, -w]) { g.beginPath(); g.moveTo(x + o, y); g.bezierCurveTo(x + o + len * .3, y + rnd() * 5 - 2.5, x + o + len * .6, y + rnd() * 5 - 2.5, x + o + len, y + rnd() * 3 - 1.5); g.stroke(); } }
    if (rnd() > .3) { const x = rnd() * w * .8 + 80, y = r * rh + rh * (.3 + rnd() * .4); for (let k = 7; k > 0; k--) { g.strokeStyle = `rgba(84,60,42,${.12 + (7 - k) * .05})`; g.lineWidth = 1.6; g.beginPath(); g.ellipse(x, y, k * 6.5, k * 2.9, 0, 0, 7); g.stroke(); } }
  }
}, { repeat: [1, 1] });

export const sandDollar = () => texture(512, 512, (g, w) => {
  const c = w / 2; g.fillStyle = '#f6ead2'; g.fillRect(0, 0, w, w); g.translate(c, c);
  const r = g.createRadialGradient(0, 0, 20, 0, 0, c); r.addColorStop(0, '#fff8e8'); r.addColorStop(1, '#e2cda4'); g.fillStyle = r; g.beginPath(); g.arc(0, 0, c, 0, 7); g.fill();
  for (let i = 0; i < 5; i++) { g.save(); g.rotate(i * Math.PI * 2 / 5); g.strokeStyle = '#a98553'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, -30); g.bezierCurveTo(-52, -80, -34, -158, 0, -166); g.bezierCurveTo(34, -158, 52, -80, 0, -30); g.stroke(); g.fillStyle = '#b8935f'; for (let k = 0; k < 7; k++) for (const s of [-1, 1]) { g.beginPath(); g.arc(s * (10 + 13 * Math.sin(k / 6 * 3)), -52 - k * 16, 3, 0, 7); g.fill(); } g.restore(); }
  g.fillStyle = '#a98553'; g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill();
});

export function panelArt(font = 'Shrikhand', caps = 'Josefin Sans') {
  return texture(1280, 890, (g, w, h) => {
    g.fillStyle = CREAM; g.fillRect(0, 0, w, h); const hx = w / 2, hy = h * .66;
    for (let i = 0; i < 26; i++) { g.fillStyle = i % 2 ? '#ffd98a' : '#ffecc4'; g.beginPath(); g.moveTo(hx, hy); g.arc(hx, hy, w, Math.PI * (1 + i / 26), Math.PI * (1 + (i + 1) / 26)); g.fill(); }
    g.fillStyle = SUN; g.beginPath(); g.arc(hx, hy, 172, Math.PI, 0); g.fill(); g.strokeStyle = CORAL; g.lineWidth = 9; g.beginPath(); g.arc(hx, hy, 190, Math.PI, 0); g.stroke();
    const wave = (y, col, amp, n, ph) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) { const t = x / w * n + ph, f = t - Math.floor(t); g.lineTo(x, y - amp * Math.pow(Math.sin(Math.PI * f), .7)); } g.lineTo(w, h); g.fill(); };
    wave(h * .7, SEA, 34, 7, 0); wave(h * .765, '#1d93a8', 34, 7, .5); wave(h * .835, INK, 34, 7, 0);
    g.textAlign = 'center'; g.fillStyle = CORAL; g.font = `124px "${font}"`; g.fillText('Your fortune', hx, 190);
    g.fillStyle = INK; g.font = `600 46px "${caps}"`; g.letterSpacing = '7px'; g.fillText('LOVE, NAPS AND DINNER PLANS', hx, 262);
    g.fillStyle = CREAM; g.font = `700 52px "${caps}"`; g.letterSpacing = '9px'; g.fillText('ONE SAND DOLLAR', hx, h - 46); g.letterSpacing = '0px';
    for (let i = 0; i < 5200; i++) { g.fillStyle = rnd() > .5 ? `rgba(255,250,238,${rnd() * .22})` : `rgba(70,45,25,${rnd() * .1})`; const s = rnd() * 2.6; g.fillRect(rnd() * w, rnd() * h, s, s); }
    g.strokeStyle = 'rgba(120,80,40,.25)'; g.lineWidth = 26; g.strokeRect(0, 0, w, h);
  }, { flip: true });
}

export const plateText = () => texture(1024, 180, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.fillStyle = '#3a2208'; g.textAlign = 'center'; g.font = '700 25px "Josefin Sans"'; g.letterSpacing = '4px';
  g.fillText('TAKE YOUR CARD', 384, 164);
}, { flip: true });

export const glassArt = () => texture(1024, 1024, (g, w, h) => {
  g.clearRect(0, 0, w, h); const s = g.createLinearGradient(0, 0, w, h);
  s.addColorStop(.18, 'rgba(255,255,255,0)'); s.addColorStop(.24, 'rgba(255,255,255,.055)'); s.addColorStop(.33, 'rgba(255,255,255,.045)'); s.addColorStop(.36, 'rgba(255,255,255,0)'); s.addColorStop(.4, 'rgba(255,255,255,0)'); s.addColorStop(.43, 'rgba(255,255,255,.04)'); s.addColorStop(.46, 'rgba(255,255,255,0)');
  g.fillStyle = s; g.fillRect(0, 0, w, h);
  g.save(); g.translate(168, h - 128); g.rotate(-.05); g.fillStyle = '#fff4dc'; g.beginPath(); g.roundRect(-116, -50, 232, 100, 12); g.fill(); g.strokeStyle = CORAL; g.lineWidth = 5; g.stroke(); g.fillStyle = INK; g.textAlign = 'center'; g.font = '700 27px "Josefin Sans"'; g.fillText('PLEASE DO NOT', 0, -8); g.fillText('TAP THE GLASS', 0, 26); g.restore();
}, { flip: true });

// ---- Sol's mouth: open 0..1, smile -1..1, wide 0..1 ----
export class Mouth {
  constructor() { this.c = document.createElement('canvas'); this.c.width = 640; this.c.height = 384; this.g = this.c.getContext('2d'); this.tex = new THREE.CanvasTexture(this.c); this.tex.flipY = false; this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8; this.key = ''; }
  set(open, smile, wide) {
    const key = [open, smile, wide].map(v => v.toFixed(2)).join(); if (key === this.key) return; this.key = key;
    const g = this.g, cx = 320, cy = 178, w = 92 + 62 * wide - 22 * open * (1 - wide), k = smile * 46, o = open * 128; g.clearRect(0, 0, 640, 384); g.lineJoin = g.lineCap = 'round';
    const L = [cx - w, cy - k * .62], R = [cx + w, cy - k * .62]; g.beginPath(); g.moveTo(...L); g.bezierCurveTo(cx - w * .5, cy + k * .8 - o * .2, cx + w * .5, cy + k * .8 - o * .2, ...R);
    if (open > .03) {
      g.bezierCurveTo(cx + w * .92, cy + k * .5 + o * 1.12, cx - w * .92, cy + k * .5 + o * 1.12, ...L); g.closePath(); g.save(); g.clip(); g.fillStyle = '#5e1210'; g.fillRect(0, 0, 640, 384);
      g.fillStyle = '#ef6a5b'; g.beginPath(); g.ellipse(cx + 6, cy + k * .5 + o * 1.02, w * .62, o * .42 + 6, 0, 0, 7); g.fill();
      if (open > .2) { g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(cx - w * .62, cy + k * .2 - o * .3 - 14, w * 1.24, 22 + o * .24, 12); g.fill(); }
      g.restore();
    }
    g.strokeStyle = '#8a3206'; g.lineWidth = 13; g.stroke();
    if (smile > .15) { g.lineWidth = 9; for (const [p, s] of [[L, -1], [R, 1]]) { g.beginPath(); g.arc(p[0] - s * 2, p[1] - 3, 16, s > 0 ? -.9 : Math.PI - .55, s > 0 ? .55 : Math.PI + .9); g.stroke(); } }
    this.tex.needsUpdate = true;
  }
}

// ---- the printed card, also used for the saved picture ----
export function solStamp(g, x, y, r, ink = INK, hot = CORAL) {
  g.save(); g.translate(x, y); g.fillStyle = hot;
  for (let i = 0; i < 14; i++) { g.save(); g.rotate(i * Math.PI / 7); const L = i % 2 ? r * 1.42 : r * 1.68; g.beginPath(); g.moveTo(-r * .2, -r * 1.08); g.quadraticCurveTo(-r * .1, -L, 0, -L); g.quadraticCurveTo(r * .1, -L, r * .2, -r * 1.08); g.fill(); g.restore(); }
  g.fillStyle = SUN; g.beginPath(); g.arc(r * .03, r * .03, r, 0, 7); g.fill(); g.strokeStyle = ink; g.lineWidth = r * .075; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke();
  g.fillStyle = ink; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * r * .38, -r * .16, r * .31, r * .26, 0, 0, 7); g.fill(); g.lineWidth = r * .07; g.beginPath(); g.moveTo(s * r * .68, -r * .2); g.lineTo(s * r * .95, -r * .26); g.stroke(); g.beginPath(); g.arc(s * r * .4, -r * .42, r * .24, Math.PI * 1.2, Math.PI * 1.8); g.stroke(); }
  g.beginPath(); g.moveTo(-r * .1, -r * .2); g.lineTo(r * .1, -r * .2); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = r * .05; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * r * .38 - r * .14, -r * .08); g.lineTo(s * r * .38, -r * .28); g.stroke(); }
  g.strokeStyle = ink; g.lineWidth = r * .075; g.lineCap = 'round'; g.beginPath(); g.moveTo(-r * .34, r * .34); g.quadraticCurveTo(r * .06, r * .62, r * .44, r * .26); g.stroke(); g.restore();
}
export function wrap(g, text, max) { const out = []; let l = ''; for (const w of text.split(' ')) { const t = l ? l + ' ' + w : w; if (g.measureText(t).width > max && l) { out.push(l); l = w; } else l = t; } out.push(l); return out; }
export function drawCard(f, no) {
  return canvas(1000, 1400, (g, w, h) => {
    g.fillStyle = '#fbeccb'; g.fillRect(0, 0, w, h); const v = g.createRadialGradient(w / 2, h / 2, 300, w / 2, h / 2, 900); v.addColorStop(0, 'rgba(255,250,235,.6)'); v.addColorStop(1, 'rgba(196,140,70,.28)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
    g.strokeStyle = INK; g.lineWidth = 8; const b = 44, c = 56; g.beginPath(); g.moveTo(b + c, b); g.lineTo(w - b - c, b); g.arc(w - b, b, c, Math.PI, Math.PI / 2, true); g.lineTo(w - b, h - b - c); g.arc(w - b, h - b, c, -Math.PI / 2, Math.PI, true); g.lineTo(b + c, h - b); g.arc(b, h - b, c, 0, -Math.PI / 2, true); g.lineTo(b, b + c); g.arc(b, b, c, Math.PI / 2, 0, true); g.closePath(); g.stroke();
    g.strokeStyle = CORAL; g.lineWidth = 3; g.strokeRect(b + 28 + c * .6, b + 24, w - 2 * b - 56 - c * 1.2, h - 2 * b - 48);
    solStamp(g, w / 2, 270, 88); g.textAlign = 'center'; g.font = '92px Shrikhand'; g.fillStyle = 'rgba(232,85,63,.95)'; g.fillText('Sol says', w / 2 + 4, 528 + 4); g.fillStyle = INK; g.fillText('Sol says', w / 2, 528);
    let s = 74, L; do { g.font = `500 ${s}px "Zilla Slab"`; L = wrap(g, f.text, 730); s -= 3; } while (L.length * s * 1.24 > 400 && s > 40);
    const lh = (s + 3) * 1.22; let y = 800 - (L.length - 1) * lh / 2; g.fillStyle = '#1b2b33'; for (const l of L) { g.fillText(l, w / 2, y); y += lh; }
    g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); for (let x = 0; x <= 520; x += 4) g.lineTo(240 + x, 1052 - Math.abs(Math.sin(x / 520 * Math.PI * 8)) * 15); g.stroke();
    g.font = '600 34px "Josefin Sans"'; g.letterSpacing = '4px'; g.fillStyle = CORAL; g.fillText(f.k1.toUpperCase(), w * .31, 1130); g.fillText(f.k2.toUpperCase(), w * .69, 1130); g.letterSpacing = '0px'; g.fillStyle = INK; g.font = '600 46px "Zilla Slab"'; g.fillText(f.v1, w * .31, 1190); g.fillText(f.v2, w * .69, 1190);
    g.font = '600 28px "Josefin Sans"'; g.letterSpacing = '3px'; g.fillStyle = 'rgba(15,68,86,.75)'; g.fillText('CARD NO. ' + String(no).padStart(4, '0'), w / 2, 1284); g.letterSpacing = '0px';
    const n = 9000; for (let i = 0; i < n; i++) { const a = Math.random(); g.fillStyle = a > .5 ? `rgba(255,248,228,${Math.random() * .35})` : `rgba(110,75,35,${Math.random() * .08})`; const q = Math.random() * 2.4; g.fillRect(Math.random() * w, Math.random() * h, q, q); }
  });
}
