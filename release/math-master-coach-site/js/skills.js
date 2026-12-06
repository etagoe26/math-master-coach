// Skill ladders for Cambridge Primary Stage 4 Number (with lower rungs to fill gaps).
// Every rung has a question generator. A generated question Q is:
//   { q, a, strict?, pad?, shade?, visual?, steps: [{say, why, ask?, a?}], traps: [{v, msg, parent}],
//     methods?: [{t, sound, note?}], praise?(given) -> string|null }
// steps: the worked example / hints, one at a time. Steps with `ask` are filled in by the child in
// "Together". The last step's `a` is always the final answer.
// The child never sees stage numbers: rungs are shown by name only.
import { grp, money, shuffle } from "./format.js";
import { check } from "./checker.js";

const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (arr) => arr[R(0, arr.length - 1)];
const NOT_SURE = { t: "I'm not sure", sound: false };
const GUESS = { t: "I guessed", sound: false };

export const NAMES = ["Ama", "Kofi", "Esi", "Kwame", "Akua", "Yaw", "Abena", "Kojo", "Efua", "Nii", "Adjoa", "Lucie", "Karim", "Sofia", "Malik"];
const two = () => { const a = pick(NAMES); let b; do b = pick(NAMES); while (b === a); return [a, b]; };

// Things with sensible prices in cedis (whole or 50-pesewa steps).
const SHOP = [
  { item: "exercise book", items: "exercise books", p: [3, 4, 5] },
  { item: "pencil", items: "pencils", p: [1, 1.5, 2] },
  { item: "eraser", items: "erasers", p: [1, 1.5, 2] },
  { item: "ruler", items: "rulers", p: [2, 2.5, 3] },
  { item: "box of crayons", items: "boxes of crayons", p: [6, 8, 10] },
  { item: "sachet of water", items: "sachets of water", p: [0.5, 1] },
  { item: "pack of plantain chips", items: "packs of plantain chips", p: [2, 3, 4] },
  { item: "bofrot", items: "bofrot", p: [1, 1.5, 2] },
  { item: "FanIce", items: "FanIce", p: [2, 3, 4] },
  { item: "mango", items: "mangoes", p: [2, 3, 5] },
];
const PLACES = ["at the school canteen", "at Makola Market", "at the provision shop", "at Accra Mall", "at the bookshop"];
const SNACKS = ["groundnuts", "sweets", "oranges", "toffees", "biscuits", "bofrot", "mangoes"];

// "What you got right" for whole-number answers: matching digits from the ones place up.
const PLACE_NAMES = ["ones", "tens", "hundreds", "thousands", "ten thousands", "hundred thousands"];
function digitPraise(given, answer) {
  const g = String(given).replace(/\D/g, ""), a = String(answer).replace(/\D/g, "");
  if (!g || !a || g === a || g.length !== a.length) return null;
  let k = 0;
  while (k < a.length && g[g.length - 1 - k] === a[a.length - 1 - k]) k++;
  if (k === 0) {
    const lead = g[0] === a[0] && a.length > 1;
    return lead ? `Your ${PLACE_NAMES[a.length - 1] || "first"} digit is right.` : null;
  }
  const names = PLACE_NAMES.slice(0, k);
  return `Your ${names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names.at(-1) : names[0]} ${k === 1 ? "digit is" : "digits are"} right.`;
}
const praiseNum = (answer) => (given) => digitPraise(given, answer);

// Column-addition steps with "why" lines, used for 2- and 3-digit sums.
function addSteps(x, y) {
  const s = [];
  const xs = String(x).split("").reverse().map(Number), ys = String(y).split("").reverse().map(Number);
  let carry = 0;
  const n = Math.max(xs.length, ys.length);
  for (let i = 0; i < n; i++) {
    const d = (xs[i] || 0) + (ys[i] || 0) + carry;
    const pn = PLACE_NAMES[i];
    const carryIn = carry ? ` + ${carry} carried` : "";
    carry = d >= 10 ? 1 : 0;
    s.push({ say: `Add the <b>${pn}</b>: ${xs[i] || 0} + ${ys[i] || 0}${carryIn} = ${d}.${carry ? ` Write ${d % 10}, carry 1 to the ${PLACE_NAMES[i + 1]}.` : ""}`,
      why: carry ? `10 ${pn} make 1 ${PLACE_NAMES[i + 1].replace(/s$/, "")}, so it moves to the next column.` : `We start with the smallest place and work left.`,
      ask: `${pn} digit of the answer?`, a: d % 10 });
  }
  if (carry) s.push({ say: "Write the last carried 1 at the front.", why: "It is a whole new place." });
  return s;
}
function subSteps(x, y) {
  const s = [];
  const xs = String(x).split("").reverse().map(Number), ys = String(y).split("").reverse().map(Number);
  // Work out the exchanges first, so a column that was a 0 and lent a ten shows as 9, never as −1.
  const top = [...xs], ex = [];
  for (let i = 0; i < xs.length; i++) {
    const bot = ys[i] || 0;
    if (top[i] < bot) {
      let j = i + 1;
      while (top[j] === 0) j++;
      top[j]--;
      for (let k = j - 1; k > i; k--) top[k] += 9;
      top[i] += 10;
      ex[i] = j;
    }
  }
  for (let i = 0; i < xs.length; i++) {
    const bot = ys[i] || 0, pn = PLACE_NAMES[i];
    if (i >= ys.length && top[i] === 0 && i === xs.length - 1) break;
    let say;
    if (ex[i] !== undefined) {
      const from = PLACE_NAMES[ex[i]];
      say = ex[i] === i + 1
        ? `<b>${pn}</b>: ${top[i] - 10} is smaller than ${bot}, so exchange 1 from the ${from}: ${top[i]} − ${bot} = ${top[i] - bot}.`
        : `<b>${pn}</b>: ${top[i] - 10} is smaller than ${bot}, and there are no ${PLACE_NAMES[i + 1]} to exchange. So exchange 1 of the ${from} into ${PLACE_NAMES[i + 1]}, then 1 ten into ones: ${top[i]} − ${bot} = ${top[i] - bot}.`;
    } else {
      const lent = top[i] !== xs[i];
      say = `<b>${pn}</b>: ${lent ? `after the exchange there ${top[i] === 1 ? "is" : "are"} ${top[i]}, so ` : ""}${top[i]} − ${bot} = ${top[i] - bot}.`;
    }
    s.push({ say, why: ex[i] !== undefined ? `1 ${PLACE_NAMES[i + 1].replace(/s$/, "")} is the same as 10 ${pn}, so the number doesn't change, it is just split differently.` : "Take away place by place, starting with the ones.",
      ask: `${pn} digit of the answer?`, a: top[i] - bot });
  }
  return s;
}
export const _subSteps = subSteps; // for tests
const finish = (steps, say, why, a) => [...steps, { say, why, a }];

const COLUMN_METHODS = (add) => [
  { t: add ? "I lined up the columns and carried" : "I lined up the columns and exchanged", sound: true },
  { t: "I split into hundreds, tens and ones", sound: true },
  { t: "I counted on", sound: true, note: "still counting on, which is slow for big numbers" },
  NOT_SURE,
];
const FACT_METHODS = (k) => [
  { t: "I just knew the fact", sound: true },
  { t: `I counted in ${k}s`, sound: true, note: `still counting in ${k}s, not yet recalling the fact` },
  { t: "I drew groups", sound: true, note: "drawing groups, not yet recalling the fact" },
  NOT_SURE,
];
const PLACE_METHODS = [{ t: "I looked at which place the digit is in", sound: true }, { t: "I counted the digits", sound: false }, GUESS, NOT_SURE];

// ------------------------------------------------------------------ place value
function digitValue(len) {
  const n = R(10 ** (len - 1), 10 ** len - 1);
  const ds = String(n).split("");
  let idx;
  do idx = R(0, len - 1); while (ds[idx] === "0" || (len >= 3 && idx === len - 1));
  const place = len - 1 - idx, val = +ds[idx] * 10 ** place;
  // Group thousands with a no-break space from the right (3 472, 45 678), keeping the highlight.
  const spaced = ds.map((d, i) => (i === idx ? `<b class="hl">${d}</b>` : d) + (len >= 4 && i < len - 1 && (len - 1 - i) % 3 === 0 ? "\u00a0" : "")).join("");
  return {
    q: `What is the <b>value</b> of the highlighted digit in ${spaced}?`, a: grp(val),
    visual: len <= 4 ? { kind: "blocks", th: Math.floor(n / 1000) % 10, h: Math.floor(n / 100) % 10, t: Math.floor(n / 10) % 10, o: n % 10, reveals: true } : undefined,
    steps: [
      { say: `Name the places from the right: ${PLACE_NAMES.slice(0, Math.max(4, len)).join(", ")}.`, why: "Each place is worth 10 times the place to its right." },
      { say: `The ${ds[idx]} is in the <b>${PLACE_NAMES[place]}</b> place.`, why: "Its position tells us what it is worth.", ask: `Which place? Type 1 for ones, 10 for tens, 100 for hundreds, 1000 for thousands${len >= 5 ? ", 10000 for ten thousands" : ""}.`, a: grp(10 ** place) },
      { say: `Value = ${ds[idx]} × ${grp(10 ** place)} = <b>${grp(val)}</b>.`, why: "A digit's value is the digit times its place.", a: grp(val) },
    ],
    traps: place > 0 ? [{ v: +ds[idx], msg: "That's the digit itself. What is it <b>worth</b> in its place?", parent: "gave the digit instead of its value (e.g. 4 instead of 400)" }] : [],
    methods: PLACE_METHODS,
  };
}
function partition3(L = 2) {
  if (L === 3) return partitionMixed();
  const h = R(1, 9), t = L === 1 ? R(1, 9) : R(0, 9), o = L === 1 ? R(1, 9) : R(0, 9), n = h * 100 + t * 10 + o;
  const parts = [h * 100, t * 10, o].filter(Boolean);
  return {
    q: `Write ${parts.join(" + ")} as one number.`, a: String(n),
    visual: { kind: "blocks", th: 0, h, t, o, reveals: true },
    steps: [
      { say: `${h * 100} means ${h} hundreds.`, why: "The hundreds digit goes first.", ask: "Hundreds digit?", a: h },
      { say: `${t ? t * 10 : "No"} tens${t ? ` means ${t} tens` : ", so write 0 in the tens place"}.`, why: "Every place needs a digit, even if it is 0.", ask: "Tens digit?", a: t },
      { say: `Put the digits together: <b>${n}</b>.`, why: "Hundreds, then tens, then ones.", a: String(n) },
    ],
    traps: t === 0 ? [{ v: h * 10 + o, msg: "Check the tens place. When there are no tens, we write a 0 there.", parent: "left out a zero placeholder (e.g. wrote 45 for 405)" }] : [],
    methods: PLACE_METHODS, praise: praiseNum(n),
  };
}
function compare4(L = 2) {
  if (L === 3) return greatestOf3(4);
  return compareN(4, L === 1 ? [3] : [0, 1, 2]);
}
function compareN(len, places) {
  const lo = 10 ** (len - 1), hi = 10 ** len - 1;
  const a = R(lo, hi);
  const diffPlace = pick(places);
  let b = a + (R(1, 9) * 10 ** diffPlace) * pick([1, -1]);
  if (b < lo || b > hi || b === a) b = a + 10 ** diffPlace * (a % 10 ** (diffPlace + 1) < 5 * 10 ** diffPlace ? 1 : -1);
  const sign = a > b ? ">" : "<";
  return {
    q: `Which sign goes in the box? ${grp(a)} ☐ ${grp(b)} <br><small>Use &lt; (is less than) or &gt; (is greater than).</small>`, a: sign === ">" ? "&gt;" : "&lt;",
    pad: "cmp",
    steps: (() => {
      const A = String(a), B = String(b);
      const i = [...A].findIndex((d, k) => d !== B[k]), pv = 10 ** (len - 1 - i);
      const da = +A[i], db = +B[i];
      return [
        { say: len >= 5 ? "Compare from the biggest place: ten thousands first, then thousands, then hundreds." : "Compare from the biggest place: thousands first, then hundreds, then tens.", why: "The biggest place matters most." },
        { say: `The first place that is different is the <b>${PLACE_NAMES[len - 1 - i]}</b>: ${da} and ${db}.`, why: "All the bigger places are the same, so this place decides.",
          ask: `Which place is the first to be different? Type ${len >= 5 ? "10000, " : ""}1000, 100, 10 or 1.`, a: grp(pv) },
        { say: `${da} ${da > db ? "&gt;" : "&lt;"} ${db}, so ${grp(a)} <b>${sign === ">" ? "&gt;" : "&lt;"}</b> ${grp(b)}. The open side faces the bigger number.`, why: "The sign opens towards the bigger number.", a: sign === ">" ? "&gt;" : "&lt;" },
      ];
    })(),
    traps: [],
    methods: [{ t: "I compared from the biggest place", sound: true }, { t: "I looked at the last digit", sound: false }, GUESS, NOT_SURE],
  };
}
function round4(L = 2) {
  if (L === 1) { let n; do n = R(101, 989); while (n % 10 === 0); return roundTo(n, 10, "ten"); }
  if (L === 3) {
    // The rounding rolls over into the next place: 3 962 -> 4 000, 4 397 -> 4 400.
    if (R(0, 1)) return roundTo(R(1, 8) * 1000 + 900 + R(50, 99), 100, "hundred");
    return roundTo(R(10, 98) * 100 + 90 + R(5, 9), 10, "ten");
  }
  const n = R(1001, 9989);
  const [p, name] = pick([[10, "ten"], [100, "hundred"], [1000, "thousand"]]);
  if (n % p === 0) return round4();
  return roundTo(n, p, name);
}
function roundTo(n, p, name) {
  const down = Math.floor(n / p) * p, look = Math.floor(n / (p / 10)) % 10, a = Math.round(n / p) * p;
  return {
    q: `Round ${grp(n)} to the nearest <b>${name}</b>.`, a: grp(a),
    visual: { kind: "numberLine", from: down, to: down + p, marks: [down, down + p / 2, down + p], point: n, reveals: true },
    steps: [
      { say: `${grp(n)} is between ${grp(down)} and ${grp(down + p)}.`, why: "Rounding means: which of these is it closer to?", ask: `Smaller ${name}?`, a: grp(down) },
      { say: `Look at the digit to the right of the ${name}s place: it is ${look}.`, why: "5 or more rounds up, 4 or less rounds down.", ask: "Which digit do we look at?", a: look },
      { say: `${look >= 5 ? "Round up" : "Round down"}: <b>${grp(a)}</b>.`, why: look >= 5 ? "It is halfway or past halfway." : "It is less than halfway.", a: grp(a) },
    ],
    traps: [{ v: a === down ? down + p : down, msg: `Look again at the digit just right of the ${name}s place: 5 or more rounds up.`, parent: "rounded the wrong way" }],
    methods: [{ t: "I looked at the next digit along", sound: true }, { t: "I used a number line in my head", sound: true }, GUESS, NOT_SURE],
    praise: (g) => (String(g).replace(/\D/g, "").length === String(a).length ? "You kept the right number of digits." : null),
  };
}
function regroup(L = 2) {
  if (L === 1) return tensIn(R(11, 99) * 10);
  if (L === 3) {
    const th = R(2, 9), h = R(0, 9), n = th * 1000 + h * 100;
    return {
      q: `${grp(n)} = ${th - 1} thousands and ☐ hundreds. What goes in the box?`, a: String(10 + h),
      visual: { kind: "blocks", th, h, t: 0, o: 0, reveals: true },
      steps: [
        { say: `${grp(n)} is ${th} thousands and ${h} hundreds, but the question only has ${th - 1} thousands.`, why: "Something has been swapped." },
        { say: "So 1 thousand has been changed into 10 hundreds.", why: "1 thousand = 10 hundreds: the amount doesn't change.", ask: "How many hundreds is 1 thousand?", a: 10 },
        { say: `10 + ${h} = <b>${10 + h}</b> hundreds.`, why: `Check: ${grp((th - 1) * 1000)} + ${grp((10 + h) * 100)} = ${grp(n)}.`, a: String(10 + h) },
      ],
      traps: [{ v: h, msg: "That's the hundreds digit. One of the thousands was swapped for 10 hundreds too.", parent: "didn't see that 1 thousand can be swapped for 10 hundreds" }],
      methods: [{ t: "I swapped 1 thousand for 10 hundreds", sound: true }, { t: "I took the hundreds digit", sound: false }, GUESS, NOT_SURE], praise: praiseNum(10 + h),
    };
  }
  const n = R(1100, 9899);
  if (R(0, 1)) {
    const hs = Math.floor(n / 100), rest = n % 100;
    return {
      q: `${grp(n)} = ☐ hundreds and ${rest} ones. What goes in the box?`, a: String(hs),
      visual: { kind: "blocks", th: Math.floor(n / 1000), h: Math.floor(n / 100) % 10, t: Math.floor(n / 10) % 10, o: n % 10, reveals: true },
      steps: [
        { say: `${grp(n)} has ${Math.floor(n / 1000)} thousands and ${Math.floor(n / 100) % 10} hundreds.`, why: "Find the big blocks first." },
        { say: `1 thousand = 10 hundreds, so ${Math.floor(n / 1000)} thousands = ${Math.floor(n / 1000) * 10} hundreds.`, why: "We are exchanging, not changing the amount.", ask: "How many hundreds in the thousands?", a: Math.floor(n / 1000) * 10 },
        { say: `${Math.floor(n / 1000) * 10} + ${Math.floor(n / 100) % 10} = <b>${hs}</b> hundreds.`, why: "Add the hundreds you already had.", a: String(hs) },
      ],
      traps: [{ v: Math.floor(n / 100) % 10, msg: "That's only the hundreds digit. Remember each thousand is also 10 hundreds.", parent: "forgot that 1 thousand = 10 hundreds when regrouping" }],
      methods: [{ t: "I changed the thousands into hundreds", sound: true }, { t: "I covered the last two digits", sound: true }, GUESS, NOT_SURE],
    };
  }
  return tensIn(Math.floor(n / 10) * 10);
}
function tensIn(m) {
  const ts = m / 10;
  return {
    q: `How many <b>tens</b> are in ${grp(m)} altogether?`, a: grp(ts),
    steps: [
      { say: m >= 1000 ? `Every 100 is 10 tens, and every 1 000 is 100 tens.` : "Every 100 is 10 tens.", why: "Tens are smaller pieces, so there are more of them." },
      { say: `Cover the ones digit of ${grp(m)}: what's left shows the tens.`, why: "Dividing by 10 moves each digit one place right.", ask: "Number left when you cover the 0?", a: grp(ts) },
      { say: `So ${grp(m)} = <b>${grp(ts)}</b> tens.`, why: "That is how many groups of 10 fit.", a: grp(ts) },
    ],
    traps: [{ v: Math.floor(m / 10) % 10, msg: "That's just the tens digit. Count all the tens, including the ones inside the hundreds and thousands.", parent: "counted only the tens digit, not all the tens" }],
    methods: [{ t: "I covered the ones digit", sound: true }, { t: "I divided by 10", sound: true }, GUESS, NOT_SURE],
  };
}
function tensOnes(L = 2) {
  if (L === 3) {
    const t = R(2, 8), o = R(11, 19), n = t * 10 + o;
    return { q: `What number is <b>${t} tens and ${o} ones</b>?`, a: String(n),
      visual: { kind: "blocks", th: 0, h: 0, t, o, reveals: true },
      steps: [
        { say: `${o} ones is more than 9, so make a ten: ${o} ones = 1 ten and ${o - 10} ones.`, why: "10 ones can be swapped for 1 ten.", ask: `How many ones are left after making a ten from ${o}?`, a: o - 10 },
        { say: `Now there are ${t} + 1 = ${t + 1} tens.`, why: "The new ten joins the other tens.", ask: "How many tens now?", a: t + 1 },
        { say: `${t + 1} tens and ${o - 10} ones = <b>${n}</b>.`, why: `Check: ${t * 10} + ${o} = ${n}.`, a: String(n) },
      ],
      traps: [{ v: +`${t}${o}`, msg: "More than 9 ones makes another ten. Swap 10 ones for 1 ten first.", parent: "wrote the digits side by side when there were more than 9 ones (e.g. 417 for 4 tens and 17 ones)" }],
      methods: PLACE_METHODS, praise: praiseNum(n) };
  }
  const t = L === 1 ? R(1, 5) : R(1, 9), o = R(0, 9), n = t * 10 + o;
  if (R(0, 1)) return {
    q: `${n} = ☐ tens and ${o} ones. What goes in the box?`, a: String(t),
    visual: { kind: "blocks", th: 0, h: 0, t, o, reveals: true },
    steps: [
      { say: `In ${n}, the left digit is the tens digit.`, why: "Each ten is a stick of 10 ones." },
      { say: `${n} has ${t} tens.`, why: `${t} × 10 = ${t * 10}, plus ${o} ones makes ${n}.`, a: String(t) },
    ], traps: [{ v: n, msg: "That's the whole number. How many <b>tens</b> are in it?", parent: "mixed up the number with its tens" }],
    methods: PLACE_METHODS,
  };
  const d = pick([t, o].filter(Boolean)), isT = d === t && (d !== o || R(0, 1));
  const val = isT ? t * 10 : o;
  const shown = isT ? `<b class="hl">${t}</b>${o}` : `${t}<b class="hl">${o}</b>`;
  return {
    q: `What is the <b>value</b> of the highlighted digit in ${shown}?`, a: String(val),
    visual: { kind: "blocks", th: 0, h: 0, t, o, reveals: true },
    steps: [
      { say: `The digit is in the <b>${isT ? "tens" : "ones"}</b> place.`, why: "The right digit is ones, the next is tens." },
      { say: `Its value is <b>${val}</b>.`, why: isT ? `${t} tens = ${t} × 10.` : "Ones are worth just themselves.", a: String(val) },
    ],
    traps: isT ? [{ v: t, msg: "That's the digit. What is it worth in the tens place?", parent: "gave the digit instead of its value" }] : [],
    methods: PLACE_METHODS,
  };
}

