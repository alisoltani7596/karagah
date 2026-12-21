// Karagah artwork: every room drawn as a little top-down scene, the six hiding places as
// pictures, pawns and the secret-passage hatch. Plain SVG strings with no ids, so the same
// picture can appear many times on one page.

const n = (v) => Math.round(v * 100) / 100;
const rect = (x, y, w, h, f, a = "") => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${f}" ${a}/>`;
const circ = (x, y, r, f, a = "") => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${f}" ${a}/>`;
const ell = (x, y, rx, ry, f, a = "") => `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${f}" ${a}/>`;
const path = (d, f, a = "") => `<path d="${d}" fill="${f}" ${a}/>`;
const line = (x1, y1, x2, y2, s, w = 1, a = "") => `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${s}" stroke-width="${w}" ${a}/>`;
const pts = (arr) => arr.map(([x, y]) => `${n(x)},${n(y)}`).join(" ");
const polygon = (arr, f, a = "") => `<polygon points="${pts(arr)}" fill="${f}" ${a}/>`;
// A star with k points (outer radius R, inner radius ri), or a regular polygon when ri is null.
function star(cx, cy, k, R, ri, f, a = "", rot = -90) {
  const out = [];
  const m = ri == null ? k : k * 2;
  for (let i = 0; i < m; i++) {
    const ang = ((rot + (360 / m) * i) * Math.PI) / 180;
    const rad = ri == null || i % 2 === 0 ? R : ri;
    out.push([cx + rad * Math.cos(ang), cy + rad * Math.sin(ang)]);
  }
  return polygon(out, f, a);
}
// Small repeatable "random" numbers, so each drawing is the same every time.
function rnd(seed) { let s = seed; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); }

const WALL = "#3b2416";
const GOLD = "#e3b94f";
const NAVY = "#1d3557";
const RED = "#9b2226";
const TURQ = "#2a9d8f";

function planks(W, H, base, seam) {
  let s = rect(0, 0, W, H, base);
  for (let y = 10, row = 0; y < H; y += 10, row++) s += line(0, y, W, y, seam, 0.7);
  for (let y = 0, row = 0; y < H; y += 10, row++) for (let x = row % 2 ? 14 : 30; x < W; x += 34) s += line(x, y, x, y + 10, seam, 0.7);
  return s;
}

