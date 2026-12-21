// Interface text in Persian and English. The choice is kept on this device.

const KEY = "karagah:lang";
export const LANG = (() => { try { return localStorage.getItem(KEY) === "en" ? "en" : "fa"; } catch { return "fa"; } })();
export function setLang(l) { try { localStorage.setItem(KEY, l); } catch {} location.reload(); }
export const digits = (n) => (LANG === "fa" ? String(n).replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]) : String(n));

// Pictures for the cards (the same in both languages).
import { itemSVG, roomSVG, personSVG } from "./art.js?v=3";
export const ICONS = {
  r0: "🪜", r1: "🏛️", r2: "📚", r3: "🪞", r4: "⛲", r5: "🍊", r6: "🍳", r7: "🚪", r8: "🕯️",
};
for (let i = 0; i < 6; i++) { ICONS["s" + i] = personSVG("s" + i, "ico pico"); ICONS["h" + i] = itemSVG("h" + i); }
for (let i = 0; i < 9; i++) ICONS["r" + i] = roomSVG(i, i === 4 ? [3, 3] : [5, 5], [], "ico rico" + (i === 4 ? " round" : ""));

const fa = {
  appName: "کارآگاه",
  tagline: "گردنبند فیروزهٔ مادربزرگ گم شده! چه کسی برداشته، در کدام اتاق و داخل چه چیزی پنهانش کرده؟",
  cards: {
    s0: "عمو بهرام", s1: "خاله شیرین", s2: "کاوه", s3: "نگار", s4: "مش‌رحیم باغبان", s5: "دکتر صدری",
    r0: "بالاخانه", r1: "شاه‌نشین", r2: "کتابخانه", r3: "آینه‌خانه", r4: "حوض‌خانه", r5: "نارنجستان", r6: "مطبخ", r7: "هشتی", r8: "سرداب",
    h0: "سماور", h1: "صندوقچه", h2: "گلدان", h3: "دیوان حافظ", h4: "لحاف کرسی", h5: "جعبهٔ خاتم",
  },
  kinds: { s: "چه کسی؟", r: "کجا؟", h: "داخل چه؟" },
  err: {
    "not-now": "الان نوبت این کار نیست",
    "too-far": "تا آنجا نمی‌رسید",
    stale: "صفحه به‌روز شد؛ دوباره بزنید",
    started: "بازی شروع شده",
    full: "بازی پر است (۶ نفر)",
    name: "اسم را بنویسید",
    "need-players": "حداقل ۲ نفر لازم است",
    "host-only": "فقط سازندهٔ بازی",
    "no-room": "این بازی پیدا نشد",
    network: "اتصال برقرار نشد؛ دوباره امتحان کنید",
  },
  errGeneric: "خطا؛ دوباره امتحان کنید",
  titleTurn: "● نوبت شماست — کارآگاه",
  newGame: "بازی جدید",
  rules: "قوانین",
  sounds: "صدای بازی", on: "روشن", off: "خاموش",
  gone: "پاک شده", finished: "تمام شد", notStarted: "شروع نشده",
  results: "نتیجه", resume: "ادامه", remove: "حذف",
  inProgress: "در جریان", finishedH: "تمام‌شده",
  removeConfirm: "از فهرست حذف شود؟",
  home: "صفحهٔ اول",
  levels: { easy: "آسان", medium: "متوسط", hard: "سخت" },
  nextBot: "ربات بعدی",
  language: "زبان",
  you: "(شما)",
  yourName: "اسم شما",
  enter: "ورود",
  whoAreYou: "شما کدامید؟",
  watchOnly: "فقط تماشا",
  areYou: (n) => `شما ${n} هستید؟`,
  shareText: (link) => `بیا با هم «کارآگاه» بازی کنیم! روی این لینک بزن و اسمت را بنویس:\n${link}`,
  shareShort: "بیا با هم «کارآگاه» بازی کنیم!",
  whatsapp: "واتساپ", telegram: "تلگرام", copy: "کپی", share: "اشتراک",
  invite: "دعوت",
  mic: "میکروفون",
  players: "بازیکن‌ها",
  bot: "ربات",
  botName: (n) => `ربات ${digits(n)}`,
  start: "شروع",
  startNoBots: "شروع بدون ربات",
  waitingStart: (n) => `منتظر شروع توسط <b>${n}</b>`,
  leave: "خروج",
  leaveConfirm: "خروج از بازی؟",
  menu: "منو",
  link: "لینک", gameLink: "لینک بازی", settings: "تنظیمات",
  micOff: "🔇 میکروفون خاموش شد",
  mutedTalk: "🔇 میکروفون شما خاموش است",
  micHelp: "میکروفون در دسترس نیست. اجازهٔ میکروفون را بدهید، یا بازی را در کروم/سافاری باز کنید (نه داخل واتساپ/تلگرام).",
  close: "بستن",
  connected: "متصل", reconnecting: "قطع؛ وصل می‌شویم…",
  // Play
  yourTurn: "نوبت شما",
  turnOf: (n) => `نوبت ${n}`,
  offline: "آفلاین",
  outTag: "بیرون",
  cardsCount: (n) => `${digits(n)} کارت`,
  roll: "🎲 تاس",
  tunnel: (room) => `راه مخفی به ${room}`,
  accuse: "⚖️ اتهام",
  endTurn: "پایان نوبت",
  skipAsk: "نپرس، پایان نوبت",
  ask: "❓ بپرس",
  rollFirst: "تاس بیندازید",
  pickSpot: (n) => `${digits(n)} قدم: خانه یا اتاقِ روشن را بزنید`,
  inRoomAsk: (room) => `در ${room} هستید: بپرسید`,
  watching: "تماشا",
  waitingFor: (n) => `منتظر ${n}…`,
  waitingShow: (n) => `منتظر ${n} تا کارتی نشان بدهد…`,
  askTitle: (room) => `پرسش در ${room}`,
  askHelp: "چه کسی و داخل چه؟ بازیکن بعدی اگر یکی از این‌ها را داشته باشد، یکی را فقط به شما نشان می‌دهد.",
  accuseTitle: "اتهام",
  accuseHelp: "هر سه را انتخاب کنید. اگر درست باشد برنده‌اید؛ اگر غلط باشد از بازی بیرون می‌روید (ولی هنوز کارت نشان می‌دهید).",
  accuseConfirm: "مطمئنید؟ اتهام غلط یعنی بیرون رفتن از بازی.",
  send: "تأیید",
  showTitle: "یک کارت نشان بدهید",
  showHelp: (n) => `${n} پرسید. یکی از کارت‌هایتان را فقط به او نشان بدهید:`,
  shownYou: (n) => `${n} به شما نشان داد:`,
  nobodyShowed: "هیچ‌کس هیچ کارتی نداشت!",
  logAsk: (who, s, r, h) => `${who} پرسید: ${s}، ${r}، ${h}`,
  logYouAsk: (who, s, r, h) => `<b>شما</b> پرسیدید: ${s}، ${r}، ${h}`,
  logShowed: (who, to) => `${who} کارتی به ${to} نشان داد`,
  logShowedYou: (who, card) => `${who} به شما نشان داد: <b>${card}</b>`,
  logYouShowed: (to, card) => `شما به ${to} نشان دادید: <b>${card}</b>`,
  logNobody: "هیچ‌کس کارتی نداشت",
  logAccuseWrong: (who) => `${who} اتهام غلط زد و بیرون رفت`,
  notes: "یادداشت", myCards: "کارت‌های من", log: "رویدادها",
  notesHelp: "روی هر خانه بزنید تا علامت بگذارید: ✗ نیست، ؟ شاید، ✓ خودش است. کارت‌هایی که دیده‌اید خودکار علامت می‌خورند.",
  mine: "من",
  wonTitle: (n) => `🏆 ${n} معما را حل کرد!`,
  youWon: "🏆 شما معما را حل کردید!",
  nobodyWon: "هیچ‌کس معما را حل نکرد",
  answerWas: "جواب:",
  youAreOut: "اتهامتان غلط بود. جواب این بود:",
  again: "یک دست دیگر",
  dice: "تاس",
  rulesHTML: `<h2>قوانین</h2>
    <p>گردنبند فیروزهٔ مادربزرگ گم شده. سه کارت در پاکت راز است: <b>چه کسی</b>، <b>کدام اتاق</b> و <b>داخل چه چیزی</b>. بقیهٔ کارت‌ها بین بازیکن‌ها پخش می‌شود.</p>
    <ol>
      <li>هر کس از خانهٔ هم‌رنگ خودش در لبهٔ صفحه شروع می‌کند.</li>
      <li>در نوبتتان تاس بیندازید و تا همان تعداد قدم در حیاط راه بروید. با رسیدن به در یک اتاق وارد می‌شوید.</li>
      <li>از چهار اتاق گوشه، راه مخفی به اتاق روبه‌رو هست.</li>
      <li>در اتاق بپرسید: یک نفر و یک جای پنهان (اتاق همان اتاقی است که در آن هستید). آن جای پنهان روی صفحه به اتاق شما می‌آید.</li>
      <li>بازیکن‌های بعدی به ترتیب نگاه می‌کنند؛ اولین کسی که یکی از آن کارت‌ها را دارد، یکی را فقط به شما نشان می‌دهد.</li>
      <li>با یادداشت، کارت‌های دیده‌شده را خط بزنید.</li>
      <li>وقتی مطمئن شدید، در نوبتتان اتهام بزنید. درست: برنده. غلط: بیرون (ولی هنوز کارت نشان می‌دهید).</li>
    </ol>`,
};

