// Karagah: game rules, shared by the server (which is the referee) and the page
// (which uses them to show where you can walk and to help bots think).
//
// Story: grandma's turquoise necklace has gone missing in an old house. Find who took it,
// in which room they hid it, and inside what.

export const SUSPECTS = 6, ROOMS = 9, HIDES = 6;
export const MIN_PLAYERS = 2, MAX_PLAYERS = 6;
export const BOT_LEVELS = ["easy", "medium", "hard"];
export const SHOW_TIMEOUT_MS = 45000; // a player who must show a card and doesn't: one is picked for them

// Cards are short strings: "s0".."s5" suspects, "r0".."r8" rooms, "h0".."h5" hiding places.
export const CARDS = [
  ...Array.from({ length: SUSPECTS }, (_, i) => "s" + i),
  ...Array.from({ length: ROOMS }, (_, i) => "r" + i),
  ...Array.from({ length: HIDES }, (_, i) => "h" + i),
];
export const kindOf = (card) => card[0]; // "s" | "r" | "h"

// ---------------------------------------------------------------------------
// The house: a 17 x 17 grid. Rooms are blocks; every other square is courtyard you walk on.
// ---------------------------------------------------------------------------
export const SIZE = 17;
// [top, left, bottom, right], inclusive
export const ROOM_RECTS = [
  [0, 0, 4, 4],     // 0 upstairs room (balakhaneh)
  [0, 6, 4, 10],    // 1 main hall (shahneshin)
  [0, 12, 4, 16],   // 2 library
  [6, 0, 10, 4],    // 3 mirror hall
  [7, 7, 9, 9],     // 4 pool room, in the middle of the courtyard
  [6, 12, 10, 16],  // 5 orangery
  [12, 0, 16, 4],   // 6 kitchen
  [12, 6, 16, 10],  // 7 entrance hall (hashti), where everyone starts
  [12, 12, 16, 16], // 8 cellar
];
// Courtyard squares just outside each room's doors.
export const DOORS = [
  [[5, 2], [1, 5]],
  [[5, 8], [3, 11]],
  [[5, 14], [1, 11]],
  [[8, 5], [5, 3]],
  [[6, 8], [10, 8], [8, 6], [8, 10]],
  [[8, 11], [5, 13]],
  [[11, 2], [14, 5]],
  [[11, 7], [11, 9]],
  [[11, 14], [14, 11]],
];
// Secret passages between opposite corners.
export const TUNNELS = { 0: 8, 8: 0, 2: 6, 6: 2 };
// Where each player's pawn starts: squares on the edge of the board, one per seat.
// Ordered so that a small game still spreads out around the house.
export const START_CELLS = [[0, 5], [11, 16], [16, 5], [5, 0], [0, 11], [16, 11]];

export function roomAt(r, c) {
  return ROOM_RECTS.findIndex(([t, l, b, rr]) => r >= t && r <= b && c >= l && c <= rr);
}
export const inBounds = (r, c) => r >= 0 && c >= 0 && r < SIZE && c < SIZE;
export const walkable = (r, c) => inBounds(r, c) && roomAt(r, c) < 0;
export const cellKey = (r, c) => r * SIZE + c;

// Where can a token at `pos` get with up to `steps` steps? Rooms end the walk when entered.
// pos is {room} or {cell:[r,c]}. Returns {cells: Map(key -> [r,c]), rooms: Set}.
// Tokens may share squares, so nobody can be blocked in.
export function reachable(pos, steps) {
  const dist = new Map();
  const queue = [];
  const rooms = new Set();
  const startRoom = pos.room !== undefined ? pos.room : -1;
  const add = (r, c, d) => {
    const k = cellKey(r, c);
    if (dist.has(k) && dist.get(k) <= d) return;
    dist.set(k, d);
    queue.push([r, c, d]);
  };
  if (startRoom >= 0) for (const [r, c] of DOORS[startRoom]) add(r, c, 1);
  else add(pos.cell[0], pos.cell[1], 0);
  while (queue.length) {
    const [r, c, d] = queue.shift();
    if (d > dist.get(cellKey(r, c))) continue;
    // Step into a room through one of its doors.
    if (d < steps) DOORS.forEach((ds, room) => {
      if (room !== startRoom && ds.some(([dr, dc]) => dr === r && dc === c)) rooms.add(room);
    });
    if (d >= steps) continue;
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nr = r + dr, nc = c + dc;
      if (walkable(nr, nc)) add(nr, nc, d + 1);
    }
  }
  const cells = new Map();
  for (const [k, d] of dist) {
    if (d === 0) continue; // you must actually move
    cells.set(k, [Math.floor(k / SIZE), k % SIZE]);
  }
  return { cells, rooms };
}

