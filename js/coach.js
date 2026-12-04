// Coach Kofi: a warm, short, specific coach. No AI: every line comes from this file.
// Voice rules: praise the strategy, not "you're so smart"; never "wrong" (use "not yet");
// talk to an 11-year-old, never babyish.
import { streak, doneSessions, today } from "./store.js";

export const COACH = "Coach Kofi";
export const FACE = "\u{1F9D1}\u{1F3FE}\u{200D}\u{1F3EB}";
const pick = (a) => a[Math.floor(Math.random() * a.length)];

const SAY = {
  correct: ["Yes, that's it.", "Nice work.", "Spot on.", "Correct. Your method worked.", "That's right. Good thinking.", "You've got it."],
  retry: ["You fixed it on your second try. That's how real mathematicians work.", "Second try, and you got it. Checking your work paid off.", "You didn't give up, and it worked."],
  firstWrong: ["Not yet. Have one more look.", "Close. Try once more.", "Not quite yet. Look again with the hint."],
  walk: ["Let's do this one together, step by step.", "No problem. Let's work through it together.", "This is a tricky one. Let's look at it together."],
  twin: ["Now try one just like it, on your own.", "Your turn: here's a similar one.", "Same idea, new numbers. You can do this."],
  checkThanks: ["Thanks, that helps me.", "Got it, thanks.", "Thanks! On to the next one.", "Thanks for showing me."],
  sessionDone: ["Great session. You worked hard today.", "Well done. That's another step forward.", "Session done. Your brain got stronger today."],
  struggle: ["Let's slow down. Tricky questions are where the learning happens.", "This one is tough. That's OK, we'll build up to it."],
  howDid: ["How did you work it out?", "Which way did you do it?", "Tell me how you got that."],
  greet: ["Ready for today's session?", "Let's do some maths.", "Good to see you again."],
  levelUp: ["You're ready for harder ones. Let's step it up.", "That was strong. Here comes a harder one.", "Two in a row! Let's make it trickier."],
  levelDown: ["Let's take a smaller step and build back up.", "Let's try an easier one to get our footing.", "No problem. A slightly easier one first."],
  challengeOffer: ["You did that one on your own. Want a challenge question?", "That was excellent. Fancy a challenge question?", "You're on fire. Want to try a challenge?"],
  challengeTry: ["Thanks for being brave. Challenge questions grow your brain the most.", "Great try! Trying hard questions is how you get stronger.", "Brave thinking! That's what real mathematicians do."],
};
export const say = (k) => pick(SAY[k]);

export function greeting(name) {
  const h = new Date().getHours();
  const hi = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  return `${hi}${name ? ", " + name : ""}! ${say("greet")}`;
}

// ------------------------------------------------------------------ badges (effort-focused)
const secured = (s) => Object.values(s.rungs).filter((r) => r.secured && r.how === "earned").length;
export const BADGES = [
  { id: "first", icon: "\u{1F331}", name: "First Session", how: "Finish your first session", test: (s) => doneSessions(s).length >= 1 },
  { id: "five", icon: "\u{1F4DA}", name: "Five Sessions", how: "Finish 5 sessions", test: (s) => doneSessions(s).length >= 5 },
  { id: "streak3", icon: "\u{1F525}", name: "On a Roll", how: "Practise 3 days in a row", test: (s) => streak(s) >= 3 },
  { id: "retry5", icon: "\u{1F4AA}", name: "Never Give Up", how: "Fix 5 answers on your second try", test: (s) => s.coach.retries >= 5 },
  { id: "explain10", icon: "\u{1F4AC}", name: "Explainer", how: "Explain your thinking 10 times", test: (s) => s.coach.sound >= 10 },
  { id: "fixer5", icon: "\u{1F527}", name: "Mistake Fixer", how: "Fix 5 questions from My Mistakes", test: (s) => s.coach.fixed >= 5 },
  { id: "secure1", icon: "⭐", name: "Skill Secured", how: "Secure a new skill", test: (s) => secured(s) >= 1 },
  { id: "secure5", icon: "\u{1F3C6}", name: "Math Master", how: "Secure 5 new skills", test: (s) => secured(s) >= 5 },
  { id: "brave1", icon: "\u{1F9E0}", name: "Brave Thinker", how: "Try a challenge question", test: (s) => (s.coach.challenges || 0) >= 1 },
  { id: "brave10", icon: "\u{1F680}", name: "Challenge Champion", how: "Try 10 challenge questions", test: (s) => (s.coach.challenges || 0) >= 10 },
];

/** Award badges whose rule is met. Mutates s.coach.badges; returns the newly earned ones. */
export function checkBadges(s) {
  const got = s.coach.badges, out = [];
  for (const b of BADGES) if (!got[b.id] && b.test(s)) { got[b.id] = today(); out.push(b); }
  return out;
}
export function badgeShelf(s) {
  const got = s.coach.badges;
  return `<div class="badges">${BADGES.map((b) => `<div class="badge ${got[b.id] ? "on" : ""}">
    <span class="bi">${got[b.id] ? b.icon : "\u{1F512}"}</span><b>${b.name}</b><small>${got[b.id] ? "Earned " + got[b.id] : b.how}</small></div>`).join("")}</div>`;
}
