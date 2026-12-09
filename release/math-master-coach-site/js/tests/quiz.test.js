import { test, eq, ok } from "./harness.js";
import { check } from "../checker.js";
import { RUNG } from "../skills.js";
import { COUNTS, MIN_BANK, spreadTopics, tierMix, buildTest, byTopic, dayList, quickRange, searchDays, lessonQuestions, backupDue, daysSince, answerRecord } from "../quiz.js";

for (const r of Object.values(RUNG)) {
  test(`question bank ${r.id}: at least ${MIN_BANK} different questions`, () => {
    const qs = new Set();
    for (let k = 0; k < 600; k++) qs.add(r.gen(1 + (k % 3)).q);
    ok(qs.size >= MIN_BANK, `${r.id} (${r.name}) only ${qs.size}`);
  });
}

test("question counts are multiples of 20", () => ok(COUNTS[0] === 20 && COUNTS.every((n) => n % 20 === 0)));
test("skills spread evenly", () => {
  const sp = spreadTopics(["a", "b", "c"], 40), c = {};
  sp.forEach((x) => (c[x] = (c[x] || 0) + 1));
  ok(sp.length === 40 && Math.max(...Object.values(c)) - Math.min(...Object.values(c)) <= 1, JSON.stringify(c));
});
test("test level mix: 5 warm-up, 10 core, 5 challenge out of 20", () => {
  const m = tierMix(20);
  eq([1, 2, 3].map((L) => m.filter((x) => x === L).length), [5, 10, 5]);
});
test("a 60-question test has no repeats and every answer is accepted", () => {
  const t = buildTest(["fr5", "pv3", "md2"], 60, (id, L) => RUNG[id].gen(L));
  ok(t.length === 60 && new Set(t.map((x) => x.Q.q)).size === 60, "repeats");
  ok(t.every((x) => check(String(x.Q.a), String(x.Q.a), x.Q.q, { strict: x.Q.strict })), "answer not accepted");
});
test("scores per skill", () => eq(byTopic([{ rung: "a", correct: true }, { rung: "b", correct: false }, { rung: "a", correct: false }]),
  [{ rung: "a", right: 1, total: 2 }, { rung: "b", right: 0, total: 1 }]));
test("day list across a month end, newest first", () => eq(dayList("2026-11-29", "2026-12-02"), ["2026-12-02", "2026-12-01", "2026-11-30", "2026-11-29"]));
test("this week starts on Monday; this month on the 1st", () => {
  eq(quickRange("week", "2026-12-06"), ["2026-11-30", "2026-12-06"]);
  eq(quickRange("month", "2026-12-06")[0], "2026-12-01");
});

const S = {
  sessions: [
    { done: true, date: "2026-12-05", t0: 5, num: 1, main: "pv3", mins: 14, review: [{ rung: "as4", correct: false }],
      items: [{ rung: "pv3", part: "turn", correct: true, q: "Q1", a: "1", given: "1" }, { rung: "pv3", part: "finish", correct: false, q: "Q2", a: "2", given: "3" }] },
    { done: false, date: "2026-12-05", main: "pv3", review: [], items: [{ rung: "pv3", part: "turn", correct: true }] },
  ],
  tests: [{ date: "2026-12-06", t0: 9, mode: "test", rungs: ["fr5"], items: [{ rung: "fr5", correct: false, q: "Q3", a: "4", given: "" }], done: true }],
  check: { date: "2026-12-01", results: [{ rung: "pv3", correct: true }] },
};
test("lesson questions include the review and the challenge", () => {
  eq(lessonQuestions({ review: [{ rung: "a" }], items: [{ rung: "b", part: "turn" }], challenge: { rung: "c" } }).map((q) => q.part), ["review", "turn", "challenge"]);
});
test("search: by day, newest first; unfinished lessons left out", () => {
  const d = searchDays(S, "2026-12-01", "2026-12-06");
  eq(d.map((x) => x.d), ["2026-12-06", "2026-12-05", "2026-12-01"]);
  eq(d[1].entries.length, 1);
  eq(d[1].entries[0].qs.length, 3);
});
test("search: only mistakes", () => eq(searchDays(S, "2026-12-05", "2026-12-05", { mistakesOnly: true })[0].entries[0].qs.length, 2));
test("search: one skill", () => {
  const d = searchDays(S, "2026-12-01", "2026-12-06", { rungs: new Set(["fr5"]) });
  eq(d.length, 1); eq(d[0].entries[0].kind, "test");
});

test("backup reminder: not before 3 days of practice", () => ok(!backupDue(2, null, "2026-12-06")));
test("backup reminder: never backed up", () => ok(backupDue(3, null, "2026-12-06")));
test("backup reminder: 29 days is fine, 30 is due", () => {
  ok(!backupDue(10, "2026-11-07", "2026-12-06"), "29 days");
  ok(backupDue(10, "2026-11-06", "2026-12-06"), "30 days");
  eq(daysSince("2026-12-06", "2026-12-06"), 0);
});
test("answerRecord: review answers keep the walk-through, method, slips and level", () => {
  const r = answerRecord({ correct: false, tries: 2, hints: 1, walked: true, trapParents: ["rounded the wrong way"], method: { t: "I rounded", sound: true }, given: "7" }, { q: "Q?", a: 8 }, { rung: "pv5", part: "review", level: 3 });
  eq(r, { rung: "pv5", part: "review", level: 3, correct: false, tries: 2, hints: 1, walked: true, trapParents: ["rounded the wrong way"], method: { t: "I rounded", sound: true }, q: "Q?", a: "8", given: "7" });
  const s = answerRecord({ correct: true }, { q: "Q", a: "A" }, { rung: "pv5" });
  ok(s.tries === 1 && s.hints === 0 && s.walked === false && s.given === "" && !("method" in s), JSON.stringify(s));
});
