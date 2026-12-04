import { test, eq, ok } from "./harness.js";
import { RUNG, ENTRY, AREAS, LADDERS } from "../skills.js";
import { classify, placeFromCheck, recordFinish, recordMissRun, nextMainSkill, reviewPicks, strongestArea, levelOf, nextLevel, reviewLevel, afterReview, challengeFor } from "../ladder.js";

const all = (kind) => AREAS.map((area) => ({ area, kind }));

test("classify", () => {
  eq(classify({ correct: true, methodSound: true, hasMethod: true }), "right");
  eq(classify({ correct: true, methodSound: false, hasMethod: true }), "unsure");
  eq(classify({ correct: false, methodSound: true, hasMethod: true }), "slip");
  eq(classify({ correct: false, methodSound: false, hasMethod: true }), "gap");
  eq(classify({ correct: true, hasMethod: false }), "right");
  eq(classify({ correct: false, hasMethod: false }), "gap");
});

test("placeNoBaby: all right starts above the entry rung, never rung 1", () => {
  const { start, rungs } = placeFromCheck(all("right"));
  for (const a of AREAS) {
    ok(RUNG[start[a]].n >= Math.min(RUNG[ENTRY[a]].n + 1, LADDERS[a].length), `${a} start ${start[a]}`);
    ok(RUNG[start[a]].n > 1, a);
    ok(rungs[ENTRY[a]].secured && rungs[ENTRY[a]].how === "check", `${a} entry secured`);
    ok(!rungs[start[a]]?.secured, `${a} start not secured`);
  }
});
test("placeGap: as gap starts at as2 with as1 secured", () => {
  const { start, rungs } = placeFromCheck([{ area: "as", kind: "gap" }]);
  eq(start.as, "as2"); ok(rungs.as1.secured); ok(!rungs.as2?.secured);
});
test("placeSlip/unsure: start at entry, below secured", () => {
  const { start, rungs } = placeFromCheck([{ area: "md", kind: "slip" }, { area: "fr", kind: "unsure" }]);
  eq(start.md, "md3"); eq(start.fr, "fr3"); ok(rungs.md2.secured && rungs.fr2.secured); ok(!rungs.md3?.secured);
});
test("place clamps to the top rung (mw right → mw4)", () => {
  const { start } = placeFromCheck([{ area: "mw", kind: "right" }]);
  eq(start.mw, "mw4");
});
test("place gap never goes below rung 1", () => {
  const { start } = placeFromCheck([{ area: "fr", kind: "gap" }]);
  eq(start.fr, "fr1");
});

test("promoteTwoDays", () => {
  let r = {};
  const win = { correct: true, hints: 0, methodSound: true };
  ({ rungs: r } = recordFinish(r, "as4", { ...win, date: "2026-12-01" }));
  let res = recordFinish(r, "as4", { ...win, date: "2026-12-01" });
  ok(!res.promoted && !res.rungs.as4.secured, "same day twice is not promoted");
  res = recordFinish(res.rungs, "as4", { ...win, date: "2026-12-03" });
  ok(res.promoted && res.rungs.as4.secured && res.rungs.as4.how === "earned", "two days promotes");
});
test("hintBlocksWin", () => {
  const res = recordFinish({}, "as4", { correct: true, hints: 1, methodSound: true, date: "2026-12-01" });
  eq(res.rungs.as4?.wins || [], []);
});
test("unsound method blocks win", () => {
  const res = recordFinish({}, "as4", { correct: true, hints: 0, methodSound: false, date: "2026-12-01" });
  eq(res.rungs.as4?.wins || [], []);
});
test("recordFinish does not mutate input", () => {
  const r = {}; recordFinish(r, "as4", { correct: true, hints: 0, methodSound: true, date: "2026-12-01" }); eq(r, {});
});

test("missRunReview", () => {
  eq(recordMissRun({}, "md4", 3).reviewRung, "md3");
  eq(recordMissRun({}, "md4", 2).reviewRung, null);
  eq(recordMissRun({}, "md1", 3).reviewRung, null);
});

const placed = () => placeFromCheck([{ area: "pv", kind: "right" }, { area: "as", kind: "gap" }, { area: "md", kind: "slip" }, { area: "fr", kind: "right" }, { area: "mw", kind: "slip" }]);
test("nextPrefersUnsecuredLast", () => {
  const { rungs, start } = placed();
  eq(nextMainSkill({ rungs, start, lastMain: "fr4", topics: ["tt"] }), "fr4");
});
test("nextPrefersTopic", () => {
  const { rungs, start } = placed();
  eq(nextMainSkill({ rungs, start, lastMain: null, topics: ["fr"] }), "fr4");
});
test("nextWeakestArea", () => {
  const { rungs, start } = placed();
  eq(nextMainSkill({ rungs, start, lastMain: null, topics: [] }), "as2");
});
test("next moves on after lastMain is secured", () => {
  const { rungs, start } = placed();
  rungs.as2 = { secured: true, how: "earned", wins: [] };
  eq(nextMainSkill({ rungs, start, lastMain: "as2", topics: [] }), "as3");
});
test("coming-soon topics are ignored", () => {
  const { rungs, start } = placed();
  eq(nextMainSkill({ rungs, start, lastMain: null, topics: ["time"] }), "as2");
});
test("all secured returns null", () => {
  const rungs = Object.fromEntries(Object.keys(RUNG).map((id) => [id, { secured: true }]));
  eq(nextMainSkill({ rungs, start: {}, lastMain: null, topics: [] }), null);
});

