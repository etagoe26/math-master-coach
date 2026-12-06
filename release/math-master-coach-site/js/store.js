// Everything is stored on this device only, in localStorage. Nothing is ever sent anywhere.
export const KEY = "mathmaster.v1";

const pad = (n) => String(n).padStart(2, "0");
const fmtDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => fmtDate(new Date());

const freshCoach = () => ({ retries: 0, fixed: 0, sound: 0, challenges: 0, badges: {} });
export const fresh = () => ({
  v: 1, name: "", created: today(), lock: null,
  settings: { fingerDraws: true, penSeen: false, lastBackup: null, persisted: false },
  check: null,          // {date, results:[{area, rung, q, a, given, correct, method, kind}]}
  rungs: {},            // rungId -> {secured, how:"check"|"earned", wins:[dates], level?:1|2|3}
  start: {},            // area -> starting rungId
  sessions: [],         // session records (see report.js); only done:true count
  mistakes: {},         // key -> saved question + given answer
  reviewExtra: [],      // rungs to slip into the next review (after 3 misses in a row)
  topics: [], topicNote: "",
  tests: [],            // Test myself: [{id, date, t0, mode, n, s, mins, rungs, done, items:[{rung, level, q, a, given, correct, tries, hints, skipped}]}]
  plan: null,           // {made, startDate, ...weekPlan()}
  coach: freshCoach(),
  days: [],
  drawings: [],         // [{id, date, q, strokes}] last 20, thinned
});

/** Fill in any fields an older saved state is missing. */
export function merge(s) {
  const f = fresh();
  return { ...f, ...s, settings: { ...f.settings, ...(s.settings || {}) }, coach: { ...freshCoach(), ...(s.coach || {}), badges: { ...(s.coach?.badges || {}) } } };
}
export const serialize = (s) => JSON.stringify(s);
export function deserialize(str) {
  try {
    const s = JSON.parse(str);
    if (!s || s.v !== 1 || typeof s.rungs !== "object") return null;
    return merge(s);
  } catch { return null; }
}

function load() {
  try { return deserialize(localStorage.getItem(KEY)) || fresh(); } catch { return fresh(); }
}
export let state = load();

let timer;
export function save() { clearTimeout(timer); timer = setTimeout(saveNow, 150); }
/** Keep storage small: last 200 sessions, newest 60 mistakes, last 20 drawings, last 30 tests. */
export function capState(s) {
  if (s.sessions.length > 200) s.sessions = s.sessions.slice(-200);
  const keys = Object.keys(s.mistakes);
  if (keys.length > 60) {
    const keep = Object.values(s.mistakes).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 60);
    s.mistakes = Object.fromEntries(keep.map((m) => [m.key, m]));
  }
  if (s.drawings.length > 20) s.drawings = s.drawings.slice(-20);
  if (s.tests?.length > 30) s.tests = s.tests.slice(-30);
  return s;
}
/** Thin pen strokes to at most `max` points in total (first and last point of each stroke kept). */
export function thinStrokes(strokes, max = 800) {
  const total = strokes.reduce((n, s) => n + s.pts.length, 0);
  if (total <= max) return strokes;
  const k = Math.ceil(total / max);
  return strokes.map((s) => ({ ...s, pts: s.pts.filter((_, i) => i % k === 0 || i === s.pts.length - 1) }));
}
export let saveError = false;
export function saveNow() {
  try { localStorage.setItem(KEY, serialize(capState(state))); saveError = false; }
  catch (e) { saveError = true; console.warn("save failed", e); document.dispatchEvent(new CustomEvent("save-failed")); }
}
export function replaceState(s) { state = merge(s); saveNow(); }
export function resetState() { replaceState(fresh()); }

export const exportBackup = () => serialize(state);
export function importBackup(str) {
  const s = deserialize(str);
  if (!s) return false;
  replaceState(s);
  return true;
}

export function markDay() {
  const d = today();
  if (!state.days.includes(d)) { state.days.push(d); save(); }
}
export function streak(s = state) {
  const set = new Set(s.days);
  const d = new Date();
  if (!set.has(today())) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(fmtDate(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

// ------------------------------------------------------------------ mistakes
const strip = (Q) => JSON.parse(JSON.stringify(Q)); // drops functions (praise)
export const mistakeKey = (rungId, Q) => `${rungId}:${String(Q.q).replace(/<[^>]+>/g, "").slice(0, 80)}`;
export function recordMistake(rungId, Q, given) {
  const key = mistakeKey(rungId, Q);
  state.mistakes[key] = { ...strip(Q), key, rung: rungId, given: String(given ?? ""), date: today() };
  save();
  return key;
}
export function fixMistake(key) {
  if (state.mistakes[key]) { delete state.mistakes[key]; state.coach.fixed++; save(); }
}
export const openMistakes = () => Object.values(state.mistakes).sort((a, b) => (a.date < b.date ? -1 : 1));

export function saveDrawing(q, strokes) {
  if (!strokes?.length) return;
  state.drawings.push({ id: Date.now().toString(36), date: today(), q: String(q).replace(/<[^>]+>/g, "").slice(0, 160), strokes: thinStrokes(strokes, 800) });
  if (state.drawings.length > 20) state.drawings.splice(0, state.drawings.length - 20);
  save();
}

export const doneSessions = (s = state) => s.sessions.filter((x) => x.done);
