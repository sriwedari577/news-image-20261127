// News image: Friday 27 November 2026, revised. Node 22 stdlib only, no network.
// Draws a 1024x1024 broadsheet PNG with a hand-written 5x7 bitmap font
// and a hand-rolled PNG encoder, deterministically, to /output/entry.png
// (or $MAKEFUN_OUTPUT_DIR outside the grader).
//
// Run: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Revision 2: stale 26-November items cut, NZ result hero, scene bands,
// honest DATE CHECK box with exclusions, source label on its own line
// under every card deck, named outlet on every hero.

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
const SKY = [168, 190, 205];
const BOARD_DARK = [120, 110, 90];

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

// ---- hero scene bands (110px tall, drawn from rectangles) ---------------
function sceneKuwait(x, y0) {
  rect(x, y0, 306, 110, SKY);
  // skyline
  rect(x + 8, y0 + 55, 50, 55, NAVY);
  rect(x + 66, y0 + 35, 44, 75, INK);
  rect(x + 118, y0 + 60, 56, 50, NAVY);
  rect(x + 182, y0 + 45, 40, 65, INK);
  rect(x + 230, y0 + 65, 52, 45, NAVY);
  // radar tower + dish
  rect(x + 138, y0 + 14, 6, 46, INK);
  rect(x + 130, y0 + 8, 22, 8, INK);
  // explosion at the tower
  rect(x + 124, y0 + 20, 32, 32, GOLD);
  rect(x + 133, y0 + 29, 14, 14, RED);
  // drone upper right
  rect(x + 216, y0 + 10, 26, 8, INK);
  rect(x + 206, y0 + 12, 46, 3, INK);
  rect(x + 202, y0 + 6, 12, 3, INK);
  rect(x + 244, y0 + 6, 12, 3, INK);
  rect(x + 226, y0 + 18, 4, 8, INK);
}
function sceneBallot(x, y0) {
  rect(x, y0, 306, 110, [222, 232, 222]);
  // ballot paper + box
  rect(x + 34, y0 + 12, 30, 32, WHITE);
  rect(x + 42, y0 + 20, 14, 4, RED);
  rect(x + 42, y0 + 28, 14, 4, INK);
  rect(x + 18, y0 + 42, 70, 58, NAVY);
  rect(x + 30, y0 + 38, 46, 5, INK);
  drawText(x + 30, y0 + 66, 'VOTE', 2, WHITE);
  // bars: coalition 65 vs opposition 58, gold line at 66 to win
  const base = y0 + 96;
  rect(x + 150, base, 140, 3, INK);
  rect(x + 150, y0 + 17, 140, 3, GOLD);
  drawText(x + 150, y0 + 2, '66 TO WIN', 1, INK);
  rect(x + 162, y0 + 18, 40, 78, TEAL);
  drawText(x + 170, y0 + 24, '65', 2, WHITE);
  rect(x + 218, y0 + 18, 40, 78, GREY);
  drawText(x + 226, y0 + 24, '65', 2, WHITE);
}
function sceneChess(x, y0) {
  rect(x, y0, 306, 110, [232, 226, 205]);
  const bx = x + 8, by = y0 + 3;
  for (let r = 0; r < 4; r++) for (let col = 0; col < 8; col++) {
    rect(bx + col * 30, by + r * 26, 30, 26, (r + col) % 2 === 0 ? WHITE : BOARD_DARK);
  }
  // white king, black king
  rect(bx + 3 * 30 + 8, by + 1 * 26 + 5, 14, 16, WHITE);
  rect(bx + 3 * 30 + 13, by + 1 * 26 + 1, 4, 8, WHITE);
  rect(bx + 4 * 30 + 8, by + 2 * 26 + 5, 14, 16, INK);
  rect(bx + 4 * 30 + 13, by + 2 * 26 + 1, 4, 8, INK);
  drawText(x + 258, y0 + 30, '1.5', 2, INK);
  hline(x + 258, y0 + 52, 36, RED);
  drawText(x + 258, y0 + 60, '1.5', 2, INK);
  drawText(x + 256, y0 + 88, 'DRAW', 1, RED);
}