test("reviewPicks: mistakes first, then secured rungs", () => {
  const { rungs } = placed();
  const p = reviewPicks({ rungs, mistakes: ["m1"], n: 3 });
  eq(p.length, 3); eq(p[0], { kind: "mistake", key: "m1" });
  ok(p.slice(1).every((x) => x.kind === "rung" && rungs[x.id].secured), "rest are secured rungs");
});
test("reviewPicks with strongestArea uses that area", () => {
  const { rungs } = placed();
  const p = reviewPicks({ rungs, mistakes: [], n: 2, strongestArea: "pv" });
  ok(p.every((x) => RUNG[x.id].area === "pv"), JSON.stringify(p));
});
test("strongestArea picks the most secured", () => {
  const { rungs } = placed();
  ok(["pv", "fr"].includes(strongestArea(rungs)));
});

// ---------------------------------------------------------------- levels (design §5.9)
test("levelOf: new rung starts at warm-up, secured defaults to challenge, saved level wins", () => {
  eq(levelOf({}, "as3"), 1);
  eq(levelOf({ as3: { secured: true } }, "as3"), 3);
  eq(levelOf({ as3: { secured: false, level: 2 } }, "as3"), 2);
});
test("nextLevel: up after 2 right in a row, down after a miss, clamped 1..3", () => {
  eq(nextLevel({ level: 1, run: 0 }, true), { level: 1, run: 1 });
  eq(nextLevel({ level: 1, run: 1 }, true), { level: 2, run: 0 });
  eq(nextLevel({ level: 3, run: 1 }, true), { level: 3, run: 2 });
  eq(nextLevel({ level: 2, run: 1 }, false), { level: 1, run: 0 });
  eq(nextLevel({ level: 1, run: 0 }, false), { level: 1, run: 0 });
});
test("review level stays between core and challenge", () => {
  eq(reviewLevel({ secured: true }), 3);
  eq(reviewLevel({ secured: true, level: 1 }), 2);
  eq(reviewLevel({ secured: true, level: 2 }), 2);
  eq(afterReview({ secured: true, level: 2 }, true), 3);
  eq(afterReview({ secured: true, level: 3 }, false), 2);
  eq(afterReview({ secured: true, level: 2 }, false), 2);
});
test("a warm-up Finish never counts as a win", () => {
  const r1 = recordFinish({}, "as3", { correct: true, hints: 0, methodSound: true, date: "2026-12-01", level: 1 });
  eq(r1.rungs.as3.wins, []);
  const r2 = recordFinish(r1.rungs, "as3", { correct: true, hints: 0, methodSound: true, date: "2026-12-01", level: 2 });
  eq(r2.rungs.as3.wins, ["2026-12-01"]);
  const r3 = recordFinish(r2.rungs, "as3", { correct: true, hints: 0, methodSound: true, date: "2026-12-02", level: 3 });
  ok(r3.promoted && r3.rungs.as3.secured);
});
test("recordFinish keeps a saved level", () => {
  const r = recordFinish({ as3: { secured: false, wins: [], level: 2 } }, "as3", { correct: false, hints: 1, date: "2026-12-01", level: 2 });
  eq(r.rungs.as3.level, 2);
});
test("challengeFor: challenge level of today's rung, or the next rung up when already at challenge", () => {
  eq(challengeFor({ as3: { level: 2 } }, "as3"), { id: "as3", level: 3 });
  eq(challengeFor({ as3: { level: 3 } }, "as3"), { id: "as4", level: 2 });
  const top = LADDERS.mw.at(-1).id;
  eq(challengeFor({ [top]: { level: 3 } }, top), { id: top, level: 3 });
});

const stage4 = () => Object.fromEntries(Object.values(RUNG).filter((r) => r.stage === 4).map((r) => [r.id, { secured: true, how: "earned", wins: [] }]));
test("stretch rungs wait until every Stage 4 rung is secured", () => {
  const rungs = stage4();
  delete rungs.fr6;
  eq(nextMainSkill({ rungs, start: {}, lastMain: null, topics: [] }), "fr6");
});
test("with Stage 4 done, the next skill is the lowest stretch rung in the weakest area", () => {
  const rungs = stage4();
  rungs.pv7 = { secured: true }; rungs.as7 = { secured: true }; rungs.md7 = { secured: true }; rungs.fr7 = { secured: true };
  eq(nextMainSkill({ rungs, start: {}, lastMain: null, topics: [] }), "mw5");
  rungs.mw5 = { secured: true };
  eq(nextMainSkill({ rungs, start: {}, lastMain: null, topics: [] }), "pv8");
});

test("a rung already in progress (wins but no saved level) starts at core", () => {
  eq(levelOf({ as3: { secured: false, wins: ["2026-12-02"] } }, "as3"), 2);
});
