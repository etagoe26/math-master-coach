// Grown-ups: search progress. Pick a date or date range, a topic or skill, and "only mistakes": every lesson,
// test and the first check on those days, and, tapped open, every question with the answer typed.
// Lessons from before this was added show the skill and right/wrong for each question, without the question text.
import { esc, fmt } from "./format.js";
import { plain } from "./checker.js";
import { LADDERS, AREAS, AREA_NAMES, RUNG } from "./skills.js";
import { state, today } from "./store.js";
import { searchDays, dayList, quickRange, partName } from "./quiz.js";

const LEVEL = { 1: "warm-up", 2: "core", 3: "challenge" };
const niceDay = (d) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const clock = (t) => (t ? new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "");
const skill = (id) => RUNG[id]?.name || id;

export function searchCard() {
  const [f, t] = quickRange("week", today());
  return `<div class="card" id="search">
    <h2>\u{1F50D} Search progress</h2>
    <p class="muted small">See exactly what ${esc(state.name)} did on a day or between two dates: every lesson and test, and every question with the answer typed.</p>
    <div class="search-grid">
      <label class="field">From <input type="date" id="s-from" value="${f}" max="${today()}"></label>
      <label class="field">To <input type="date" id="s-to" value="${t}" max="${today()}"></label>
      <label class="field">Topic <select id="s-topic"><option value="">Any topic</option>
        ${AREAS.map((a) => `<optgroup label="${esc(AREA_NAMES[a])}"><option value="area:${a}">All of ${esc(AREA_NAMES[a])}</option>
          ${LADDERS[a].map((r) => `<option value="rung:${r.id}">${esc(r.name)}</option>`).join("")}</optgroup>`).join("")}</select></label>
      <label class="field">Show <select id="s-show"><option value="">Everything</option><option value="miss">Only mistakes</option></select></label>
    </div>
    <div class="row wrap">
      <button class="btn ghost small" data-q="today">Today</button><button class="btn ghost small" data-q="week">This week</button>
      <button class="btn ghost small" data-q="month">This month</button><button class="btn ghost small" data-q="30">Last 30 days</button>
      <button class="btn primary" id="s-go">\u{1F50D} Search</button>
    </div>
    <div id="s-out" aria-live="polite"></div>
  </div>`;
}

function entryTitle(e) {
  const r = e.rec;
  if (e.kind === "lesson") {
    const lv = r.levelStart && r.levelEnd ? ` · ${LEVEL[r.levelStart]}${r.levelEnd !== r.levelStart ? ` → ${LEVEL[r.levelEnd]}` : ""}` : "";
    return `Lesson ${r.num}: ${skill(r.main)}${lv} · ${r.mins} min`;
  }
  if (e.kind === "test") return `Test myself (${r.mode === "test" ? "test mode" : "learning mode"}): ${r.rungs.map(skill).join(", ")} · ${r.mins} min${r.done ? "" : " · stopped early"}`;
  return "First 5-question check";
}

function qLine(q) {
  // "Together" is worked step by step with the coach, so there is no single typed answer to show.
  const typed = q.skipped ? "(skipped)" : q.given === undefined || (q.part === "together" && !q.given) ? null : q.given ? esc(q.given) : "(blank)";
  const extra = [q.tries > 1 ? "second try" : "", q.hints ? `${q.hints} hint${q.hints === 1 ? "" : "s"}` : "", q.walked ? "walked through it together" : ""].filter(Boolean).join(", ");
  return `<li class="${q.correct ? "ok" : "no"}">
    <div class="muted small">${esc(partName(q.part))} · ${esc(skill(q.rung))}${q.level ? ` · ${LEVEL[q.level]}` : ""}</div>
    ${q.q ? `<div>${fmt(q.q)}</div>` : ""}
    <div>${q.correct ? "✅ Right" : "❌ Not yet"}${typed !== null ? ` · Answer typed: <b>${typed}</b>` : ""}${!q.correct && q.a ? ` · Correct answer: <b>${fmt(q.a)}</b>` : ""}${extra ? ` <span class="muted">(${extra})</span>` : ""}</div>
    ${!q.q ? `<div class="muted small">(question text not saved: from before searching was added)</div>` : ""}
  </li>`;
}