// ---------------------------------------------------------------------------
// Rooms. Each draws into W x H units (20 units per board square).
// ---------------------------------------------------------------------------
const ROOM_ART = [
  // 0 upstairs room: wooden floor, a stained-glass orosi window, the stairs, a rug with cushions
  (W, H) => {
    let s = planks(W, H, "#c99a62", "#a8783f");
    // orosi window on the top wall
    s += path("M30 30 L30 15 A20 13 0 0 1 70 15 L70 30 Z", "#5a3820");
    s += path("M33 28 L33 16 A17 10.5 0 0 1 67 16 L67 28 Z", "#f4c430");
    const fan = ["#d62828", "#1d70b8", TURQ, "#1d70b8", "#d62828"];
    fan.forEach((f, i) => {
      const a1 = Math.PI + (Math.PI / 5) * i, a2 = a1 + Math.PI / 5;
      s += path(`M50 18 L${n(50 + 15 * Math.cos(a1))} ${n(18 + 9 * Math.sin(a1))} L${n(50 + 15 * Math.cos(a2))} ${n(18 + 9 * Math.sin(a2))} Z`, f);
    });
    for (let i = 0; i < 4; i++) s += rect(34.5 + i * 8.2, 19.5, 6.6, 7.5, i % 2 ? "#8ecae6" : "#e76f51");
    // stairs going down
    for (let k = 0; k < 8; k++) {
      const t = k / 7;
      const col = `rgb(${Math.round(226 - 90 * t)},${Math.round(203 - 80 * t)},${Math.round(166 - 70 * t)})`;
      s += rect(5, 36 + k * 7, 19, 7, col, `stroke="#5a3820" stroke-width=".6"`);
    }
    s += line(25.5, 36, 25.5, 92, "#5a3820", 1.6);
    // rug and cushions
    s += rect(36, 44, 54, 44, "#8e2c2c", `rx="2"`);
    s += rect(40, 48, 46, 36, "none", `stroke="${GOLD}" stroke-width="1.3"`);
    s += star(63, 66, 4, 12, 6, NAVY);
    s += circ(63, 66, 3, GOLD);
    s += rect(38, 36, 20, 7, "#6a4c93", `rx="3.5"`) + rect(68, 36, 20, 7, "#386641", `rx="3.5"`);
    s += line(40, 39.5, 56, 39.5, GOLD, 0.8) + line(70, 39.5, 86, 39.5, GOLD, 0.8);
    return s;
  },
  // 1 main hall: a big Persian carpet with a medallion, cushions along the wall
  (W, H) => {
    let s = rect(0, 0, W, H, "#efe3cc");
    for (let i = 20; i < W; i += 20) s += line(i, 0, i, H, "#e2d2b4", 0.6) + line(0, i, W, i, "#e2d2b4", 0.6);
    s += rect(10, 18, 80, 72, NAVY, `rx="2"`);
    s += rect(15, 23, 70, 62, RED);
    s += rect(18, 26, 64, 56, "none", `stroke="${GOLD}" stroke-width="1.2"`);
    for (let x = 14; x <= 86; x += 6) s += circ(x, 20.5, 0.9, GOLD) + circ(x, 87.5, 0.9, GOLD);
    for (let y = 26; y <= 82; y += 6) s += circ(12.5, y, 0.9, GOLD) + circ(87.5, y, 0.9, GOLD);
    // corner pieces
    s += path("M18 26 h10 a10 10 0 0 1 -10 10 z", NAVY) + path("M82 26 v10 a10 10 0 0 1 -10 -10 z", NAVY);
    s += path("M18 82 v-10 a10 10 0 0 1 10 10 z", NAVY) + path("M82 82 h-10 a10 10 0 0 1 10 -10 z", NAVY);
    // medallion
    s += star(50, 54, 8, 21, 14, GOLD);
    s += circ(50, 54, 10, NAVY);
    s += star(50, 54, 8, 8, 5, GOLD);
    s += circ(50, 54, 2.5, RED);
    // fringes
    for (let x = 12; x <= 88; x += 3) s += line(x, 15, x, 18, "#f4ead5", 0.8) + line(x, 90, x, 93, "#f4ead5", 0.8);
    // cushions along the top wall
    ["#7b2d26", "#386641", "#7b2d26", "#386641"].forEach((f, i) => {
      s += rect(12 + i * 20, 4, 16, 8, f, `rx="3"`) + line(14 + i * 20, 8, 26 + i * 20, 8, GOLD, 0.8);
    });
    return s;
  },
  // 2 library: shelves of books, a desk with an open book and a lamp
  (W, H) => {
    let s = planks(W, H, "#a87447", "#8a5a32");
    const books = ["#9b2226", NAVY, TURQ, "#e9c46a", "#6a4c93", "#bc6c25", "#386641", "#d4a373"];
    const rr = rnd(7);
    s += rect(3, 3, 94, 16, "#4a2c18");
    for (let x = 5; x < 94;) {
      const w = 2.6 + rr() * 2.6, h = 10 + rr() * 4;
      s += rect(x, 17 - h, w, h, books[Math.floor(rr() * books.length)]) + line(x, 17 - h + 2, x + w, 17 - h + 2, GOLD, 0.4);
      x += w + 0.5;
    }
    s += rect(82, 19, 15, 78, "#4a2c18");
    for (let y = 21; y < 95;) {
      const h = 2.6 + rr() * 2.6, w = 9 + rr() * 4;
      s += rect(84, y, w, h, books[Math.floor(rr() * books.length)]);
      y += h + 0.5;
    }
    // rug
    s += rect(14, 70, 58, 24, "#386641", `rx="2"`) + rect(18, 74, 50, 16, "none", `stroke="${GOLD}" stroke-width="1"`);
    s += star(43, 82, 4, 7, 3.5, GOLD);
    // desk, open book, ink, lamp, chair
    s += rect(26, 36, 44, 24, "#6b3e1f", `rx="1.5"`);
    s += rect(36, 40, 11, 15, "#fbf6ea") + rect(47, 40, 11, 15, "#f1e6cf") + line(47, 40, 47, 55, "#b9a37e", 0.8);
    for (let k = 0; k < 4; k++) s += line(38, 43 + k * 3, 45, 43 + k * 3, "#8a7a5c", 0.5) + line(49, 43 + k * 3, 56, 43 + k * 3, "#8a7a5c", 0.5);
    s += circ(63, 43, 2.6, NAVY) + line(63, 43, 66, 38, "#f4ead5", 0.7);
    s += circ(31, 42, 8, "#fff3b0", `opacity=".35"`) + circ(31, 42, 3.8, "#f4c430");
    s += rect(41, 62, 14, 9, "#8b5a2b", `rx="2.5"`);
    return s;
  },
  // 3 mirror hall: walls and floor covered in little mirrors, a big arched mirror
  (W, H) => {
    let s = rect(0, 0, W, H, "#a9c1d1");
    const shades = ["#e8f1f7", "#c4d7e4", "#f9fcff", "#b3cada"];
    for (let i = 0; i < W / 10; i++) for (let j = 0; j < H / 10; j++) {
      const cx = 5 + i * 10, cy = 5 + j * 10;
      s += polygon([[cx, cy - 5], [cx + 5, cy], [cx, cy + 5], [cx - 5, cy]], shades[(i * 3 + j * 7) % 4], `stroke="#8ea9bb" stroke-width=".5"`);
    }
    s += star(52, 52, 8, 27, 17, "#f9fcff", `stroke="#c9a227" stroke-width="1.6"`);
    s += star(52, 52, 8, 14, 9, "#d5e4ee", `stroke="#c9a227" stroke-width="1.2"`);
    s += circ(52, 52, 4, "#c9a227");
    // arched mirror on the left wall
    s += path("M4 76 L4 36 A7 7 0 0 1 18 36 L18 76 Z", "#c9a227");
    s += path("M6.5 74 L6.5 36.5 A4.5 4.5 0 0 1 15.5 36.5 L15.5 74 Z", "#eaf6fc");
    s += line(9, 40, 9, 70, "#ffffff", 1.4, `opacity=".9"`);
    // sparkles
    for (const [x, y, k] of [[30, 24, 4], [78, 30, 3.4], [74, 78, 4], [30, 82, 3], [52, 14, 3]])
      s += path(`M${x} ${y - k} L${x + k * 0.25} ${y - k * 0.25} L${x + k} ${y} L${x + k * 0.25} ${y + k * 0.25} L${x} ${y + k} L${x - k * 0.25} ${y + k * 0.25} L${x - k} ${y} L${x - k * 0.25} ${y - k * 0.25} Z`, "#ffffff");
    return s;
  },
  // 4 pool room: a round room with an octagonal pool and a fountain
  (W, H) => {
    const c = W / 2;
    let s = circ(c, c, c, "#e9d8a6");
    s += circ(c, c, c - 3, TURQ);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, x = c + (c - 6.5) * Math.cos(a), y = c + (c - 6.5) * Math.sin(a);
      s += polygon([[x, y - 2.5], [x + 2.5, y], [x, y + 2.5], [x - 2.5, y]], GOLD);
    }
    s += circ(c, c, c - 10, "#f1e3c8");
    s += star(c, c, 8, c - 13, null, "#48cae4", `stroke="${NAVY}" stroke-width="1.5"`, -67.5);
    s += star(c, c, 8, c - 17, null, "#7fd8ea", "", -67.5);
    s += circ(c, c, 7, "none", `stroke="#ffffff" stroke-width="1" opacity=".7"`);
    s += circ(c, c, 11, "none", `stroke="#ffffff" stroke-width=".8" opacity=".45"`);
    s += circ(c, c, 3.5, "#ffffff");
    return s;
  },
  // 5 orangery: a garden with crossing paths, water channels and orange trees
  (W, H) => {
    let s = rect(0, 0, W, H, "#7aa95c");
    const rr = rnd(3);
    for (let i = 0; i < 70; i++) s += circ(rr() * W, rr() * H, 0.9, "#5f8f45");
    s += rect(0, 44, W, 12, "#d9b38c") + rect(24, 0, 12, H, "#d9b38c");
    for (let x = 0; x < W; x += 4) s += line(x, 44, x, 56, "#c29467", 0.5);
    for (let y = 0; y < H; y += 4) s += line(24, y, 36, y, "#c29467", 0.5);
    s += rect(0, 49, W, 2, "#5fb3d9") + rect(29, 0, 2, H, "#5fb3d9");
    s += star(30, 50, 8, 9, null, "#48cae4", `stroke="#2a6f97" stroke-width="1"`, -67.5);
    const tree = (x, y, r) => {
      let t = circ(x + 2, y + 2.5, r, "rgba(0,0,0,.18)") + circ(x, y, r, "#2d6a4f") + circ(x - r * 0.25, y - r * 0.25, r * 0.62, "#40916c");
      for (let k = 0; k < 6; k++) { const a = k * 1.05 + 0.4; t += circ(x + r * 0.62 * Math.cos(a), y + r * 0.62 * Math.sin(a), 2.2, "#f77f00", `stroke="#c85a00" stroke-width=".4"`); }
      return t;
    };
    for (const [x, y, r] of [[12, 21, 9], [58, 20, 11], [86, 24, 10], [12, 79, 9], [60, 80, 11], [87, 76, 10]]) s += tree(x, y, r);
    return s;
  },
  // 6 kitchen: tiled floor, a hearth with pots, a cloth with bread, copper pans, big jars
  (W, H) => {
    let s = "";
    for (let i = 0; i < W / 20; i++) for (let j = 0; j < H / 20; j++) s += rect(i * 20, j * 20, 20, 20, (i + j) % 2 ? "#e3b98f" : "#d39a6a");
    // copper pans on the left wall
    for (const y of [20, 42]) s += rect(8, y + 5, 2.4, 9, "#6b3a1f") + circ(9.2, y, 6.5, "#b87333") + circ(9.2, y, 4.5, "#d08c4a");
    // cloth with bread, a bowl and tea
    s += rect(28, 26, 46, 32, "#f6efe0", `rx="2"`) + rect(31, 29, 40, 26, "none", `stroke="#b5302a" stroke-width="1.6"`);
    s += ell(44, 40, 9, 6, "#d9a35f") + ell(44, 40, 6.5, 4, "#e6b877");
    for (const [x, y] of [[41, 38], [46, 38], [43.5, 42], [48, 41.5]]) s += circ(x, y, 0.7, "#8c5a2b");
    s += circ(62, 38, 5, "#2a6fdb") + circ(62, 38, 3.4, "#f4ead5");
    s += circ(58, 50, 3.4, "#f4ead5", `stroke="#9b2226" stroke-width=".8"`) + circ(58, 50, 2, "#b5302a");
    s += circ(66, 50, 3.4, "#f4ead5", `stroke="#9b2226" stroke-width=".8"`) + circ(66, 50, 2, "#b5302a");
    // hearth with two pots on the fire
    s += rect(6, 74, 58, 22, "#7f4a24", `rx="2"`);
    for (let x = 10; x < 62; x += 8) s += line(x, 74, x, 96, "#6a3c1c", 0.5);
    for (const x of [22, 47]) {
      s += circ(x, 85, 8, "#2b1a10") + circ(x, 85, 8.5, "none", `stroke="#f77f00" stroke-width="1.6" opacity=".85"`);
      s += circ(x, 85, 6.5, "#b87333") + circ(x, 85, 3.6, "#d9a066") + circ(x, 85, 1.2, "#6b3a1f");
    }
    // big clay jars
    s += circ(85, 84, 8.5, "#a0522d") + circ(83, 82, 5, "#b96a3f") + circ(85, 84, 4, "#5e2f17");
    s += circ(87, 66, 6, "#a0522d") + circ(85.5, 64.5, 3.4, "#b96a3f") + circ(87, 66, 2.8, "#5e2f17");
    return s;
  },
  // 7 entrance hall (hashti): brick floor, an eight-sided star, benches, the front door
  (W, H) => {
    let s = rect(0, 0, W, H, "#c98a5a");
    for (let y = 6, row = 0; y < H; y += 6, row++) {
      s += line(0, y, W, y, "#a86c42", 0.6);
      for (let x = row % 2 ? 6 : 0; x < W; x += 12) s += line(x, y - 6, x, y, "#a86c42", 0.6);
    }
    s += star(50, 48, 8, 35, null, "#ecdcb5", `stroke="#8d5524" stroke-width="1.6"`, -67.5);
    s += star(50, 48, 8, 27, 17, TURQ, `stroke="#1d4e47" stroke-width="1"`);
    s += star(50, 48, 8, 14, 9, GOLD);
    s += circ(50, 48, 4, RED);
    s += rect(3, 28, 10, 40, "#dcc8a5", `rx="2" stroke="#8d5524" stroke-width=".8"`) + rect(87, 28, 10, 40, "#dcc8a5", `rx="2" stroke="#8d5524" stroke-width=".8"`);
    // the front door, with the two traditional knockers
    s += rect(32, 84, 36, 14, "#6b4226", `rx="1"`) + line(50, 84, 50, 98, "#3b2416", 1);
    for (let k = 0; k < 3; k++) s += rect(34, 86 + k * 4, 14, 2, "#7d5232") + rect(52, 86 + k * 4, 14, 2, "#7d5232");
    s += circ(45, 91, 2.6, "none", `stroke="${GOLD}" stroke-width="1.3"`) + rect(54, 88, 1.8, 6.5, GOLD, `rx=".9"`);
    return s;
  },
  // 8 cellar: dark flagstones, big clay jars and barrels, a candle, cobwebs
  (W, H) => {
    let s = rect(0, 0, W, H, "#3e352f");
    const rr = rnd(11);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = i * 25 + 1 + rr() * 2, y = j * 25 + 1 + rr() * 2;
      s += rect(x, y, 21 + rr() * 2, 21 + rr() * 2, (i + j) % 2 ? "#5d5147" : "#52473f", `rx="3"`);
    }
    const jar = (x, y, r) => circ(x + 1.5, y + 2, r, "rgba(0,0,0,.3)") + circ(x, y, r, "#8b5a2b") + circ(x - r * 0.25, y - r * 0.25, r * 0.6, "#a86f3c") + circ(x, y, r * 0.42, "#3e2412");
    s += jar(20, 22, 10) + jar(42, 15, 7.5) + jar(16, 46, 8);
    const barrel = (x, y, r) => circ(x, y, r, "#7a4f2a") + circ(x, y, r * 0.78, "none", `stroke="#2f2015" stroke-width="1.2"`) + circ(x, y, r * 0.42, "none", `stroke="#2f2015" stroke-width="1"`) + line(x - r, y, x + r, y, "#5c3a1e", 0.6);
    s += barrel(78, 78, 9) + barrel(58, 86, 7.5);
    // candle
    s += circ(72, 34, 15, "#ffd166", `opacity=".13"`) + circ(72, 34, 8, "#ffd166", `opacity=".22"`);
    s += circ(72, 34, 3, "#f4ead5") + circ(72, 34, 1.5, "#f77f00");
    // cobweb in the top-right corner
    for (let k = 0; k <= 4; k++) { const a = Math.PI / 2 + (Math.PI / 2) * (k / 4); s += line(W, 0, W + 22 * Math.cos(a), -22 * Math.sin(a) * -1, "#d8cfc6", 0.5, `opacity=".55"`); }
    for (const r of [7, 13, 19]) s += path(`M${W - r} 0 Q${W - r * 0.7} ${r * 0.7} ${W} ${r}`, "none", `stroke="#d8cfc6" stroke-width=".5" opacity=".55"`);
    return s;
  },
];

