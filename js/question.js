// Shared question screens: a question with the mistake loop, a worked example, a "together" question,
// and the "How did you work it out?" prompt. Each returns a Promise that resolves when the child moves on.
import { check, diagnose } from "./checker.js";
import { fmt, esc } from "./format.js";
import { svg, shadeBar } from "./visuals.js";
import { numpad } from "./numpad.js";
import { InkCanvas, inkToolbar } from "./ink.js";
import { FACE, say } from "./coach.js";

export const bubble = (html, cls = "") => `<div class="coach-say ${cls}"><span class="face">${FACE}</span><div>${html}</div></div>`;
const stepHtml = (s, cls = "") => `<li class="${cls}">${fmt(s.say)}${s.why ? `<div class="why">Why: ${fmt(s.why)}</div>` : ""}</li>`;
const plainText = (t) => String(t).replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\u00a0/g, " ");
/** Does `text` contain the answer `a` as a stand-alone value? */
export function containsAnswer(text, a) {
  const esc = plainText(a).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^\\d/])${esc}([^\\d/]|$)`).test(plainText(text));
}
/** The hint text for step i: its explanation, or its reason when that would show the final answer. */
export function stepHint(Q, i) {
  const s = Q.steps[i];
  if (!containsAnswer(s.say, Q.a)) return s.say;
  if (s.why && !containsAnswer(s.why, Q.a)) return s.why;
  return "Try this step yourself, then check it against the question.";
}
/** A step to show as a 💡 hint, with any line that would give the final answer swapped out. */
const safeStep = (Q, i) => {
  const s = Q.steps[i], t = stepHint(Q, i);
  if (t !== s.say) return { ...s, say: t, why: "" };
  return s.why && containsAnswer(s.why, Q.a) ? { ...s, why: "" } : s;
};
/** The one hint after a first miss: the trap message, else the next step, but never the answer step. */
export function firstMissHint(Q, shown, trapMsg) {
  if (trapMsg) return { text: trapMsg, shown };
  if (shown < Q.steps.length - 1) return { text: stepHint(Q, shown), shown: shown + 1 };
  return { text: "Read the question again slowly, and check each step you did.", shown };
}
/** A hint for one Together step that doesn't give that step's answer away. */
export function togetherHint(step, isLast) {
  if (isLast) return "Use the steps above to put the answer together.";
  if (step.why && !containsAnswer(step.why, step.a)) return step.why;
  return "Look back at the question and try that step again.";
}
const padFor = (a) => (/&[lg]t;|^[<>=]$/.test(String(a)) ? "cmp" : /GH₵/.test(a) ? "money" : /\sr\s/.test(a) ? "rem" : /\//.test(a) ? "frac" : /^[−-]/.test(String(a)) ? "neg" : /^\d+\.\d+$/.test(String(a)) ? "dec" : "num");

const TEST = /[?&]fast=1/.test(location.search);
// A drawing that gives the answer away (visual.reveals) shows in Learn and Together, or as a hint after a miss.
function frame(host, Q, { eyebrow = "", top = "", teach = false } = {}) {
  if (TEST) window.__q = Q; // test hook only (?fast=1): lets the preview read the current answer
  const showVis = Q.visual && (teach || !Q.visual.reveals);
  host.innerHTML = `${top}
    <div class="card qcard">
      ${eyebrow ? `<div class="eyebrow">${esc(eyebrow)}</div>` : ""}
      <div class="qtext">${fmt(Q.q)}</div>
      <div class="visual" ${showVis ? "" : "hidden"}>${Q.visual ? svg(Q.visual) : ""}</div>
      <div class="work"></div>
      <div class="answer-host"></div>
      <div class="feedback" aria-live="polite"></div>
      <div class="row tools"></div>
      <div class="scratch-host" hidden></div>
    </div>`;
  return {
    showVisual: () => { const v = host.querySelector(".visual"); if (v && Q.visual) v.hidden = false; },
    work: host.querySelector(".work"), ans: host.querySelector(".answer-host"), fb: host.querySelector(".feedback"),
    tools: host.querySelector(".tools"), scratch: host.querySelector(".scratch-host"),
  };
}

/** The ✏️ drawing pad under a question. Returns () => strokes. */
function scratchPad(tools, hostEl) {
  let ink = null;
  const b = document.createElement("button");
  b.className = "btn ghost";
  b.textContent = "✏️ Drawing pad";
  b.onclick = () => {
    hostEl.hidden = !hostEl.hidden;
    if (!hostEl.hidden && !ink) {
      ink = new InkCanvas(hostEl, { height: 520, background: "grid" });
      hostEl.prepend(inkToolbar(ink));
    }
  };
  tools.append(b);
  return () => (ink ? ink.strokes : []);
}

/** An answer field: a shade bar for "shade" questions, otherwise an input with the number pad. */
export function answerField(host, Q, onEnter, kind) {
  if (Q.shade) {
    let n = 0;
    shadeBar(host, Q.shade.parts, (c) => (n = c));
    const b = document.createElement("button");
    b.className = "btn primary big-btn";
    b.textContent = "✓ Check";
    b.onclick = onEnter;
    host.append(b);
    return { value: () => (n ? String(n) : ""), disable: () => { b.disabled = true; host.querySelectorAll("button").forEach((x) => (x.disabled = true)); }, focus() {} };
  }
  host.innerHTML = `<input class="ans" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Your answer" aria-label="Your answer">`;
  const input = host.querySelector(".ans");
  numpad(input, { kind: kind || Q.pad || "num", onEnter });
  return {
    value: () => input.value.trim(),
    clear: () => { input.value = ""; },
    disable: () => { input.disabled = true; host.querySelectorAll("button").forEach((x) => (x.disabled = true)); },
    focus: () => input.focus({ preventScroll: true }),
  };
}

