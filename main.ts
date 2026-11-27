// News image: Friday 27 November 2026. Node 22 stdlib only, no network.
// Draws a 1024x1024 broadsheet PNG with a hand-written 5x7 bitmap font
// and a hand-rolled PNG encoder, deterministically, to /output/entry.png
// (or $MAKEFUN_OUTPUT_DIR outside the grader).
//
// Run: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const W = 1024;
const H = 1024;

// ---- palette ------------------------------------------------------------
const PAPER = [247, 243, 232];
const INK = [20, 20, 20];
const NAVY = [16, 35, 63];
const RED = [179, 38, 30];
const GOLD = [201, 162, 39];
const TEAL = [15, 118, 110];
const WHITE = [255, 255, 255];
const GREY = [90, 90, 86];
const LINE = [200, 192, 172];
const CARD = [255, 253, 247];

// ---- framebuffer --------------------------------------------------------
const px = new Uint8Array(W * H * 3);
function fill(c) {
  for (let i = 0; i < W * H; i++) {
    px[i * 3] = c[0]; px[i * 3 + 1] = c[1]; px[i * 3 + 2] = c[2];
  }
}
function rect(x, y, w, h, c) {
  const x0 = Math.max(0, x), y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w), y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const i = (yy * W + xx) * 3;
      px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
    }
  }
}
function hline(x, y, w, c) { rect(x, y, w, 2, c); }