// Steps from a square to the nearest door of a room (for bots planning a walk).
export function distToRoom(from, room) {
  const seen = new Map();
  const q = [];
  if (from.room !== undefined) { if (from.room === room) return 0; for (const [r, c] of DOORS[from.room]) { seen.set(cellKey(r, c), 1); q.push([r, c, 1]); } }
  else { seen.set(cellKey(...from.cell), 0); q.push([...from.cell, 0]); }
  while (q.length) {
    const [r, c, d] = q.shift();
    if (DOORS[room].some(([dr, dc]) => dr === r && dc === c)) return d + 1;
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nr = r + dr, nc = c + dc, k = cellKey(nr, nc);
      if (walkable(nr, nc) && !seen.has(k)) { seen.set(k, d + 1); q.push([nr, nc, d + 1]); }
    }
  }
  return Infinity;
}

// ---------------------------------------------------------------------------
// Game state
// ---------------------------------------------------------------------------
function shuffle(a, rng) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function newGame(n, rng = Math.random) {
  const pick = (k, count) => k + Math.floor(rng() * count);
  const answer = { s: pick("s", SUSPECTS), r: pick("r", ROOMS), h: pick("h", HIDES) };
  const rest = shuffle(CARDS.filter((c) => c !== answer.s && c !== answer.r && c !== answer.h), rng);
  const hands = Array.from({ length: n }, () => []);
  rest.forEach((c, i) => hands[i % n].push(c));
  for (const h of hands) h.sort((a, b) => CARDS.indexOf(a) - CARDS.indexOf(b));
  return {
    n, answer, hands,
    pos: Array.from({ length: n }, (_, i) => ({ cell: [...START_CELLS[i]] })),
    // Where each hiding place's token stands on the board: six different rooms to begin with.
    // Asking about one carries it into the room you're in.
    items: shuffle([...Array(ROOMS).keys()], rng).slice(0, HIDES),
    out: Array(n).fill(false),
    turn: 0,
    step: "roll",   // roll -> move -> ask -> (show) -> after; or roll -> tunnel -> ask ...
    dice: null,
    ask: null,      // the question being answered right now
    asks: [],       // every question so far: {by, s, r, h, shower, card}
    accusations: [],
    winner: null,
    over: false,
    moveNo: 0,
    stepAt: 0,      // when the current step began (for the show timeout)
  };
}

const matching = (g, seat, a) => g.hands[seat].filter((c) => c === a.s || c === a.r || c === a.h);

function nextTurn(g) {
  g.dice = null; g.ask = null;
  for (let i = 1; i <= g.n; i++) {
    const p = (g.turn + i) % g.n;
    if (!g.out[p]) { g.turn = p; g.step = "roll"; return; }
  }
  g.over = true; g.step = "over"; // everyone made a wrong accusation
}

// Who must answer a question: the first player after the asker (in seat order) holding a card.
function resolveAsk(g, rng) {
  const a = g.ask;
  for (let i = 1; i < g.n; i++) {
    const p = (a.by + i) % g.n;
    const m = matching(g, p, a);
    if (m.length) {
      a.shower = p;
      if (m.length === 1) return finishShow(g, m[0]); // only one choice: show it straight away
      g.step = "show";
      return;
    }
  }
  a.shower = null; // nobody could show anything
  finishShow(g, null);
}

