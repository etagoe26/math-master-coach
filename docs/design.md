# Math Master Coach — design

Date: 2026-12-02. Status: draft, reviewed by a builder, waiting for the parent's approval. Decisions marked "my call" were made by Claude and can be changed.

## 1. What it is and why

Math Master Coach is a tablet app that coaches one 11-year-old in Grade 4 at École Ronsard in Accra, Ghana. The school follows the **Cambridge Primary Mathematics** curriculum. The app starts from **Stage 4**, and adjusts to whatever the class teacher is covering when the parent ticks those topics.

The parent wants three things:
- fill the child's gaps in maths
- **build the child's confidence**
- get a short, honest report after each session, plus a plan for the week

The app acts as an encouraging coach, called **Coach Kofi**. The name and character are my call and easy to change. Every word the coach says comes from rules written into the app. **There is no AI, and nothing leaves the device.** The parent confirmed this on 2026-12-02 so that the child's data stays private.

It is a sister app to the Grade 8 **Math Coach** in `~/claude-projects/math-coach`, and is built by copying that app's proven parts (approach A, below).

**Device:** a Lenovo Idea Tab 11, an 11" Android tablet, running Chrome. The app is installed to the home screen as a PWA. It must work with a finger, and with the Lenovo Tab Pen if there is one. It must work in both portrait and landscape.

## 2. Goals

1. **First-time check.** Before any teaching, the child does five short questions, one at a time:
   1. place value
   2. addition and subtraction
   3. multiplication and division
   4. simple fractions
   5. a word problem

   It is relaxed and untimed. Where the answer alone wouldn't show the child's thinking, it asks "How did you work it out?" (see §5.1).
2. **Teach one skill at a time,** always in the same order:
   1. a worked example that says *why* each step works
   2. one question solved **together**, step by step
   3. one or more questions the child does **alone**
3. **Hints before answers.** When the child is wrong:
   - the coach says what they got right, then gives **one** small hint, and lets them try again
   - if they are still stuck, the coach walks through the solution with them, then gives a **similar question straight away**
4. **About 15 minutes per session:**

   | Part | Time | What happens |
   |---|---|---|
   | Quick review | about 3 min | earlier skills or mistakes |
   | Main skill | about 9 min | worked example, together, alone |
   | Finish | about 3 min | one question on their own |

5. **Difficulty goes up gradually.** A skill moves up a step only when the child solves similar questions alone **and** explains their thinking correctly (see §5.4).
6. **Visuals:** number lines, base-ten blocks, groups of objects, arrays, fraction bars and fraction circles, all drawn in SVG.
7. **Familiar contexts:** Ghana cedis and pesewas, school supplies, sharing snacks, and shopping in Accra (see §6).
8. **Language:** simple English and short sentences, pitched at an **11-year-old**. That holds even when the app revisits an earlier skill: nothing babyish, and no "Stage 2" labels shown to the child.
9. **Parent note** at the end of every session:
   - what the child understood
   - where they needed help
   - **one** simple thing to practise before next time
10. **One-week practice plan** after the first session, built from what the check and the first session showed.
11. **"What class is doing now":** the parent ticks the Stage 4 topics the teacher is on, and the sessions focus there.

## 3. Non-goals

These are out for now:
- AI of any kind, online accounts, cloud sync, analytics, and ads
- the full Stage 4 curriculum on day one. Version 1 covers **Number**, plus money, because that's what the check covers. Telling time, the rest of Measure, Geometry and Statistics come later (my call).
- a French-language interface. The parent asked for simple English.
- a notebook. The Grade 8 app's Cornell notebook is not needed; a "show your thinking" drawing pad is enough.
- more than one child profile

## 4. Anti-goals

The app fails if any of these happen, even if it technically works:
- it feels like a test: visible timers, scores in red, "wrong!" wording
- it feels babyish, or tells the child they are "behind"
- sessions drag past about 20 minutes, or end without a clear finish
- the coach reveals an answer before giving a hint
- any of the child's data is sent off the device

## 5. How it works

### 5.1 First-time check (5 questions)

These are fixed Stage 4 questions with randomised numbers. All five are always asked, one at a time, with no timer and no score shown. After each answer the coach says something warm, whether it was right or wrong ("Thanks, that helps me!"). It does **not** teach during the check.