// ---- page ---------------------------------------------------------------
fill(PAPER);

// Masthead
rect(0, 0, W, 104, NAVY);
rect(0, 0, W, 6, GOLD);
drawTextC(0, 14, W, 'THE WORLD IN ONE DAY', 2, GOLD);
drawTextC(0, 36, W, 'FRIDAY 27 NOVEMBER 2026', 6, WHITE);
drawTextC(0, 86, W, '16 STORIES - 5 REGIONS - EVERY HOOK DATED AND SOURCED', 2, WHITE);

// DATE CHECK box: honest exclusions
rect(8, 108, W - 16, 72, WHITE);
rect(8, 108, W - 16, 2, RED); rect(8, 178, W - 16, 2, RED);
rect(8, 108, 2, 72, RED); rect(W - 10, 108, 2, 72, RED);
drawText(20, 116, 'DATE CHECK - WHAT WE CUT, AND WHY', 2, RED);
drawText(20, 138, 'CUT: ECB, SWEDEN, BANK OF ENGLAND, MANDELSON, TRUMP POST, META, OPEC+ - ALL 26 NOV', 2, INK);
drawText(20, 158, 'KHARGE MARCH: PERMISSION DENIED, DID NOT HAPPEN. OPEC+ DECISION DUE 29 NOV.', 2, INK);

// UTC timeline strip
rect(0, 184, W, 26, NAVY);
const tl = [
  [16, '00:18 IST - TOKAYEV IN MOSCOW'],
  [280, '01:40 GMT - BRENT $96.19'],
  [544, '09:30 CST - CHINA PROFITS +20.1%'],
  [808, 'FRI NZDT - NZ FINAL COUNT OUT'],
];
for (const [tx, label] of tl) {
  rect(tx, 193, 8, 8, GOLD);
  drawText(tx + 14, 194, label, 1, WHITE);
}

// Heroes
const heroes = [
  {
    kick: 'MIDDLE EAST - LEAD', col: RED, scene: sceneKuwait,
    head: 'KUWAIT DRONE STRIKE KILLS 2',
    deck: 'TWO DEAD. ITALY BLAMES IRAN. TEHRAN DENIES.',
    src: 'REUTERS - 27 NOV (IST)',
  },
  {
    kick: 'NEW ZEALAND - LEAD', col: TEAL, scene: sceneBallot,
    head: 'NZ: COALITION LOSES MAJORITY',
    deck: '65 OF 130. OPPORTUNITY 7. 484,865 VOTES.',
    src: 'AP / REUTERS - 27 NOV',
  },
  {
    kick: 'CHESS - LEAD', col: NAVY, scene: sceneChess,
    head: 'CHESS: GAME 3 DRAWN, 60 MOVES',
    deck: '1.5-1.5. REST DAY FRIDAY; GAME 4 ON SATURDAY.',
    src: 'CHESSBASE - 27 NOV',
  },
];
const heroY = 216, heroH = 256, heroW = 330;
heroes.forEach((h, i) => {
  const x = 8 + i * (heroW + 8);
  rect(x, heroY, heroW, heroH, CARD);
  rect(x, heroY, heroW, 6, h.col);
  drawText(x + 12, heroY + 14, h.kick, 2, h.col);
  drawBlock(x + 12, heroY + 36, h.head, 3, INK, 16, 24);
  h.scene(x + 12, heroY + 88);
  drawBlock(x + 12, heroY + 206, h.deck, 2, INK, 27, 15);
  drawText(x + 12, heroY + 240, h.src, 1, GREY);
});

// Cards header
drawText(8, 480, 'THE DAY IN BRIEF', 3, NAVY);
hline(8, 506, W - 16, RED);