const nextBtn = (host, label = "Next →") => new Promise((res) => {
  const b = document.createElement("button");
  b.className = "btn primary big-btn next";
  b.textContent = label;
  b.onclick = () => { b.remove(); res(); };
  host.append(b);
  b.scrollIntoView({ block: "nearest", behavior: "smooth" });
});

/** "How did you work it out?" Resolves with the chosen method, or null when there are none. */
export function askMethod(host, Q) {
  if (!Q.methods?.length) return Promise.resolve(null);
  return new Promise((res) => {
    const box = document.createElement("div");
    box.className = "method";
    box.innerHTML = bubble(`<b>${say("howDid")}</b>`) + `<div class="method-list">${Q.methods.map((m, i) => `<button class="btn method-btn" data-i="${i}">${esc(m.t)}</button>`).join("")}</div>`;
    host.append(box);
    box.scrollIntoView({ block: "nearest", behavior: "smooth" });
    box.addEventListener("click", (e) => {
      const b = e.target.closest(".method-btn");
      if (!b) return;
      box.querySelectorAll(".method-btn").forEach((x) => { x.disabled = true; x.classList.toggle("on", x === b); });
      res({ ...Q.methods[+b.dataset.i] });
    });
  });
}

/** Worked example: the steps one at a time, each with its "why". */
export async function worked(host, Q, { eyebrow = "Learn", top = "" } = {}) {
  const f = frame(host, Q, { eyebrow, top, teach: true });
  f.work.innerHTML = bubble("Watch how I solve this one. Tap <b>Next step</b> when you're ready.") + `<ol class="steps"></ol>`;
  const ol = f.work.querySelector(".steps");
  for (const s of Q.steps) {
    await nextBtn(f.fb, "Next step →");
    ol.insertAdjacentHTML("beforeend", stepHtml(s, "show"));
  }
  await nextBtn(f.fb, "Got it! Let's try one together →");
}

/**
 * Solve together: the child fills in each step that has a question.
 * Resolves {correct, hints, walked, strokes}.
 */
export async function together(host, Q, { eyebrow = "Together", top = "" } = {}) {
  const f = frame(host, Q, { eyebrow, top, teach: true });
  const strokes = scratchPad(f.tools, f.scratch);
  f.work.innerHTML = bubble("Let's solve this one together, one step at a time.") + `<ol class="steps"></ol>`;
  const ol = f.work.querySelector(".steps");
  let hints = 0, walked = false, finalOk = false, finalClean = false;
  for (let i = 0; i < Q.steps.length; i++) {
    const s = Q.steps[i], last = i === Q.steps.length - 1;
    const ask = s.ask || (last ? "So, what's the answer?" : null);
    if (!ask) {
      ol.insertAdjacentHTML("beforeend", stepHtml(s, "show"));
      await nextBtn(f.fb);
      continue;
    }
    const li = document.createElement("li");
    li.className = "ask";
    li.innerHTML = `<div class="ask-q">${fmt(ask)}</div><div class="step-ans"></div><div class="step-fb"></div>`;
    ol.append(li);
    const ok = await new Promise((res) => {
      let tries = 0;
      const field = answerField(li.querySelector(".step-ans"), last ? Q : {}, () => {
        const g = field.value();
        if (!g) return;
        if (check(g, String(s.a))) { field.disable(); res(true); if (last) finalClean = tries === 0; return; }
        tries++;
        const sfb = li.querySelector(".step-fb");
        if (tries === 1) { hints++; sfb.innerHTML = bubble(`${say("firstWrong")} Hint: ${fmt(togetherHint(s, last))}`, "hint"); field.clear?.(); }
        else { walked = true; field.disable(); sfb.innerHTML = ""; res(false); }
      }, last ? undefined : padFor(s.a));
      field.focus();
    });
    li.querySelector(".step-fb").innerHTML = "";
    li.insertAdjacentHTML("beforeend", `<div class="${ok ? "good" : "shown"}">${ok ? "✓ " : ""}${fmt(s.say)}${s.why ? `<div class="why">Why: ${fmt(s.why)}</div>` : ""}</div>`);
    if (last) finalOk = ok && finalClean && !walked;
  }
  f.fb.innerHTML = bubble(finalOk ? "We did it together. Now you try one on your own." : "That's how it works. Now you try one on your own.");
  await nextBtn(f.fb);
  return { correct: finalOk, hints, walked, strokes: strokes() };
}

