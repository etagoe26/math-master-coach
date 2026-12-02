import { test, eq, ok } from "./harness.js";
import { RUNG, ENTRY, AREAS, LADDERS } from "../skills.js";
import { classify, placeFromCheck, recordFinish, recordMissRun, nextMainSkill, reviewPicks, strongestArea } from "../ladder.js";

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