// ------------------------------------------------------------------ add and subtract
function facts20(L = 2) {
  if (L === 1) {
    if (R(0, 1)) {
      const a = R(1, 7), b = R(1, 10 - a);
      return { q: `${a} + ${b} = ?`, a: String(a + b),
        visual: { kind: "numberLine", from: 0, to: 10, marks: [0, 5, 10], jumps: [[a, a + b]], reveals: true },
        steps: [{ say: `Start at ${a} and jump on ${b}.`, why: "Adding means moving forward." }, { say: `${a} + ${b} = <b>${a + b}</b>.`, why: "Count on from the bigger number.", a: String(a + b) }],
        traps: [{ v: a + b - 1, msg: "Very close! Did you count the starting number as a jump?", parent: "counted the starting number when counting on (off by one)" }],
        methods: [{ t: "I just knew it", sound: true }, { t: "I counted on", sound: true, note: "still counting on for facts to 10" }, GUESS, NOT_SURE] };
    }
    const a = R(4, 10), b = R(1, a - 1);
    return { q: `${a} − ${b} = ?`, a: String(a - b),
      visual: { kind: "numberLine", from: 0, to: 10, marks: [0, 5, 10], jumps: [[a, a - b]], reveals: true },
      steps: [{ say: `Start at ${a} and jump back ${b}.`, why: "Subtracting means moving back." }, { say: `${a} − ${b} = <b>${a - b}</b>.`, why: `Check: ${a - b} + ${b} = ${a}.`, a: String(a - b) }],
      traps: [{ v: a + b, msg: "Check the sign: this one is a <b>take away</b>.", parent: "added when the question said subtract" }],
      methods: [{ t: "I just knew it", sound: true }, { t: "I counted back", sound: true, note: "still counting back for facts to 10" }, GUESS, NOT_SURE] };
  }
  if (L === 3) {
    const s = R(11, 20), b = R(3, 9), a = s - b;
    if (R(0, 1)) return { q: `☐ + ${b} = ${s}. What number goes in the box?`, a: String(a),
      visual: { kind: "bar", whole: s, parts: ["?", b] },
      steps: [{ say: `The whole is ${s} and one part is ${b}.`, why: "Part + part = whole." },
        { say: `Undo the adding: ${s} − ${b}.`, why: "Subtraction undoes addition.", ask: "Which number do we start with?", a: s },
        { say: `${s} − ${b} = <b>${a}</b>.`, why: `Check: ${a} + ${b} = ${s}.`, a: String(a) }],
      traps: [{ v: s + b, msg: `The box plus ${b} makes ${s}, so the box is <b>smaller</b> than ${s}.`, parent: "added instead of using the inverse (subtraction)" }],
      methods: [{ t: "I used a fact I know", sound: true }, { t: "I subtracted to undo it", sound: true }, { t: "I counted up", sound: true, note: "counting up for missing-number facts" }, NOT_SURE] };
    return { q: `${s} − ☐ = ${a}. What number goes in the box?`, a: String(b),
      visual: { kind: "bar", whole: s, parts: [a, "?"] },
      steps: [{ say: `We started with ${s} and ${a} are left.`, why: "The box is how many were taken away." },
        { say: `Count up from ${a} to ${s}, or work out ${s} − ${a}.`, why: "The two parts make the whole.", ask: "Which number do we start with?", a: s },
        { say: `${s} − ${a} = <b>${b}</b>.`, why: `Check: ${s} − ${b} = ${a}.`, a: String(b) }],
      traps: [{ v: s + a, msg: `The box is a part of ${s}, so it must be smaller than ${s}.`, parent: "added instead of using the inverse" }],
      methods: [{ t: "I used a fact I know", sound: true }, { t: "I counted up", sound: true, note: "counting up for missing-number facts" }, GUESS, NOT_SURE] };
  }
  if (R(0, 1)) {
    const a = R(2, 12), b = R(2, 20 - a);
    return { q: `${a} + ${b} = ?`, a: String(a + b),
      visual: { kind: "numberLine", from: 0, to: 20, marks: [0, 5, 10, 15, 20], jumps: [[a, a + b]], reveals: true },
      steps: [a < 10 && a + b > 10
        ? { say: `Make 10 first: ${a} needs ${10 - a} more to make 10.`, why: "Ten is an easy number to add on to.", ask: `How many more does ${a} need to make 10?`, a: 10 - a }
        : { say: `Start at ${a} and jump on ${b}.`, why: "Adding means moving forward." },
        { say: `${a} + ${b} = <b>${a + b}</b>.`, why: a < 10 && a + b > 10 ? `Make 10 first: ${a} + ${10 - a} = 10, then ${b - (10 - a)} more.` : "Count on from the bigger number.", a: String(a + b) }],
      traps: [{ v: a + b - 1, msg: "Very close! Did you count the starting number as a jump?", parent: "counted the starting number when counting on (off by one)" }],
      methods: [{ t: "I just knew it", sound: true }, { t: "I made 10 first", sound: true }, { t: "I counted on", sound: true, note: "still counting on for facts to 20" }, NOT_SURE] };
  }
  const a = R(11, 20), b = R(2, a - 1);
  return { q: `${a} − ${b} = ?`, a: String(a - b),
    visual: { kind: "numberLine", from: 0, to: 20, marks: [0, 5, 10, 15, 20], jumps: [[a, a - b]], reveals: true },
    steps: [{ say: `Start at ${a} and jump back ${b}.`, why: "Subtracting means moving back (or finding the difference)." },
      { say: `${a} − ${b} = <b>${a - b}</b>.`, why: `Check: ${a - b} + ${b} = ${a}.`, a: String(a - b) }],
    traps: [{ v: a + b, msg: "Check the sign: this one is a <b>take away</b>.", parent: "added when the question said subtract" }],
    methods: [{ t: "I just knew it", sound: true }, { t: "I counted back", sound: true, note: "still counting back for facts to 20" }, { t: "I thought of the addition fact", sound: true }, NOT_SURE] };
}
const anyCarry = (x, y) => { const xs = String(x).split("").reverse(), ys = String(y).split("").reverse(); return xs.some((d, i) => +d + +(ys[i] || 0) >= 10); };
const anyExchange = (x, y) => { const xs = String(x).split("").reverse(), ys = String(y).split("").reverse(); return xs.some((d, i) => +d < +(ys[i] || 0)); };
function addSub(digits, carry, L = 2) {
  if (L === 1) return addSubBuild(...warmPair(digits, carry), digits, carry);
  if (L === 3) return digits === 2 && !carry ? addThree() : addSubBuild(...challengePair(digits), digits, carry);
  return addSubBuild(...corePair(digits, carry), digits, carry);
}
// Warm-up: the second number has one digit fewer.
function warmPair(digits, carry) {
  const lo = 10 ** (digits - 1), hi = 10 ** digits - 1, ylo = 10 ** (digits - 2), yhi = lo - 1;
  const isAdd = R(0, 1) === 1;
  let x, y;
  for (let guard = 0; guard < 400; guard++) {
    x = R(lo, hi); y = R(ylo, yhi);
    if (isAdd) { if (anyCarry(x, y) === carry && (!carry || (x % 10) + (y % 10) >= 10) && x + y <= hi) break; }
    else if (anyExchange(x, y) === carry && (!carry || x % 10 < y % 10)) break;
  }
  return [x, y, isAdd];
}
// Challenge: a total past the next hundred or thousand, or an exchange across zeros.
function challengePair(digits) {
  const isAdd = R(0, 1) === 1;
  let x, y;
  for (let guard = 0; guard < 400; guard++) {
    if (digits === 2) {
      if (isAdd) { x = R(25, 99); y = R(25, 99); if (x + y >= 100 && (x % 10) + (y % 10) >= 10) break; }
      else { x = R(101, 199); y = R(12, 99); if (x % 10 < y % 10) break; }
    } else if (digits === 3) {
      if (isAdd) { x = R(150, 999); y = R(150, 999); if (x + y >= 1000 && (x % 10) + (y % 10) >= 10) break; }
      else { x = R(2, 9) * 100 + R(0, 8); y = R(101, x - 1); if (y % 10 > x % 10) break; }
    } else if (isAdd) {
      x = R(1000, 8999); y = R(1000, 8999);
      const xs = String(x), ys = String(y);
      if (x + y <= 9999 && [1, 2, 3].every((k) => +xs[k] + +ys[k] >= 9) && (x % 10) + (y % 10) >= 10) break;
    } else { x = R(2, 9) * 1000 + R(0, 8); y = R(1001, x - 1); if (y % 10 > x % 10) break; }
  }
  return [x, y, isAdd];
}
function addThree() {
  let a, b, c;
  do { a = R(11, 50); b = R(11, 40); c = R(11, 30); } while (Math.floor(a / 10) + Math.floor(b / 10) + Math.floor(c / 10) > 9 || (a % 10) + (b % 10) + (c % 10) > 9);
  const o = (a % 10) + (b % 10) + (c % 10), t = Math.floor(a / 10) + Math.floor(b / 10) + Math.floor(c / 10), s = a + b + c;
  return { q: `${a} + ${b} + ${c} = ?`, a: String(s),
    steps: [
      { say: `Add the <b>ones</b>: ${a % 10} + ${b % 10} + ${c % 10} = ${o}.`, why: "Line up the columns and start with the ones.", ask: "ones digit of the answer?", a: o },
      { say: `Add the <b>tens</b>: ${Math.floor(a / 10)} + ${Math.floor(b / 10)} + ${Math.floor(c / 10)} = ${t}.`, why: "Then the tens column.", ask: "tens digit of the answer?", a: t },
      { say: `So ${a} + ${b} + ${c} = <b>${s}</b>.`, why: `Check: ${a} + ${b} = ${a + b}, then + ${c}.`, a: String(s) },
    ],
    traps: [{ v: a + b, msg: `You've added two of them. Don't forget the ${c}.`, parent: "left out one of the three numbers" }],
    methods: COLUMN_METHODS(true), praise: praiseNum(s) };
}
function corePair(digits, carry) {
  const lo = 10 ** (digits - 1), hi = 10 ** digits - 1;
  const isAdd = R(0, 1) === 1;
  let x, y;
  for (let guard = 0; guard < 200; guard++) {
    x = R(lo, hi); y = R(lo, hi);
    if (isAdd) {
      const c = String(x).split("").reverse().some((d, i) => +d + +(String(y).split("").reverse()[i] || 0) >= 10);
      const onesCarry = (x % 10) + (y % 10) >= 10;
      // 2-digit sums stay under 100; the carrying rungs always carry from the ones.
      if (c === carry && (!carry || onesCarry) && x + y <= hi) break;
    } else {
      if (x < y) [x, y] = [y, x];
      if (x === y) continue;
      const xs = String(x).split("").reverse(), ys = String(y).split("").reverse();
      const ex = xs.some((d, i) => +d < +(ys[i] || 0));
      if (ex === carry && (!carry || x % 10 < y % 10)) break;
    }
  }
  return [x, y, isAdd];
}
function addSubBuild(x, y, isAdd, digits, carry) {
  if (isAdd) {
    const a = x + y;
    return { q: `${grp(x)} + ${grp(y)} = ?`, a: grp(a), visual: digits <= 2 ? { kind: "blocks", th: 0, h: 0, t: Math.floor(x / 10), o: x % 10 } : undefined,
      steps: finish(addSteps(x, y), `So ${grp(x)} + ${grp(y)} = <b>${grp(a)}</b>.`, `Check by estimating: about ${grp(roughly(x))} + ${grp(roughly(y))}.`, grp(a)),
      traps: carry ? [{ v: noCarryAdd(x, y), msg: "Check the columns where the total was 10 or more. Did you <b>carry</b> the 1?", parent: "forgot to carry when a column added to 10 or more" }] : [],
      methods: COLUMN_METHODS(true), praise: praiseNum(a) };
  }
  const a = x - y;
  return { q: `${grp(x)} − ${grp(y)} = ?`, a: grp(a),
    steps: finish(subSteps(x, y), `So ${grp(x)} − ${grp(y)} = <b>${grp(a)}</b>.`, `Check: ${grp(a)} + ${grp(y)} = ${grp(x)}.`, grp(a)),
    traps: carry ? [{ v: smallFromBig(x, y), msg: "In some columns the top digit is smaller. Don't flip them: <b>exchange</b> 1 from the next column instead.", parent: "took the smaller digit from the bigger one in each column instead of exchanging" }] : [],
    methods: COLUMN_METHODS(false), praise: praiseNum(a) };
}
// Round to the number's own biggest place (47 -> 50, 382 -> 400), for quick estimate checks.
const roughly = (n) => { const u = 10 ** (String(n).length - 1); return Math.round(n / u) * u; };
function noCarryAdd(x, y) {
  const xs = String(x).split("").reverse(), ys = String(y).split("").reverse();
  return +xs.map((d, i) => (+d + +(ys[i] || 0)) % 10).reverse().join("");
}
function smallFromBig(x, y) {
  const xs = String(x).split("").reverse(), ys = String(y).split("").reverse();
  return +xs.map((d, i) => Math.abs(+d - +(ys[i] || 0))).reverse().join("");
}
function estimate(L = 2) {
  if (L === 1) { let x, y; do { x = R(12, 98); y = R(12, 98); } while (x % 10 === 0 || y % 10 === 0); return est(x, y, 10, "ten", "ones"); }
  if (L === 3) { let x, y; do { x = R(1210, 4880); y = R(1210, 4880); } while (x % 100 === 0 || y % 100 === 0); return est(x, y, 100, "hundred", "tens"); }
  return est(R(120, 880), R(120, 880), 100, "hundred", "tens");
}
function est(x, y, unit, name, lookName) {
  const rx = Math.round(x / unit) * unit, ry = Math.round(y / unit) * unit;
  const isAdd = R(0, 1) || x - y === 0;
  const [p, q] = !isAdd && x < y ? [y, x] : [x, y];
  const [rp, rq] = !isAdd && x < y ? [ry, rx] : [rx, ry];
  const a = isAdd ? rp + rq : rp - rq;
  return { q: `<b>Estimate</b> ${grp(p)} ${isAdd ? "+" : "−"} ${grp(q)} by rounding each number to the nearest ${name} first.`, a: grp(a),
    steps: [
      { say: `${grp(p)} rounds to ${grp(rp)}.`, why: `Look at the ${lookName} digit: 5 or more rounds up.`, ask: `${grp(p)} to the nearest ${name}?`, a: grp(rp) },
      { say: `${grp(q)} rounds to ${grp(rq)}.`, why: "Same rule.", ask: `${grp(q)} to the nearest ${name}?`, a: grp(rq) },
      { say: `${grp(rp)} ${isAdd ? "+" : "−"} ${grp(rq)} = <b>${grp(a)}</b>.`, why: "Round numbers are quick to work with, so we can check our real answer.", a: grp(a) },
    ],
    traps: [{ v: isAdd ? p + q : p - q, msg: `That's the exact answer! For an estimate, round each number to the nearest ${name} first.`, parent: "worked out the exact answer instead of estimating" }],
    methods: [{ t: "I rounded each number first", sound: true }, { t: "I worked it out exactly, then rounded", sound: false }, GUESS, NOT_SURE] };
}
function missing(L = 2) {
  if (L === 3) {
    const x = R(120, 600), y = R(100, 399), s = x + y;
    return { q: `☐ − ${y} = ${x}. What number goes in the box?`, a: String(s),
      visual: { kind: "bar", whole: s, parts: [x, y], reveals: true },
      steps: [
        { say: `Taking away ${y} left ${x}. So the box is the <b>whole</b> we started with.`, why: "The two parts make the whole." },
        { say: `Whole = ${x} + ${y}.`, why: "Adding undoes taking away.", ask: `${x} + ${y}?`, a: s },
        { say: `The box is <b>${s}</b>.`, why: `Check: ${s} − ${y} = ${x}.`, a: String(s) },
      ],
      traps: [{ v: Math.abs(x - y), msg: `The box is the number we started with, so it must be <b>bigger</b> than ${x}. Try adding.`, parent: "subtracted when the inverse needed adding" }],
      methods: [{ t: "I added to undo the take away", sound: true }, { t: "I drew a bar model", sound: true }, GUESS, NOT_SURE], praise: praiseNum(s) };
  }
  const x = L === 1 ? R(12, 60) : R(120, 600), y = L === 1 ? R(10, 39) : R(100, 399);
  if (R(0, 1)) {
    return { q: `☐ + ${y} = ${x + y}. What number goes in the box?`, a: String(x),
      visual: { kind: "bar", whole: x + y, parts: ["?", y] },
      steps: [
        { say: `The whole is ${x + y}. One part is ${y}.`, why: "A part plus a part makes the whole." },
        { say: `Missing part = whole − known part = ${x + y} − ${y}.`, why: "Subtraction undoes addition.", ask: "Which number do we start with?", a: x + y },
        { say: `${x + y} − ${y} = <b>${x}</b>.`, why: `Check: ${x} + ${y} = ${x + y}.`, a: String(x) },
      ],
      traps: [{ v: x + 2 * y, msg: "Adding makes it bigger. The box must be <b>smaller</b> than the total: try subtracting.", parent: "added instead of using the inverse (subtraction)" }],
      methods: [{ t: "I subtracted to undo it", sound: true }, { t: "I counted up from the part", sound: true }, GUESS, NOT_SURE], praise: praiseNum(x) };
  }
  const big = x + y;
  return { q: `${big} − ☐ = ${x}. What number goes in the box?`, a: String(y),
    visual: { kind: "bar", whole: big, parts: [x, "?"] },
    steps: [
      { say: `The whole is ${big}. What's left is ${x}.`, why: "We took away the missing number." },
      { say: `Missing = ${big} − ${x}.`, why: "The two parts make the whole.", ask: "Which number do we start with?", a: big },
      { say: `${big} − ${x} = <b>${y}</b>.`, why: `Check: ${big} − ${y} = ${x}.`, a: String(y) },
    ],
    traps: [{ v: big + x, msg: "The box is a part of the whole, so it must be smaller than " + big + ".", parent: "added instead of using the inverse" }],
    methods: [{ t: "I subtracted the two numbers", sound: true }, { t: "I counted up", sound: true }, GUESS, NOT_SURE], praise: praiseNum(y) };
}

