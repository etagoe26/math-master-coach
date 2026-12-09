// Math Master Coach: router and screens. Everything stays on this device.
import { esc, fmt } from "./format.js";
import { AREAS, AREA_NAMES, LADDERS, RUNG, TOPICS } from "./skills.js";
import { askQuestion, bubble } from "./question.js";
import { runCheck } from "./check5.js";
import { runSession, todaysSkill } from "./session.js";
import { sessionNote, weekPlan, niceDate, LEVEL_NAMES } from "./report.js";
import { conferenceReport, reportText } from "./conference.js";
import { levelOf } from "./ladder.js";
import { hasPin, verifyPin, clearPin, pinPad, createPinFlow } from "./lock.js";
import { installCard, autoOffer } from "./install.js";
import { testScreens } from "./testme.js";
import { searchCard, wireSearch } from "./search.js";
import { backupDue, daysSince } from "./quiz.js";
import { COACH, FACE, greeting, badgeShelf, checkBadges } from "./coach.js";
import { saveError, state, save, saveNow, streak, openMistakes, fixMistake, doneSessions, exportBackup, importBackup, resetState, today } from "./store.js";

const main = document.getElementById("main");
const setView = (html, title) => { main.innerHTML = html; document.title = title ? `${title} - Math Master Coach` : "Math Master Coach"; window.scrollTo(0, 0); };
function setNav(key) {
  document.querySelectorAll(".tabbar a").forEach((a) => a.classList.toggle("on", a.dataset.nav === key));
  document.body.classList.toggle("in-task", key === "task");
  const s = streak();
  document.getElementById("streak").textContent = s >= 2 ? `\u{1F525} ${s} days` : "";
}

const { viewTest, startTest } = testScreens({ main, setView, setNav });
// Progress lives only in this tablet's browser, so backups matter: a reminder after 30 days without one.
const dueBackup = () => backupDue(state.days.length, state.settings.lastBackup, today());

// ------------------------------------------------------------------ first launch
function viewWelcome() {
  setNav("");
  document.body.classList.add("locked");
  setView(`<div class="card welcome">
      <div class="big">${FACE}</div>
      <h1>Welcome to Math Master Coach</h1>
      <p><b>For a grown-up:</b> this app coaches your child through Cambridge Primary Stage 4 maths, one skill at a time. Everything stays on this tablet. Nothing is sent online.</p>
      <label class="field">Your child's first name<input id="nm" type="text" maxlength="30" autocomplete="off" placeholder="First name"></label>
      <p class="muted small">Notes for you will use this name (or "they").</p>
      <button class="btn primary big-btn" id="go">Next: set a parent PIN →</button>
    </div>`, "Welcome");
  const nm = document.getElementById("nm");
  document.getElementById("go").onclick = () => {
    const v = nm.value.trim();
    if (!v) { nm.focus(); return; }
    state.name = v;
    saveNow();
    location.hash = "#/parent-setup";
  };
}
function viewParentSetup() {
  setNav("");
  document.body.classList.add("locked");
  setView(`<div id="pinhost"></div>`, "Parent PIN");
  createPinFlow(document.getElementById("pinhost"), {
    kind: "parent", icon: "\u{1F510}", title: "Grown-up: create a parent PIN",
    sub: "This 4–6 digit PIN protects the Grown-ups area: session notes, the week plan, settings and backup. <b>Write it down somewhere safe.</b> It can't be recovered.",
    onSaved: () => { location.hash = "#/"; },
  });
}

// ------------------------------------------------------------------ PIN locks
let childUnlocked = false, parentUnlocked = false, hiddenAt = 0;
const CHILD_RELOCK_MS = 10 * 60 * 1000;
function viewChildLock() {
  setNav("");
  document.body.classList.add("locked");
  setView(`<div id="pinhost"></div>`, "Locked");
  pinPad(document.getElementById("pinhost"), {
    icon: "\u{1F44B}", title: `Hi ${state.name}! Enter your PIN`, sub: "A grown-up's parent PIN works too.", limitTries: true,
    onSubmit: async (p) => {
      if ((await verifyPin("child", p)) || (await verifyPin("parent", p))) { childUnlocked = true; setTimeout(route); return true; }
      return "That PIN isn't right. Try again.";
    },
  });
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { hiddenAt = Date.now(); parentUnlocked = false; return; }
  if (hasPin("child") && hiddenAt && Date.now() - hiddenAt > CHILD_RELOCK_MS) { childUnlocked = false; route(); }
});

