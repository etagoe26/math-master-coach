// Ladder rules (pure: no DOM, no storage). Decides where the child starts, when a rung is secured,
// and which skill each session teaches. See docs/design.md §5.1, §5.4 and §5.5.
import { AREAS, LADDERS, RUNG, ENTRY, TOPICS } from "./skills.js";

const copy = (rungs) => JSON.parse(JSON.stringify(rungs || {}));
const at = (area, n) => LADDERS[area][Math.max(1, Math.min(n, LADDERS[area].length)) - 1];

/** One check answer -> "right" | "unsure" | "slip" | "gap". */
export function classify({ correct, methodSound, hasMethod }) {
  if (!hasMethod) return correct ? "right" : "gap";
  if (correct) return methodSound ? "right" : "unsure";
  return methodSound ? "slip" : "gap";
}

/** Starting rung per area from the 5-question check. Rungs below the start count as secured. */
export function placeFromCheck(results) {
  const rungs = {}, start = {};
  for (const { area, kind } of results) {
    const entry = RUNG[ENTRY[area]].n;
    const s = kind === "right" ? entry + 1 : kind === "gap" ? entry - 2 : entry;
    const startRung = at(area, s);
    start[area] = startRung.id;
    for (const r of LADDERS[area]) if (r.n < startRung.n) rungs[r.id] = { secured: true, how: "check", wins: [] };
  }
  return { rungs, start };
}

/** A Finish answer. A "win" = correct, no hints, sound method. Wins on 2 different days secure the rung. */
// A win only counts at core level or above (design §5.9).
export function recordFinish(rungs, rungId, { correct, hints, methodSound, date, level = 2 }) {
  const out = copy(rungs);
  const rec = out[rungId] || { secured: false, wins: [] };
  rec.wins = rec.wins || [];
  if (correct && hints === 0 && methodSound !== false && level >= 2 && !rec.wins.includes(date)) rec.wins.push(date);
  let promoted = false;
  if (!rec.secured && rec.wins.length >= 2) { rec.secured = true; rec.how = "earned"; promoted = true; }
  out[rungId] = rec;
  return { rungs: out, promoted };
}

/** After 3 misses in a row on a rung, the rung below goes into the next review. */
export function recordMissRun(rungs, rungId, missesInRow) {
  const r = RUNG[rungId];
  const below = missesInRow >= 3 && r.n > 1 ? at(r.area, r.n - 1).id : null;
  return { rungs: copy(rungs), reviewRung: below };
}

const securedCount = (rungs, area, stage) => LADDERS[area].filter((r) => (!stage || r.stage === stage) && rungs[r.id]?.secured).length;
const lowestUnsecured = (rungs, ids) =>
  ids.map((id) => RUNG[id]).filter((r) => !rungs[r.id]?.secured)
    .sort((a, b) => a.n - b.n || AREAS.indexOf(a.area) - AREAS.indexOf(b.area))[0]?.id || null;

/** The area with the most secured rungs (ties: AREAS order). */
export function strongestArea(rungs) {
  return [...AREAS].sort((a, b) => securedCount(rungs, b) - securedCount(rungs, a) || AREAS.indexOf(a) - AREAS.indexOf(b))[0];
}

/** Which rung the next session teaches (null when everything is secured). Stage 5 waits for all of Stage 4. */
export function nextMainSkill({ rungs = {}, start = {}, lastMain = null, topics = [] }) {
  if (lastMain && RUNG[lastMain] && !rungs[lastMain]?.secured) return lastMain;
  const ticked = TOPICS.filter((t) => !t.soon && topics.includes(t.id)).flatMap((t) => t.rungs);
  const fromTopic = lowestUnsecured(rungs, ticked);
  if (fromTopic) return fromTopic;
  for (const stage of [4, 5]) {
    const areas = [...AREAS].sort((a, b) => securedCount(rungs, a, stage) - securedCount(rungs, b, stage) || AREAS.indexOf(a) - AREAS.indexOf(b));
    for (const area of areas) {
      const id = lowestUnsecured(rungs, LADDERS[area].filter((r) => r.stage === stage).map((r) => r.id));
      if (id) return id;
    }
  }
  return null;
}

// ---------------------------------------------------------------- levels inside a rung (design §5.9)
// 1 warm-up, 2 core, 3 challenge.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** The rung's saved level. New rungs start at warm-up; a rung already in progress (saved before levels existed) at core; secured ones at challenge. */
export const levelOf = (rungs, id) => rungs?.[id]?.level ?? (rungs?.[id]?.secured ? 3 : rungs?.[id] ? 2 : 1);
/** After one Your-turn answer: up one after 2 right in a row (first try, no hints), down one after a miss. */
export function nextLevel({ level, run }, good) {
  if (!good) return { level: clamp(level - 1, 1, 3), run: 0 };
  if (run + 1 >= 2 && level < 3) return { level: level + 1, run: 0 };
  return { level, run: run + 1 };
}
/** Review of a secured rung: its saved level, kept between core and challenge. */
export const reviewLevel = (rec) => clamp(rec?.level ?? 3, 2, 3);
export const afterReview = (rec, correct) => clamp(reviewLevel(rec) + (correct ? 1 : -1), 2, 3);
/** The bonus challenge question: today's rung at challenge, or the next rung up at core when already at challenge. */
export function challengeFor(rungs, id) {
  const r = RUNG[id];
  if (levelOf(rungs, id) < 3) return { id, level: 3 };
  const up = LADDERS[r.area][r.n];
  return up ? { id: up.id, level: 2 } : { id, level: 3 };
}

/**
 * Quick-review picks: open mistakes first, then secured rungs (spaced review).
 * With `strongestArea` (first session), the review comes from that area so the session opens with a win.
 */
export function reviewPicks({ rungs = {}, mistakes = [], n = 3, strongestArea: area = null, extra = [] }) {
  const out = [];
  for (const id of extra) if (out.length < n && RUNG[id]) out.push({ kind: "rung", id });
  for (const key of mistakes) if (out.length < n) out.push({ kind: "mistake", key });
  const secured = Object.keys(rungs).filter((id) => rungs[id]?.secured && RUNG[id] && (!area || RUNG[id].area === area));
  // Prefer the highest secured rung in each area (the most useful to keep fresh), then the rest.
  const sorted = secured.sort((a, b) => RUNG[b].n - RUNG[a].n || Math.random() - 0.5);
  const tops = AREAS.map((ar) => sorted.find((id) => RUNG[id].area === ar)).filter(Boolean);
  const pool = area ? sorted : [...tops.sort(() => Math.random() - 0.5), ...sorted.filter((id) => !tops.includes(id))];
  for (const id of pool) if (out.length < n && !out.some((o) => o.id === id)) out.push({ kind: "rung", id });
  return out;
}
