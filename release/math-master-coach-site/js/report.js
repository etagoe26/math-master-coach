// Parent-facing reports (pure: no DOM, no storage). Written from rules, never AI.
// Wording rule: use the child's name or "they"; never he/she/his/her.
import { RUNG, AREAS, AREA_NAMES, LADDERS } from "./skills.js";
import { nextMainSkill } from "./ladder.js";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const iso = (d) => d.toISOString().slice(0, 10);
export const niceDate = (s) => { const d = parse(s); return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };
const addDays = (s, n) => { const d = parse(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const uniq = (a) => [...new Set(a.filter(Boolean))];
export const LEVEL_NAMES = { 1: "warm-up", 2: "core", 3: "challenge" };

/** The note after one session: {title, understood, help, home, text}. */
export function sessionNote(session, { name }) {
  const who = name || "Your child";
  const main = RUNG[session.main];
  const items = session.items || [];
  const mainItems = items.filter((it) => it.rung === session.main && it.part !== "together");
  const alone = mainItems.filter((it) => it.correct && it.hints === 0 && !it.walked);
  const finish = items.find((it) => it.part === "finish");

  const understood = [];
  if (alone.length) understood.push(`Solved ${alone.length} of ${mainItems.length} "${main.name}" questions alone.`);
  if (finish?.correct && finish.hints === 0) understood.push(`Got the final question right without any help.`);
  const sound = uniq(items.filter((it) => it.correct && it.method?.sound).map((it) => it.method.t));
  if (sound.length) understood.push(`Explained the thinking: "${sound.join('", "')}".`);
  const reviewOk = uniq((session.review || []).filter((r) => r.correct).map((r) => RUNG[r.rung]?.name));
  if (reviewOk.length) understood.push(`Remembered earlier skills: ${reviewOk.join(", ")}.`);
  const { levelStart: l0, levelEnd: l1 } = session;
  if (l0 && l1 && l1 > l0) understood.push(`Moved up to ${LEVEL_NAMES[l1]} level in "${main.name}".`);
  else if (l0 && l1 && l1 === l0) understood.push(`Working at ${LEVEL_NAMES[l1]} level in "${main.name}".`);
  const ch = session.challenge;
  if (ch && RUNG[ch.rung]) understood.push(`Tried a challenge question ("${RUNG[ch.rung].name}")${ch.correct ? " and got it" : ". Trying hard questions builds confidence"}.`);
  if (!understood.length) understood.push(`Still building "${main.name}". That is normal for a new skill, and ${who} kept going.`);

  const help = [];
  const hinted = items.filter((it) => it.hints > 0);
  if (hinted.length) help.push(`Used hints on ${plural(hinted.length, "question")}${hinted.some((it) => it.correct) ? ", and then got there" : ""}.`);
  const walked = items.filter((it) => it.walked);
  const twins = items.filter((it) => it.part === "twin");
  if (walked.length) help.push(`We walked through ${plural(walked.length, "question")} step by step${twins.length ? `, then ${who} tried a similar one${twins.some((t) => t.correct) ? " and got it" : ""}` : ""}.`);
  for (const p of uniq(items.flatMap((it) => it.trapParents || []))) help.push(`Common slip: ${p}.`);
  for (const n of uniq(items.filter((it) => it.method?.sound && it.method.note).map((it) => it.method.note))) help.push(`Method to grow: ${n}.`);
  const unsure = items.filter((it) => it.correct && it.method && !it.method.sound);
  if (unsure.length) help.push(`Got ${plural(unsure.length, "answer")} right but wasn't sure how. Asking "how did you know?" at home helps.`);
  if (l0 && l1 && l1 < l0) help.push(`Went back to ${LEVEL_NAMES[l1]} level in "${main.name}" to build confidence. That's part of the plan, not a step back.`);
  if (!help.length) help.push(`Nothing major: ${who} worked independently today.`);

  const home = main.home[hash(session.id) % main.home.length];
  const title = `Session ${session.num || ""} · ${niceDate(session.date)} · ${session.mins || 15} min · Main skill: ${main.name}`.replace("Session  ·", "Session ·");
  const text = [title, "", "✅ Understood:", ...understood.map((s) => "• " + s), "", "🤝 Needed help:", ...help.map((s) => "• " + s), "",
    "🏠 Before next time:", "• " + home].join("\n");
  return { title, understood, help, home, text };
}

const currentRung = (rungs, area) => LADDERS[area].find((r) => !rungs[r.id]?.secured) || LADDERS[area].at(-1);
const securedIn = (rungs, area) => LADDERS[area].filter((r) => rungs[r.id]?.secured).length;

/** A one-week plan starting the day after session 1. */
export function weekPlan({ check = [], session, rungs = {}, start = {}, name, startDate, topics = [] }) {
  const who = name || "Your child";
  const focus = nextMainSkill({ rungs, start, lastMain: session?.main, topics });
  const focusName = focus ? RUNG[focus].name : "mixed review";
  const weak = [...AREAS].sort((a, b) => securedIn(rungs, a) - securedIn(rungs, b) || AREAS.indexOf(a) - AREAS.indexOf(b)).slice(0, 3);
  const homeFor = (area, k) => { const r = currentRung(rungs, area); return { focus: r.name, text: r.home[k % r.home.length] }; };
  const md = currentRung(rungs, "md");
  const table = { md1: 5, md2: 4, md3: 7 }[md.id] || 7;
  const days = [
    { kind: "app", focus: focusName, text: `15-minute app session. Coach Kofi continues with "${focusName}".` },
    { kind: "home", ...homeFor(weak[0], 0) },
    { kind: "app", focus: focusName, text: `15-minute app session. Ask ${who} to show you one question and explain it.` },
    { kind: "home", ...homeFor(weak[1], 1) },
    { kind: "app", focus: focusName, text: "15-minute app session. Check the session note together afterwards." },
    { kind: "home", ...homeFor(weak[2], 2) },
    { kind: "fun", focus: "Times tables", text: `Fun day: clap and count in ${table}s together, then race to say ${table} × 6 and ${table} × 8. No app today.` },
  ].map((d, i) => ({ ...d, date: addDays(startDate, i) }));

  const strong = uniq(check.filter((c) => c.kind === "right").map((c) => AREA_NAMES[c.area]));
  const building = uniq(check.filter((c) => c.kind === "gap" || c.kind === "slip").map((c) => AREA_NAMES[c.area]));
  const intro = [
    strong.length ? `Strong in the check: ${strong.join(", ")}.` : "",
    building.length ? `Still building: ${building.join(", ")}.` : "",
    `Main focus this week: ${focusName}.`,
  ].filter(Boolean);
  const label = { app: "📱 App", home: "🏠 Home", fun: "🎉 Fun" };
  const text = [`One-week practice plan for ${who}`, ...intro, "",
    ...days.map((d) => `${niceDate(d.date)} · ${label[d.kind]} · ${d.focus}: ${d.text}`)].join("\n");
  return { days, intro, text };
}
