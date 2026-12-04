import { test, eq, ok } from "./harness.js";
import { check } from "../checker.js";
import { AREAS, LADDERS, RUNG, ENTRY, TOPICS } from "../skills.js";
import { plain } from "../checker.js";

const N = 300;
const BAD = /NaN|undefined|null|\[object/;
const txt = (Q) => JSON.stringify({ q: Q.q, a: Q.a, steps: Q.steps, traps: Q.traps, methods: Q.methods });

test("five areas with ladders", () => { eq(AREAS, ["pv", "as", "md", "fr", "mw"]); AREAS.forEach((a) => ok(LADDERS[a].length >= 4, a)); });
test("entry rungs exist", () => Object.values(ENTRY).forEach((id) => ok(RUNG[id], id)));
test("every rung has a name and 3+ home activities", () => Object.values(RUNG).forEach((r) => ok(r.name && r.home.length >= 3, r.id)));

function selfCheck(r, L) {
  for (let i = 0; i < N; i++) {
    const Q = L ? r.gen(L) : r.gen();
    const tag = `${r.id} L${L || 2}`;
    ok(typeof Q.q === "string" && Q.q && Q.a !== undefined && String(Q.a) !== "", `${tag} empty q/a`);
    ok(!BAD.test(txt(Q)), `${tag} bad text: ${txt(Q).slice(0, 200)}`);
    ok(check(String(Q.a), String(Q.a), Q.q, { strict: Q.strict }), `${tag} answer fails own check: ${Q.a}`);
    ok(Q.steps.length >= 2, `${tag} needs 2+ steps`);
    Q.steps.filter((s) => s.a !== undefined).forEach((s) => ok(check(String(s.a), String(s.a)), `${tag} step answer ${s.a}`));
    const last = Q.steps[Q.steps.length - 1];
    ok(last.a !== undefined && String(last.a) === String(Q.a), `${tag} last step must give the answer (${last.a} vs ${Q.a})`);
    Q.steps.forEach((s) => ok(s.say && s.why !== undefined, `${tag} step needs say+why`));
    if (Q.shade) ok(Q.shade.parts >= 2 && +Q.a >= 0 && +Q.a <= Q.shade.parts, `${tag} shade`);
    for (const t of Q.traps) ok(!check(String(t.v), String(Q.a), Q.q, { strict: Q.strict }), `${tag} trap equals the answer: ${t.v} = ${Q.a} in ${Q.q}`);
    if (Q.methods) {
      ok(Q.methods.length >= 3 && Q.methods.length <= 4, `${tag} 3-4 methods`);
      ok(Q.methods.some((m) => m.sound), `${tag} one sound method`);
      ok(Q.methods.some((m) => /not sure/i.test(m.t) && !m.sound), `${tag} not sure`);
    }
  }
}
const distinct = (r, L, n = N) => { let d = 0; for (let i = 0; i < n; i++) if (r.gen(L).q !== r.gen(L).q) d++; return d; };

for (const r of Object.values(RUNG)) {
  test(`genSelfCheck ${r.id}`, () => selfCheck(r));
  test(`twin ${r.id}`, () => { const d = distinct(r, 2); ok(d >= 200, `${r.id} only ${d}/${N} different`); });
  for (const L of [1, 3]) {
    test(`genSelfCheck ${r.id} level ${L}`, () => selfCheck(r, L));
    test(`twin ${r.id} level ${L}`, () => { const d = distinct(r, L); ok(d >= 150, `${r.id} L${L} only ${d}/${N} different`); });
  }
  test(`levels differ ${r.id}`, () => {
    const a = new Set(Array.from({ length: 200 }, () => r.gen(1).q)), b = Array.from({ length: 200 }, () => r.gen(3).q);
    const same = b.filter((q) => a.has(q)).length;
    ok(same < 20, `${r.id}: ${same}/200 challenge questions also appear at warm-up`);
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

// ---------------------------------------------------------------- levels and Stage 5 (design §5.9)
const nums = (q) => (plain(q).replace(/(\d)\u00a0(?=\d{3})/g, "$1").replace(/(\d) (?=\d{3}\b)/g, "$1").match(/−?\d+/g) || []).map((x) => +x.replace("−", "-"));
const sample = (id, L, n = N) => Array.from({ length: n }, () => RUNG[id].gen(L));

test("every area has Stage 5 stretch rungs above its Stage 4 rungs", () => {
  for (const a of AREAS) {
    const st = LADDERS[a].map((r) => r.stage);
    ok(st.includes(5), `${a} has no stretch rung`);
    ok(st.every((s, i) => i === 0 || s >= st[i - 1]), `${a} stretch rungs must come last: ${st}`);
    ok(LADDERS[a].every((r) => r.stage === 4 || r.stage === 5), `${a} stage tags`);
  }
});
test("stretch rungs are not entry rungs or class topics", () => {
  Object.values(ENTRY).forEach((id) => eq(RUNG[id].stage, 4));
  TOPICS.forEach((t) => t.rungs.forEach((id) => eq(RUNG[id].stage, 4)));
});
test("the stretch list matches the design", () => {
  const names = Object.values(RUNG).filter((r) => r.stage === 5).map((r) => r.id);
  eq(names, ["pv7", "pv8", "as7", "md7", "md8", "fr7", "fr8", "mw5"]);
});

test("warm-up tables stay at 5 or below; challenge tables reach 12 or use a box", () => {
  for (const id of ["md1", "md2", "md3"]) {
    for (const Q of sample(id, 1)) {
      const small = /×/.test(Q.q) ? Math.min(...nums(Q.q)) <= 5 : +String(Q.a) <= 5;
      ok(small, `${id} L1 too big: ${plain(Q.q)} = ${Q.a}`);
    }
    const hard = sample(id, 3);
    ok(hard.some((Q) => /☐/.test(Q.q)), `${id} L3 never asks for a missing factor`);
    ok(hard.some((Q) => nums(Q.q).some((n) => n === 11 || n === 12) || /☐/.test(Q.q)), `${id} L3 never goes past 10`);
  }
});
test("challenge carrying goes past 99 or exchanges twice", () => {
  for (const Q of sample("as3", 3)) {
    const [x, y] = nums(Q.q);
    ok(x >= 100 || x + y >= 100, `as3 L3 too easy: ${plain(Q.q)}`);
  }
});
test("challenge 3-digit subtraction exchanges across a zero, addition crosses 1 000", () => {
  for (const Q of sample("as4", 3)) {
    const [x, y] = nums(Q.q);
    if (/\+/.test(Q.q)) ok(x + y >= 1000, `as4 L3 add: ${plain(Q.q)}`);
    else ok(/0/.test(String(x).slice(1, -1)) || String(x).slice(-1) === "0", `as4 L3 sub needs a zero to exchange across: ${plain(Q.q)}`);
  }
});
test("warm-up adding uses a smaller second number", () => {
  for (const id of ["as2", "as3", "as4"]) for (const Q of sample(id, 1)) {
    const [x, y] = nums(Q.q);
    ok(String(y).length < String(x).length, `${id} L1: ${plain(Q.q)}`);
  }
});
test("2-digit × 2-digit answers are right", () => {
  for (const L of [1, 2, 3]) for (const Q of sample("md8", L)) {
    const [x, y] = nums(Q.q);
    ok(x >= 10 && y >= 10 && x <= 99 && y <= 99, `md8 sizes ${plain(Q.q)}`);
    eq(+String(Q.a).replace(/\D/g, ""), x * y);
  }
});
test("short division answers are right", () => {
  for (const L of [1, 2, 3]) for (const Q of sample("md7", L)) {
    const [n, d] = nums(Q.q);
    const want = n % d ? `${Math.floor(n / d)} r ${n % d}` : String(Math.floor(n / d));
    eq(String(Q.a), want);
  }
});
test("negative-number answers are right and some are below zero", () => {
  let neg = 0;
  for (const L of [1, 2, 3]) for (const Q of sample("pv8", L)) { const v = +String(Q.a).replace("−", "-"); ok(Number.isInteger(v), Q.a); if (v < 0) neg++; ok(Q.pad === "neg", "pv8 needs the − key"); }
  ok(neg > 100, `only ${neg} negative answers`);
});
test("decimal rung uses the decimal key and tenths", () => {
  for (const L of [1, 2, 3]) for (const Q of sample("fr8", L, 100)) ok(["dec", "frac"].includes(Q.pad), `fr8 pad ${Q.pad}`);
});
test("checker accepts negatives typed with the pad and one-digit comma decimals", () => {
  ok(check("−3", "−3")); ok(check("-3", "−3")); ok(!check("3", "−3")); ok(check("0,7", "0.7")); ok(check("1 000", "1 000"));
});

test("decimal questions are marked exactly (no estimate tolerance)", () => {
  ok(!check("0.25", "0.2", "Write 1/5 as a decimal."));
  ok(!check("0.7", "0.75", "Write 3/4 as a decimal."));
  ok(check("0.75", "0.75", "Write 3/4 as a decimal."));
});
test("fraction words are spelled out, never 5ths", () => {
  for (const L of [1, 2, 3]) for (const Q of sample("fr7", L, 200)) ok(!/\d+ths/.test(txt(Q)), plain(Q.steps[0].say));
});
test("2-digit × 2-digit never splits off a zero", () => {
  for (const L of [1, 2, 3]) for (const Q of sample("md8", L)) { const [x, y] = nums(Q.q); ok(x % 10 && y % 10, plain(Q.q)); }
});
test("rounding-up word problems read naturally", () => {
  for (const Q of sample("md5", 3)) ok(!/Each of the/.test(Q.q), plain(Q.q));
});
test("estimate check lines never round a number to 0", () => {
  for (const id of ["as2", "as3", "as4", "as7"]) for (const L of [1, 2, 3]) for (const Q of sample(id, L, 100)) {
    const w = plain(Q.steps.at(-1).why);
    ok(!/about 0 \+|\+ 0\.$/.test(w), `${id} L${L}: ${w}`);
  }
});
test("change with one item asks about that item, not a plural", () => {
  for (const Q of sample("mw2", 3)) {
    const m = plain(Q.q).match(/buys an? ([a-zA-Z ]+?) at/);
    if (m) ok(Q.steps[0].ask === `Cost of the ${m[1]}?`, `${Q.steps[0].ask} / ${plain(Q.q)}`);
  }
});
