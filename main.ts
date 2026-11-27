// Rebuild news27: "The World in One Day" — 27 November 2026 (32 stories, 7 regions).
// New vector-font renderer (Gate 0 prototype lineage): hand-built stroke font,
// 4x supersampling -> genuinely anti-aliased. Node 22 stdlib only, no network.
// Writes entry.png to $MAKEFUN_OUTPUT_DIR or /output. Deterministic.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const W = 1024, H = 1024, SS = 4, SW = W * SS, SH = H * SS;
const buf = new Uint8Array(SW * SH * 3);

const PAPER = [247, 243, 232], INK = [20, 20, 20], NAVY = [16, 35, 63];
const RED = [179, 38, 30], GOLD = [201, 162, 39], TEAL = [15, 118, 110];
const WHITE = [255, 255, 255], GREY = [90, 90, 86], LGREY = [200, 192, 172];
const CARD = [255, 253, 247], SKY = [168, 190, 205], SAGE = [178, 190, 168];
const DARK = [24, 32, 48], CREAM = [250, 246, 236], SAND = [232, 226, 205];
const BLUE2 = [58, 90, 130], PINK = [240, 214, 210];

function fillAll(c) { for (let i = 0; i < SW * SH; i++) { buf[i * 3] = c[0]; buf[i * 3 + 1] = c[1]; buf[i * 3 + 2] = c[2]; } }
function px(x, y, c) { if (x < 0 || y < 0 || x >= SW || y >= SH) return; const i = (y * SW + x) * 3; buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; }
function rect(x, y, w, h, c) {
  const x0 = Math.max(0, Math.round(x * SS)), y0 = Math.max(0, Math.round(y * SS));
  const x1 = Math.min(SW, Math.round((x + w) * SS)), y1 = Math.min(SH, Math.round((y + h) * SS));
  for (let yy = y0; yy < y1; yy++) { let i = (yy * SW + x0) * 3; for (let xx = x0; xx < x1; xx++) { buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; i += 3; } }
}
function disc(cx, cy, r, c) {
  const x0 = Math.max(0, Math.floor((cx - r) * SS)), x1 = Math.min(SW - 1, Math.ceil((cx + r) * SS));
  const y0 = Math.max(0, Math.floor((cy - r) * SS)), y1 = Math.min(SH - 1, Math.ceil((cy + r) * SS));
  const ccx = cx * SS, ccy = cy * SS, rr = r * SS;
  for (let y = y0; y <= y1; y++) { const dy = y - ccy; for (let x = x0; x <= x1; x++) { const dx = x - ccx; if (dx * dx + dy * dy <= rr * rr) { const i = (y * SW + x) * 3; buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; } } }
}
function seg(x0, y0, x1, y1, w, c) {
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
  const r = w / 2, step = Math.max(0.35, r * 0.55);
  const n = Math.max(1, Math.ceil(len / step));
  for (let i = 0; i <= n; i++) { const t = i / n; disc(x0 + dx * t, y0 + dy * t, r, c); }
}
function polyline(pts, w, c, close) {
  for (let i = 0; i < pts.length - 1; i++) seg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], w, c);
  if (close && pts.length > 2) seg(pts[pts.length - 1][0], pts[pts.length - 1][1], pts[0][0], pts[0][1], w, c);
}
function fillPoly(pts, c) {
  let minY = 1e9, maxY = -1e9;
  for (const p of pts) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
  const y0 = Math.max(0, Math.floor(minY * SS)), y1 = Math.min(SH - 1, Math.ceil(maxY * SS));
  for (let y = y0; y <= y1; y++) {
    const fy = (y + 0.5) / SS, xs = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if ((a[1] <= fy && b[1] > fy) || (b[1] <= fy && a[1] > fy)) xs.push(a[0] + (fy - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const xa = Math.max(0, Math.round(xs[k] * SS)), xb = Math.min(SW, Math.round(xs[k + 1] * SS));
      let i = (y * SW + xa) * 3;
      for (let x = xa; x < xb; x++) { buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; i += 3; }
    }
  }
}
function ring(cx, cy, r, w, c) {
  const n = Math.max(24, Math.ceil(r * 6));
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; disc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, w / 2, c); }
}
function dashed(x0, y0, x1, y1, w, c, dash, gap) {
  const len = Math.hypot(x1 - x0, y1 - y0); let d = 0;
  while (d < len) { const t0 = d / len, t1 = Math.min(1, (d + dash) / len);
    seg(x0 + (x1 - x0) * t0, y0 + (y1 - y0) * t0, x0 + (x1 - x0) * t1, y0 + (y1 - y0) * t1, w, c); d += dash + gap; }
}
function roundRect(x, y, w, h, r, c) {
  rect(x + r, y, w - 2 * r, h, c); rect(x, y + r, w, h - 2 * r, c);
  disc(x + r, y + r, r, c); disc(x + w - r, y + r, r, c); disc(x + r, y + h - r, r, c); disc(x + w - r, y + h - r, r, c);
}

