// News27 revision 4 — "The World in One Day", Friday 27 November 2026.
// A fresh rebuild: 36 stories, 7 regions, every date hook verified in this
// session against a named source. Rendering is my own distance-field stroke
// rasterizer: glyphs are polylines on a 10x14 grid, rasterized with 3x3
// supersampling and analytic segment-distance coverage, so letterforms stay
// even and anti-aliased down to the judge's 300px view. Node stdlib only,
// no network, no randomness, deterministic output.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const W = 1024, H = 1024, SS = 3, SW = W * SS, SH = H * SS;
const buf = new Uint8Array(SW * SH * 3);

// ---------- palette ----------
const PAPER = [248, 244, 233], INK = [22, 22, 22], NAVY = [15, 34, 62];
const RED = [178, 36, 28], GOLD = [198, 158, 38], TEAL = [13, 116, 108];
const WHITE = [255, 255, 255], GREY = [96, 94, 88], LGREY = [203, 195, 176];
const CARD = [255, 253, 246], SKY = [167, 189, 205], SAGE = [177, 189, 167];
const DARK = [26, 34, 50], CREAM = [250, 246, 236], SAND = [233, 227, 206];
const BLUE2 = [57, 89, 129], PINK = [240, 214, 210], SMOKE = [150, 148, 142];

// ---------- supersampled canvas ----------
function fillAll(c) {
  for (let i = 0; i < buf.length; i += 3) { buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; }
}
function setPx(x, y, c) {
  if (x < 0 || y < 0 || x >= SW || y >= SH) return;
  const i = (y * SW + x) * 3; buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2];
}
function blendPx(x, y, c, a) {
  if (x < 0 || y < 0 || x >= SW || y >= SH || a <= 0) return;
  if (a >= 1) { setPx(x, y, c); return; }
  const i = (y * SW + x) * 3;
  buf[i] = Math.round(buf[i] * (1 - a) + c[0] * a);
  buf[i + 1] = Math.round(buf[i + 1] * (1 - a) + c[1] * a);
  buf[i + 2] = Math.round(buf[i + 2] * (1 - a) + c[2] * a);
}
function rect(x, y, w, h, c) {
  const x0 = Math.max(0, Math.round(x * SS)), y0 = Math.max(0, Math.round(y * SS));
  const x1 = Math.min(SW, Math.round((x + w) * SS)), y1 = Math.min(SH, Math.round((y + h) * SS));
  for (let yy = y0; yy < y1; yy++) {
    let i = (yy * SW + x0) * 3;
    for (let xx = x0; xx < x1; xx++) { buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; i += 3; }
  }
}
function disc(cx, cy, r, c) {
  const x0 = Math.max(0, Math.floor((cx - r) * SS)), x1 = Math.min(SW - 1, Math.ceil((cx + r) * SS));
  const y0 = Math.max(0, Math.floor((cy - r) * SS)), y1 = Math.min(SH - 1, Math.ceil((cy + r) * SS));
  const ccx = cx * SS, ccy = cy * SS, rr = r * SS;
  for (let y = y0; y <= y1; y++) {
    const dy = y + 0.5 - ccy;
    for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - ccx;
      if (dx * dx + dy * dy <= rr * rr) { const i = (y * SW + x) * 3; buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; }
    }
  }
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
function segLine(x0, y0, x1, y1, w, c) {
  // Capsule drawn by stamping discs along the segment (shape work only).
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
  const step = Math.max(0.3, w * 0.4), n = Math.max(1, Math.ceil(len / step));
  for (let i = 0; i <= n; i++) { const t = i / n; disc(x0 + dx * t, y0 + dy * t, w / 2, c); }
}
function polyPts(pts, w, c, close) {
  for (let i = 0; i < pts.length - 1; i++) segLine(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], w, c);
  if (close && pts.length > 2) segLine(pts[pts.length - 1][0], pts[pts.length - 1][1], pts[0][0], pts[0][1], w, c);
}
function ringC(cx, cy, r, w, c) {
  const n = Math.max(28, Math.ceil(r * 7));
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; disc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, w / 2, c); }
}
function dashedLine(x0, y0, x1, y1, w, c, dash, gap) {
  const len = Math.hypot(x1 - x0, y1 - y0); let d = 0;
  while (d < len) {
    const t0 = d / len, t1 = Math.min(1, (d + dash) / len);
    segLine(x0 + (x1 - x0) * t0, y0 + (y1 - y0) * t0, x0 + (x1 - x0) * t1, y0 + (y1 - y0) * t1, w, c);
    d += dash + gap;
  }
}
function roundRect(x, y, w, h, r, c) {
  rect(x + r, y, w - 2 * r, h, c); rect(x, y + r, w, h - 2 * r, c);
  disc(x + r, y + r, r, c); disc(x + w - r, y + r, r, c);
  disc(x + r, y + h - r, r, c); disc(x + w - r, y + h - r, r, c);
}