| # | Area | Example | "How did you work it out?" choices |
|---|------|---------|-----------------------------------|
| 1 | Place value | What is the value of the 4 in 3 **4**72? | I looked at its place / I counted the digits / I guessed |
| 2 | + and − | 346 + 278 (or 503 − 167) | I lined up columns and carried (or exchanged) / I split into hundreds, tens and ones / I counted on / I'm not sure |
| 3 | × and ÷ | 7 × 6, then 42 ÷ 7 shown as "share 42 sweets between 7 friends" | I knew the fact / I counted in 7s / I drew groups / I'm not sure |
| 4 | Fractions | Shade ¾ of a bar (tap the parts), or "What is ½ of 12?" | (no question: the shading shows the thinking) |
| 5 | Word problem | "Ama has GH₵20. She buys 3 exercise books at GH₵4 each. How much change?" | I multiplied then subtracted / I subtracted 4 three times / I added / I'm not sure |

Each answer is recorded together with the chosen method, which tells the app things the answer alone can't:
- a right answer with "I guessed" or "I'm not sure" counts as **not yet secure**
- a wrong answer with a sensible method points to a **slip**
- a wrong answer with a poor method points to a **gap**

The child can also draw on a scratch pad, and the drawing is saved so the parent can look at it.

**Result:** each of the five areas gets a starting rung on its skill ladder (§5.4), and the first session's main skill is chosen from the weakest area. If the parent has ticked class topics, a ticked topic wins a tie.

**How a check answer sets the starting rung** (my call). Each check question sits at a fixed **entry rung**, marked ★ in §5.4:

| Check result | Starting rung | Rungs below it |
|---|---|---|
| right, with a sensible method | the rung **above** the entry rung | the entry rung and every rung below it count as secured |
| right, but "guessed" or "not sure" | the entry rung | every rung below it counts as secured |
| a slip | the entry rung | every rung below it counts as secured |
| a gap | **two rungs below** the entry rung | every rung below that counts as secured |

Rungs marked secured this way still turn up in review, so a wrong guess about the child shows up quickly. This stops the app from dropping a confident child back to "facts to 20".

**First day** (my call):
1. The check, about 5 minutes.
2. A short break screen: "Great start! Ready for your first lesson, or come back later?"
3. Session 1, in the same sitting or later. When it follows the check in the same sitting, its review part is skipped, so it lasts about 12 minutes.

The week plan starts the day after session 1.

### 5.2 A session (about 15 minutes)

A progress strip across the top shows the five parts as dots:

```
●──●──○──○──○
Review  Learn  Together  Your turn  Finish
```

It shows parts done, not minutes. Inside, the app keeps a soft clock: if the main skill runs long, it skips ahead to "Finish" after the current question. No clock is ever shown to the child.

1. **Quick review (2–3 questions).** These come first from open mistakes, then from skills secured earlier (spaced review). In the first session, they come from the check's strongest area, so the session opens with a success.
2. **Learn: the worked example.** It is shown one step at a time, with a "Next" button. Each step has a short *why* line, for example "We carry the 1 because 10 ones make 1 ten." The steps include a visual where helpful.
3. **Together.** A similar question is broken into the same steps. The child fills in each step, and the coach checks it before showing the next. Each step can have a hint.
4. **Your turn (2–4 questions).** The child answers whole questions using the mistake loop (§5.3). After a correct answer, the app sometimes asks "How did you work it out?" with 3–4 choices, one of them "I'm not sure". This happens on one or two questions per session, not every time.
5. **Finish.** One question done alone, with no worked steps shown. The hint button is still there, but using it is recorded.

   After a correct Finish answer, the app **always** asks "How did you work it out?". Each generator's `methods` list marks which choices count as sound. For 7 × 6, for example, "I knew the fact", "I counted in 7s" and "I drew groups" are all sound; "I guessed" and "I'm not sure" are not. Counting in 7s is a fine method, but the parent note mentions it as "still counting, not yet recalling" (my call).
6. **Celebrate.** A short message from the coach, any badge earned, and then a **"Grown-up's note is ready 🔒"** card that opens behind the parent PIN.