// ------------------------------------------------------------------ child screens
function viewHome() {
  setNav("home");
  const checked = !!state.check;
  const skill = checked ? todaysSkill() : null;
  const sessions = doneSessions().length;
  const mist = openMistakes().length;
  setView(`
    <div class="card hero">
      ${bubble(`<b>${esc(greeting(state.name))}</b><br>${checked
        ? (skill ? `Today's skill: <b>${RUNG[skill].name}</b>.` : "You've secured every skill here. Amazing work!")
        : "First, five quick questions so I can see what you already know. No timer, no score."}`)}
      <div class="row center">
        ${checked
          ? `<a class="btn primary big-btn huge" href="#/session">▶️ Start today's session</a>`
          : `<a class="btn primary big-btn huge" href="#/check">▶️ Start the check</a>`}
      </div>
      <p class="muted center-text small">About 15 minutes · ${sessions ? `${sessions} session${sessions === 1 ? "" : "s"} done` : "Let's go!"}</p>
    </div>
    ${dueBackup() ? `<a class="card tile-link backup-note" href="#/grown-ups">\u{1F514} <b>For a grown-up:</b> time to save a backup of ${esc(state.name)}'s progress. Tap here, then <b>Download a backup</b>.</a>` : ""}
    ${mist ? `<a class="card tile-link" href="#/mistakes">\u{1F501} <b>My Mistakes (${mist})</b><span class="muted"> · Fixing them is the fastest way to get better.</span></a>` : ""}
    ${checked ? `<div class="card"><h2>My skills</h2>${ladderView(false)}</div>` : ""}`, "Home");
}

function ladderView(parent) {
  return `<div class="ladders">${AREAS.map((a) => `<div class="ladder"><div class="lh">${AREA_NAMES[a]}</div>
    ${LADDERS[a].map((r, i) => {
      const st = state.rungs[r.id];
      const cls = st?.secured ? (st.how === "earned" ? "earned" : "secured") : r.id === state.start[a] ? "now" : "";
      const label = st?.secured ? (st.how === "earned" ? "⭐" : "✓") : r.id === state.start[a] ? "▶" : "";
      const head = r.stage === 5 && LADDERS[a][i - 1]?.stage !== 5 ? `<div class="lh2">${parent ? "Stage 5 stretch" : "\u{1F680} Stretch"}</div>` : "";
      const L = st?.level !== undefined || st?.secured ? levelOf(state.rungs, r.id) : 0;
      const dots = L ? `<i class="lvl" title="${LEVEL_NAMES[L]} level" aria-label="${LEVEL_NAMES[L]} level">${"●".repeat(L)}${"○".repeat(3 - L)}</i>` : "";
      return `${head}<div class="rung ${cls}${r.stage === 5 ? " stretch" : ""}"><span>${label}</span>${r.name}${parent && st?.wins?.length && !st.secured ? ` <small class="muted">(${st.wins.length}/2 wins)</small>` : ""}${dots}</div>`;
    }).join("")}</div>`).join("")}</div>
    <p class="muted small">⭐ secured in a session · ✓ already known from the check · ▶ starting point · ●○○ warm-up, ●●○ core, ●●● challenge level</p>`;
}

function viewCheck() {
  setNav("task");
  if (state.check && !/again/.test(location.hash)) { location.hash = "#/"; return; }
  runCheck(main, () => {
    setView(`<div class="card center-text">
        <div class="big">\u{1F31F}</div>
        <h1>Great start, ${esc(state.name)}!</h1>
        ${bubble("Thanks for showing me what you know. I've picked the best place for you to begin.", "good")}
        <p>Ready for your first lesson, or come back later?</p>
        <div class="row center">
          <a class="btn primary big-btn" href="#/session/first">▶️ Start my first lesson</a>
          <a class="btn big-btn" href="#/">Later</a>
        </div></div>`, "Check done");
  });
}

function viewSession(first) {
  setNav("task");
  if (!state.check) { location.hash = "#/check"; return; }
  runSession(main, { firstAfterCheck: first === "first" });
}

async function viewMistakes() {
  setNav("mistakes");
  const list = openMistakes();
  if (!list.length) {
    setView(`<div class="card center-text"><div class="big">\u{1F3C5}</div><h1>No mistakes to fix</h1>${bubble("Nice! When you miss a question, it comes here so you can try it again later.")}</div>`, "My Mistakes");
    return;
  }
  setView(`<div class="card"><h1>My Mistakes</h1>${bubble(`You have <b>${list.length}</b> to try again. Fixing mistakes is how your brain grows.`)}
    <div class="row center"><button class="btn primary big-btn" id="go">▶️ Try them again</button></div></div>`, "My Mistakes");
  document.getElementById("go").onclick = async () => {
    setNav("task");
    for (let i = 0; i < list.length && i < 5; i++) {
      const m = list[i];
      const r = await askQuestion(main, m, { mode: "review", eyebrow: `Mistake ${i + 1} of ${Math.min(list.length, 5)}` });
      if (r.correct) fixMistake(m.key);
    }
    checkBadges(state);
    saveNow();
    location.hash = "#/";
  };
}

function viewBadges() {
  setNav("badges");
  checkBadges(state);
  save();
  setView(`<div class="card"><h1>My badges</h1>${badgeShelf(state)}</div>`, "Badges");
}

// ------------------------------------------------------------------ grown-ups
function parentGate(then) {
  if (!hasPin("parent")) { location.hash = "#/parent-setup"; return; }
  if (parentUnlocked) return then();
  setNav("grown");
  setView(`<div id="pinhost"></div>`, "Grown-ups");
  pinPad(document.getElementById("pinhost"), {
    icon: "\u{1F512}", title: "Grown-ups only", sub: "Enter the parent PIN.", limitTries: true,
    onSubmit: async (p) => { if (await verifyPin("parent", p)) { parentUnlocked = true; setTimeout(then); return true; } return "That PIN isn't right."; },
  });
}

const shareBtns = (id) => `<div class="row wrap"><button class="btn" data-share="${id}">\u{1F4E4} Share</button><button class="btn ghost" data-copy="${id}">\u{1F4CB} Copy</button></div>`;
function wireShare(texts) {
  main.querySelectorAll("[data-share]").forEach((b) => (b.onclick = async () => {
    const text = texts[b.dataset.share];
    try { if (navigator.share) { await navigator.share({ text }); return; } } catch { return; }
    copy(text, b);
  }));
  main.querySelectorAll("[data-copy]").forEach((b) => (b.onclick = () => copy(texts[b.dataset.copy], b)));
}
async function copy(text, b) {
  try { await navigator.clipboard.writeText(text); b.textContent = "✓ Copied"; } catch { prompt("Copy this text:", text); }
}
const listHtml = (arr) => `<ul>${arr.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>`;

function noteHtml(rec) {
  const n = sessionNote(rec, { name: state.name });
  return { n, html: `<div class="card note"><div class="eyebrow">Session note</div><h2>${esc(n.title)}</h2>
    <h3>✅ Understood</h3>${listHtml(n.understood)}<h3>\u{1F91D} Needed help</h3>${listHtml(n.help)}
    <h3>\u{1F3E0} Before next time</h3><p class="home-act">${esc(n.home)}</p>${shareBtns(rec.id)}</div>` };
}
function planHtml(plan) {
  const label = { app: "\u{1F4F1} App session", home: "\u{1F3E0} At home", fun: "\u{1F389} Fun day" };
  return `<div class="card"><div class="eyebrow">One-week practice plan</div><h2>Plan for ${esc(state.name)}</h2>${listHtml(plan.intro)}
    <div class="plan">${plan.days.map((d) => `<div class="pday ${d.kind}"><b>${niceDate(d.date)}</b><span>${label[d.kind]} · ${esc(d.focus)}</span><p>${esc(d.text)}</p></div>`).join("")}</div>
    ${shareBtns("plan")}<button class="btn ghost" id="regen">\u{1F504} Make a fresh plan from today</button></div>`;
}

const addDaysIso = (s, k) => { const d = new Date(`${s}T12:00:00`); d.setDate(d.getDate() + k); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
/** The conference report, built inside the Grown-ups area only (behind the parent PIN). */
function buildReport() {
  const out = document.getElementById("r-out");
  const from = document.getElementById("r-from").value, to = document.getElementById("r-to").value;
  if (!from || !to) { out.innerHTML = `<p class="muted">Pick both dates.</p>`; return; }
  const r = conferenceReport({ name: state.name, from, to, sessions: state.sessions, tests: state.tests || [], check: state.check, rungs: state.rungs });
  out.innerHTML = `<div class="report">
    <div class="row wrap no-print">${shareBtns("report")}<button class="btn ghost" id="r-print">\u{1F5A8}\u{FE0F} Print</button></div>
    <h2>${esc(r.title)}</h2><p class="muted">${esc(r.header)}</p>
    ${r.sections.map((s) => `<section><h3>${s.h}</h3>${s.html}</section>`).join("")}
    <p class="muted small">Built by Math Master Coach from the lessons and tests saved on this tablet. It describes what was recorded; anything marked as a hypothesis still needs checking with ${esc(state.name || "your child")}.</p></div>`;
  wireShare({ report: reportText(r) });
  document.getElementById("r-print").onclick = () => {
    // Print a copy that sits straight under <body>, so everything else can be display:none (no blank pages).
    document.getElementById("print-copy")?.remove();
    const copy = out.querySelector(".report").cloneNode(true);
    copy.id = "print-copy";
    copy.querySelector(".no-print")?.remove();
    document.body.append(copy);
    document.body.classList.add("print-report");
    window.addEventListener("afterprint", () => { document.body.classList.remove("print-report"); copy.remove(); }, { once: true });
    window.print();
  };
}

function viewGrownUps(sub, id) {
  setNav("grown");
  if (sub === "note") {
    const rec = doneSessions().find((s) => s.id === id);
    if (!rec) { location.hash = "#/grown-ups"; return; }
    const { n, html } = noteHtml(rec);
    setView(`<a class="btn ghost small" href="#/grown-ups">← Grown-ups</a>${html}`, "Session note");
    wireShare({ [rec.id]: n.text });
    return;
  }
  const sessions = doneSessions().slice().reverse();
  const res = state.check?.results || [];
  const kindText = { right: "✅ confident", unsure: "\u{1F914} right, but not sure how", slip: "\u{1F527} small slip", gap: "\u{1F331} needs building" };
  setView(`
    ${saveError ? `<div class="card warn-card">⚠️ <b>Progress isn't saving:</b> this tablet's browser storage is full. Download a backup, then free up space (or clear old site data) so progress is kept.</div>` : ""}
    <div class="row between"><h1 class="page-title">Grown-ups</h1><a class="btn ghost small" href="#/" id="lockbtn">\u{1F512} Lock &amp; exit</a></div>
    ${searchCard()}
    ${sessions.length ? noteHtml(sessions[0]).html : `<div class="card">${bubble(`No sessions yet. After ${esc(state.name)}'s first session, a note for you will appear here.`)}</div>`}
    ${state.plan ? planHtml(state.plan) : ""}
    <div class="card"><h2>What class is doing now</h2>
      <p class="muted">Tick the topics the teacher is covering. Sessions will focus there while still filling gaps.</p>
      <div class="topics">${TOPICS.map((t) => `<label class="topic ${t.soon ? "soon" : ""}"><input type="checkbox" value="${t.id}" ${state.topics.includes(t.id) ? "checked" : ""} ${t.soon ? "disabled" : ""}> ${t.name}${t.soon ? " <small>(coming soon)</small>" : ""}</label>`).join("")}</div>
      <label class="field">Notes from the teacher (only for you)<textarea id="tnote" rows="2">${esc(state.topicNote)}</textarea></label>
    </div>
    ${sessions.length > 1 ? `<div class="card"><h2>All session notes</h2>${sessions.map((s) => `<a class="note-link" href="#/grown-ups/note/${s.id}">${niceDate(s.date)} · ${RUNG[s.main].name} · ${s.mins} min</a>`).join("")}</div>` : ""}
    <div class="card"><h2>Progress</h2>${ladderView(true)}
      ${res.length ? `<h3>First check (${niceDate(state.check.date)})</h3><ul>${res.map((r) => `<li><b>${AREA_NAMES[r.area]}:</b> ${kindText[r.kind]}${r.method ? ` · chose "${esc(r.method.t)}"` : ""} · answered <code>${esc(r.given || "—")}</code> (answer ${fmt(r.a)})</li>`).join("")}</ul>` : ""}</div>
    <div class="card" id="report"><h2>\u{1F5D2}\u{FE0F} Parent-teacher conference report</h2>
      <p class="muted small">A written review of ${esc(state.name)}'s recorded work, built on this tablet from the saved lessons and tests: what ${esc(state.name)} can do alone, where support is needed, and what to work on next. Nothing leaves the tablet. It covers the dates you choose (the last four weeks to start with) and compares them with the same length of time just before.</p>
      <div class="search-grid">
        <label class="field">From <input type="date" id="r-from" value="${addDaysIso(today(), -27)}" max="${today()}"></label>
        <label class="field">To <input type="date" id="r-to" value="${today()}" max="${today()}"></label>
      </div>
      <div class="row wrap"><button class="btn primary" id="r-go">\u{1F5D2}\u{FE0F} Build the report</button></div>
      <div id="r-out" aria-live="polite"></div>
    </div>
    ${state.drawings.length ? `<div class="card"><h2>Drawings from the check and Finish questions</h2><div class="drawings" id="drw"></div></div>` : ""}
    ${installCard("Math Master Coach")}
    <div class="card"><h2>Settings</h2>
      <label class="field">Child's name<input id="nm" type="text" maxlength="30" value="${esc(state.name)}"></label>
      <div class="row wrap">
        <button class="btn" id="cpin">${hasPin("child") ? "Change" : "Add"} child PIN</button>
        ${hasPin("child") ? `<button class="btn ghost" id="nocpin">Remove child PIN</button>` : ""}
        <button class="btn ghost" id="ppin">Change parent PIN</button>
      </div>
      <h3>Backup</h3>
      <p class="muted">All progress lives only on this tablet. Save a backup now and then, especially before clearing browser data, and copy the file somewhere safe (like Google Drive).</p>
      ${(() => {
        const d = daysSince(state.settings.lastBackup, today());
        const when = d === null ? "never" : d === 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`;
        return `<p class="${dueBackup() ? "backup-due" : "muted"}"><b>Last backup:</b> ${when}.${dueBackup() ? " Please save one now." : ""}</p>`;
      })()}
      <p class="muted small"><b>Storage:</b> ${state.settings.persisted
        ? "Chrome keeps Math Master Coach's data even when the tablet is low on space."
        : "Chrome may clear Math Master Coach's data if the tablet runs low on space. Installing it to the home screen usually fixes this; backups keep it safe either way."}</p>
      <div class="row wrap">
        <button class="btn primary" id="exp">⬇️ Download a backup</button>
        <label class="btn ghost">⬆️ Restore from backup<input type="file" id="imp" accept="application/json" hidden></label>
        <a class="btn ghost" href="#/check/again">\u{1F501} Redo the 5-question check</a>
      </div>
      <button class="btn danger" id="reset">Erase all progress</button>
    </div>`, "Grown-ups");
  document.getElementById("r-go").onclick = buildReport;

  const texts = {};
  if (sessions.length) texts[sessions[0].id] = sessionNote(sessions[0], { name: state.name }).text;
  if (state.plan) texts.plan = state.plan.text;
  wireShare(texts);
  wireSearch();
  document.getElementById("lockbtn").onclick = () => { parentUnlocked = false; };
  document.getElementById("regen")?.addEventListener("click", () => {
    const last = doneSessions().at(-1);
    state.plan = { made: today(), ...weekPlan({ check: state.check?.results || [], session: last, rungs: state.rungs, start: state.start, name: state.name, startDate: today(), topics: state.topics }) };
    saveNow(); viewGrownUps();
  });
  main.querySelectorAll(".topic input").forEach((c) => (c.onchange = () => {
    state.topics = [...main.querySelectorAll(".topic input:checked")].map((x) => x.value);
    save();
  }));
  document.getElementById("tnote").oninput = (e) => { state.topicNote = e.target.value; save(); };
  document.getElementById("nm").onchange = (e) => { const v = e.target.value.trim(); if (v) { state.name = v; save(); } };
  document.getElementById("cpin").onclick = () => pinChange("child");
  document.getElementById("ppin").onclick = () => pinChange("parent");
  document.getElementById("nocpin")?.addEventListener("click", () => { clearPin("child"); viewGrownUps(); });
  document.getElementById("exp").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([exportBackup()], { type: "application/json" }));
    a.download = `math-master-backup-${today()}.json`;
    a.click();
    state.settings.lastBackup = today(); saveNow();
    setTimeout(viewGrownUps, 300); // show "Last backup: today"
  };
  document.getElementById("imp").onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    if (!confirm("Replace all progress on this tablet with the backup?")) return;
    alert(importBackup(await f.text()) ? "Backup restored." : "That file isn't a Math Master Coach backup.");
    viewGrownUps();
  };
  document.getElementById("reset").onclick = () => {
    if (confirm(`Erase all of ${state.name}'s progress, notes and PINs on this tablet? This can't be undone.`) && confirm("Are you sure?")) {
      resetState(); parentUnlocked = false; location.hash = "#/welcome";
    }
  };
  if (state.drawings.length) drawThumbs(document.getElementById("drw"));
}

function pinChange(kind) {
  setView(`<div id="pinhost"></div>`, "PIN");
  createPinFlow(document.getElementById("pinhost"), {
    kind, icon: kind === "child" ? "\u{1F9D2}" : "\u{1F510}", title: kind === "child" ? "Choose a child PIN" : "Choose a new parent PIN",
    sub: kind === "child" ? "The app will ask for it when it opens. The parent PIN also works." : "Write it down somewhere safe.",
    onSaved: () => { if (kind === "child") childUnlocked = true; viewGrownUps(); },
  });
}

function drawThumbs(host) {
  for (const d of state.drawings.slice().reverse()) {
    const fig = document.createElement("figure");
    const c = document.createElement("canvas");
    const maxY = Math.max(200, ...d.strokes.flatMap((s) => s.pts.map((p) => p[1])));
    c.width = 500; c.height = Math.min(600, Math.ceil(maxY / 2) + 20);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
    ctx.scale(0.5, 0.5);
    for (const s of d.strokes) {
      ctx.strokeStyle = s.color; ctx.globalAlpha = s.mode === "hl" ? 0.35 : 1; ctx.lineWidth = s.mode === "hl" ? s.size * 5 : s.size; ctx.lineCap = ctx.lineJoin = "round";
      ctx.beginPath(); s.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    }
    fig.append(c);
    fig.insertAdjacentHTML("beforeend", `<figcaption>${niceDate(d.date)} · ${esc(d.q)}</figcaption>`);
    host.append(fig);
  }
}

// ------------------------------------------------------------------ router
function route() {
  try {
    const r = routeInner();
    if (r && typeof r.catch === "function") r.catch(screenFailed);
  } catch (err) { screenFailed(err); }
}
function screenFailed(err) {
  console.error(err);
  if (window.__mcHelp) window.__mcHelp(err, true);
}
function routeInner() {
  const [a, b, c] = location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);
  document.body.classList.remove("locked");
  if (!state.name && a !== "welcome") { location.hash = "#/welcome"; return; }
  if (a === "welcome") return viewWelcome();
  if (a === "parent-setup") { if (hasPin("parent")) { location.hash = "#/"; return; } return viewParentSetup(); }
  if (!hasPin("parent")) { location.hash = "#/parent-setup"; return; }
  if (a !== "grown-ups") parentUnlocked = false; // leaving the grown-ups area always re-locks it
  if (hasPin("child") && !childUnlocked) return viewChildLock();
  if (a === "check") return viewCheck();
  if (a === "session") return viewSession(b);
  if (a === "mistakes") return viewMistakes();
  if (a === "badges") return viewBadges();
  if (a === "test") return b === "go" ? startTest() : viewTest();
  if (a === "grown-ups") return parentGate(() => viewGrownUps(b, c));
  return viewHome();
}
document.addEventListener("save-failed", () => {
  if (document.querySelector(".save-warn")) return;
  document.body.insertAdjacentHTML("afterbegin", `<div class="save-warn" role="alert">⚠️ Progress can't be saved right now. Please tell a grown-up.</div>`);
});
window.addEventListener("hashchange", route);
route();
autoOffer("Math Master Coach", "mathmaster"); // pops up "Put Math Master Coach on the home screen" when opened in the browser
window.__mcReady = true;

// Ask Chrome to keep this app's data even when the tablet is low on space: progress lives only here.
(async () => {
  try {
    const ok = (await navigator.storage?.persisted?.()) || (await navigator.storage?.persist?.());
    if (!!ok !== state.settings.persisted) { state.settings.persisted = !!ok; save(); }
  } catch { /* older browsers: backups still work */ }
})();

if ("serviceWorker" in navigator && location.protocol.startsWith("http") && !/localhost|127\.0\.0\.1/.test(location.hostname)) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
