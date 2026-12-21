import * as R from "./rules.js?v=2";
import { T, LANG, digits, ICONS, langSwitchHTML, wireLangSwitch } from "./i18n.js?v=4";
import { roomSVG, itemSVG, HATCH_SVG, pawnSVG } from "./art.js?v=3";
import { sfx, soundOn, setSound } from "./sfx.js?v=1";
import { voice, joinVoice, leaveVoice, setMic } from "./voice.js?v=1";

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------
// On GitHub Pages there is no backend: talk to the Cloudflare Worker instead.
const API = /github\.io$/.test(location.hostname) ? "https://karagah.alisoltani75.workers.dev" : location.origin;
// Voice chat uses Gusheh's server, which already holds the relay keys.
const VOICE_API = "https://gusheh.alisoltani75.workers.dev";
// ?p=2 keeps a separate identity per tab (for testing several players on one computer).
const PROFILE = new URLSearchParams(location.search).get("p") || "";
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem("karagah:" + k + (PROFILE ? ":" + PROFILE : ""))); } catch { return null; } },
  set(k, v) { try { localStorage.setItem("karagah:" + k + (PROFILE ? ":" + PROFILE : ""), JSON.stringify(v)); } catch {} },
};

const ERRORS = T.err;
const errText = (e) => ERRORS[e] || T.errGeneric;
const fa = digits;
document.documentElement.lang = LANG;
document.documentElement.dir = LANG === "fa" ? "rtl" : "ltr";
document.title = T.appName;
const pname = (p) => {
  if (!p) return "؟";
  if (!p.bot) return p.name;
  const m = /([0-9۰-۹])\s*$/.exec(p.name || "");
  return m ? T.botName("۰۱۲۳۴۵۶۷۸۹".indexOf(m[1]) >= 0 ? "۰۱۲۳۴۵۶۷۸۹".indexOf(m[1]) : +m[1]) : T.bot;
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = (s, el = document) => el.querySelector(s);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const app = $("#app");
const cname = (c) => T.cards[c];
const chip = (c) => `<span class="cchip k${c[0]}">${ICONS[c]} ${esc(cname(c))}</span>`;
const pdot = (i) => `<span class="pdot" style="background:var(--p${i})"></span>`;
const askLine = (a, f = (c) => esc(cname(c))) => (a.by === S.state.you ? T.logYouAsk : T.logAsk)(who(a.by), f(a.s), f(a.r), f(a.h));
const who = (i) => (S.state && i === S.state.you ? `<b>${LANG === "fa" ? "شما" : "You"}</b>` : `${pdot(i)}<b>${esc(pname(S.state.players[i]))}</b>`);

// ---------------------------------------------------------------------------
// Network
// ---------------------------------------------------------------------------
async function api(path, opts = {}, tries = 3) {
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(API + path, { cache: "no-store", ...opts });
      return await res.json();
    } catch (e) {
      if (i >= tries - 1) return { error: "network" };
      await sleep(700 * (i + 1));
    }
  }
}
// text/plain keeps cross-origin POSTs "simple" (no extra preflight round trip on slow links).
const post = (code, body) =>
  api(`/api/rooms/${code}/action`, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ ...body, token: S.token }) });

// Live connection: WebSocket first, HTTP polling whenever it is down. Latest version wins.
const conn = { ws: null, mode: "connecting", pollTimer: 0, wsTimer: 0, retry: 0, lastMsg: 0, hb: 0, code: null };
function connect(code) {
  disconnect();
  conn.code = code; conn.retry = 0;
  openWS(); schedulePoll(0);
  conn.hb = setInterval(() => {
    const ws = conn.ws;
    if (ws && ws.readyState === 1) {
      try { ws.send("ping"); } catch {}
      if (Date.now() - conn.lastMsg > 50000) ws.close();
    }
  }, 20000);
}
function disconnect() {
  clearTimeout(conn.pollTimer); clearTimeout(conn.wsTimer); clearInterval(conn.hb);
  if (conn.ws) { const ws = conn.ws; conn.ws = null; try { ws.close(); } catch {} }
  conn.code = null;
}
function openWS() {
  clearTimeout(conn.wsTimer);
  if (!window.WebSocket || !conn.code || new URLSearchParams(location.search).has("nows")) return wsFailed();
  if (conn.ws && conn.ws.readyState <= 1) return;
  let ws;
  try { ws = new WebSocket(API.replace(/^http/, "ws") + `/api/rooms/${conn.code}/ws?token=${encodeURIComponent(S.token || "")}`); } catch { return wsFailed(); }
  conn.ws = ws;
  const openTimer = setTimeout(() => { if (ws.readyState !== 1) try { ws.close(); } catch {} }, 10000);
  ws.onopen = () => { clearTimeout(openTimer); conn.retry = 0; conn.lastMsg = Date.now(); setMode("live"); };
  ws.onmessage = (e) => {
    conn.lastMsg = Date.now();
    if (e.data === "pong") return;
    let m; try { m = JSON.parse(e.data); } catch { return; }
    if (m.type === "state") setState(m.state);
  };
  ws.onclose = () => { clearTimeout(openTimer); if (conn.ws !== ws) return; conn.ws = null; wsFailed(); };
}
function wsFailed() {
  if (!conn.code) return;
  if (conn.mode === "live") setMode("poll");
  schedulePoll(0);
  conn.wsTimer = setTimeout(openWS, Math.min(30000, 2000 * 2 ** conn.retry++));
}
function schedulePoll(ms) { clearTimeout(conn.pollTimer); conn.pollTimer = setTimeout(poll, ms); }
async function poll() {
  const code = conn.code;
  if (!code) return;
  if (conn.ws && conn.ws.readyState === 1) return schedulePoll(30000);
  const s = await api(`/api/rooms/${code}/state?token=${encodeURIComponent(S.token || "")}`, {}, 1);
  if (code !== conn.code) return;
  if (s.error === "network") setMode("offline");
  else if (s.error) { S.error = s.error; render(); return; }
  else { if (!(conn.ws && conn.ws.readyState === 1)) setMode("poll"); setState(s); }
  schedulePoll(document.hidden ? 10000 : conn.mode === "offline" ? 4000 : 3000);
}
function setMode(m) { if (conn.mode !== m) { conn.mode = m; renderNet(); } }
document.addEventListener("visibilitychange", () => { if (!document.hidden && conn.code) { schedulePoll(0); openWS(); } });
window.addEventListener("online", () => { if (conn.code) { schedulePoll(0); conn.retry = 0; openWS(); } });

