import { describe, it, expect } from "vitest";
import * as R from "../public/js/rules.js";

// Small seeded random generator so games are repeatable.
function rngFrom(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
}

function playOut(n, levels, seed, maxActions = 4000) {
  const rng = rngFrom(seed);
  const g = R.newGame(n, rng);
  let actions = 0;
  while (!g.over && actions < maxActions) {
    const seat = R.waitingFor(g);
    const act = R.botAction(g, seat, levels[seat], rng);
    const res = R.applyAction(g, seat, act, rng);
    if (res.error) throw new Error(`seat ${seat} ${JSON.stringify(act)} -> ${res.error} (step ${g.step})`);
    actions++;
  }
  return { g, actions };
}

describe("dealing", () => {
  it("hides three cards and deals the rest evenly", () => {
    for (let n = R.MIN_PLAYERS; n <= R.MAX_PLAYERS; n++) {
      const g = R.newGame(n, rngFrom(n));
      const dealt = g.hands.flat();
      expect(dealt.length).toBe(18);
      expect(new Set([...dealt, g.answer.s, g.answer.r, g.answer.h]).size).toBe(21);
      const sizes = g.hands.map((h) => h.length);
      expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
    }
  });
});

describe("the house", () => {
  it("has rooms that don't overlap and doors on courtyard squares next to their room", () => {
    for (let r = 0; r < R.SIZE; r++) for (let c = 0; c < R.SIZE; c++) {
      const inRooms = R.ROOM_RECTS.filter(([t, l, b, rr]) => r >= t && r <= b && c >= l && c <= rr).length;
      expect(inRooms).toBeLessThanOrEqual(1);
    }
    R.DOORS.forEach((ds, room) => ds.forEach(([r, c]) => {
      expect(R.walkable(r, c)).toBe(true);
      const touches = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dr, dc]) => R.roomAt(r + dr, c + dc) === room);
      expect(touches).toBe(true);
    }));
  });
  it("lets every room be reached from every other", () => {
    for (let a = 0; a < R.ROOMS; a++) for (let b = 0; b < R.ROOMS; b++) {
      if (a !== b) expect(R.distToRoom({ room: a }, b)).toBeLessThan(40);
    }
  });
  it("walks only as far as the dice allow", () => {
    const one = R.reachable({ room: 7 }, 1);
    expect([...one.cells.values()].map(([r, c]) => `${r},${c}`).sort()).toEqual(["11,7", "11,9"]);
    expect(one.rooms.size).toBe(0);
    const two = R.reachable({ room: 7 }, 2);
    expect(two.rooms.size).toBe(0);
    const far = R.reachable({ room: 7 }, 12);
    expect(far.rooms.has(7)).toBe(false); // can't walk back into the room you left
    expect(far.rooms.has(4)).toBe(true);
  });
});

describe("start and hiding-place tokens", () => {
  it("starts every pawn on its own square at the edge of the board", () => {
    const g = R.newGame(6, rngFrom(5));
    const keys = g.pos.map((p) => p.cell.join(","));
    expect(new Set(keys).size).toBe(6);
    for (const p of g.pos) {
      const [r, c] = p.cell;
      expect(R.walkable(r, c)).toBe(true);
      expect(r === 0 || c === 0 || r === R.SIZE - 1 || c === R.SIZE - 1).toBe(true);
      expect(R.reachable(p, 2).cells.size).toBeGreaterThan(0);
    }
  });
  it("puts the hiding places in different rooms and carries one along when asked about", () => {
    const rng = rngFrom(9);
    const g = R.newGame(3, rng);
    expect(new Set(g.items).size).toBe(6);
    g.pos[0] = { room: 3 }; g.step = "ask";
    R.applyAction(g, 0, { type: "ask", s: "s1", h: "h4" }, rng);
    expect(g.items[4]).toBe(3);
    expect(R.viewFor(g, 1).items[4]).toBe(3);
  });
});

