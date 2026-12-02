import { test, eq, ok } from "./harness.js";
import { check } from "../checker.js";
import { AREAS, LADDERS, RUNG, ENTRY, TOPICS } from "../skills.js";

const N = 300;
const BAD = /NaN|undefined|null|\[object/;
const txt = (Q) => JSON.stringify({ q: Q.q, a: Q.a, steps: Q.steps, traps: Q.traps, methods: Q.methods });

test("five areas with ladders", () => { eq(AREAS, ["pv", "as", "md", "fr", "mw"]); AREAS.forEach((a) => ok(LADDERS[a].length >= 4, a)); });
test("entry rungs exist", () => Object.values(ENTRY).forEach((id) => ok(RUNG[id], id)));
test("every rung has a name and 3+ home activities", () => Object.values(RUNG).forEach((r) => ok(r.name && r.home.length >= 3, r.id)));

for (const r of Object.values(RUNG)) {
  test(`genSelfCheck ${r.id}`, () => {
    for (let i = 0; i < N; i++) {
      const Q = r.gen();
      ok(typeof Q.q === "string" && Q.q && Q.a !== undefined && String(Q.a) !== "", `${r.id} empty q/a`);
      ok(!BAD.test(txt(Q)), `${r.id} bad text: ${txt(Q).slice(0, 200)}`);
      ok(check(String(Q.a), String(Q.a), Q.q, { strict: Q.strict }), `${r.id} answer fails own check: ${Q.a}`);
      ok(Q.steps.length >= 2, `${r.id} needs 2+ steps`);
      Q.steps.filter((s) => s.a !== undefined).forEach((s) => ok(check(String(s.a), String(s.a)), `${r.id} step answer ${s.a}`));
      const last = Q.steps[Q.steps.length - 1];
      ok(last.a !== undefined && String(last.a) === String(Q.a), `${r.id} last step must give the answer (${last.a} vs ${Q.a})`);
      Q.steps.forEach((s) => ok(s.say && s.why !== undefined, `${r.id} step needs say+why`));
      if (Q.shade) ok(Q.shade.parts >= 2 && +Q.a >= 0 && +Q.a <= Q.shade.parts, `${r.id} shade`);
    }
  });
  test(`twin ${r.id}`, () => {
    let diff = 0;
    for (let i = 0; i < N; i++) if (r.gen().q !== r.gen().q) diff++;
    ok(diff >= 200, `${r.id} only ${diff}/${N} different`);
  });
  test(`methodsShape ${r.id}`, () => {
    for (let i = 0; i < 50; i++) {
      const Q = r.gen();
      if (!Q.methods) continue;
      ok(Q.methods.length >= 3 && Q.methods.length <= 4, "3-4 methods");
      ok(Q.methods.some((m) => m.sound), "one sound");
      ok(Q.methods.some((m) => /not sure/i.test(m.t) && !m.sound), "not sure");
    }
  });
}

test("genSanity: subtraction, remainders, change", () => {
  for (let i = 0; i < N; i++) {
    for (const id of ["as1", "as2", "as3", "as4", "as6", "mw2", "mw3"]) {
      const Q = RUNG[id].gen();
      const v = parseFloat(String(Q.a).replace(/GH₵| |\s/g, ""));
      ok(v >= 0, `${id} negative ${Q.a}`);
    }
    const Q = RUNG.md5.gen();
    ok(Q.check && Q.check.q * Q.check.d + Q.check.r === Q.check.n && Q.check.r < Q.check.d, "md5 remainder");
  }
});

test("topicsCover", () => TOPICS.filter((t) => !t.soon).forEach((t) => t.rungs.forEach((id) => ok(RUNG[id], `${t.id}:${id}`))));
test("topics include coming-soon items", () => ok(TOPICS.filter((t) => t.soon).length === 4));

test("carrying rungs carry from the ones and stay in range", () => {
  for (let i = 0; i < N; i++) {
    for (const id of ["as2", "as3"]) {
      const Q = RUNG[id].gen();
      const m = Q.q.replace(/ /g, "").match(/(\d+) ([+−]) (\d+)/);
      const [x, op, y] = [+m[1], m[2], +m[3]];
      if (op === "+") { ok(x + y <= 99, `${id} sum ${x}+${y}`); ok(((x % 10) + (y % 10) >= 10) === (id === "as3"), `${id} ones carry ${x}+${y}`); }
      else ok(((x % 10) < (y % 10)) === (id === "as3"), `${id} ones exchange ${x}-${y}`);
    }
  }
});