const en = {
  appName: "Karagah",
  tagline: "Grandma's turquoise necklace is missing! Who took it, in which room, and inside what did they hide it?",
  cards: {
    s0: "Uncle Bahram", s1: "Aunt Shirin", s2: "Kaveh", s3: "Negar", s4: "Mash-Rahim the gardener", s5: "Dr. Sadri",
    r0: "Upstairs room", r1: "Main hall", r2: "Library", r3: "Mirror hall", r4: "Pool room", r5: "Orangery", r6: "Kitchen", r7: "Entrance hall", r8: "Cellar",
    h0: "Samovar", h1: "Chest", h2: "Vase", h3: "Divan of Hafez", h4: "Korsi quilt", h5: "Khatam box",
  },
  kinds: { s: "Who?", r: "Where?", h: "Inside what?" },
  err: {
    "not-now": "Not the time for that",
    "too-far": "You can't reach that",
    stale: "Game updated; try again",
    started: "The game has started",
    full: "Game is full (6 players)",
    name: "Enter your name",
    "need-players": "At least 2 players needed",
    "host-only": "Game creator only",
    "no-room": "Game not found",
    network: "No connection; try again",
  },
  errGeneric: "Error; try again",
  titleTurn: "● Your turn — Karagah",
  newGame: "New game",
  rules: "Rules",
  sounds: "Game sounds", on: "on", off: "off",
  gone: "Deleted", finished: "Finished", notStarted: "Not started",
  results: "Results", resume: "Resume", remove: "Remove",
  inProgress: "In progress", finishedH: "Finished",
  removeConfirm: "Remove from the list?",
  home: "Home",
  levels: { easy: "Easy", medium: "Medium", hard: "Hard" },
  nextBot: "Next bot",
  language: "Language",
  you: "(you)",
  yourName: "Your name",
  enter: "Join",
  whoAreYou: "Which one are you?",
  watchOnly: "Just watch",
  areYou: (n) => `Are you ${n}?`,
  shareText: (link) => `Let's play Karagah together! Tap the link and enter your name:\n${link}`,
  shareShort: "Let's play Karagah together!",
  whatsapp: "WhatsApp", telegram: "Telegram", copy: "Copy", share: "Share",
  invite: "Invite",
  mic: "Microphone",
  players: "Players",
  bot: "Bot",
  botName: (n) => `Bot ${n}`,
  start: "Start",
  startNoBots: "Start without bots",
  waitingStart: (n) => `Waiting for <b>${n}</b> to start`,
  leave: "Leave",
  leaveConfirm: "Leave this game?",
  menu: "Menu",
  link: "Link", gameLink: "Game link", settings: "Settings",
  micOff: "🔇 Mic turned off",
  mutedTalk: "🔇 Your mic is off",
  micHelp: "Microphone not available. Allow microphone access, or open the game in Chrome/Safari (not inside WhatsApp/Telegram).",
  close: "Close",
  connected: "Connected", reconnecting: "Offline; reconnecting…",
  yourTurn: "Your turn",
  turnOf: (n) => `${n}'s turn`,
  offline: "offline",
  outTag: "out",
  cardsCount: (n) => `${n} cards`,
  roll: "🎲 Roll",
  tunnel: (room) => `Secret passage to ${room}`,
  accuse: "⚖️ Accuse",
  endTurn: "End turn",
  skipAsk: "Don't ask, end turn",
  ask: "❓ Ask",
  rollFirst: "Roll the dice",
  pickSpot: (n) => `${n} steps: tap a lit square or room`,
  inRoomAsk: (room) => `You're in the ${room}: ask`,
  watching: "Watching",
  waitingFor: (n) => `Waiting for ${n}…`,
  waitingShow: (n) => `Waiting for ${n} to show a card…`,
  askTitle: (room) => `Ask in the ${room}`,
  askHelp: "Who, and inside what? The next player holding one of these shows you one, privately.",
  accuseTitle: "Accuse",
  accuseHelp: "Pick all three. Right: you win. Wrong: you're out (but you still show cards).",
  accuseConfirm: "Sure? A wrong accusation puts you out of the game.",
  send: "Confirm",
  showTitle: "Show a card",
  showHelp: (n) => `${n} asked. Show them one of your cards, privately:`,
  shownYou: (n) => `${n} showed you:`,
  nobodyShowed: "Nobody had any of those cards!",
  logAsk: (who, s, r, h) => `${who} asked: ${s}, ${r}, ${h}`,
  logYouAsk: (who, s, r, h) => `<b>You</b> asked: ${s}, ${r}, ${h}`,
  logShowed: (who, to) => `${who} showed ${to} a card`,
  logShowedYou: (who, card) => `${who} showed you: <b>${card}</b>`,
  logYouShowed: (to, card) => `You showed ${to}: <b>${card}</b>`,
  logNobody: "Nobody had a card",
  logAccuseWrong: (who) => `${who} accused wrongly and is out`,
  notes: "Notes", myCards: "My cards", log: "Events",
  notesHelp: "Tap a box to mark it: ✗ not it, ? maybe, ✓ that's it. Cards you've seen are marked for you.",
  mine: "me",
  wonTitle: (n) => `🏆 ${n} solved the mystery!`,
  youWon: "🏆 You solved the mystery!",
  nobodyWon: "Nobody solved the mystery",
  answerWas: "The answer:",
  youAreOut: "Your accusation was wrong. The answer was:",
  again: "Play again",
  dice: "Dice",
  rulesHTML: `<h2>Rules</h2>
    <p>Grandma's turquoise necklace is missing. Three cards are in the secret envelope: <b>who</b>, <b>which room</b> and <b>inside what</b>. The other cards are dealt to the players.</p>
    <ol>
      <li>Everyone starts on the square of their own colour at the edge of the board.</li>
      <li>On your turn roll the dice and walk up to that many steps through the courtyard. Reaching a room's door takes you in.</li>
      <li>The four corner rooms have secret passages to the opposite corner.</li>
      <li>In a room, ask: one person and one hiding place (the room is the one you're in). That hiding place's token moves into your room.</li>
      <li>The next players check in turn; the first holding one of those cards shows you one, privately.</li>
      <li>Cross off cards you've seen in your notes.</li>
      <li>When you're sure, accuse on your turn. Right: you win. Wrong: you're out (but still show cards).</li>
    </ol>`,
};

