// Pure helpers for "Test myself" and the Grown-ups progress search (no storage here, so the tests can run them).

/** How many questions a child can pick: multiples of 20. */
export const COUNTS = [20, 40, 60, 80, 100];
/** Every skill must be able to make at least this many different questions. */
export const MIN_BANK = 40;

const shuffle = (a, rnd = Math.random) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
};

/** n skill ids, spread as evenly as possible over the chosen skills, in random order. */
export function spreadTopics(ids, n, rnd = Math.random) {
  if (!ids.length) return [];
  const out = [];
  let round = shuffle(ids, rnd);
  for (let k = 0; out.length < n; k++) {
    if (k && k % ids.length === 0) round = shuffle(ids, rnd);
    out.push(round[k % ids.length]);
  }
  return shuffle(out, rnd);
}

/** Question levels for a test: about a quarter warm-up, half core, a quarter challenge, in random order. */
export function tierMix(n, rnd = Math.random) {
  const w = Math.round(n / 4), c = Math.round(n / 4);
  return shuffle([...Array(w).fill(1), ...Array(n - w - c).fill(2), ...Array(c).fill(3)], rnd);
}

/** A test: n questions over the chosen skills, no repeats. make(id, level) -> Q. Returns [{id, level, Q}]. */
export function buildTest(ids, n, make, rnd = Math.random) {
  const topics = spreadTopics(ids, n, rnd), levels = tierMix(n, rnd), seen = new Set();
  return topics.map((id, k) => {
    // Some skills have only a few warm-up questions: when a level runs out of new ones, move to the next level.
    let Q, level;
    search: for (const L of [levels[k], 2, 3, 1]) {
      for (let g = 0; g < 25; g++) { Q = make(id, L); level = L; if (!seen.has(Q.q)) break search; }
    }
    seen.add(Q.q);
    return { id, level, Q };
  });
}

/** Right / total for each skill, in the order the skills first appear. items: [{rung, correct}] */
export function byTopic(items) {
  const m = new Map();
  for (const r of items) {
    const x = m.get(r.rung) || { rung: r.rung, right: 0, total: 0 };
    x.total++; if (r.correct) x.right++;
    m.set(r.rung, x);
  }
  return [...m.values()];
}

/** Whole minutes between two times, at least 1. */
export const minutes = (t0, t1) => Math.max(1, Math.round((t1 - t0) / 60000));

// ------------------------------------------------------------------ Grown-ups search
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function addDays(day, n) {
  const d = new Date(`${day}T12:00:00`);
  d.setDate(d.getDate() + n);
  return ymd(d);
}
/** Every day from `from` to `to`, newest first. */
export function dayList(from, to) {
  const out = [];
  for (let d = to; d >= from && out.length < 400; d = addDays(d, -1)) out.push(d);
  return out;
}
/** Quick ranges: today, this week (from Monday), this month, last 30 days. */
export function quickRange(kind, today) {
  const t = new Date(`${today}T12:00:00`);
  if (kind === "week") return [addDays(today, -((t.getDay() + 6) % 7)), today];
  if (kind === "month") return [`${today.slice(0, 8)}01`, today];
  if (kind === "30") return [addDays(today, -29), today];
  return [today, today];
}

const PART = { review: "Quick review", together: "Together", turn: "Your turn", twin: "Your turn (similar one)", finish: "Finish", challenge: "⭐ Challenge", check: "First check", test: "Test", learning: "Learning" };
export const partName = (p) => PART[p] || p;

/** Every question of a lesson, in order, each with its part. */
export const lessonQuestions = (s) => [
  ...(s.review || []).map((x) => ({ ...x, part: "review" })),
  ...(s.items || []),
  ...(s.challenge ? [{ ...s.challenge, part: "challenge" }] : []),
];

/**
 * Lessons, tests and the first check from `from` to `to`, grouped by day (newest first).
 * filter: { rungs?: Set of skill ids, mistakesOnly? }. An entry keeps only its questions that pass the filter,
 * and is left out when none do. Returns [{ d, entries: [{ kind: "lesson"|"test"|"check", rec, qs }] }].
 */
export function searchDays(state, from, to, { rungs = null, mistakesOnly = false } = {}) {
  const keep = (q) => (!rungs || rungs.has(q.rung)) && (!mistakesOnly || !q.correct);
  const all = [];
  for (const s of state.sessions || []) if (s.done) all.push({ kind: "lesson", d: s.date, t: s.t0 || 0, rec: s, qs: lessonQuestions(s) });
  for (const t of state.tests || []) if (t.items?.length) all.push({ kind: "test", d: t.date, t: t.t0 || 0, rec: t, qs: (t.items || []).map((x) => ({ ...x, part: t.mode })) });
  if (state.check) all.push({ kind: "check", d: state.check.date, t: 0, rec: state.check, qs: (state.check.results || []).map((x) => ({ ...x, part: "check" })) });
  const days = new Map();
  for (const e of all) {
    if (e.d < from || e.d > to) continue;
    const qs = e.qs.filter(keep);
    if (!qs.length && (rungs || mistakesOnly)) continue;
    if (!days.has(e.d)) days.set(e.d, []);
    days.get(e.d).push({ kind: e.kind, rec: e.rec, t: e.t, qs });
  }
  return [...days.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([d, entries]) => ({ d, entries: entries.sort((a, b) => b.t - a.t) }));
}

// ------------------------------------------------------------------ backups
/** Whole days since the last backup, or null if there has never been one. */
export const daysSince = (day, today) => (day ? Math.round((new Date(`${today}T12:00:00`) - new Date(`${day}T12:00:00`)) / 864e5) : null);
/** A backup is due once the child has practised on 3 days and there has been none for 30 days (or ever). */
export function backupDue(daysPractised, lastBackup, today) {
  const d = daysSince(lastBackup, today);
  return daysPractised >= 3 && (d === null || d >= 30);
}

/** How one answer is saved in a lesson (state.sessions[].items / .review), for the Grown-ups search and the conference report. */
export function answerRecord(r, Q, base = {}) {
  const out = { ...base, correct: r.correct, tries: r.tries ?? 1, hints: r.hints || 0, walked: !!r.walked, trapParents: r.trapParents || [] };
  if (r.method) out.method = r.method;
  return { ...out, q: String(Q.q), a: String(Q.a), given: String(r.given ?? "") };
}
