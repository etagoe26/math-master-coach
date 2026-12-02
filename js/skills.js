// Skill ladders for Cambridge Primary Stage 4 Number (with lower rungs to fill gaps).
// Every rung has a question generator. A generated question Q is:
//   { q, a, strict?, pad?, shade?, visual?, steps: [{say, why, ask?, a?}], traps: [{v, msg, parent}],
//     methods?: [{t, sound, note?}], praise?(given) -> string|null }
// steps: the worked example / hints, one at a time. Steps with `ask` are filled in by the child in
// "Together". The last step's `a` is always the final answer.
// The child never sees stage numbers: rungs are shown by name only.
import { grp, money } from "./format.js";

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
const PLACE_NAMES = ["ones", "tens", "hundreds", "thousands"];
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
  const shown = ds.map((d, i) => (i === idx ? `<b class="hl">${d}</b>` : d)).join("");
  const spaced = len >= 4 ? shown.replace(/^(<b class="hl">\d<\/b>|\d)/, "$1 ") : shown;
  return {
    q: `What is the <b>value</b> of the highlighted digit in ${spaced}?`, a: grp(val),
    visual: { kind: "blocks", th: Math.floor(n / 1000) % 10, h: Math.floor(n / 100) % 10, t: Math.floor(n / 10) % 10, o: n % 10, reveals: true },
    steps: [
      { say: "Name the places from the right: ones, tens, hundreds, thousands.", why: "Each place is worth 10 times the place to its right." },
      { say: `The ${ds[idx]} is in the <b>${PLACE_NAMES[place]}</b> place.`, why: "Its position tells us what it is worth.", ask: "Which place? Type 1 for ones, 10 for tens, 100 for hundreds, 1000 for thousands.", a: grp(10 ** place) },
      { say: `Value = ${ds[idx]} × ${grp(10 ** place)} = <b>${grp(val)}</b>.`, why: "A digit's value is the digit times its place.", a: grp(val) },
    ],
    traps: place > 0 ? [{ v: +ds[idx], msg: "That's the digit itself. What is it <b>worth</b> in its place?", parent: "gave the digit instead of its value (e.g. 4 instead of 400)" }] : [],
    methods: PLACE_METHODS,
  };
}
function partition3() {
  const h = R(1, 9), t = R(0, 9), o = R(0, 9), n = h * 100 + t * 10 + o;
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
function compare4() {
  const a = R(1000, 9999);
  const diffPlace = pick([0, 1, 2]);
  let b = a + (R(1, 9) * 10 ** diffPlace) * pick([1, -1]);
  if (b < 1000 || b > 9999 || b === a) b = a + 10 ** diffPlace * (a % 10 ** (diffPlace + 1) < 5 * 10 ** diffPlace ? 1 : -1);
  const sign = a > b ? ">" : "<";
  return {
    q: `Which sign goes in the box? ${grp(a)} ☐ ${grp(b)} <br><small>Use &lt; (is less than) or &gt; (is greater than).</small>`, a: sign === ">" ? "&gt;" : "&lt;",
    pad: "cmp",
    steps: (() => {
      const A = String(a), B = String(b);
      const i = [...A].findIndex((d, k) => d !== B[k]), pv = 10 ** (3 - i);
      const da = +A[i], db = +B[i];
      return [
        { say: "Compare from the biggest place: thousands first, then hundreds, then tens.", why: "The biggest place matters most." },
        { say: `The first place that is different is the <b>${PLACE_NAMES[3 - i]}</b>: ${da} and ${db}.`, why: "All the bigger places are the same, so this place decides.",
          ask: "Which place is the first to be different? Type 1000, 100, 10 or 1.", a: grp(pv) },
        { say: `${da} ${da > db ? "&gt;" : "&lt;"} ${db}, so ${grp(a)} <b>${sign === ">" ? "&gt;" : "&lt;"}</b> ${grp(b)}. The open side faces the bigger number.`, why: "The sign opens towards the bigger number.", a: sign === ">" ? "&gt;" : "&lt;" },
      ];
    })(),
    traps: [],
    methods: [{ t: "I compared from the biggest place", sound: true }, { t: "I looked at the last digit", sound: false }, GUESS, NOT_SURE],
  };
}
function round4() {
  const n = R(1001, 9989);
  const [p, name] = pick([[10, "ten"], [100, "hundred"], [1000, "thousand"]]);
  const down = Math.floor(n / p) * p, look = Math.floor(n / (p / 10)) % 10, a = Math.round(n / p) * p;
  if (n % p === 0) return round4();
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
function regroup() {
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
  const m = Math.floor(n / 10) * 10, ts = m / 10;
  return {
    q: `How many <b>tens</b> are in ${grp(m)} altogether?`, a: grp(ts),
    steps: [
      { say: `Every 100 is 10 tens, and every 1 000 is 100 tens.`, why: "Tens are smaller pieces, so there are more of them." },
      { say: `Cover the ones digit of ${grp(m)}: what's left shows the tens.`, why: "Dividing by 10 moves each digit one place right.", ask: "Number left when you cover the 0?", a: grp(ts) },
      { say: `So ${grp(m)} = <b>${grp(ts)}</b> tens.`, why: "That is how many groups of 10 fit.", a: grp(ts) },
    ],
    traps: [{ v: Math.floor(m / 10) % 10, msg: "That's just the tens digit. Count all the tens, including the ones inside the hundreds and thousands.", parent: "counted only the tens digit, not all the tens" }],
    methods: [{ t: "I covered the ones digit", sound: true }, { t: "I divided by 10", sound: true }, GUESS, NOT_SURE],
  };
}
function tensOnes() {
  const t = R(1, 9), o = R(0, 9), n = t * 10 + o;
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
function facts20() {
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
function addSub(digits, carry) {
  const lo = 10 ** (digits - 1), hi = 10 ** digits - 1;
  const isAdd = R(0, 1) === 1;
  let x, y;
  for (let guard = 0; guard < 200; guard++) {
    x = R(lo, hi); y = R(lo, hi);
    if (isAdd) {
      const c = String(x).split("").reverse().some((d, i) => +d + +(String(y).split("").reverse()[i] || 0) >= 10);
      const onesCarry = (x % 10) + (y % 10) >= 10;
      // 2-digit sums stay under 100; the carrying rungs always carry from the ones.
      if (c === carry && (!carry || onesCarry) && x + y <= (digits === 3 ? 999 : 99)) break;
    } else {
      if (x < y) [x, y] = [y, x];
      if (x === y) continue;
      const xs = String(x).split("").reverse(), ys = String(y).split("").reverse();
      const ex = xs.some((d, i) => +d < +(ys[i] || 0));
      if (ex === carry && (!carry || x % 10 < y % 10)) break;
    }
  }
  if (isAdd) {
    const a = x + y;
    return { q: `${grp(x)} + ${grp(y)} = ?`, a: grp(a), visual: digits <= 2 ? { kind: "blocks", th: 0, h: 0, t: Math.floor(x / 10), o: x % 10 } : undefined,
      steps: finish(addSteps(x, y), `So ${grp(x)} + ${grp(y)} = <b>${grp(a)}</b>.`, `Check by estimating: about ${Math.round(x / 10 ** (digits - 1)) * 10 ** (digits - 1)} + ${Math.round(y / 10 ** (digits - 1)) * 10 ** (digits - 1)}.`, grp(a)),
      traps: carry ? [{ v: noCarryAdd(x, y), msg: "Check the columns where the total was 10 or more. Did you <b>carry</b> the 1?", parent: "forgot to carry when a column added to 10 or more" }] : [],
      methods: COLUMN_METHODS(true), praise: praiseNum(a) };
  }
  const a = x - y;
  return { q: `${grp(x)} − ${grp(y)} = ?`, a: grp(a),
    steps: finish(subSteps(x, y), `So ${grp(x)} − ${grp(y)} = <b>${grp(a)}</b>.`, `Check: ${grp(a)} + ${grp(y)} = ${grp(x)}.`, grp(a)),
    traps: carry ? [{ v: smallFromBig(x, y), msg: "In some columns the top digit is smaller. Don't flip them: <b>exchange</b> 1 from the next column instead.", parent: "took the smaller digit from the bigger one in each column instead of exchanging" }] : [],
    methods: COLUMN_METHODS(false), praise: praiseNum(a) };
}
function noCarryAdd(x, y) {
  const xs = String(x).split("").reverse(), ys = String(y).split("").reverse();
  return +xs.map((d, i) => (+d + +(ys[i] || 0)) % 10).reverse().join("");
}
function smallFromBig(x, y) {
  const xs = String(x).split("").reverse(), ys = String(y).split("").reverse();
  return +xs.map((d, i) => Math.abs(+d - +(ys[i] || 0))).reverse().join("");
}
function estimate() {
  const x = R(120, 880), y = R(120, 880);
  const rx = Math.round(x / 100) * 100, ry = Math.round(y / 100) * 100;
  const isAdd = R(0, 1) || x - y === 0;
  const [p, q] = !isAdd && x < y ? [y, x] : [x, y];
  const [rp, rq] = !isAdd && x < y ? [ry, rx] : [rx, ry];
  const a = isAdd ? rp + rq : rp - rq;
  return { q: `<b>Estimate</b> ${p} ${isAdd ? "+" : "−"} ${q} by rounding each number to the nearest hundred first.`, a: grp(a),
    steps: [
      { say: `${p} rounds to ${rp}.`, why: "Look at the tens digit: 5 or more rounds up.", ask: `${p} to the nearest hundred?`, a: grp(rp) },
      { say: `${q} rounds to ${rq}.`, why: "Same rule.", ask: `${q} to the nearest hundred?`, a: grp(rq) },
      { say: `${rp} ${isAdd ? "+" : "−"} ${rq} = <b>${grp(a)}</b>.`, why: "Round numbers are quick to work with, so we can check our real answer.", a: grp(a) },
    ],
    traps: [{ v: isAdd ? p + q : p - q, msg: "That's the exact answer! For an estimate, round each number to the nearest hundred first.", parent: "worked out the exact answer instead of estimating" }],
    methods: [{ t: "I rounded each number first", sound: true }, { t: "I worked it out exactly, then rounded", sound: false }, GUESS, NOT_SURE] };
}
function missing() {
  const x = R(120, 600), y = R(100, 399);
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
function tables(set) {
  const k = pick(set), m = R(2, 10), p = k * m;
  const snack = pick(SNACKS), [who] = two();
  const t = R(0, 2);
  if (t === 0) return { q: `${k} × ${m} = ?`, a: String(p),
    visual: { kind: "array", r: m <= 6 ? m : k, c: m <= 6 ? k : m, reveals: true },
    steps: [{ say: `${k} × ${m} means ${m} groups of ${k}.`, why: "Multiplying is quick adding of equal groups." },
      { say: m > 5 ? `Use a fact you know: 5 × ${k} = ${5 * k}, then ${m - 5} more ${k}s.` : `Count in ${k}s: ${Array.from({ length: m }, (_, i) => k * (i + 1)).join(", ")}.`, why: "Break hard facts into easy ones.", ask: m > 5 ? `What is 5 × ${k}?` : undefined, a: m > 5 ? 5 * k : undefined },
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
function times10() {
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
function remainders() {
  const d = R(3, 9), q = R(3, 12), r = R(1, d - 1), n = d * q + r;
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
function twoByOne() {
  const x = R(12, 49), y = R(3, 9), t = Math.floor(x / 10) * 10, o = x % 10, a = x * y;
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
function halvesQuarters() {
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
function unitFrac() {
  const d = pick([2, 3, 4, 5, 10]), m = R(2, 6), total = d * m;
  if (R(0, 2) > 0) {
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
function nonUnit() {
  const d = pick([3, 4, 5, 6, 8, 10]), n = R(2, d - 1);
  if (R(0, 1)) return { q: `Shade <b>${FR(n, d)}</b> of the bar. Tap the parts to shade them.`, a: String(n), shade: { parts: d },
    steps: [{ say: `The bar has ${d} equal parts.`, why: `${d} is the denominator: the number of equal parts.` },
      { say: `Shade <b>${n}</b> parts.`, why: `${n} is the numerator: how many parts we take.`, a: String(n) }], traps: [], methods: undefined };
  return { q: `What fraction of the bar is shaded?`, a: FR(n, d), pad: "frac", visual: { kind: "fracBar", parts: d, shaded: n },
    steps: [{ say: `Count all the equal parts.`, why: "That's the bottom number.", ask: "How many parts in total?", a: d },
      { say: `Count the shaded parts: ${n}. So it's <b>${FR(n, d)}</b>.`, why: "That's the top number.", a: FR(n, d) }],
    traps: [{ v: FR(d, n), msg: "Upside down! The bottom number is the total parts.", parent: "wrote fractions upside down" }, { v: FR(n, d - n), msg: "Compare with <b>all</b> the parts, not the unshaded ones.", parent: "compared shaded parts with unshaded parts instead of the whole" }],
    methods: [{ t: "I counted all the parts, then the shaded ones", sound: true }, GUESS, NOT_SURE] };
}
function fracOf() {
  const d = pick([2, 3, 4, 5, 10]), n = R(2, Math.max(2, d - 1)), m = R(2, 8), total = d * m, a = n * m;
  if (n >= d) return fracOf();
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
function equiv() {
  const [n, d] = pick([[1, 2], [1, 4], [3, 4], [1, 3], [2, 3], [1, 5]]), k = pick([2, 3, 4].filter((x) => d * x <= 12));
  return { q: `${FR(n, d)} = ☐/${d * k}. What goes in the box?`, a: String(n * k),
    visual: { kind: "fracBars", rows: [[d, n], [d * k, n * k]], reveals: true },
    steps: [
      { say: `The bottom changed from ${d} to ${d * k}: that's × ${k}.`, why: "Each part was cut into smaller equal parts.", ask: `${d} × what = ${d * k}?`, a: k },
      { say: `Do the same to the top: ${n} × ${k} = <b>${n * k}</b>.`, why: "Same amount, just cut into more pieces.", a: String(n * k) },
    ],
    traps: [{ v: n + (d * k - d), msg: "We don't add the same number. Multiply top and bottom by the same number.", parent: "added instead of multiplying to make equivalent fractions" }],
    methods: [{ t: "I multiplied the top and bottom by the same number", sound: true }, { t: "I looked at the fraction bars", sound: true }, GUESS, NOT_SURE] };
}
function compareSame() {
  const d = pick([5, 6, 8, 10, 12]);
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
function cedisPesewas() {
  if (R(0, 1)) {
    const c = R(1, 9), p = pick([0, 50, 20, 10, 80]), total = c * 100 + p;
    const amt = money(c + p / 100);
    return { q: `GH₵1 = 100 pesewas. How many pesewas is <b>${amt}</b>?`, a: grp(total),
      steps: [
        { say: `${c} cedis = ${c} × 100 = ${c * 100} pesewas.`, why: "Each cedi is 100 pesewas.", ask: `${c} cedis in pesewas?`, a: c * 100 },
        { say: `${c * 100} + ${p} = <b>${grp(total)}</b> pesewas.`, why: "Add the pesewas you already had.", a: grp(total) },
      ],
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
function change() {
  const s = priced(), qty = R(1, 3), cost = s.price * qty;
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
function twoStep() {
  const s = pick(SHOP.filter((x) => x.p.some(Number.isInteger)));
  const price = pick(s.p.filter(Number.isInteger)), qty = R(2, 5), cost = price * qty;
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
function chooseOp() {
  const t = R(0, 3), [who, other] = two();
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

// ------------------------------------------------------------------ the ladders
// Home activities are written for the parent: short, Accra-friendly, 5–10 minutes.
const rung = (area, n, name, gen, home) => ({ id: `${area}${n}`, area, n, name, gen, home });
export const LADDERS = {
  pv: [
    rung("pv", 1, "Tens and ones", tensOnes, ["Make 2-digit numbers with bundles of 10 sticks or bottle tops and say how many tens and ones.", "Read bus or house numbers aloud and say what each digit is worth.", "Count coins in tens: 10, 20, 30… then add a few ones."]),
    rung("pv", 2, "Hundreds, tens and ones", partition3, ["Read prices on market labels (e.g. 345) and split them into hundreds, tens and ones.", "Write a 3-digit number with a 0 in the middle (like 405) and talk about why the 0 matters.", "Play 'make the biggest number' with three digit cards."]),
    rung("pv", 3, "Thousands", () => digitValue(4), ["Read 4-digit numbers on receipts or calendars and ask what each digit is worth.", "Write the year 2026 and ask: what is the 2 at the front worth?", "Make a 4-digit number with digit cards and say its value aloud."]),
    rung("pv", 4, "Compare and order", compare4, ["Compare two prices or distances on signs and say which is bigger, and why.", "Write two 4-digit numbers and ask your child to put < or > between them.", "Order 4 family birth years from smallest to largest."]),
    rung("pv", 5, "Rounding", round4, ["When shopping, round the total to the nearest 10 cedis before paying.", "Round car number plates to the nearest hundred.", "Ask: is 3 450 closer to 3 000 or 4 000? Talk it through."]),
    rung("pv", 6, "Regrouping", regroup, ["Ask how many 10-cedi notes make 250 cedis.", "Ask how many 100s are in 3 400.", "Use bundles of sticks: break a bundle of 100 into ten 10s."]),
  ],
  as: [
    rung("as", 1, "Facts to 20", facts20, ["Quick-fire number bonds to 10 and 20 while walking or in the car.", "Play dominoes and add the two ends.", "Use bottle tops to show 8 + 7 as 10 + 5."]),
    rung("as", 2, "2-digit adding and subtracting", () => addSub(2, false), ["Add two prices like GH₵23 + GH₵14 aloud.", "Find the difference between two ages in the family.", "Count on in tens from any number: 34, 44, 54…"]),
    rung("as", 3, "Carrying and exchanging", () => addSub(2, true), ["Add 2-digit prices that need carrying (GH₵27 + GH₵18) and say 'carry' out loud.", "Use 10-cedi notes and 1-cedi coins to show exchanging a ten.", "Work out change from GH₵50 for small purchases."]),
    rung("as", 4, "3-digit adding and subtracting", () => addSub(3, true), ["Add two 3-digit numbers from a receipt and check with an estimate.", "Find how many more pages are left in a book.", "Write a column sum and let your child be the teacher explaining each step."]),
    rung("as", 5, "Estimate and check", estimate, ["Before paying at the shop, estimate the total by rounding each price.", "Estimate how many people are at church or the market, then compare.", "After any sum, ask 'does that answer make sense?'"]),
    rung("as", 6, "Missing numbers", missing, ["Play 'I'm thinking of a number: I add 25 and get 80'.", "Ask: you have GH₵30, you need GH₵75, how much more?", "Use a bar drawing to show part + part = whole."]),
  ],
  md: [
    rung("md", 1, "2, 5 and 10 times tables", () => tables([2, 5, 10]), ["Count in 2s, 5s and 10s while climbing stairs.", "Count shoes in pairs, fingers in 5s, coins in 10s.", "Clap and chant the 5 times table."]),
    rung("md", 2, "3, 4 and 8 times tables", () => tables([3, 4, 8]), ["Count legs on chairs (4s) and stools (3s).", "Double the 4 times table to get the 8 times table.", "Quick-fire 3 × and 4 × facts during a car ride."]),
    rung("md", 3, "6, 7 and 9 times tables", () => tables([6, 7, 9]), ["Clap and count in 7s while walking.", "Show the 9 times table finger trick.", "Make a 6 × 7 grid of bottle tops and count by rows."]),
    rung("md", 4, "× 10 and × 100", times10, ["Ask how many pesewas in 10 cedis, 100 cedis.", "Multiply house numbers by 10 aloud.", "Use place-value cards to show digits moving left."]),
    rung("md", 5, "Sharing with remainders", remainders, ["Share groundnuts into equal piles and talk about what is left over.", "Ask: 23 children, teams of 4: how many teams, how many left?", "Share oranges between family members and count the leftovers."]),
    rung("md", 6, "2-digit × 1-digit", twoByOne, ["Work out the cost of 6 items at GH₵14 by splitting 14 into 10 + 4.", "Count chairs in rows (e.g. 7 rows of 23).", "Draw a box split into tens and ones to show 34 × 3."]),
  ],
  fr: [
    rung("fr", 1, "Halves and quarters", halvesQuarters, ["Cut a chapati or an orange into halves and quarters.", "Fold paper into 4 equal parts and colour 1 or 3.", "Ask: is this a fair half? Why?"]),
    rung("fr", 2, "Unit fractions", unitFrac, ["Find 1/2, 1/3 and 1/4 of a pile of groundnuts.", "Talk about why 1/8 of a cake is smaller than 1/4.", "Share 12 sweets: what is 1/3 of them?"]),
    rung("fr", 3, "Fractions like 3/4", nonUnit, ["Fold a paper strip into 4 and shade 3/4.", "Cut a pawpaw into 6 slices and eat 2: what fraction is gone?", "Point at fractions on a fuel gauge or a phone battery."]),
    rung("fr", 4, "Fraction of an amount", fracOf, ["Find 3/4 of 20 sweets by sharing into 4 piles, then taking 3.", "Ask: 2/5 of GH₵50 is how much?", "Use egg trays: 2/3 of 12 eggs."]),
    rung("fr", 5, "Equivalent fractions", equiv, ["Fold paper to show 1/2 = 2/4 = 4/8.", "Cut a chapati in half, then cut each half again.", "Compare 1/2 cup and 2/4 cup when cooking."]),
    rung("fr", 6, "Comparing fractions", compareSame, ["Compare 3/8 and 5/8 of a cake drawn on paper.", "Fold two equal strips into 8 and shade different amounts.", "Ask: would you rather have 2/6 or 4/6 of a pizza?"]),
  ],
  mw: [
    rung("mw", 1, "Cedis and pesewas", cedisPesewas, ["Count coins at home and change the total into cedis and pesewas.", "Read prices on shop shelves and say them in pesewas.", "Add two small prices together aloud."]),
    rung("mw", 2, "Giving change", change, ["Let your child work out the change when you buy something small.", "Play shop at home with real coins.", "Count up from the price to the note, like a shopkeeper."]),
    rung("mw", 3, "Two-step problems", twoStep, ["Ask: 3 books at GH₵4 each, how much change from GH₵20?", "Plan a small shopping trip with a budget.", "Make up a two-step story problem together."]),
    rung("mw", 4, "Choosing the operation", chooseOp, ["Read a word problem together and ask: add, subtract, multiply or divide? Why?", "Spot key words like 'altogether', 'left', 'each', 'share'.", "Let your child make up a problem for you to solve."]),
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