function finishShow(g, card) {
  const a = g.ask;
  a.card = card;
  g.asks.push({ by: a.by, s: a.s, r: a.r, h: a.h, shower: a.shower, card });
  g.step = "after";
}

// Apply one action from `seat`. Returns {error} or {ok:true}. rng is for dice and timeouts.
export function applyAction(g, seat, act, rng = Math.random, now = Date.now()) {
  if (g.over) return { error: "over" };
  const mine = seat === g.turn;
  const done = () => { g.moveNo++; g.stepAt = now; return { ok: true }; };
  switch (act.type) {
    case "roll": {
      if (!mine || g.step !== "roll") return { error: "not-now" };
      g.dice = [1 + Math.floor(rng() * 6), 1 + Math.floor(rng() * 6)];
      g.step = "move";
      return done();
    }
    case "tunnel": {
      if (!mine || g.step !== "roll") return { error: "not-now" };
      const from = g.pos[seat].room;
      if (from === undefined || TUNNELS[from] === undefined) return { error: "no-tunnel" };
      g.pos[seat] = { room: TUNNELS[from] };
      g.step = "ask";
      return done();
    }
    case "move": {
      if (!mine || g.step !== "move") return { error: "not-now" };
      const reach = reachable(g.pos[seat], g.dice[0] + g.dice[1]);
      const to = act.to || {};
      if (Number.isInteger(to.room)) {
        if (!reach.rooms.has(to.room)) return { error: "too-far" };
        g.pos[seat] = { room: to.room };
        g.step = "ask";
      } else if (Array.isArray(to.cell) && to.cell.length === 2) {
        const [r, c] = to.cell.map(Number);
        if (!reach.cells.has(cellKey(r, c))) return { error: "too-far" };
        g.pos[seat] = { cell: [r, c] };
        nextTurn(g); // stopping in the courtyard ends the turn
      } else return { error: "bad-move" };
      return done();
    }
    case "ask": {
      if (!mine || g.step !== "ask") return { error: "not-now" };
      const room = g.pos[seat].room;
      if (!/^s[0-5]$/.test(act.s || "") || !/^h[0-5]$/.test(act.h || "")) return { error: "bad-ask" };
      g.ask = { by: seat, s: act.s, r: "r" + room, h: act.h, shower: undefined, card: undefined };
      if (g.items) g.items[+act.h.slice(1)] = room;
      resolveAsk(g, rng);
      return done();
    }
    case "show": {
      if (g.step !== "show" || !g.ask || g.ask.shower !== seat) return { error: "not-now" };
      if (!matching(g, seat, g.ask).includes(act.card)) return { error: "bad-card" };
      finishShow(g, act.card);
      return done();
    }
    case "accuse": {
      if (!mine || !["roll", "ask", "after"].includes(g.step)) return { error: "not-now" };
      const { s, r, h } = act;
      if (!/^s[0-5]$/.test(s || "") || !/^r[0-8]$/.test(r || "") || !/^h[0-5]$/.test(h || "")) return { error: "bad-ask" };
      const ok = s === g.answer.s && r === g.answer.r && h === g.answer.h;
      g.accusations.push({ by: seat, s, r, h, ok, at: g.asks.length });
      if (ok) { g.winner = seat; g.over = true; g.step = "over"; }
      else { g.out[seat] = true; nextTurn(g); }
      return done();
    }
    case "end": {
      if (!mine || !["ask", "after"].includes(g.step)) return { error: "not-now" };
      nextTurn(g);
      return done();
    }
    default:
      return { error: "unknown" };
  }
}

// Someone had to show a card and didn't: pick one for them.
export function timeoutShow(g, rng = Math.random, now = Date.now()) {
  if (g.step !== "show" || !g.ask) return false;
  const m = matching(g, g.ask.shower, g.ask);
  finishShow(g, m[Math.floor(rng() * m.length)]);
  g.moveNo++; g.stepAt = now;
  return true;
}

// Whose input the game is waiting for right now.
export function waitingFor(g) {
  if (g.over) return null;
  return g.step === "show" ? g.ask.shower : g.turn;
}