// ---------------------------------------------------------------------------
// App state
// ---------------------------------------------------------------------------
const S = { code: null, token: null, state: null, error: null, watching: false, sending: false, lastMoveNo: -1, tab: "notes", clockOffset: 0, seenResult: -1 };

function setState(s) {
  if (!s || s.code !== S.code) return;
  const prev = S.state;
  if (prev && s.version < prev.version) return;
  S.state = s; S.error = null;
  if (s.now) S.clockOffset = s.now - Date.now();
  syncVoicePresence(prev, s);
  const g = s.game;
  if (g && prev && prev.game && (prev.round || 1) === (s.round || 1) && g.moveNo > prev.game.moveNo) gameEvents(prev.game, g, s);
  if (g && g.moveNo !== S.lastMoveNo) {
    const wasMine = prev && prev.game && prev.game.waiting === prev.you;
    if (g.waiting === s.you && !wasMine && S.lastMoveNo !== -1) { try { navigator.vibrate && navigator.vibrate([120, 80, 120]); } catch {} }
    S.lastMoveNo = g.moveNo;
  }
  document.title = g && !g.over && g.waiting === s.you ? T.titleTurn : T.appName;
  render();
}
const game = () => S.state && S.state.game;
const you = () => (S.state ? S.state.you : null);
const myTurn = () => { const g = game(); return !!g && !g.over && you() !== null && g.turn === you() && g.step !== "show"; };

