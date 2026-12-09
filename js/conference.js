// The parent-teacher conference report (Grown-ups area, behind the parent PIN).
// Pure: no DOM, no storage, no network, no AI. Every sentence is built by fixed rules from what was recorded:
// lessons (state.sessions), Test myself (state.tests), the first check and the skill ladder.
// Wording rule: the child's name or "your child", never he/she.
//
// conferenceReport({ name, from, to, sessions, tests, check, rungs, today })
// Returns { title, header, sections: [{ h, html, text }], short }.
import { RUNG, AREA_NAMES, AREAS, LADDERS } from "./skills.js";
import { plain } from "./checker.js";

const LEVEL = { 1: "warm-up", 2: "core", 3: "challenge" };
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const longDate = (s) => { const [y, m, d] = s.split("-").map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };
const addDays = (s, k) => { const d = new Date(`${s}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + k); return d.toISOString().slice(0, 10); };
const dayCount = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5) + 1;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const cut = (s, max) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);
/** A question as plain text (the app's questions carry a little markup). */
const qText = (q, max = 150) => cut(plain(q ?? "").replace(/\s+/g, " ").trim(), max);
/** What the child typed, exactly as typed. */
const typed = (v, max = 50) => { if (v === undefined || v === null) return null; const s = String(v).replace(/\s+/g, " ").trim(); return s ? `“${cut(s, max)}”` : "a blank answer"; };
/** HTML from the report back to plain text (Copy, Share). */
const toText = (h) => h.replace(/<li>/g, "\n• ").replace(/<h4>/g, "\n").replace(/<\/(p|h4|ul)>/g, "\n").replace(/<[^>]+>/g, "")
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\n{3,}/g, "\n\n").trim();
const n = (k, w, ws = `${w}s`) => `${k} ${k === 1 ? w : ws}`;
const times = (k) => (k === 1 ? "once" : k === 2 ? "twice" : `${k} times`);
const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
const uniq = (a) => [...new Set(a.filter((x) => x !== undefined && x !== null && x !== ""))];
const PRONOUN = /\b(she|her|hers|herself|he|him|his|himself)\b/i;
/** A question for paper: drop on-screen instructions ("Tap the parts…"). */
const onPaper = (q) => { const t = qText(q, 160), p = t.replace(/[^.?!]*\btap\b[^.?!]*[.?!]?/gi, "").replace(/\s+/g, " ").trim(); return p === t ? t : `${p} (Draw it on paper.)`; };
const tidy = (x) => x.replace(/([.?!])”\./g, "$1”");

/** How a question was answered. Questions done together with Coach Kofi (part "together") are modelling, not counted. */
// A first wrong answer brings one hint automatically (question.js), so only hints beyond that were opened by the child.
export const opened = (it) => Math.max(0, (it.hints || 0) - ((it.tries || 1) > 1 ? 1 : 0));
export function outcome(it) {
  if (it.skipped) return "skipped";
  if (it.walked) return "walked"; // saved as not correct: the walk-through gave the answer
  if (!it.correct) return "missed";
  if (opened(it) > 0) return "hinted";
  if ((it.tries || 1) > 1) return "retry";
  return "alone";
}

/** Every answered question in a date range: lessons (incl. review and challenge) and Test myself. */
export function answers({ from, to, sessions = [], tests = [] }) {
  const out = [];
  for (const s of sessions) {
    if (!s.done || s.date < from || s.date > to) continue;
    const at = (part, it, k) => out.push({ ...it, part, d: s.date, t0: s.t0 || 0, sid: s.id, k, src: "lesson", level: it.level });
    (s.review || []).forEach((it, k) => at("review", it, k));
    (s.items || []).forEach((it, k) => { if (it.part !== "together") at(it.part, it, 100 + k); });
    if (s.challenge) at("challenge", s.challenge, 999);
  }
  for (const t of tests) {
    if (t.date < from || t.date > to) continue; // a Test myself stopped early still counts what was answered
    (t.items || []).forEach((it, k) => out.push({ ...it, part: t.mode === "test" ? "test" : "learn", d: t.date, t0: t.t0 || 0, sid: t.id, k, src: "test" }));
  }
  return out.filter((x) => RUNG[x.rung]).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : a.t0 - b.t0 || (a.sid < b.sid ? -1 : a.sid > b.sid ? 1 : a.k - b.k)));
}

function bySkill(list) {
  const m = new Map();
  for (const it of list) {
    if (!m.has(it.rung)) m.set(it.rung, { id: it.rung, rung: RUNG[it.rung], items: [] });
    m.get(it.rung).items.push(it);
  }
  for (const s of m.values()) {
    s.c = { alone: 0, retry: 0, hinted: 0, walked: 0, missed: 0, skipped: 0 };
    s.items.forEach((it) => s.c[outcome(it)]++);
    s.n = s.items.length;
    s.sessions = uniq(s.items.map((it) => it.sid)).length;
    s.days = uniq(s.items.map((it) => it.d)).length;
    s.levels = uniq(s.items.map((it) => it.level)).map(Number).filter(Boolean).sort();
    s.aloneLevels = uniq(s.items.filter((it) => outcome(it) === "alone").map((it) => it.level)).map(Number).filter(Boolean);
    s.testsRight = s.items.filter((it) => it.part === "test" && it.correct).length;
    s.label = `${s.rung.name} (${AREA_NAMES[s.rung.area]}${s.rung.stage === 5 ? ", Stage 5 stretch" : ""})`;
    s.trouble = s.c.missed + s.c.skipped + 0.5 * (s.c.retry + s.c.hinted + s.c.walked);
  }
  return [...m.values()];
}
const strength = (s) => (s.c.alone >= 3 && s.days >= 2 && s.c.alone / s.n >= 0.75 ? "consistent" : s.c.alone >= 2 ? "some" : s.c.alone === 1 ? "once" : "");
const RANK = { consistent: 0, some: 1, once: 2 };

export function conferenceReport({ name, from, to, sessions = [], tests = [], check = null, rungs = {} }) {
  if (from > to) [from, to] = [to, from];
  const who = name || "your child", Who = name || "Your child";
  const len = dayCount(from, to), pFrom = addDays(from, -len), pTo = addDays(from, -1);
  const now = answers({ from, to, sessions, tests }), before = answers({ from: pFrom, to: pTo, sessions, tests });
  const ever = answers({ from: "0000-01-01", to: pTo, sessions, tests });
  const sk = bySkill(now), skB = new Map(bySkill(before).map((s) => [s.id, s])), seenBefore = new Set(ever.map((it) => it.rung));
  const T = { all: now.length, alone: now.filter((it) => outcome(it) === "alone").length, days: uniq(now.map((it) => it.d)).length };
  const TB = { all: before.length, alone: before.filter((it) => outcome(it) === "alone").length };
  const lessons = sessions.filter((s) => s.done && s.date >= from && s.date <= to);
  const testsIn = tests.filter((t) => (t.items || []).length && t.date >= from && t.date <= to);
  const stopped = testsIn.filter((t) => !t.done).length;
  const checked = check?.date && check.date <= to ? check.results || [] : [];
  for (const c of checked) seenBefore.add(c.rung);
  const securedNow = Object.entries(rungs).filter(([id, r]) => RUNG[id] && r.secured && (r.wins || [])[1] >= from && r.wins[1] <= to).map(([id]) => RUNG[id]); // wins[1] is the second-day win that secured it
  const stages = uniq(now.map((it) => RUNG[it.rung].stage)).sort();
  const header = `${Who} · Cambridge Primary Stage 4 maths${stages.includes(5) ? " (with Stage 5 stretch skills)" : ""} · Work reviewed ${longDate(from)} to ${longDate(to)}`;
  const out = [];
  const P = (s) => `<p>${s}</p>`, LI = (a) => (a.length ? `<ul>${a.map((s) => `<li>${s}</li>`).join("")}</ul>` : "");
  const add = (h, parts) => { const ps = parts.filter(Boolean).map(tidy); out.push({ h, html: ps.join(""), text: ps.map(toText).join("\n") }); };
  const title = "Parent-teacher conference report";

  if (!T.all) {
    add("No recorded work in this period", [P(`There are no lessons or tests for ${esc(who)} from ${longDate(from)} to ${longDate(to)}.`),
      P(`A fuller review needs about three 15-minute lessons a week for two weeks, plus one Test myself at the end. Then build this report again.`)]);
    return { title, header, sections: out, short: true };
  }
  const short = T.all < 15;
  // A support need is a pattern, not one slip: 2+ misses, or at least a quarter not done alone.
  const needs = sk.filter((s) => s.trouble >= 1 && (s.c.missed + s.c.skipped >= 2 || (s.n - s.c.alone) / s.n >= 0.25)).sort((a, b) => b.trouble - a.trouble || b.n - a.n).slice(0, 3);
  const strong = sk.filter((s) => strength(s) && !needs.includes(s)).sort((a, b) => RANK[strength(a)] - RANK[strength(b)] || b.c.alone - a.c.alone);
  const stillSlips = (r) => needs.some((s) => s.rung === r);
  const lastMain = sessions.filter((s) => s.done).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.t0 || 0) - (b.t0 || 0))).at(-1)?.main;
  const methods = now.filter((it) => it.method);
  const sound = methods.filter((it) => it.method.sound);

  // 1. Summary
  {
    const sec = securedNow.find((r) => !stillSlips(r)), best = sec ? { label: sec.name, secured: true } : strong[0];
    const change = TB.all < 10 ? null : (() => {
      const a = pct(T.alone, T.all), b = pct(TB.alone, TB.all);
      if (Math.abs(a - b) < 10) return `About as many questions were done alone as in the ${n(len, "day")} before (${a}% now, ${b}% then).`;
      return a > b ? `More questions are being done alone than in the ${n(len, "day")} before: ${a}% now, up from ${b}%.`
        : `Fewer questions were done alone than in the ${n(len, "day")} before: ${a}% now, down from ${b}%. The questions may also be harder now; section 5 compares the same skills.`;
    })();
    const top = needs[0];
    add("1. What I would tell you at a parent-teacher conference", [
      P(`${esc(Who)} did ${[lessons.length && n(lessons.length, "lesson"), testsIn.length && `${n(testsIn.length, "Test myself", "Test myself sessions")}${stopped ? ` (${stopped === testsIn.length && stopped === 1 ? "stopped early" : `${stopped} stopped early`})` : ""}`].filter(Boolean).join(" and ")} over ${n(T.days, "day")}, answering ${n(T.all, "question")} in practice. ${T.alone} of the ${T.all} were right first time with no hint and no walk-through.`),
      best ? P(`<b>A strength:</b> ${best.secured ? `${esc(Who)} secured <b>${esc(best.label)}</b> in this period: a Finish question right alone, with a sound method, on two different days.` : `${esc(best.label)}: ${best.c.alone} of ${best.n} done alone${best.days > 1 ? ` over ${n(best.days, "day")}` : ""}.`}`) : "",
      P(`<b>What has changed:</b> ${change || "there isn't enough earlier work to compare with yet."}`),
      top ? P(`<b>The priority now:</b> ${esc(top.label)}. ${top.c.missed || top.c.skipped ? [top.c.missed && `${top.c.missed} of ${top.n} ${top.c.missed === 1 ? "wasn't" : "weren't"} right`, top.c.skipped && `${top.c.skipped} of ${top.n} ${top.c.skipped === 1 ? "was" : "were"} skipped`].filter(Boolean).join(", and ") : `${top.n - top.c.alone} of ${top.n} needed a hint, a second try or a walk-through`}. ${esc(AREA_NAMES[top.rung.area])} skills build on each other, so getting this one secure makes the next skills on the ladder easier.`)
        : P(`<b>The priority now:</b> nothing stands out as a difficulty. The next step is the next skill on the ladder.`),
    ]);
  }

  // 2. Alone
  {
    const lines = [
      ...securedNow.slice(0, 3).map((r) => `<b>${esc(r.name)}: secured.</b> In the app that means a Finish question right with no hints and a sound method, on two different days.${stillSlips(r) ? " Some slips still showed up later, so it's in the next section too." : ""}`),
      ...strong.filter((s) => !securedNow.includes(s.rung)).slice(0, short ? 2 : 4).map((s) => {
        const e = s.items.find((it) => outcome(it) === "alone" && it.q), g = e && typed(e.given);
        const kind = strength(s) === "consistent" ? `<b>Consistently:</b> ${s.c.alone} of ${s.n} alone, over ${n(s.days, "day")}` : strength(s) === "some" ? `${s.c.alone} of ${s.n} alone${s.days === 1 ? ", all on one day, so worth seeing again" : ""}` : `Once (${s.c.alone} of ${s.n}): a good sign, not yet a pattern`;
        const fresh = !seenBefore.has(s.id) && outcome(s.items[0]) === "alone" ? ` <b>New:</b> this skill hadn't come up before, and ${esc(who)} got the first one alone.` : "";
        const hard = s.aloneLevels.includes(3) ? " Done alone at the challenge level too." : "";
        const test = s.testsRight ? ` ${s.testsRight} right in Test myself's test mode, where there are no hints.` : "";
        return `<b>${esc(s.label)}.</b> ${kind}.${e ? ` For example “${esc(qText(e.q))}”${g ? `: answered ${esc(g)}` : ""}.` : ""}${hard}${fresh}${test}`;
      }),
    ];
    if (sound.length) lines.push(`<b>Explaining how:</b> when asked how they knew, ${esc(who)} picked a sound method ${sound.length} of ${methods.length} times, for example “${esc(cut(sound.at(-1).method.t, 90))}” (chosen from a short list).`);
    add(`2. What ${esc(who)} can do on their own`, [lines.length ? LI(lines) : P(`No skill was done alone yet in this period.`),
      P(`<span class="muted">“Alone” means right first time, with no hint and no step-by-step walk-through.</span>`)]);
  }

  // 3. Support
  {
    const blocks = needs.map((s) => {
      const notAlone = s.items.filter((it) => outcome(it) !== "alone");
      const withQ = notAlone.filter((it) => it.q);
      const e = withQ.find((it) => outcome(it) === "missed" && String(it.given ?? "").trim() !== String(it.a ?? "").trim()) || withQ.find((it) => outcome(it) === "missed") || withQ[0];
      const slips = uniq(notAlone.flatMap((it) => it.trapParents || []));
      const unsure = s.items.filter((it) => it.correct && it.method && !it.method.sound).length;
      const afterWalk = s.items.filter((it, i) => it.part === "twin" && s.items[i - 1]?.walked && outcome(it) === "alone").length;
      const reached = [s.c.missed && `${s.c.missed} not right`, s.c.skipped && `${s.c.skipped} skipped`, s.c.walked && `${s.c.walked} walked through step by step`, s.c.hinted && `${s.c.hinted} right after a hint`, s.c.retry && `${s.c.retry} right on the second try`, s.c.alone && `${s.c.alone} alone`].filter(Boolean).join(", ");
      const how = e ? (e.walked ? ", then was walked through it step by step" : opened(e) ? ` after opening ${n(opened(e), "hint")}` : (e.tries || 1) > 1 ? " on the second try" : "") : "";
      const g = e && typed(e.given);
      const steps = (() => { try { return RUNG[s.id].gen(2).steps || []; } catch { return []; } })();
      const first = steps.find((x) => x.say && !PRONOUN.test(plain(x.say)));
      return `<h4>${esc(s.label)}</h4>${LI([
        e ? `<b>What happened:</b> the question was “${esc(qText(e.q))}”. ${esc(Who)} ${e.skipped ? "skipped it" : g ? `answered ${esc(g)}${how}` : `answered it${how}`}${e.correct || !e.a ? "" : `; the answer is “${esc(qText(e.a, 40))}”`}.` : "",
        `<b>Once or a pattern:</b> ${notAlone.length === 1 ? "this happened once, so it may have been a slip." : `this showed up in ${notAlone.length} of ${s.n} questions${s.days > 1 ? `, on ${n(s.days, "day")}` : ", all on one day"}.`} Of ${s.n}: ${reached}.`,
        `<b>What it may suggest:</b> ${slips.length ? `the app spotted ${slips.length === 1 ? "this slip" : "these slips"}: ${slips.slice(0, 2).map((x) => `${esc(x)}`).join("; ")}. That's a likely cause, but treat it as a hypothesis until it shows up again.` : "the answers alone don't show the cause; the app records the answer, not the working."}${unsure ? ` ${esc(Who)} also got ${n(unsure, "answer")} right but picked “not sure” or a guess for how, so the method may not be secure yet.` : ""}`,
        `<b>What helped:</b> ${[afterWalk && `after a walk-through, ${esc(who)} got the similar question alone ${times(afterWalk)}`, s.c.hinted && `hints led to the right answer ${times(s.c.hinted)}`, s.c.retry && `Coach Kofi's message after a first wrong answer led to the right answer ${times(s.c.retry)}`].filter(Boolean).join("; ") || "nothing recorded yet"}.`,
        `<b>What I'd check next:</b> ask ${esc(who)} to say out loud how to start ${e ? `“${esc(qText(e.q, 120))}”` : `a ${esc(s.rung.name.toLowerCase())} question`} before writing anything.${first ? ` Listen for a first step like this one from a similar question: “${esc(qText(first.say, 150))}”` : ""}`,
      ].filter(Boolean))}`;
    });
    add(`3. Where ${esc(who)} still needs support`, [blocks.length ? blocks.join("") : P(`No skill caused repeated trouble in this period.`)]);
  }

  // 4. Approach
  if (!short) {
    const firstWrong = now.filter((it) => (it.tries || 1) > 1);
    const fixed = firstWrong.filter((it) => it.correct && !opened(it) && !it.walked).length;
    const hinted = now.filter((it) => opened(it) > 0), walked = now.filter((it) => it.walked);
    const ch = now.filter((it) => it.part === "challenge");
    const skipped = now.filter((it) => it.skipped).length;
    add(`4. How ${esc(who)} approaches maths`, [LI([
      firstWrong.length ? `<b>Correcting mistakes:</b> after a first wrong answer and Coach Kofi's message, ${esc(who)} put it right on the second try in ${fixed} of ${firstWrong.length} cases.` : "",
      `<b>Using hints:</b> ${hinted.length ? `hints were opened on ${n(hinted.length, "question")}, and ${hinted.filter((it) => it.correct).length} of those ended right` : "no hints were opened"}${walked.length ? `; ${n(walked.length, "question")} needed a step-by-step walk-through` : ""}.`,
      methods.length ? `<b>Explaining how:</b> when asked how they knew, ${esc(who)} picked a sound method ${sound.length} of ${methods.length} times${methods.length - sound.length ? `, and “not sure”, a guess or a shortcut ${times(methods.length - sound.length)}` : ""}.` : "",
      ch.length ? `<b>Trying hard questions:</b> ${esc(who)} took on ${n(ch.length, "optional challenge question")} and got ${ch.filter((it) => it.correct).length} right.` : "",
      testsIn.length ? `<b>Testing themself:</b> ${n(testsIn.length, "Test myself session")}${skipped ? `, with ${n(skipped, "question")} skipped` : ""}.` : "",
    ].filter(Boolean)), P(`<span class="muted">The app doesn't record how ${esc(who)} felt, so I haven't guessed at confidence or frustration. The method choices above are the closest evidence.</span>`)]);
  }

  // 5. Progress
  {
    const both = sk.filter((s) => skB.get(s.id)?.n >= 2 && s.n >= 2).slice(0, 5).map((s) => {
      const p = skB.get(s.id), up = s.levels.length && p.levels.length && Math.max(...s.levels) > Math.max(...p.levels);
      return `<b>${esc(s.label)}:</b> ${s.c.alone} of ${s.n} alone now, ${p.c.alone} of ${p.n} before${up ? `, and now at the ${LEVEL[Math.max(...s.levels)]} level` : ""}.`;
    });
    const quiet = AREAS.filter((a) => !now.some((it) => RUNG[it.rung].area === a) && ever.some((it) => RUNG[it.rung].area === a)).map((a) => AREA_NAMES[a]);
    const untouched = AREAS.filter((a) => !ever.some((it) => RUNG[it.rung].area === a) && !now.some((it) => RUNG[it.rung].area === a));
    const onlyCheck = untouched.filter((a) => checked.some((c) => c.area === a)).map((a) => AREA_NAMES[a]);
    const never = untouched.filter((a) => !checked.some((c) => c.area === a)).map((a) => AREA_NAMES[a]);
    const ladder = AREAS.map((a) => {
      const st4 = LADDERS[a].filter((r) => r.stage !== 5), got = st4.filter((r) => rungs[r.id]?.secured), placed = got.filter((r) => rungs[r.id].how === "check").length;
      return `${AREA_NAMES[a]}: ${got.length} of ${st4.length}${placed ? ` (${placed} placed by the first check)` : ""}`;
    }).join("; ");
    add("5. Progress since the last review", [
      TB.all < 10 ? P(`There are only ${n(TB.all, "recorded question")} in the ${n(len, "day")} before ${longDate(from)}, so there isn't enough to judge progress yet.`)
        : P(`Overall: ${T.alone} of ${T.all} alone now (${pct(T.alone, T.all)}%), ${TB.alone} of ${TB.all} before (${pct(TB.alone, TB.all)}%).`),
      LI(both),
      securedNow.length ? P(`Skills secured in this period: ${securedNow.map((r) => esc(r.name)).join(", ")}.`) : "",
      P(`Stage 4 skills secured so far: ${esc(ladder)}.`),
      quiet.length ? P(`Practised before but not in this period: ${quiet.map(esc).join(", ")}.`) : "",
      onlyCheck.length ? P(`Only tried in the first check: ${onlyCheck.map(esc).join(", ")}.`) : "",
      never.length ? P(`Not practised yet: ${never.map(esc).join(", ")}.`) : "",
    ]);
  }

  // 6. Next two weeks
  {
    const pool = needs.length ? needs : sk.filter((s) => !rungs[s.id]?.secured && !securedNow.includes(s.rung));
    const pri = pool.slice(0, short ? 1 : 2);
    add("6. What we'll work on in the next two weeks", [pri.length ? LI(pri.map((s) => `<b>${esc(s.rung.name)}.</b> ${rungs[s.id]?.secured ? "Goal: keep it secure. It's already secured in the app, but slips still showed up, so aim for 4 of 5 practice questions right first time. How: secured skills come back from time to time in the Quick review at the start of lessons, and missed questions return in My Mistakes." : `Goal: secure it, which in the app means the Finish question right with no hints and a sound method on two different days. A good target alongside that: 4 of 5 practice questions right first time. How: three 15-minute lessons a week; ${s.id === lastMain ? "Coach Kofi keeps coming back to this skill until it's secured, and missed" : "missed"} questions return in My Mistakes.`} Independent success looks like: the answer right first time, and ${esc(who)} can say how they knew. How we'll check: at the end, a short <b>Test myself</b> on this skill in test mode, with no hints and new numbers.`))
      : P(`Keep going with Coach Kofi's next skill. There's nothing to fix first.`)]);
  }

  // 7. Home
  {
    const s = needs[0] || strong[0] || sk[0];
    const r = s?.rung;
    const act = (r?.home || []).find((h) => !PRONOUN.test(h));
    let Q = null; try { Q = r ? r.gen(2) : null; } catch { Q = null; }
    const listen = Q?.methods?.find((m) => m.sound && !PRONOUN.test(m.t));
    const nudge = (Q?.steps || []).find((x) => (x.ask || x.say) && !PRONOUN.test(plain(x.ask || x.say)));
    if (r) add("7. How you can help at home", [P(`About 5 to 10 minutes, using things you already have.`), LI([
      act ? `<b>Try this:</b> ${esc(act)}` : "",
      Q ? `<b>A sample question</b> (new, made up for you): “${esc(onPaper(Q.q))}” The answer is ${esc(qText(Q.a, 40))}.` : "",
      listen ? `<b>Listen for:</b> an explanation like “${esc(listen.t)}”.` : "",
      `<b>If ${esc(who)} gets stuck:</b> ${nudge ? `“${esc(qText(nudge.ask || nudge.say, 160))}”` : "“What do you already know, and what are you trying to find?”"} Then wait. Silence is fine.`,
    ].filter(Boolean))]);
  }

  // Closing question
  {
    const e = [...now].reverse().find((it) => outcome(it) === "alone" && it.q) || [...now].reverse().find((it) => it.q) || now.at(-1);
    add("A question to ask", [P(e.q ? `“You worked on ${esc(RUNG[e.rung].name.toLowerCase())} recently, like ‘${esc(qText(e.q, 110))}’ How did you know what to do first?”`
      : `“You worked on ${esc(RUNG[e.rung].name.toLowerCase())} recently. Can you make up one for me and show me how you'd start?”`)]);
  }
  if (short) add("About this report", [P(`This is a shorter report because there are only ${n(T.all, "answered question")} in this period. About three lessons a week for two weeks, plus one Test myself, would give enough for a fuller review.`)]);
  return { title, header, sections: out, short };
}

/** The whole report as plain text (for Copy and Share). */
export const reportText = (r) => [r.title, r.header, "", ...r.sections.map((s) => `${toText(s.h)}\n${s.text}\n`)].join("\n");