// A room's picture. size: [cols, rows] in board squares. doors: [[x, y, side]] in squares
// relative to the room's top-left, with side t/b/l/r: openings cut into the wall.
export function roomSVG(i, size = [5, 5], doors = [], cls = "") {
  const W = size[0] * 20, H = size[1] * 20;
  const round = i === 4;
  let s = ROOM_ART[i](W, H);
  if (round) s += circ(W / 2, H / 2, W / 2 - 1.5, "none", `stroke="${WALL}" stroke-width="3"`);
  else s += rect(1.5, 1.5, W - 3, H - 3, "none", `stroke="${WALL}" stroke-width="3" rx="2"`);
  for (const [x, y, side] of doors) {
    const gx = x * 20 + 3, gy = y * 20 + 3;
    if (side === "t") s += rect(gx, 0, 14, 4.5, "#f3e4c6") + rect(gx, 3.6, 14, 1.2, GOLD);
    if (side === "b") s += rect(gx, H - 4.5, 14, 4.5, "#f3e4c6") + rect(gx, H - 4.8, 14, 1.2, GOLD);
    if (side === "l") s += rect(0, gy, 4.5, 14, "#f3e4c6") + rect(3.6, gy, 1.2, 14, GOLD);
    if (side === "r") s += rect(W - 4.5, gy, 4.5, 14, "#f3e4c6") + rect(W - 4.8, gy, 1.2, 14, GOLD);
  }
  return `<svg class="${cls}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${s}</svg>`;
}