describe("turns", () => {
  it("rejects moves out of turn and walks that are too far", () => {
    const rng = rngFrom(7);
    const g = R.newGame(3, rng);
    expect(R.applyAction(g, 1, { type: "roll" }, rng).error).toBeTruthy();
    expect(R.applyAction(g, 0, { type: "roll" }, rng).ok).toBe(true);
    expect(R.applyAction(g, 0, { type: "move", to: { cell: [0, 16] } }, rng).error).toBe("too-far");
  });
  it("asks the next players in order, and only the asker sees the shown card", () => {
    const rng = rngFrom(11);
    const g = R.newGame(4, rng);
    g.pos[0] = { room: 1 }; g.step = "ask";
    const s = g.hands[2].find((c) => c[0] === "s") || "s0";
    const h = g.hands[2].find((c) => c[0] === "h") || "h0";
    R.applyAction(g, 0, { type: "ask", s, h }, rng);
    while (g.step === "show") R.applyAction(g, g.ask.shower, { type: "show", card: R.viewFor(g, g.ask.shower).ask.mustShow[0] }, rng);
    const last = g.asks[g.asks.length - 1];
    if (last.shower !== null) {
      expect(R.viewFor(g, 0).asks.at(-1).card).toBe(last.card);
      expect(R.viewFor(g, last.shower).asks.at(-1).card).toBe(last.card);
      const other = [1, 2, 3].find((p) => p !== last.shower);
      expect(R.viewFor(g, other).asks.at(-1).card).toBeUndefined();
    }
  });
  it("never sends other hands or the answer to a player", () => {
    const g = R.newGame(4, rngFrom(3));
    const v = R.viewFor(g, 1);
    expect(v.hand).toEqual(g.hands[1]);
    expect(JSON.stringify(v)).not.toContain(JSON.stringify(g.hands[0]));
    expect(v.answer).toBeUndefined();
  });
  it("puts out a player who accuses wrongly and shows them the answer", () => {
    const rng = rngFrom(5);
    const g = R.newGame(3, rng);
    const wrong = { s: g.answer.s === "s0" ? "s1" : "s0", r: g.answer.r, h: g.answer.h };
    R.applyAction(g, 0, { type: "accuse", ...wrong }, rng);
    expect(g.out[0]).toBe(true);
    expect(g.turn).toBe(1);
    expect(R.viewFor(g, 0).answer).toEqual(g.answer);
    expect(R.viewFor(g, 1).answer).toBeUndefined();
  });
  it("picks a card for a player who takes too long to show", () => {
    const rng = rngFrom(9);
    for (let seed = 1; seed < 40; seed++) {
      const g = R.newGame(3, rngFrom(seed));
      g.pos[0] = { room: 2 }; g.step = "ask";
      const two = g.hands[1].filter((c) => c[0] !== "r").slice(0, 2);
      const s = two.find((c) => c[0] === "s"), h = two.find((c) => c[0] === "h");
      if (!s || !h) continue;
      R.applyAction(g, 0, { type: "ask", s, h }, rng);
      expect(g.step).toBe("show");
      expect(R.timeoutShow(g, rng)).toBe(true);
      expect(g.step).toBe("after");
      expect([s, h]).toContain(g.asks.at(-1).card);
      return;
    }
    throw new Error("no suitable deal found");
  });
});

describe("deduction", () => {
  it("never rules out the real answer", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const rng = rngFrom(seed);
      const g = R.newGame(4, rng);
      for (let i = 0; i < 300 && !g.over; i++) {
        const seat = R.waitingFor(g);
        R.applyAction(g, seat, R.botAction(g, seat, "hard", rng), rng);
        if (g.over) break;
        for (let p = 0; p < 4; p++) {
          const { candidates } = R.deduce(R.viewFor(g, p), p, "hard");
          expect(candidates.s).toContain(g.answer.s);
          expect(candidates.r).toContain(g.answer.r);
          expect(candidates.h).toContain(g.answer.h);
        }
      }
    }
  });
});

describe("bots", () => {
  it("finish games at every size and level, and only win with the right answer", () => {
    for (let n = R.MIN_PLAYERS; n <= R.MAX_PLAYERS; n++) {
      for (const level of R.BOT_LEVELS) {
        for (let seed = 1; seed <= 6; seed++) {
          const { g } = playOut(n, Array(n).fill(level), seed * 31 + n);
          expect(g.over).toBe(true);
          expect(g.winner).not.toBeNull();
          const win = g.accusations.find((a) => a.ok);
          expect(win).toEqual(expect.objectContaining({ by: g.winner, s: g.answer.s, r: g.answer.r, h: g.answer.h }));
          expect(g.accusations.filter((a) => !a.ok).length).toBe(0); // bots only accuse when sure
        }
      }
    }
  });
  it("hard bots solve it faster than easy ones", () => {
    const turnsToWin = (level) => {
      let total = 0;
      for (let seed = 1; seed <= 20; seed++) total += playOut(4, Array(4).fill(level), seed).g.asks.length;
      return total / 20;
    };
    expect(turnsToWin("hard")).toBeLessThan(turnsToWin("easy"));
  });
});