// ------------------------------------------------------------------ multiply and divide
function tables(set, L = 2) {
  const k = pick(set), m = L === 1 ? R(2, 5) : L === 3 ? R(6, 12) : R(2, 10), p = k * m;
  const snack = pick(SNACKS), [who] = two();
  if (L === 3 && R(0, 4) < 2) {
    const front = R(0, 1);
    return { q: front ? `☐ × ${k} = ${p}. What goes in the box?` : `${k} × ☐ = ${p}. What goes in the box?`, a: String(m),
      steps: [{ say: `How many ${k}s make ${p}?`, why: "A missing factor is a division in disguise." },
        { say: m > 10 ? `10 × ${k} = ${10 * k}, and ${p - 10 * k} more is ${m - 10} more ${k}${m - 10 === 1 ? "" : "s"}.` : `Say the ${k} times table up to ${p}.`, why: "Use a fact you know and build from it.", ask: m > 10 ? `What is 10 × ${k}?` : undefined, a: m > 10 ? 10 * k : undefined },
        { say: `${k} × ${m} = ${p}, so the box is <b>${m}</b>.`, why: `Check: ${p} ÷ ${k} = ${m}.`, a: String(m) }].map(clean),
      traps: [{ v: p * k, msg: `That's multiplying again. Which number times ${k} makes ${p}?`, parent: "multiplied instead of finding the missing factor" }, { v: p - k, msg: `The box is how many ${k}s, not ${p} take away ${k}.`, parent: "subtracted instead of dividing for a missing factor" }],
      methods: FACT_METHODS(k) };
  }
  const t = R(0, 2);
  if (t === 0) return { q: `${k} × ${m} = ?`, a: String(p),
    visual: { kind: "array", r: m <= 6 ? m : k, c: m <= 6 ? k : m, reveals: true },
    steps: [{ say: `${k} × ${m} means ${m} groups of ${k}.`, why: "Multiplying is quick adding of equal groups." },
      { say: m > 10 ? `Use a fact you know: 10 × ${k} = ${10 * k}, then ${m - 10} more ${k}${m - 10 === 1 ? "" : "s"}.` : m > 5 ? `Use a fact you know: 5 × ${k} = ${5 * k}, then ${m - 5} more ${k}s.` : `Count in ${k}s: ${Array.from({ length: m }, (_, i) => k * (i + 1)).join(", ")}.`, why: "Break hard facts into easy ones.", ask: m > 10 ? `What is 10 × ${k}?` : m > 5 ? `What is 5 × ${k}?` : undefined, a: m > 10 ? 10 * k : m > 5 ? 5 * k : undefined },
      { say: `${k} × ${m} = <b>${p}</b>.`, why: `Check: ${m} × ${k} is the same.`, a: String(p) }].map(clean),
    traps: [{ v: k + m, msg: "That's <b>adding</b>. × means groups of.", parent: "added instead of multiplying" }, { v: p - k, msg: `Close! You might be one group short. Count the groups of ${k} again.`, parent: "was one group short when counting in steps" }, { v: p + k, msg: "Close! You might have one group too many.", parent: "counted one group too many" }],
    methods: FACT_METHODS(k), praise: null };
  if (t === 1) return { q: `${who} shares ${p} ${snack} equally between ${k} friends. How many does each friend get?`, a: String(m),
    visual: { kind: "groups", n: k, size: m, item: "●", reveals: true },
    steps: [{ say: `Sharing ${p} into ${k} equal groups means ${p} ÷ ${k}.`, why: "Sharing equally is division." },
      { say: `Think: ${k} × ? = ${p}.`, why: "Division undoes multiplication, so use your times table.", ask: `${k} × what = ${p}?`, a: m },
      { say: `Each friend gets <b>${m}</b>.`, why: `Check: ${k} × ${m} = ${p}.`, a: String(m) }],
    traps: [{ v: p - k, msg: "That's taking away. Sharing equally is <b>dividing</b>.", parent: "subtracted instead of dividing when sharing" }],
    methods: FACT_METHODS(k) };
  return { q: `${p} ÷ ${k} = ?`, a: String(m),
    steps: [{ say: `How many ${k}s make ${p}?`, why: "Division asks how many groups." },
      { say: `${k} × ${m} = ${p}, so ${p} ÷ ${k} = <b>${m}</b>.`, why: "Use the matching times-table fact.", a: String(m) }],
    traps: [{ v: p * k, msg: "That's multiplying. ÷ means share or group.", parent: "multiplied instead of dividing" }],
    methods: FACT_METHODS(k) };
}
const clean = (s) => { if (s.ask === undefined) delete s.ask; if (s.a === undefined) delete s.a; return s; };
function times10(L = 2) {
  if (L === 1) {
    const n = R(2, 9);
    if (R(0, 1)) return { q: `${n} × 10 = ?`, a: String(n * 10),
      steps: [{ say: `${n} × 10 means ${n} tens.`, why: `Ten groups of ${n} is the same as ${n} groups of ten.` },
        { say: `${n} tens = <b>${n * 10}</b>. The ${n} moves to the tens place and a 0 fills the ones.`, why: "Each place is worth 10 times the one on its right.", a: String(n * 10) }],
      traps: [{ v: n + 10, msg: `That's adding 10. × 10 means ten lots of ${n}.`, parent: "added 10 instead of multiplying by 10" }],
      methods: [{ t: "I moved the digit one place left", sound: true }, { t: "I added a zero", sound: true, note: "uses the 'add a zero' shortcut, which is fine for now but breaks with decimals" }, GUESS, NOT_SURE] };
    return { q: `${n * 10} ÷ 10 = ?`, a: String(n),
      steps: [{ say: `${n * 10} is ${n} tens.`, why: "Dividing by 10 asks how many tens." },
        { say: `${n * 10} ÷ 10 = <b>${n}</b>.`, why: "Every digit moves one place to the right.", a: String(n) }],
      traps: [{ v: n * 100, msg: "That got bigger! Dividing by 10 makes the number smaller.", parent: "multiplied instead of dividing by 10" }],
      methods: [{ t: "I moved the digits one place right", sound: true }, { t: "I took off a zero", sound: true, note: "uses the 'remove a zero' shortcut" }, GUESS, NOT_SURE] };
  }
  if (L === 3) {
    if (R(0, 1)) {
      const n = R(2, 99);
      return { q: `${n} × 1 000 = ?`, a: grp(n * 1000),
        steps: [{ say: "× 1 000 is × 10, three times.", why: "10 × 10 × 10 = 1 000." },
          { say: `Every digit moves <b>three</b> places left: ${grp(n * 1000)}.`, why: "Three zeros fill the hundreds, tens and ones places.", a: grp(n * 1000) }],
        traps: [{ v: n * 100, msg: "That's × 100. For × 1 000 the digits move <b>three</b> places.", parent: "mixed up × 100 and × 1 000" }, { v: n + 1000, msg: "That's adding 1 000. Multiplying moves every digit left.", parent: "added instead of multiplying by 1 000" }],
        methods: [{ t: "I moved the digits three places left", sound: true }, { t: "I added three zeros", sound: true, note: "uses the 'add zeros' shortcut" }, GUESS, NOT_SURE] };
    }
    const q = R(12, 99), n = q * 100;
    return { q: `${grp(n)} ÷ 100 = ?`, a: String(q),
      steps: [{ say: "÷ 100 is ÷ 10 and then ÷ 10 again.", why: "100 = 10 × 10." },
        { say: `Every digit moves <b>two</b> places right: ${grp(n)} ÷ 100 = <b>${q}</b>.`, why: "The two zeros in the tens and ones are no longer needed.", a: String(q) }],
      traps: [{ v: n / 10, msg: "That's ÷ 10. For ÷ 100 the digits move <b>two</b> places right.", parent: "mixed up ÷ 10 and ÷ 100" }],
      methods: [{ t: "I moved the digits two places right", sound: true }, { t: "I took off two zeros", sound: true, note: "uses the 'remove zeros' shortcut" }, GUESS, NOT_SURE] };
  }
  const t = R(0, 2);
  if (t === 0) { const n = R(12, 99); return { q: `${n} × 10 = ?`, a: grp(n * 10),
    steps: [{ say: "When we multiply by 10, every digit moves one place to the left.", why: "Each place is worth 10 times the one on its right." },
      { say: `So ${n} becomes ${grp(n * 10)}: a 0 fills the empty ones place.`, why: "The 0 is a placeholder; it keeps the digits in their new places.", a: grp(n * 10) }],
    traps: [{ v: n + 10, msg: "That's adding 10. Multiplying by 10 moves every digit one place left.", parent: "added 10 instead of multiplying by 10" }],
    methods: [{ t: "I moved the digits one place left", sound: true }, { t: "I added a zero", sound: true, note: "uses the 'add a zero' shortcut, which is fine for now but breaks with decimals" }, GUESS, NOT_SURE] }; }
  if (t === 1) { const n = R(12, 99); return { q: `${n} × 100 = ?`, a: grp(n * 100),
    steps: [{ say: "× 100 is × 10 and then × 10 again.", why: "10 × 10 = 100." },
      { say: `Every digit moves <b>two</b> places left: ${grp(n * 100)}.`, why: "Two zeros fill the tens and ones places.", a: grp(n * 100) }],
    traps: [{ v: n * 10, msg: "That's × 10. For × 100 the digits move <b>two</b> places.", parent: "mixed up × 10 and × 100" }],
    methods: [{ t: "I moved the digits two places left", sound: true }, { t: "I added two zeros", sound: true, note: "uses the 'add zeros' shortcut" }, GUESS, NOT_SURE] }; }
  const n = R(12, 99) * 10;
  return { q: `${grp(n)} ÷ 10 = ?`, a: grp(n / 10),
    steps: [{ say: "When we divide by 10, every digit moves one place to the right.", why: "Each place is 10 times smaller going right." },
      { say: `${grp(n)} ÷ 10 = <b>${grp(n / 10)}</b>.`, why: "The 0 in the ones place is no longer needed.", a: grp(n / 10) }],
    traps: [{ v: n * 10, msg: "That got bigger! Dividing by 10 makes the number smaller.", parent: "multiplied instead of dividing by 10" }],
    methods: [{ t: "I moved the digits one place right", sound: true }, { t: "I took off a zero", sound: true, note: "uses the 'remove a zero' shortcut" }, GUESS, NOT_SURE] };
}
function remainders(L = 2) {
  if (L === 3) return roundRemainder();
  const d = L === 1 ? R(2, 5) : R(3, 9), q = L === 1 ? R(2, 5) : R(3, 12), r = R(1, d - 1), n = d * q + r;
  const snack = pick(SNACKS), [who] = two();
  return { q: `${who} shares ${n} ${snack} equally between ${d} friends. How many does each friend get, and how many are left over?<br><small>Write it like 7 r 3.</small>`,
    a: `${q} r ${r}`, pad: "rem", check: { n, d, q, r },
    visual: { kind: "groups", n: d, size: q, item: "●", extra: r, reveals: true },
    steps: [
      { say: `Find the biggest ${d}× fact that fits into ${n}.`, why: "Each friend must get the same amount." },
      { say: `${d} × ${q} = ${d * q}. That fits; ${d} × ${q + 1} = ${d * (q + 1)} is too many.`, why: "We can't give out more than we have.", ask: `How many does each friend get?`, a: q },
      { say: `${n} − ${d * q} = ${r} left over.`, why: `The remainder must be smaller than ${d}, or we could share again.`, ask: "How many left over?", a: r },
      { say: `Answer: <b>${q} r ${r}</b>.`, why: `Check: ${d} × ${q} + ${r} = ${n}.`, a: `${q} r ${r}` },
    ],
    traps: [{ v: `${q - 1} r ${r + d}`, msg: `Your remainder is bigger than ${d}, so everyone can have one more.`, parent: "left a remainder bigger than the number of groups" }],
    methods: FACT_METHODS(d) };
}
function twoByOne(L = 2) {
  let x, y;
  if (L === 1) { y = R(2, 4); x = R(1, 2) * 10 + R(1, Math.floor(9 / y)); }
  else if (L === 3) { do { x = R(51, 99); y = R(6, 9); } while ((x % 10) * y < 10); }
  else { x = R(12, 49); y = R(3, 9); }
  const t = Math.floor(x / 10) * 10, o = x % 10, a = x * y;
  return { q: `${x} × ${y} = ?`, a: grp(a),
    visual: { kind: "area", w: [t, o], h: y },
    steps: [
      { say: `Split ${x} into ${t} + ${o}.`, why: "Smaller pieces are easier to multiply." },
      { say: `${t} × ${y} = ${t * y}.`, why: `${t / 10} × ${y} = ${(t / 10) * y}, then × 10.`, ask: `${t} × ${y}?`, a: t * y },
      { say: `${o} × ${y} = ${o * y}.`, why: "A times-table fact.", ask: `${o} × ${y}?`, a: o * y },
      { say: `${t * y} + ${o * y} = <b>${grp(a)}</b>.`, why: "Add the two parts back together.", a: grp(a) },
    ],
    traps: [{ v: t * y + o, msg: "Remember to multiply <b>both</b> parts: the tens and the ones.", parent: "multiplied only the tens, forgot the ones" }, { v: (t / 10) * y * 10 + ((o * y) % 10), msg: "Did the ones make more than 10? That extra ten needs adding.", parent: "dropped the carried ten when multiplying" }],
    methods: [{ t: "I split the number into tens and ones", sound: true }, { t: "I used the column method", sound: true }, { t: "I added it lots of times", sound: true, note: "repeated adding, which is slow" }, NOT_SURE], praise: praiseNum(a) };
}

