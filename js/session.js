// A ~15-minute session (design §5.2): Review → Learn → Together → Your turn → Finish → Celebrate.
import { RUNG, LADDERS } from "./skills.js";
import { nextMainSkill, reviewPicks, strongestArea, recordFinish, recordMissRun, levelOf, nextLevel, reviewLevel, afterReview, challengeFor } from "./ladder.js";
import { askQuestion, worked, together, strip, bubble } from "./question.js";
import { weekPlan } from "./report.js";
import { state, save, saveNow, today, markDay, recordMistake, fixMistake, openMistakes, doneSessions, saveDrawing } from "./store.js";
import { say, checkBadges, FACE } from "./coach.js";

const FAST = /[?&]fast=1/.test(location.search);
export const SOFT_LIMIT_MS = FAST ? 11 * 1000 : 11 * 60 * 1000; // after this, skip ahead to Finish
const TURN_MAX = 4;

const tomorrow = () => { const d = new Date(); d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10); };

/** A different question from the same rung (the "twin"). */
function twinOf(rungId, q, level = 2) {
  let Q;
  for (let i = 0; i < 10; i++) { Q = RUNG[rungId].gen(level); if (Q.q !== q) break; }
  return Q;
}

/** "Want a challenge question?" Resolves true for Yes. */
function offerChallenge(host, top) {
  host.innerHTML = `${top}<div class="card center-text">
      ${bubble(say("challengeOffer"), "good")}
      <p class="muted">It's a bonus. It never counts against you.</p>
      <div class="row center">
        <button class="btn primary big-btn" id="chYes">⭐ Yes, challenge me</button>
        <button class="btn big-btn" id="chNo">Not today</button>
      </div></div>`;
  return new Promise((res) => {
    host.querySelector("#chYes").onclick = () => res(true);
    host.querySelector("#chNo").onclick = () => res(false);
  });
}

/** Pick today's main skill from the saved state. */
export function todaysSkill(s = state) {
  const last = doneSessions(s).at(-1);
  return nextMainSkill({ rungs: s.rungs, start: s.start, lastMain: last?.main || null, topics: s.topics });
}

