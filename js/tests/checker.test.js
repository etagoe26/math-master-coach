import { test, eq, ok } from "./harness.js";
import { check, diagnose } from "../checker.js";
import { money, grp } from "../format.js";

const cases = [
  ["3472", "3 472", true], ["3,472", "3 472", true], ["3 472", "3 472", true], ["3471", "3 472", false],
  ["GH₵4.50", "GH₵4.50", true], ["4.5", "GH₵4.50", true], ["4,50", "GH₵4.50", true], ["450", "GH₵4.50", false],
  ["₵4.50", "GH₵4.50", true], ["4.50 cedis", "GH₵4.50", true], ["GH₵20", "GH₵20", true], ["20", "GH₵20", true],
  ["3/4", "3/4", true], ["14 r 2", "14 r 2", true], ["14r2", "14 r 2", true], ["14 remainder 2", "14 r 2", true],
  ["14", "14 r 2", false], ["14 r 3", "14 r 2", false], ["6", "6", true], ["10 000", "10 000", true],
];
for (const [u, a, want] of cases) test(`check(${u} vs ${a}) = ${want}`, () => eq(check(u, a), want));
test("check strict 6/8 vs 3/4 is false", () => eq(check("6/8", "3/4", "", { strict: true }), false));
test("diagnose returns trap message", () => eq(diagnose("4", "4 000", "", { traps: [{ v: 4, msg: "X" }] }), "X"));
test("money formats", () => { eq(money(4.5), "GH₵4.50"); eq(money(20), "GH₵20"); eq(money(0.5), "GH₵0.50"); });
test("grp groups thousands with a space", () => { eq(grp(3472).replace(/ /g, " "), "3 472"); eq(grp(472), "472"); eq(grp(10000).replace(/ /g, " "), "10 000"); });
test("checker accepts grp output", () => ok(check(grp(3472), "3 472")));