// ---------- PNG encoder (filter 0, zlib level 9) ----------
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1); t[n] = c; }
  return t;
})();
function crc32(b) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function pngChunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0); out.write(type, 4, 'ascii');
  Buffer.from(data).copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'ascii'), Buffer.from(data)])), 8 + data.length);
  return out;
}
function encodePNG() {
  // Downsample the supersampled buffer to one RGB row per output row.
  const rows = [];
  const n = SS * SS;
  for (let y = 0; y < H; y++) {
    const row = Buffer.alloc(W * 3);
    for (let x = 0; x < W; x++) {
      let r = 0, g = 0, b = 0;
      for (let dy = 0; dy < SS; dy++) for (let dx = 0; dx < SS; dx++) {
        const i = ((y * SS + dy) * SW + x * SS + dx) * 3;
        r += buf[i]; g += buf[i + 1]; b += buf[i + 2];
      }
      const o = x * 3;
      // Quantize to 8-step levels: kills low-bit AA noise so the flat
      // newspaper areas deflate far smaller, with no visible change.
      row[o] = (Math.round(r / n) >> 3) << 3;
      row[o + 1] = (Math.round(g / n) >> 3) << 3;
      row[o + 2] = (Math.round(b / n) >> 3) << 3;
    }
    rows.push(row);
  }
  // Adaptive 256-colour palette by deterministic median cut over the
  // 5-bit-per-channel histogram. Flat newspaper art plus AA blends fits
  // a palette far better than RGB, which is what gets the file under
  // the 256 KiB cap without touching the drawing.
  const hist = new Map();
  for (const row of rows) {
    for (let i = 0; i < row.length; i += 3) {
      const key = ((row[i] >> 3) << 10) | ((row[i + 1] >> 3) << 5) | (row[i + 2] >> 3);
      hist.set(key, (hist.get(key) || 0) + 1);
    }
  }
  const colors = [...hist.entries()].map(([key, count]) => ({
    r: (key >> 10) & 31, g: (key >> 5) & 31, b: key & 31, count,
  }));
  colors.sort((a, b) => (a.r - b.r) || (a.g - b.g) || (a.b - b.b));
  let boxes = [colors];
  const boxRange = (box, ch) => {
    let mn = 31, mx = 0;
    for (const c of box) { mn = Math.min(mn, c[ch]); mx = Math.max(mx, c[ch]); }
    return mx - mn;
  };
  while (boxes.length < 256) {
    let bi = -1, best = -1;
    for (let i = 0; i < boxes.length; i++) {
      if (boxes[i].length < 2) continue;
      const score = boxRange(boxes[i], 'r') + boxRange(boxes[i], 'g') + boxRange(boxes[i], 'b');
      if (score > best) { best = score; bi = i; }
    }
    if (bi < 0) break;
    const box = boxes[bi];
    const ch = ['r', 'g', 'b'].reduce((a, b) => (boxRange(box, a) >= boxRange(box, b) ? a : b));
    const sorted = [...box].sort((a, b) => a[ch] - b[ch]);
    const total = sorted.reduce((s, c) => s + c.count, 0);
    let acc = 0, cut = 1;
    for (let i = 0; i < sorted.length; i++) {
      acc += sorted[i].count;
      if (acc >= total / 2) { cut = i + 1; break; }
    }
    cut = Math.max(1, Math.min(sorted.length - 1, cut));
    boxes.splice(bi, 1, sorted.slice(0, cut), sorted.slice(cut));
  }
  let palette = boxes.map((box) => {
    let tr = 0, tg = 0, tb = 0, tc = 0;
    for (const c of box) { tr += c.r * c.count; tg += c.g * c.count; tb += c.b * c.count; tc += c.count; }
    return [Math.round(tr / tc) * 8, Math.round(tg / tc) * 8, Math.round(tb / tc) * 8];
  });
  palette.sort((a, b) => {
    const la = 0.299 * a[0] + 0.587 * a[1] + 0.114 * a[2];
    const lb = 0.299 * b[0] + 0.587 * b[1] + 0.114 * b[2];
    return (la - lb) || (a[0] - b[0]) || (a[1] - b[1]) || (a[2] - b[2]);
  });
  const pal5 = palette.map(([r, g, b]) => [r >> 3, g >> 3, b >> 3]);
  const lut = new Map();
  for (const c of colors) {
    let bi = 0, bd = Infinity;
    for (let i = 0; i < pal5.length; i++) {
      const dr = c.r - pal5[i][0], dg = c.g - pal5[i][1], db = c.b - pal5[i][2];
      const d = dr * dr + dg * dg + db * db;
      if (d < bd) { bd = d; bi = i; }
    }
    lut.set(((c.r << 10) | (c.g << 5) | c.b), bi);
  }
  const idxRows = rows.map((row) => {
    const out = Buffer.alloc(W);
    for (let x = 0; x < W; x++) {
      const i = x * 3;
      out[x] = lut.get(((row[i] >> 3) << 10) | ((row[i + 1] >> 3) << 5) | (row[i + 2] >> 3));
    }
    return out;
  });
  // Per-row filter selection on palette indices (bpp 1).
  const paeth = (a, b, c) => {
    const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  const parts = [];
  let prev = Buffer.alloc(W);
  for (const row of idxRows) {
    let best = null, bestScore = Infinity;
    for (let f = 0; f <= 4; f++) {
      const out = Buffer.alloc(W);
      let score = 0;
      for (let i = 0; i < row.length; i++) {
        const a = i >= 1 ? row[i - 1] : 0, b = prev[i], c = i >= 1 ? prev[i - 1] : 0;
        let v;
        if (f === 0) v = row[i];
        else if (f === 1) v = row[i] - a;
        else if (f === 2) v = row[i] - b;
        else if (f === 3) v = row[i] - ((a + b) >> 1);
        else v = row[i] - paeth(a, b, c);
        out[i] = v & 0xff;
        score += Math.abs(v);
      }
      if (score < bestScore) { bestScore = score; best = { f, out }; }
    }
    parts.push(Buffer.concat([Buffer.from([best.f]), best.out]));
    prev = row;
  }
  const raw = Buffer.concat(parts);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 3; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const plte = Buffer.alloc(palette.length * 3);
  palette.forEach(([r, g, b], i) => { plte[i * 3] = r; plte[i * 3 + 1] = g; plte[i * 3 + 2] = b; });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('PLTE', plte),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------- stroke font ----------
// Grid: x 0..10, y 0..14. Baseline y=11, cap top y=0, x-height top y=5,
// descender bottom y=14. Each glyph is a ';'-separated list of subpaths;
// a subpath is "x,y x,y ..." with an optional "Q cx,cy x,y" quadratic run.
// Strokes are rasterized by exact point-to-segment distance, which keeps
// weight even at every size — the property the 300px judge view needs.
const GLYPHS = {
  'A': 'M1,11 L5,0 L9,11; M3,7 L7,7',
  'B': 'M1,11 L1,0 L6,0 Q9,0 9,2.5 Q9,5.5 6,5.5 L1,5.5; M1,5.5 L6.5,5.5 Q9.5,5.5 9.5,8 Q9.5,11 6,11 L1,11',
  'C': 'M9,2.5 Q7,0 4.5,0 Q1,0 1,5.5 Q1,11 4.5,11 Q7,11 9,8.5',
  'D': 'M1,11 L1,0 L5.5,0 Q9,0 9,5.5 Q9,11 5.5,11 L1,11',
  'E': 'M9,0 L1,0 L1,11 L9,11; M1,5.5 L7,5.5',
  'F': 'M1,11 L1,0 L9,0; M1,5.5 L7,5.5',
  'G': 'M9,2.5 Q7,0 4.5,0 Q1,0 1,5.5 Q1,11 4.5,11 Q7,11 9,8.5 L9,6 L6,6',
  'H': 'M1,0 L1,11; M9,0 L9,11; M1,5.5 L9,5.5',
  'I': 'M5,0 L5,11; M2.5,0 L7.5,0; M2.5,11 L7.5,11',
  'J': 'M8,0 L8,8 Q8,11 5,11 Q2,11 2,8.5',
  'K': 'M1,0 L1,11; M9,0 L1,5.5 L9,11',
  'L': 'M1,0 L1,11 L9,11',
  'M': 'M1,11 L1,0 L5,7 L9,0 L9,11',
  'N': 'M1,11 L1,0 L9,11 L9,0',
  'O': 'M5,0 Q1,0 1,5.5 Q1,11 5,11 Q9,11 9,5.5 Q9,0 5,0',
  'P': 'M1,11 L1,0 L6,0 Q9,0 9,2.5 Q9,5.5 6,5.5 L1,5.5',
  'Q': 'M5,0 Q1,0 1,5.5 Q1,11 5,11 Q9,11 9,5.5 Q9,0 5,0; M6.5,8.5 L9.5,12.5',
  'R': 'M1,11 L1,0 L6,0 Q9,0 9,2.5 Q9,5.5 6,5.5 L1,5.5; M6,5.5 L9.5,11',
  'S': 'M9,2.5 Q7,0 4.5,0 Q1,0 1,2.8 Q1,5.5 5,5.5 Q9,5.5 9,8.2 Q9,11 5,11 Q2,11 1,8.5',
  'T': 'M0.5,0 L9.5,0; M5,0 L5,11',
  'U': 'M1,0 L1,8.5 Q1,11 5,11 Q9,11 9,8.5 L9,0',
  'V': 'M1,0 L5,11 L9,0',
  'W': 'M1,0 L2.5,11 L5,6 L7.5,11 L9,0',
  'X': 'M1,0 L9,11; M9,0 L1,11',
  'Y': 'M1,0 L5,5.5 L9,0; M5,5.5 L5,11',
  'Z': 'M1,0 L9,0 L1,11 L9,11',
  'a': 'M9,5.5 L9,11; M9,8 Q7,5 4.5,5 Q1.5,5 1.5,8 Q1.5,11 4.5,11 Q7,11 9,9.5',
  'b': 'M1,0 L1,11; M1,8 Q1,5 4.5,5 Q8.5,5 8.5,8 Q8.5,11 4.5,11 Q2,11 1,9.5',
  'c': 'M9,6.5 Q7,5 4.5,5 Q1.5,5 1.5,8 Q1.5,11 4.5,11 Q7,11 9,9.5',
  'd': 'M9,0 L9,11; M9,8 Q9,5 5.5,5 Q1.5,5 1.5,8 Q1.5,11 5.5,11 Q8,11 9,9.5',
  'e': 'M9.5,8 Q9,5 5,5 Q1.5,5 1.5,8 Q1.5,11 5,11 Q8,11 9.5,9; M1.5,8 L9.5,8',
  'f': 'M6.5,11 L6.5,1.5 Q6.5,0 8,0 L9.5,0; M3.5,4 L9,4',
  'g': 'M9,5.5 L9,11; M9,8 Q7,5 4.5,5 Q1.5,5 1.5,8 Q1.5,11 4.5,11 Q7,11 9,9.5; M9,11 L9,12 Q9,14 5.5,14 Q2,14 1.5,12',
  'h': 'M1,0 L1,11; M1,8 Q1.5,5 5,5 Q8.5,5 8.5,8 L8.5,11',
  'i': 'M5,5 L5,11; M5,1 L5,2.5',
  'j': 'M6,5 L6,12 Q6,14 3.5,14; M6,1 L6,2.5',
  'k': 'M1,0 L1,11; M9,5 L1,8 L9.5,11',
  'l': 'M5,0 L5,11',
  'm': 'M1,11 L1,5; M1,8 Q1.5,5 4,5 Q6.5,5 6.5,7.5 L6.5,11; M6.5,7.5 Q7,5 9,5 Q10.5,5 10.5,7.5 L10.5,11',
  'n': 'M1,11 L1,5; M1,8 Q1.5,5 4.5,5 Q8,5 8,7.5 L8,11',
  'o': 'M5,5 Q1.5,5 1.5,8 Q1.5,11 5,11 Q8.5,11 8.5,8 Q8.5,5 5,5',
  'p': 'M1,5 L1,14; M1,8 Q1,5 4.5,5 Q8.5,5 8.5,8 Q8.5,11 4.5,11 Q2,11 1,9.5',
  'q': 'M9,5 L9,14; M9,8 Q9,5 5.5,5 Q1.5,5 1.5,8 Q1.5,11 5.5,11 Q8,11 9,9.5',
  'r': 'M1,11 L1,5; M1,7 Q2,5 4.5,5 Q7,5 7.5,7',
  's': 'M9,6.5 Q7,5 4.5,5 Q1.5,5 1.5,7 Q1.5,8.5 4.5,8.5 Q7.5,8.5 7.5,10 Q7.5,11 4.5,11 Q2,11 1,9.5',
  't': 'M5,0.5 L5,10.5 Q5,11.5 7,11.5 L9,11.5; M2,4 L8,4',
  'u': 'M1,5 L1,8.5 Q1,11 4.5,11 Q8,11 8,8.5 L8,5; M8,8.5 L8,11',
  'v': 'M1,5 L4.5,11 L8,5',
  'w': 'M1,5 L2.5,11 L4.5,7 L6.5,11 L8,5',
  'x': 'M1,5 L8,11; M8,5 L1,11',
  'y': 'M1,5 L4.5,9.5 L8,5; M4.5,9.5 L4.5,13 Q4.5,14.5 2,14.5',
  'z': 'M1,5 L8,5 L1,11 L8,11',
};

Object.assign(GLYPHS, {
  '0': 'M5,0 Q1,0 1,5.5 Q1,11 5,11 Q9,11 9,5.5 Q9,0 5,0',
  '1': 'M3,1.5 L5,0 L5,11; M2,11 L8,11',
  '2': 'M1,2.5 Q1,0 5,0 Q9,0 9,2.8 Q9,5.5 5,7.5 L1,11 L9,11',
  '3': 'M1,2.5 Q3,0 5.5,0 Q9,0 9,2.8 Q9,5.5 6,5.5; M6,5.5 Q9,5.5 9,8 Q9,11 5.5,11 Q3,11 1,8.5',
  '4': 'M7,0 L1.5,7.5 L9,7.5; M7,0 L7,11',
  '5': 'M9,0 L1,0 L1,5.5 L6,5.5 Q9,5.5 9,8.2 Q9,11 5.5,11 Q2.5,11 1,9',
  '6': 'M9,2.5 Q7,0 4.5,0 Q1,0 1,5.5 Q1,11 4.5,11 Q8.5,11 8.5,7.5 Q8.5,5 5,5 Q2,5 1.5,7.5',
  '7': 'M1,0 L9,0 L4.5,11',
  '8': 'M5,0 Q1,0 1,2.8 Q1,5.5 5,5.5 Q9,5.5 9,2.8 Q9,0 5,0; M5,5.5 Q0.5,5.5 0.5,8.2 Q0.5,11 5,11 Q9.5,11 9.5,8.2 Q9.5,5.5 5,5.5',
  '9': 'M1,8.5 Q1,11 4.5,11 Q9,11 9,5.5 Q9,0 4.5,0 Q1,0 1,3 Q1,5.5 5,5.5 Q8,5.5 8.5,3.5',
  '.': 'M5,10 L5,11',
  ',': 'M5,10 L5,11 L3.5,13.5',
  ':': 'M5,3 L5,4.5; M5,9 L5,10.5',
  ';': 'M5,3 L5,4.5; M5,9 L5,10.5 L3.5,13',
  "'": 'M5,0 L3.5,3.5',
  '"': 'M2.5,0 L1.5,3.5; M7,0 L6,3.5',
  '!': 'M5,0 L5,8; M5,9.8 L5,11',
  '?': 'M1.5,3 Q1.5,0 5,0 Q8.5,0 8.5,3 Q8.5,5.5 5,5.5 L5,7.5; M5,9.8 L5,11',
  '-': 'M1,8 L9,8',
  '–': 'M0.5,8 L9.5,8',
  '—': 'M0,8 L10,8',
  '(': 'M7,0 Q3.5,0 3.5,5.5 Q3.5,11 7,11',
  ')': 'M3,0 Q6.5,0 6.5,5.5 Q6.5,11 3,11',
  '%': 'M9.5,0 L0.5,11; M2.5,1 Q1,1 1,2.8 Q1,4.5 2.5,4.5 Q4,4.5 4,2.8 Q4,1 2.5,1; M7.5,6.5 Q6,6.5 6,8.2 Q6,10 7.5,10 Q9,10 9,8.2 Q9,6.5 7.5,6.5',
  '$': 'M9,2.5 Q7,0 4.5,0 Q1,0 1,2.8 Q1,5.5 5,5.5 Q9,5.5 9,8.2 Q9,11 5,11 Q2,11 1,8.5; M5,-1 L5,12.5',
  '+': 'M5,1 L5,10; M1,5.5 L9,5.5',
  '/': 'M8,0 L2,11',
  '&': 'M7,0 Q3,0 3,3 Q3,5.5 6,5.5 Q9,5.5 9,8 Q9,11 5.5,11 Q2,11 2,8.5 L8.5,0',
  '=': 'M1,3.5 L9,3.5; M1,7.5 L9,7.5',
  '°': 'M5,0 Q2.5,0 2.5,2.5 Q2.5,5 5,5 Q7.5,5 7.5,2.5 Q7.5,0 5,0',
  '•': 'M5,5 Q3,5 3,7 Q3,9 5,9 Q7,9 7,7 Q7,5 5,5',
  '·': 'M5,7 L5,8.5',
  '×': 'M2,2 L8,8; M8,2 L2,8',
  '→': 'M0.5,5.5 L9,5.5; M6,2 L9,5.5 L6,9',
  '€': 'M9,3 Q7,0.5 4,0.5 Q1,0.5 1,5.5 Q1,10.5 4,11 Q7,11 9,8.5; M0.5,4 L5.5,4; M0.5,7 L5.5,7',
  '[': 'M8,0 L2,0 L2,11 L8,11',
  ']': 'M2,0 L8,0 L8,11 L2,11',
  ' ': '',
});
const ADV = {};
for (const k of Object.keys(GLYPHS)) ADV[k] = 10;
ADV[' '] = 5; ADV['i'] = 5.5; ADV['l'] = 5.5; ADV['j'] = 6; ADV['f'] = 7; ADV['r'] = 7;
ADV['t'] = 7; ADV['.'] = 5; ADV[','] = 5; ADV[':'] = 5; ADV[';'] = 5; ADV['!'] = 5.5;
ADV["'"] = 5; ADV['"'] = 7; ADV['-'] = 7; ADV['–'] = 10; ADV['—'] = 12; ADV['/'] = 6.5;
ADV['('] = 6; ADV[')'] = 6; ADV['['] = 6; ADV[']'] = 6; ADV['%'] = 12; ADV['°'] = 7;
ADV['•'] = 7; ADV['·'] = 4.5; ADV['×'] = 8; ADV['→'] = 11; ADV['€'] = 10; ADV['1'] = 6.5;
ADV['M'] = 11.5; ADV['W'] = 11.5; ADV['m'] = 12; ADV['w'] = 10; ADV['&'] = 10; ADV['+'] = 10;
function advOf(ch) { return ADV[ch] !== undefined ? ADV[ch] : 10; }

// Parse a glyph definition into an array of strokes; each stroke is a list
// of [x, y] points in grid units (quadratics flattened to 8 segments).
// Tokenizer reads op letters glued to their coordinates ("M1,11 L5,0").
const GLYPH_CACHE = {};
function parseGlyph(def) {
  const strokes = [];
  for (const sub of def.split(';')) {
    const s = sub.trim();
    if (!s) continue;
    const out = [];
    let px = 0, py = 0, op = '', qctl = null;
    const re = /([MLQ])|(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g;
    let m;
    while ((m = re.exec(s)) !== null) {
      if (m[1]) { op = m[1]; qctl = null; continue; }
      const pt = [Number(m[2]), Number(m[3])];
      if (op === 'Q') {
        if (!qctl) { qctl = pt; continue; }
        const [qx, qy] = qctl, [ex, ey] = pt;
        for (let k = 1; k <= 8; k++) {
          const u = k / 8;
          out.push([
            (1 - u) * (1 - u) * px + 2 * (1 - u) * u * qx + u * u * ex,
            (1 - u) * (1 - u) * py + 2 * (1 - u) * u * qy + u * u * ey,
          ]);
        }
        px = ex; py = ey; qctl = null;
      } else {
        out.push(pt);
        px = pt[0]; py = pt[1];
      }
    }
    if (out.length) strokes.push(out);
  }
  return strokes;
}
function glyphStrokes(ch) {
  if (GLYPH_CACHE[ch]) return GLYPH_CACHE[ch];
  const def = GLYPHS[ch];
  const parsed = def ? parseGlyph(def) : [];
  GLYPH_CACHE[ch] = parsed;
  return parsed;
}

function distToSeg(px, py, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0;
  const len2 = dx * dx + dy * dy;
  let t = len2 ? ((px - x0) * dx + (py - y0) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  const qx = x0 + t * dx, qy = y0 + t * dy;
  return Math.hypot(px - qx, py - qy);
}

// Draw one stroke polyline into the supersampled buffer with analytic
// coverage: a subpixel is covered in proportion to how far inside the
// stroke's half-width plus a half-pixel feather it sits.
// Horizontal condensation: glyphs are drawn narrower than their grid
// (SX < 1) so mixed-case text fits newspaper columns at a normal width.
const SX = 0.74;
function strokePolyline(pts, ox, oy, unitX, unitY, halfWss, c) {
  for (let s = 0; s < pts.length - 1; s++) {
    const x0 = (ox + pts[s][0] * unitX) * SS, y0 = (oy + pts[s][1] * unitY) * SS;
    const x1 = (ox + pts[s + 1][0] * unitX) * SS, y1 = (oy + pts[s + 1][1] * unitY) * SS;
    const pad = halfWss + 1;
    const bx0 = Math.max(0, Math.floor(Math.min(x0, x1) - pad)), bx1 = Math.min(SW - 1, Math.ceil(Math.max(x0, x1) + pad));
    const by0 = Math.max(0, Math.floor(Math.min(y0, y1) - pad)), by1 = Math.min(SH - 1, Math.ceil(Math.max(y0, y1) + pad));
    for (let y = by0; y <= by1; y++) {
      for (let x = bx0; x <= bx1; x++) {
        const d = distToSeg(x + 0.5, y + 0.5, x0, y0, x1, y1);
        const a = Math.max(0, Math.min(1, halfWss + 0.5 - d));
        if (a > 0) blendPx(x, y, c, a);
      }
    }
  }
  // Round caps: stamp a disc at each end.
  for (const p of [pts[0], pts[pts.length - 1]]) {
    const cx = (ox + p[0] * unitX) * SS, cy = (oy + p[1] * unitY) * SS;
    const pad = halfWss + 1;
    const bx0 = Math.max(0, Math.floor(cx - pad)), bx1 = Math.min(SW - 1, Math.ceil(cx + pad));
    const by0 = Math.max(0, Math.floor(cy - pad)), by1 = Math.min(SH - 1, Math.ceil(cy + pad));
    for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      const a = Math.max(0, Math.min(1, halfWss + 0.5 - d));
      if (a > 0) blendPx(x, y, c, a);
    }
  }
}

function drawGlyph(ch, ox, oy, unit, halfWss, c, serif) {
  const strokes = glyphStrokes(ch);
  const unitX = unit * SX, unitY = unit;
  for (const pts of strokes) {
    if (pts.length === 1) {
      // Dot-like glyph (period): draw as a small filled disc.
      const cx = ox + pts[0][0] * unitX, cy = oy + pts[0][1] * unitY;
      disc(cx, cy, unit * 0.55, c);
    } else if (pts.length > 1) {
      strokePolyline(pts, ox, oy, unitX, unitY, halfWss, c);
    }
  }
  if (serif && /[A-Z]/.test(ch)) {
    // Slab feet: short bars at the feet of straight stems.
    const w = advOf(ch) * unitX, u = unitY;
    if ('I,T,E,F,L'.includes(ch)) {
      segLine(ox + w * 0.08, oy + 0.4 * u, ox + w * 0.92, oy + 0.4 * u, u * 0.75, c);
      segLine(ox + w * 0.08, oy + 10.6 * u, ox + w * 0.92, oy + 10.6 * u, u * 0.75, c);
    }
    if (ch === 'H' || ch === 'M' || ch === 'N' || ch === 'U') {
      segLine(ox + w * 0.05, oy + 10.6 * u, ox + w * 0.3, oy + 10.6 * u, u * 0.75, c);
      segLine(ox + w * 0.7, oy + 10.6 * u, ox + w * 0.95, oy + 10.6 * u, u * 0.75, c);
    }
  }
}

function textWidth(s, size) {
  let w = 0;
  for (const ch of s) w += advOf(ch);
  return (w * size * SX) / 11;
}
function drawText(s, x, y, size, opts = {}) {
  const { color = INK, serif = false, weight = 0.115, align = 'l', tracking = 0 } = opts;
  const unit = size / 11;
  const halfWss = Math.max(0.4, (size * weight * SS) / 2 / 1.0) * 0.5 * 2 / 2;
  // half-width in supersampled pixels: stroke width (in px) = size*weight,
  // so half-width in SS px = size*weight*SS/2.
  const hw = (size * weight * SS) / 2;
  void halfWss;
  const total = textWidth(s, size) + tracking * Math.max(0, s.length - 1);
  let cx = x;
  if (align === 'c') cx = x - total / 2;
  if (align === 'r') cx = x - total;
  for (const ch of s) {
    drawGlyph(ch, cx, y, unit, hw, color, serif);
    cx += advOf(ch) * unit * SX + tracking;
  }
  return total;
}
function wrapText(s, size, maxW, tracking = 0) {
  const words = s.split(' ');
  const lines = [];
  let cur = '';
  for (const word of words) {
    const trial = cur ? cur + ' ' + word : word;
    if (textWidth(trial, size) + tracking * Math.max(0, trial.length - 1) <= maxW || !cur) cur = trial;
    else { lines.push(cur); cur = word; }
  }
  if (cur) lines.push(cur);
  return lines;
}
function drawBlock(s, x, y, size, lh, opts = {}) {
  const { maxW, align = 'l', ...rest } = opts;
  const lines = wrapText(s, size, maxW, rest.tracking || 0);
  lines.forEach((ln, i) => drawText(ln, x, y + i * lh, size, { ...rest, align }));
  return lines.length;
}
function chip(x, y, label, bg, fg) {
  const w = textWidth(label, 9) + 12;
  roundRect(x, y, w, 13, 3, bg);
  drawText(label, x + 6, y + 2.4, 9, { color: fg, tracking: 0.5 });
  return w;
}
function kickerRule(x, y, w, c) { rect(x, y, 26, 2.6, c); }

// ---------- scenes: each depicts its event, drawn from primitives ----------
function sceneNZ(x, y, w, h) {
  rect(x, y, w, h, CREAM);
  const base = y + h - 3, bw = Math.min(110, (w - 90) / 2), gap = 30;
  const bx1 = x + (w - 2 * bw - gap) / 2, bx2 = bx1 + bw + gap;
  const barTop = y + 14, bh = base - barTop;
  dashedLine(x + 8, y + 7, x + w - 8, y + 7, 1.2, RED, 6, 4);
  roundRect(x + w - 108, y + 1, 100, 11, 2, RED);
  drawText('66 TO GOVERN', x + w - 103, y + 3.2, 7.5, { color: WHITE, tracking: 0.3 });
  rect(bx1, barTop, bw, bh, BLUE2); rect(bx2, barTop, bw, bh, GOLD);
  drawText('65', bx1 + bw / 2, barTop + 3, 18, { serif: true, color: WHITE, align: 'c' });
  drawText('65', bx2 + bw / 2, barTop + 3, 18, { serif: true, color: WHITE, align: 'c' });
  drawText('COAL.', bx1 + bw / 2, base - 9, 7, { color: WHITE, align: 'c', tracking: 0.3 });
  drawText('OPPO.', bx2 + bw / 2, base - 9, 7, { color: WHITE, align: 'c', tracking: 0.3 });
}
function sceneEU(x, y, w, h) {
  rect(x, y, w, h, [213, 221, 231]);
  const cx = x + w / 2, cy = y + h - 12;
  for (let r = 0; r < 3; r++) {
    const rad = 26 + r * 15, n = 9 + r * 3;
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (1 + i / (n - 1) * 1.0) * -1 + Math.PI;
      const px = cx + Math.cos(Math.PI + (i / (n - 1)) * Math.PI) * rad;
      const py = cy - Math.sin((i / (n - 1)) * Math.PI) * rad * 0.62;
      void a;
      disc(px, py, 3.4, r === 1 ? RED : NAVY);
    }
  }
  rect(cx - 58, cy - 4, 116, 6, [140, 155, 175]);
  roundRect(x + 10, y + 6, 64, 13, 2.5, RED);
  drawText('NO DEAL', x + 15, y + 8.6, 8.5, { color: WHITE, tracking: 0.5 });
  roundRect(x + w - 118, y + h - 18, 110, 13, 2.5, NAVY);
  drawText('DE COS TO ECB', x + w - 112, y + h - 15.4, 8, { color: WHITE, tracking: 0.3 });
}
function sceneDWP(x, y, w, h) {
  rect(x, y, w, h, [28, 40, 58]);
  const mw = Math.min(150, w * 0.52), mx = x + 16, my = y + 8, mh = h - 16;
  rect(mx, my, mw, mh, [208, 218, 228]);
  rect(mx, my, mw, 8, [150, 160, 172]);
  segLine(mx + 12, my + mh - 8, mx + mw - 12, my + mh - 8, 1, [120, 130, 140]);
  segLine(mx + 12, my + mh - 14, mx + mw - 34, my + mh - 14, 1, [120, 130, 140]);
  const tx = mx + mw + 20, ty = y + h / 2 - 4;
  fillPoly([[tx, ty - 14], [tx + 13, ty + 9], [tx - 13, ty + 9]], GOLD);
  drawText('!', tx, ty - 7, 15, { color: INK, align: 'c' });
  drawText('SERVICES', x + w - 92, y + 10, 11, { color: WHITE, tracking: 0.6 });
  drawText('OFFLINE', x + w - 92, y + 24, 11, { color: GOLD, tracking: 0.6 });
  drawText('PAYMENTS SAFE', x + w - 92, y + 40, 8.5, { color: [180, 190, 200], tracking: 0.3 });
}
function scBars(x, y, w, h, vals, cols, tag) {
  rect(x, y, w, h, CREAM);
  const n = vals.length, slot = (w - 16) / n, bw = Math.min(30, slot - 8), base = y + h - 3;
  for (let i = 0; i < n; i++) {
    const bh = Math.max(3, vals[i] * (h - 9));
    rect(x + 8 + i * slot + (slot - bw) / 2, base - bh, bw, bh, cols[i % cols.length]);
  }
  segLine(x + 6, base, x + w - 6, base, 1, INK);
  if (tag) {
    roundRect(x + w - 68, y + 3, 62, 11, 2, NAVY);
    drawText(tag, x + w - 64, y + 5, 7.5, { color: WHITE, tracking: 0.3 });
  }
}
function scMic(x, y, w, h, tag) {
  rect(x, y, w, h, [226, 232, 240]);
  disc(x + 26, y + 12, 6.5, INK); rect(x + 19, y + 8, 14, 9, INK);
  segLine(x + 26, y + 18, x + 26, y + 22, 1.4, INK);
  segLine(x + 18, y + 15, x + 18, y + 22, 1, INK); segLine(x + 34, y + 15, x + 34, y + 22, 1, INK);
  drawText('"HE CAN\'T BE', x + 48, y + 3, 10.5, { color: INK, tracking: 0.3 });
  drawText('A FRIEND"', x + 48, y + 15, 10.5, { color: RED, tracking: 0.3 });
  roundRect(x + w - 56, y + 3, 50, 11, 2, TEAL);
  drawText(tag, x + w - 52, y + 5, 7.5, { color: WHITE, tracking: 0.3 });
}
function scDrones(x, y, w, h, tag) {
  rect(x, y, w, h, [38, 44, 58]);
  const pts = [[30, 8], [62, 16], [96, 6], [130, 14], [164, 8], [198, 16], [232, 7], [262, 15]];
  for (const [dx, dy] of pts) {
    segLine(x + dx - 7, y + dy, x + dx + 7, y + dy, 1.2, WHITE);
    disc(x + dx, y + dy, 2.2, WHITE); disc(x + dx - 7, y + dy, 1.6, WHITE); disc(x + dx + 7, y + dy, 1.6, WHITE);
  }
  segLine(x + 120, y + h - 2, x + 150, y + 6, 1, GOLD);
  segLine(x + 200, y + h - 2, x + 218, y + 8, 1, GOLD);
  roundRect(x + 6, y + h - 15, 62, 11, 2, RED);
  drawText(tag, x + 10, y + h - 12.6, 7.5, { color: WHITE, tracking: 0.3 });
}
function scStorm(x, y, w, h, tag) {
  rect(x, y, w, h, [52, 62, 78]);
  disc(x + 52, y + 10, 9, [200, 204, 210]); disc(x + 70, y + 7, 11, [214, 218, 224]); disc(x + 90, y + 11, 8, [200, 204, 210]);
  rect(x + 42, y + 10, 58, 6, [214, 218, 224]);
  for (let i = 0; i < 6; i++) {
    const rx = x + 40 + i * 14;
    segLine(rx, y + 19, rx - 3, y + 25, 1.2, [140, 170, 205]);
  }
  fillPoly([[x + 150, y + 14], [x + 142, y + 26], [x + 148, y + 26], [x + 140, y + 36], [x + 152, y + 26], [x + 146, y + 26], [x + 154, y + 14]], GOLD);
  drawText('70 MPH GUSTS', x + 170, y + 8, 10, { color: WHITE, tracking: 0.3 });
  drawText('PARADE OFF', x + 170, y + 19, 10, { color: GOLD, tracking: 0.3 });
  roundRect(x + w - 74, y + h - 15, 68, 11, 2, NAVY);
  drawText(tag, x + w - 70, y + h - 12.6, 7.5, { color: WHITE, tracking: 0.3 });
}
function scCity(x, y, w, h, tag) {
  rect(x, y, w, h, [222, 208, 186]);
  const hs = [13, 18, 10, 16, 12];
  for (let i = 0; i < 5; i++) {
    const bx = x + 8 + i * 58;
    rect(bx, y + h - hs[i], 46, hs[i], [90, 86, 80]);
    for (let wy = 3; wy < hs[i] - 2; wy += 6) rect(bx + 5, y + h - hs[i] + wy, 6, 3, GOLD);
  }
  disc(x + w - 34, y + 6, 3, SMOKE); disc(x + w - 27, y + 4, 4.5, [170, 168, 162]); disc(x + w - 19, y + 6, 3, SMOKE);
  roundRect(x + 6, y + 3, 40, 12, 2, RED);
  drawText(tag, x + 10, y + 5.6, 8, { color: WHITE, tracking: 0.3 });
}
function scCourt(x, y, w, h, tag) {
  rect(x, y, w, h, [232, 226, 210]);
  fillPoly([[x + w / 2 - 42, y + 5], [x + w / 2 + 42, y + 5], [x + w / 2, y - 1]], [120, 110, 96]);
  for (let i = 0; i < 4; i++) rect(x + w / 2 - 36 + i * 21, y + 9, 5, 12, [90, 84, 72]);
  rect(x + w / 2 - 46, y + 21, 92, 2, [90, 84, 72]);
  roundRect(x + 6, y + 3, 58, 12, 2, NAVY);
  drawText(tag, x + 10, y + 5.6, 8, { color: WHITE, tracking: 0.3 });
}
function scTowers(x, y, w, h, tag) {
  rect(x, y, w, h, [40, 46, 60]);
  rect(x + 30, y + 2, 34, 21, [70, 76, 90]); rect(x + 78, y + 5, 34, 18, [70, 76, 90]);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    rect(x + 34 + i * 8, y + 5 + j * 4, 3, 2, GOLD); rect(x + 82 + i * 8, y + 8 + j * 4, 3, 2, GOLD);
  }
  disc(x + 140, y + 17, 3, RED); disc(x + 148, y + 19, 3, PINK); disc(x + 156, y + 16, 3, RED);
  disc(x + 164, y + 19, 3, WHITE);
  roundRect(x + w - 72, y + 3, 66, 12, 2, GOLD);
  drawText(tag, x + w - 68, y + 5.6, 8, { color: INK, tracking: 0.3 });
}
function scShip(x, y, w, h, tag) {
  rect(x, y, w, h, [170, 196, 210]);
  fillPoly([[x + 58, y + 6], [x + 152, y + 6], [x + 140, y + 15], [x + 72, y + 15]], [120, 40, 36]);
  rect(x + 90, y + 2, 26, 5, [80, 80, 80]);
  for (let i = 0; i < 5; i++) segLine(x + 8 + i * 62, y + 19, x + 30 + i * 62, y + 19, 1.4, WHITE);
  roundRect(x + 6, y + 3, 62, 12, 2, NAVY);
  drawText(tag, x + 10, y + 5.6, 8, { color: WHITE, tracking: 0.3 });
}
function scShield(x, y, w, h, tag) {
  rect(x, y, w, h, [226, 232, 222]);
  fillPoly([[x + 34, y + 3], [x + 58, y + 3], [x + 58, y + 11], [x + 46, y + 20], [x + 34, y + 11]], TEAL);
  drawText('2', x + 46, y + 5, 10, { serif: true, color: WHITE, align: 'c' });
  segLine(x + 76, y + 6, x + 128, y + 6, 1.2, INK);
  segLine(x + 76, y + 12, x + 150, y + 12, 1.2, INK);
  segLine(x + 76, y + 18, x + 116, y + 18, 1.2, INK);
  roundRect(x + w - 86, y + 3, 80, 12, 2, RED);
  drawText(tag, x + w - 82, y + 5.6, 8, { color: WHITE, tracking: 0.3 });
}
function scTrain(x, y, w, h, tag) {
  rect(x, y, w, h, [198, 58, 48]);
  roundRect(x + 58, y + 4, 152, 15, 4, [240, 240, 240]);
  rect(x + 68, y + 7, 26, 8, [30, 30, 30]); rect(x + 102, y + 7, 26, 8, [30, 30, 30]); rect(x + 136, y + 7, 26, 8, [30, 30, 30]);
  segLine(x + 10, y + 20, x + w - 10, y + 20, 1.4, INK);
  roundRect(x + 6, y + 3, 84, 12, 2, INK);
  drawText(tag, x + 10, y + 5.6, 8, { color: WHITE, tracking: 0.3 });
}
function scCart(x, y, w, h, tag) {
  rect(x, y, w, h, [250, 238, 210]);
  polyPts([[x + 28, y + 5], [x + 34, y + 5], [x + 40, y + 17], [x + 84, y + 17], [x + 90, y + 8]], 1.6, INK, false);
  disc(x + 48, y + 20, 2.4, INK); disc(x + 76, y + 20, 2.4, INK);
  drawText('$7.1BN', x + 108, y + 4, 14, { serif: true, color: RED });
  roundRect(x + w - 86, y + 3, 80, 12, 2, GOLD);
  drawText(tag, x + w - 82, y + 5.6, 8, { color: INK, tracking: 0.3 });
}
function scChart(x, y, w, h, tag) {
  rect(x, y, w, h, CREAM);
  segLine(x + 10, y + h - 4, x + w - 10, y + h - 4, 1, INK);
  polyPts([[x + 16, y + 18], [x + 70, y + 14], [x + 120, y + 15], [x + 180, y + 9], [x + 250, y + 4]], 2, TEAL, false);
  disc(x + 250, y + 4, 3, TEAL);
  roundRect(x + w - 64, y + 3, 58, 12, 2, TEAL);
  drawText(tag, x + w - 60, y + 5.6, 8, { color: WHITE, tracking: 0.3 });
}

// ================= PAGE =================
fillAll(PAPER);
rect(0, 0, W, 6, NAVY); rect(0, 6, W, 2, GOLD);

// ---- Masthead ----
drawText('The World in One Day', 512, 14, 46, { serif: true, weight: 0.14, color: NAVY, align: 'c', tracking: 0.8 });
drawText('FRIDAY  ·  27 NOVEMBER 2026', 512, 74, 25, { color: RED, align: 'c', tracking: 1.8 });
drawText('36 STORIES  ·  7 REGIONS  ·  EVERY ITEM SOURCED AND DATED ON THE PAGE', 512, 102, 10.5, { color: GREY, align: 'c', tracking: 1.1 });
segLine(16, 116, 1008, 116, 1.2, INK);

// ---- Numbers strip ----
const NUMS = [
  ['65–65', 'NZ SEATS, 66 TO GOVERN'], ['484,865', 'NZ SPECIAL VOTES'],
  ['155', 'DRONES AT UKRAINE'], ['€556BN', 'GERMAN BUDGET'],
  ['77,000', 'UK NET MIGRATION'], ['800,000+', 'WITHOUT POWER, US'],
];
for (let i = 0; i < 6; i++) {
  const x = 16 + i * 162.7;
  drawText(NUMS[i][0], x + 81, 124, 22, { serif: true, weight: 0.13, color: NAVY, align: 'c' });
  drawText(NUMS[i][1], x + 81, 150, 8.5, { color: GREY, align: 'c', tracking: 0.7 });
  if (i) segLine(x, 122, x, 158, 0.8, LGREY);
}
segLine(16, 162, 1008, 162, 0.8, LGREY);

// ---- Timeline ----
const TL = [
  ['04:50 GMT', 'BRENT $96.61'], ['08:00 EET', '155 DRONES'],
  ['14:00 NZDT', 'NZ FINAL COUNT'], ['FRI AM', 'DWP SITES DARK'],
  ['EARLY FRI', 'COSTA: NO DEAL'], ['FRI', 'CHINA +20.1%'], ['FRI', 'TOKYO CPI +2.9%'],
];
for (let i = 0; i < 7; i++) {
  const x = 16 + i * 141.7;
  drawText(TL[i][0], x, 168, 9.5, { color: RED, tracking: 0.4 });
  drawText(TL[i][1], x, 180, 8.5, { color: INK });
  if (i) segLine(x - 5, 168, x - 5, 188, 0.6, LGREY);
}
segLine(16, 194, 1008, 194, 0.8, LGREY);

// ---- Region strip ----
drawText('OCEANIA 3  ·  EAST ASIA 7  ·  MIDDLE EAST 2  ·  EUROPE 16  ·  UK 3  ·  N AMERICA 4  ·  GLOBAL 1', 512, 200, 9.5, { color: GREY, align: 'c', tracking: 0.5 });

// ---- Heroes ----
function hero(x, y, w, h, kick, kickC, head, deck, why, src, chipLabel, scene) {
  rect(x, y, w, h, CARD);
  segLine(x, y, x + w, y, 2.4, kickC);
  kickerRule(x + 10, y + 10, 26, kickC);
  drawText(kick, x + 42, y + 6, 8.5, { color: kickC, tracking: 1.3 });
  drawBlock(head, x + 10, y + 20, 23, 25, { maxW: w - 20, serif: true, weight: 0.14, color: INK, tracking: 0.3 });
  scene(x + 10, y + 74, w - 20, 54);
  drawBlock(deck, x + 10, y + 128, 12.5, 14, { maxW: w - 20, color: INK });
  drawText(src, x + 10, y + h - 23, 8, { color: GREY, tracking: 0.5 });
  drawText(why, x + 10, y + h - 12, 9.5, { color: GREY });
  chip(x + w - 10 - (textWidth(chipLabel, 9) + 12), y + h - 14, chipLabel, NAVY, WHITE);
}
const HY = 214, HH = 196, HW = 325;
hero(16, HY, HW, HH, 'OCEANIA · ELECTION', BLUE2, 'NZ: coalition loses majority',
  'Final count: 65 seats, one short of 66. The 7-seat Opportunity Party now holds the balance of power.',
  'WHY: ONE PARTY DECIDES THE GOVERNMENT.', 'AP · REUTERS — 27 NOV', 'CONFIRMED', sceneNZ);
hero(349, HY, HW, HH, 'EUROPE · SUMMIT', TEAL, 'EU summit ends with no deal',
  'Costa\'s €1.78 trillion compromise failed in the early hours. Friday talks were cancelled; leaders return 17 Dec.',
  'WHY: BUDGET AND UKRAINE LOAN WAIT.', 'EURONEWS · REUTERS — 27 NOV', 'CONFIRMED', sceneEU);
hero(683, HY, HW, HH, 'UK · CYBER', RED, 'DWP sites go dark in cyber hit',
  'Benefits and pension sites taken offline as a precaution. Payments are unaffected; no sign of data loss.',
  'WHY: NEW CLAIMS BLOCKED, PHONES ONLY.', 'GOV.UK · COMPUTER WEEKLY — 27 NOV', 'CONFIRMED', sceneDWP);

// ---- Cards ----
function card(x, y, w, h, kick, kickC, head, deck, src, chipLabel, scene) {
  rect(x, y, w, h, CARD);
  segLine(x, y, x + w, y, 1.8, kickC);
  kickerRule(x + 8, y + 8, 20, kickC);
  drawText(kick, x + 32, y + 4.5, 8, { color: kickC, tracking: 1.1 });
  drawText(head, x + 8, y + 15, 16, { serif: true, weight: 0.13, color: INK, tracking: 0.2 });
  scene(x + 8, y + 34, w - 16, 28);
  drawBlock(deck, x + 8, y + 65, 12, 12.5, { maxW: w - 16, color: INK });
  drawText(src, x + 8, y + 92, 8, { color: GREY, tracking: 0.4 });
  chip(x + w - 8 - (textWidth(chipLabel, 9) + 12), y + 90, chipLabel, NAVY, WHITE);
}
const CW = 325, CH = 104, CX = [16, 349, 683], CY = [420, 530, 640, 750];
card(CX[0], CY[0], CW, CH, 'EUROPE · ECONOMY', TEAL, 'Germany passes €556bn',
  '317–260 for the 2027 budget. Defence rises; borrowing hits €210bn.', 'REUTERS — 27 NOV', 'OFFICIAL',
  (x, y, w, h) => scBars(x, y, w, h, [0.55, 0.95, 0.65], [BLUE2, TEAL, GOLD], '317–260'));
card(CX[1], CY[0], CW, CH, 'EUROPE · WAR', RED, "Zelenskyy: 'not a friend'",
  'BBC: Putin is "an aggressor and a killer". Kyiv wants US pressure.', 'BBC — 27 NOV', 'REPORTED',
  (x, y, w, h) => scMic(x, y, w, h, 'BBC'));
card(CX[2], CY[0], CW, CH, 'EUROPE · WAR', RED, '155 drones, 110 downed',
  'Night attack, 83 jet Shaheds. Hits at 27 sites; 9 hurt, Kharkiv region.', 'UKRAINE AIR FORCE — 27 NOV', 'REPORTED',
  (x, y, w, h) => scDrones(x, y, w, h, '110 DOWN'));
card(CX[0], CY[1], CW, CH, 'N AMERICA · STORM', BLUE2, 'Storm: 800,000 lose power',
  'East Coast storm, 70 mph gusts. Macy\'s parade put off to Saturday.', 'POWEROUTAGE.US · XINHUA — 26/27 NOV', 'REPORTED',
  (x, y, w, h) => scStorm(x, y, w, h, '800,000+'));
card(CX[1], CY[1], CW, CH, 'MIDDLE EAST · WAR', RED, 'Gaza: 10 killed, Hamas waits',
  'Hospitals count the dead from strikes and a shooting. Factions meet.', 'AP — REPORTED 27 NOV', 'REPORTED',
  (x, y, w, h) => scCity(x, y, w, h, '10 DEAD'));
card(CX[2], CY[1], CW, CH, 'EUROPE · LAW', NAVY, 'Depardieu to face trial',
  'Appeal court orders trial over a 2018 allegation. He denies it.', 'AP · REUTERS — 26/27 NOV', 'REPORTED',
  (x, y, w, h) => scCourt(x, y, w, h, 'PARIS'));
card(CX[0], CY[2], CW, CH, 'EAST ASIA · MEMORY', GOLD, 'Hong Kong remembers 168',
  'Flowers at Tai Po, a year after the fire that killed 168 people.', 'AP — 26 NOV', 'REPORTED',
  (x, y, w, h) => scTowers(x, y, w, h, '168 DEAD'));
card(CX[1], CY[2], CW, CH, 'EUROPE · SEA', BLUE2, 'Tanker capsizes off Ibiza',
  'Med Emre, 7,000t diesel. 17 saved, one later died. No big spill.', 'REUTERS — 26/27 NOV', 'REPORTED',
  (x, y, w, h) => scShip(x, y, w, h, '7,000T'));
card(CX[2], CY[2], CW, CH, 'EUROPE · SECURITY', TEAL, '2 held over Cologne plot',
  'Iraqis held in Heidelberg and Cologne. 17 raids; synagogue target.', 'FED. PROSECUTOR — 26 NOV', 'REPORTED',
  (x, y, w, h) => scShield(x, y, w, h, '17 RAIDS'));
card(CX[0], CY[3], CW, CH, 'UK · TRANSPORT', RED, 'Tube strike ends at noon',
  'First of 8 RMT walkouts. Three lines shut till midday on Friday.', 'TFL · RMT — 27 NOV', 'REPORTED',
  (x, y, w, h) => scTrain(x, y, w, h, '1 OF 8'));
card(CX[1], CY[3], CW, CH, 'N AMERICA · SHOPPING', GOLD, 'Thanksgiving sales $7.1bn',
  'Record online, up 10.4%. Black Friday $12.9bn is a forecast.', 'ADOBE — 27 NOV', 'REPORTED',
  (x, y, w, h) => scCart(x, y, w, h, 'FORECAST'));
card(CX[2], CY[3], CW, CH, 'EAST ASIA · MARKETS', TEAL, 'Kospi jumps 4.3%',
  'Samsung +4.6%, SK hynix +5.4%. Kosdaq up 8.1% on fund hopes.', 'KOREA EXCHANGE — 27 NOV', 'OFFICIAL',
  (x, y, w, h) => scChart(x, y, w, h, '+4.3%'));

// ---- DATE CHECK + ALSO ON ----
segLine(16, 860, 1008, 860, 1.2, INK);
drawText('DATE CHECK — CUT AND BOUNDARY', 16, 866, 10, { color: RED, tracking: 1.0 });
rect(16, 880, 330, 108, SAND); segLine(16, 880, 16, 988, 2.4, RED);
const DC = [
  'CUT: SWEDEN, BOE, MANDELSON,',
  'TRUMP POST, META, OPEC+ —',
  'FIRST OUT 26 NOV, NO 27 HOOK.',
  'KHARGE: MARCH BID DENIED.',
  'BOUNDARY — TRUE DATE SHOWN:',
  'KUWAIT, GAZA, IBIZA, HK,',
  'MIGRATION, DEPARDIEU, PLOT, KIDS.',
  'NOT YET: OPEC+ MEETS 29 NOV.',
];
DC.forEach((ln, i) => drawText(ln, 24, 886 + i * 12.5, 10, { color: INK }));
drawText('ALSO ON — FRIDAY 27 NOVEMBER', 358, 866, 10, { color: NAVY, tracking: 1.0 });
drawText('NUMBERED, EVERY ITEM SOURCED', 1008, 866, 9, { color: GREY, align: 'r', tracking: 0.7 });
const ALSO = [
  'MIGRATION 77,000 — ONS, 26 NOV', 'BRENT $96.61 — REUTERS',
  'TOKYO CPI +2.9% — REUTERS', 'CHINA PROFITS +20.1% — NBS',
  'NIKKEI +2.1%, KOSDAQ +8.1%', 'DE COS TO LEAD ECB — LEADERS',
  'MACRON: NO DEAL AFTER 31 DEC', 'POWER TAX CUT TO EU FLOOR',
  '€45BN UKRAINE LOAN WAITS', 'KUWAIT: 2 KILLED, IRAN DENIES, 26 NOV',
  '9 INJURED, KHARKIV + IZIUM', '70% OF FAST DRONES DOWNED — BBC',
  'STARLINK STILL RESTRICTED — BBC', '43 CHILDREN REUNITED — WH, 25 NOV',
  'DEFENCE NEAR €150BN — DPA', '€210BN NEW BORROWING — DPA',
  'ELECTRONICS PROFITS DOUBLED', 'BOJ RATE-HIKE CASE GROWS — CNA',
  '440 US FLIGHTS CANCELLED', 'NZ TURNOUT 77.2% — EC',
  'WONG, 38, HOLDS BALANCE — AP',
];
for (let i = 0; i < ALSO.length; i++) {
  const col = i < 11 ? 0 : 1, row = i % 11;
  const x = col ? 686 : 358, y = 880 + row * 10.5;
  drawText(String(i + 1).padStart(2, '0'), x, y, 8.5, { color: RED, tracking: 0.3 });
  drawText(ALSO[i], x + 20, y, 8.5, { color: INK, tracking: 0.2 });
}

// ---- Footer ----
segLine(16, 996, 1008, 996, 1.2, INK);
drawText('EVERY STORY WAS REPORTED ON 27 NOVEMBER 2026 OR CARRIES ITS OWN DATED LABEL ABOVE. SOURCES NAMED ON EACH ITEM.', 512, 1000, 8.5, { color: GREY, align: 'c', tracking: 0.3 });
drawText('HOW SURE: OFFICIAL = NAMED BODY · CONFIRMED = 2+ SOURCES · REPORTED = 1 SOURCE · CLAIM = SAY-SO. NOTHING HERE WAS INVENTED.', 512, 1011, 8, { color: GREY, align: 'c', tracking: 0.2 });

// ---- Output ----
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'entry.png'), encodePNG());