// ---------------------------------------------------------------------------
// Routing
// ---------------------------------------------------------------------------
function route() {
  const code = location.hash.replace(/^#\/?/, "").trim().toUpperCase();
  if ((!code || code !== S.code) && (voice.on || voice.joining)) stopVoice();
  closeModal();
  if (!code) { disconnect(); S.code = null; S.state = null; return renderHome(); }
  if (code !== S.code) {
    S.code = code; S.state = null; S.error = null; S.watching = false; S.lastMoveNo = -1; S.seenResult = -1;
    S.token = store.get("t:" + code);
    app.innerHTML = `<p class="loading">…</p>`;
    connect(code);
  }
  render();
}
window.addEventListener("hashchange", route);
function roomLink(code) { return location.origin + location.pathname + "#" + code; }
function remember(code, name) {
  const list = (store.get("recent") || []).filter((r) => r.code !== code);
  list.unshift({ code, name, t: Date.now() });
  store.set("recent", list.slice(0, 20));
}
function forget(code) { store.set("recent", (store.get("recent") || []).filter((r) => r.code !== code)); }

// ---------------------------------------------------------------------------
// Modal
// ---------------------------------------------------------------------------
function openModal(html, opts = {}) {
  closeModal();
  const m = document.createElement("div");
  m.className = "modal"; m.id = "modal";
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${opts.noClose ? "" : `<button class="x" aria-label="${T.close}">✕</button>`}${html}</div>`;
  document.body.appendChild(m);
  if (!opts.noClose) {
    m.querySelector(".x").onclick = closeModal;
    m.addEventListener("click", (e) => { if (e.target === m) closeModal(); });
  }
  m.dataset.kind = opts.kind || "";
  return m.querySelector(".sheet");
}
function closeModal() { const m = $("#modal"); if (m) m.remove(); }
const modalKind = () => { const m = $("#modal"); return m ? m.dataset.kind : null; };
function showRules() { openModal(T.rulesHTML); }

// ---------------------------------------------------------------------------
// Screens: home, join, lobby
// ---------------------------------------------------------------------------
const LOGO = `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="20" cy="20" r="13" fill="none" stroke="var(--accent)" stroke-width="5"/><path d="M29.5 29.5L42 42" stroke="var(--wood)" stroke-width="7" stroke-linecap="round"/><circle cx="20" cy="20" r="5" fill="var(--gold)"/></svg>`;

// What just happened, as sound (and a note for the dice animation). Only real changes count.
const reduceMotion = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
function gameEvents(a, b, s) {
  if (b.dice && b.step === "move" && a.step === "roll") { sfx.dice(); S.rollAt = Date.now(); }
  let entered = false, walked = 0;
  b.pos.forEach((p, i) => {
    const q = a.pos[i] || {};
    if (p.room !== undefined && p.room !== q.room) entered = true;
    else if (p.cell && (!q.cell || p.cell[0] !== q.cell[0] || p.cell[1] !== q.cell[1])) walked = Math.max(walked, 3);
  });
  if (entered) setTimeout(sfx.door, 250); else if (walked) sfx.steps(walked);
  if (a.items && b.items && b.items.some((r, h) => r !== a.items[h])) setTimeout(sfx.item, 350);
  const newAcc = b.accusations.length > a.accusations.length ? b.accusations[b.accusations.length - 1] : null;
  if (b.over && !a.over && b.winner !== null) setTimeout(b.winner === s.you ? sfx.win : sfx.lose, 200);
  else if (newAcc && !newAcc.ok) setTimeout(sfx.lose, 200);
  else if (b.waiting === s.you && a.waiting !== s.you && !b.over) setTimeout(sfx.turn, 450);
}

function render() {
  if (!S.code) return;
  if (S.error) return renderError();
  const s = S.state;
  if (!s) return;
  if (s.phase === "lobby") return s.you === null ? renderJoin() : renderLobby();
  if (s.you === null && !S.watching) return renderClaim();
  renderGame();
}

function renderHome() {
  app.innerHTML = `<div class="wrap">
    ${langSwitchHTML()}
    <div class="brand">${LOGO}<h1>${T.appName}</h1><p class="muted">${T.tagline}</p></div>
    <button class="btn primary big" id="new">${T.newGame}</button>
    <div id="mygames"></div>
    <button class="btn ghost" id="rules">${T.rules}</button>
  </div>`;
  wireLangSwitch(app);
  $("#rules").onclick = showRules;
  $("#new").onclick = async (e) => {
    e.target.disabled = true; e.target.textContent = "…";
    const res = await api("/api/rooms", { method: "POST" });
    if (res.code) location.hash = res.code;
    else { e.target.disabled = false; e.target.textContent = T.newGame; alert(errText(res.error)); }
  };
  renderMyGames();
  refreshMyGames();
}

function renderMyGames() {
  const el = $("#mygames");
  if (!el) return;
  const list = store.get("recent") || [];
  if (!list.length) { el.innerHTML = ""; return; }
  const row = (r, done) => {
    const names = r.players ? r.players.map((x) => esc(typeof x === "string" ? x : pname(x))).join(LANG === "fa" ? "، " : ", ") : esc(r.name || "");
    const tag = r.gone ? `<span class="tag gone">${T.gone}</span>` : done ? `<span class="tag">${T.finished}</span>` : r.lobby ? `<span class="tag wait">${T.notStarted}</span>` : "";
    return `<div class="grow">
      <div class="ginfo"><b>${names}</b><span class="muted">${tag}<bdi class="num">${esc(r.code)}</bdi></span></div>
      ${r.gone ? "" : `<a class="btn small${done ? "" : " primary"}" href="#${esc(r.code)}">${done ? T.results : T.resume}</a>`}
      <button class="btn small rm" data-rm="${esc(r.code)}" aria-label="${T.remove}">✕</button>
    </div>`;
  };
  const open = list.filter((r) => !r.done || r.gone), done = list.filter((r) => r.done && !r.gone);
  el.innerHTML = `${open.length ? `<div class="card recent"><h3>${T.inProgress}</h3>${open.map((r) => row(r, false)).join("")}</div>` : ""}
    ${done.length ? `<div class="card recent"><h3>${T.finishedH}</h3>${done.map((r) => row(r, true)).join("")}</div>` : ""}`;
  el.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = () => {
    if (!confirm(T.removeConfirm)) return;
    forget(b.dataset.rm); renderMyGames();
  }));
}
async function refreshMyGames() {
  const list = store.get("recent") || [];
  await Promise.all(list.map(async (r) => {
    const st = await api(`/api/rooms/${r.code}/state`, {}, 1);
    if (st.error === "no-room") { r.gone = true; return; }
    if (!st.phase) return;
    r.gone = false;
    r.lobby = st.phase === "lobby";
    r.done = !!(st.game && st.game.over);
    r.players = st.players.map((p) => ({ name: p.name, bot: !!p.bot }));
  }));
  const now = store.get("recent") || [];
  store.set("recent", now.map((x) => list.find((r) => r.code === x.code) || x));
  if (!S.code) renderMyGames();
}

function renderError() {
  app.innerHTML = `<div class="wrap"><div class="card"><p>${errText(S.error)}</p></div><a class="btn primary" href="#">${T.home}</a></div>`;
}

const BOT = "🤖";
const settings = () => (S.state && S.state.settings) || { botLevel: "medium" };

function settingsHTML(host, inLobby) {
  const seg = (val, label, on, seat) => `<button class="btn${on ? " on" : ""}" data-set="botLevel" data-val="${val}"${seat !== undefined ? ` data-seat-set="${seat}"` : ""} ${host ? "" : "disabled"}>${label}</button>`;
  const levels = (cur, seat) => R.BOT_LEVELS.map((l) => seg(l, T.levels[l], cur === l, seat)).join("");
  const bots = S.state.players.map((p, i) => ({ p, i })).filter((x) => x.p.bot);
  return `<div class="settings">
    ${bots.map(({ p, i }) => `<div class="setrow"><span>${BOT} ${esc(pname(p))}</span><div class="seg">${levels(p.level, i)}</div></div>`).join("")}
    ${inLobby && S.state.players.length < R.MAX_PLAYERS ? `<div class="setrow"><span>${BOT} ${T.nextBot}</span><div class="seg">${levels(settings().botLevel)}</div></div>` : ""}
    <div class="setrow"><span>${T.language}</span>${langSwitchHTML()}</div>
  </div>`;
}
function wireSettings(root) {
  wireLangSwitch(root);
  root.querySelectorAll("[data-set]").forEach((b) => (b.onclick = async () => {
    const seat = b.dataset.seatSet;
    const group = `[data-set]` + (seat !== undefined ? `[data-seat-set="${seat}"]` : ":not([data-seat-set])");
    root.querySelectorAll(group).forEach((x) => x.classList.toggle("on", x === b));
    const body = { type: "settings", botLevel: b.dataset.val };
    if (seat !== undefined) body.seat = +seat;
    const res = await post(S.code, body);
    if (res.error) alert(errText(res.error)); else setState(res.state);
  }));
}
function playersList(s, canRemoveBots) {
  return `<ul class="players">${s.players.map((p, i) => `<li>${pdot(i)}${p.bot ? `<span aria-hidden="true">${BOT}</span>` : `<span class="dot ${p.online ? "online" : "offline"}"></span>`}
    <b>${esc(pname(p))}</b>${p.bot ? `<span class="muted">(${T.levels[p.level || "medium"]})</span>` : ""}${i === s.you ? `<span class="muted">${T.you}</span>` : ""}${p.voice ? `<span>🎤</span>` : ""}
    ${p.bot && canRemoveBots ? `<button class="btn small rm" style="margin-inline-start:auto" data-rmbot="${i}" aria-label="${T.remove}">✕</button>` : ""}</li>`).join("")}</ul>`;
}

function renderJoin() {
  const s = S.state;
  const full = s.players.length >= R.MAX_PLAYERS;
  if ($("#name") && !full) { const pl = $("#plist"); if (pl) pl.innerHTML = s.players.length ? playersList(s) : ""; return; }
  app.innerHTML = `<div class="wrap">
    ${langSwitchHTML()}
    <div class="brand">${LOGO}<h1>${T.appName}</h1></div>
    <div class="card">
      ${full ? `<p>${ERRORS.full}</p>` : `
      <input type="text" id="name" maxlength="20" autocomplete="nickname" value="${esc(store.get("name") || "")}" placeholder="${T.yourName}" aria-label="${T.yourName}">
      <button class="btn primary big" id="join">${T.enter}</button>
      <p class="muted" id="err"></p>`}
    </div>
    <div class="card" id="plist">${s.players.length ? playersList(s) : ""}</div>
    <button class="btn ghost" id="rules">${T.rules}</button>
  </div>`;
  wireLangSwitch(app);
  $("#rules").onclick = showRules;
  if (full) return;
  const go = async () => {
    const name = $("#name").value.trim();
    if (!name) { $("#err").textContent = ERRORS.name; return; }
    $("#join").disabled = true;
    const res = await post(S.code, { type: "join", name });
    if (res.token) {
      S.token = res.token;
      store.set("t:" + S.code, res.token); store.set("name", name); remember(S.code, name);
      connect(S.code); setState(res.state);
    } else { $("#join").disabled = false; $("#err").textContent = errText(res.error); }
  };
  $("#join").onclick = go;
  $("#name").onkeydown = (e) => { if (e.key === "Enter") go(); };
}

function renderClaim() {
  const s = S.state;
  app.innerHTML = `<div class="wrap">
    <div class="brand">${LOGO}<h1>${T.appName}</h1></div>
    <div class="card"><h3>${T.whoAreYou}</h3>
      ${s.players.map((p, i) => p.bot ? "" : `<button class="btn" data-seat="${i}">${pdot(i)} ${esc(p.name)}</button>`).join("")}
    </div>
    <button class="btn ghost" id="watch">${T.watchOnly}</button>
  </div>`;
  app.querySelectorAll("[data-seat]").forEach((b) => (b.onclick = async () => {
    const seat = +b.dataset.seat;
    if (!confirm(T.areYou(s.players[seat].name))) return;
    const res = await post(S.code, { type: "claim", seat });
    if (res.token) {
      S.token = res.token; store.set("t:" + S.code, res.token); remember(S.code, s.players[seat].name);
      connect(S.code); setState(res.state);
    } else alert(errText(res.error));
  }));
  $("#watch").onclick = () => { S.watching = true; render(); };
}

function shareButtons(code) {
  const link = roomLink(code);
  return `<div class="link">${esc(link)}</div>
    <div class="share">
      <a class="btn" style="background:#d7f0dc" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(T.shareText(link))}">${T.whatsapp}</a>
      <a class="btn" style="background:#d6eaf7" target="_blank" rel="noopener" href="https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(T.shareShort)}">${T.telegram}</a>
      <button class="btn" data-copy="${esc(link)}">${T.copy}</button>
      ${navigator.share ? `<button class="btn" data-share="1">${T.share}</button>` : ""}
    </div>`;
}
function wireShare(root, code) {
  root.querySelectorAll("[data-copy]").forEach((b) => (b.onclick = () => copyText(b.dataset.copy, b)));
  root.querySelectorAll("[data-share]").forEach((b) => (b.onclick = () => navigator.share({ title: T.appName, text: T.shareShort, url: roomLink(code) }).catch(() => {})));
}
function copyText(text, btn) {
  const done = (ok) => { if (btn) { const t = btn.textContent; btn.textContent = ok ? "✓" : "✗"; setTimeout(() => (btn.textContent = t), 1800); } };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(() => done(true), () => fallback());
  else fallback();
  function fallback() {
    const ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.top = "-1000px";
    document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch {}
    ta.remove(); done(ok);
  }
}
function showShare() { const m = openModal(`<h2>${T.gameLink}</h2>${shareButtons(S.code)}`); wireShare(m, S.code); }
function showSettings() { const m = openModal(`<h2>${T.settings}</h2>${settingsHTML(you() === 0, false)}`); wireSettings(m); }

function renderLobby() {
  const s = S.state;
  const host = s.you === 0, n = s.players.length, FILL = 4;
  app.innerHTML = `<div class="wrap">
    <div class="lobbyhead"><a href="#" class="home" aria-label="${T.home}">${LOGO}</a><h2>${T.invite}</h2>
      <button class="btn vbtn" id="voiceBtn" aria-label="${T.mic}">🎤</button></div>
    <div class="card">${shareButtons(s.code)}</div>
    <div class="card"><h3>${T.players} ${fa(n)}/${fa(R.MAX_PLAYERS)}</h3>${playersList(s, host)}
      ${host && n < R.MAX_PLAYERS ? `<button class="btn" id="addBot" style="margin-top:8px">+ ${BOT} ${T.bot}</button>` : ""}</div>
    <div class="card">${settingsHTML(host, true)}</div>
    ${host
      ? (n < FILL
          ? `<button class="btn primary big" id="startFill">${T.start} (+${fa(FILL - n)} ${BOT})</button>
             ${n >= R.MIN_PLAYERS ? `<button class="btn ghost" id="start">${T.startNoBots}</button>` : ""}`
          : `<button class="btn primary big" id="start">${T.start}</button>`)
      : `<div class="card"><p class="muted">${T.waitingStart(esc(s.players[0].name))}</p></div>`}
    <div class="row"><button class="btn ghost" id="rules">${T.rules}</button><button class="btn ghost" id="leave">${T.leave}</button></div>
  </div>`;
  wireShare(app, s.code);
  $("#rules").onclick = showRules;
  const act = (btn, body) => btn && (btn.onclick = async () => {
    btn.disabled = true;
    const res = await post(S.code, body);
    if (res.error) { alert(errText(res.error)); btn.disabled = false; } else setState(res.state);
  });
  wireSettings(app);
  $("#voiceBtn").onclick = voiceTap;
  renderVoice();
  act($("#start"), { type: "start" });
  act($("#startFill"), { type: "start", fill: true });
  act($("#addBot"), { type: "addBot" });
  app.querySelectorAll("[data-rmbot]").forEach((b) => act(b, { type: "removeBot", seat: +b.dataset.rmbot }));
  $("#leave").onclick = async () => {
    if (!confirm(T.leaveConfirm)) return;
    const res = await post(S.code, { type: "leave" });
    if (!res.error) { store.set("t:" + S.code, null); S.token = null; connect(S.code); setState(res.state); }
  };
}

// ---------------------------------------------------------------------------
// Game screen
// ---------------------------------------------------------------------------

function renderGame() {
  if (!$("#board")) {
    app.innerHTML = `<div class="game">
      <div class="top">
        <div class="turnrow">
          <div id="turn" class="turn"></div>
          <button class="btn vbtn" id="voiceBtn" aria-label="${T.mic}">🎤</button>
          <button class="btn menu" id="menuBtn" aria-label="${T.menu}">☰</button>
        </div>
        <div id="chips" class="chips"></div>
      </div>
      <div class="boardwrap"><div id="board" class="board" dir="ltr" aria-label="${T.appName}"></div></div>
      <div class="side">
        <div id="msg" class="msg"></div>
        <div id="actions" class="actions"></div>
        <div id="over"></div>
        <div class="tabs" role="tablist">
          <button class="btn tab" data-tab="notes">📝 ${T.notes}</button>
          <button class="btn tab" data-tab="cards">🃏 ${T.myCards}</button>
          <button class="btn tab" data-tab="log">📜 ${T.log}</button>
        </div>
        <div id="panel" class="panel"></div>
        <div class="net" id="net"></div>
      </div>
    </div>`;
    buildBoard();
    $("#voiceBtn").onclick = voiceTap;
    $("#menuBtn").onclick = () => {
      const m = openModal(`<div class="net" id="menuNet"></div>
        <button class="btn" id="mRules">${T.rules}</button>
        <button class="btn" id="mShare">${T.gameLink}</button>
        <button class="btn" id="mSet">${T.settings}</button>
        <button class="btn" id="mSound">${soundOn() ? "🔊" : "🔇"} ${T.sounds}: ${soundOn() ? T.on : T.off}</button>
        <a class="btn" href="#" id="mHome">${T.home}</a>`);
      m.querySelector("#menuNet").innerHTML = $("#net").innerHTML;
      m.querySelector("#mRules").onclick = showRules;
      m.querySelector("#mShare").onclick = showShare;
      m.querySelector("#mSet").onclick = showSettings;
      m.querySelector("#mSound").onclick = (e) => { setSound(!soundOn()); e.currentTarget.textContent = `${soundOn() ? "🔊" : "🔇"} ${T.sounds}: ${soundOn() ? T.on : T.off}`; sfx.turn(); };
      m.querySelector("#mHome").onclick = closeModal;
    };
    app.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => { S.tab = b.dataset.tab; renderPanel(); }));
  }
  app.querySelector(".game").classList.toggle("ended", !!game().over);
  renderTurn(); renderChips(); renderBoard(); renderMsg(); renderActions(); renderOver(); renderPanel(); renderNet();
  renderVoice();
  maybeShowCardPicker();
  maybeShowResult();
}

// The house: courtyard squares, rooms drawn as pictures, doors, start squares, pawns and
// the hiding-place tokens.
let cellEls = null, roomEls = null;
const HATCH_CORNER = { 0: "tl", 2: "tr", 6: "bl", 8: "br" };
function buildBoard() {
  const board = $("#board");
  cellEls = new Map(); roomEls = [];
  const frag = document.createDocumentFragment();
  for (let r = 0; r < R.SIZE; r++) for (let c = 0; c < R.SIZE; c++) {
    if (!R.walkable(r, c)) continue;
    const d = document.createElement("div");
    d.className = "cell" + ((r + c) % 2 ? " alt" : "");
    d.style.gridArea = `${r + 1} / ${c + 1}`;
    d.dataset.r = r; d.dataset.c = c;
    // A door: mark the side facing its room.
    R.DOORS.forEach((ds, room) => {
      if (!ds.some(([dr, dc]) => dr === r && dc === c)) return;
      for (const [dr, dc, side] of [[-1, 0, "t"], [1, 0, "b"], [0, -1, "l"], [0, 1, "r"]]) if (R.roomAt(r + dr, c + dc) === room) d.classList.add("door", "d" + side);
    });
    cellEls.set(R.cellKey(r, c), d);
    frag.appendChild(d);
  }
  R.ROOM_RECTS.forEach(([t, l, b, rr], i) => {
    const d = document.createElement("div");
    d.className = `room rm${i}`;
    d.style.gridArea = `${t + 1} / ${l + 1} / ${b + 2} / ${rr + 2}`;
    d.dataset.room = i;
    // Openings in the picture's wall where the doors are.
    const doors = R.DOORS[i].map(([r, c]) => (r === t - 1 ? [c - l, 0, "t"] : r === b + 1 ? [c - l, b - t, "b"] : c === l - 1 ? [0, r - t, "l"] : [rr - l, r - t, "r"]));
    d.innerHTML = roomSVG(i, [rr - l + 1, b - t + 1], doors, "art") +
      (R.TUNNELS[i] !== undefined ? `<span class="tun ${HATCH_CORNER[i]}" title="${esc(T.tunnel(cname("r" + R.TUNNELS[i])))}">${HATCH_SVG}</span>` : "") +
      `<span class="pawns"></span><span class="rname">${esc(cname("r" + i))}</span>`;
    roomEls.push(d);
    frag.appendChild(d);
  });
  board.appendChild(frag);
  board.addEventListener("click", (e) => {
    const g = game();
    if (!myTurn() || g.step !== "move" || S.sending) return;
    const room = e.target.closest(".room.reach");
    if (room) return act({ type: "move", to: { room: +room.dataset.room } });
    const cell = e.target.closest(".cell.reach");
    if (cell) return act({ type: "move", to: { cell: [+cell.dataset.r, +cell.dataset.c] } });
  });
}

function renderBoard() {
  const g = game();
  // Remember where every pawn and token was, so they can glide to where they are now.
  const before = new Map();
  if (!reduceMotion()) $("#board").querySelectorAll("[data-fk]").forEach((el) => before.set(el.dataset.fk, el.getBoundingClientRect()));
  for (const el of cellEls.values()) { el.classList.remove("reach", "start"); el.style.removeProperty("--sc"); el.innerHTML = ""; }
  roomEls.forEach((el) => { el.classList.remove("reach", "here"); el.querySelector(".pawns").innerHTML = ""; });
  // Each player's own start square, in their colour.
  R.START_CELLS.slice(0, g.n).forEach(([r, c], i) => {
    const el = cellEls.get(R.cellKey(r, c));
    if (el) { el.classList.add("start"); el.style.setProperty("--sc", `var(--p${i})`); }
  });
  // Hiding-place tokens first, then pawns on top.
  (g.items || []).forEach((room, h) => {
    if (roomEls[room]) roomEls[room].querySelector(".pawns").insertAdjacentHTML("beforeend", `<span class="itok" data-fk="h${h}" title="${esc(cname("h" + h))}">${itemSVG("h" + h, "")}</span>`);
  });
  const pawn = (i) => `<span class="pawn${i === g.turn && !g.over ? " now" : ""}${g.out[i] ? " out" : ""}${i === you() ? " me" : ""}" data-fk="p${i}" title="${esc(pname(S.state.players[i]))}">${pawnSVG(`var(--p${i})`)}</span>`;
  g.pos.forEach((p, i) => {
    if (p.room !== undefined) roomEls[p.room].querySelector(".pawns").insertAdjacentHTML("beforeend", pawn(i));
    else { const el = cellEls.get(R.cellKey(p.cell[0], p.cell[1])); if (el) el.insertAdjacentHTML("beforeend", pawn(i)); }
  });
  if (you() !== null && g.pos[you()] && g.pos[you()].room !== undefined) roomEls[g.pos[you()].room].classList.add("here");
  if (myTurn() && g.step === "move" && g.dice) {
    const reach = R.reachable(g.pos[you()], g.dice[0] + g.dice[1]);
    for (const k of reach.cells.keys()) { const el = cellEls.get(k); if (el) el.classList.add("reach"); }
    for (const r of reach.rooms) roomEls[r].classList.add("reach");
  }
  for (const [k, r0] of before) {
    const el = $("#board").querySelector(`[data-fk="${k}"]`);
    if (!el) continue;
    const r1 = el.getBoundingClientRect();
    const dx = r0.left - r1.left, dy = r0.top - r1.top, dist = Math.hypot(dx, dy);
    if (dist < 2) continue;
    el.animate([{ transform: `translate(${dx}px, ${dy}px)`, zIndex: 5 }, { transform: "translate(0, 0)", zIndex: 5 }],
      { duration: Math.min(800, 280 + dist * 1.6), easing: "cubic-bezier(.25,.8,.25,1)" });
  }
}

function renderTurn() {
  const g = game(), s = S.state, el = $("#turn");
  if (g.over) { el.className = "turn"; el.innerHTML = g.winner !== null ? (g.winner === s.you ? T.youWon : T.wonTitle(esc(pname(s.players[g.winner])))) : T.nobodyWon; return; }
  const mine = g.turn === s.you;
  el.className = "turn" + (mine ? " mine" : "");
  el.style.setProperty("--pc", `var(--p${g.turn})`);
  el.innerHTML = `<span class="sw"></span><span>${mine ? T.yourTurn : T.turnOf(esc(pname(s.players[g.turn])))}${s.players[g.turn].online ? "" : ` <small>(${T.offline})</small>`}</span>${g.dice ? diceHTML(g.dice) : ""}`;
  // Just rolled: tumble through a few faces, then land on the real ones.
  // (The banner can be redrawn mid-roll by a second update, so the roll keeps its own clock.)
  clearInterval(diceSpin);
  const until = (S.rollAt || 0) + 600;
  if (g.dice && Date.now() < until && !reduceMotion()) {
    const dice = el.querySelector(".dice"), final = g.dice;
    dice.classList.add("rolling");
    const step = () => {
      if (!dice.isConnected) return clearInterval(diceSpin);
      if (Date.now() >= until) { clearInterval(diceSpin); dice.innerHTML = die(final[0]) + die(final[1]); dice.classList.replace("rolling", "land"); return; }
      dice.innerHTML = die(1 + Math.floor(Math.random() * 6)) + die(1 + Math.floor(Math.random() * 6));
    };
    step(); diceSpin = setInterval(step, 70);
  }
}
let diceSpin = 0;
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const die = (n) => `<span class="die" aria-label="${n}">${Array.from({ length: 9 }, (_, i) => `<i${PIPS[n].includes(i) ? ' class="on"' : ""}></i>`).join("")}</span>`;
const diceHTML = (d) => `<span class="dice">${die(d[0])}${die(d[1])}</span>`;

function renderChips() {
  const g = game(), s = S.state;
  const el = $("#chips");
  el.style.setProperty("--np", s.players.length);
  el.innerHTML = s.players.map((p, i) => `<div class="chip${i === g.turn && !g.over ? " active" : ""}${g.out[i] ? " isout" : ""}" data-seat="${i}">
    ${pdot(i)}<span class="nm">${p.bot ? BOT : ""}${esc(pname(p))}</span><span class="cc">${g.out[i] ? T.outTag : "🃏" + fa(g.handCounts[i])}</span>${p.voice ? "🎤" : ""}</div>`).join("");
}

function renderMsg() {
  const g = game(), s = S.state, el = $("#msg");
  const p = (i) => esc(pname(s.players[i]));
  let html = "";
  if (g.over) html = "";
  else if (g.step === "show") html = g.ask.shower === s.you ? T.showTitle : T.waitingShow(p(g.ask.shower));
  else if (g.step === "after" && g.ask) {
    const a = g.ask;
    if (a.shower === null) html = `${askLine(a)} — ${T.logNobody}`;
    else if (a.by === s.you) html = T.logShowedYou(who(a.shower), `${ICONS[a.card]} ${esc(cname(a.card))}`);
    else if (a.shower === s.you) html = T.logYouShowed(who(a.by), `${ICONS[a.card]} ${esc(cname(a.card))}`);
    else html = `${askLine(a)} · ${T.logShowed(who(a.shower), who(a.by))}`;
  } else if (myTurn()) {
    if (g.step === "roll") html = T.rollFirst;
    else if (g.step === "move") html = T.pickSpot(g.dice[0] + g.dice[1]);
    else if (g.step === "ask") html = T.inRoomAsk(esc(cname("r" + g.pos[s.you].room)));
  } else if (s.you === null) html = T.watching;
  else html = T.waitingFor(p(g.turn));
  if (s.you !== null && g.out[s.you] && !g.over) html = `<span class="bad">${T.youAreOut}</span> ${[g.answer.s, g.answer.r, g.answer.h].map(chip).join(" ")}`;
  el.innerHTML = html;
  el.className = "msg" + (g.step === "after" && g.ask && g.ask.by === s.you && g.ask.card ? " ok" : "");
}

function renderActions() {
  const g = game(), s = S.state, el = $("#actions");
  const b = (id, label, cls = "") => `<button class="btn ${cls}" data-act="${id}"${S.sending ? " disabled" : ""}>${label}</button>`;
  let html = "";
  if (myTurn()) {
    const here = g.pos[s.you].room;
    if (g.step === "roll") {
      html += b("roll", T.roll, "primary");
      if (here !== undefined && R.TUNNELS[here] !== undefined) html += b("tunnel", `${HATCH_SVG} ${T.tunnel(esc(cname("r" + R.TUNNELS[here])))}`);
      html += b("accuse", T.accuse, "warn");
    } else if (g.step === "ask") {
      html += b("ask", T.ask, "primary") + b("accuse", T.accuse, "warn") + b("end", T.skipAsk, "ghost");
    } else if (g.step === "after") {
      html += b("end", T.endTurn, "primary") + b("accuse", T.accuse, "warn");
    }
  } else if (g.step === "show" && g.ask.shower === s.you) {
    html += b("pick", T.showTitle, "primary");
  }
  el.innerHTML = html;
  el.hidden = !html;
  el.querySelectorAll("[data-act]").forEach((x) => (x.onclick = () => {
    const k = x.dataset.act;
    if (k === "roll" || k === "tunnel" || k === "end") act({ type: k });
    else if (k === "ask") openAsk();
    else if (k === "accuse") openAccuse();
    else if (k === "pick") maybeShowCardPicker(true);
  }));
}

async function act(body) {
  if (S.sending) return;
  S.sending = true; renderActions();
  const res = await post(S.code, { ...body, moveNo: game().moveNo });
  S.sending = false;
  if (res.state) setState(res.state); else renderActions();
  if (res.error && res.error !== "stale") toast(errText(res.error));
  return res;
}

// Pick cards: one of each kind needed (ask: who + inside what; accuse: all three).
function pickerHTML(kinds, fixedRoom) {
  const marks = notesFor();
  const row = (k, count) => `<div class="pick"><h4>${T.kinds[k]}</h4><div class="opts">${Array.from({ length: count }, (_, i) => {
    const c = k + i, m = marks[c];
    return `<button class="opt k${k}${m === "x" || m === "mine" ? " crossed" : ""}" data-k="${k}" data-c="${c}"><span class="oi">${ICONS[c]}</span><span>${esc(cname(c))}</span></button>`;
  }).join("")}</div></div>`;
  return `${kinds.includes("s") ? row("s", R.SUSPECTS) : ""}
    ${fixedRoom !== undefined ? `<div class="pick"><h4>${T.kinds.r}</h4><div class="opts">${chip("r" + fixedRoom)}</div></div>` : kinds.includes("r") ? row("r", R.ROOMS) : ""}
    ${kinds.includes("h") ? row("h", R.HIDES) : ""}`;
}
function wirePicker(m, kinds, onDone) {
  const sel = {};
  const btn = m.querySelector("#send");
  m.querySelectorAll(".opt").forEach((o) => (o.onclick = () => {
    sel[o.dataset.k] = o.dataset.c;
    m.querySelectorAll(`.opt[data-k="${o.dataset.k}"]`).forEach((x) => x.classList.toggle("on", x === o));
    btn.disabled = !kinds.every((k) => sel[k]);
  }));
  btn.onclick = () => onDone(sel);
}
function openAsk() {
  const g = game(), room = g.pos[you()].room;
  const m = openModal(`<h2>${T.askTitle(esc(cname("r" + room)))}</h2><p class="muted">${T.askHelp}</p>${pickerHTML(["s", "h"], room)}
    <button class="btn primary big" id="send" disabled>${T.send}</button>`, { kind: "ask" });
  wirePicker(m, ["s", "h"], async (sel) => { closeModal(); await act({ type: "ask", s: sel.s, h: sel.h }); });
}
function openAccuse() {
  const m = openModal(`<h2>${T.accuseTitle}</h2><p class="muted">${T.accuseHelp}</p>${pickerHTML(["s", "r", "h"])}
    <button class="btn warn big" id="send" disabled>${T.send}</button>`, { kind: "accuse" });
  wirePicker(m, ["s", "r", "h"], async (sel) => {
    if (!confirm(T.accuseConfirm)) return;
    closeModal(); await act({ type: "accuse", s: sel.s, r: sel.r, h: sel.h });
  });
}

// Someone asked and I hold one or more of their cards: choose one to show (privately).
let pickerFor = -1;
function maybeShowCardPicker(force) {
  const g = game(), s = S.state;
  const mine = g && g.step === "show" && g.ask && g.ask.shower === s.you && g.ask.mustShow;
  if (!mine) { if (modalKind() === "show") closeModal(); return; }
  if (!force && (pickerFor === g.moveNo || modalKind() === "show")) return updateShowTimer();
  pickerFor = g.moveNo;
  const a = g.ask;
  const m = openModal(`<h2>${T.showTitle}</h2><p>${T.showHelp(who(a.by))}</p>
    <div class="asked">${[a.s, a.r, a.h].map(chip).join("")}</div>
    <div class="opts big">${a.mustShow.map((c) => `<button class="opt k${c[0]}" data-c="${c}"><span class="oi">${ICONS[c]}</span><span>${esc(cname(c))}</span></button>`).join("")}</div>
    <div class="timer"><i id="showBar"></i></div>`, { kind: "show" });
  m.querySelectorAll(".opt").forEach((o) => (o.onclick = async () => { closeModal(); await act({ type: "show", card: o.dataset.c }); }));
  updateShowTimer();
}
let showTick = 0;
function updateShowTimer() {
  clearInterval(showTick);
  const tick = () => {
    const bar = $("#showBar"), g = game();
    if (!bar || !g) return clearInterval(showTick);
    const left = Math.max(0, g.stepAt + R.SHOW_TIMEOUT_MS - (Date.now() + S.clockOffset));
    bar.style.width = (100 * left) / R.SHOW_TIMEOUT_MS + "%";
  };
  tick(); showTick = setInterval(tick, 500);
}

// After my question: show what I learned in a big card, once.
function maybeShowResult() {
  const g = game(), s = S.state;
  if (!g || g.step !== "after" || !g.ask || g.ask.by !== s.you || S.seenResult === g.moveNo) return;
  S.seenResult = g.moveNo;
  const a = g.ask;
  if (a.shower === null) { toast(T.nobodyShowed); return; }
  sfx.reveal();
  openModal(`<div class="reveal"><p>${T.shownYou(who(a.shower))}</p><div class="bigcard k${a.card[0]}"><span>${ICONS[a.card]}</span><b>${esc(cname(a.card))}</b></div>
    <button class="btn primary" id="okr">✓</button></div>`, { kind: "result" });
  $("#okr").onclick = closeModal;
}

function renderOver() {
  const g = game(), s = S.state, el = $("#over");
  if (!g.over) { el.innerHTML = ""; return; }
  el.innerHTML = `<div class="card over">
    <h2>${g.winner !== null ? (g.winner === s.you ? T.youWon : T.wonTitle(esc(pname(s.players[g.winner])))) : T.nobodyWon}</h2>
    <p>${T.answerWas}</p><div class="asked">${[g.answer.s, g.answer.r, g.answer.h].map(chip).join("")}</div>
    ${s.you === 0 ? `<button class="btn primary big" id="again">${T.again}</button>` : ""}
    <a class="btn ghost" href="#">${T.home}</a></div>`;
  const again = $("#again");
  if (again) again.onclick = async () => {
    again.disabled = true;
    const res = await post(S.code, { type: "rematch" });
    if (res.state) setState(res.state); else again.disabled = false;
  };
}

// ---------------------------------------------------------------------------
// Notes sheet, my cards, event log
// ---------------------------------------------------------------------------
const notesKey = () => `notes:${S.code}:${S.state.round || 1}`;
// Marks: "" | "x" (not it) | "q" (maybe) | "v" (it!) — plus automatic "mine" and "seen".
function notesFor() {
  const g = game(), s = S.state;
  const manual = store.get(notesKey()) || {};
  const out = {};
  for (const c of R.CARDS) out[c] = manual[c] || "";
  if (!g || s.you === null) return out;
  for (const c of g.hand) out[c] = "mine";
  for (const a of g.asks) if (a.by === s.you && a.card && out[a.card] !== "mine") out[a.card] = "x";
  return out;
}
function seenFrom(card) {
  const g = game(), s = S.state;
  const a = g.asks.find((x) => x.by === s.you && x.card === card);
  return a ? a.shower : null;
}
function renderPanel() {
  const g = game(), s = S.state, el = $("#panel");
  app.querySelectorAll("[data-tab]").forEach((b) => b.classList.toggle("on", b.dataset.tab === S.tab));
  if (S.tab === "cards") {
    el.innerHTML = s.you === null ? `<p class="muted">${T.watching}</p>` : `<div class="hand">${g.hand.map((c) => `<div class="bigcard k${c[0]}"><span>${ICONS[c]}</span><b>${esc(cname(c))}</b></div>`).join("")}</div>`;
    return;
  }
  if (S.tab === "log") {
    const items = [];
    g.asks.forEach((a, i) => {
      let res;
      if (a.shower === null) res = T.logNobody;
      else if (a.card && a.by === s.you) res = T.logShowedYou(who(a.shower), esc(cname(a.card)));
      else if (a.card && a.shower === s.you) res = T.logYouShowed(who(a.by), esc(cname(a.card)));
      else res = T.logShowed(who(a.shower), who(a.by));
      items.push({ at: i, html: `${askLine(a)}<br><small>↳ ${res}</small>` });
    });
    g.accusations.filter((a) => !a.ok).forEach((a) => items.push({ at: (a.at ?? 999) - 0.5, html: `⚖️ ${T.logAccuseWrong(who(a.by))}` }));
    items.sort((x, y) => y.at - x.at);
    el.innerHTML = items.length ? `<ol class="log">${items.map((x) => `<li>${x.html}</li>`).join("")}</ol>` : `<p class="muted">—</p>`;
    return;
  }
  // Notes
  const marks = notesFor();
  const sym = { "": "", x: "✗", q: "؟", v: "✓", mine: T.mine };
  const row = (c) => {
    const m = marks[c], from = m === "x" ? seenFrom(c) : null;
    const auto = m === "mine" || from !== null;
    return `<button class="nrow m-${m || "none"}${auto ? " auto" : ""}" data-note="${c}"${auto ? " disabled" : ""}>
      <span class="ni">${ICONS[c]}</span><span class="nn">${esc(cname(c))}</span>
      <span class="nm">${from !== null ? pdot(from) : ""}${sym[m] || ""}</span></button>`;
  };
  el.innerHTML = s.you === null ? `<p class="muted">${T.watching}</p>` : `<p class="muted small">${T.notesHelp}</p><div class="notes">${["s", "r", "h"].map((k) => `<div class="ncol"><h4>${T.kinds[k]}</h4>${R.CARDS.filter((c) => c[0] === k).map(row).join("")}</div>`).join("")}</div>`;
  el.querySelectorAll("[data-note]").forEach((b) => (b.onclick = () => {
    const all = store.get(notesKey()) || {};
    const order = ["", "x", "q", "v"];
    all[b.dataset.note] = order[(order.indexOf(all[b.dataset.note] || "") + 1) % order.length];
    store.set(notesKey(), all);
    renderPanel();
  }));
}

function renderNet() {
  const el = $("#net");
  if (!el) return;
  const live = conn.mode === "live" || conn.mode === "poll";
  el.innerHTML = `<span><span class="dot ${live ? "online" : "offline"}"></span> ${live ? T.connected : T.reconnecting}</span><bdi class="num">${esc(S.code || "")}</bdi>`;
  const mb = $("#menuBtn");
  if (mb) mb.classList.toggle("offline", !live);
}

// ---------------------------------------------------------------------------
// Voice chat (same as Gusheh)
// ---------------------------------------------------------------------------
voice.onchange = () => renderVoice();
voice.onevent = (e) => {
  if (e === "auto-off") { toast(T.micOff); syncMyVoice(); }
  if (e === "muted-talk") toast(T.mutedTalk);
};
async function voiceTap() {
  const s = S.state;
  if (!s || s.you === null || voice.joining) return;
  if (!voice.on) {
    const ok = await joinVoice(VOICE_API, S.code, s.you, s.players[s.you].name);
    if (!ok) { if (voice.error === "mic") alert(T.micHelp); return; }
  } else setMic(!voice.mic);
  syncMyVoice();
}
function stopVoice() {
  const code = S.code, wasOn = voice.mic;
  leaveVoice();
  if (code && S.token && wasOn) post(code, { type: "voice", on: false });
}
let voiceSyncAt = 0;
function syncMyVoice() {
  if (!S.code || !S.token) return;
  voiceSyncAt = Date.now();
  post(S.code, { type: "voice", on: voice.mic }).then((r) => r.state && setState(r.state));
}
function syncVoicePresence(prev, s) {
  if (s.you === null || !s.players[s.you]) return;
  const mine = !!s.players[s.you].voice;
  if (Date.now() - voiceSyncAt > 5000 && !voice.joining && mine !== voice.mic) syncMyVoice();
  if (prev && !voice.mic) s.players.forEach((p, i) => { if (i !== s.you && p.voice && !(prev.players[i] && prev.players[i].voice)) toast(`🎤 ${esc(pname(p))}`); });
}
function renderVoice() {
  const b = $("#voiceBtn");
  if (!b || !S.state) return;
  const s = S.state;
  const others = s.players.some((p, i) => i !== s.you && p.voice);
  b.className = "btn vbtn" + (voice.mic ? " live" : " off") + (!voice.mic && others ? " invite" : "") + (voice.joining ? " joining" : "");
  b.textContent = voice.joining ? "…" : voice.mic ? "🎤" : "🔇";
  b.setAttribute("aria-pressed", voice.mic ? "true" : "false");
  b.style.display = s.you === null ? "none" : "";
  app.querySelectorAll(".chip[data-seat]").forEach((c) => c.classList.toggle("talking", voice.speaking.has(+c.dataset.seat)));
}

let toastTimer = 0;
function toast(html) {
  let t = $("#toast");
  if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
  t.innerHTML = html; t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 3000);
}

route();