// ------------------------------------------------------------------ fractions
const FR = (n, d) => `${n}/${d}`;
function halvesQuarters(L = 2) {
  if (L === 1) {
    if (R(0, 1)) {
      const parts = pick([2, 4, 6, 8]);
      return { q: `Shade <b>${FR(1, 2)}</b> of the bar. Tap the parts to shade them.`, a: String(parts / 2), shade: { parts },
        steps: [{ say: `The bar has ${parts} equal parts.`, why: "A half is one of 2 equal parts." }, { say: `Half of ${parts} is ${parts / 2}, so shade <b>${parts / 2}</b> parts.`, why: "Half means splitting into 2 equal groups.", a: String(parts / 2) }], traps: [], methods: undefined };
    }
    const m = R(2, 10), n = 2 * m, snack = pick(SNACKS), [who] = two();
    return { q: `${who} has ${n} ${snack} and gives <b>half</b> of them to a friend. How many does the friend get?`, a: String(m),
      visual: { kind: "groups", n: 2, size: m, item: "●", reveals: true },
      steps: [{ say: "Half means 2 equal groups.", why: "Both groups must be the same size." }, { say: `${n} ÷ 2 = <b>${m}</b>.`, why: `Check: ${m} + ${m} = ${n}.`, a: String(m) }],
      traps: [{ v: n - 2, msg: "That's taking away 2. Half means sharing into 2 equal groups.", parent: "took away 2 instead of halving" }],
      methods: [{ t: "I shared into 2 equal groups", sound: true }, { t: "I used a doubles fact", sound: true }, GUESS, NOT_SURE] };
  }
  if (L === 3) {
    if (R(0, 1)) {
      const [n, d, same] = pick([[2, 4, "1/2"], [4, 8, "1/2"], [3, 6, "1/2"], [5, 10, "1/2"], [6, 12, "1/2"], [2, 8, "1/4"], [3, 12, "1/4"], [4, 16, "1/4"]]);
      const other = same === "1/2" ? "1/4" : "1/2";
      return { q: `Which is the same as ${FR(n, d)}: ${R(0, 1) ? `${same} or ${other}` : `${other} or ${same}`}?`, a: same, pad: "frac", strict: true,
        visual: { kind: "fracBars", rows: [[d, n], [same === "1/2" ? 2 : 4, 1]], reveals: true },
        steps: [{ say: `${FR(n, d)} means ${n} out of ${d} equal parts.`, why: "Compare it with the whole bar." },
          { say: same === "1/2" ? `${n} is half of ${d}.` : `${n} is a quarter of ${d}: ${d} ÷ 4 = ${n}.`, why: "Same amount, cut into a different number of pieces.", ask: same === "1/2" ? `What is half of ${d}?` : `What is ${d} ÷ 4?`, a: n },
          { say: `So ${FR(n, d)} = <b>${same}</b>.`, why: "Equal amounts can have different names.", a: same }],
        traps: [{ v: other, msg: `Check: is ${n} half of ${d}, or a quarter of it?`, parent: "mixed up halves and quarters" }],
        methods: [{ t: "I checked if the top is half of the bottom", sound: true }, { t: "I looked at the bars", sound: true }, GUESS, NOT_SURE] };
    }
    const n = R(1, 3);
    return { q: `A bar has 4 equal parts and ${n} ${n === 1 ? "is" : "are"} shaded. What fraction is <b>not</b> shaded?`, a: FR(4 - n, 4), pad: "frac",
      visual: { kind: "fracBar", parts: 4, shaded: n },
      steps: [{ say: "There are 4 equal parts, so the bottom number is 4.", why: "The denominator is the total number of parts.", ask: "Bottom number?", a: 4 },
        { say: `4 − ${n} = ${4 - n} parts are not shaded: <b>${FR(4 - n, 4)}</b>.`, why: "Shaded and not shaded together make the whole.", a: FR(4 - n, 4) }],
      traps: [{ v: FR(n, 4), msg: "That's the <b>shaded</b> part. The question asks about the parts that are not shaded.", parent: "gave the shaded fraction instead of the unshaded one" }],
      methods: [{ t: "I counted the parts that are not shaded", sound: true }, { t: "I took the shaded parts from the whole", sound: true }, GUESS, NOT_SURE] };
  }
  const d = pick([2, 4]), n = d === 2 ? 1 : R(1, 3);
  if (R(0, 1)) return { q: `Shade <b>${FR(n, d)}</b> of the bar. Tap the parts to shade them.`, a: String(n), shade: { parts: d },
    steps: [{ say: `The bar is cut into ${d} equal parts.`, why: `The bottom number (${d}) tells how many equal parts.` },
      { say: `Shade <b>${n}</b> of them.`, why: `The top number (${n}) tells how many parts we take.`, a: String(n) }], traps: [], methods: undefined };
  return { q: `The bar has ${d} equal parts and ${n} ${n === 1 ? "is" : "are"} shaded. What fraction is shaded?`, a: FR(n, d), pad: "frac",
    visual: { kind: "fracBar", parts: d, shaded: n },
    steps: [{ say: `Count all the equal parts: ${d}. That's the bottom number.`, why: "The denominator says how many equal parts.", ask: "Bottom number?", a: d },
      { say: `Count the shaded parts: ${n}. So it's <b>${FR(n, d)}</b>.`, why: "The numerator says how many we take.", a: FR(n, d) }],
    traps: [{ v: FR(d, n), msg: "Upside down! The <b>bottom</b> number is how many parts in total.", parent: "wrote fractions upside down" }],
    methods: [{ t: "I counted all the parts, then the shaded ones", sound: true }, GUESS, NOT_SURE] };
}
function unitFrac(L = 2) {
  if (L === 3) {
    const d = pick([2, 3, 4, 5, 10]), m = R(3, 12), whole = d * m;
    return { q: `${FR(1, d)} of a number is ${m}. What is the number?`, a: String(whole),
      visual: { kind: "groups", n: d, size: Math.min(m, 12), item: "●", reveals: true },
      steps: [{ say: `${FR(1, d)} is one of ${d} equal parts, and one part is ${m}.`, why: "The whole is made of all the equal parts." },
        { say: `The whole has ${d} parts of ${m}: ${d} × ${m}.`, why: "Multiplying undoes dividing.", ask: `${d} × ${m}?`, a: whole },
        { say: `The number is <b>${whole}</b>.`, why: `Check: ${whole} ÷ ${d} = ${m}.`, a: String(whole) }],
      traps: [{ v: m, msg: `That's one part. The whole has ${d} parts like that.`, parent: "gave one part instead of the whole" }, { v: d + m, msg: `There are ${d} equal parts of ${m}: multiply, don't add.`, parent: "added instead of multiplying to find the whole" }],
      methods: [{ t: `I multiplied by ${d}`, sound: true }, { t: "I drew equal groups", sound: true }, GUESS, NOT_SURE] };
  }
  const d = L === 1 ? pick([2, 4]) : pick([2, 3, 4, 5, 10]), m = L === 1 ? R(2, 5) : R(2, 6), total = d * m;
  if (L === 1 || R(0, 2) > 0) {
    const [who] = two(), snack = pick(SNACKS);
    return { q: `What is <b>${FR(1, d)}</b> of ${total}? <br><small>${who} has ${total} ${snack} and gives away ${FR(1, d)} of them.</small>`, a: String(m),
      visual: { kind: "groups", n: d, size: m, item: "●", reveals: true },
      steps: [{ say: `${FR(1, d)} means one of ${d} equal parts.`, why: "Fractions are equal sharing." },
        { say: `${total} ÷ ${d} = <b>${m}</b>.`, why: `To find ${FR(1, d)}, divide by ${d}.`, a: String(m) }],
      traps: [{ v: total - m, msg: "That's how many are <b>left</b>. The question asks how many are given away.", parent: "found the amount left instead of the fraction asked for" }],
      methods: [{ t: `I divided by ${d}`, sound: true }, { t: "I shared them out in a drawing", sound: true, note: "still drawing to share, not yet dividing" }, GUESS, NOT_SURE] };
  }
  let d2; do d2 = pick([2, 3, 4, 5, 8, 10]); while (d2 === d);
  const big = d < d2 ? FR(1, d) : FR(1, d2);
  return { q: `Which is bigger: ${FR(1, d)} or ${FR(1, d2)}?`, a: big, pad: "frac", strict: true,
    visual: { kind: "fracBars", rows: [[d, 1], [d2, 1]], reveals: true },
    steps: [{ say: "Both have 1 on top, so compare the size of one part.", why: "More parts means each part is smaller." },
      { say: `${big} has fewer parts, so each part is bigger: <b>${big}</b>.`, why: "Think of sharing a pizza with fewer friends.", a: big }],
    traps: [{ v: d < d2 ? FR(1, d2) : FR(1, d), msg: "A bigger bottom number means <b>more</b> pieces, so each piece is <b>smaller</b>.", parent: "thought a bigger denominator means a bigger fraction" }],
    methods: [{ t: "I thought about how big each part is", sound: true }, { t: "I picked the bigger number", sound: false }, GUESS, NOT_SURE] };
}
function nonUnit(L = 2) {
  if (L === 3) {
    const d = pick([5, 6, 8, 10, 12]), n = R(1, d - 2);
    if (R(0, 1)) return { q: "What fraction of the bar is <b>not</b> shaded?", a: FR(d - n, d), pad: "frac", visual: { kind: "fracBar", parts: d, shaded: n },
      steps: [{ say: "Count all the equal parts.", why: "That's the bottom number.", ask: "How many parts in total?", a: d },
        { say: `${d} − ${n} = ${d - n} are not shaded: <b>${FR(d - n, d)}</b>.`, why: "Shaded + not shaded = the whole.", a: FR(d - n, d) }],
      traps: [{ v: FR(n, d), msg: "That's the shaded part. Which parts are <b>not</b> shaded?", parent: "gave the shaded fraction instead of the unshaded one" }, { v: FR(d, d - n), msg: "Upside down! The bottom number is the total parts.", parent: "wrote fractions upside down" }],
      methods: [{ t: "I counted the parts that are not shaded", sound: true }, { t: "I took the shaded parts from the whole", sound: true }, GUESS, NOT_SURE] };
    return { q: `${FR(n, d)} of the bar is shaded. How many more parts must be shaded to shade the <b>whole</b> bar?`, a: String(d - n), visual: { kind: "fracBar", parts: d, shaded: n },
      steps: [{ say: `The whole bar is ${FR(d, d)}: all ${d} parts.`, why: "A whole is every part." },
        { say: `${d} − ${n} = <b>${d - n}</b> more parts.`, why: "Find the gap to the whole.", a: String(d - n) }],
      traps: [{ v: n, msg: "That's how many are shaded already. How many are still white?", parent: "gave the shaded parts instead of the parts still needed" }],
      methods: [{ t: "I counted the white parts", sound: true }, { t: "I subtracted from the bottom number", sound: true }, GUESS, NOT_SURE] };
  }
  const d = L === 1 ? pick([3, 4, 5]) : pick([3, 4, 5, 6, 8, 10]), n = R(2, d - 1);
  if (R(0, 1)) return { q: `Shade <b>${FR(n, d)}</b> of the bar. Tap the parts to shade them.`, a: String(n), shade: { parts: d },
    steps: [{ say: `The bar has ${d} equal parts.`, why: `${d} is the denominator: the number of equal parts.` },
      { say: `Shade <b>${n}</b> parts.`, why: `${n} is the numerator: how many parts we take.`, a: String(n) }], traps: [], methods: undefined };
  return { q: `What fraction of the bar is shaded?`, a: FR(n, d), pad: "frac", visual: { kind: "fracBar", parts: d, shaded: n },
    steps: [{ say: `Count all the equal parts.`, why: "That's the bottom number.", ask: "How many parts in total?", a: d },
      { say: `Count the shaded parts: ${n}. So it's <b>${FR(n, d)}</b>.`, why: "That's the top number.", a: FR(n, d) }],
    traps: [{ v: FR(d, n), msg: "Upside down! The bottom number is the total parts.", parent: "wrote fractions upside down" }, { v: FR(n, d - n), msg: "Compare with <b>all</b> the parts, not the unshaded ones.", parent: "compared shaded parts with unshaded parts instead of the whole" }],
    methods: [{ t: "I counted all the parts, then the shaded ones", sound: true }, GUESS, NOT_SURE] };
}
function fracOf(L = 2) {
  if (L === 3) return fracOfMoney();
  const d = L === 1 ? pick([3, 4]) : pick([2, 3, 4, 5, 10]), n = R(2, Math.max(2, d - 1)), m = L === 1 ? R(2, 5) : R(2, 8), total = d * m, a = n * m;
  if (n >= d) return fracOf(L);
  const [who] = two(), snack = pick(SNACKS);
  return { q: `${who} has ${total} ${snack} and eats ${FR(n, d)} of them. How many does ${who} eat?`, a: String(a),
    visual: { kind: "groups", n: d, size: m, item: "●", shaded: n, reveals: true },
    steps: [
      { say: `First find ${FR(1, d)}: ${total} ÷ ${d}.`, why: "Split into equal parts first.", ask: `${total} ÷ ${d}?`, a: m },
      { say: `${FR(n, d)} is ${n} of those parts: ${m} × ${n}.`, why: "The top number says how many parts.", ask: `${m} × ${n}?`, a },
      { say: `${who} eats <b>${a}</b>.`, why: "Divide by the bottom, multiply by the top.", a: String(a) },
    ],
    traps: [{ v: m, msg: `That's just ${FR(1, d)}. Now take ${n} of those parts.`, parent: "found one part but forgot to multiply by the numerator" }, { v: total - a, msg: "That's how many are left. The question asks how many are eaten.", parent: "found the amount left instead" }],
    methods: [{ t: "I divided by the bottom, then multiplied by the top", sound: true }, { t: "I drew groups", sound: true, note: "still drawing groups for fractions of amounts" }, GUESS, NOT_SURE] };
}
function equiv(L = 2) {
  // Three forms: find the missing top (make more pieces), the missing top going back to bigger pieces
  // (simplifying), and, at challenge, the missing bottom number.
  const bases = L === 1 ? [[1, 2], [1, 3], [1, 4]]
    : L === 2 ? [[1, 2], [1, 4], [3, 4], [1, 3], [2, 3], [1, 5], [2, 5], [3, 5], [4, 5], [1, 6], [5, 6]]
    : [[2, 3], [3, 4], [2, 5], [3, 5], [4, 5], [5, 6], [1, 6], [3, 8], [5, 8], [7, 8], [2, 7], [3, 10]];
  const max = L === 3 ? 24 : 12;
  let n, d, ks;
  do { [n, d] = pick(bases); ks = (L === 1 ? [2, 3] : [2, 3, 4]).filter((x) => d * x <= max); } while (!ks.length);
  const k = pick(ks);
  const form = L === 1 ? "up" : pick(L === 3 ? ["den", "up", "down"] : ["up", "up", "down"]);
  const methods = [{ t: "I multiplied the top and bottom by the same number", sound: true }, { t: "I looked at the fraction bars", sound: true }, GUESS, NOT_SURE];
  const addTrap = (v) => (v > 0 ? [{ v, msg: "We don't add or take away the same number. Multiply (or divide) the top and bottom by the same number.", parent: "added instead of multiplying to make equivalent fractions" }] : []);
  if (form === "den") {
    return { q: `${FR(n, d)} = ${n * k}/☐. What goes in the box?`, a: String(d * k),
      visual: { kind: "fracBars", rows: [[d, n], [d * k, n * k]], reveals: true },
      steps: [
        { say: `The top changed from ${n} to ${n * k}: that's × ${k}.`, why: "Find what the top was multiplied by.", ask: `${n} × what = ${n * k}?`, a: k },
        { say: `Do the same to the bottom: ${d} × ${k} = <b>${d * k}</b>.`, why: "Top and bottom are multiplied by the same number, so the amount stays the same.", a: String(d * k) },
      ],
      traps: addTrap(d + (n * k - n)), methods };
  }
  if (form === "down") {
    return { q: `${FR(n * k, d * k)} = ☐/${d}. What goes in the box?`, a: String(n),
      visual: { kind: "fracBars", rows: [[d * k, n * k], [d, n]], reveals: true },
      steps: [
        { say: `The bottom changed from ${d * k} to ${d}: that's ÷ ${k}.`, why: "The pieces were joined into bigger equal pieces.", ask: `${d * k} ÷ what = ${d}?`, a: k },
        { say: `Do the same to the top: ${n * k} ÷ ${k} = <b>${n}</b>.`, why: "Same amount, just in bigger pieces.", a: String(n) },
      ],
      traps: addTrap(n * k - (d * k - d)).filter((t) => t.v !== n), methods: [{ t: "I divided the top and bottom by the same number", sound: true }, ...methods.slice(1)] };
  }
  return { q: `${FR(n, d)} = ☐/${d * k}. What goes in the box?`, a: String(n * k),
    visual: { kind: "fracBars", rows: [[d, n], [d * k, n * k]], reveals: true },
    steps: [
      { say: `The bottom changed from ${d} to ${d * k}: that's × ${k}.`, why: "Each part was cut into smaller equal parts.", ask: `${d} × what = ${d * k}?`, a: k },
      { say: `Do the same to the top: ${n} × ${k} = <b>${n * k}</b>.`, why: "Same amount, just cut into more pieces.", a: String(n * k) },
    ],
    traps: addTrap(n + (d * k - d)), methods };
}
function compareSame(L = 2) {
  if (L === 3) {
    const n = R(2, 4);
    const ds = [5, 6, 7, 8, 9, 10, 12].filter((x) => x > n);
    const d1 = pick(ds); let d2; do d2 = pick(ds); while (d2 === d1);
    const big = FR(n, Math.min(d1, d2)), small = FR(n, Math.max(d1, d2));
    return { q: `Which is bigger: ${FR(n, d1)} or ${FR(n, d2)}?`, a: big, pad: "frac", strict: true,
      visual: { kind: "fracBars", rows: [[d1, n], [d2, n]], reveals: true },
      steps: [{ say: `Both have ${n} on top: the same number of parts.`, why: "So compare how big each part is." },
        { say: `Fewer parts in the whole means bigger parts. So <b>${big}</b> is bigger.`, why: "Sharing with fewer people gives everyone more.", a: big }],
      traps: [{ v: small, msg: "A bigger bottom number means the whole is cut into <b>more</b> pieces, so each piece is <b>smaller</b>.", parent: "thought a bigger denominator means a bigger fraction" }],
      methods: [{ t: "I thought about how big each part is", sound: true }, { t: "I picked the bigger number", sound: false }, GUESS, NOT_SURE] };
  }
  const d = L === 1 ? pick([4, 5, 6]) : pick([5, 6, 8, 10, 12]);
  let a = R(1, d - 1), b; do b = R(1, d - 1); while (b === a);
  const big = FR(Math.max(a, b), d);
  return { q: `Which is bigger: ${FR(a, d)} or ${FR(b, d)}?`, a: big, pad: "frac", strict: true,
    visual: { kind: "fracBars", rows: [[d, a], [d, b]], reveals: true },
    steps: [{ say: `Both are cut into ${d} equal parts.`, why: "Same bottom number means same-sized parts." },
      { say: `So the one with more parts is bigger: <b>${big}</b>.`, why: "Just compare the top numbers.", a: big }],
    traps: [{ v: FR(Math.min(a, b), d), msg: "Same-sized parts: more parts means bigger.", parent: "chose the smaller fraction when denominators were equal" }],
    methods: [{ t: "I compared the top numbers", sound: true }, GUESS, NOT_SURE] };
}

