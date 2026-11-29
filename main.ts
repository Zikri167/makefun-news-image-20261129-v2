import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

// THE WORLD TODAY — Sunday 29 November 2026 world-news front page, v2.
// Single-file Node 22 program, stdlib only. Draws a 1024x1024 PNG with a
// hand-drawn 5x7 bitmap font (no copied fonts or images). Deterministic.

const W = 1024, H = 1024;
const img = new Uint8Array(W * H * 3);
type RGB = [number, number, number];
const PAPER: RGB = [246, 241, 227];
const WHITE: RGB = [255, 253, 245];
const NAVY: RGB = [22, 35, 63];
const NAVY2: RGB = [30, 48, 86];
const GOLD: RGB = [201, 162, 39];
const GOLD_L: RGB = [232, 196, 82];
const RED: RGB = [178, 34, 34];
const DARK: RGB = [28, 28, 30];
const GREY: RGB = [90, 90, 92];
const LGREY: RGB = [210, 205, 190];
const GREEN: RGB = [16, 120, 60];
const ORANGE: RGB = [238, 150, 60];
const SKY: RGB = [252, 214, 150];
const BLUE: RGB = [40, 90, 160];

function px(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3; img[i] = c[0]; img[i + 1] = c[1]; img[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px(i, j, c);
}
function circle(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
    const dx = x - cx, dy = y - cy; if (dx * dx + dy * dy <= r * r) px(x, y, c);
  }
}
function ring(cx: number, cy: number, r: number, t: number, c: RGB): void {
  for (let y = cy - r - t; y <= cy + r + t; y++) for (let x = cx - r - t; x <= cx + r + t; x++) {
    const d = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
    if (Math.abs(d - r) <= t / 2) px(x, y, c);
  }
}
function line(x0: number, y0: number, x1: number, y1: number, c: RGB, th = 1): void {
  const dx = x1 - x0, dy = y1 - y0, n = Math.max(Math.abs(dx), Math.abs(dy), 1);
  for (let s = 0; s <= n; s++) {
    const x = Math.round(x0 + dx * s / n), y = Math.round(y0 + dy * s / n);
    for (let a = 0; a < th; a++) for (let b = 0; b < th; b++) px(x + a, y + b, c);
  }
}
function tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
  const minX = Math.min(x0, x1, x2), maxX = Math.max(x0, x1, x2);
  const minY = Math.min(y0, y1, y2), maxY = Math.max(y0, y1, y2);
  const d = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
  for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
    const a = ((y1 - y2) * (x - x2) + (x2 - x1) * (y - y2)) / d;
    const b = ((y2 - y0) * (x - x2) + (x0 - x2) * (y - y2)) / d;
    const cc = 1 - a - b;
    if (a >= 0 && b >= 0 && cc >= 0) px(x, y, c);
  }
}