### 5.3 The mistake loop

This is the same for every question in "Together", "Your turn" and "Finish":

1. **Wrong, first time.** The coach says what was right, if anything, using the question's checks. For example:
   - "Your ones are right: 4. Look again at the tens."
   - "You found the right number of groups."

   It shows **one** small hint, taken from the question's `traps`/`diagnose()` if a known mistake matched, otherwise the question's first hint step. Then the child tries again.
2. **Wrong, second time.** "Let's do it together." The question's steps appear one at a time, and the answer is the last step. Right after, the child gets a **twin**: the same type of question with new numbers.
3. The missed question goes into **My Mistakes**, to come back in a later review.
4. The 💡 Hint button is always there, and each tap shows the next step. Hints come before answers: the answer is never shown until every hint has been shown or the second try is used.

### 5.4 Skill ladder and difficulty

Each area has a ladder of small skills. The lower rungs come from Stage 2–3 so gaps can be filled, but the child never sees stage numbers. Rungs are shown as named steps: "Tens and ones", "Thousands", and so on.

The rungs:
★ marks each ladder's entry rung, where its check question sits.
- **Place value:** 2-digit → 3-digit → 4-digit (thousands) ★ → compare and order → round to 10/100/1000 → regroup ("3 472 = 34 hundreds + 72")
- **Add / subtract:** facts to 20 → 2-digit no carry → 2-digit with carry/exchange → 3-digit ★ → estimate and check → missing number
- **Multiply / divide:** 2/5/10 tables → 3/4/8 → 6/7/9 ★ → ×10 and ×100 → division as sharing and grouping, with remainders → 2-digit × 1-digit
- **Fractions:** halves and quarters of shapes → unit fractions → non-unit fractions ★ → fraction of an amount → equivalent (½ = 2/4 = 4/8) → compare same denominator
- **Money and word problems:** cedis and pesewas (100 pesewas = GH₵1) → giving change → two-step problems ★ → choosing the operation

**Moving up a rung (secured):** on **two separate sessions**, the child gets that rung's Finish question right without hints, **and** picks a correct method when asked "How did you work it out?". Then the rung is secured, and the next session's main skill is chosen by §5.5. The parent decided on 2026-12-02: after a promotion, the **weakest area comes first**, not necessarily the next rung up.

**Moving down:** after 3 misses in a row on a rung, the coach says "Let's build up to this" and puts a lower rung in the next review. The current session's main skill does not change.

### 5.5 Choosing the next session's main skill

The rules apply in this order:
1. If the last session's main skill wasn't secured, continue it (most sessions).
2. Otherwise, the lowest unsecured rung in a ticked class topic.
3. Otherwise, the lowest unsecured rung across all areas, weakest area first.
4. Otherwise (all of Stage 4 secured), the lowest unsecured Stage 5 stretch rung, weakest area first (§5.9).

The Home screen always shows one big **"Start today's session"** button, with the coach's one-line greeting.

### 5.6 Parent note (behind the parent PIN)

The app builds the note from rules after each session. It is shown in the Grown-ups area, stored in a history, and can be copied or shared through Android's share button. The parent chooses where it goes; the app sends nothing itself.

```
Session 3 — Wed 9 Dec · 14 min · Main skill: Adding 3-digit numbers with carrying

✅ Understood: lined up hundreds, tens and ones correctly; carried into the tens
   on their own in 3 of 4 questions; explained "10 ones make 1 ten".
🤝 Needed help: forgot to carry into the hundreds twice (hint fixed it once;
   we walked through it once).
🏠 Before next time: at the shop, add two prices together out loud,
   e.g. GH₵2.50 kelewele + GH₵3.80 drink, and say when you "carry".
```

The note has three parts:
- **Understood** lists skills done alone, plus the methods the child chose.
- **Needed help** lists the hints used, the known mistakes matched (trap messages written in parent language), and any walk-throughs.
- **Before next time** gives exactly **one** home activity, chosen from a list written for each rung, in Accra settings.

All wording uses they/them or the child's name, entered in the Grown-ups area. Never "he" or "she".

### 5.7 One-week practice plan (after the first session)