// ------------------------------------------------------------------ money and word problems
const priced = () => { const s = pick(SHOP); return { ...s, price: pick(s.p) }; };
const an = (w, cap = false) => (/^[aeiou]/i.test(w) ? (cap ? "An" : "an") : cap ? "A" : "a");
function cedisPesewas(L = 2) {
  if (L === 3) {
    const c = R(1, 25), p = R(1, 19) * 5, total = c * 100 + p, amt = money(c + p / 100);
    return { q: `GH₵1 = 100 pesewas. Write <b>${grp(total)} pesewas</b> in cedis.`, a: amt, pad: "money",
      steps: [
        { say: `Every 100 pesewas make GH₵1. ${grp(total)} pesewas is ${c} lots of 100, and ${p} more.`, why: "Group the pesewas in hundreds.", ask: "How many whole cedis?", a: c },
        { say: `That's GH₵${c} and ${p} pesewas: <b>${amt}</b>.`, why: "The pesewas go after the point, using two digits.", a: amt },
      ],
      traps: [{ v: total, msg: "That's still in pesewas. Divide by 100 to change pesewas into cedis.", parent: "didn't convert pesewas into cedis" }],
      methods: [{ t: "I divided by 100", sound: true }, { t: "I made groups of 100 pesewas", sound: true }, GUESS, NOT_SURE] };
  }
  if (L === 1 || R(0, 1)) {
    const c = L === 1 ? R(1, 20) : R(1, 9), p = L === 1 ? 0 : pick([0, 50, 20, 10, 80]), total = c * 100 + p;
    const amt = money(c + p / 100);
    return { q: `GH₵1 = 100 pesewas. How many pesewas is <b>${amt}</b>?`, a: grp(total),
      steps: [
        { say: `${c} cedis = ${c} × 100 = ${grp(c * 100)} pesewas.`, why: "Each cedi is 100 pesewas.", ask: p ? `${c} cedis in pesewas?` : undefined, a: p ? c * 100 : undefined },
        { say: p ? `${grp(c * 100)} + ${p} = <b>${grp(total)}</b> pesewas.` : `So ${amt} = <b>${grp(total)}</b> pesewas.`, why: p ? "Add the pesewas you already had." : "Multiplying by 100 moves the digits two places left.", a: grp(total) },
      ].map(clean),
      traps: [{ v: c + p, msg: "Each cedi is worth <b>100</b> pesewas, not 1.", parent: "treated cedis and pesewas as the same size" }],
      methods: [{ t: "I multiplied the cedis by 100", sound: true }, GUESS, NOT_SURE] };
  }
  const a = priced(), b = priced(), tot = a.price + b.price;
  return { q: `${an(a.item, true)} ${a.item} costs ${money(a.price)} and ${an(b.item)} ${b.item} costs ${money(b.price)}. How much for both?`, a: money(tot), pad: "money",
    steps: [
      { say: `Add the cedis: ${Math.floor(a.price)} + ${Math.floor(b.price)} = ${Math.floor(a.price) + Math.floor(b.price)}.`, why: "Add cedis with cedis.", ask: "Cedis added?", a: Math.floor(a.price) + Math.floor(b.price) },
      { say: `Add the pesewas: ${Math.round((a.price % 1) * 100)} + ${Math.round((b.price % 1) * 100)}. 100 pesewas make another cedi.`, why: "Add pesewas with pesewas, then exchange 100 p for GH₵1." },
      { say: `Total: <b>${money(tot)}</b>.`, why: "Cedis and pesewas together.", a: money(tot) },
    ],
    traps: [], methods: [{ t: "I added cedis, then pesewas", sound: true }, { t: "I changed it all to pesewas", sound: true }, GUESS, NOT_SURE] };
}
function change(L = 2) {
  if (L === 3) return changeTwoItems();
  const s = L === 1 ? (() => { const x = pick(SHOP.filter((i) => i.p.some(Number.isInteger))); return { ...x, price: pick(x.p.filter(Number.isInteger)) }; })() : priced();
  const qty = L === 1 ? 1 : R(1, 3), cost = s.price * qty;
  const paid = [5, 10, 20, 50].find((n) => n > cost + 0.5) || 50;
  const ch = paid - cost, [who] = two(), place = pick(PLACES);
  return { q: `${who} buys ${qty === 1 ? `${an(s.item)} ${s.item}` : `${qty} ${s.items}`} ${place} for ${money(cost)}, and pays with a GH₵${paid} note. How much change?`, a: money(ch), pad: "money",
    visual: { kind: "numberLine", from: 0, to: paid, marks: [0, cost, paid], jumps: [[cost, paid]] },
    steps: [
      { say: `Change = money paid − cost = GH₵${paid} − ${money(cost)}.`, why: "Change is what comes back." },
      { say: `Count up from ${money(cost)} to the next whole cedi, then to GH₵${paid}.`, why: "Counting up is how shopkeepers give change.", ask: "How much change?", a: money(ch) },
      { say: `Change: <b>${money(ch)}</b>.`, why: `Check: ${money(cost)} + ${money(ch)} = GH₵${paid}.`, a: money(ch) },
    ],
    traps: [{ v: paid + cost, msg: "Change is what you get <b>back</b>, so it's less than the note.", parent: "added the price to the note instead of subtracting" }],
    methods: [{ t: "I counted up from the price", sound: true }, { t: "I subtracted", sound: true }, GUESS, NOT_SURE] };
}
function twoStep(L = 2) {
  if (L === 3) return shareCost();
  const s = pick(SHOP.filter((x) => x.p.some(Number.isInteger)));
  const price = pick(s.p.filter(Number.isInteger)), qty = L === 1 ? 2 : R(2, 5), cost = price * qty;
  const have = [10, 20, 50].find((n) => n >= cost + 1) || 50;
  const [who] = two();
  const a = have - cost;
  return { q: `${who} has GH₵${have} and buys ${qty} ${s.items} at GH₵${price} each. How much money does ${who} have left?`, a: money(a), pad: "money",
    steps: [
      { say: `Step 1: find the cost. ${qty} × GH₵${price}.`, why: "Each one costs the same, so multiply.", ask: `${qty} × ${price}?`, a: cost },
      { say: `Step 2: take the cost away from GH₵${have}: ${have} − ${cost}.`, why: "Money left = money at the start − money spent.", ask: `${have} − ${cost}?`, a },
      { say: `${who} has <b>${money(a)}</b> left.`, why: "Two steps: multiply, then subtract.", a: money(a) },
    ],
    traps: [{ v: have - price, msg: `That's after buying only <b>one</b>. ${who} buys ${qty}.`, parent: "did only one step of a two-step problem" }, { v: cost, msg: "That's how much was spent. The question asks how much is left.", parent: "stopped after step 1 of a two-step problem" }, { v: have - qty - price, msg: "Find the cost of all of them first: number × price.", parent: "added/subtracted the quantity instead of multiplying" }],
    methods: [{ t: "I multiplied, then subtracted", sound: true }, { t: `I took away GH₵${price} ${qty} times`, sound: true, note: "repeated subtraction instead of multiplying" }, { t: "I added the numbers", sound: false }, NOT_SURE] };
}
function chooseOp(L = 2) {
  if (L === 3) return trickyWording();
  const t = L === 1 ? R(1, 2) : R(0, 3), [who, other] = two();
  if (t === 0) { const per = R(4, 9), boxes = R(3, 9), tot = per * boxes; return { q: `A box holds ${per} oranges. How many boxes are needed for ${tot} oranges?`, a: String(boxes),
    steps: [{ say: "We know the total and the size of each group. We want how many groups.", why: "That's division." }, { say: `${tot} ÷ ${per} = <b>${boxes}</b> boxes.`, why: `Check: ${boxes} × ${per} = ${tot}.`, a: String(boxes) }],
    traps: [{ v: tot * per, msg: "That's a lot of boxes! We want how many groups of " + per + ": divide.", parent: "multiplied when the problem needed division" }],
    methods: [{ t: "I divided", sound: true }, { t: "I multiplied", sound: false }, { t: "I added", sound: false }, NOT_SURE] }; }
  if (t === 1) { const a = R(120, 480), b = R(110, 400); return { q: `${who} read ${a} pages last term and ${b} pages this term. How many pages altogether?`, a: grp(a + b),
    steps: [{ say: "'Altogether' means put the amounts together.", why: "That's addition." }, { say: `${a} + ${b} = <b>${grp(a + b)}</b>.`, why: "Add the two amounts.", a: grp(a + b) }],
    traps: [{ v: Math.abs(a - b), msg: "'Altogether' means we join them: add.", parent: "subtracted when the problem needed addition" }],
    methods: [{ t: "I added", sound: true }, { t: "I subtracted", sound: false }, { t: "I multiplied", sound: false }, NOT_SURE] }; }
  if (t === 2) { const a = R(300, 900), b = R(100, a - 50); return { q: `The school has ${a} exercise books. ${b} are given out. How many are left?`, a: grp(a - b),
    steps: [{ say: "'Left' means some were taken away.", why: "That's subtraction." }, { say: `${a} − ${b} = <b>${grp(a - b)}</b>.`, why: `Check: ${grp(a - b)} + ${b} = ${a}.`, a: grp(a - b) }],
    traps: [{ v: a + b, msg: "Books were given <b>out</b>, so there are fewer left: subtract.", parent: "added when the problem needed subtraction" }],
    methods: [{ t: "I subtracted", sound: true }, { t: "I added", sound: false }, { t: "I divided", sound: false }, NOT_SURE] }; }
  const per = R(3, 9), kids = R(4, 9);
  return { q: `${who} and ${other} give each of ${kids} classmates ${per} crayons. How many crayons is that?`, a: String(per * kids),
    steps: [{ say: `${kids} equal groups of ${per}.`, why: "Equal groups means multiply." }, { say: `${kids} × ${per} = <b>${per * kids}</b>.`, why: "Times-table fact.", a: String(per * kids) }],
    traps: [{ v: per + kids, msg: "Each classmate gets " + per + ", so it's " + kids + " groups of " + per + ": multiply.", parent: "added when the problem needed multiplication" }],
    methods: [{ t: "I multiplied", sound: true }, { t: "I added", sound: false }, { t: "I divided", sound: false }, NOT_SURE] };
}