// ---------------------------------------------------------------------------
// The six hiding places, drawn in 48 x 48.
// ---------------------------------------------------------------------------
const ITEM_ART = {
  // samovar with a teapot on top
  h0: () =>
    path("M17 46 L31 46 L29 40 L19 40 Z", "#b8901f", `stroke="#6e5310" stroke-width="1"`) +
    path("M15 40 C10 32 11.5 22 16 17 L32 17 C36.5 22 38 32 33 40 Z", "#d6ae3a", `stroke="#6e5310" stroke-width="1.2"`) +
    ell(19.5, 28, 2.2, 7, "#fff3b0", `opacity=".75"`) +
    path("M12 24 C7 24 7 31 12 31", "none", `stroke="#6e5310" stroke-width="1.6"`) +
    path("M36 24 C41 24 41 31 36 31", "none", `stroke="#6e5310" stroke-width="1.6"`) +
    rect(21, 31, 8, 3.2, "#8a6a14", `rx="1"`) + rect(27, 33.5, 2, 3.5, "#8a6a14") +
    rect(17, 14, 14, 3.5, "#b8901f", `stroke="#6e5310" stroke-width=".8"`) +
    path("M17.6 8.5 C14 8 14 13 17.8 12.6", "none", `stroke="#2a6fdb" stroke-width="1.3"`) +
    path("M29.5 10.5 L34.5 6.2 L33.6 8.4 L30.2 12.6 Z", "#f6f6f6", `stroke="#2a6fdb" stroke-width=".8"`) +
    path("M17.5 13.6 C16.6 8 19.5 6 24 6 C28.5 6 31.4 8 30.5 13.6 Z", "#f6f6f6", `stroke="#2a6fdb" stroke-width="1"`) +
    path("M17.8 11.2 L30.2 11.2", "none", `stroke="#2a6fdb" stroke-width="1.1"`) +
    star(24, 8.6, 5, 1.6, 0.7, "#d62828") +
    ell(24, 5.6, 3.4, 1.1, "#2a6fdb") + circ(24, 4, 1.2, "#2a6fdb"),
  // wooden chest with a domed lid, brass bands and a lock
  h1: () =>
    rect(6, 24, 36, 18, "#8b5a2b", `stroke="#4a2c14" stroke-width="1.2"`) +
    path("M6 24 L6 20 Q24 8 42 20 L42 24 Z", "#a0612f", `stroke="#4a2c14" stroke-width="1.2"`) +
    path("M10 13.5 Q12 12 13.5 11.5 L13.5 42 L10 42 Z", "#c9a227") + path("M34.5 11.5 Q36 12 38 13.5 L38 42 L34.5 42 Z", "#c9a227") +
    rect(6, 23, 36, 2.4, "#c9a227") +
    rect(20.5, 22.5, 7, 9, "#d8b13a", `stroke="#6e5310" stroke-width=".8" rx="1"`) + circ(24, 26, 1.3, "#2b1a10") + rect(23.4, 26.5, 1.2, 3, "#2b1a10") +
    line(8, 33, 40, 33, "#6e4220", 0.8),
  // blue-and-white vase with tulips
  h2: () =>
    path("M22 14 Q19 6 14 4", "none", `stroke="#3f7d3a" stroke-width="1.4"`) + path("M26 14 Q28 6 34 5", "none", `stroke="#3f7d3a" stroke-width="1.4"`) +
    path("M24 15 L24 3", "none", `stroke="#3f7d3a" stroke-width="1.4"`) +
    path("M11 5 Q14 0 17 5 Q14 7 11 5 Z", "#d62828") + path("M31 6 Q34 1 37 6 Q34 8 31 6 Z", "#d62828") + path("M21 3.5 Q24 -1.5 27 3.5 Q24 5.5 21 3.5 Z", "#f4a261") +
    path("M19 13 L29 13 L28 18 C38 22 39 37 32 44 L16 44 C9 37 10 22 20 18 Z", "#1f5fa8", `stroke="#123a68" stroke-width="1.2"`) +
    rect(18.5, 12, 11, 2.6, GOLD, `rx="1"`) +
    path("M14.5 27 L33.5 27", "none", `stroke="#f4f1e8" stroke-width="1.4"`) + path("M14 37 L34 37", "none", `stroke="#f4f1e8" stroke-width="1.4"`) +
    star(24, 32, 6, 4, 2, "#f4f1e8") + circ(17.5, 32, 1.4, "#8fd3e8") + circ(30.5, 32, 1.4, "#8fd3e8") +
    path("M20 22 Q24 19.5 28 22", "none", `stroke="#8fd3e8" stroke-width="1.2"`),
  // the Divan of Hafez: a leather-bound book with a gold medallion
  h3: () =>
    path("M9 10 L37 7 L41 38 L13 42 Z", "#f3ead6", `stroke="#9a8a68" stroke-width=".8"`) +
    path("M7 9 L35 6 L39 37 L11 41 Z", "#7b2d26", `stroke="#4a1a15" stroke-width="1.2"`) +
    path("M10 11.5 L32.5 9 L36 34.5 L13.5 38 Z", "none", `stroke="${GOLD}" stroke-width="1"`) +
    star(23.2, 23.5, 4, 7.5, 3.6, GOLD, "", -82) + circ(23.2, 23.5, 2, "#7b2d26") +
    path("M11 12.5 l4 -.4 l-3.6 3.4 z", GOLD) + path("M31.5 9.6 l-4 .4 l3.9 3 z", GOLD) +
    path("M14 36.5 l4 -.6 l-3.6 -3 z", GOLD) + path("M35 33.2 l-4 .6 l3.4 -3.4 z", GOLD) +
    path("M28 39.5 L29 46 L31 43.5 L33 45.5 L32 39", "#2a9d8f"),
  // the korsi: a low table under a big patterned quilt, with fruit on top
  h4: () =>
    path("M3 27 L45 27 L47 43 Q24 46 1 43 Z", "#b5302a", `stroke="#6e1a16" stroke-width="1.1"`) +
    path("M2 38 Q24 41 46 38 L46.5 41 Q24 44 1.5 41 Z", GOLD) +
    path("M11 31 q3 -3 4 1 q-1 3 -4 4 q-2 -3 0 -5 z", "#f4d28a") + path("M22 31 q3 -3 4 1 q-1 3 -4 4 q-2 -3 0 -5 z", "#1d3557") + path("M33 31 q3 -3 4 1 q-1 3 -4 4 q-2 -3 0 -5 z", "#f4d28a") +
    path("M9 18 L39 18 L45 27 L3 27 Z", "#e9d4a6", `stroke="#8d6a3a" stroke-width="1"`) +
    path("M12 20 L36 20 L40 25.5 L8 25.5 Z", "none", `stroke="#b5302a" stroke-width=".8"`) +
    ell(24, 21.5, 9, 3.2, "#c0c4c8", `stroke="#7d8287" stroke-width=".7"`) +
    circ(20, 19.5, 2.8, "#c1272d") + circ(26, 19, 2.6, "#c1272d") + circ(23, 17.2, 2.4, "#e85d04") + circ(28.5, 20.8, 1.5, "#6a994e"),
  // khatam box: inlaid with tiny ivory, wood and green triangles
  h5: () =>
    path("M8 22 L14 13 L44 13 L38 22 Z", "#6b3e1f", `stroke="#3b2416" stroke-width="1"`) +
    path("M38 22 L44 13 L44 31 L38 40 Z", "#4f2c15", `stroke="#3b2416" stroke-width="1"`) +
    rect(8, 22, 30, 18, "#5c3519", `stroke="#3b2416" stroke-width="1"`) +
    star(26, 17.5, 6, 4.6, 2.4, "#f4ead5", `transform="matrix(1 0 -.33 .55 6 7.9)"`) +
    path("M12 21 L16 14.5 M40 14.5 L36 21", "none", `stroke="${GOLD}" stroke-width=".8"`) +
    [0, 1, 2, 3, 4, 5, 6, 7].map((k) => polygon([[9.5 + k * 3.6, 30], [11.3 + k * 3.6, 26.5], [13.1 + k * 3.6, 30]], k % 2 ? "#3f8f5a" : "#f4ead5") + polygon([[11.3 + k * 3.6, 30.5], [13.1 + k * 3.6, 34], [9.5 + k * 3.6, 34]], k % 2 ? "#f4ead5" : "#3f8f5a")).join("") +
    line(8.5, 25, 37.5, 25, GOLD, 0.8) + line(8.5, 35.5, 37.5, 35.5, GOLD, 0.8) +
    rect(21, 36.5, 4, 2.2, GOLD, `rx=".6"`),
};

