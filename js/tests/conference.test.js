import { test, eq, ok } from "./harness.js";
import { RUNG } from "../skills.js";
import { conferenceReport, reportText, outcome, answers } from "../conference.js";

const GENDER = /\b(he|she|his|her|him|hers|himself|herself)\b/i;
const noQuotes = (t) => t.replace(/“[^”]*”/g, "");
const Q = (rung, o = {}) => { const g = RUNG[rung].gen(2); return { rung, part: "turn", correct: true, tries: 1, hints: 0, walked: false, trapParents: [], q: String(g.q), a: String(g.a), given: String(g.a), ...o }; };
const lesson = (id, date, main, items, o = {}) => ({ id, num: 1, date, mins: 15, main, review: [], items, done: true, levelStart: 2, levelEnd: 2, ...o });
const slip = "gave the digit instead of its value (e.g. 4 instead of 400)";

test("conference: how each answer was reached", () => {
  eq([{ correct: true, tries: 1 }, { correct: true, tries: 2 }, { correct: true, hints: 1 }, { correct: true, walked: true }, { correct: false }, { skipped: true }].map(outcome),
    ["alone", "retry", "hinted", "walked", "missed", "skipped"]);
});

test("conference: worked-together questions aren't counted, review, challenge and tests are", () => {
  const s = lesson("a", "2026-12-02", "pv3", [Q("pv3", { part: "together" }), Q("pv3"), Q("pv3", { part: "finish" })], { review: [Q("pv1")], challenge: { ...Q("pv4"), level: 3 } });
  const t = { id: "t", date: "2026-12-03", mode: "test", done: true, items: [Q("as4", { level: 2 })] };
  const a = answers({ from: "2026-12-01", to: "2026-12-07", sessions: [s, lesson("b", "2026-11-01", "pv3", [Q("pv3")])], tests: [t] });
  eq(a.map((x) => x.part), ["review", "turn", "finish", "challenge", "test"]);
});

const period = [
  ...["2026-12-01", "2026-12-03", "2026-12-05"].map((d, k) => lesson(`p${k}`, d, "pv3", [Q("pv3"), Q("pv3"), Q("pv3", { part: "finish", method: { t: "I looked at which place the digit is in", sound: true } })])),
  lesson("f1", "2026-12-04", "pv4", [Q("pv4", { correct: false, given: "4", trapParents: [slip] }), Q("pv4", { walked: true }), Q("pv4", { part: "twin" }), Q("pv4", { correct: false, given: "x<3", trapParents: [slip] }), Q("pv4", { hints: 1, method: { t: "I guessed", sound: false } })]),
  lesson("f2", "2026-12-06", "md2", [Q("md2"), Q("md2"), Q("md2"), Q("md2", { tries: 2 })]),
];
const earlier = Array.from({ length: 4 }, (_, k) => lesson(`e${k}`, `2026-11-2${k}`, "pv3", [Q("pv3"), Q("pv3", { correct: false, given: "9" }), Q("pv3", { hints: 2 })]));
const R = conferenceReport({ name: "Ama", from: "2026-12-01", to: "2026-12-14", sessions: [...earlier, ...period], tests: [], rungs: { pv3: { secured: true, wins: ["2026-12-03", "2026-12-05"] } } });
const T = reportText(R);