// ------------------------------------------------------------------ extra level helpers (design §5.9)
function partitionMixed() {
  const h = R(1, 9), zeroT = R(0, 1) === 1;
  const t = zeroT ? 0 : R(1, 9), o = zeroT ? R(1, 9) : 0, n = h * 100 + t * 10 + o;
  const parts = shuffle([h * 100, t * 10, o].filter(Boolean));
  if (parts[0] === h * 100) parts.push(parts.shift());
  return {
    q: `Write ${parts.join(" + ")} as one number.<br><small>Careful: the parts are mixed up.</small>`, a: String(n),
    visual: { kind: "blocks", th: 0, h, t, o, reveals: true },
    steps: [
      { say: `Find the hundreds first: ${h * 100} means ${h} hundreds.`, why: "Order doesn't matter when adding, so sort the parts by place.", ask: "Hundreds digit?", a: h },
      { say: zeroT ? "There are no tens, so the tens digit is 0." : `${t * 10} means ${t} tens.`, why: "Every place needs a digit, even if it is 0.", ask: "Tens digit?", a: t },
      { say: zeroT ? `${o} ones. Put the digits together: <b>${n}</b>.` : `No ones, so the ones digit is 0: <b>${n}</b>.`, why: "Hundreds, then tens, then ones.", a: String(n) },
    ],
    traps: [{ v: zeroT ? h * 10 + o : h * 10 + t, msg: "Check every place. When a place is empty, we write a 0 there.", parent: "left out a zero placeholder (e.g. wrote 45 for 405)" }, { v: +parts.map((x) => String(x)).join(""), msg: "Sort the parts by place first: hundreds, then tens, then ones.", parent: "wrote the parts side by side instead of adding them" }],
    methods: PLACE_METHODS, praise: praiseNum(n),
  };
}
function whichDigit(len) {
  let n; do n = R(10 ** (len - 1), 10 ** len - 1); while (!/0/.test(String(n).slice(1)));
  const ds = String(n);
  const zeros = [...ds].map((d, i) => (d === "0" ? len - 1 - i : -1)).filter((x) => x >= 0);
  const place = R(0, 1) ? pick(zeros) : R(1, len - 1);
  const d = ds[len - 1 - place];
  return {
    q: `Which <b>digit</b> is in the <b>${PLACE_NAMES[place]}</b> place of ${grp(n)}?`, a: d,
    steps: [
      { say: "Name the places from the right: ones, tens, hundreds, thousands.", why: "Each place is worth 10 times the place to its right." },
      { say: `Count ${place + 1} places in from the right to reach the ${PLACE_NAMES[place]}.`, why: "The position tells us the place.", ask: `How many places from the right is the ${PLACE_NAMES[place]} place?`, a: place + 1 },
      { say: `The ${PLACE_NAMES[place]} digit is <b>${d}</b>.${d === "0" ? " A 0 means there are none of that place." : ""}`, why: "The question asks for the digit, not its value.", a: d },
    ],
    traps: [{ v: +d * 10 ** place, msg: "That's what the digit is <b>worth</b>. The question asks for the digit itself.", parent: "gave the value instead of the digit" }],
    methods: PLACE_METHODS,
  };
}
function greatestOf3(len) {
  const lo = 10 ** (len - 1), hi = 10 ** len - 1;
  const base = Math.floor(R(lo, hi) / 100) * 100;
  const tail = new Set(); while (tail.size < 3) tail.add(R(1, 99));
  const ns = [...tail].map((t) => base + t), big = Math.max(...ns), small = Math.min(...ns);
  const tens = ns.map((x) => Math.floor(x / 10) % 10), topT = Math.max(...tens), tie = tens.filter((t) => t === topT).length > 1;
  return {
    q: `Which is the <b>greatest</b>: ${ns.map(grp).join(", ")}?`, a: grp(big),
    steps: [
      { say: `All three have the same thousands and hundreds: ${grp(base)}.`, why: "When the big places match, they can't decide." },
      { say: `Compare the tens digits: ${tens.join(", ")}.`, why: "The tens place is the first one that is different.", ask: "Biggest tens digit?", a: topT },
      { say: `${tie ? "Two share that tens digit, so compare their ones. " : ""}The greatest is <b>${grp(big)}</b>.`, why: "Work from the biggest place to the smallest.", a: grp(big) },
    ],
    traps: [{ v: small, msg: "That's the <b>smallest</b>. Which one has the biggest tens digit?", parent: "picked the smallest number instead of the greatest" }],
    methods: [{ t: "I compared from the biggest place", sound: true }, { t: "I looked at the last digit", sound: false }, GUESS, NOT_SURE],
  };
}
function roundRemainder() {
  const d = R(3, 8), q = R(3, 12), r = R(1, d - 1), n = d * q + r;
  if (R(0, 4) < 3) {
    const [thing, text] = pick([
      ["cars", `${n} children are going on a school trip. Each car takes ${d} children.`],
      ["tables", `${n} guests are coming to a party. Each table seats ${d} guests.`],
      ["boxes", `${n} mangoes must be packed. Each box holds ${d} mangoes.`],
      ["trotros", `${n} passengers are waiting at the station. Each trotro takes ${d} passengers.`],
    ]);
    return { q: `${text} How many ${thing} are needed?`, a: String(q + 1),
      visual: { kind: "groups", n: q + 1, size: d, item: "●", reveals: true },
      steps: [
        { say: `Work out ${n} ÷ ${d}: how many full ${thing}, and how many left over?`, why: `${d} × ${q} = ${d * q}, and ${r} are left over.`, ask: `How many full ${thing}?`, a: q },
        { say: `The ${r} left over still need one more.`, why: "Nobody can be left behind, so round <b>up</b>." },
        { say: `${q} + 1 = <b>${q + 1}</b> ${thing}.`, why: `Check: ${q + 1} × ${d} = ${(q + 1) * d}, which is enough for ${n}.`, a: String(q + 1) },
      ],
      traps: [{ v: q, msg: `That leaves ${r} without a place. They need one more.`, parent: "forgot the leftover when the answer needed rounding up" }],
      methods: [{ t: "I divided, then added one for the leftover", sound: true }, { t: "I counted in groups", sound: true, note: "counting in groups instead of dividing" }, GUESS, NOT_SURE] };
  }
  const snack = pick(SNACKS);
  return { q: `${n} ${snack} are packed in bags of ${d}. How many <b>full</b> bags can be made?`, a: String(q),
    visual: { kind: "groups", n: q, size: d, item: "●", extra: r, reveals: true },
    steps: [
      { say: `Work out ${n} ÷ ${d}. What happens to the ones left over?`, why: `Find the biggest ${d}× fact that fits into ${n}.`, ask: "How many left over?", a: r },
      { say: `${r} is not enough for another full bag.`, why: "The question asks for full bags, so round <b>down</b>." },
      { say: `<b>${q}</b> full bags.`, why: `Check: ${q} × ${d} = ${d * q}.`, a: String(q) },
    ],
    traps: [{ v: q + 1, msg: `The last bag would only have ${r}. Is that a full bag?`, parent: "rounded up when the question asked for full groups" }],
    methods: [{ t: "I divided and ignored the leftover", sound: true }, { t: "I counted in groups", sound: true, note: "counting in groups instead of dividing" }, GUESS, NOT_SURE] };
}
function fracOfMoney() {
  const d = pick([4, 5, 10]), n = R(2, d - 1), m = R(3, 12), total = d * m, a = n * m;
  const [who] = two();
  return { q: `${who} has ${money(total)} and spends <b>${FR(n, d)}</b> of it on school supplies. How much is spent?`, a: money(a), pad: "money",
    visual: { kind: "groups", n: d, size: Math.min(m, 12), item: "●", shaded: n, reveals: true },
    steps: [
      { say: `First find ${FR(1, d)}: ${money(total)} ÷ ${d}.`, why: "Split the money into equal parts.", ask: `${total} ÷ ${d}?`, a: m },
      { say: `${FR(n, d)} is ${n} of those parts: ${n} × ${money(m)}.`, why: "The top number says how many parts.", ask: `${n} × ${m}?`, a },
      { say: `${who} spends <b>${money(a)}</b>.`, why: "Divide by the bottom, multiply by the top.", a: money(a) },
    ],
    traps: [{ v: money(m), msg: `That's just ${FR(1, d)}. Now take ${n} of those parts.`, parent: "found one part but forgot to multiply by the numerator" }, { v: money(total - a), msg: "That's how much is left. The question asks how much is spent.", parent: "found the amount left instead" }],
    methods: [{ t: "I divided by the bottom, then multiplied by the top", sound: true }, { t: "I drew a bar", sound: true }, GUESS, NOT_SURE] };
}
const pes = (x) => Math.round(x * 100);
function changeTwoItems() {
  let a, b; do { a = priced(); b = priced(); } while (a.item === b.item);
  const qa = R(1, 3), qb = R(2, 4), cost = pes(a.price) * qa + pes(b.price) * qb;
  const paid = [20, 50, 100].find((n) => n * 100 >= cost + 100) || 100;
  const [who] = two(), ch = paid * 100 - cost;
  const items = (q, x) => (q === 1 ? `${an(x.item)} ${x.item}` : `${q} ${x.items}`);
  return { q: `${who} buys ${items(qa, a)} at ${money(a.price)} each and ${items(qb, b)} at ${money(b.price)} each, and pays with a GH₵${paid} note. How much change?`, a: money(ch / 100), pad: "money",
    steps: [
      { say: `Cost of the ${qa === 1 ? a.item : a.items}: ${qa} × ${money(a.price)} = ${money((pes(a.price) * qa) / 100)}.`, why: "Same price each, so multiply.", ask: `Cost of the ${qa === 1 ? a.item : a.items}?`, a: money((pes(a.price) * qa) / 100) },
      { say: `Cost of the ${b.items}: ${qb} × ${money(b.price)} = ${money((pes(b.price) * qb) / 100)}. Total: ${money(cost / 100)}.`, why: "Add the two costs.", ask: "Total cost?", a: money(cost / 100) },
      { say: `Change: GH₵${paid} − ${money(cost / 100)} = <b>${money(ch / 100)}</b>.`, why: `Check: ${money(cost / 100)} + ${money(ch / 100)} = GH₵${paid}.`, a: money(ch / 100) },
    ],
    traps: [{ v: money(cost / 100), msg: "That's the total cost. How much comes back from the note?", parent: "stopped at the total cost instead of finding the change" }, { v: money(paid - a.price - b.price), msg: `Remember the quantities: ${qa} and ${qb}, not one of each.`, parent: "forgot to multiply by the number of items" }],
    methods: [{ t: "I found each cost, added, then subtracted", sound: true }, { t: "I counted up from the total", sound: true }, GUESS, NOT_SURE] };
}
function shareCost() {
  const k = R(2, 4), s = pick(SHOP.filter((x) => x.p.some(Number.isInteger)));
  const price = pick(s.p.filter(Number.isInteger)), qty = k * R(1, 3), cost = price * qty, each = cost / k;
  const [who] = two();
  return { q: `${who} and ${k - 1 === 1 ? "a friend" : `${k - 1} friends`} buy ${qty} ${s.items} at GH₵${price} each. They share the cost equally. How much does each person pay?`, a: money(each), pad: "money",
    steps: [
      { say: `Step 1: the total cost is ${qty} × GH₵${price}.`, why: "Same price each, so multiply.", ask: `${qty} × ${price}?`, a: cost },
      { say: `Step 2: share GH₵${cost} between ${k} people: ${cost} ÷ ${k}.`, why: `${who} counts too, so there are ${k} people.`, ask: `${cost} ÷ ${k}?`, a: each },
      { say: `Each person pays <b>${money(each)}</b>.`, why: `Check: ${k} × ${money(each)} = GH₵${cost}.`, a: money(each) },
    ],
    traps: [{ v: money(cost), msg: "That's the total. Now share it equally.", parent: "stopped after step 1 of a two-step problem" }, { v: money(cost / (k - 1)), msg: `Don't forget ${who}: there are ${k} people sharing.`, parent: "forgot to count the person in the question when sharing" }],
    methods: [{ t: "I multiplied, then divided", sound: true }, { t: "I shared the items first", sound: true }, { t: "I added the numbers", sound: false }, NOT_SURE] };
}
function trickyWording() {
  const t = R(0, 2), [who, other] = two();
  if (t === 0) {
    const out = R(110, 380), left = R(120, 450), start = out + left;
    return { q: `The school gave out ${out} exercise books. Now it has ${left} left. How many did it have at the start?`, a: grp(start),
      steps: [{ say: "'Gave out' sounds like take away, but we want the amount <b>before</b> they were given out.", why: "Read what the question asks for, not just the key words." },
        { say: `Start = given out + left = ${out} + ${left}.`, why: "The two parts make the whole we started with.", ask: `${out} + ${left}?`, a: start },
        { say: `It had <b>${grp(start)}</b> at the start.`, why: `Check: ${start} − ${out} = ${left}.`, a: grp(start) }],
      traps: [{ v: Math.abs(left - out), msg: "The start must be bigger than what's left. Add the parts back together.", parent: "subtracted because of the words 'gave out' when the problem needed addition" }],
      methods: [{ t: "I added", sound: true }, { t: "I subtracted", sound: false }, { t: "I drew a bar model", sound: true }, NOT_SURE] };
  }
  if (t === 1) {
    const y = R(20, 80), more = R(12, 45);
    return { q: `${who} has ${more} more stickers than ${other}. ${other} has ${y}. How many stickers does ${who} have?`, a: String(y + more),
      steps: [{ say: `${who} has <b>more</b> than ${other}.`, why: "So the answer is bigger than " + y + "." },
        { say: `${y} + ${more}.`, why: "'More than' here means add on.", ask: `${y} + ${more}?`, a: y + more },
        { say: `${who} has <b>${y + more}</b>.`, why: `Check: ${y + more} − ${y} = ${more}.`, a: String(y + more) }],
      traps: [{ v: Math.abs(y - more), msg: `${who} has more than ${other}, so the answer must be bigger than ${y}.`, parent: "subtracted when the problem needed addition" }],
      methods: [{ t: "I added", sound: true }, { t: "I subtracted", sound: false }, { t: "I multiplied", sound: false }, NOT_SURE] };
  }
  const k = R(3, 6), price = R(3, 9), total = k * price;
  return { q: `${who} paid GH₵${total} for ${k} rulers. They all cost the same. How much was one ruler?`, a: money(price), pad: "money",
    steps: [{ say: `We know the total and how many. We want the price of <b>one</b>.`, why: "That's sharing the total equally: division." },
      { say: `GH₵${total} ÷ ${k}.`, why: "Each ruler gets an equal share of the cost.", ask: `${total} ÷ ${k}?`, a: price },
      { say: `One ruler costs <b>${money(price)}</b>.`, why: `Check: ${k} × ${money(price)} = GH₵${total}.`, a: money(price) }],
    traps: [{ v: money(total * k), msg: "That's a lot for one ruler! Share the total between the rulers: divide.", parent: "multiplied when the problem needed division" }, { v: money(total - k), msg: "Taking away the number of rulers doesn't give one price. Share the total equally.", parent: "subtracted when the problem needed division" }],
    methods: [{ t: "I divided", sound: true }, { t: "I multiplied", sound: false }, { t: "I subtracted", sound: false }, NOT_SURE] };
}