const cards = [
  ['TOKYO PRICES RISE FASTEST IN 16 MONTHS', 'CORE CPI +2.9% IN NOVEMBER, UP FROM 2.6%. HEADLINE 2.8%.', 'REUTERS - 27 NOV', 'CONFIRMED', TEAL],
  ['AMAZON STRIKES IN 20+ COUNTRIES', 'MAKE AMAZON PAY PROTESTS RUN TO 30 NOV. STRIKES AT 11 GERMAN SITES.', 'UNI GLOBAL UNION - 27 NOV', 'CONFIRMED', TEAL],
  ['BRENT $96.19 AS TANKER FEARS GROW', 'OIL NEAR MONTH HIGH AFTER $2 JUMP. ATTACKS IN HORMUZ, ON SAUDI SITES.', 'REUTERS - 27 NOV', 'CONFIRMED', TEAL],
  ['CHINA FACTORY PROFITS JUMP 20.1%', 'OCTOBER PROFITS FASTEST IN 5 MONTHS. JAN-OCT +16.0%, 6.74TN YUAN.', 'XINHUA / NBS - 27 NOV', 'OFFICIAL', NAVY],
  ['AUSTRALIA RESERVES GAS FOR HOME USE', 'PARLIAMENT PASSES SCHEME: EXPORTERS MUST SUPPLY UP TO 20% AT HOME.', 'REUTERS - 27 NOV', 'CONFIRMED', TEAL],
  ['KIM VOWS BIGGER NUCLEAR ARSENAL', 'KCNA REPORTED THURSDAY: MORE MATERIAL, TACTICAL DEPLOYMENT. AP: FRIDAY.', 'KCNA VIA AP - 26/27 NOV', 'REPORTED', GOLD],
];
const cardY0 = 512, cardH = 122, cardW = 330;
cards.forEach((c, i) => {
  const col = i % 3, row = Math.floor(i / 3);
  const x = 8 + col * (cardW + 8), y = cardY0 + row * (cardH + 8);
  rect(x, y, cardW, cardH, CARD);
  rect(x, y, 6, cardH, c[4]);
  drawBlock(x + 16, y + 8, c[0], 2, INK, 24, 16);
  drawBlock(x + 16, y + 44, c[1], 2, INK, 25, 15);
  drawText(x + 16, y + 102, c[2], 1, GREY);
  const chipW = 104;
  rect(x + cardW - chipW - 8, y + 96, chipW, 16, c[4]);
  drawTextC(x + cardW - chipW - 8, y + 100, chipW, c[3], 1, c[4] === GOLD ? INK : WHITE);
});

// Also-on
const alsoY = 772;
drawText(8, alsoY, 'ALSO ON 27 NOVEMBER', 3, NAVY);
hline(8, alsoY + 26, W - 16, RED);
const also = [
  ['UK PAYS 4% FEE TO JOIN EU SCHEMES', 'BBC - 27 NOV (IST)'],
  ['FIBRE MAPS QUAKE SPLIT IN 42 MILLISECONDS', 'SCIENCE - 27 NOV (KST)'],
  ['NZ 246/5 ON DAY 1 AT CHRISTCHURCH', 'CRICINFO - 27 NOV'],
  ['TOKAYEV WELCOMES SBERBANK AND YANDEX', 'REUTERS - 27 NOV (IST)'],
  ['600,000 STILL WITHOUT POWER AFTER STORM', 'AP - 27 NOV'],
  ['155 DRONES OVERNIGHT; 110 DOWNED, HITS AT 27 SITES', 'UKRAINE AIR FORCE - 27 NOV'],
  ['STOCKS RISE IN SHORT BLACK FRIDAY SESSION', 'SEEKING ALPHA - 27 NOV'],
];
also.forEach((a, i) => {
  const y = alsoY + 34 + i * 24;
  drawText(8, y + 1, String(i + 1).padStart(2, '0') + '.', 2, RED);
  drawText(56, y + 1, a[0], 2, INK);
  const tw = textWidth(a[1], 1);
  drawText(W - 8 - tw, y + 3, a[1], 1, GREY);
});

// Footer
rect(0, 970, W, 54, NAVY);
drawTextC(0, 978, W, 'SOURCES NAMED ON EVERY ITEM: REUTERS, AP, BBC, UNI GLOBAL UNION, XINHUA, CHESSBASE, SCIENCE', 1, WHITE);
drawTextC(0, 994, W, 'EVERY STORY WAS REPORTED ON 27 NOVEMBER 2026 OR CARRIES ITS OWN DATED LABEL ABOVE.', 1, GOLD);

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'entry.png'), encodePNG());