export async function runSearch() {
  const out = document.getElementById("s-out");
  let from = document.getElementById("s-from").value || today(), to = document.getElementById("s-to").value || today();
  if (from > to) [from, to] = [to, from];
  const topic = document.getElementById("s-topic").value, mistakesOnly = document.getElementById("s-show").value === "miss";
  const rungs = !topic ? null : topic.startsWith("area:") ? new Set(LADDERS[topic.slice(5)].map((r) => r.id)) : new Set([topic.slice(5)]);
  const byDay = Object.fromEntries(searchDays(state, from, to, { rungs, mistakesOnly }).map((x) => [x.d, x.entries]));
  const list = dayList(from, to), showEmpty = list.length <= 31, share = [];
  let html = "", found = 0;
  for (const d of list) {
    const es = byDay[d] || [];
    if (!es.length) {
      if (showEmpty) html += `<div class="s-day empty"><h4>${esc(niceDay(d))}</h4><p class="muted small">No practice${rungs || mistakesOnly ? " matching this search" : ""}.</p></div>`;
      continue;
    }
    found++;
    const qs = es.flatMap((e) => e.qs), right = qs.filter((q) => q.correct).length;
    share.push(niceDay(d));
    html += `<div class="s-day"><h4>${esc(niceDay(d))} · ${es.length} ${es.length === 1 ? "activity" : "activities"} · ${qs.length} question${qs.length === 1 ? "" : "s"}, ${right} right</h4>`;
    for (const e of es) {
      const r = e.qs.filter((q) => q.correct).length;
      share.push(`  ${plain(entryTitle(e))} · ${r}/${e.qs.length} right`);
      for (const q of e.qs) if (!q.correct && q.q) share.push(`    ✗ ${plain(q.q)} → ${q.skipped ? "skipped" : plain(q.given || "blank")} (answer ${plain(q.a)})`);
      html += `<details class="s-sess"><summary><b>${esc(entryTitle(e))}</b> · <b>${r}/${e.qs.length}</b> right${e.t ? ` · ${esc(clock(e.t))}` : ""}</summary>
        <ol class="s-qs">${e.qs.map(qLine).join("")}</ol></details>`;
    }
    html += `</div>`;
  }
  out.innerHTML = found
    ? `<div class="row wrap between"><p><b>${found} day${found === 1 ? "" : "s"} with practice</b> from ${esc(niceDay(from))} to ${esc(niceDay(to))}. Tap an activity to see every question.</p>
        <button class="btn ghost small" id="s-share">\u{1F4E4} Share this summary</button></div>${html}`
    : `<p class="muted">Nothing found from ${esc(niceDay(from))} to ${esc(niceDay(to))}${rungs || mistakesOnly ? " for this search" : ""}.</p>`;
  document.getElementById("s-share")?.addEventListener("click", async () => {
    const text = `Math Master Coach: ${state.name}'s practice, ${niceDay(from)} to ${niceDay(to)}\n${share.join("\n")}`;
    try {
      if (navigator.share) { await navigator.share({ text }); return; }
      await navigator.clipboard.writeText(text); alert("Copied. Paste it into a message or email.");
    } catch { /* share box closed */ }
  });
}

export function wireSearch() {
  const card = document.getElementById("search");
  card.addEventListener("click", (e) => {
    const q = e.target.closest("[data-q]");
    if (q) { const [f, t] = quickRange(q.dataset.q, today()); card.querySelector("#s-from").value = f; card.querySelector("#s-to").value = t; runSearch(); }
    if (e.target.closest("#s-go")) runSearch();
  });
  runSearch();
}