After session 1, the app builds a 7-day plan from the check and that session. It is shown and shareable like the note:
- **3 app sessions:** for example Mon, Wed and Fri, naming each focus skill.
- **3 short home activities, 5–10 minutes each,** from the rung lists. For example:
  - count change after buying sachet water
  - share groundnuts into equal piles
  - fold a chapati or paper into quarters
- **1 rest or fun day,** with a times-table game such as "clap and count in 7s".

The parent can regenerate the plan later from the Grown-ups area.

### 5.8 Grown-ups area (parent PIN)

- The child's name.
- **What class is doing now:** checkboxes for Stage 4 topics, plus a free-text note box. The note is only for the parent; the app does not read it. The checklist (my call):

  | Topic | Rungs it covers |
  |---|---|
  | Place value and rounding | Place value rungs 3–6 |
  | Adding and subtracting | Add / subtract rungs 4–6 |
  | Times tables | Multiply / divide rungs 1–3 |
  | Multiplying and dividing | Multiply / divide rungs 4–6 |
  | Fractions | Fractions rungs 3–6 |
  | Money and word problems | Money rungs 1–4 |

  "Time", "Shapes and geometry", "Measuring" and "Data and graphs" also appear, greyed out and marked "coming soon".
- **Optional child PIN:** kept from Math Coach and off by default.
- Session notes history, and the week plan.
- Progress by area and rung, with the check results and the saved drawings.
- PIN settings, backup and restore to a file, and reset. These are copied from Math Coach.

### 5.9 Levels inside a skill, the challenge question, and Stage 5 (added 2026-12-03)

The parent asked for the app to get more challenging as the child progresses, and chose "levels + Stage 5".

**Three levels inside every rung:** 1 warm-up, 2 core, 3 challenge. Level 2 is the original question mix. Level 1 uses smaller numbers or one fewer step. Level 3 adds a twist: an extra carry, a zero to exchange across, a missing number, a reverse question, a keyword trap.
- A new rung starts at level 1.
- In Your turn, the level goes **up one after 2 right in a row** (first try, no hints), and **down one after a miss**. The level is saved per rung, so the next session carries on from it.
- The worked example and Together use level 1 when the rung's level is 1, otherwise level 2. The Finish question uses the rung's current level.
- **A Finish win only counts at level 2 or 3.** So securing a rung means two core-or-harder wins on different days.
- Review of a secured rung uses its saved level, kept between 2 and 3 (default 3 for rungs secured by the check). Right → up one, wrong → down one.
- A mistake keeps the question exactly as it was asked.

**⭐ Challenge question:** after a Finish that is right with no hints, the child is offered one bonus question: "Want a challenge question?" with **Yes** / **Not today**. It is the rung's level 3, or the next rung up at level 2 when the rung is already at level 3. It never counts against the child: no mistake saved, no miss run, no level change. Effort badges: **Brave Thinker** (try 1 challenge question) and **Challenge Champion** (try 10).

**Stage 5 stretch rungs** go above each ladder's Stage 4 rungs. They are chosen only when every Stage 4 rung (and lower) is secured, in the weakest-area-first order of §5.5 applied to stretch rungs:
- Place value: numbers to 100 000 → negative numbers
- Add / subtract: 4-digit adding and subtracting
- Multiply / divide: short division → 2-digit × 2-digit
- Fractions: adding and subtracting fractions → tenths and decimals
- Money: budgets (several items, a spending limit)

Stretch rungs are not in the check or the class topics. The child still never sees stage numbers; the grown-ups' progress view labels them "Stage 5 stretch".

**Parent note** gains a line on the level reached ("Moved up to challenge level in Carrying and exchanging"), and the challenge question if tried. The progress ladders show each rung's level as dots (●○○ warm-up, ●●○ core, ●●● challenge).

## 6. Contexts and voice

**Money:**
- Written as **GH₵** with pesewas: GH₵4.50, or "50 p" for small amounts.
- Prices stay realistic for 2026 Accra and are easy to compute. Most questions use whole cedis or 50-pesewa steps.

**Items in questions:**
- exercise books, pencils, erasers, rulers, crayons, a mathematical set
- snacks and food: kelewele, groundnuts, plantain chips, oranges, mangoes, bofrot, FanIce, sachet water, waakye
- places and transport: Makola Market, a provision shop, the school canteen, a trotro fare, Accra Mall