// ---- 5x7 bitmap font (uppercase; lowercase maps to uppercase) ----------
const FONT = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '10101', '01010'],
  X: ['10001', '01010', '00100', '00100', '00100', '01010', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ',': ['00000', '00000', '00000', '00000', '01100', '01100', '01000'],
  ':': ['00000', '01100', '01100', '00000', '01100', '01100', '00000'],
  ';': ['00000', '01100', '01100', '00000', '01100', '01100', '01000'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  '?': ['01110', '10001', '00001', '00010', '00100', '00000', '00100'],
  "'": ['00100', '00100', '01000', '00000', '00000', '00000', '00000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
  ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
  '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '&': ['01100', '10010', '10100', '01000', '10101', '10010', '01101'],
  '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'],
  '*': ['00000', '10101', '01110', '10101', '00000', '00000', '00000'],
  '"': ['01010', '01010', '00000', '00000', '00000', '00000', '00000'],
  '#': ['01010', '01010', '11111', '01010', '11111', '01010', '01010'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

function drawChar(x, y, ch, s, c) {
  const g = FONT[ch] || FONT[' '];
  for (let r = 0; r < 7; r++) {
    for (let col = 0; col < 5; col++) {
      if (g[r][col] === '1') rect(x + col * s, y + r * s, s, s, c);
    }
  }
}
function textWidth(t, s) { return t.length * 6 * s - s; }
function drawText(x, y, t, s, c) {
  const up = String(t).toUpperCase();
  for (let i = 0; i < up.length; i++) drawChar(x + i * 6 * s, y, up[i], s, c);
  return x + textWidth(up, s);
}
function drawTextC(x, y, w, t, s, c) {
  drawText(x + Math.max(0, Math.floor((w - textWidth(String(t).toUpperCase(), s)) / 2)), y, t, s, c);
}
function wrap(t, maxChars) {
  const words = String(t).split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? cur + ' ' + w : w;
    if (next.length <= maxChars) cur = next;
    else { if (cur) lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}
function drawBlock(x, y, t, s, c, maxChars, lh) {
  const lines = wrap(t, maxChars);
  lines.forEach((ln, i) => drawText(x, y + i * lh, ln, s, c));
  return lines.length;
}

// ---- PNG encoder (filter 0, zlib) ---------------------------------------
const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c;
  }
  return table;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  Buffer.from(data).copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'ascii'), Buffer.from(data)])), 8 + data.length);
  return out;
}
function encodePNG() {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    Buffer.from(px.subarray(y * W * 3, (y + 1) * W * 3)).copy(raw, y * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---- hero pictograms (drawn from rectangles: drone, bars, chessboard) --
function drawHeroArt(kind, x, y, c) {
  if (kind === 0) {
    rect(x, y + 6, 34, 4, c); rect(x + 6, y, 4, 16, c); rect(x + 24, y, 4, 16, c);
    rect(x + 12, y + 4, 10, 8, c);
  } else if (kind === 1) {
    rect(x, y + 12, 7, 8, c); rect(x + 10, y + 7, 7, 13, c); rect(x + 20, y + 2, 7, 18, c);
  } else {
    for (let r = 0; r < 4; r++) for (let col = 0; col < 4; col++)
      if ((r + col) % 2 === 0) rect(x + col * 8, y + r * 5, 8, 5, c);
  }
}

// ---- page ---------------------------------------------------------------
fill(PAPER);

// Masthead
rect(0, 0, W, 112, NAVY);
rect(0, 0, W, 6, GOLD);
drawTextC(0, 16, W, 'THE WORLD IN ONE DAY', 2, GOLD);
drawTextC(0, 38, W, 'FRIDAY 27 NOVEMBER 2026', 6, WHITE);
drawTextC(0, 90, W, 'EVENTS THAT HAPPENED, OR WERE FIRST REPORTED, ON THIS DAY', 2, WHITE);

// Date-check strip
rect(0, 112, W, 30, WHITE);
hline(0, 112, W, LINE); hline(0, 140, W, LINE);
drawText(16, 121, 'DATE CHECK: FRIDAY 27 NOVEMBER 2026', 2, RED);
drawText(700, 121, '24 STORIES - 8 FIELDS', 2, INK);

// UTC timeline strip
rect(0, 142, W, 30, NAVY);
const tlLabels = ['00:00 UTC', '06:00 UTC', '12:00 UTC', '18:00 UTC', '24:00 UTC'];
for (let i = 0; i < 5; i++) {
  const x = 24 + i * 248;
  rect(x, 148, 3, 8, GOLD);
  const lx = i === 4 ? x - 52 : x - 18;
  drawText(lx, 158, tlLabels[i], 1, WHITE);
}

// Heroes
const heroes = [
  {
    kick: 'MIDDLE EAST - LEAD', col: RED,
    head: 'DRONE STRIKE IN KUWAIT KILLS TWO ITALIANS',
    body: 'Two Rheinmetall technicians die at an air-defence station. Italy blames Iran; Tehran denies it.',
    src: '27 NOV (IST)',
  },
  {
    kick: 'NEW ZEALAND - LEAD', col: TEAL,
    head: 'NEW ZEALAND: FINAL COUNT DUE TODAY',
    body: 'Official result at 2pm NZ time. 400,000 special votes put the coalition\'s slim majority at stake.',
    src: 'REUTERS - 27 NOV',
  },
  {
    kick: 'CHESS - LEAD', col: NAVY,
    head: 'GUKESH AND SINDAROV STILL LEVEL',
    body: 'Game 3 of the world title match in Geneva is a 60-move draw. Three games, three draws: 1.5-1.5.',
    src: 'INDIA TODAY - 27 NOV (IST)',
  },
];
const heroY = 180, heroH = 246, heroW = 330, heroX0 = 8;
heroes.forEach((h, i) => {
  const x = heroX0 + i * (heroW + 8);
  rect(x, heroY, heroW, heroH, CARD);
  rect(x, heroY, heroW, 6, h.col);
  rect(x, heroY, heroW, 1, LINE);
  drawText(x + 12, heroY + 16, h.kick, 2, h.col);
  drawBlock(x + 12, heroY + 40, h.head, 3, INK, 18, 26);
  drawBlock(x + 12, heroY + 146, h.body, 2, INK, 27, 18);
  drawText(x + 12, heroY + heroH - 18, h.src, 1, GREY);
  drawHeroArt(i, x + heroW - 48, heroY + 12, h.col);
});

// Cards header
drawText(8, 438, 'THE DAY IN BRIEF', 3, NAVY);
hline(8, 464, W - 16, RED);

const cards = [
  ['DE COS TO LEAD THE ECB', 'Euro-area states back De Cos to succeed Lagarde.', 'REUTERS'],
  ['SWEDEN: CENTRE SHIFTS SIDES', 'Centre leader backs Kristersson for PM; MPs vote Monday.', 'REUTERS'],
  ['BANK OF ENGLAND TO EASE RULES', 'Capital cut frees about GBP 175bn of lending capacity.', 'REUTERS'],
  ['MANDELSON PAPERS RELEASED', 'Papers show an "under the radar" meeting for his old firm.', 'THE GUARDIAN'],
  ['TRUMP\'S THANKSGIVING ATTACK', 'Holiday post attacks foes, immigrants and federal data.', 'REUTERS'],
  ['DUTCH BID TO HALT META GLASSES', 'Groups ask a court to stop sales; ruling due in December.', 'REUTERS'],
  ['OPEC+ LIKELY TO HOLD OIL OUTPUT', 'Sources: targets likely roll over for Q1 amid Gulf war.', 'REUTERS'],
];
const cardY0 = 474, cardH = 58, cardW = 502;
cards.forEach((c, i) => {
  const col = i % 2, row = Math.floor(i / 2);
  const x = 8 + col * (cardW + 8), y = cardY0 + row * (cardH + 6);
  rect(x, y, cardW, cardH, CARD);
  rect(x, y, 6, cardH, i % 3 === 0 ? RED : i % 3 === 1 ? TEAL : NAVY);
  drawText(x + 16, y + 7, c[0], 2, INK);
  drawBlock(x + 16, y + 24, c[1], 2, INK, 39, 16);
  drawText(x + cardW - 118, y + 7, c[2], 1, GREY);
});

// Also-on
const alsoY = 792;
drawText(8, alsoY, 'ALSO ON 27 NOVEMBER', 3, NAVY);
hline(8, alsoY + 26, W - 16, RED);
const also = [
  'UK TO PAY EU PARTICIPATION FEE', 'PARLIAMENT SITS FROM 30 NOV',
  'KASHMIR CLERICS SPLIT ON VANDE MATARAM', 'KHARGE LEADS MARCH IN LUCKNOW',
  'UP LEGISLATOR\'S POLL WIN VOIDED', 'EU BUDGET TALKS STALL',
  'TRUMP SEEKS GDP FIGURES PROBE',
  'ASIA\'S BIG BET ON NVIDIA', 'FIBRE MAPS TINY QUAKE IN DETAIL',
  'NZ: BLACK FRIDAY PRICE WARNING', 'BARRETT TO CAPTAIN ALL BLACKS',
  'KAZAKHSTAN DEEPENS AI TIES', 'TEAR GAS AT GARMENT PROTESTS',
  'INDIA BOWL IN CHRISTCHURCH TEST',
];
also.forEach((a, i) => {
  const col = i % 2, row = Math.floor(i / 2);
  const x = 8 + col * (cardW + 8), y = alsoY + 30 + row * 16;
  drawText(x, y + 1, String(i + 1).padStart(2, '0') + '.', 2, RED);
  drawText(x + 48, y + 1, a, 2, INK);
});

// Footer
rect(0, 982, W, 42, NAVY);
drawTextC(0, 990, W, 'SOURCES: REUTERS, BBC, THE GUARDIAN, TIMES OF INDIA, NYT, NDTV, NEWSTALK ZB, THEPRINT, MINT', 1, WHITE);
drawTextC(0, 1004, W, 'DRAWN IN CODE. NO PHOTOGRAPHS. 24 STORIES. EVERY STORY DATED 27 NOVEMBER 2026 IN AT LEAST ONE TIME ZONE.', 1, GOLD);

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'entry.png'), encodePNG());