// ---- 5x7 bitmap font. Plain capital A, no accent marks anywhere. ----
const FONT: Record<string, string[]> = {
  A: ["01110","10001","10001","11111","10001","10001","10001"],
  B: ["11110","10001","10001","11110","10001","10001","11110"],
  C: ["01110","10001","10000","10000","10000","10001","01110"],
  D: ["11110","10001","10001","10001","10001","10001","11110"],
  E: ["11111","10000","10000","11110","10000","10000","11111"],
  F: ["11111","10000","10000","11110","10000","10000","10000"],
  G: ["01110","10001","10000","10111","10001","10001","01111"],
  H: ["10001","10001","10001","11111","10001","10001","10001"],
  I: ["01110","00100","00100","00100","00100","00100","01110"],
  J: ["00111","00010","00010","00010","00010","10010","01100"],
  K: ["10001","10010","10100","11000","10100","10010","10001"],
  L: ["10000","10000","10000","10000","10000","10000","11111"],
  M: ["10001","11011","10101","10101","10001","10001","10001"],
  N: ["10001","11001","10101","10011","10001","10001","10001"],
  O: ["01110","10001","10001","10001","10001","10001","01110"],
  P: ["11110","10001","10001","11110","10000","10000","10000"],
  Q: ["01110","10001","10001","10001","10101","10010","01101"],
  R: ["11110","10001","10001","11110","10100","10010","10001"],
  S: ["01111","10000","10000","01110","00001","00001","11110"],
  T: ["11111","00100","00100","00100","00100","00100","00100"],
  U: ["10001","10001","10001","10001","10001","10001","01110"],
  V: ["10001","10001","10001","10001","10001","01010","00100"],
  W: ["10001","10001","10001","10101","10101","11011","10001"],
  X: ["10001","10001","01010","00100","01010","10001","10001"],
  Y: ["10001","10001","01010","00100","00100","00100","00100"],
  Z: ["11111","00001","00010","00100","01000","10000","11111"],
  "0": ["01110","10001","10011","10101","11001","10001","01110"],
  "1": ["00100","01100","00100","00100","00100","00100","01110"],
  "2": ["01110","10001","00001","00110","01000","10000","11111"],
  "3": ["01110","10001","00001","00110","00001","10001","01110"],
  "4": ["00010","00110","01010","10010","11111","00010","00010"],
  "5": ["11111","10000","11110","00001","00001","10001","01110"],
  "6": ["01110","10000","10000","11110","10001","10001","01110"],
  "7": ["11111","00001","00010","00100","01000","01000","01000"],
  "8": ["01110","10001","10001","01110","10001","10001","01110"],
  "9": ["01110","10001","10001","01111","00001","00001","01110"],
  ".": ["00000","00000","00000","00000","00000","01100","01100"],
  ",": ["00000","00000","00000","00000","01100","00100","01000"],
  ":": ["00000","01100","01100","00000","01100","01100","00000"],
  "%": ["11001","11010","00010","00100","01000","01011","10011"],
  "+": ["00000","00100","00100","11111","00100","00100","00000"],
  "-": ["00000","00000","00000","11111","00000","00000","00000"],
  "&": ["01100","10010","10100","01000","10101","10010","01101"],
  "'": ["00100","00100","01000","00000","00000","00000","00000"],
  "/": ["00001","00010","00010","00100","01000","01000","10000"],
  "(": ["00010","00100","01000","01000","01000","00100","00010"],
  ")": ["01000","00100","00010","00010","00010","00100","01000"],
  "!": ["00100","00100","00100","00100","00100","00000","00100"],
  "=": ["00000","00000","11111","00000","11111","00000","00000"],
  " ": ["00000","00000","00000","00000","00000","00000","00000"],
};
function textW(s: string, sc: number): number { return s.length * 6 * sc - sc; }
function drawText(x: number, y: number, s: string, sc: number, c: RGB): void {
  let cx = x;
  for (const ch of s) {
    const g = FONT[ch] || FONT[" "];
    for (let r = 0; r < 7; r++) for (let col = 0; col < 5; col++) {
      if (g[r][col] === "1") rect(cx + col * sc, y + r * sc, sc, sc, c);
    }
    cx += 6 * sc;
  }
}
function drawCentered(cx: number, y: number, s: string, sc: number, c: RGB): void {
  drawText(cx - Math.floor(textW(s, sc) / 2), y, s, sc, c);
}
function wrap(s: string, maxW: number, sc: number): string[] {
  const words = s.split(" "); const lines: string[] = []; let cur = "";
  for (const w of words) {
    const t = cur ? cur + " " + w : w;
    if (textW(t, sc) <= maxW) cur = t; else { if (cur) lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur); return lines;
}
function drawWrapped(x: number, y: number, s: string, maxW: number, sc: number, c: RGB, lh: number): number {
  let yy = y; for (const ln of wrap(s, maxW, sc)) { drawText(x, yy, ln, sc, c); yy += lh; } return yy;
}
function chip(x: number, y: number, label: string, bg: RGB, fg: RGB = WHITE): number {
  const w = textW(label, 2) + 16; rect(x, y, w, 22, bg); drawText(x + 8, y + 4, label, 2, fg); return w;
}
function person(x: number, y: number, sc: number, shirt: RGB, skin: RGB = [232, 190, 150]): void {
  circle(x + 7 * sc, y, 6 * sc, skin);
  rect(x, y + 7 * sc, 14 * sc, 16 * sc, shirt);
  rect(x + 1 * sc, y + 23 * sc, 5 * sc, 14 * sc, DARK);
  rect(x + 8 * sc, y + 23 * sc, 5 * sc, 14 * sc, DARK);
}

// ---- background ----
rect(0, 0, W, H, PAPER);

// ---- masthead ----
rect(0, 0, W, 104, NAVY);
rect(0, 104, W, 6, GOLD);
drawCentered(512, 14, "THE WORLD TODAY", 6, GOLD_L);
drawText(28, 66, "SUNDAY 29 NOVEMBER 2026", 2, WHITE);
drawText(1024 - 28 - textW("WORLD EDITION  NO. 333", 2), 66, "WORLD EDITION  NO. 333", 2, WHITE);
line(28, 92, 996, 92, GOLD, 1);

// ---- LEAD: Spain ----
rect(16, 118, 992, 296, WHITE);
rect(16, 118, 992, 296, NAVY); // border via overdraw trick below
rect(18, 120, 988, 292, WHITE);
rect(16, 118, 992, 4, NAVY);
drawText(32, 132, "SPAIN DECIDES", 2, RED);
drawText(32 + textW("SPAIN DECIDES", 2) + 14, 132, "SNAP ELECTION", 2, NAVY);
let ly = 158;
ly = drawWrapped(32, ly, "SPAIN VOTES AS RIGHT EYES RETURN TO POWER", 520, 4, NAVY, 34);
ly = drawWrapped(32, ly + 8, "SNAP ELECTION COULD PUT FAR RIGHT IN GOVERNMENT", 520, 2, RED, 17);
const chipW = chip(32, ly + 10, "38.7M VOTERS", RED);
drawText(32 + chipW + 12, ly + 14, "POLLS 09:00-20:00", 2, NAVY);
drawWrapped(32, ly + 42, "PP NEEDS VOX FOR 176 OF 350 SEATS. SANCHEZ FIGHTS TO SURVIVE.", 520, 2, DARK, 17);
// Lead illustration (right): sunset sky, Spanish flag, voters, ballot box.
// Sky bands + the ONE bright spot on the page: haloed setting sun.
rect(580, 124, 412, 288, SKY);
rect(580, 124, 412, 90, [250, 190, 110]);
rect(580, 214, 412, 60, [248, 205, 130]);
ring(800, 205, 66, 3, GOLD_L); ring(800, 205, 78, 2, [255, 230, 150]);
circle(800, 205, 46, [255, 196, 66]); circle(800, 205, 34, [255, 214, 110]);
// Spanish flag on a pole, left of the sun
rect(612, 150, 5, 130, DARK);
rect(617, 152, 108, 66, RED); rect(617, 174, 108, 22, [255, 210, 40]); rect(617, 196, 108, 22, RED);
drawText(640, 224, "SPAIN", 2, NAVY);
// Queue of three voters (lead livelier) + ballot papers + ballot box
person(600, 300, 1, NAVY2); person(640, 296, 1, [90, 60, 40]); person(680, 300, 1, [60, 90, 60]);
rect(724, 356, 52, 8, WHITE); rect(728, 348, 52, 8, [230, 225, 210]); rect(732, 340, 52, 8, WHITE);
line(724, 356, 776, 356, GREY, 1);
rect(800, 318, 120, 78, NAVY); rect(800, 318, 120, 10, GOLD);
rect(838, 306, 44, 12, DARK); drawText(828, 344, "VOTE", 3, WHITE);
rect(800, 396, 120, 6, GOLD);

// ---- panels 2x2 ----
function panel(x: number, y: number, country: string, cc: RGB, head: string, sub: string, drawArt: () => void): void {
  rect(x, y, 484, 150, WHITE); rect(x, y, 484, 150, NAVY);
  rect(x + 2, y + 2, 480, 146, WHITE);
  chip(x + 14, y + 10, country, cc);
  drawWrapped(x + 14, y + 38, head, 292, 3, NAVY, 24);
  drawWrapped(x + 14, y + 112, sub, 292, 2, GREY, 15);
  drawArt();
}
// Panel 2 — Afghanistan (dark smoke + rubble, NO fireball)
panel(16, 422, "AFGHANISTAN", RED, "SCHOOL BLAST TOLL RISES TO 10 IN AFGHANISTAN", "MORE THAN 100 INJURED IN KUNAR", () => {
  const bx = 330, by = 422;
  rect(bx, by + 8, 154, 134, [60, 58, 55]);
  rect(bx + 18, by + 20, 26, 70, [40, 40, 42]); rect(bx + 58, by + 12, 30, 78, [52, 52, 54]); rect(bx + 102, by + 24, 24, 66, [38, 38, 40]);
  circle(bx + 31, by + 16, 16, [70, 70, 72]); circle(bx + 73, by + 8, 18, [80, 80, 82]); circle(bx + 114, by + 20, 14, [70, 70, 72]);
  tri(bx + 8, by + 142, bx + 60, by + 96, bx + 112, by + 142, [120, 115, 105]);
  tri(bx + 70, by + 142, bx + 112, by + 110, bx + 150, by + 142, [95, 90, 82]);
  rect(bx + 20, by + 118, 34, 10, [70, 66, 60]); rect(bx + 90, by + 128, 30, 8, [70, 66, 60]);
});
// Panel 3 — Taiwan
panel(524, 422, "TAIWAN", BLUE, "TAIWAN VOTES YES TO NUCLEAR POWER", "REFERENDUM PASSES 7.4M TO 4.6M", () => {
  const bx = 838, by = 422;
  rect(bx, by + 8, 154, 134, [225, 235, 245]);
  circle(bx + 77, by + 62, 34, WHITE); ring(bx + 77, by + 62, 34, 3, BLUE);
  circle(bx + 77, by + 62, 9, BLUE);
  ring(bx + 77, by + 62, 26, 2, BLUE);
  line(bx + 52, by + 62, bx + 102, by + 62, BLUE, 2); line(bx + 77, by + 37, bx + 77, by + 87, BLUE, 2);
  rect(bx + 14, by + 100, 126, 34, NAVY); drawText(bx + 30, by + 109, "YES 7.4M", 2, WHITE);
});
// Panel 4 — Israel: clear negotiation table, two chairs facing, two flags, documents, big TALKS
panel(16, 584, "ISRAEL", NAVY2, "NETANYAHU OFFERS RIVAL FIRST TURN AS PM", "UNITY GOVERNMENT TALKS OPEN TODAY", () => {
  const bx = 330, by = 584;
  rect(bx, by + 8, 154, 134, [235, 230, 215]);
  // two chairs facing each other across a table
  rect(bx + 12, by + 58, 22, 44, [120, 80, 40]); rect(bx + 8, by + 48, 26, 12, [120, 80, 40]);
  rect(bx + 120, by + 58, 22, 44, [120, 80, 40]); rect(bx + 120, by + 48, 26, 12, [120, 80, 40]);
  circle(bx + 23, by + 38, 9, [232, 190, 150]); circle(bx + 131, by + 38, 9, [232, 190, 150]);
  rect(bx + 14, by + 44, 18, 16, NAVY2); rect(bx + 122, by + 44, 18, 16, [90, 90, 92]);
  // negotiation table with documents and two small Israeli flags
  rect(bx + 38, by + 78, 78, 12, [150, 105, 55]); rect(bx + 42, by + 90, 8, 34, [120, 80, 40]); rect(bx + 104, by + 90, 8, 34, [120, 80, 40]);
  rect(bx + 52, by + 70, 22, 10, WHITE); rect(bx + 80, by + 70, 22, 10, WHITE);
  line(bx + 55, by + 73, bx + 71, by + 73, GREY, 1); line(bx + 83, by + 73, bx + 99, by + 73, GREY, 1);
  // small Israel flags on the table
  rect(bx + 62, by + 42, 3, 28, DARK); rect(bx + 65, by + 42, 20, 14, WHITE);
  rect(bx + 65, by + 42, 20, 3, BLUE); rect(bx + 65, by + 53, 20, 3, BLUE);
  rect(bx + 90, by + 42, 3, 28, DARK); rect(bx + 93, by + 42, 20, 14, WHITE);
  rect(bx + 93, by + 42, 20, 3, BLUE); rect(bx + 93, by + 53, 20, 3, BLUE);
  drawCentered(bx + 77, by + 118, "TALKS", 3, NAVY);
});
// Panel 5 — California quake (plain A in LOS ANGELES, no accent)
panel(524, 584, "CALIFORNIA", [120, 60, 20], "5.0 QUAKE RATTLES LOS ANGELES", "TREMORS FELT ACROSS SOUTHERN CALIFORNIA", () => {
  const bx = 838, by = 584;
  rect(bx, by + 8, 154, 134, [240, 225, 200]);
  // tilted buildings
  rect(bx + 16, by + 52, 30, 70, [110, 110, 115]); rect(bx + 54, by + 38, 34, 84, [80, 80, 86]); rect(bx + 96, by + 60, 28, 62, [130, 125, 118]);
  for (let i = 0; i < 4; i++) { rect(bx + 21, by + 60 + i * 14, 8, 6, GOLD_L); rect(bx + 60, by + 46 + i * 16, 8, 6, GOLD_L); }
  // crack in the ground + seismograph wave
  line(bx + 8, by + 122, bx + 40, by + 110, DARK, 3); line(bx + 40, by + 110, bx + 70, by + 126, DARK, 3); line(bx + 70, by + 126, bx + 100, by + 112, DARK, 3); line(bx + 100, by + 112, bx + 146, by + 124, DARK, 3);
  line(bx + 10, by + 28, bx + 30, by + 14, RED, 2); line(bx + 30, by + 14, bx + 48, by + 30, RED, 2); line(bx + 48, by + 30, bx + 66, by + 12, RED, 2); line(bx + 66, by + 12, bx + 86, by + 28, RED, 2); line(bx + 86, by + 28, bx + 104, by + 16, RED, 2); line(bx + 104, by + 16, bx + 124, by + 30, RED, 2);
});

// ---- IN BRIEF ----
rect(16, 746, 992, 182, WHITE); rect(16, 746, 992, 182, NAVY); rect(18, 748, 988, 178, WHITE);
drawText(32, 758, "IN BRIEF", 3, NAVY); rect(32 + textW("IN BRIEF", 3) + 14, 766, 700, 3, GOLD);
const briefL = [
  "NEW ZEALAND VOTE DEADLOCKED, OUTSIDER IS KINGMAKER",
  "SAUDI INTERCEPTS HOUTHI MISSILE",
  "RUSSIAN DRONES HIT UKRAINE POWER GRID",
  "US EAST COAST STORM: 160,000 WITHOUT POWER",
];
const briefR = [
  "DAVIS CUP: ALCARAZ SENDS SPAIN TO FINAL",
  "HIJACKERS LEAVE MARSA VIRGO, CREW SAFE",
  "HACKERS BREACH CLOUD ONE USAF",
];
let byy = 788;
for (const s of briefL) { circle(38, byy + 6, 4, RED); byy = drawWrapped(52, byy, s, 440, 2, DARK, 15) + 3; }
byy = 788;
for (const s of briefR) { circle(538, byy + 6, 4, RED); byy = drawWrapped(552, byy, s, 440, 2, DARK, 15) + 3; }

// ---- Ticker: real Friday 28 Nov closes ----
rect(0, 934, W, 90, NAVY); rect(0, 934, W, 4, GOLD);
let tx = 28;
drawText(tx, 962, "MARKETS", 3, GOLD_L); tx += textW("MARKETS", 3) + 18;
drawText(tx, 962, "S&P 500", 3, WHITE); tx += textW("S&P 500", 3) + 10;
drawText(tx, 962, "+1.6%", 3, [80, 220, 120]); tx += textW("+1.6%", 3) + 22;
drawText(tx, 962, "NASDAQ", 3, WHITE); tx += textW("NASDAQ", 3) + 10;
drawText(tx, 962, "+2.3%", 3, [80, 220, 120]); tx += textW("+2.3%", 3) + 22;
drawText(tx, 962, "FRIDAY CLOSE 28 NOV", 2, LGREY);

// ---- PNG encode (deterministic) ----
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; }
function crc32(buf: Buffer): number { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0); out.write(type, 4, "ascii"); data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}
const raw = Buffer.alloc(H * (1 + W * 3));
for (let y = 0; y < H; y++) { raw[y * (1 + W * 3)] = 0; raw.set(img.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1); }
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0)),
]);
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "entry.png"), png);