export const itemSVG = (h, cls = "ico") => `<svg class="${cls}" viewBox="0 0 48 48" aria-hidden="true">${ITEM_ART[h]()}</svg>`;

// The secret passage hatch shown in the corner rooms.
export const HATCH_SVG = `<svg class="hatch" viewBox="0 0 24 24" aria-hidden="true">${rect(1.5, 1.5, 21, 21, "#8b5a2b", `rx="2.5" stroke="#3b2416" stroke-width="1.4"`)}${rect(5, 5, 14, 14, "#1c120b", `rx="1.5"`)}${line(9, 5, 9, 19, "#d9a56a", 1.3)}${line(15, 5, 15, 19, "#d9a56a", 1.3)}${line(9, 8.5, 15, 8.5, "#d9a56a", 1.1)}${line(9, 12, 15, 12, "#d9a56a", 1.1)}${line(9, 15.5, 15, 15.5, "#d9a56a", 1.1)}</svg>`;

// A game piece in the player's colour.
export const pawnSVG = (color) => `<svg class="pawnsvg" viewBox="0 0 20 24" aria-hidden="true" style="color:${color}"><ellipse cx="10" cy="21.3" rx="7.3" ry="2.4" fill="rgba(0,0,0,.28)"/><path d="M3.6 21 C3.6 15.5 6.5 12.8 10 12 C13.5 12.8 16.4 15.5 16.4 21 Z" fill="currentColor" stroke="#fff" stroke-width="1.5"/><circle cx="10" cy="7" r="4.8" fill="currentColor" stroke="#fff" stroke-width="1.5"/><circle cx="8.4" cy="5.6" r="1.4" fill="#fff" opacity=".55"/></svg>`;