// ------------------------------------------------------------------ Stage 5 stretch rungs
function bigNumbers(L) {
  if (L === 1) return digitValue(5);
  if (L === 3) {
    let n; do n = R(10001, 99989); while (n % 1000 === 0);
    const [p, name] = pick([[1000, "thousand"], [10000, "ten thousand"]]);
    if (n % p === 0) return bigNumbers(3);
    return roundTo(n, p, name);
  }
  return compareN(5, [0, 1, 2, 3]);
}
function negatives(L) {
  const line = (from, to, point, jumps) => ({ kind: "numberLine", from, to, marks: Array.from({ length: (to - from) / 2 + 1 }, (_, i) => from + 2 * i), point, jumps, reveals: true });
  if (L === 1) {
    const s = R(1, 6), b = R(s + 1, s + 6), a = s - b;
    return { q: `Start at ${s} on the number line and count back ${b}. Where do you land?`, a: grp(a), pad: "neg",
      visual: line(-10, 10, s, [[s, a]]),
      steps: [
        { say: `Counting back ${s} takes you to 0.`, why: "Count back one step at a time.", ask: `How many more steps after 0? (${b} − ${s})`, a: b - s },
        { say: `Then ${b - s} more below zero: <b>${grp(a)}</b>.`, why: "Numbers below zero are negative: −1, −2, −3…", a: grp(a) },
      ],
      traps: [{ v: b - s, msg: "Below zero the numbers are <b>negative</b>. Did you forget the minus sign?", parent: "left off the minus sign below zero" }, { v: a + 1, msg: "Close! Did you count 0 as a step?", parent: "missed out zero when counting across it" }],
      methods: [{ t: "I counted back past zero", sound: true }, { t: "I used the number line", sound: true }, GUESS, NOT_SURE] };
  }
  if (L === 3) {
    if (R(0, 4) < 2) {
      let a, b; do { a = -R(1, 12); b = -R(1, 12); } while (a === b);
      const colder = Math.min(a, b);
      return { q: `Which is colder: ${grp(a)} °C or ${grp(b)} °C?`, a: grp(colder), pad: "neg",
        visual: line(-14, 0, undefined, []),
        steps: [{ say: "On a number line, colder temperatures are further left.", why: "Below zero, a bigger number after the minus sign is colder." },
          { say: `${grp(colder)} is further below zero than ${grp(colder === a ? b : a)}, so <b>${grp(colder)} °C</b> is colder.`, why: `${grp(Math.abs(colder))} degrees below zero is colder than ${grp(Math.abs(colder === a ? b : a))} below.`, a: grp(colder) }],
        traps: [{ v: grp(colder === a ? b : a), msg: "Below zero, the further from 0 you are, the colder it is.", parent: "thought −3 is colder than −7 (compared the digits without the sign)" }],
        methods: [{ t: "I pictured a thermometer", sound: true }, { t: "I picked the smaller digit", sound: false }, GUESS, NOT_SURE] };
    }
    const cold = -R(3, 18), warm = R(5, 30), diff = warm - cold;
    return { q: `A freezer at the provision shop is ${grp(cold)} °C. The shop is ${warm} °C. What is the difference in temperature?`, a: String(diff), pad: "neg",
      steps: [
        { say: `From ${grp(cold)} up to 0 is ${-cold} degrees.`, why: "Split the jump at zero.", ask: `${grp(cold)} to 0 is how many degrees?`, a: -cold },
        { say: `From 0 up to ${warm} is ${warm} more.`, why: "Then count on from zero." },
        { say: `${-cold} + ${warm} = <b>${diff}</b> degrees.`, why: "Add the two jumps.", a: String(diff) },
      ],
      traps: [{ v: warm + cold, msg: "Split the jump at zero: below zero, then above zero, and add both parts.", parent: "subtracted the digits instead of counting across zero" }],
      methods: [{ t: "I split the jump at zero", sound: true }, { t: "I counted on a number line", sound: true }, GUESS, NOT_SURE] };
  }
  const t = -R(1, 8), up = R(0, 1);
  const ch = up ? R(2, 12) : R(2, 9), start = up ? t : R(1, 6), end = up ? t + ch : start - ch;
  return { q: up ? `At night it is ${grp(t)} °C. By midday it is ${ch} degrees warmer. What is the temperature at midday?` : `It is ${start} °C. The temperature falls by ${ch} degrees. What is the temperature now?`, a: grp(end), pad: "neg",
    visual: line(-12, 12, up ? t : start, [[up ? t : start, end]]),
    steps: [
      { say: up ? "Warmer means count <b>up</b> the number line." : "Falls means count <b>down</b> the number line.", why: "A thermometer is a number line standing up." },
      { say: up ? `From ${grp(t)}, count up ${ch}.` : `From ${start}, count down ${ch}.`, why: "Zero is just another step on the way." },
      { say: `The temperature is <b>${grp(end)} °C</b>.`, why: up ? `Check: ${grp(end)} − ${ch} = ${grp(t)}.` : `Check: ${grp(end)} + ${ch} = ${start}.`, a: grp(end) },
    ],
    traps: [{ v: grp(-end), msg: end < 0 ? "Below zero needs a minus sign." : "Above zero the number is positive: no minus sign.", parent: "got the sign wrong when crossing zero" }],
    methods: [{ t: "I counted on the number line", sound: true }, { t: "I split the jump at zero", sound: true }, GUESS, NOT_SURE] };
}
function shortDivision(L) {
  let n, d;
  if (L === 1) { d = R(2, 4); let a, b; do { a = R(1, Math.floor(9 / d)); b = R(0, Math.floor(9 / d)); } while (a * d > 9 || b * d > 9); n = a * d * 10 + b * d; }
  else if (L === 3) { do { d = R(3, 9); n = R(100, 999); } while (n % d === 0 || Math.floor(n / d) < 20); }
  else { do { d = R(3, 6); const q = R(12, 30); n = q * d; } while (n > 99 || Math.floor(n / 10) % d === 0); }
  const q = Math.floor(n / d), r = n % d, ans = r ? `${q} r ${r}` : String(q);
  const ds = String(n).split("").map(Number);
  const steps = [];
  let carry = 0;
  ds.forEach((digit, i) => {
    const cur = carry * 10 + digit, qd = Math.floor(cur / d), rem = cur % d, last = i === ds.length - 1;
    if (qd === 0 && i === 0) { steps.push({ say: `${cur} ÷ ${d} doesn't go, so carry the ${cur} over to the next digit.`, why: "We can't make a group yet, so the digit joins the next one." }); }
    else steps.push({ say: `${cur} ÷ ${d} = ${qd}${rem ? ` r ${rem}` : ""}. Write ${qd}${rem && !last ? `, and carry ${rem} to the next digit` : ""}.`, why: rem && !last ? `The ${rem} left over is ${rem} ${PLACE_NAMES[ds.length - 1 - i]}, which is ${rem * 10} of the next place.` : "Use your times tables to see how many fit.", ask: `${cur} ÷ ${d}? (just the whole number)`, a: qd });
    carry = rem;
  });
  steps.push({ say: `Answer: <b>${ans}</b>.`, why: `Check: ${d} × ${q}${r ? ` + ${r}` : ""} = ${n}.`, a: ans });
  const naive = ds.map((x) => Math.floor(x / d)).join("").replace(/^0+(?=\d)/, "");
  return { q: `${n} ÷ ${d} = ?${r ? "<br><small>Write a remainder like 7 r 3.</small>" : ""}`, a: ans, pad: r ? "rem" : undefined,
    steps,
    traps: naive !== String(q) ? [{ v: naive, msg: "Each leftover moves on to the next digit. Did you carry it?", parent: "forgot to carry the remainder to the next digit in short division" }] : [],
    methods: [{ t: "I used short division (the bus stop)", sound: true }, { t: "I split the number using my times tables", sound: true }, { t: "I took away lots of times", sound: true, note: "repeated subtraction instead of short division" }, NOT_SURE] };
}
function twoByTwo(L) {
  let x, y;
  do { x = L === 1 ? R(11, 19) : L === 3 ? R(31, 99) : R(12, 49); y = L === 1 ? R(11, 15) : L === 3 ? R(31, 99) : R(12, 29); } while (x % 10 === 0 || y % 10 === 0);
  const xt = Math.floor(x / 10) * 10, xo = x % 10, yt = Math.floor(y / 10) * 10, yo = y % 10;
  const parts = [[xt, yt], [xo, yt], [xt, yo], [xo, yo]], prods = parts.map(([a, b]) => a * b), a = x * y;
  return { q: `${x} × ${y} = ?`, a: grp(a),
    steps: [
      { say: `Split both numbers: ${x} = ${xt} + ${xo} and ${y} = ${yt} + ${yo}.`, why: "A grid splits one big multiplication into four small ones." },
      ...parts.map(([p, q], i) => ({ say: `${p} × ${q} = ${grp(prods[i])}.`, why: i === 0 ? `${p / 10} × ${q / 10} = ${(p / 10) * (q / 10)}, then × 100.` : "One box of the grid.", ask: `${p} × ${q}?`, a: grp(prods[i]) })),
      { say: `Add the four parts: ${prods.map(grp).join(" + ")} = <b>${grp(a)}</b>.`, why: "Every part of both numbers has been multiplied.", a: grp(a) },
    ],
    traps: [{ v: xt * yt + xo * yo, msg: "There are <b>four</b> parts: tens × tens, ones × tens, tens × ones and ones × ones.", parent: "multiplied only tens × tens and ones × ones, missing the other two parts" }],
    methods: [{ t: "I used the grid method", sound: true }, { t: "I used long multiplication", sound: true }, { t: "I added it lots of times", sound: true, note: "repeated adding, which is very slow here" }, NOT_SURE], praise: praiseNum(a) };
}
function addFractions(L) {
  const d = L === 1 ? pick([4, 5, 6, 8]) : pick([5, 6, 7, 8, 9, 10, 12]);
  if (L === 3) {
    if (R(0, 1)) {
      const n = R(1, d - 1);
      return { q: `1 − ${FR(n, d)} = ?`, a: FR(d - n, d), pad: "frac",
        visual: { kind: "fracBar", parts: d, shaded: n, reveals: true },
        steps: [{ say: `1 whole is ${FR(d, d)}.`, why: "Write the whole with the same bottom number.", ask: "1 whole = ?/" + d, a: d },
          { say: `${FR(d, d)} − ${FR(n, d)} = <b>${FR(d - n, d)}</b>.`, why: "Same-sized parts: just take away the tops.", a: FR(d - n, d) }],
        traps: [{ v: FR(1 - n, d), msg: `Write 1 as ${FR(d, d)} first.`, parent: "subtracted from 1 instead of from the whole written as a fraction" }],
        methods: [{ t: `I wrote 1 as ${FR(d, d)}`, sound: true }, { t: "I counted the parts left", sound: true }, GUESS, NOT_SURE] };
    }
    let a, b, c; do { a = R(1, d - 3); b = R(1, d - 3); c = R(1, d - 3); } while (a + b + c >= d);
    return { q: `${FR(a, d)} + ${FR(b, d)} + ${FR(c, d)} = ?`, a: FR(a + b + c, d), pad: "frac",
      steps: [{ say: "All the bottom numbers are the same, so the parts are the same size.", why: "We only count how many parts." },
        { say: `Add the tops: ${a} + ${b} + ${c} = ${a + b + c}.`, why: "The bottom number stays the same.", ask: `${a} + ${b} + ${c}?`, a: a + b + c },
        { say: `So it's <b>${FR(a + b + c, d)}</b>.`, why: "Same-sized parts, more of them.", a: FR(a + b + c, d) }],
      traps: [{ v: FR(a + b + c, 3 * d), msg: "Don't add the bottom numbers. The parts stay the same size.", parent: "added the denominators as well as the numerators" }],
      methods: [{ t: "I added the top numbers", sound: true }, { t: "I added the tops and the bottoms", sound: false }, GUESS, NOT_SURE] };
  }
  const sub = L === 2 && R(0, 1) === 1;
  let a, b; do { a = R(1, d - 1); b = R(1, d - 1); } while (sub ? a <= b : a + b >= d);
  const top = sub ? a - b : a + b;
  return { q: `${FR(a, d)} ${sub ? "−" : "+"} ${FR(b, d)} = ?`, a: FR(top, d), pad: "frac",
    visual: { kind: "fracBars", rows: [[d, a], [d, b]], reveals: true },
    steps: [{ say: `Both are in ${PARTS_NAME[d]}, so the parts are the same size.`, why: "Same bottom number, same-sized parts." },
      { say: `${sub ? "Take away" : "Add"} the tops: ${a} ${sub ? "−" : "+"} ${b} = ${top}.`, why: "The bottom number doesn't change.", ask: `${a} ${sub ? "−" : "+"} ${b}?`, a: top },
      { say: `So it's <b>${FR(top, d)}</b>.`, why: sub ? "Fewer of the same-sized parts." : "More of the same-sized parts.", a: FR(top, d) }],
    traps: sub ? [{ v: FR(a + b, d), msg: "Check the sign: this one is a <b>take away</b>.", parent: "added when the question said subtract" }] : [{ v: FR(top, 2 * d), msg: "Don't add the bottom numbers. The parts stay the same size.", parent: "added the denominators as well as the numerators" }],
    methods: [{ t: sub ? "I took away the top numbers" : "I added the top numbers", sound: true }, { t: "I used the fraction bars", sound: true }, GUESS, NOT_SURE] };
}
const PARTS_NAME = { 2: "halves", 3: "thirds", 4: "quarters", 5: "fifths", 6: "sixths", 7: "sevenths", 8: "eighths", 9: "ninths", 10: "tenths", 12: "twelfths" };
const tenth = (n) => (n >= 10 ? `${Math.floor(n / 10)}.${n % 10}` : `0.${n}`);
function decimals(L) {
  if (L === 1) {
    const n = R(1, 9);
    if (R(0, 1)) return { q: `Write <b>${FR(n, 10)}</b> as a decimal.`, a: tenth(n), pad: "dec",
      visual: { kind: "fracBar", parts: 10, shaded: n, reveals: true },
      steps: [{ say: "Tenths go in the first place after the decimal point.", why: "The point separates the wholes from the parts." },
        { say: `${n} tenths = <b>${tenth(n)}</b>.`, why: "0 wholes, then the tenths digit.", a: tenth(n) }],
      traps: [{ v: `0.0${n}`, msg: "That's hundredths. Tenths go straight after the point.", parent: "put tenths in the hundredths place" }],
      methods: [{ t: "I put the tenths after the point", sound: true }, { t: "I used the bar", sound: true }, GUESS, NOT_SURE] };
    return { q: `Write <b>${tenth(n)}</b> as a fraction.`, a: FR(n, 10), pad: "frac",
      visual: { kind: "fracBar", parts: 10, shaded: n, reveals: true },
      steps: [{ say: `The digit after the point is in the tenths place.`, why: "So the bottom number is 10.", ask: "Bottom number?", a: 10 },
        { say: `${tenth(n)} = <b>${FR(n, 10)}</b>.`, why: `${n} tenths.`, a: FR(n, 10) }],
      traps: [{ v: FR(10, n), msg: "Upside down! Tenths have 10 on the bottom.", parent: "wrote fractions upside down" }],
      methods: [{ t: "I read the tenths digit", sound: true }, GUESS, NOT_SURE] };
  }
  if (L === 3) {
    if (R(0, 4) < 3) {
      let x, yz; do { x = R(1, 8); yz = R(11, 99); } while (yz % 10 === 0 || Math.floor(yz / 10) === x);
      const xs = `0.${x}`, ys = `0.${String(yz).padStart(2, "0")}`, big = x * 10 > yz ? xs : ys, small = big === xs ? ys : xs;
      return { q: `Which is bigger: ${R(0, 1) ? `${xs} or ${ys}` : `${ys} or ${xs}`}?`, a: big, pad: "dec",
        steps: [{ say: `Write both with two decimal places: ${xs}0 and ${ys}.`, why: "A zero on the end of a decimal doesn't change it." },
          { say: `${x * 10} hundredths and ${yz} hundredths.`, why: "Now compare like with like.", ask: `${xs} = how many hundredths?`, a: x * 10 },
          { say: `So <b>${big}</b> is bigger.`, why: "Compare the tenths first: the biggest place decides.", a: big }],
        traps: [{ v: small, msg: "More digits doesn't mean bigger. Compare the <b>tenths</b> digit first.", parent: "thought a decimal with more digits is bigger (e.g. 0.65 > 0.7)" }],
        methods: [{ t: "I compared the tenths first", sound: true }, { t: "I added a zero to make them the same length", sound: true }, { t: "I picked the longer number", sound: false }, NOT_SURE] };
    }
    const [f, dec] = pick([["1/2", "0.5"], ["1/4", "0.25"], ["3/4", "0.75"], ["1/5", "0.2"], ["2/5", "0.4"], ["3/5", "0.6"], ["4/5", "0.8"]]);
    const [n, d] = f.split("/").map(Number), k = 100 / d;
    return { q: `Write <b>${f}</b> as a decimal.`, a: dec, pad: "dec",
      steps: [{ say: `Make the bottom number 10 or 100: ${f} = ${n * k}/100.`, why: `${d} × ${k} = 100, so multiply the top by ${k} too.`, ask: `${f} = ?/100`, a: n * k },
        { say: `${n * k} hundredths = <b>${dec}</b>.`, why: "Hundredths fill two places after the point.", a: dec }],
      traps: [{ v: `${n}.${d}`, msg: "The point doesn't go between the top and bottom. Change the fraction to tenths or hundredths first.", parent: "wrote the fraction's digits around a decimal point (e.g. 1/4 = 1.4)" }],
      methods: [{ t: "I changed it to hundredths", sound: true }, { t: "I knew this fact", sound: true }, GUESS, NOT_SURE] };
  }
  let a, b; do { a = R(1, 9); b = R(1, 9); } while (a + b === 10);
  return { q: `${tenth(a)} + ${tenth(b)} = ?`, a: tenth(a + b), pad: "dec",
    steps: [{ say: `${tenth(a)} is ${a} tenths and ${tenth(b)} is ${b} tenths.`, why: "Add tenths with tenths." },
      { say: `${a} + ${b} = ${a + b} tenths.`, why: "Same-sized parts.", ask: `${a} + ${b}?`, a: a + b },
      { say: a + b >= 10 ? `${a + b} tenths is 1 whole and ${a + b - 10} tenths: <b>${tenth(a + b)}</b>.` : `${a + b} tenths = <b>${tenth(a + b)}</b>.`, why: "10 tenths make 1 whole.", a: tenth(a + b) }],
    traps: [{ v: `0.${a + b}`, msg: "10 tenths make 1 whole. Carry it over the point.", parent: "wrote 0.13 for 13 tenths instead of 1.3" }],
    methods: [{ t: "I added the tenths", sound: true }, { t: "I thought of money", sound: true }, GUESS, NOT_SURE] };
}
function budget(L) {
  const [who] = two();
  if (L === 1) {
    let a, b; do { a = priced(); b = priced(); } while (a.item === b.item);
    const cost = pes(a.price) + pes(b.price), has = Math.max(1, Math.floor(cost / 100) - R(1, 3)) * 100, need = cost - has;
    return { q: `${who} has GH₵${has / 100}. ${an(a.item, true)} ${a.item} costs ${money(a.price)} and ${an(b.item)} ${b.item} costs ${money(b.price)}. How much <b>more</b> money does ${who} need to buy both?`, a: money(need / 100), pad: "money",
      steps: [{ say: `Both together cost ${money(a.price)} + ${money(b.price)} = ${money(cost / 100)}.`, why: "Find the total first.", ask: "Total cost?", a: money(cost / 100) },
        { say: `${money(cost / 100)} − GH₵${has / 100} = <b>${money(need / 100)}</b>.`, why: "The gap between the cost and the money is what's still needed.", a: money(need / 100) }],
      traps: [{ v: money(cost / 100), msg: "That's the total cost. How much more than GH₵" + has / 100 + " is it?", parent: "stopped at the total instead of finding the difference" }],
      methods: [{ t: "I added, then found the difference", sound: true }, { t: "I counted up", sound: true }, GUESS, NOT_SURE] };
  }
  if (L === 3) {
    const first = priced(), s = pick(SHOP.filter((x) => x.p.some((p) => Number.isInteger(p) && p >= 2) && x.item !== first.item)), price = pick(s.p.filter((p) => Number.isInteger(p) && p >= 2));
    const has = pick([20, 50]), left = has * 100 - pes(first.price), k = Math.floor(left / (price * 100)), spare = left - k * price * 100;
    return { q: `${who} has GH₵${has}. ${who} buys ${an(first.item)} ${first.item} for ${money(first.price)}. With the money left, how many ${s.items} at GH₵${price} each can ${who} buy?`, a: String(k),
      steps: [
        { say: `Money left: GH₵${has} − ${money(first.price)} = ${money(left / 100)}.`, why: "Step 1: take off what was spent.", ask: "Money left?", a: money(left / 100) },
        { say: `How many times does GH₵${price} fit into ${money(left / 100)}?`, why: "Step 2: divide the money left by the price." },
        { say: `${who} can buy <b>${k}</b>.`, why: spare ? `${money(spare / 100)} isn't enough for another one, so round down.` : `Check: ${k} × GH₵${price} = ${money(left / 100)}.`, a: String(k) },
      ],
      traps: [{ v: k + 1, msg: `${k + 1} would cost GH₵${(k + 1) * price}. Is there enough for that many?`, parent: "rounded up when there wasn't enough money for another one" }, { v: Math.floor(has / price), msg: `Remember the ${first.item} was bought first.`, parent: "forgot the first purchase in a two-step budget problem" }],
      methods: [{ t: "I subtracted, then divided", sound: true }, { t: "I counted up in prices", sound: true }, GUESS, NOT_SURE] };
  }
  let a, b; do { a = priced(); b = priced(); } while (a.item === b.item);
  const qa = R(2, 4), qb = R(2, 3), cost = pes(a.price) * qa + pes(b.price) * qb, has = [20, 50, 100].find((n) => n * 100 > cost) || 100, left = has * 100 - cost;
  return { q: `${who} has a budget of GH₵${has} for school supplies and buys ${qa} ${a.items} at ${money(a.price)} each and ${qb} ${b.items} at ${money(b.price)} each. How much of the budget is left?`, a: money(left / 100), pad: "money",
    steps: [
      { say: `${qa} × ${money(a.price)} = ${money((pes(a.price) * qa) / 100)}.`, why: "Cost of the first item.", ask: `${qa} × ${money(a.price)}?`, a: money((pes(a.price) * qa) / 100) },
      { say: `${qb} × ${money(b.price)} = ${money((pes(b.price) * qb) / 100)}. Total: ${money(cost / 100)}.`, why: "Cost of the second item, then add.", ask: "Total cost?", a: money(cost / 100) },
      { say: `GH₵${has} − ${money(cost / 100)} = <b>${money(left / 100)}</b> left.`, why: `Check: ${money(cost / 100)} + ${money(left / 100)} = GH₵${has}.`, a: money(left / 100) },
    ],
    traps: [{ v: money(cost / 100), msg: "That's the amount spent. How much of the budget is left?", parent: "stopped at the total instead of finding what's left" }],
    methods: [{ t: "I found each cost, added, then subtracted", sound: true }, { t: "I took each cost off the budget in turn", sound: true }, GUESS, NOT_SURE] };
}