export const T = { fa, en }[LANG];

export const FLAG_FA = `<img src="img/flag-fa.png" alt="" aria-hidden="true" class="flag" width="26" height="15">`;
export const FLAG_EN = `<svg viewBox="0 0 60 30" aria-hidden="true" class="flag">
  <clipPath id="ukc"><path d="M30 15h30v15zv15H0zH0V0zV0h30z"/></clipPath>
  <path d="M0 0v30h60V0z" fill="#012169"/>
  <path d="M0 0l60 30m0-30L0 30" stroke="#fff" stroke-width="6"/>
  <path d="M0 0l60 30m0-30L0 30" clip-path="url(#ukc)" stroke="#C8102E" stroke-width="4"/>
  <path d="M30 0v30M0 15h60" stroke="#fff" stroke-width="10"/>
  <path d="M30 0v30M0 15h60" stroke="#C8102E" stroke-width="6"/>
</svg>`;
export function langSwitchHTML() {
  return `<div class="langsw" role="group" aria-label="${T.language}">
    <button class="btn lang${LANG === "fa" ? " on" : ""}" data-lang="fa" lang="fa">${FLAG_FA}<span>فارسی</span></button>
    <button class="btn lang${LANG === "en" ? " on" : ""}" data-lang="en" lang="en">${FLAG_EN}<span>English</span></button>
  </div>`;
}
export function wireLangSwitch(root) {
  root.querySelectorAll("[data-lang]").forEach((b) => (b.onclick = () => { if (b.dataset.lang !== LANG) setLang(b.dataset.lang); }));
}