// What `seat` is allowed to see. Hands and the answer stay hidden; a shown card is seen
// only by the asker and the player who showed it.
export function viewFor(g, seat) {
  const sees = (a) => seat !== null && (seat === a.by || seat === a.shower);
  return {
    n: g.n,
    hand: seat !== null && seat < g.n ? g.hands[seat] : [],
    handCounts: g.hands.map((h) => h.length),
    pos: g.pos,
    items: g.items,
    out: g.out,
    turn: g.turn,
    step: g.step,
    dice: g.dice,
    waiting: waitingFor(g),
    ask: g.ask && { by: g.ask.by, s: g.ask.s, r: g.ask.r, h: g.ask.h, shower: g.ask.shower ?? null,
      card: g.ask.card !== undefined && sees(g.ask) ? g.ask.card : undefined,
      mustShow: g.step === "show" && seat === g.ask.shower ? matching(g, seat, g.ask) : undefined },
    asks: g.asks.map((a) => ({ by: a.by, s: a.s, r: a.r, h: a.h, shower: a.shower, card: sees(a) ? a.card : undefined })),
    accusations: g.accusations,
    winner: g.winner,
    over: g.over,
    moveNo: g.moveNo,
    stepAt: g.stepAt,
    // The answer: at the end, or privately to a player who accused wrongly.
    answer: g.over || (seat !== null && g.out[seat]) ? g.answer : undefined,
  };
}

// ---------------------------------------------------------------------------
// Deduction: what a player can work out from what they have seen. Bots use it to play;
// it never uses hidden information. Levels: easy uses only cards seen; medium also uses
// "couldn't show anything"; hard adds "showed one of these" and hand sizes.
// ---------------------------------------------------------------------------
export function deduce(view, seat, level = "hard") {
  const n = view.n, A = n; // owner index n means "the answer"
  const poss = new Map(CARDS.map((c) => [c, new Set(Array.from({ length: n + 1 }, (_, i) => i))]));
  const fix = (c, o) => { const s = poss.get(c); if (s.size === 1 && s.has(o)) return false; poss.set(c, new Set([o])); return true; };
  const drop = (c, o) => poss.get(c).delete(o);
  for (const c of CARDS) { if (view.hand.includes(c)) fix(c, seat); else drop(c, seat); }
  const clauses = [];
  for (const a of view.asks) {
    const three = [a.s, a.r, a.h];
    if (a.card) fix(a.card, a.shower);
    if (level === "easy") continue;
    // Everyone between the asker and whoever showed had none of the three.
    const stop = a.shower === null ? a.by : a.shower;
    for (let p = (a.by + 1) % n; p !== stop; p = (p + 1) % n) for (const c of three) drop(c, p);
    if (a.shower !== null && !a.card && level === "hard") clauses.push({ p: a.shower, cards: three });
  }
  let changed = true, guard = 0;
  while (changed && guard++ < 50) {
    changed = false;
    for (const kind of ["s", "r", "h"]) {
      const cs = CARDS.filter((c) => kindOf(c) === kind);
      const canBe = cs.filter((c) => poss.get(c).has(A));
      if (canBe.length === 1 && poss.get(canBe[0]).size > 1) changed = fix(canBe[0], A) || changed;
      const isA = cs.find((c) => poss.get(c).size === 1 && poss.get(c).has(A));
      if (isA) for (const c of cs) if (c !== isA && poss.get(c).has(A)) { drop(c, A); changed = true; }
    }
    if (level === "hard") {
      for (let p = 0; p < n; p++) {
        const fixed = CARDS.filter((c) => poss.get(c).size === 1 && poss.get(c).has(p));
        const could = CARDS.filter((c) => poss.get(c).has(p));
        if (fixed.length === view.handCounts[p] && could.length > fixed.length) {
          for (const c of could) if (!fixed.includes(c)) { drop(c, p); changed = true; }
        } else if (could.length === view.handCounts[p] && fixed.length < could.length) {
          for (const c of could) changed = fix(c, p) || changed;
        }
      }
      for (const cl of clauses) {
        if (cl.cards.some((c) => poss.get(c).size === 1 && poss.get(c).has(cl.p))) continue;
        const left = cl.cards.filter((c) => poss.get(c).has(cl.p));
        if (left.length === 1) changed = fix(left[0], cl.p) || changed;
      }
    }
    // A card with nobody left to hold it must be the answer (guards against odd states).
    for (const c of CARDS) if (poss.get(c).size === 0) poss.set(c, new Set([A]));
  }
  const candidates = { s: [], r: [], h: [] };
  for (const c of CARDS) if (poss.get(c).has(A)) candidates[kindOf(c)].push(c);
  return { poss, candidates };
}

