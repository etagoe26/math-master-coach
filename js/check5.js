// The first-time check: five relaxed, untimed questions, one per area (design §5.1).
import { AREAS, RUNG, ENTRY } from "./skills.js";
import { classify, placeFromCheck } from "./ladder.js";
import { askQuestion, bubble } from "./question.js";
import { state, saveNow, today, saveDrawing } from "./store.js";

const strip = (i) => `<div class="strip check-strip">${AREAS.map((_, k) => `<div class="dot ${k < i ? "done" : k === i ? "on" : ""}"><span></span><small>${k + 1}</small></div>`).join("")}</div>`;

export async function runCheck(host, onDone) {
  const results = [];
  for (let i = 0; i < AREAS.length; i++) {
    const area = AREAS[i], rung = RUNG[ENTRY[area]];
    const Q = rung.gen();
    const top = strip(i) + (i === 0 ? bubble("Five quick questions so I can see what you already know. There's no timer and no score, so take your time.") : "");
    const r = await askQuestion(host, Q, { mode: "check", eyebrow: `Question ${i + 1} of 5`, top });
    const kind = classify({ correct: r.correct, methodSound: r.method?.sound, hasMethod: !!Q.methods });
    results.push({ area, rung: rung.id, q: Q.q, a: Q.a, given: r.given, correct: r.correct, method: r.method, kind });
    saveDrawing(Q.q, r.strokes);
  }
  const { rungs, start } = placeFromCheck(results);
  state.check = { date: today(), results };
  state.rungs = { ...rungs, ...Object.fromEntries(Object.entries(state.rungs).filter(([, v]) => v.how === "earned")) };
  state.start = start;
  saveNow();
  onDone(results);
}