export async function runSession(host, { firstAfterCheck = false } = {}, onDone) {
  const t0 = Date.now();
  const over = () => Date.now() - t0 > SOFT_LIMIT_MS;
  // A session left half-way (reload, app closed) never counts; tidy those away.
  state.sessions = state.sessions.filter((x) => x.done);
  const main = todaysSkill() || LADDERS.mw.at(-1).id;
  const isFirst = doneSessions().length === 0;
  const rec = { id: Date.now().toString(36), num: doneSessions().length + 1, date: today(), t0, mins: 0, main, review: [], items: [], done: false };
  state.sessions.push(rec);
  saveNow();
  markDay();
  const opts = { skipReview: firstAfterCheck };
  const top = (i) => strip(i, opts);
  const rung = RUNG[main];
  let missRun = 0;
  // Level inside today's rung (design §5.9): adapts during Your turn; saved at Finish, so a session left half-way changes nothing.
  let lv = { level: levelOf(state.rungs, main), run: 0 };
  rec.levelStart = lv.level;
  const keepLevel = () => { state.rungs[main] = { secured: false, wins: [], ...(state.rungs[main] || {}), level: lv.level }; };
  let levelNote = "";
  const adapt = (r) => {
    const before = lv.level;
    if (r.correct && (r.tries ?? 1) === 1 && !r.hints && !r.walked) lv = nextLevel(lv, true);
    else if (r.correct) lv = { ...lv, run: 0 };
    else lv = nextLevel(lv, false);
    levelNote = lv.level > before ? say("levelUp") : lv.level < before ? say("levelDown") : "";
  };

  // The question, the answer and what was typed are kept too, for the Grown-ups search.
  const qa = (Q, r) => ({ q: String(Q.q), a: String(Q.a), given: String(r.given ?? "") });
  const logItem = (part, r, Q) => {
    rec.items.push({ rung: main, part, level: lv.level, correct: r.correct, tries: r.tries ?? 1, hints: r.hints || 0, walked: !!r.walked, trapParents: r.trapParents || [], method: r.method || undefined, ...qa(Q, r) });
    if (r.method?.sound) state.coach.sound++;
    if (r.correct && r.tries === 2) state.coach.retries++;
    save();
  };
  const missed = (Q, r) => {
    if (r.correct) { missRun = 0; return; }
    recordMistake(main, Q, r.given);
    missRun++;
    const { reviewRung } = recordMissRun(state.rungs, main, missRun);
    if (reviewRung && !state.reviewExtra.includes(reviewRung)) state.reviewExtra.push(reviewRung);
    if (missRun === 3) missRun = 0;
  };

  // 1. Quick review
  if (!firstAfterCheck) {
    const picks = reviewPicks({ rungs: state.rungs, mistakes: openMistakes().map((m) => m.key), n: 3,
      strongestArea: isFirst ? strongestArea(state.rungs) : null, extra: state.reviewExtra });
    state.reviewExtra = [];
    for (let i = 0; i < picks.length; i++) {
      const p = picks[i];
      const m = p.kind === "mistake" ? state.mistakes[p.key] : null;
      const rr = m ? null : state.rungs[p.id];
      // The very first session opens at core level, so it starts with a win (design §5.2).
      const Q = m || RUNG[p.id].gen(rr?.secured ? (isFirst ? 2 : reviewLevel(rr)) : levelOf(state.rungs, p.id));
      const rid = m ? m.rung : p.id;
      const r = await askQuestion(host, Q, { mode: "review", eyebrow: `Quick review ${i + 1} of ${picks.length}`, top: top(0) + (i === 0 ? bubble("Let's warm up with a few you've seen before.") : "") });
      rec.review.push({ rung: rid, correct: r.correct, tries: r.tries ?? 1, hints: r.hints || 0, ...qa(Q, r) });
      if (m && r.correct) fixMistake(m.key);
      if (!m && !r.correct) recordMistake(rid, Q, r.given);
      if (rr?.secured && !isFirst) rr.level = afterReview(rr, r.correct);
      save();
    }
  }

  // 2. Learn: worked example
  const easy = lv.level === 1 ? 1 : 2;
  await worked(host, rung.gen(easy), { eyebrow: `Today's skill: ${rung.name}`, top: top(1) });

  // 3. Together
  const tq = rung.gen(easy);
  const tr = await together(host, tq, { eyebrow: `Together: ${rung.name}`, top: top(2) });
  logItem("together", { ...tr, tries: 1 }, tq);

  // 4. Your turn: 2-4 questions; one asks "How did you work it out?"
  const askAt = Math.floor(Math.random() * 2);
  let n = 0, lastQ = tq.q, correctCount = 0;
  let lastOk = false;
  // At least 2, at most 4. Stop once 2 are right and the latest was right, or the soft clock runs out.
  while (n < TURN_MAX && !(n >= 2 && (over() || (correctCount >= 2 && lastOk)))) {
    const Q = twinOf(main, lastQ, lv.level);
    lastQ = Q.q;
    const r = await askQuestion(host, Q, { mode: "turn", eyebrow: `Your turn: ${rung.name}`, top: top(3) + (levelNote ? bubble(levelNote) : ""), askMethod: n === askAt });
    logItem("turn", r, Q);
    missed(Q, r);
    adapt(r);
    if (r.correct) correctCount++;
    lastOk = r.correct;
    n++;
    if (r.walked && !over()) {
      // Practise straight away with a similar question.
      const T = twinOf(main, Q.q, lv.level);
      lastQ = T.q;
      const r2 = await askQuestion(host, T, { mode: "turn", eyebrow: `Your turn: ${rung.name}`, top: top(3) + bubble(`${levelNote ? levelNote + " " : ""}${say("twin")}`) });
      logItem("twin", r2, T);
      missed(T, r2);
      adapt(r2);
      if (r2.correct) correctCount++;
      lastOk = r2.correct;
      n++;
    }
  }

  // 5. Finish: one on their own, method always asked after a correct answer
  keepLevel();
  const FQ = twinOf(main, lastQ, lv.level);
  const fr = await askQuestion(host, FQ, { mode: "finish", eyebrow: "Finish: one on your own", top: top(4) + bubble("Last one! Try it on your own."), askMethod: true });
  logItem("finish", fr, FQ);
  missed(FQ, fr);
  saveDrawing(FQ.q, fr.strokes);
  const fin = recordFinish(state.rungs, main, { correct: fr.correct, hints: fr.hints, methodSound: FQ.methods ? fr.method?.sound : true, date: today(), level: lv.level });
  state.rungs = fin.rungs;
  rec.levelEnd = lv.level;
  // The session counts from here: leaving at the challenge offer still keeps the note.
  rec.mins = Math.max(1, Math.round((Date.now() - t0) / 60000));
  rec.done = true;
  if (isFirst) state.plan = { made: today(), ...weekPlan({ check: state.check?.results || [], session: rec, rungs: state.rungs, start: state.start, name: state.name, startDate: tomorrow(), topics: state.topics }) };
  saveNow();

  // 5b. ⭐ Challenge question: offered after a Finish done alone. It never counts against the child.
  let braveLine = "";
  if (fr.correct && !fr.hints) {
    if (await offerChallenge(host, top(4))) {
      const c = challengeFor(state.rungs, main);
      const CQ = RUNG[c.id].gen(c.level);
      const cr = await askQuestion(host, CQ, { mode: "turn", eyebrow: "⭐ Challenge question", top: top(4) + bubble("A challenge! Take your time. Hints are here if you need them.") });
      state.coach.challenges = (state.coach.challenges || 0) + 1;
      rec.challenge = { rung: c.id, level: c.level, correct: !!cr.correct, tries: cr.tries ?? 1, hints: cr.hints || 0, ...qa(CQ, cr) };
      braveLine = cr.correct ? "You cracked the challenge question too!" : say("challengeTry");
    }
  }

  // 6. Celebrate
  rec.mins = Math.max(1, Math.round((Date.now() - t0) / 60000));
  const badges = checkBadges(state);
  saveNow();
  host.innerHTML = `${strip(5, opts)}
    <div class="card center-text celebrate">
      <div class="big">\u{1F389}</div>
      <h1>${say("sessionDone")}</h1>
      ${bubble(fin.promoted ? `<b>You secured "${rung.name}"!</b> Next time we'll go one step further.` : `You practised <b>${rung.name}</b>. Every session makes it stronger.`, "good")}
      ${rec.levelEnd > rec.levelStart ? bubble(`⬆️ You moved up to the <b>${["", "warm-up", "core", "challenge"][rec.levelEnd]}</b> level in ${rung.name}.`, "good") : ""}
      ${braveLine ? bubble(`⭐ ${braveLine}`, "good") : ""}
      ${badges.map((b) => `<div class="badge-toast">${b.icon} <b>New badge: ${b.name}!</b> <small>${b.how}</small></div>`).join("")}
      <div class="row center">
        <a class="btn primary big-btn" href="#/">\u{1F3E0} Back to Home</a>
        <a class="btn big-btn" href="#/grown-ups/note/${rec.id}">\u{1F512} Grown-up's note is ready</a>
      </div>
      <p class="muted small">${FACE} Ask a grown-up to read the note with you.</p>
    </div>`;
  onDone?.(rec);
}