// ---------------------------------------------------------------------------
// The six suspects, as head-and-shoulders portraits in 48 x 48.
// ---------------------------------------------------------------------------
const INK = "#2b1a10";
const shoulders = (f, a = "") => path("M5 48 C5 39 13 34.5 24 34.5 C35 34.5 43 39 43 48 Z", f, a);
const neck = (skin) => rect(20.5, 27, 7, 9, skin) + path("M20.5 31 Q24 33.5 27.5 31 L27.5 33 Q24 35 20.5 33 Z", "rgba(0,0,0,.12)");
const head = (skin) => circ(15.2, 20.5, 2.2, skin) + circ(32.8, 20.5, 2.2, skin) + ell(24, 19.5, 8.8, 10.2, skin);
const eyes = (y = 19.5) => ell(20.6, y, 1.1, 1.35, INK) + ell(27.4, y, 1.1, 1.35, INK) + circ(21, y - 0.5, 0.35, "#fff") + circ(27.8, y - 0.5, 0.35, "#fff");
const brows = (c, w = 1, y = 16.6) => path(`M18.4 ${y + 0.5} Q20.6 ${y - 0.7} 22.6 ${y + 0.2}`, "none", `stroke="${c}" stroke-width="${w}" stroke-linecap="round"`) + path(`M25.4 ${y + 0.2} Q27.4 ${y - 0.7} 29.6 ${y + 0.5}`, "none", `stroke="${c}" stroke-width="${w}" stroke-linecap="round"`);
const nose = () => path("M24 20.5 Q25.3 23 24 23.6", "none", `stroke="rgba(0,0,0,.28)" stroke-width=".9" stroke-linecap="round"`);
const smile = (c = "#8a3b2b") => path("M21.2 26.2 Q24 28.2 26.8 26.2", "none", `stroke="${c}" stroke-width="1.1" stroke-linecap="round"`);
const cheeks = () => circ(18.6, 23.6, 1.6, "#f08a7a", `opacity=".35"`) + circ(29.4, 23.6, 1.6, "#f08a7a", `opacity=".35"`);
const roundGlasses = (c) => circ(20.6, 19.6, 3, "none", `stroke="${c}" stroke-width=".9"`) + circ(27.4, 19.6, 3, "none", `stroke="${c}" stroke-width=".9"`) + line(23.6, 19.4, 24.4, 19.4, c, 0.9);

