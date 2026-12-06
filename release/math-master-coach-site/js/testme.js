// "Test myself": the child picks skills, 20 to 100 questions and a mode.
//   Learning mode: hints, a second try, a walk-through after two misses, and the level moves with the answers.
//   Test mode: one try, no hints, no marks until the end, then every question with the right answer.
// Tests never change the skill ladder (only the daily sessions do); missed questions go to My Mistakes.
import { esc, fmt } from "./format.js";
import { LADDERS, AREAS, AREA_NAMES, RUNG } from "./skills.js";
import { askQuestion, bubble } from "./question.js";
import { levelOf, nextLevel } from "./ladder.js";
import { state, save, saveNow, today, markDay, recordMistake } from "./store.js";
import { COUNTS, buildTest, spreadTopics, byTopic, minutes } from "./quiz.js";

const pick = { mode: "test", n: 20, rungs: [] }; // remembered while the app is open
const LEVEL = { 1: "warm-up", 2: "core", 3: "challenge" };
const MODE = { test: "Test mode", learning: "Learning mode" };

export function testScreens({ main, setView, setNav }) {
  function viewTest() {
    setNav("test");
    // A test stopped before the first answer leaves nothing worth keeping.
    if ((state.tests || []).some((t) => !t.done && !t.items.length)) { state.tests = state.tests.filter((t) => t.done || t.items.length); save(); }
    const recent = (state.tests || []).slice(-6).reverse();
    setView(`<div class="card test-setup"><h1>\u{1F4DD} Test myself</h1>
      <div class="eyebrow">1. How do you want to work?</div>
      <div class="seg" id="t-mode">
        <button data-mode="learning"><b>\u{1F4A1} Learning mode</b><small>Hints and a second try. Questions get harder when you get them right.</small></button>
        <button data-mode="test"><b>\u{1F4DD} Test mode</b><small>Like a real test: no hints. See your score and the answers at the end.</small></button>
      </div>
      <div class="eyebrow">2. How many questions?</div>
      <div class="seg count" id="t-count">${COUNTS.map((n) => `<button data-n="${n}">${n}</button>`).join("")}</div>
      <div class="eyebrow">3. Pick your skills</div>
      <div class="row wrap"><button class="btn ghost small" id="t-none">Clear all</button></div>
      ${AREAS.map((a) => `<fieldset class="topic-group">
        <legend><label><input type="checkbox" data-group="${a}"> <b>${esc(AREA_NAMES[a])}</b></label></legend>
        ${LADDERS[a].map((r) => `<label class="topic"><input type="checkbox" value="${r.id}" data-g="${a}"> ${esc(r.name)}</label>`).join("")}
      </fieldset>`).join("")}
      <p id="t-sum" class="muted" aria-live="polite"></p>
      <div class="row center"><button class="btn primary big-btn" id="t-go">▶️ Start</button></div>
    </div>
    ${recent.length ? `<div class="card"><h2>My recent tests</h2><ul class="plain-list">${recent.map((t) =>
      `<li>${esc(t.date)} · ${MODE[t.mode]} · <b>${t.s}/${t.items.length}</b>${t.done ? "" : " (stopped early)"} · ${t.mins} min ·
        <span class="muted">${t.rungs.map((id) => esc(RUNG[id]?.name || id)).join(", ")}</span></li>`).join("")}</ul></div>` : ""}`, "Test myself");
    const box = main.querySelector(".test-setup");
    const boxes = () => [...box.querySelectorAll("input[value]")];
    const sync = () => {
      box.querySelectorAll("[data-mode]").forEach((b) => b.classList.toggle("on", b.dataset.mode === pick.mode));
      box.querySelectorAll("[data-n]").forEach((b) => b.classList.toggle("on", +b.dataset.n === pick.n));
      boxes().forEach((c) => { c.checked = pick.rungs.includes(c.value); });
      box.querySelectorAll("[data-group]").forEach((g) => {
        const mine = boxes().filter((c) => c.dataset.g === g.dataset.group);
        g.checked = mine.every((c) => c.checked);
        g.indeterminate = !g.checked && mine.some((c) => c.checked);
      });
      const k = pick.rungs.length;
      document.getElementById("t-sum").innerHTML = k
        ? `<b>${pick.n} questions</b> from ${k} skill${k === 1 ? "" : "s"}${k > 1 ? `, about ${Math.round(pick.n / k)} each` : ""}, mixed up.
           Allow about ${pick.n} minutes. You can stop any time.`
        : "Tick at least one skill.";
      document.getElementById("t-go").disabled = !k;
    };
    box.addEventListener("click", (e) => {
      const m = e.target.closest("[data-mode]"), n = e.target.closest("[data-n]");
      if (m) pick.mode = m.dataset.mode;
      if (n) pick.n = +n.dataset.n;
      if (e.target.id === "t-none") pick.rungs = [];
      if (m || n || e.target.id === "t-none") sync();
    });
    box.addEventListener("change", (e) => {
      const c = e.target;
      if (c.dataset.group) {
        const ids = boxes().filter((x) => x.dataset.g === c.dataset.group).map((x) => x.value);
        pick.rungs = c.checked ? [...new Set([...pick.rungs, ...ids])] : pick.rungs.filter((id) => !ids.includes(id));
      } else if (c.value) pick.rungs = c.checked ? [...pick.rungs, c.value] : pick.rungs.filter((id) => id !== c.value);
      sync();
    });
    document.getElementById("t-go").onclick = () => { location.hash = "#/test/go"; };
    sync();
  }

  async function startTest() {
    const ids = Object.keys(RUNG).filter((id) => pick.rungs.includes(id)), n = pick.n, mode = pick.mode;
    if (!ids.length) { location.replace("#/test"); return; }
    setNav("task"); // like a lesson: the tab bar hides; "✕ Stop" leaves
    setView(`<div id="tq"></div>`, "Test myself");
    const host = document.getElementById("tq");
    const t0 = Date.now();
    const rec = { id: "t" + t0.toString(36), date: today(), t0, mode, n, s: 0, mins: 1, rungs: ids, done: false, items: [] };
    (state.tests ||= []).push(rec);
    saveNow();
    markDay();
    // Test mode: all questions made up front (a level mix, no repeats). Learning mode: one at a time,
    // each skill's level moving with the answers, starting where the child's lessons have got to.
    const fixed = mode === "test" ? buildTest(ids, n, (id, L) => RUNG[id].gen(L)) : null;
    const queue = fixed ? null : spreadTopics(ids, n);
    const lv = Object.fromEntries(ids.map((id) => [id, { level: levelOf(state.rungs, id), run: 0 }]));
    const seen = new Set(), shown = [];
    const here = () => location.hash === "#/test/go" && document.getElementById("tq") === host;
    for (let i = 0; i < n; i++) {
      let id, level, Q;
      if (fixed) ({ id, level, Q } = fixed[i]);
      else {
        id = queue[i]; level = lv[id].level;
        for (let g = 0; g < 20; g++) { Q = RUNG[id].gen(level); if (!seen.has(Q.q)) break; }
      }
      seen.add(Q.q);
      const pct = Math.round((i / n) * 100);
      const top = `<div class="test-top"><a class="btn ghost small" href="#/test">✕ Stop</a>
        <div class="pbar"><div style="width:${pct}%"></div></div><span class="pcount">${i + 1} / ${n}</span></div>`;
      const r = await askQuestion(host, Q, { mode: mode === "test" ? "test" : "turn", eyebrow: `${MODE[mode]} · ${RUNG[id].name}`, top });
      if (!here()) return; // stopped: the answers so far are saved
      const item = { rung: id, level, q: String(Q.q), a: String(Q.a), given: String(r.given ?? ""), correct: !!r.correct,
        tries: r.tries ?? 1, hints: r.hints || 0, ...(r.skipped ? { skipped: true } : {}), ...(r.walked ? { walked: true } : {}) };
      rec.items.push(item);
      shown.push({ ...item, steps: Q.steps });
      rec.s = rec.items.filter((x) => x.correct).length;
      rec.mins = minutes(t0, Date.now());
      if (!r.correct) recordMistake(id, Q, r.given);
      if (!fixed) {
        const good = r.correct && (r.tries ?? 1) === 1 && !r.hints && !r.walked;
        lv[id] = r.correct && !good ? { ...lv[id], run: 0 } : nextLevel(lv[id], good);
      }
      save();
    }
    rec.done = true;
    saveNow();
    done(host, rec, shown);
  }

  function done(host, rec, shown) {
    const s = rec.s, t = rec.items.length, pct = t ? Math.round((s / t) * 100) : 0;
    const rows = byTopic(rec.items);
    const face = pct >= 80 ? "\u{1F31F}" : pct >= 50 ? "\u{1F4AA}" : "\u{1F331}";
    const msg = pct >= 80 ? "Brilliant work! You really know these." : pct >= 50 ? "Good effort! Look at the ones you missed and try them again."
      : "These are still tricky, and that's OK. Every try helps your brain grow. Practise the ones you missed.";
    host.innerHTML = `<div class="card center-text done">
      <div class="big">${face}</div>
      <h1>${s} out of ${t} right (${pct}%)</h1>
      <p class="muted">${MODE[rec.mode]} · ${rec.mins} min</p>
      ${bubble(`${msg}${t - s ? ` The ${t - s} you missed are saved in <b>My Mistakes</b>.` : ""}`, pct >= 50 ? "good" : "")}
      ${rows.length > 1 ? `<table class="topic-scores"><tr><th>Skill</th><th>Right</th></tr>${rows.map((x) => `<tr><td>${esc(RUNG[x.rung]?.name || x.rung)}</td><td>${x.right} / ${x.total}</td></tr>`).join("")}</table>` : ""}
      <h2>Check your answers</h2>
      <ol class="test-review">${shown.map((x) => `<li class="${x.correct ? "ok" : "no"}">
        <div>${fmt(x.q)}</div>
        <div>${x.correct ? "✅" : "❌"} You wrote: <b>${x.skipped ? "(skipped)" : esc(x.given) || "(blank)"}</b>${x.correct ? "" : ` · Answer: <b>${fmt(x.a)}</b>`}</div>
        ${!x.correct && x.steps?.length ? `<details><summary>How to solve it</summary><ol class="steps">${x.steps.map((st) => `<li>${fmt(st.say)}</li>`).join("")}</ol></details>` : ""}
      </li>`).join("")}</ol>
      <div class="row center"><button class="btn primary big-btn" id="t-again">\u{1F501} Another test</button><a class="btn big-btn" href="#/test">Done</a></div>
    </div>`;
    document.getElementById("t-again").onclick = () => startTest();
    window.scrollTo(0, 0);
  }

  return { viewTest, startTest };
}