/**
 * One question with the mistake loop (design §5.3).
 * mode "check": one try, no hints, a warm thank-you either way.
 * mode "turn" | "finish" | "review": first miss → what was right + one hint; second miss → walk through.
 * opts.askMethod: ask "How did you work it out?" after a correct answer.
 * Resolves {given, correct, tries, hints, walked, trapParents, method, strokes}.
 */
export function askQuestion(host, Q, { mode = "turn", eyebrow = "", top = "", askMethod: wantMethod = false } = {}) {
  return new Promise((resolve) => {
    const f = frame(host, Q, { eyebrow, top });
    const strokes = scratchPad(f.tools, f.scratch);
    let tries = 0, hints = 0, shown = 0, done = false;
    const trapParents = [];
    const hintList = document.createElement("ol");
    hintList.className = "steps hints";
    f.work.append(hintList);

    const finish = async (res) => {
      done = true;
      field.disable();
      hintBtn?.remove();
      let method = null;
      if (mode === "test") { resolve({ ...res, tries: 1, hints: 0, trapParents, method: null, strokes: strokes() }); return; }
      if ((mode === "check" || (res.correct && wantMethod)) && Q.methods) method = await askMethod(f.fb, Q);
      if (mode === "check") f.fb.insertAdjacentHTML("beforeend", bubble(say("checkThanks")));
      await nextBtn(f.fb);
      resolve({ ...res, tries, hints, trapParents, method, strokes: strokes() });
    };

    const walkThrough = async () => {
      // Lock the answer box at once: typing the answer during the walk-through must not count.
      done = true;
      field.disable();
      hintBtn?.remove();
      f.showVisual();
      f.fb.innerHTML = bubble(say("walk"), "calm");
      const ol = document.createElement("ol");
      ol.className = "steps";
      f.fb.append(ol);
      for (const s of Q.steps) { ol.insertAdjacentHTML("beforeend", stepHtml(s, "show")); if (s !== Q.steps.at(-1)) await nextBtn(f.fb, "Next step →"); }
      finish({ given: field.value(), correct: false, walked: true });
    };

    const onCheck = () => {
      if (done) return;
      const given = field.value();
      if (!given) { f.fb.innerHTML = bubble(Q.shade ? "Tap the parts of the bar to shade them first." : `Type an answer first, using the number pad.${mode === "test" ? " Or tap <b>Skip</b>." : ""}`); return; }
      const ok = check(given, Q.a, Q.q, { strict: Q.strict });
      tries++;
      if (mode === "check" || mode === "test") { finish({ given, correct: ok, walked: false }); return; }
      if (ok) {
        f.fb.innerHTML = bubble(`<b>${tries > 1 ? say("retry") : say("correct")}</b>`, "good");
        finish({ given, correct: true, walked: false });
        return;
      }
      const msg = diagnose(given, Q.a, Q.q, { strict: Q.strict, traps: Q.traps || [] });
      const trap = (Q.traps || []).find((t) => t.msg === msg);
      if (trap?.parent && !trapParents.includes(trap.parent)) trapParents.push(trap.parent);
      if (tries === 1) {
        hints++;
        f.showVisual();
        const right = Q.praise ? Q.praise(given) : null;
        const h = firstMissHint(Q, shown, msg);
        shown = h.shown;
        const hint = h.text;
        f.fb.innerHTML = bubble(`${say("firstWrong")}${right ? ` ${right}` : ""}<br><span class="hint-line">💡 ${fmt(hint)}</span>`, "hint");
        field.clear?.();
        field.focus();
        return;
      }
      walkThrough();
    };

    const field = answerField(f.ans, Q, onCheck);
    let hintBtn = null;
    if (mode === "test") {
      const skip = document.createElement("button");
      skip.className = "btn ghost";
      skip.textContent = "Skip ⏭";
      skip.onclick = () => { if (!done) finish({ given: "", correct: false, walked: false, skipped: true }); };
      f.tools.prepend(skip);
    } else if (mode !== "check") {
      hintBtn = document.createElement("button");
      hintBtn.className = "btn ghost";
      hintBtn.textContent = "💡 Hint";
      hintBtn.onclick = () => {
        if (done) return;
        // Hints come before answers: the last step (the answer) only shows via the walk-through.
        if (shown >= Q.steps.length - 1) { hintBtn.disabled = true; hintBtn.textContent = "💡 No more hints: give it your best try"; return; }
        hints++;
        hintList.insertAdjacentHTML("beforeend", stepHtml(safeStep(Q, shown++), "show"));
      };
      f.tools.prepend(hintBtn);
    }
    field.focus();
  });
}

/** The five-part progress strip for a session. */
export const PARTS = ["Review", "Learn", "Together", "Your turn", "Finish"];
export function strip(active, { skipReview = false } = {}) {
  return `<div class="strip" aria-label="Session progress">${PARTS.map((p, i) => {
    const cls = i < active ? "done" : i === active ? "on" : "";
    return `<div class="dot ${cls} ${skipReview && i === 0 ? "skip" : ""}"><span></span><small>${p}</small></div>`;
  }).join("")}</div>`;
}
