import { test, eq, ok } from "./harness.js";
import { fresh, merge, serialize, deserialize, KEY } from "../store.js";
import { svg } from "../visuals.js";
import { RUNG } from "../skills.js";
import { BADGES, checkBadges, say } from "../coach.js";

test("storage key", () => eq(KEY, "mathmaster.v1"));
test("backupRoundTrip", () => {
  const s = fresh(); s.name = "Sam"; s.topics = ["fr"]; s.rungs = { as1: { secured: true } };
  const back = deserialize(serialize(s));
  eq(back.name, "Sam"); eq(back.topics, ["fr"]); eq(back.rungs, { as1: { secured: true } });
});
test("deserialize rejects junk", () => { eq(deserialize("not json"), null); eq(deserialize('{"v":99}'), null); eq(deserialize('{"hello":1}'), null); });
test("loadMergesDefaults", () => {
  const s = merge({ v: 1, name: "Old", settings: { penSeen: true } });
  eq(s.topics, []); eq(s.sessions, []); eq(s.settings.fingerDraws, true); eq(s.settings.penSeen, true); ok(s.coach.badges);
});
test("svgKinds: every visual a generator makes renders", () => {
  const kinds = new Set();
  for (const r of Object.values(RUNG)) for (let i = 0; i < 60; i++) {
    const v = r.gen().visual;
    if (!v) continue;
    kinds.add(v.kind);
    const out = svg(v);
    ok(out.startsWith("<svg") && !/NaN|undefined/.test(out), `${r.id} ${v.kind}: ${out.slice(0, 120)}`);
  }
  ok(kinds.size >= 7, "kinds seen: " + [...kinds]);
});
test("svg fracCircle renders", () => ok(svg({ kind: "fracCircle", parts: 4, shaded: 3 }).startsWith("<svg")));
test("unknown visual returns empty string", () => eq(svg({ kind: "nope" }), ""));
test("10 badges, all start locked", () => { eq(BADGES.length, 10); eq(checkBadges(fresh()).length, 0); });
test("first session badge", () => { const s = fresh(); s.sessions = [{ done: true }]; ok(checkBadges(s).some((b) => b.id === "first")); });
test("coach never says wrong", () => {
  for (const k of ["correct", "firstWrong", "walk", "twin", "checkThanks", "sessionDone", "struggle"]) for (let i = 0; i < 20; i++) ok(!/\bwrong\b/i.test(say(k)), k);
});

test("older saves gain a challenge counter", () => eq(merge({ v: 1, rungs: {}, coach: { retries: 2 } }).coach.challenges, 0));
test("Brave Thinker after trying one challenge question, Challenge Champion after 10", () => {
  const s = fresh(); s.coach.challenges = 1;
  ok(checkBadges(s).some((b) => b.id === "brave1"));
  s.coach.challenges = 10;
  ok(checkBadges(s).some((b) => b.id === "brave10"));
});