// ------------------------------------------------------------------ the ladders
// Home activities are written for the parent: short, Accra-friendly, 5–10 minutes.
// gen(level): 1 warm-up, 2 core (the default), 3 challenge. A trap that equals the answer is dropped.
const tidy = (Q) => ({ ...Q, traps: (Q.traps || []).filter((t) => !check(String(t.v), String(Q.a), Q.q, { strict: Q.strict })) });
const rung = (area, n, name, gen, home, stage = 4) => ({ id: `${area}${n}`, area, n, name, stage, home, gen: (L = 2) => tidy(gen(L === 1 || L === 3 ? L : 2)) });
export const LADDERS = {
  pv: [
    rung("pv", 1, "Tens and ones", tensOnes, ["Make 2-digit numbers with bundles of 10 sticks or bottle tops and say how many tens and ones.", "Read bus or house numbers aloud and say what each digit is worth.", "Count coins in tens: 10, 20, 30… then add a few ones."]),
    rung("pv", 2, "Hundreds, tens and ones", partition3, ["Read prices on market labels (e.g. 345) and split them into hundreds, tens and ones.", "Write a 3-digit number with a 0 in the middle (like 405) and talk about why the 0 matters.", "Play 'make the biggest number' with three digit cards."]),
    rung("pv", 3, "Thousands", (L) => (L === 1 ? digitValue(3) : L === 3 ? whichDigit(4) : digitValue(4)), ["Read 4-digit numbers on receipts or calendars and ask what each digit is worth.", "Write the year 2026 and ask: what is the 2 at the front worth?", "Make a 4-digit number with digit cards and say its value aloud."]),
    rung("pv", 4, "Compare and order", compare4, ["Compare two prices or distances on signs and say which is bigger, and why.", "Write two 4-digit numbers and ask your child to put < or > between them.", "Order 4 family birth years from smallest to largest."]),
    rung("pv", 5, "Rounding", round4, ["When shopping, round the total to the nearest 10 cedis before paying.", "Round car number plates to the nearest hundred.", "Ask: is 3 450 closer to 3 000 or 4 000? Talk it through."]),
    rung("pv", 6, "Regrouping", regroup, ["Ask how many 10-cedi notes make 250 cedis.", "Ask how many 100s are in 3 400.", "Use bundles of sticks: break a bundle of 100 into ten 10s."]),
    rung("pv", 7, "Numbers to 100 000", bigNumbers, ["Read big numbers in the news or on a car's mileage and say what each digit is worth.", "Write 5-digit numbers with digit cards and read them aloud, e.g. 45 678.", "Round the population of your town or a stadium crowd to the nearest thousand."], 5),
    rung("pv", 8, "Negative numbers", negatives, ["Look at a freezer or a weather app for other countries and talk about temperatures below zero.", "Draw a number line from −10 to 10 and jump along it together.", "Ask: it is −2 °C and gets 5 degrees warmer. What is it now?"], 5),
  ],
  as: [
    rung("as", 1, "Facts to 20", facts20, ["Quick-fire number bonds to 10 and 20 while walking or in the car.", "Play dominoes and add the two ends.", "Use bottle tops to show 8 + 7 as 10 + 5."]),
    rung("as", 2, "2-digit adding and subtracting", (L) => addSub(2, false, L), ["Add two prices like GH₵23 + GH₵14 aloud.", "Find the difference between two ages in the family.", "Count on in tens from any number: 34, 44, 54…"]),
    rung("as", 3, "Carrying and exchanging", (L) => addSub(2, true, L), ["Add 2-digit prices that need carrying (GH₵27 + GH₵18) and say 'carry' out loud.", "Use 10-cedi notes and 1-cedi coins to show exchanging a ten.", "Work out change from GH₵50 for small purchases."]),
    rung("as", 4, "3-digit adding and subtracting", (L) => addSub(3, true, L), ["Add two 3-digit numbers from a receipt and check with an estimate.", "Find how many more pages are left in a book.", "Write a column sum and let your child be the teacher explaining each step."]),
    rung("as", 5, "Estimate and check", estimate, ["Before paying at the shop, estimate the total by rounding each price.", "Estimate how many people are at church or the market, then compare.", "After any sum, ask 'does that answer make sense?'"]),
    rung("as", 6, "Missing numbers", missing, ["Play 'I'm thinking of a number: I add 25 and get 80'.", "Ask: you have GH₵30, you need GH₵75, how much more?", "Use a bar drawing to show part + part = whole."]),
    rung("as", 7, "4-digit adding and subtracting", (L) => addSub(4, true, L), ["Add two 4-digit numbers from a receipt or bill and check with an estimate.", "Ask: a bag of rice costs GH₵1 250 per sack for a shop. How much for two?", "Take a year away from another (2026 − 1957) to find someone's age."], 5),
  ],
  md: [
    rung("md", 1, "2, 5 and 10 times tables", (L) => tables([2, 5, 10], L), ["Count in 2s, 5s and 10s while climbing stairs.", "Count shoes in pairs, fingers in 5s, coins in 10s.", "Clap and chant the 5 times table."]),
    rung("md", 2, "3, 4 and 8 times tables", (L) => tables([3, 4, 8], L), ["Count legs on chairs (4s) and stools (3s).", "Double the 4 times table to get the 8 times table.", "Quick-fire 3 × and 4 × facts during a car ride."]),
    rung("md", 3, "6, 7 and 9 times tables", (L) => tables([6, 7, 9], L), ["Clap and count in 7s while walking.", "Show the 9 times table finger trick.", "Make a 6 × 7 grid of bottle tops and count by rows."]),
    rung("md", 4, "× 10 and × 100", times10, ["Ask how many pesewas in 10 cedis, 100 cedis.", "Multiply house numbers by 10 aloud.", "Use place-value cards to show digits moving left."]),
    rung("md", 5, "Sharing with remainders", remainders, ["Share groundnuts into equal piles and talk about what is left over.", "Ask: 23 children, teams of 4: how many teams, how many left?", "Share oranges between family members and count the leftovers."]),
    rung("md", 6, "2-digit × 1-digit", twoByOne, ["Work out the cost of 6 items at GH₵14 by splitting 14 into 10 + 4.", "Count chairs in rows (e.g. 7 rows of 23).", "Draw a box split into tens and ones to show 34 × 3."]),
    rung("md", 7, "Short division", shortDivision, ["Share a big number of sweets or coins between 3 or 4 people and write it as a division.", "Practise the 'bus stop' together on paper: 84 ÷ 4, then 96 ÷ 4.", "Ask: 125 pupils, 5 per table. How many tables?"], 5),
    rung("md", 8, "2-digit × 2-digit", twoByTwo, ["Draw a grid for 23 × 14 and fill in the four boxes together.", "Work out how many seats in 12 rows of 15 chairs.", "Estimate first (20 × 10), then multiply exactly."], 5),
  ],
  fr: [
    rung("fr", 1, "Halves and quarters", halvesQuarters, ["Cut a chapati or an orange into halves and quarters.", "Fold paper into 4 equal parts and colour 1 or 3.", "Ask: is this a fair half? Why?"]),
    rung("fr", 2, "Unit fractions", unitFrac, ["Find 1/2, 1/3 and 1/4 of a pile of groundnuts.", "Talk about why 1/8 of a cake is smaller than 1/4.", "Share 12 sweets: what is 1/3 of them?"]),
    rung("fr", 3, "Fractions like 3/4", nonUnit, ["Fold a paper strip into 4 and shade 3/4.", "Cut a pawpaw into 6 slices and eat 2: what fraction is gone?", "Point at fractions on a fuel gauge or a phone battery."]),
    rung("fr", 4, "Fraction of an amount", fracOf, ["Find 3/4 of 20 sweets by sharing into 4 piles, then taking 3.", "Ask: 2/5 of GH₵50 is how much?", "Use egg trays: 2/3 of 12 eggs."]),
    rung("fr", 5, "Equivalent fractions", equiv, ["Fold paper to show 1/2 = 2/4 = 4/8.", "Cut a chapati in half, then cut each half again.", "Compare 1/2 cup and 2/4 cup when cooking."]),
    rung("fr", 6, "Comparing fractions", compareSame, ["Compare 3/8 and 5/8 of a cake drawn on paper.", "Fold two equal strips into 8 and shade different amounts.", "Ask: would you rather have 2/6 or 4/6 of a pizza?"]),
    rung("fr", 7, "Adding and subtracting fractions", addFractions, ["Cut a chapati into 8 and add 3/8 + 2/8 by putting pieces together.", "Ask: you ate 2/6 of a pawpaw and your sister 3/6. How much is gone?", "Fold a strip into 5 and take away fifths."], 5),
    rung("fr", 8, "Tenths and decimals", decimals, ["Read prices like GH₵2.50 and talk about the tenths digit.", "Measure with a ruler in cm and mm: 4.7 cm is 4 cm and 7 mm.", "Ask which is bigger: 0.7 or 0.65? Then check with money (70p or 65p)."], 5),
  ],
  mw: [
    rung("mw", 1, "Cedis and pesewas", cedisPesewas, ["Count coins at home and change the total into cedis and pesewas.", "Read prices on shop shelves and say them in pesewas.", "Add two small prices together aloud."]),
    rung("mw", 2, "Giving change", change, ["Let your child work out the change when you buy something small.", "Play shop at home with real coins.", "Count up from the price to the note, like a shopkeeper."]),
    rung("mw", 3, "Two-step problems", twoStep, ["Ask: 3 books at GH₵4 each, how much change from GH₵20?", "Plan a small shopping trip with a budget.", "Make up a two-step story problem together."]),
    rung("mw", 4, "Choosing the operation", chooseOp, ["Read a word problem together and ask: add, subtract, multiply or divide? Why?", "Spot key words like 'altogether', 'left', 'each', 'share'.", "Let your child make up a problem for you to solve."]),
    rung("mw", 5, "Budgets", budget, ["Give a small budget (e.g. GH₵20) for a shopping list and let your child plan what fits.", "At the market, ask how much is left after two purchases.", "Ask: with GH₵50, how many GH₵6 items can you buy, and how much is left?"], 5),
  ],
};

export const AREAS = ["pv", "as", "md", "fr", "mw"];
export const AREA_NAMES = { pv: "Place value", as: "Adding and subtracting", md: "Multiplying and dividing", fr: "Fractions", mw: "Money and word problems" };
export const RUNG = Object.fromEntries(Object.values(LADDERS).flat().map((r) => [r.id, r]));
export const ENTRY = { pv: "pv3", as: "as4", md: "md3", fr: "fr3", mw: "mw3" };

export const TOPICS = [
  { id: "pv", name: "Place value and rounding", rungs: ["pv3", "pv4", "pv5", "pv6"] },
  { id: "as", name: "Adding and subtracting", rungs: ["as4", "as5", "as6"] },
  { id: "tt", name: "Times tables", rungs: ["md1", "md2", "md3"] },
  { id: "md", name: "Multiplying and dividing", rungs: ["md4", "md5", "md6"] },
  { id: "fr", name: "Fractions", rungs: ["fr3", "fr4", "fr5", "fr6"] },
  { id: "mw", name: "Money and word problems", rungs: ["mw1", "mw2", "mw3", "mw4"] },
  { id: "time", name: "Time", rungs: [], soon: true },
  { id: "geo", name: "Shapes and geometry", rungs: [], soon: true },
  { id: "meas", name: "Measuring", rungs: [], soon: true },
  { id: "data", name: "Data and graphs", rungs: [], soon: true },
];