// ---------------------------------------------------------------------------
// Bots
// ---------------------------------------------------------------------------
const pickOne = (a, rng) => a[Math.floor(rng() * a.length)];

// The next action for a bot whose input the game is waiting for, or null.
export function botAction(g, seat, level, rng = Math.random) {
  const view = viewFor(g, seat);
  if (g.step === "show") {
    const m = matching(g, seat, g.ask);
    // Prefer a card this asker has already seen from us: it tells them nothing new.
    const seen = m.find((c) => g.asks.some((a) => a.by === g.ask.by && a.shower === seat && a.card === c));
    return { type: "show", card: seen || pickOne(m, rng) };
  }
  if (seat !== g.turn) return null;
  const { candidates } = deduce(view, seat, level);
  const solved = candidates.s.length === 1 && candidates.r.length === 1 && candidates.h.length === 1;
  if (solved && ["roll", "ask", "after"].includes(g.step)) {
    return { type: "accuse", s: candidates.s[0], r: candidates.r[0], h: candidates.h[0] };
  }
  const here = g.pos[seat].room;
  const roomCands = candidates.r.map((c) => +c.slice(1));
  // Rooms worth visiting: ones that could still be the answer (any other room if it's known).
  const targets = (roomCands.length === 1 && level !== "easy" ? [...Array(ROOMS).keys()] : roomCands).filter((r) => r !== here);
  switch (g.step) {
    case "roll": {
      if (here !== undefined && TUNNELS[here] !== undefined && targets.includes(TUNNELS[here]) && level !== "easy") return { type: "tunnel" };
      return { type: "roll" };
    }
    case "move": {
      const reach = reachable(g.pos[seat], g.dice[0] + g.dice[1]);
      const goodRooms = [...reach.rooms].filter((r) => targets.includes(r));
      if (goodRooms.length) return { type: "move", to: { room: pickOne(goodRooms, rng) } };
      if (reach.rooms.size && level === "easy" && rng() < 0.5) return { type: "move", to: { room: pickOne([...reach.rooms], rng) } };
      // Walk as close as possible to the nearest room worth visiting.
      let best = null, bestD = Infinity;
      for (const cell of reach.cells.values()) {
        const d = Math.min(...(targets.length ? targets : [...Array(ROOMS).keys()]).map((r) => distToRoom({ cell }, r)));
        if (d < bestD || (d === bestD && rng() < 0.3)) { bestD = d; best = cell; }
      }
      if (best) return { type: "move", to: { cell: best } };
      return { type: "move", to: { room: [...reach.rooms][0] } };
    }
    case "ask": {
      const choose = (kind, count) => {
        const all = Array.from({ length: count }, (_, i) => kind + i);
        if (level === "easy") return pickOne(all, rng);
        const c = candidates[kind];
        // Usually ask about something still possible; sometimes about one we hold, to mislead.
        if (c.length > 1 || rng() < 0.75) return pickOne(c, rng);
        const own = view.hand.filter((x) => kindOf(x) === kind);
        return own.length ? pickOne(own, rng) : pickOne(c, rng);
      };
      return { type: "ask", s: choose("s", SUSPECTS), h: choose("h", HIDES) };
    }
    case "after":
      return { type: "end" };
    default:
      return null;
  }
}
