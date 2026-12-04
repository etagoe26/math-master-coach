// Tests for the final-review findings (each was red before its fix).
import { test, eq, ok } from "./harness.js";
import { RUNG } from "../skills.js";
import { _subSteps } from "../skills.js";
import { firstMissHint, togetherHint, answerField, stepHint, containsAnswer } from "../question.js";
import { thinStrokes, capState, fresh } from "../store.js";
import { sessionNote } from "../report.js";

const plain = (s) => String(s).replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/ /g, " ");
const hasNum = (text, a) => new RegExp(`(^|[^\\d/])${plain(a).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^\\d/]|$)`).test(plain(text));

test("I1: first-miss hint never shows the last (answer) step, even after the 💡 button", () => {
  for (const r of Object.values(RUNG)) for (let i = 0; i < 60; i++) {
    const Q = r.gen();
    for (let shown = 0; shown <= Q.steps.length; shown++) {
      const h = firstMissHint(Q, shown, null);
      ok(h.text !== Q.steps.at(-1).say, `${r.id}: hint is the answer step (shown=${shown})`);
    }
  }
});
test("I1: a trap message is used when there is one", () => {
  const Q = RUNG.md3.gen();
  eq(firstMissHint(Q, 0, "TRAP").text, "TRAP");
});

test("I2: Together hints never contain the step's own answer", () => {
  for (const r of Object.values(RUNG)) for (let i = 0; i < 60; i++) {
    const Q = r.gen();
    Q.steps.forEach((s, k) => {
      if (s.a === undefined) return;
      const h = togetherHint(s, k === Q.steps.length - 1);
      ok(!hasNum(h, s.a), `${r.id} step ${k}: hint "${plain(h)}" contains answer ${plain(s.a)}`);
    });
  }
});

test("I3: drawings that show the answer are marked reveals", () => {
  for (const id of ["pv5", "as1", "fr2", "fr6"]) for (let i = 0; i < 80; i++) {
    const Q = RUNG[id].gen();
    if (Q.visual && ["numberLine", "fracBars"].includes(Q.visual.kind)) ok(Q.visual.reveals, `${id} ${Q.visual.kind} not marked reveals`);
  }
});

test("I4: exchanging across a zero never prints a negative digit (503 − 167)", () => {
  const steps = _subSteps(503, 167);
  ok(!steps.some((s) => /[−-]1 is smaller|: -\d|: −\d/.test(plain(s.say))), steps.map((s) => plain(s.say)).join(" | "));
  eq(steps.map((s) => s.a).filter((x) => x !== undefined), [6, 3, 3]);
  for (const [x, y] of [[700, 258], [1000, 1], [402, 199]]) ok(!_subSteps(x, y).some((s) => /[−-]1 is smaller/.test(plain(s.say))), `${x}-${y}`);
});

test("I5: facts20 Together questions make sense", () => {
  for (let i = 0; i < 300; i++) {
    const Q = RUNG.as1.gen();
    const m = plain(Q.q).match(/(\d+) ([+−]) (\d+)/);
    const a = +m[1];
    for (const s of Q.steps) if (s.ask && /make 10/.test(s.ask)) eq(s.a, 10 - a, plain(Q.q));
    ok(!Q.steps.some((s) => s.ask && /jumping to the next 10/.test(s.ask)), "old nonsense prompt");
  }
});

test("I6: drawings are thinned to a point budget", () => {
  const big = [{ mode: "pen", color: "#000", size: 3, pts: Array.from({ length: 5000 }, (_, i) => [i % 1000, i / 5, 0.5]) }];
  const t = thinStrokes(big, 800);
  ok(t[0].pts.length <= 800 && t[0].pts.length >= 2, "points " + t[0].pts.length);
  eq(t[0].pts[0], big[0].pts[0]); eq(t[0].pts.at(-1), big[0].pts.at(-1));
});
test("I6: state is capped (sessions, mistakes, drawings)", () => {
  const s = fresh();
  s.sessions = Array.from({ length: 300 }, (_, i) => ({ id: "s" + i, done: true }));
  s.mistakes = Object.fromEntries(Array.from({ length: 100 }, (_, i) => [`k${i}`, { key: `k${i}`, date: `2026-01-${String((i % 28) + 1).padStart(2, "0")}` }]));
  s.drawings = Array.from({ length: 50 }, (_, i) => ({ id: i, strokes: [] }));
  const c = capState(s);
  ok(c.sessions.length <= 200 && c.sessions.at(-1).id === "s299", "sessions");
  ok(Object.keys(c.mistakes).length <= 60, "mistakes");
  ok(c.drawings.length <= 20 && c.drawings.at(-1).id === 49, "drawings");
});

test("I7: an unshaded bar is not an answer", () => {
  const host = document.createElement("div");
  const f = answerField(host, { shade: { parts: 4 } }, () => {});
  eq(f.value(), "");
  host.querySelector(".shade-part").click();
  eq(f.value(), "1");
});

test("note doesn't claim a similar question was tried when none was", () => {
  const s = { id: "x", num: 1, date: "2026-12-09", mins: 10, main: "as4", review: [], done: true,
    items: [{ rung: "as4", part: "finish", correct: false, tries: 2, hints: 1, walked: true, trapParents: [] }] };
  ok(!/similar one/.test(sessionNote(s, { name: "Sam" }).text));
  s.items.unshift({ rung: "as4", part: "turn", correct: false, tries: 2, hints: 1, walked: true, trapParents: [] }, { rung: "as4", part: "twin", correct: true, tries: 1, hints: 0, walked: false, trapParents: [] });
  ok(/similar one/.test(sessionNote(s, { name: "Sam" }).text));
});

test("grammar: no 'a exercise book'", () => {
  for (let i = 0; i < 300; i++) for (const id of ["mw1", "mw2"]) ok(!/\ba [aeiou]/i.test(plain(RUNG[id].gen().q)), plain(RUNG[id].gen().q));
});

// ---------------------------------------------------------------- second review (levels + Stage 5)
test("no hint step gives the answer away, at any level", () => {
  for (const r of Object.values(RUNG)) for (const L of [1, 2, 3]) for (let k = 0; k < 60; k++) {
    const Q = r.gen(L);
    for (let i = 0; i < Q.steps.length - 1; i++) {
      const h = stepHint(Q, i);
      ok(!containsAnswer(h, Q.a), `${r.id} L${L} hint ${i} shows ${Q.a}: ${h}`);
    }
  }
});
test("the first-miss hint uses the safe step text", () => {
  const Q = { a: "12", steps: [{ say: "Count in 3s: 3, 6, 9, 12.", why: "Break hard facts into easy ones." }, { say: "So 12.", why: "", a: "12" }] };
  eq(firstMissHint(Q, 0, null).text, "Break hard facts into easy ones.");
});
