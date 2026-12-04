import { test, eq, ok } from "./harness.js";
import { RUNG, AREAS } from "../skills.js";
import { placeFromCheck } from "../ladder.js";
import { sessionNote, weekPlan, niceDate } from "../report.js";

const ids = Object.keys(RUNG);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const GENDER = /\b(he|she|his|her|him|hers|himself|herself)\b/i;

function randomSession(i) {
  const main = pick(ids);
  const items = Array.from({ length: 5 }, (_, k) => {
    const Q = RUNG[main].gen();
    const m = Q.methods ? pick(Q.methods) : undefined;
    return { rung: main, part: ["together", "turn", "turn", "turn", "finish"][k], correct: Math.random() > 0.4, tries: 1 + Math.floor(Math.random() * 2),
      hints: Math.floor(Math.random() * 3), walked: Math.random() > 0.7, trapParents: Q.traps.slice(0, 1).map((t) => t.parent), method: m };
  });
  return { id: "s" + i, num: i + 1, date: "2026-12-09", mins: 14, main, review: [{ rung: pick(ids), correct: true }], items, done: true };
}

test("noGenderedWords in notes and plans", () => {
  for (let i = 0; i < 50; i++) {
    const s = randomSession(i);
    const n = sessionNote(s, { name: "Sam" });
    ok(!GENDER.test(n.text), "note: " + n.text.match(GENDER)?.[0] + " in " + n.text);
    const check = AREAS.map((area) => ({ area, kind: pick(["right", "unsure", "slip", "gap"]) }));
    const { rungs, start } = placeFromCheck(check);
    const p = weekPlan({ check, session: s, rungs, start, name: "Sam", startDate: "2026-12-10", topics: [] });
    ok(!GENDER.test(p.text), "plan: " + p.text.match(GENDER)?.[0]);
  }
});
test("homeIsOne", () => { const n = sessionNote(randomSession(1), { name: "Sam" }); ok(typeof n.home === "string" && n.home.length > 10); });
test("home is stable for the same session", () => { const s = randomSession(2); eq(sessionNote(s, { name: "A" }).home, sessionNote(s, { name: "A" }).home); });
test("noteMentionsMain", () => { const s = randomSession(3); ok(sessionNote(s, { name: "Sam" }).title.includes(RUNG[s.main].name)); });
test("note has understood and help lists", () => { const n = sessionNote(randomSession(4), { name: "Sam" }); ok(n.understood.length >= 1 && n.help.length >= 1); });
test("note uses the method note", () => {
  const s = randomSession(5);
  s.items = [{ rung: "md3", part: "finish", correct: true, tries: 1, hints: 0, walked: false, trapParents: [], method: { t: "I counted in 7s", sound: true, note: "still counting in 7s, not yet recalling the fact" } }];
  s.main = "md3";
  ok(sessionNote(s, { name: "Sam" }).text.includes("still counting in 7s"));
});
test("planShape", () => {
  const check = AREAS.map((area) => ({ area, kind: "slip" }));
  const { rungs, start } = placeFromCheck(check);
  const p = weekPlan({ check, session: randomSession(6), rungs, start, name: "Sam", startDate: "2026-12-10", topics: [] });
  eq(p.days.map((d) => d.kind), ["app", "home", "app", "home", "app", "home", "fun"]);
  eq(p.days.map((d) => d.date), ["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16"]);
  ok(p.days.every((d) => d.text && !/undefined|NaN/.test(d.text)));
});
test("planDates cross a month end", () => {
  const check = AREAS.map((area) => ({ area, kind: "slip" }));
  const { rungs, start } = placeFromCheck(check);
  const p = weekPlan({ check, session: randomSession(7), rungs, start, name: "Sam", startDate: "2026-12-29", topics: [] });
  eq(p.days[6].date, "2027-01-04");
});
test("niceDate", () => eq(niceDate("2026-12-09"), "Wed 9 Dec"));
test("no gendered words in any home activity or slip text", () => {
  for (const r of Object.values(RUNG)) {
    r.home.forEach((h) => ok(!GENDER.test(h), `${r.id} home: ${h}`));
    for (let i = 0; i < 40; i++) r.gen().traps.forEach((t) => ok(t.parent && !GENDER.test(t.parent), `${r.id} trap: ${t.parent}`));
  }
});

// ---------------------------------------------------------------- levels in the note (design §5.9)
const base = (extra) => ({ id: "lv1", num: 3, date: "2026-12-09", mins: 14, main: "as3", review: [], done: true,
  items: [{ rung: "as3", part: "turn", correct: true, tries: 1, hints: 0, walked: false, trapParents: [] }], ...extra });
test("note says when the level went up", () => {
  const n = sessionNote(base({ levelStart: 1, levelEnd: 2 }), { name: "Sam" });
  ok(/Moved up to core level in "Carrying and exchanging"/.test(n.text), n.text);
});
test("note says when the level went back down", () => {
  const n = sessionNote(base({ levelStart: 3, levelEnd: 2 }), { name: "Sam" });
  ok(/back to core level/.test(n.text), n.text);
});
test("note mentions the level it stayed at", () => {
  const n = sessionNote(base({ levelStart: 3, levelEnd: 3 }), { name: "Sam" });
  ok(/challenge level/.test(n.text), n.text);
});
test("note mentions a challenge question", () => {
  const got = sessionNote(base({ challenge: { rung: "as4", correct: true } }), { name: "Sam" });
  ok(/challenge question/i.test(got.text) && /got it/.test(got.text), got.text);
  const tried = sessionNote(base({ challenge: { rung: "as4", correct: false } }), { name: "Sam" });
  ok(/Tried a challenge question/.test(tried.text) && !/got it/.test(tried.text), tried.text);
});
test("old session records without levels still make a note", () => {
  const n = sessionNote(base({}), { name: "Sam" });
  ok(n.text.length > 20 && !/undefined/.test(n.text));
});