const PEOPLE = {
  // Uncle Bahram: bald with grey sides, a big grey moustache, round glasses, brown suit and tie
  s0: () => {
    const skin = "#f0c39b";
    return shoulders("#6b4a2f") + polygon([[19.5, 34.6], [28.5, 34.6], [24, 43]], "#f6f1e6") +
      polygon([[23, 36.3], [25, 36.3], [25.7, 42.5], [24, 45], [22.3, 42.5]], RED) +
      path("M19.5 34.6 L24 43 L21 48 L14 36.5 Z", "#5a3c24") + path("M28.5 34.6 L24 43 L27 48 L34 36.5 Z", "#5a3c24") +
      neck(skin) + head(skin) +
      ell(15.8, 16.5, 2.4, 4.6, "#cfc8bf") + ell(32.2, 16.5, 2.4, 4.6, "#cfc8bf") +
      ell(21, 12.5, 3, 1.4, "#fff", `opacity=".35"`) +
      brows("#a8a198", 1.3) + eyes() + roundGlasses("#3b2416") + nose() +
      path("M18.6 25 Q21 22.6 24 24.2 Q27 22.6 29.4 25 Q27.6 26.8 24 25.6 Q20.4 26.8 18.6 25 Z", "#c4bdb3") +
      path("M22 27.6 Q24 28.6 26 27.6", "none", `stroke="#8a3b2b" stroke-width="1" stroke-linecap="round"`);
  },
  // Aunt Shirin: a flowered headscarf, a teal dress
  s1: () => {
    const skin = "#f2c6a2";
    let s = shoulders(TURQ) + path("M18 35 Q24 40 30 35", "none", `stroke="#1f7a6f" stroke-width="1.2"`);
    s += path("M12.5 31 C10 14 16 6.5 24 6.5 C32 6.5 38 14 35.5 31 L34 37.5 Q24 40 14 37.5 Z", "#8e2c5c");
    s += neck(skin) + ell(24, 20.5, 8.2, 9.6, skin);
    s += path("M16.4 17 Q24 9.6 31.6 17 Q24 12.6 16.4 17 Z", "#4a2c18");
    s += path("M15 21 C14.5 11 19 8.6 24 8.6 C29 8.6 33.5 11 33 21 C32 13.5 28.5 11.2 24 11.2 C19.5 11.2 16 13.5 15 21 Z", "#a63a6e");
    for (const [x, y] of [[14, 27], [17.5, 33], [31, 33], [34.2, 26.5], [24, 7.8], [18, 9.5], [30, 9.5], [13.4, 19], [34.6, 19]])
      s += star(x, y, 5, 1.5, 0.7, "#f4c430") + circ(x, y, 0.45, "#fff");
    s += brows("#4a2c18", 1, 17.2) + eyes(20.3) + nose() + cheeks() + path("M21.4 26.4 Q24 28.4 26.6 26.4 Q24 27.2 21.4 26.4 Z", "#c0392b", `stroke="#c0392b" stroke-width=".8"`);
    return s;
  },
  // Kaveh: young, black curly hair, a bit of stubble, olive jacket over a white T-shirt
  s2: () => {
    const skin = "#e2ac80";
    let s = shoulders("#5a6b3a") + path("M18.5 34.8 Q24 39.5 29.5 34.8 L29 37 Q24 41 19 37 Z", "#f6f1e6");
    s += path("M18.5 34.8 L15 48 L12 48 Q12 39 18.5 34.8 Z", "#4a5a2e") + path("M29.5 34.8 L33 48 L36 48 Q36 39 29.5 34.8 Z", "#4a5a2e");
    s += neck(skin) + head(skin);
    s += path("M15.6 22 Q16.5 30.5 24 30.5 Q31.5 30.5 32.4 22 Q31 27.5 24 27.8 Q17 27.5 15.6 22 Z", "#3b2416", `opacity=".28"`);
    for (const [x, y, r] of [[16.5, 15, 3.3], [19.5, 11.5, 3.6], [24, 10.2, 3.8], [28.5, 11.5, 3.6], [31.5, 15, 3.3], [21.5, 14, 3], [26.5, 14, 3], [15.4, 18.5, 2.2], [32.6, 18.5, 2.2]])
      s += circ(x, y, r, "#1f1410");
    for (const [x, y] of [[19, 11], [24, 9.4], [29, 11], [17, 14.6], [31, 14.6]]) s += circ(x, y, 0.9, "#4a3a30");
    s += brows("#1f1410", 1.6, 16.9) + eyes(19.8) + nose() + smile();
    return s;
  },
  // Negar: long dark hair with a red hairband, a sunny top
  s3: () => {
    const skin = "#f4cba8";
    let s = path("M12.5 22 C11.5 9.5 17.5 7.6 24 7.6 C30.5 7.6 36.5 9.5 35.5 22 L37 38 Q24 41 11 38 Z", "#4a2c18");
    s += shoulders("#f4a261") + path("M18 35 Q24 40.5 30 35", "none", `stroke="#d9823f" stroke-width="1.2"`);
    s += path("M12.5 30 L11 40 L16 40 L17 32 Z", "#4a2c18") + path("M35.5 30 L37 40 L32 40 L31 32 Z", "#4a2c18");
    s += neck(skin) + head(skin);
    s += path("M15.2 19 C14.6 10.5 19 9 24 9 C29 9 33.4 10.5 32.8 19 C31 14.6 28 13.4 25.4 14.6 C23 13 19 13.6 15.2 19 Z", "#5a3520");
    s += path("M15.6 14.6 Q24 7 32.4 14.6", "none", `stroke="#d62828" stroke-width="2" stroke-linecap="round"`);
    s += brows("#4a2c18", 0.9, 17) + eyes(20) + nose() + cheeks() + smile("#c0392b");
    return s;
  },
  // Mash-Rahim the gardener: a felt hat, a white beard, a vest over his shirt, a sprig in his pocket
  s4: () => {
    const skin = "#d39a72";
    let s = shoulders("#e9dfc9") + path("M5 48 C5 40 10 36 17 35 L20 48 Z", "#3d4a3a") + path("M43 48 C43 40 38 36 31 35 L28 48 Z", "#3d4a3a");
    s += path("M33 41 l1.5 -4 M34.5 37 q2 -1 2.5 1 M34.5 37 q-2 -1.5 -1 -3", "none", `stroke="#4f8a3a" stroke-width="1.1" stroke-linecap="round"`);
    s += circ(36.8, 38.2, 1.1, "#6a994e") + circ(33.4, 34.2, 1.1, "#6a994e");
    s += neck(skin) + head(skin);
    s += path("M15.3 21 Q14.6 36 24 38.5 Q33.4 36 32.7 21 Q31 27.6 24 27.6 Q17 27.6 15.3 21 Z", "#eeeae2");
    s += path("M18.8 25 Q21 23 24 24.3 Q27 23 29.2 25 Q27 26.4 24 25.6 Q21 26.4 18.8 25 Z", "#f8f6f1", `stroke="#d8d2c6" stroke-width=".5"`);
    s += path("M13.5 15.5 Q13.5 5.5 24 5.5 Q34.5 5.5 34.5 15.5 Z", "#8b6b4a") + rect(12.5, 14.3, 23, 3, "#6e5236", `rx="1.5"`);
    s += path("M18 9 Q24 7 30 9", "none", `stroke="#a3845f" stroke-width=".8"`);
    s += brows("#e6e0d6", 1.4, 18) + eyes(20.6) + nose();
    return s;
  },
  // Dr. Sadri: neat greying hair, square glasses, a white coat and a stethoscope
  s5: () => {
    const skin = "#efc29c";
    let s = shoulders("#f8f8f6", `stroke="#cfcfcf" stroke-width=".8"`);
    s += polygon([[19.5, 34.6], [28.5, 34.6], [24, 42]], "#7fb3e0");
    s += path("M19.5 34.6 L24 42 L20.5 48 L15 37 Z", "#ececea", `stroke="#cfcfcf" stroke-width=".6"`) + path("M28.5 34.6 L24 42 L27.5 48 L33 37 Z", "#ececea", `stroke="#cfcfcf" stroke-width=".6"`);
    s += path("M17.5 35.5 Q15 43 20 45", "none", `stroke="#555" stroke-width="1.4" stroke-linecap="round"`) + path("M30.5 35.5 Q33 41 31 44", "none", `stroke="#555" stroke-width="1.4" stroke-linecap="round"`);
    s += circ(20.6, 45.4, 2, "#b8bec4", `stroke="#666" stroke-width=".7"`);
    s += rect(31, 41, 4, 1.4, "#2a6fdb", `rx=".5"`);
    s += neck(skin) + head(skin);
    s += path("M15.2 19 C14.8 9.6 19.5 8.6 24 8.6 C29.5 8.6 33.6 11 32.8 19 C31.6 13.6 28.6 12.2 23.5 12.8 C20 13.2 17.4 14.6 15.2 19 Z", "#4d4d4d");
    s += path("M26 9.2 C29.5 9.6 32 11.5 32.6 15", "none", `stroke="#a8a8a8" stroke-width="1.4" stroke-linecap="round"`);
    s += ell(15.6, 17.5, 1.3, 3.2, "#9a9a9a") + ell(32.4, 17.5, 1.3, 3.2, "#9a9a9a");
    s += brows("#4d4d4d", 1.1, 16.6) + eyes(19.8);
    s += rect(17.6, 17.6, 6, 4.6, "none", `rx="1" stroke="#1d3557" stroke-width=".9"`) + rect(24.4, 17.6, 6, 4.6, "none", `rx="1" stroke="#1d3557" stroke-width=".9"`) + line(23.6, 19.2, 24.4, 19.2, "#1d3557", 0.9);
    s += nose() + smile();
    return s;
  },
};

export const personSVG = (s, cls = "ico") => `<svg class="${cls}" viewBox="0 0 48 48" aria-hidden="true">${PEOPLE[s]()}</svg>`;