test("conference: seven sections and a closing question", () => {
  const h = R.sections.map((s) => s.h);
  ok(["1.", "2.", "3.", "4.", "5.", "6.", "7."].every((p) => h.some((x) => x.startsWith(p))) && h.includes("A question to ask"), h.join(" | "));
  ok(/Cambridge Primary Stage 4/.test(R.header) && /1 December 2026 to 14 December 2026/.test(R.header), R.header);
});
test("conference: strengths come from what was done alone, including a secured skill", () => {
  ok(/Ama secured <b>Thousands<\/b>/.test(R.sections[0].html), R.sections[0].text);
  ok(/Thousands: secured/.test(R.sections[1].text) && /picked a sound method 3 of 4 times/.test(R.sections[1].text), R.sections[1].text);
});
test("conference: support quotes the typed answer and the app's slip as a hypothesis", () => {
  const s = R.sections[2].text;
  ok(/Compare and order/.test(s) && /2 not right/.test(s) && /hypothesis/.test(s) && s.includes("gave the digit instead of its value") && /x<3|“4”/.test(s), s);
  ok(/after a walk-through, Ama got the similar question alone once/.test(s), s);
  ok(!/Multiplying|times tables/i.test(R.sections[2].h) && !/Times tables/.test(s.split("\n")[0]), "one retry in four isn't a support need");
});
test("conference: progress compares the period before, and the plan checks with Test myself", () => {
  ok(/before \(/.test(R.sections.find((x) => x.h.startsWith("5.")).text), "overall comparison");
  ok(/Test myself/.test(R.sections.find((x) => x.h.startsWith("6.")).text), "check without hints");
});
test("conference: names the child and never says he or she", () => {
  ok(!GENDER.test(noQuotes(T)), T.match(new RegExp(`.{40}${GENDER.source}.{20}`, "i"))?.[0]);
  const anon = reportText(conferenceReport({ name: "", from: "2026-12-01", to: "2026-12-14", sessions: period }));
  ok(!GENDER.test(noQuotes(anon)) && !/What Your child/.test(anon), "no name");
});
test("conference: home help uses the skill's own activity and a fresh sample question", () => {
  const h = R.sections.find((x) => x.h.startsWith("7.")).text;
  ok(RUNG.pv4.home.some((a) => h.includes(a)) && /sample question/.test(h), h);
});
test("conference: thin or empty records give a shorter report", () => {
  const thin = conferenceReport({ name: "Ama", from: "2026-12-01", to: "2026-12-14", sessions: [period[0]] });
  ok(thin.short && /shorter report/.test(reportText(thin)) && /isn't enough earlier work/.test(reportText(thin)));
  const none = conferenceReport({ name: "Ama", from: "2026-12-01", to: "2026-12-14", sessions: [] });
  ok(none.short && /no lessons or tests/.test(reportText(none)));
});
test("conference: typed answers and names are escaped, dates can come in either order", () => {
  const bad = conferenceReport({ name: "<b>X</b>", from: "2026-12-14", to: "2026-12-01", sessions: [lesson("z", "2026-12-02", "pv3", [Q("pv3", { correct: false, given: "<img src=x onerror=alert(1)>" }), Q("pv3", { correct: false, given: "<script>" })])] });
  const html = bad.sections.map((s) => s.html).join("");
  ok(!/<img|<script|<b>X/.test(html), "escaped");
  ok(/1 December 2026 to 14 December 2026/.test(bad.header), bad.header);
});
test("conference: every skill gives a report without errors", () => {
  for (const id of Object.keys(RUNG)) {
    const s = [lesson("r1", "2026-12-02", id, [Q(id), Q(id, { correct: false, given: "1" }), Q(id, { hints: 2 }), Q(id, { walked: true }), Q(id, { part: "twin" })])];
    const t = reportText(conferenceReport({ name: "Kofi", from: "2026-12-01", to: "2026-12-14", sessions: s }));
    ok(!/undefined|NaN|Infinity|\[object/.test(t), `${id}: ${t.match(/.{30}(undefined|NaN|Infinity|\[object).{10}/)?.[0]}`);
    ok(!GENDER.test(noQuotes(t)), `${id} pronoun: ${noQuotes(t).match(new RegExp(`.{40}${GENDER.source}.{20}`, "i"))?.[0]}`);
  }
});
test("conference: a skill already secured is kept secure, not 'secured' again", () => {
  const miss = (d, k) => lesson(`s${k}`, d, "pv3", [Q("pv3", { correct: false, given: "1", trapParents: [slip] }), Q("pv3", { correct: false, given: "2" }), Q("pv3")]);
  const r = conferenceReport({ name: "Ama", from: "2026-12-01", to: "2026-12-14", sessions: ["2026-12-02", "2026-12-04"].map(miss), rungs: { pv3: { secured: true, wins: ["2026-12-02", "2026-12-04"] } } });
  const plan = r.sections.find((x) => x.h.startsWith("6.")).text;
  ok(/Thousands/.test(plan) && !/Goal: secure it/.test(plan) && /keep it secure/i.test(plan), plan);
});
test("conference: the first step to listen for is labelled as from a similar question", () => {
  const s = R.sections[2].text;
  ok(/Listen for a first step like this one from a similar question/.test(s) && !/Listen for the first step:/.test(s), s);
});
test("conference: the example slip is one where the typed answer differs", () => {
  const same = Q("pv4", { correct: false }), diff = Q("pv4", { correct: false, given: "7777" });
  const r = conferenceReport({ name: "Ama", from: "2026-12-01", to: "2026-12-14", sessions: [lesson("x", "2026-12-02", "pv4", [same, diff, Q("pv4", { correct: false })])] });
  ok(/answered “7777”/.test(r.sections[2].text), r.sections[2].text);
});

// Fix pass: records shaped the way the app really saves them.
// A first wrong answer adds one automatic hint (question.js), so a second-try fix has tries 2, hints 1.
const fixed2 = (o = {}) => Q("md2", { tries: 2, hints: 1, ...o });
const walkedRec = (o = {}) => Q("pv4", { correct: false, walked: true, tries: 2, hints: 1, given: "7", ...o });
const one = (items, o = {}) => conferenceReport({ name: "Ama", from: "2026-12-01", to: "2026-12-14", sessions: [lesson("z", "2026-12-02", items[0].rung, items)], ...o });

test("conference fix: the automatic hint after a first miss doesn't hide a second-try fix", () => {
  eq([fixed2(), fixed2({ hints: 2 }), walkedRec(), Q("md2", { hints: 1 })].map(outcome), ["retry", "hinted", "walked", "hinted"]);
  const r = one([fixed2(), fixed2(), Q("md2"), ...Array.from({ length: 13 }, () => Q("md2"))]);
  ok(/put it right on the second try in 2 of 2 cases/.test(r.sections.find((x) => x.h.startsWith("4.")).text), r.sections.find((x) => x.h.startsWith("4.")).text);
});
test("conference fix: a walk-through is counted as a walk-through and worded in order", () => {
  const r = one([walkedRec(), walkedRec(), Q("pv4"), Q("pv4")]);
  const s = r.sections[2].text;
  ok(/2 walked through step by step/.test(s) && /answered “7”, then was walked through it/.test(s) && !/after a step-by-step walk-through/.test(s), s);
});
test("conference fix: lessons saved before question text existed don't make up examples", () => {
  const old = (o = {}) => { const x = Q("pv4", o); delete x.q; delete x.a; delete x.given; return x; };
  const t = reportText(one([old(), old({ correct: false }), old({ correct: false }), old(), old()]));
  ok(!/“”|‘’|no answer/.test(t), t);
});
test("conference fix: a secured skill that still slips isn't also the headline strength", () => {
  const miss = (d, k) => lesson(`s${k}`, d, "pv3", [Q("pv3", { correct: false, given: "1" }), Q("pv3", { correct: false, given: "2" }), Q("pv3")]);
  const r = conferenceReport({ name: "Ama", from: "2026-12-01", to: "2026-12-14", sessions: ["2026-12-02", "2026-12-04"].map(miss), rungs: { pv3: { secured: true, wins: ["2026-12-02", "2026-12-04"] } } });
  ok(!/A strength:.*Thousands/.test(r.sections[0].text), r.sections[0].text);
  ok(/Thousands: secured.*slips still showed up/.test(r.sections[1].text), r.sections[1].text);
});
test("conference fix: 'keeps coming back' only for the skill lessons are on now", () => {
  const plan = (main) => conferenceReport({ name: "Ama", from: "2026-12-01", to: "2026-12-14",
    sessions: [lesson("a", "2026-12-02", "pv4", [Q("pv4", { correct: false, given: "1" }), Q("pv4", { correct: false, given: "2" })], { t0: 1 }), lesson("b", "2026-12-03", main, [Q(main)], { t0: 2 })] }).sections.find((x) => x.h.startsWith("6.")).text;
  ok(/keeps coming back to this skill/.test(plan("pv4")), plan("pv4"));
  ok(!/keeps coming back to this skill/.test(plan("md2")) && /My Mistakes/.test(plan("md2")), plan("md2"));
});
test("conference fix: the challenge level is claimed only from the item's own level", () => {
  const noLevel = one(Array.from({ length: 4 }, () => Q("md2")), {}).sections, tag = (x) => x.map((s) => s.text).join("\n");
  const lv3 = conferenceReport({ name: "Ama", from: "2026-12-01", to: "2026-12-14", sessions: [lesson("z", "2026-12-02", "md2", Array.from({ length: 4 }, () => Q("md2")), { levelEnd: 3 })] }).sections;
  ok(!/challenge level/.test(tag(lv3)), "levelEnd alone isn't evidence");
  const own = conferenceReport({ name: "Ama", from: "2026-12-01", to: "2026-12-14", sessions: [lesson("z", "2026-12-02", "md2", Array.from({ length: 4 }, () => Q("md2", { level: 3 })))] }).sections;
  ok(/challenge level/.test(tag(own)) && !/challenge level/.test(tag(noLevel)), tag(own));
});
test("conference fix: 'secured in this period' needs the securing win in the period", () => {
  const r = conferenceReport({ name: "Ama", from: "2026-11-01", to: "2026-11-14", sessions: [lesson("z", "2026-11-10", "pv3", [Q("pv3"), Q("pv3")])], rungs: { pv3: { secured: true, wins: ["2026-11-10", "2026-11-20"] } } });
  ok(!/secured/i.test(r.sections[0].text + r.sections[1].text), r.sections[1].text);
});
test("conference fix: skipped questions are counted as skipped in the priority", () => {
  const t = { id: "t", date: "2026-12-03", t0: 5, mode: "test", done: true, items: [Q("pv4", { correct: false, skipped: true, given: "" }), Q("pv4", { correct: false, skipped: true, given: "" }), Q("pv4"), Q("pv4"), Q("pv4")] };
  const r = conferenceReport({ name: "Ama", from: "2026-12-01", to: "2026-12-14", tests: [t] });
  ok(/2 of 5 were skipped/.test(r.sections[0].text) && !/needed a hint/.test(r.sections[0].text) && !/did 0 lessons/.test(r.sections[0].text), r.sections[0].text);
});
test("conference fix: answers from one day stay in the order they were done", () => {
  const l = lesson("L", "2026-12-02", "pv3", [Q("pv3", { tag: "L1" }), Q("pv3", { tag: "L2" })], { t0: 100 });
  const t = { id: "T", date: "2026-12-02", t0: 200, mode: "test", done: true, items: [Q("as4", { tag: "T1" }), Q("as4", { tag: "T2" })] };
  eq(answers({ from: "2026-12-01", to: "2026-12-07", sessions: [l], tests: [t] }).map((x) => x.tag), ["L1", "L2", "T1", "T2"]);
});
test("conference fix: one skipped or missed question reads as singular", () => {
  const t = { id: "t", date: "2026-12-03", t0: 5, mode: "test", done: true, items: [Q("pv4", { correct: false, skipped: true, given: "" }), Q("pv4", { correct: false, given: "1" }), Q("pv4", { correct: false, given: "2" })] };
  const s = conferenceReport({ name: "Ama", from: "2026-12-01", to: "2026-12-14", tests: [t] }).sections[0].text;
  ok(/2 of 3 weren't right, and 1 of 3 was skipped/.test(s), s);
});

// Deferred minors (v7)
test("conference v7: home sample questions don't ask to tap on paper", () => {
  for (let i = 0; i < 25; i++) {
    const r = one([Q("fr3", { correct: false, given: "1" }), Q("fr3", { correct: false, given: "9" })]);
    const h = r.sections.find((x) => x.h.startsWith("7.")).text;
    ok(!/\btap\b/i.test(h.replace(/Try this:[^\n]*/, "")), h);
  }
});
test("conference v7: a Test myself stopped early still counts what was answered", () => {
  const t = { id: "t", date: "2026-12-03", t0: 5, mode: "test", done: false, items: [Q("pv4"), Q("pv4", { correct: false, given: "1" })] };
  eq(answers({ from: "2026-12-01", to: "2026-12-14", tests: [t] }).length, 2);
  const s = conferenceReport({ name: "Ama", from: "2026-12-01", to: "2026-12-14", tests: [t, { ...t, id: "u", items: [] }] }).sections[0].text;
  ok(/1 Test myself \(stopped early\)/.test(s), s);
});
test("conference v7: the first check counts as having seen a skill and an area", () => {
  const check = { date: "2026-11-20", results: [{ area: "md", rung: "md2", q: "q", a: "a", given: "a", correct: true, kind: "secure" }] };
  const sess = [lesson("a", "2026-12-02", "md2", [Q("md2"), Q("md2"), Q("md2")])];
  const r = conferenceReport({ name: "Ama", from: "2026-12-01", to: "2026-12-14", sessions: sess, check });
  ok(!/New:/.test(r.sections[1].text), r.sections[1].text);
  const r2 = conferenceReport({ name: "Ama", from: "2026-12-01", to: "2026-12-14", sessions: [lesson("a", "2026-12-02", "pv3", [Q("pv3")])], check });
  const p = r2.sections.find((x) => x.h.startsWith("5.")).text;
  ok(/Only tried in the first check: Multiplying and dividing/.test(p) && !/Not practised yet:[^\n]*Multiplying/.test(p), p);
});
test("conference v7: skills placed by the first check are shown apart from ones secured in lessons", () => {
  const r = conferenceReport({ name: "Ama", from: "2026-12-01", to: "2026-12-14", sessions: [lesson("a", "2026-12-02", "pv3", [Q("pv3")])],
    rungs: { pv1: { secured: true, how: "check", wins: [] }, pv2: { secured: true, how: "check", wins: [] }, pv3: { secured: true, how: "earned", wins: ["2026-11-02", "2026-11-04"] } } });
  const p = r.sections.find((x) => x.h.startsWith("5.")).text;
  ok(/Place value: 3 of 6 \(2 placed by the first check\)/.test(p), p);
});