// ---- PNG encode (filter 0, zlib level 9) ----
const CRC_TABLE = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1); t[n] = c; } return t; })();
function crc32(b) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) { const out = Buffer.alloc(12 + data.length); out.writeUInt32BE(data.length, 0); out.write(type, 4, 'ascii'); Buffer.from(data).copy(out, 8); out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'ascii'), Buffer.from(data)])), 8 + data.length); return out; }
function encodePNG() {
  const small = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    small[y * (1 + W * 3)] = 0;
    for (let x = 0; x < W; x++) {
      let r = 0, g = 0, b = 0;
      for (let dy = 0; dy < SS; dy++) for (let dx = 0; dx < SS; dx++) { const i = ((y * SS + dy) * SW + x * SS + dx) * 3; r += buf[i]; g += buf[i + 1]; b += buf[i + 2]; }
      const o = y * (1 + W * 3) + 1 + x * 3, n = SS * SS;
      small[o] = Math.round(r / n); small[o + 1] = Math.round(g / n); small[o + 2] = Math.round(b / n);
    }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const idat = deflateSync(small, { level: 9 });
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

// ---- Stroke font: glyphs in a 0..12 x 0..11 grid, P() maps to pixel space ----
// Reviser fix: advance factor 1.0 — glyphs span the full 12-unit grid, so
// any factor below 1.0 overlaps neighbouring strokes (masthead/heroes were
// illegible at 0.86); euro glyph added; wider 'l' advance.
const HX = 1.0;
const GLYPHS = {
  'A': ['M0,11 L6,0 L12,11 M2.5,7 L9.5,7'], 'B': ['M1.5,11 L1.5,0 L8,0 Q12,0 12,2.8 Q12,5.5 8,5.5 L1.5,5.5 M1.5,5.5 L8.5,5.5 Q12.5,5.5 12.5,8.2 Q12.5,11 8.5,11 L1.5,11'],
  'C': ['M11,2 Q8,0 5.5,0 Q0.5,0 0.5,5.5 Q0.5,11 5.5,11 Q8,11 11,9'], 'D': ['M1.5,11 L1.5,0 L7,0 Q12.5,0 12.5,5.5 Q12.5,11 7,11 L1.5,11'],
  'E': ['M11,0 L1.5,0 L1.5,11 L11,11 M1.5,5.5 L9,5.5'], 'F': ['M1.5,11 L1.5,0 L11,0 M1.5,5.5 L9,5.5'],
  'G': ['M11,2 Q8,0 5.5,0 Q0.5,0 0.5,5.5 Q0.5,11 5.5,11 Q9,11 11,9 L11,6 L6,6'], 'H': ['M1.5,0 L1.5,11 M10.5,0 L10.5,11 M1.5,5.5 L10.5,5.5'],
  'I': ['M6,0 L6,11 M3,0 L9,0 M3,11 L9,11'], 'J': ['M9,0 L9,8 Q9,11 5.5,11 Q2,11 2,8'],
  'K': ['M1.5,0 L1.5,11 M10.5,0 L1.5,5.5 L11,11'], 'L': ['M1.5,0 L1.5,11 L11,11'],
  'M': ['M1,11 L1,0 L6,7 L11,0 L11,11'], 'N': ['M1.5,11 L1.5,0 L10.5,11 L10.5,0'],
  'O': ['M6,0 Q0.5,0 0.5,5.5 Q0.5,11 6,11 Q11.5,11 11.5,5.5 Q11.5,0 6,0'], 'P': ['M1.5,11 L1.5,0 L8,0 Q12,0 12,2.8 Q12,5.5 8,5.5 L1.5,5.5'],
  'Q': ['M6,0 Q0.5,0 0.5,5.5 Q0.5,11 6,11 Q8,11 9.5,10 L12,12.5'], 'R': ['M1.5,11 L1.5,0 L8,0 Q12,0 12,2.8 Q12,5.5 8,5.5 L1.5,5.5 M8,5.5 L12,11'],
  'S': ['M11,2 Q9,0 6,0 Q1.5,0 1.5,2.8 Q1.5,5.5 6,5.5 Q10.5,5.5 10.5,8.2 Q10.5,11 6,11 Q3,11 1,9'],
  'T': ['M0.5,0 L11.5,0 M6,0 L6,11'], 'U': ['M1.5,0 L1.5,8 Q1.5,11 6,11 Q10.5,11 10.5,8 L10.5,0'],
  'V': ['M1,0 L6,11 L11,0'], 'W': ['M1,0 L3,11 L6,5 L9,11 L11,0'], 'X': ['M1,0 L11,11 M11,0 L1,11'],
  'Y': ['M1,0 L6,5.5 L11,0 M6,5.5 L6,11'], 'Z': ['M0.5,0 L11.5,0 L0.5,11 L11.5,11'],
  'a': ['M6,3.5 Q2.5,3.5 2.5,7.2 Q2.5,11 6,11 Q9.5,11 9.5,7.2 Q9.5,3.5 6,3.5 M10.2,3.5 L10.2,11'],
  'b': ['M1.5,0 L1.5,11 M1.5,6 Q1.5,3 5,3 Q9,3 9,7 Q9,11 5,11 Q2,11 1.5,9'], 'c': ['M10,4.5 Q8.5,3 6,3 Q3,3 3,7 Q3,11 6,11 Q8.5,11 10,9.5'],
  'd': ['M10.5,0 L10.5,11 M10.5,6 Q10.5,3 7,3 Q3,3 3,7 Q3,11 7,11 Q10,11 10.5,9'], 'e': ['M10.5,7 Q10,3 6,3 Q2.5,3 2.5,7 Q2.5,11 6,11 Q9,11 10.5,9 L2.5,7'],
  'f': ['M7,11 L7,1.5 Q7,0 8.5,0 L11,0 M4,4 L10,4'], 'g': ['M10.5,3 L10.5,11 Q10.5,14 6,14 Q2.5,14 1.5,11.5 M10.5,7 Q10.5,3 6.5,3 Q3,3 3,7 Q3,11 6.5,11 Q10.5,11 10.5,7'],
  'h': ['M1.5,0 L1.5,11 M1.5,6.5 Q2,3 5.5,3 Q9,3 9,6 L9,11'], 'i': ['M6,3 L6,11 M6,0.5 L6,0.6'],
  'j': ['M8,3 L8,11 Q8,14 4.5,14 M8,0.5 L8,0.6'], 'k': ['M1.5,0 L1.5,11 M9.5,3 L1.5,7.5 L10.5,11'],
  'l': ['M5.5,0 L5.5,11'], 'm': ['M1,11 L1,3.5 Q2,3 3.5,3 Q5.5,3 6,5 Q6.5,3 8.5,3 Q11,3 11,5.5 L11,11 M6,5 L6,11'],
  'n': ['M1.5,11 L1.5,3.5 Q2.5,3 4.5,3 Q8,3 8,6.5 L8,11'], 'o': ['M6,3 Q2.5,3 2.5,7 Q2.5,11 6,11 Q9.5,11 9.5,7 Q9.5,3 6,3'],
  'p': ['M1.5,3 L1.5,14 M1.5,7 Q1.5,3 5,3 Q9,3 9,7 Q9,11 5,11 Q2,11 1.5,9'], 'q': ['M10.5,3 L10.5,14 M10.5,7 Q10.5,3 7,3 Q3,3 3,7 Q3,11 7,11 Q10,11 10.5,9'],
  'r': ['M1.5,11 L1.5,3.5 Q2.5,3 5,3 Q8,3 9,5'], 's': ['M10,4.5 Q8.5,3 6,3 Q3,3 3,5 Q3,7 6,7 Q9,7 9,9 Q9,11 6,11 Q3.5,11 2,9.5'],
  't': ['M6,0.5 L6,10.5 Q6,11.5 8,11.5 L10.5,11.5 M2.5,4 L9.5,4'], 'u': ['M1.5,3 L1.5,8 Q1.5,11 5.5,11 Q9.5,11 9.5,8 L9.5,3 M9.5,8 L9.5,11'],
  'v': ['M1,3 L5.5,11 L10,3'], 'w': ['M1,3 L3,11 L5.5,6 L8,11 L10,3'], 'x': ['M1.5,3 L9.5,11 M9.5,3 L1.5,11'],
  'y': ['M1.5,3 L5.5,8 L9.5,3 M5.5,8 L5.5,14 Q5.5,15 3,15'], 'z': ['M1.5,3 L9.5,3 L1.5,11 L9.5,11'],
  '0': ['M6,0 Q1,0 1,5.5 Q1,11 6,11 Q11,11 11,5.5 Q11,0 6,0 M2.5,3 L9.5,8'], '1': ['M6,0 L6,11 M3,11 L9,11 M6,0 L3,3'],
  '2': ['M1.5,3 Q1.5,0 6,0 Q10.5,0 10.5,3 Q10.5,6 6,8 L1.5,11 L10.5,11'], '3': ['M2,1 Q6,0 9,1 Q11,2.5 9,4.5 Q11,6.5 9,9 Q6,11 2,10 M6,5.5 L9,5.5'],
  '4': ['M8.5,0 L2,8 L10,8 M8.5,0 L8.5,11'], '5': ['M10,0 L1.5,0 L1.5,5.5 L8,5.5 Q11,5.5 11,8.2 Q11,11 6.5,11 Q3,11 1.5,9'],
  '6': ['M10.5,0.5 L5,2.5 Q1,4.5 1,7 Q1,11 6,11 Q11,11 11,6 Q11,3 7,3 Q3.5,3 3,6'], '7': ['M1,0 L11,0 L5.5,11'],
  '8': ['M6,0 Q1.5,0 1.5,3 Q1.5,5.5 6,5.5 Q10.5,5.5 10.5,3 Q10.5,0 6,0 M6,5.5 Q0.5,5.5 0.5,8.2 Q0.5,11 6,11 Q11.5,11 11.5,8.2 Q11.5,5.5 6,5.5'],
  '9': ['M2,9 Q4,11 6.5,11 Q11,11 11,5 Q11,0 6,0 Q1,0 1,5 Q1,8 5,8 Q9,8 9,5'],
  '.': ['M5.5,9.5 L5.5,11'], ',': ['M5.5,9.5 L5.5,11 L4,13'], ':': ['M5.5,2 L5.5,3.5 M5.5,8.5 L5.5,10'], ';': ['M5.5,2 L5.5,3.5 M5.5,8.5 L5.5,10 L4,12'],
  '!': ['M6,0 L6,8 M6,9.5 L6,11'], '?': ['M2,2 Q2,0 6,0 Q10,0 10,2.5 Q10,5.5 6,5.5 L6,7.5 M6,9.5 L6,11'],
  "'": ['M6,0 L4.5,3.5'], '"': ['M3,0 L2,3.5 M8,0 L7,3.5'], '-': ['M1,5.5 L9,5.5'], '–': ['M0.5,5.5 L11.5,5.5'], '—': ['M0,5.5 L12,5.5'],
  '/': ['M9,0 L3,11'], '(': ['M8,0 Q4,0 4,5.5 Q4,11 8,11'], ')': ['M4,0 Q8,0 8,5.5 Q8,11 4,11'],
  '%': ['M1,0 L11,11 M3,1 Q1,1 1,3 Q1,5 3,5 Q5,5 5,3 Q5,1 3,1 M9,6 Q7,6 7,8 Q7,10 9,10 Q11,10 11,8 Q11,6 9,6'],
  '+': ['M6,1 L6,10 M1.5,5.5 L10.5,5.5'], '&': ['M8,0 Q4,0 4,3 Q4,5.5 8,5.5 Q11,5.5 11,8 Q11,11 7,11 Q3,11 3,8 L9,0'],
  '$': ['M6,0 L6,11 M1.5,2.5 L10.5,2.5 M1.5,8.5 L10.5,8.5 M10,1 Q9,0 6,0 Q2,0 2,2.5 Q2,5.5 6,5.5 Q10,5.5 10,8.5 Q10,11 6,11 Q3,11 2,10'],
  '=': ['M1.5,3.5 L10.5,3.5 M1.5,7.5 L10.5,7.5'], '*': ['M6,0 L6,11 M1,3 L11,8 M11,3 L1,8'],
  '#': ['M4,0 L3,11 M9,0 L8,11 M0.5,3.5 L11.5,3.5 M0.5,7.5 L11.5,7.5'],
  '°': ['M6,0 Q3,0 3,2.5 Q3,5 6,5 Q9,5 9,2.5 Q9,0 6,0'], '•': ['M6,4 Q3.5,4 3.5,6.5 Q3.5,9 6,9 Q8.5,9 8.5,6.5 Q8.5,4 6,4'],
  '·': ['M5.5,4.5 L5.5,6.5'], '×': ['M2,2 L10,10 M10,2 L2,10'], '→': ['M0.5,5.5 L10.5,5.5 M7,1.5 L10.5,5.5 L7,9.5'],
  '[': ['M9,0 L3,0 L3,11 L9,11'], ']': ['M3,0 L9,0 L9,11 L3,11'], '_': ['M0,11 L11,11'],
  '€': ['M9.5,3.5 Q7,0.8 4,1 Q0.5,1.4 0.5,6 Q0.5,10.6 4,11 Q7,11.2 9.5,8.8 M0,4.5 L6,4.5 M0,7.5 L6,7.5'],
  ' ': [],
};
const ADV = {};
for (const k of Object.keys(GLYPHS)) ADV[k] = 12;
ADV[' '] = 5.5; ADV['i'] = 7.5; ADV['l'] = 7; ADV['j'] = 9.5; ADV['.'] = 4.6; ADV[','] = 4.6; ADV[':'] = 4.6;
ADV[';'] = 4.6; ADV['!'] = 4.6; ADV["'"] = 7; ADV['-'] = 10; ADV['–'] = 11; ADV['/'] = 7.5; ADV['('] = 6.5; ADV[')'] = 6.5;
ADV['%'] = 12; ADV['$'] = 11; ADV['M'] = 12.6; ADV['W'] = 12.6; ADV['f'] = 11.5; ADV['r'] = 10; ADV['t'] = 11.5;
ADV['*'] = 9; ADV['#'] = 11; ADV['°'] = 8; ADV['•'] = 8; ADV['·'] = 4.6; ADV['×'] = 9; ADV['→'] = 11;
ADV['['] = 6.5; ADV[']'] = 6.5; ADV['_'] = 9; ADV['€'] = 10.5;
function adv(ch) { const a = ADV[ch] !== undefined ? ADV[ch] : 11; return a * HX; }
function textWidth(s, size) { let w = 0; for (const ch of s) w += adv(ch); return w * size / 11; }
function P(path, ox, oy, unit, w, c) {
  const drawSeg = (x0, y0, x1, y1) => seg(ox + x0 * unit * HX, oy + y0 * unit, ox + x1 * unit * HX, oy + y1 * unit, w, c);
  let cx = 0, cy = 0;
  const re = /([MLQ])([^MLQ]*)/g;
  let m;
  while ((m = re.exec(path)) !== null) {
    const op = m[1];
    const parts = m[2].trim().split(/[\s,]+/).filter(Boolean).map(Number);
    if (op === 'M') { cx = parts[0]; cy = parts[1]; }
    else if (op === 'L') { drawSeg(cx, cy, parts[0], parts[1]); cx = parts[0]; cy = parts[1]; }
    else if (op === 'Q') {
      const qx = parts[0], qy = parts[1], ex = parts[2], ey = parts[3];
      const n = 10;
      for (let i = 1; i <= n; i++) { const t = i / n; const x = (1 - t) * (1 - t) * cx + 2 * (1 - t) * t * qx + t * t * ex; const y = (1 - t) * (1 - t) * cy + 2 * (1 - t) * t * qy + t * t * ey; drawSeg(cx, cy, x, y); cx = x; cy = y; }
    }
  }
}
function drawGlyph(ch, ox, oy, unit, w, c, serif) {
  const paths = GLYPHS[ch]; if (!paths) return;
  for (const p of paths) P(p, ox, oy, unit, w, c);
  if (serif && /[A-Z0-9]/.test(ch)) {
    const advW = adv(ch) * unit;
    if (ch === 'I') { seg(ox + advW * 0.12, oy + unit * 0.4, ox + advW * 0.88, oy + unit * 0.4, w * 1.2, c); seg(ox + advW * 0.12, oy + unit * 10.6, ox + advW * 0.88, oy + unit * 10.6, w * 1.2, c); }
    if (ch === 'T') { seg(ox + advW * 0.12, oy + unit * 0.4, ox + advW * 0.88, oy + unit * 0.4, w * 1.2, c); }
    if (ch === 'L') { seg(ox + advW * 0.12, oy + unit * 10.6, ox + advW * 0.88, oy + unit * 10.6, w * 1.2, c); }
    if (ch === 'E' || ch === 'F') { seg(ox + advW * 0.12, oy + unit * 0.4, ox + advW * 0.88, oy + unit * 0.4, w * 1.2, c); }
    if ('EFL'.includes(ch)) seg(ox + advW * 0.12, oy + unit * 10.6, ox + advW * 0.88, oy + unit * 10.6, w * 1.2, c);
    if (ch === 'A' || ch === 'V' || ch === 'W') { seg(ox + advW * 0.1, oy + unit * 10.6, ox + advW * 0.35, oy + unit * 10.6, w * 1.2, c); seg(ox + advW * 0.65, oy + unit * 10.6, ox + advW * 0.9, oy + unit * 10.6, w * 1.2, c); }
  }
}
function drawText(s, x, y, size, opts = {}) {
  const { color = INK, serif = false, weight = 0.13, align = 'l', tracking = 0, maxW = 0, uppercase = false } = opts;
  const str = uppercase ? s.toUpperCase() : s;
  const unit = size / 11, w = Math.max(0.6, size * weight);
  let total = textWidth(str, size) + tracking * (str.length - 1);
  if (maxW && total > maxW) { const k = maxW / total; total = maxW; }
  let ox = x; if (align === 'c') ox = x - total / 2; if (align === 'r') ox = x - total;
  let cx = ox;
  for (const ch of str) {
    const cw = adv(ch);
    if (maxW) { /* scale applied via unit below */ }
    drawGlyph(ch, cx, y, unit, w, color, serif);
    cx += cw * unit + tracking;
  }
  return total;
}
function wrapText(s, size, maxW, tracking = 0) {
  const words = s.split(' ');
  const lines = []; let cur = '';
  for (const word of words) {
    const trial = cur ? cur + ' ' + word : word;
    if (textWidth(trial, size) + tracking * (trial.length - 1) <= maxW || !cur) cur = trial;
    else { lines.push(cur); cur = word; }
  }
  if (cur) lines.push(cur);
  return lines;
}
function drawBlock(s, x, y, size, lh, opts = {}) {
  const { maxW, align = 'l', ...rest } = opts;
  const lines = wrapText(s, size, maxW);
  lines.forEach((ln, i) => drawText(ln, x, y + i * lh, size, { ...rest, align, maxW: 0 }));
  return lines.length;
}
function chip(x, y, label, bg, fg) {
  const w = textWidth(label, 8.5) + 11;
  roundRect(x, y, w, 12, 2.5, bg);
  drawText(label, x + 5.5, y + 2.2, 8.5, { color: fg, tracking: 0.4 });
  return w;
}
function kickerLine(x, y, w, c) { rect(x, y, 26, 2.4, c); }

// ================= PAGE =================
fillAll(PAPER);
rect(0, 0, W, 6, NAVY); rect(0, 6, W, 2, GOLD);

// ---- Masthead ----
drawText('THE WORLD IN ONE DAY', 512, 16, 46, { serif: true, weight: 0.15, color: NAVY, align: 'c', tracking: 1.2 });
drawText('FRIDAY  ·  27 NOVEMBER 2026  ·  EVERY HOOK DATED AND SOURCED', 512, 66, 13, { color: RED, align: 'c', tracking: 1.6 });
drawText('32 STORIES  ·  7 REGIONS  ·  ONE PAGE, READABLE FROM THE IMAGE ALONE', 512, 82, 10, { color: GREY, align: 'c', tracking: 1.2 });
seg(16, 94, 1008, 94, 1.2, INK);

// ---- Numbers strip ----
const NUMS = [['65–65', 'NZ FINAL COUNT'], ['484,865', 'SPECIAL VOTES'], ['155', 'DRONES, UKRAINE'], ['€556BN', 'GERMAN BUDGET'], ['77,000', 'UK NET MIGRATION'], ['800,000+', 'WITHOUT POWER, US']];
for (let i = 0; i < 6; i++) {
  const x = 16 + i * 162.7;
  drawText(NUMS[i][0], x + 81, 104, 21, { serif: true, weight: 0.14, color: NAVY, align: 'c' });
  drawText(NUMS[i][1], x + 81, 131, 8.5, { color: GREY, align: 'c', tracking: 0.8 });
  if (i) seg(x, 102, x, 138, 0.8, LGREY);
}
seg(16, 142, 1008, 142, 0.8, LGREY);

// ---- Timeline ----
drawText('THE DAY, IN ORDER', 16, 149, 8.5, { color: RED, tracking: 1.2 });
const TL = [['14:45 GMT', 'DWP SITES DARK'], ['01:40 GMT', 'BRENT $96.19'], ['02:41 CET', 'COSTA: NO DEAL'], ['08:00 EET', '155 DRONES'], ['01:56 UTC', 'CHINA PROFITS'], ['14:00 AST*', 'KUWAIT, 26 NOV'], ['FRI NZDT', 'NZ FINAL COUNT']];
for (let i = 0; i < 7; i++) {
  const x = 16 + i * 141.7;
  drawText(TL[i][0], x, 160, 9, { color: RED, tracking: 0.4 });
  drawText(TL[i][1], x, 171, 8, { color: INK });
  if (i) seg(x - 5, 160, x - 5, 180, 0.6, LGREY);
}
seg(16, 184, 1008, 184, 0.8, LGREY);

// ---- Region strip ----
drawText('OCEANIA 3  ·  EAST ASIA 8  ·  MIDDLE EAST 3  ·  EUROPE 10  ·  UK 4  ·  N AMERICA 3  ·  GLOBAL 1', 512, 192, 9.5, { color: GREY, align: 'c', tracking: 0.6 });

// ---- Hero scenes ----
function sceneKuwait(x, y, w, h) {
  rect(x, y, w, h, SKY);
  rect(x, y + h - 8, w, 8, [110, 130, 145]);
  const base = y + h - 8;
  const blds = [[0, 26, 34], [38, 18, 26], [68, 30, 40], [112, 22, 30], [146, 28, 34], [184, 16, 26], [214, 26, 36], [254, 20, 28], [286, 30, 39]];
  for (const [bx, bh, bw] of blds) { rect(x + bx, base - bh, bw, bh, DARK); }
  for (let i = 0; i < 9; i++) { const bx = blds[i][0], bw = blds[i][2]; for (let wy = 4; wy < blds[i][1] - 3; wy += 7) for (let wx = 4; wx < bw - 3; wx += 8) rect(x + bx + wx, base - blds[i][1] + wy, 3, 3, GOLD); }
  // drone
  const dx = x + w - 78, dy = y + 10;
  seg(dx - 10, dy, dx + 10, dy, 1.6, INK); seg(dx, dy - 4, dx, dy + 4, 1.6, INK);
  disc(dx, dy, 3, INK); disc(dx - 10, dy, 2.4, INK); disc(dx + 10, dy, 2.4, INK);
  // burst
  const bx = x + 92, by = y + 16;
  fillPoly([[bx, by - 9], [bx + 3, by - 3], [bx + 9, by - 6], [bx + 4, by + 1], [bx + 8, by + 7], [bx + 1, by + 4], [bx - 3, by + 9], [bx - 4, by + 3], [bx - 9, by + 4], [bx - 4, by - 2], [bx - 7, by - 8], [bx - 2, by - 4]], [235, 150, 40]);
  disc(bx, by, 3.4, RED);
  roundRect(x + 8, y + 6, 70, 13, 2.5, RED); drawText('2 KILLED', x + 12, y + 8.5, 8.5, { color: WHITE, tracking: 0.6 });
}
function sceneNZ(x, y, w, h) {
  rect(x, y, w, h, CREAM);
  const base = y + h - 6;
  const bw = 118, gap = 34, bx1 = x + 34, bx2 = bx1 + bw + gap;
  const bh = h - 22;
  rect(bx1, base - bh, bw, bh, BLUE2); rect(bx2, base - bh, bw, bh, GOLD);
  drawText('65', bx1 + bw / 2, base - bh + 8, 22, { serif: true, color: WHITE, align: 'c' });
  drawText('65', bx2 + bw / 2, base - bh + 8, 22, { serif: true, color: WHITE, align: 'c' });
  drawText('COAL.', bx1 + bw / 2, base - 9, 7, { color: WHITE, align: 'c', tracking: 0.4 });
  drawText('OPPO.', bx2 + bw / 2, base - 9, 7, { color: WHITE, align: 'c', tracking: 0.4 });
  const ly = base - bh - 8;
  dashed(x + 8, ly, x + w - 8, ly, 1.2, RED, 6, 4);
  roundRect(x + w - 104, ly - 12, 96, 11, 2, RED); drawText('66 TO GOVERN', x + w - 99, ly - 9.8, 7.5, { color: WHITE, tracking: 0.3 });
}
function sceneEU(x, y, w, h) {
  rect(x, y, w, h, [214, 222, 232]);
  const cx = x + w / 2, cy = y + h / 2 + 4;
  fillPoly([[cx - 108, cy + 8], [cx - 84, cy - 12], [cx + 84, cy - 12], [cx + 108, cy + 8], [cx + 60, cy + 16], [cx - 60, cy + 16]], [140, 155, 175]);
  fillPoly([[cx - 84, cy - 12], [cx + 84, cy - 12], [cx + 60, cy + 2], [cx - 60, cy + 2]], [196, 206, 216]);
  for (let i = 0; i < 7; i++) { const px = cx - 90 + i * 30; disc(px, cy - 16, 4.5, NAVY); disc(px, cy + 20, 4.5, NAVY); }
  roundRect(x + 10, y + 6, 66, 13, 2.5, RED); drawText('NO DEAL', x + 15, y + 8.5, 8.5, { color: WHITE, tracking: 0.6 });
  roundRect(x + w - 122, y + h - 17, 114, 13, 2.5, NAVY); drawText('DE COS TO ECB', x + w - 116, y + h - 14.5, 8, { color: WHITE, tracking: 0.3 });
}

// ---- Heroes ----
function hero(x, y, w, h, kick, kickC, head, deck, why, src, chipLabel, scene) {
  rect(x, y, w, h, CARD); seg(x, y, x + w, y, 2.4, kickC);
  kickerLine(x + 10, y + 10, 26, kickC);
  drawText(kick, x + 42, y + 6, 8.5, { color: kickC, tracking: 1.4 });
  drawBlock(head, x + 10, y + 20, 22, 26, { maxW: w - 20, serif: true, weight: 0.15, color: INK, tracking: 0.5 });
  scene(x + 10, y + 76, w - 20, 44);
  drawBlock(deck, x + 10, y + 122, 10.5, 12.5, { maxW: w - 20, color: INK });
  drawText(why, x + 10, y + h - 14, 9.5, { color: GREY });
  chip(x + w - 10 - (textWidth(chipLabel, 8.5) + 11), y + h - 16, chipLabel, NAVY, WHITE);
  drawText(src, x + 10, y + h - 24, 8, { color: GREY, tracking: 0.5 });
}
const HY = 202, HH = 174, HW = 325;
hero(16, HY, HW, HH, 'MIDDLE EAST · STRIKE', RED, 'Kuwait strike kills 2', 'Two dead; Italy blames Iran, Tehran denies.', 'WHY: GULF TENSIONS SPIKE.', 'REUTERS · BBC — 26/27 NOV', 'REPORTED', sceneKuwait);
hero(349, HY, HW, HH, 'OCEANIA · ELECTION', BLUE2, 'NZ: coalition loses majority', 'No bloc reaches 66; Opportunity holds 7.', 'WHY: EVERY VOTE COUNTS.', 'AP · REUTERS — 27 NOV', 'CONFIRMED', sceneNZ);
hero(683, HY, HW, HH, 'EUROPE · SUMMIT', TEAL, 'EU summit ends with no deal', 'Summit ends; Friday talks off.', 'WHY: FIGHT MOVES TO DEC.', 'EURONEWS · REUTERS — 27 NOV', 'CONFIRMED', sceneEU);

// ---- Map + DATE CHECK ----
rect(16, 382, 604, 110, [236, 240, 244]);
drawText('WHERE THE DAY HAPPENED', 24, 388, 9, { color: NAVY, tracking: 1.2 });
const MAPROWS = [
  [[38, 50]],
  [[4, 13], [17, 20], [28, 31], [36, 50]],
  [[3, 14], [27, 32], [34, 52]],
  [[2, 14], [27, 31], [33, 52]],
  [[3, 13], [28, 30], [34, 51]],
  [[5, 12], [27, 33], [36, 49]],
  [[7, 10], [27, 34], [38, 47]],
  [[13, 16], [28, 34], [42, 47]],
  [[12, 17], [28, 33]],
  [[13, 17], [29, 32], [46, 50]],
  [[13, 16], [29, 31], [45, 51]],
  [[14, 15], [30, 31], [46, 50], [53, 54]],
  [[14, 14], [53, 54]],
];
const MX = 30, MY = 402, MDX = 10, MDY = 6.4;
for (let r = 0; r < MAPROWS.length; r++) for (const [a, b] of MAPROWS[r]) for (let c = a; c <= b; c++) disc(MX + c * MDX, MY + r * MDY, 2.1, [96, 120, 150]);
function pin(gx, gy, n, tx, ty) {
  const px = MX + gx * MDX, py = MY + gy * MDY;
  if (tx !== undefined) { seg(px, py, tx, ty, 1, RED); disc(tx, ty, 7, RED); ring(tx, ty, 7, 1, WHITE); drawText(String(n), tx, ty - 4.5, 9, { color: WHITE, align: 'c' }); }
  else { disc(px, py, 7, RED); ring(px, py, 7, 1, WHITE); drawText(String(n), px, py - 4.5, 9, { color: WHITE, align: 'c' }); }
}
pin(53.5, 11.5, 1); pin(35.5, 4.8, 2); pin(30, 2.4, 3, 322, 404); pin(51, 3, 4); pin(46, 3, 5); pin(28, 2, 6); pin(30.5, 2.2, 7, 340, 404); pin(47.5, 5, 8);
drawText('PINS: 1 NZ · 2 KUWAIT · 3 KYIV · 4 TOKYO · 5 BEIJING · 6 LONDON · 7 BERLIN · 8 HK', 24, 482, 8, { color: GREY, tracking: 0.3 });

rect(628, 382, 380, 110, SAND); seg(628, 382, 628, 492, 2.4, RED);
drawText('DATE CHECK — CUT AND BOUNDARY', 638, 389, 9.5, { color: RED, tracking: 0.8 });
const DC = [
  'CUT: SWEDEN, BOE, MANDELSON, TRUMP',
  'POST, META, OPEC+ — FIRST OUT 26 NOV.',
  'DE COS: AGREED THU, ANNOUNCED FRI.',
  'KHARGE: PERMISSION DENIED, NO MARCH.',
  'BOUNDARY, SHOWN WITH TRUE DATE:',
  'KUWAIT, GAZA, IBIZA, DEPARDIEU, HK,',
  'MIGRATION, BERLIN PLOT, STORM.',
  'OPEC+ DUE 29 NOV — NOT YET.',
];
DC.forEach((ln, i) => drawText(ln, 638, 403 + i * 11, 9.5, { color: INK }));

// ---- Card scenes (22px strips, each with a numeric/label callout) ----
function scScreen(x, y, w, h, label) { // DWP: monitor + warning
  rect(x, y, w, h, [30, 42, 60]);
  rect(x + w / 2 - 34, y + 3, 68, 13, [210, 220, 230]);
  seg(x + w / 2 - 24, y + 6, x + w / 2 + 24, y + 6, 1, [120, 130, 140]); seg(x + w / 2 - 24, y + 10, x + w / 2 + 10, y + 10, 1, [120, 130, 140]);
  fillPoly([[x + w - 26, y + 3], [x + w - 18, y + 17], [x + w - 34, y + 17]], GOLD);
  drawText('!', x + w - 26, y + 5, 9, { color: INK, align: 'c' });
  roundRect(x + 6, y + 4, 58, 12, 2, RED); drawText(label, x + 10, y + 6.5, 8, { color: WHITE, tracking: 0.4 });
}
function scBars(x, y, w, h, vals, cols, tag) { // Bundestag / migration style bars
  rect(x, y, w, h, CREAM);
  const n = vals.length, bw = Math.min(26, (w - 40) / n - 6);
  const base = y + h - 3;
  for (let i = 0; i < n; i++) { const bh = Math.max(3, vals[i] * (h - 8)); rect(x + 20 + i * ((w - 40) / n), base - bh, bw, bh, cols[i % cols.length]); }
  seg(x + 8, base, x + w - 8, base, 1, INK);
  roundRect(x + w - 66, y + 3, 60, 11, 2, NAVY); drawText(tag, x + w - 62, y + 5, 7.5, { color: WHITE, tracking: 0.3 });
}
function scMic(x, y, w, h, tag) { // Zelenskyy: microphone + quote
  rect(x, y, w, h, [226, 232, 240]);
  disc(x + 40, y + 11, 6, INK); rect(x + 34, y + 8, 12, 9, INK);
  seg(x + 40, y + 17, x + 40, y + 20, 1.4, INK); seg(x + 32, y + 14, x + 32, y + 20, 1, INK); seg(x + 48, y + 14, x + 48, y + 20, 1, INK);
  drawText('"HE CAN\'T BE', x + 62, y + 3, 10, { color: INK, tracking: 0.3 });
  drawText('A FRIEND"', x + 62, y + 13, 10, { color: RED, tracking: 0.3 });
  roundRect(x + w - 58, y + 3, 52, 11, 2, TEAL); drawText(tag, x + w - 54, y + 5, 7.5, { color: WHITE, tracking: 0.3 });
}
function scShip(x, y, w, h, tag) { // Ibiza: capsized hull + waves
  rect(x, y, w, h, [170, 196, 210]);
  fillPoly([[x + 60, y + 8], [x + 150, y + 8], [x + 138, y + 16], [x + 74, y + 16]], [120, 40, 36]);
  rect(x + 92, y + 4, 26, 5, [80, 80, 80]);
  for (let i = 0; i < 5; i++) seg(x + 8 + i * 62, y + 18, x + 30 + i * 62, y + 18, 1.4, WHITE);
  roundRect(x + 6, y + 3, 58, 12, 2, NAVY); drawText(tag, x + 10, y + 5.5, 8, { color: WHITE, tracking: 0.3 });
}
function scCity(x, y, w, h, tag) { // Gaza: buildings + smoke
  rect(x, y, w, h, [222, 208, 186]);
  const hs = [14, 19, 11, 17, 13];
  for (let i = 0; i < 5; i++) { const bx = x + 8 + i * 56; rect(bx, y + h - hs[i], 44, hs[i], [90, 86, 80]); for (let wy = 3; wy < hs[i] - 2; wy += 6) rect(bx + 5, y + h - hs[i] + wy, 6, 3, GOLD); }
  disc(x + w - 30, y + 5, 3, [120, 120, 120]); disc(x + w - 24, y + 3, 4, [150, 150, 150]);
  roundRect(x + 6, y + 3, 34, 12, 2, RED); drawText(tag, x + 10, y + 5.5, 8, { color: WHITE, tracking: 0.3 });
}
function scCourt(x, y, w, h, tag) { // Depardieu: courthouse + scales
  rect(x, y, w, h, [232, 226, 210]);
  fillPoly([[x + w / 2 - 40, y + 4], [x + w / 2 + 40, y + 4], [x + w / 2, y - 2]], [120, 110, 96]);
  for (let i = 0; i < 4; i++) rect(x + w / 2 - 34 + i * 20, y + 8, 5, 11, [90, 84, 72]);
  rect(x + w / 2 - 44, y + 19, 88, 2, [90, 84, 72]);
  roundRect(x + 6, y + 3, 62, 12, 2, NAVY); drawText(tag, x + 10, y + 5.5, 8, { color: WHITE, tracking: 0.3 });
}
function scTowers(x, y, w, h, tag) { // HK: towers + flowers
  rect(x, y, w, h, [40, 46, 60]);
  rect(x + 30, y + 2, 34, 20, [70, 76, 90]); rect(x + 78, y + 5, 34, 17, [70, 76, 90]);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { rect(x + 34 + i * 8, y + 5 + j * 4, 3, 2, GOLD); rect(x + 82 + i * 8, y + 8 + j * 4, 3, 2, GOLD); }
  disc(x + 140, y + 16, 3, RED); disc(x + 148, y + 18, 3, PINK); disc(x + 156, y + 15, 3, RED);
  roundRect(x + w - 70, y + 3, 64, 12, 2, GOLD); drawText(tag, x + w - 66, y + 5.5, 8, { color: INK, tracking: 0.3 });
}
function scTrain(x, y, w, h, tag) { // Tube: train + no-service
  rect(x, y, w, h, [200, 60, 50]);
  roundRect(x + 60, y + 4, 150, 14, 4, [240, 240, 240]);
  rect(x + 70, y + 7, 26, 8, [30, 30, 30]); rect(x + 104, y + 7, 26, 8, [30, 30, 30]); rect(x + 138, y + 7, 26, 8, [30, 30, 30]);
  seg(x + 10, y + 19, x + w - 10, y + 19, 1.4, INK);
  roundRect(x + 6, y + 3, 82, 12, 2, INK); drawText(tag, x + 10, y + 5.5, 8, { color: WHITE, tracking: 0.3 });
}
function scShield(x, y, w, h, tag) { // Berlin: shield + star
  rect(x, y, w, h, [226, 232, 222]);
  fillPoly([[x + 40, y + 3], [x + 62, y + 3], [x + 62, y + 11], [x + 51, y + 19], [x + 40, y + 11]], TEAL);
  drawText('2', x + 51, y + 5, 10, { serif: true, color: WHITE, align: 'c' });
  seg(x + 84, y + 6, x + 130, y + 6, 1.2, INK); seg(x + 84, y + 12, x + 150, y + 12, 1.2, INK); seg(x + 84, y + 18, x + 118, y + 18, 1.2, INK);
  roundRect(x + w - 84, y + 3, 78, 12, 2, RED); drawText(tag, x + w - 80, y + 5.5, 8, { color: WHITE, tracking: 0.3 });
}
function scCart(x, y, w, h, tag) { // Black Friday: cart + price tag
  rect(x, y, w, h, [250, 238, 210]);
  polyline([[x + 30, y + 5], [x + 36, y + 5], [x + 42, y + 16], [x + 86, y + 16], [x + 92, y + 8]], 1.6, INK, false);
  disc(x + 50, y + 19, 2.4, INK); disc(x + 78, y + 19, 2.4, INK);
  drawText('$7.1BN', x + 110, y + 4, 14, { serif: true, color: RED });
  roundRect(x + w - 84, y + 3, 78, 12, 2, GOLD); drawText(tag, x + w - 80, y + 5.5, 8, { color: INK, tracking: 0.3 });
}
function scLine(x, y, w, h, tag) { // Kospi: rising line + %
  rect(x, y, w, h, CREAM);
  seg(x + 10, y + h - 4, x + w - 10, y + h - 4, 1, INK);
  polyline([[x + 16, y + 17], [x + 70, y + 13], [x + 120, y + 14], [x + 180, y + 8], [x + 250, y + 4]], 2, TEAL, false);
  disc(x + 250, y + 4, 3, TEAL);
  roundRect(x + w - 62, y + 3, 56, 12, 2, TEAL); drawText(tag, x + w - 58, y + 5.5, 8, { color: WHITE, tracking: 0.3 });
}

// ---- Cards ----
function card(x, y, w, h, kick, kickC, head, deck, src, chipLabel, scene) {
  rect(x, y, w, h, CARD); seg(x, y, x + w, y, 1.8, kickC);
  kickerLine(x + 8, y + 9, 20, kickC);
  drawText(kick, x + 32, y + 5.5, 8, { color: kickC, tracking: 1.2 });
  drawText(head, x + 8, y + 17, 13, { serif: true, weight: 0.14, color: INK, tracking: 0.3 });
  scene(x + 8, y + 36, w - 16, 22);
  drawText(deck, x + 8, y + 61, 8.5, { color: INK });
  drawText(src, x + 8, y + 73, 8, { color: GREY, tracking: 0.4 });
  chip(x + w - 8 - (textWidth(chipLabel, 8.5) + 11), y + 71, chipLabel, NAVY, WHITE);
}
const CW = 325, CH = 88, CX = [16, 349, 683], CY = [498, 589, 680, 771];
card(CX[0], CY[0], CW, CH, 'UK · TECH', RED, 'DWP sites go dark', 'Benefits sites offline; payments safe.', 'COMPUTER WEEKLY — 27 NOV', 'CONFIRMED', (x, y, w, h) => scScreen(x, y, w, h, 'OFFLINE'));
card(CX[1], CY[0], CW, CH, 'EUROPE · ECONOMY', TEAL, 'Germany passes €556bn', '317–260; defence up, borrowing €210bn.', 'REUTERS — 27 NOV', 'OFFICIAL', (x, y, w, h) => scBars(x, y, w, h, [0.5, 0.9, 0.62, 0.35], [BLUE2, TEAL, GOLD, GREY], '317–260'));
card(CX[2], CY[0], CW, CH, 'EUROPE · WAR', RED, 'Zelenskyy: "not a friend"', 'BBC: Putin "an aggressor, a killer".', 'BBC — 27 NOV', 'REPORTED', (x, y, w, h) => scMic(x, y, w, h, 'BBC'));
card(CX[0], CY[1], CW, CH, 'EUROPE · SEA', BLUE2, 'Capsized tanker, Ibiza', '7,000t diesel; 17 saved, 1 later died.', 'REUTERS — 26/27 NOV', 'REPORTED', (x, y, w, h) => scShip(x, y, w, h, '7,000T'));
card(CX[1], CY[1], CW, CH, 'MIDDLE EAST · WAR', RED, 'Hamas weighs Gaza response', '10 killed Thursday, hospitals say.', 'AP — 27 NOV', 'REPORTED', (x, y, w, h) => scCity(x, y, w, h, '10 DEAD'));
card(CX[2], CY[1], CW, CH, 'UK · MIGRATION', TEAL, 'Migration falls to 77,000', 'Lowest since 1997, outside Covid.', 'ONS — FIRST OUT 26 NOV', 'OFFICIAL', (x, y, w, h) => scBars(x, y, w, h, [0.95, 0.7, 0.28], [GREY, TEAL, BLUE2], '77,000'));
card(CX[0], CY[2], CW, CH, 'EUROPE · LAW', NAVY, 'Depardieu to face trial', 'Trial ordered over 2018 allegation.', 'AP — 26/27 NOV', 'REPORTED', (x, y, w, h) => scCourt(x, y, w, h, 'PARIS'));
card(CX[1], CY[2], CW, CH, 'EAST ASIA · MEMORY', GOLD, 'Hong Kong remembers 168', 'Flowers at Tai Po, a year after fire.', 'AP · AFP — 26/27 NOV', 'REPORTED', (x, y, w, h) => scTowers(x, y, w, h, '168 DEAD'));
card(CX[2], CY[2], CW, CH, 'UK · TRANSPORT', RED, 'Tube strike hits Friday', 'First of 8 walkouts; 3 lines halted.', 'RMT · TFL — 27 NOV', 'REPORTED', (x, y, w, h) => scTrain(x, y, w, h, 'NO SERVICE'));
card(CX[0], CY[3], CW, CH, 'EUROPE · SECURITY', TEAL, '2 held over synagogue plot', 'Heidelberg, Cologne arrests; 17 raids.', 'FED. PROSECUTOR — 26/27 NOV', 'REPORTED', (x, y, w, h) => scShield(x, y, w, h, '17 RAIDS'));
card(CX[1], CY[3], CW, CH, 'N AMERICA · SHOPPING', GOLD, 'Thanksgiving sales $7.1bn', 'Record online; $12.9bn is a forecast.', 'ADOBE — 27 NOV', 'REPORTED', (x, y, w, h) => scCart(x, y, w, h, 'FORECAST'));
card(CX[2], CY[3], CW, CH, 'EAST ASIA · MARKETS', TEAL, 'Kospi jumps 4.3%', 'Samsung +4.6%, SK hynix +5.4%.', 'KOREA EXCHANGE — 27 NOV', 'OFFICIAL', (x, y, w, h) => scLine(x, y, w, h, '+4.3%'));

// ---- ALSO ON ----
seg(16, 866, 1008, 866, 1.2, INK);
drawText('ALSO ON — FRIDAY 27 NOVEMBER', 16, 870, 10, { color: NAVY, tracking: 1.2 });
drawText('NUMBERED, EVERY ITEM SOURCED', 1008, 870, 9, { color: GREY, align: 'r', tracking: 0.8 });
const ALSO = [
  '155 DRONES, 110 DOWNED, 27 SITES — UKRAINE AIR FORCE',
  'STORM CUTS POWER TO 800,000+ — POWEROUTAGE.US',
  'BRENT $96.19, NEAR MONTH HIGH — REUTERS',
  'TOKYO CORE CPI +2.9%, 16-MO HIGH — REUTERS',
  'CHINA FACTORY PROFITS +20.1% — XINHUA / NBS',
  'AUSTRALIA GAS LAW: UP TO 20% HOME FROM 2028 — REUTERS',
  'CRICKET: NZ 77/1 AT LUNCH, CHRISTCHURCH — AP',
  'KIM VOWS BIGGER ARSENAL; KCNA THU, AP FRI — AP',
  'AMAZON STRIKES IN 20+ COUNTRIES — REUTERS',
  'FIBRE STUDY MAPS QUAKES IN LIGHT SIGNALS — SCIENCE',
  'UK–EU FEE: 4% CHARGE, FIRST OUT 26 NOV — BBC',
  '24 STATES BACK €45BN UKRAINE LOAN — COSTA',
  'BEARS 39, LIONS 35; TD WITH 3 SECONDS LEFT — AP',
  "ASIA'S BIG BET ON NVIDIA — BBC",
  'GERMANY CUTS POWER TAX TO EU FLOOR — DPA',
  'NIKKEI +2.1%, KOSDAQ +8.1% — REUTERS',
  'MACRON: NO BUDGET TALKS AFTER 31 DEC — REUTERS',
];
for (let i = 0; i < ALSO.length; i++) {
  const col = i < 9 ? 0 : 1, row = i % 9;
  const x = col ? 516 : 16, y = 884 + row * 10;
  drawText(String(i + 1).padStart(2, '0'), x, y, 8.5, { color: RED, tracking: 0.3 });
  drawText(ALSO[i], x + 20, y, 8.5, { color: INK, tracking: 0.2 });
}

// ---- Footer ----
seg(16, 976, 1008, 976, 1.2, INK);
drawText('EVERY STORY WAS REPORTED ON 27 NOVEMBER 2026 OR CARRIES ITS OWN DATED LABEL ABOVE. SOURCES NAMED ON EACH ITEM.', 512, 982, 8.5, { color: GREY, align: 'c', tracking: 0.4 });
drawText('HOW SURE: OFFICIAL = NAMED BODY · CONFIRMED = 2+ SOURCES · REPORTED = 1 SOURCE · CLAIM = SAY-SO.', 512, 994, 8, { color: GREY, align: 'c', tracking: 0.2 });
drawText('MADE FOR MAKE.FUN — ONE DAY, ONE PAGE. NO ITEM WAS INVENTED.', 512, 1006, 8.5, { color: NAVY, align: 'c', tracking: 0.8 });

// ---- Output ----
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'entry.png'), encodePNG());
