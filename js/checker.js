// Answer checking: decides whether a typed answer matches a model answer from the workbook.
// Model answers are display strings ("5.6 × 10^6", "1 7/8 cups", "(3, 2)", "x &gt; 6"), so the
// checker builds a few acceptable "candidates" from each and compares as text, as a number, or as a list.

const ENTITIES = { "&nbsp;": " ", "&lt;": "<", "&gt;": ">", "&amp;": "&", "&quot;": '"', "&#39;": "'" };

export function plain(markup) {
  return String(markup)
    .replace(/<[^>]+>/g, "")
    .replace(/&[a-z#0-9]+;/gi, (e) => ENTITIES[e] ?? e)
    .replace(/ /g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function unify(s) {
  return s
    .toLowerCase()
    .replace(/[−–—]/g, "-")
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/≤/g, "<=")
    .replace(/≥/g, ">=")
    .replace(/≠/g, "!=")
    .replace(/ /g, " ")
    .replace(/\s*\b(?:remainder|rem)\b\s*/g, " r ")
    .trim();
}

const REMAINDER = /^\s*\d+\s*r\s*\d+\s*$/;

function stripThousands(t) {
  let prev;
  do {
    prev = t;
    t = t.replace(/(\d)[ ,](?=\d{3}(?!\d))/g, "$1");
  } while (t !== prev);
  return t;
}

const UNIT_REST = /^[a-z%°\s/^23.]*$/; // e.g. "cm^2", "km/h", "%", "°c", "cups"

/** Parse a single number in many school formats. Returns {value, repeating} or null. */
export function parseNumber(input) {
  let t = unify(input);
  t = t.replace(/^(-?)\s*(?:\$|gh₵|ghs|gh¢|₵|¢)\s*/, "$1").replace(/^about\s+/, "");
  // French-style decimal comma: "4,50" means 4.50 and "0,7" means 0.7 (1 or 2 digits; 3 digits is a thousands comma).
  t = t.replace(/^(-?\d+),(\d{1,2})(?!\d)/, "$1.$2");
  t = stripThousands(t);
  const pats = [
    [/^(-?)√\(?\s*(\d*\.?\d+)\s*\)?/, (m) => (m[1] ? -1 : 1) * Math.sqrt(+m[2])],
    [/^(-?\d*\.?\d+)\s*[*x]\s*10\s*\^\s*\(?\s*(-?\d+)\s*\)?/, (m) => +m[1] * 10 ** +m[2]],
    [/^10\s*\^\s*\(?\s*(-?\d+)\s*\)?/, (m) => 10 ** +m[1]],
    [/^(-?)(\d+)\s+(\d+)\s*\/\s*(\d+)/, (m) => (m[1] ? -1 : 1) * (+m[2] + +m[3] / +m[4])],
    [/^(-?\d*\.?\d+)\s*\/\s*(\d*\.?\d+)/, (m) => +m[1] / +m[2]],
    [/^(-?\d*\.?\d+)(\.\.\.)?/, (m) => +m[1]],
  ];
  for (const [re, fn] of pats) {
    const m = t.match(re);
    if (!m) continue;
    const rest = t.slice(m[0].length).trim();
    if (!UNIT_REST.test(rest)) return null;
    const value = fn(m);
    if (!Number.isFinite(value)) return null;
    return { value, repeating: /\.\.\./.test(m[0]) };
  }
  return null;
}

function parseList(input) {
  let t = unify(input).replace(/^\((.*)\)$/, "$1");
  t = t.replace(/(\d),(\d{3})(?!\d)/g, "$1$2");
  const parts = t.split(/\s*[,;]\s*/).filter(Boolean);
  if (parts.length < 2) return null;
  const nums = parts.map(parseNumber);
  return nums.every(Boolean) ? nums : null;
}

const SYNONYMS = { rational: "r", irrational: "i" };

export function normText(s) {
  let t = unify(plain(s))
    .replace(/^(the|a|an)\s+/, "")
    .replace(/[.!]+$/, "")
    .replace(/\s+/g, "");
  return SYNONYMS[t] ?? t;
}

function candidates(answer) {
  const a = plain(answer);
  const out = [a];
  if (!/^\(.*\)$/.test(a)) {
    const m = a.match(/^(.*?)\s*\((.*)\)\s*$/);
    if (m) {
      out.push(m[1], m[2].replace(/^=\s*/, ""));
    }
  }
  for (const c of [...out]) {
    if (c.includes("≈")) out.push(...c.split("≈").map((x) => x.trim()));
  }
  for (const c of [...out]) {
    if (c.includes(" = ")) out.push(c.split(" = ").pop().trim());
  }
  for (const c of [...out]) {
    const wm = unify(c).match(/^[a-z\s]+?\s(-?\$?[\d.]+(?:\s\d{3})*)\s*[a-z%°^23\s]*$/);
    if (wm) out.push(wm[1]);
  }
  return [...new Set(out.map((x) => x.trim()).filter(Boolean))];
}

function close(u, c, { estimate }) {
  if (c.repeating || u.repeating) return Math.abs(u.value - c.value) < 0.01 * Math.max(1, Math.abs(c.value));
  if (estimate) return Math.abs(u.value - c.value) <= 0.051;
  return Math.abs(u.value - c.value) <= 1e-9 * Math.max(1, Math.abs(c.value));
}

/** True when the answer is a sentence/explanation that the student should compare herself. */
export function isSelfCheck(answer) {
  if (typeof answer !== "string") return true;
  const a = plain(answer);
  const core = a.replace(/\(.*?\)/g, "").trim();
  const words = core.split(/\s+/).filter((w) => /[a-z]{2,}/i.test(w));
  return /[a-z]:\s/i.test(a) || a.includes(";") || words.length >= 3 || core.length > 44;
}

/** Does the typed answer match the model answer? `question` is used to allow rounding on estimates. */
export function check(user, answer, question = "", { strict = false } = {}) {
  if (!String(user).trim()) return false;
  // Division with a remainder ("14 r 2") must match as text: the number parser would read it as 14.
  if (REMAINDER.test(unify(plain(answer)))) return unify(plain(answer)).replace(/\s+/g, "") === unify(String(user)).replace(/\s+/g, "");
  if (strict) return candidates(answer).some((c) => normText(user) === normText(c));
  const q = typeof question === "string" ? plain(question) : "";
  const estimate = /≈|round|estimate/i.test(q) || plain(answer).includes("≈");
  const uText = normText(user);
  const uNum = parseNumber(user);
  const uList = parseList(user);
  for (const cand of candidates(answer)) {
    if (uText === normText(cand)) return true;
    const cNum = parseNumber(cand);
    if (uNum && cNum && close(uNum, cNum, { estimate })) return true;
    const cList = parseList(cand);
    if (uList && cList && uList.length === cList.length && uList.every((u, i) => close(u, cList[i], { estimate })))
      return true;
  }
  return false;
}

// ------------------------------------------------------------------ mistake diagnosis
const isPow10 = (r) => {
  if (!(r > 0)) return false;
  const e = Math.log10(r);
  return Math.abs(e - Math.round(e)) < 1e-9 && Math.round(e) !== 0;
};
const near = (x, y) => Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(y));

/**
 * Explain what probably went wrong, in kid-friendly words. Returns a sentence, or null when
 * there is no confident guess. `traps` are known wrong answers from the question generator:
 * [{ v: number|string, msg }].
 */
export function diagnose(user, answer, question = "", { strict = false, traps = [] } = {}) {
  const u = String(user ?? "").trim();
  if (!u) return null;
  const q = typeof question === "string" ? plain(question) : "";
  const uNum = parseNumber(u);
  for (const t of traps) {
    if (typeof t.v === "number" ? uNum && near(uNum.value, t.v) : normText(u) === normText(t.v)) return t.msg;
  }
  const cands = candidates(answer);
  const ut = normText(u);
  // Comparison symbols the wrong way round.
  if ((ut === "<" || ut === ">") && cands.some((c) => [">", "<"].includes(normText(c)) && normText(c) !== ut))
    return "Flip it! The open side of the sign faces the <b>bigger</b> number.";
  if (!uNum) return null;
  for (const c of cands) {
    const cNum = parseNumber(c);
    if (!cNum) continue;
    const cv = cNum.value, uv = uNum.value;
    if (near(uv, cv)) {
      if (strict && /simplif|lowest/i.test(q)) return "That's the right amount, but it isn't in <b>simplest form</b>. Divide the top and bottom by their greatest common factor.";
      if (strict && /mixed/i.test(q)) return "Right amount! Now write it as a <b>mixed number</b>: a whole number and a fraction, like 2 1/3.";
      if (strict && /improper/i.test(q)) return "Right amount! Now write it as an <b>improper fraction</b> (top bigger than bottom), like 7/3.";
      if (/[a-z]/i.test(plain(c).replace(/[\d\s.,$−-]/g, ""))) return "Your number is right. Check the <b>units</b> you wrote (like cm, m^2 or °C).";
      return null;
    }
    if (cv !== 0 && near(uv, -cv)) return "So close: the size is right, but check the <b>sign</b>. Should the answer be positive or negative?";
    if (cv !== 0 && uv !== 0 && isPow10(Math.abs(uv / cv)) && Math.sign(uv) === Math.sign(cv)) {
      if (/%/.test(c) || /percent/i.test(q)) return "The digits are right, but the decimal point moved the wrong way. Percent → decimal: ÷ 100. Decimal → percent: × 100.";
      if (/cm|mm|km|kg|ml|\bm\b|\bg\b|\bl\b/i.test(c)) return "The digits are right, but the decimal point is off. Check how many of the small unit fit in the big one (like 100 cm in 1 m).";
      return "The digits are right, but the <b>decimal point</b> (or number of zeros) is in the wrong place. Count the places again.";
    }
    if (cv !== 0 && uv !== 0 && near(uv * cv, 1) && !near(uv, 1)) return "Looks like the fraction is <b>upside down</b>. Check which number goes on top.";
    if (/round/i.test(q) && Math.abs(uv - cv) > 0 && Math.abs(uv - cv) <= Math.abs(cv) * 0.2)
      return "Check which digit you're rounding to, then look at the digit just to its <b>right</b>: 5 or more rounds up.";
    if (Number.isInteger(cv) && Number.isInteger(uv) && Math.abs(uv - cv) <= Math.max(2, Math.abs(cv) * 0.03))
      return "So close! Re-check your arithmetic: maybe a small slip when carrying or borrowing.";
  }
  return null;
}