**Names:** a mix of Ghanaian and international classmates, because École Ronsard is international:
- Ghanaian: Ama, Kofi, Esi, Kwame, Akua, Yaw, Abena, Kojo, Efua, Nii, Adjoa
- international: Lucie, Karim, Sofia, Malik

**Coach voice:**
- warm, short, and specific: praise the strategy, not "you're so smart"
- no exclamation spam
- no "wrong": use "Not yet" and "Let's look again"

## 7. Number formats

My call, since the parent hasn't said:
- **Showing numbers:** thousands are grouped with a space ("3 472", "10 000"), as Cambridge materials do.
- **Typing numbers:** the app accepts "3472", "3 472" and "3,472".
- **Decimals** only appear in money, written with a point (GH₵4.50).
- A comma followed by exactly 3 digits is read as a thousands separator.
- For money, "4,50" is also accepted as 4.50, because the child is at a French school.

## 8. Approaches considered

- **A. A separate app, copied from Math Coach (chosen by the parent).** It reuses the proven parts. It has its own install, data and PIN, so the two children's progress never mixes. The cost is two codebases to maintain.
- **B. A Grade 4 track inside Math Coach, with profiles.** One install, but it mixes two children's data and PINs, and means reworking an app that already passes its tests. Rejected.
- **C. A new app from scratch.** This would rebuild PINs, ink and the checker for no gain. Rejected.

## 9. Build notes

**Where:** `~/claude-projects/math-master-coach/`. It is a no-build static PWA in vanilla JS modules, the same structure as Math Coach.

**Copy from Math Coach, then adapt:**

| File | Change |
|---|---|
| `checker.js` | keep `check`, `diagnose` and number parsing; add a comma-decimal rule for money |
| `lock.js` | keep as is |
| `ink.js` | keep as is |
| `format.js` | keep as is |
| `store.js` | new key `mathmaster.v1` and a new state shape |
| `coach.js` | rewrite the messages and badges for an 11-year-old |
| `sw.js` | new `VERSION` prefix: `math-master-v1` |
| `tools/make_release.py` | outputs `release/math-master-coach-site.zip` |
| `tools/make_icons.py` | new icon |
| `tests.html` | adapt |

**Do not copy:** `content.js` (Grade 8 content), `notebook.js`, or the Grade 8 `foundations.js` generators.

**New modules:**
- `skills.js`: the ladders. Each rung has a generator returning `{q, a, steps, why, traps, visual?, methods?, homeActivity}`, plus "together" step templates.
- `check5.js`: the first-time check.
- `session.js`: the session flow and soft clock.
- `visuals.js`: SVG number line, base-ten blocks, groups, array, and fraction bar or circle, including tap-to-shade.
- `report.js`: the parent note and week plan.

**Tablet layout:**
- designed for 1920×1200 at about 1.5 dpr
- tap targets at least 56 px, body text at least 20 px
- an on-screen number pad, so Android's keyboard doesn't cover the question

**Tests (`tests.html`):**
- every generator produces an answer that its own checker accepts
- the twin generator gives the same type of question with new numbers
- the ladder promotion and demotion rules
- next-skill selection
- the note and plan builders never output "he" or "she"
- the number-format parsing cases

**Release:**
1. Bump `VERSION` in `sw.js`.
2. Run `python3 tools/make_release.py`.
3. The parent uploads the zip to their own GitHub Pages, in a different repo or path from Math Coach. Claude does not push it.

**Hosting note:** if both apps are hosted at `<user>.github.io/...`, they share one origin. Their storage keys differ, so the data stays separate. The service worker scope must be the app's own folder.

**Preview:** add a "math-master-coach" entry to `~/claude-projects/.claude/launch.json` on port 8771.

## 10. Left to the builder

- the exact wording of messages, hints and home activities, within §6's voice
- the visual styling and the coach's look; the default is an emoji character, with no outside images or fonts
- the exact question mix inside each rung, and how many "Your turn" questions to ask (2–4)
- badges: about 8, focused on effort (first session, a 3-day streak, fixed on the second try, explained your thinking, secured a skill)
