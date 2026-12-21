import { DurableObject } from "cloudflare:workers";
import { newGame, applyAction, timeoutShow, waitingFor, viewFor, botAction, BOT_LEVELS, MAX_PLAYERS, MIN_PLAYERS, SHOW_TIMEOUT_MS } from "../public/js/rules.js";

// The game page is also served from GitHub Pages, which calls this API from another origin.
const ALLOWED_ORIGINS = ["https://alisoltani7596.github.io"];
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L
const CODE_RE = /^[A-HJKMNP-Z2-9]{6}$/;
const ROOM_TTL_MS = 120 * 24 * 3600 * 1000; // rooms vanish after 4 months without activity
const ONLINE_MS = 25000;
const BOT_DELAY_MS = 1400; // pause before each bot step, so people can follow along
const BOT_NAMES = ["ربات ۱", "ربات ۲", "ربات ۳", "ربات ۴", "ربات ۵"];

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });

function randomCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return [...bytes].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}
// Dice and shuffles use the secure random source.
function rng() { return crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32; }

// ---------------------------------------------------------------------------
// One Durable Object per game. Holds the whole game in a single storage key.
// ---------------------------------------------------------------------------
export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.lastSeen = new Map();
    this.voiceSeats = new Set();
    ctx.blockConcurrencyWhile(async () => {
      this.room = (await ctx.storage.get("room")) || null;
    });
  }

  async save() {
    this.room.version++;
    this.room.updated = Date.now();
    await this.ctx.storage.put("room", this.room);
    await this.ctx.storage.setAlarm(Date.now() + this.alarmDelay());
    this.broadcast();
  }

  // Next thing the server must do on its own: a bot step, a show timeout, or tidying up.
  alarmDelay() {
    const g = this.room.game;
    if (this.room.phase !== "playing" || !g || g.over) return ROOM_TTL_MS;
    const seat = waitingFor(g);
    if (this.room.players[seat] && this.room.players[seat].bot) return BOT_DELAY_MS;
    if (g.step === "show") return Math.max(500, g.stepAt + SHOW_TIMEOUT_MS - Date.now());
    return ROOM_TTL_MS;
  }

  async alarm() {
    if (!this.room) return;
    const g = this.room.game;
    if (this.room.phase === "playing" && g && !g.over) {
      const seat = waitingFor(g);
      const p = this.room.players[seat];
      if (p && p.bot) {
        const act = botAction(g, seat, p.level || "medium", rng);
        const res = act ? applyAction(g, seat, act, rng) : { error: "none" };
        // A bot should never get stuck; if it somehow does, move the game on.
        if (res.error) applyAction(g, seat, g.step === "move" ? { type: "move", to: { room: 4 } } : { type: "end" }, rng);
        if (g.over) this.room.phase = "over";
        await this.save();
        return;
      }
      if (g.step === "show" && Date.now() >= g.stepAt + SHOW_TIMEOUT_MS - 200) {
        timeoutShow(g, rng);
        await this.save();
        return;
      }
      await this.ctx.storage.setAlarm(Date.now() + this.alarmDelay());
      return;
    }
    if (Date.now() - this.room.updated < ROOM_TTL_MS - 60000) return;
    await this.ctx.storage.deleteAll();
    this.room = null;
  }

  seatOf(token) {
    if (!this.room || typeof token !== "string" || !token) return null;
    const s = this.room.players.findIndex((p) => p.tokens.includes(token));
    return s < 0 ? null : s;
  }

  isOnline(seat) {
    if (this.room.players[seat] && this.room.players[seat].bot) return true;
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment();
      if (a && a.seat === seat) return true;
    }
    return Date.now() - (this.lastSeen.get(seat) || 0) < ONLINE_MS;
  }

  view(seat) {
    const r = this.room;
    return {
      code: r.code,
      version: r.version,
      phase: r.phase,
      you: seat,
      players: r.players.map((p, i) => ({ name: p.name, bot: !!p.bot, level: p.bot ? p.level || r.botLevel || "medium" : undefined, online: this.isOnline(i), voice: !p.bot && this.voiceSeats.has(i) && this.isOnline(i) })),
      game: r.game && viewFor(r.game, seat),
      round: r.round,
      settings: { botLevel: r.botLevel || "medium" },
      now: Date.now(),
    };
  }

  broadcast() {
    if (!this.room) return;
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment() || {};
      try { ws.send(JSON.stringify({ type: "state", state: this.view(a.seat ?? null) })); } catch {}
    }
  }

  async fetch(request) {
    const url = new URL(request.url);
    const op = url.pathname.split("/").pop();

    if (op === "init") {
      if (this.room) return json({ error: "exists" }, 409);
      this.room = { code: url.searchParams.get("code"), created: Date.now(), updated: Date.now(), version: 0, phase: "lobby", players: [], game: null, round: 1, botLevel: "medium" };
      await this.save();
      return json({ ok: true, code: this.room.code });
    }
    if (!this.room) return json({ error: "no-room" }, 404);

    if (op === "ws") {
      if (request.headers.get("Upgrade") !== "websocket") return json({ error: "expected-websocket" }, 426);
      const seat = this.seatOf(url.searchParams.get("token"));
      const [client, server] = Object.values(new WebSocketPair());
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ seat });
      server.send(JSON.stringify({ type: "state", state: this.view(seat) }));
      if (seat !== null) this.broadcastPresenceSoon();
      return new Response(null, { status: 101, webSocket: client });
    }

    if (op === "state") {
      const seat = this.seatOf(url.searchParams.get("token"));
      if (seat !== null) {
        const wasOnline = this.isOnline(seat);
        this.lastSeen.set(seat, Date.now());
        if (!wasOnline) this.broadcastPresenceSoon();
      }
      return json(this.view(seat));
    }

    if (op === "action" && request.method === "POST") {
      let body;
      try { body = JSON.parse(await request.text()); } catch { return json({ error: "bad-json" }, 400); }
      body = body || {};
      const res = await this.action(body);
      const seat = "seat" in res ? res.seat : this.seatOf(body.token);
      if (seat !== null && seat !== undefined) this.lastSeen.set(seat, Date.now());
      return json({ ...res, state: this.view(seat ?? null) }, res.error ? 400 : 200);
    }
    return json({ error: "not-found" }, 404);
  }

  broadcastPresenceSoon() { setTimeout(() => this.broadcast(), 50); }

  async action(body) {
    const r = this.room;
    const seat = this.seatOf(body.token);
    switch (body.type) {
      case "join": {
        if (seat !== null) return { ok: true, seat, token: body.token };
        if (r.phase !== "lobby") return { error: "started" };
        if (r.players.length >= MAX_PLAYERS) return { error: "full" };
        const name = String(body.name || "").replace(/\s+/g, " ").trim().slice(0, 20);
        if (!name) return { error: "name" };
        const token = crypto.randomUUID();
        // People sit before bots, so the creator stays in seat 0.
        const firstBot = r.players.findIndex((p) => p.bot);
        const at = firstBot < 0 ? r.players.length : firstBot;
        r.players.splice(at, 0, { name, tokens: [token] });
        await this.save();
        return { ok: true, seat: at, token };
      }
      case "claim": {
        const s = body.seat;
        if (!Number.isInteger(s) || s < 0 || s >= r.players.length || r.players[s].bot) return { error: "bad-seat" };
        const token = crypto.randomUUID();
        r.players[s].tokens = [...r.players[s].tokens.slice(-4), token];
        await this.ctx.storage.put("room", r);
        return { ok: true, seat: s, token };
      }
      case "leave": {
        if (seat === null || r.phase !== "lobby") return { error: "cannot-leave" };
        r.players.splice(seat, 1);
        if (!r.players.some((p) => !p.bot)) r.players = [];
        await this.save();
        return { ok: true, seat: null };
      }
      case "settings": {
        if (seat !== 0) return { error: "host-only" };
        if (!BOT_LEVELS.includes(body.botLevel)) return { error: "bad-setting" };
        if (body.seat !== undefined) {
          const p = r.players[body.seat];
          if (!p || !p.bot) return { error: "bad-seat" };
          p.level = body.botLevel;
        } else r.botLevel = body.botLevel;
        await this.save();
        return { ok: true };
      }
      case "addBot": {
        if (seat !== 0) return { error: "host-only" };
        if (r.phase !== "lobby") return { error: "started" };
        if (r.players.length >= MAX_PLAYERS) return { error: "full" };
        this.addBot();
        await this.save();
        return { ok: true };
      }
      case "removeBot": {
        if (seat !== 0) return { error: "host-only" };
        if (r.phase !== "lobby") return { error: "started" };
        const s = body.seat;
        if (!Number.isInteger(s) || !r.players[s] || !r.players[s].bot) return { error: "bad-seat" };
        r.players.splice(s, 1);
        await this.save();
        return { ok: true };
      }
      case "start": {
        if (seat !== 0) return { error: "host-only" };
        if (r.phase !== "lobby") return { error: "started" };
        if (body.fill) while (r.players.length < 4) this.addBot(); // fill up to 4 players
        if (r.players.length < MIN_PLAYERS) return { error: "need-players" };
        r.game = newGame(r.players.length, rng);
        r.game.stepAt = Date.now();
        r.phase = "playing";
        await this.save();
        return { ok: true };
      }
      case "rematch": {
        if (seat !== 0) return { error: "host-only" };
        if (r.phase !== "over") return { error: "not-over" };
        r.game = newGame(r.players.length, rng);
        r.game.stepAt = Date.now();
        r.phase = "playing";
        r.round++;
        await this.save();
        return { ok: true };
      }
      case "voice": {
        if (seat === null) return { error: "not-player" };
        if (body.on) this.voiceSeats.add(seat); else this.voiceSeats.delete(seat);
        this.broadcast();
        return { ok: true };
      }
      // Everything that happens during play.
      case "roll": case "tunnel": case "move": case "ask": case "show": case "accuse": case "end": {
        if (seat === null) return { error: "not-player" };
        if (r.phase !== "playing") return { error: "not-playing" };
        const g = r.game;
        // The page sends the step number it saw, so a double tap or a retry can't act twice.
        if (body.moveNo !== g.moveNo) return { error: "stale" };
        const res = applyAction(g, seat, body, rng);
        if (res.error) return res;
        if (g.over) r.phase = "over";
        await this.save();
        return { ok: true };
      }
      default:
        return { error: "unknown" };
    }
  }

  addBot() {
    const used = new Set(this.room.players.filter((p) => p.bot).map((p) => p.name));
    const name = BOT_NAMES.find((n) => !used.has(n)) || "ربات";
    this.room.players.push({ name, bot: true, level: this.room.botLevel || "medium", tokens: [] });
  }

  async webSocketMessage(ws, message) { if (message === "ping") ws.send("pong"); }
  async webSocketClose(ws, code) {
    try { ws.close(code, "bye"); } catch {}
    const a = ws.deserializeAttachment() || {};
    if (a.seat !== null && a.seat !== undefined) this.lastSeen.set(a.seat, Date.now());
    this.broadcastPresenceSoon();
  }
  async webSocketError(ws) { try { ws.close(1011, "error"); } catch {} }
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------
function withCors(request, response) {
  const origin = request.headers.get("Origin");
  if (!origin || !ALLOWED_ORIGINS.includes(origin) || response.status === 101) return response;
  const r = new Response(response.body, response);
  r.headers.set("Access-Control-Allow-Origin", origin);
  r.headers.set("Vary", "Origin");
  return r;
}

async function route(request, env) {
  const url = new URL(request.url);
  const parts = url.pathname.split("/").filter(Boolean);
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: { "Access-Control-Allow-Methods": "GET, POST", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400" } });
  }
  if (parts[1] === "rooms" && parts.length === 2 && request.method === "POST") {
    for (let i = 0; i < 5; i++) {
      const code = randomCode();
      const res = await env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(`https://room/init?code=${code}`);
      if (res.status === 200) return json({ code });
    }
    return json({ error: "try-again" }, 503);
  }
  if (parts[1] === "rooms" && parts.length === 4) {
    const code = parts[2].toUpperCase();
    if (!CODE_RE.test(code)) return json({ error: "no-room" }, 404);
    return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(new Request(`https://room/${parts[3]}${url.search}`, request));
  }
  return json({ error: "not-found" }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) return withCors(request, await route(request, env));
    return env.ASSETS.fetch(request);
  },
};
