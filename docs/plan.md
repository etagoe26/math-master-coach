# Math Master Coach Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A no-AI, offline tablet PWA that coaches an 11-year-old through Cambridge Primary Stage 4 Number. It has a 5-question check, 15-minute sessions, a mistake loop that gives hints first, and parent notes plus a week plan behind a PIN.

**Architecture:** A static site built from vanilla ES modules, with no build step. It is copied from `~/claude-projects/math-coach`:
- The pure logic needs no DOM and is tested in `tests.html`: question generators, ladder rules, choosing the next skill, and the report builders.
- The UI modules render into `#main` using hash routes.
- All state lives in `localStorage` under one key.

**Tech Stack:** HTML, CSS, JS modules, SVG and a service worker. Python 3 runs the local server and the release script; Pillow draws the icons. Node isn't installed, so tests run in the browser preview.

**Spec:** `docs/design.md` (approved 2026-12-02).

## Global Constraints

- No AI, no network calls, no analytics, and no outside fonts or images. Only `fetch` from the service worker's own origin.
- localStorage key `mathmaster.v1`; service worker `VERSION` `math-master-v1`, bumped on every change.
- Child-facing text never shows stage numbers, red "wrong", or a visible timer. It uses "Not yet" and "Let's look again".
- Parent-facing text never contains "he", "she", "his", "her", "him" or "hers". It uses the child's name, or "they".
- Money is shown as `GH₵4.50`. Thousands are grouped with a space (`3 472`). Input accepts `3472`, `3 472`, `3,472` and `GH₵4.50`; `4,50` counts as 4.5 only when the comma is followed by exactly 2 digits.
- Tap targets are at least 56 px and body text at least 20 px. The layout works at 1280×800 and at 800×1280 CSS px (Lenovo Idea Tab 11, landscape and portrait).
- There is an on-screen number pad on every answer field, so Android's keyboard never covers the question (`inputmode="none"`).
- The release script outputs `release/math-master-coach-site.zip`. The parent uploads it; Claude never pushes it.
- Git is local only, in `~/claude-projects/math-master-coach`. Commits carry no Claude attribution (user preference).

## Review Focus

1. **Every generator, 300 runs:** the model answer passes its own checker; every step answer passes; no `NaN` or `undefined` appears in the text. → Task 2, `genSelfCheck`.
2. **Subtraction never goes negative, division remainders are correct, and change is never negative** in word problems. → Task 2, `genSanity`.
3. **The check starts confident children high,** never on rung 1 for a "right" result. → Task 3, `placeNoBaby`.
4. **The session ends by about 20 minutes** even with many misses: the soft clock skips to Finish. → Task 6, `softClock`.
5. **Reloading or leaving mid-session doesn't corrupt state,** and a half-finished session isn't counted. → Task 6, `abandonSafe`.

Each test is listed in its owning task.

---

## File map

| File | Job | Origin |
|---|---|---|
| `index.html`, `manifest.webmanifest`, `css/styles.css` | page shell, install, look | adapted from Math Coach |
| `sw.js` | offline cache | copied; new VERSION and file list |
| `js/format.js`, `js/lock.js`, `js/ink.js` | escaping, PINs, drawing pad | copied as is |
| `js/checker.js` | answer check and `diagnose` | copied, plus GH₵ and comma rules |
| `js/skills.js` | ladders, rungs, generators, topics | new |
| `js/visuals.js` | SVG drawings, tap-to-shade bar | new |
| `js/ladder.js` | placement, promotion, demotion, next skill (pure) | new |
| `js/store.js` | state load and save, backup | adapted |
| `js/coach.js` | Coach Kofi messages and badges | rewritten |
| `js/numpad.js` | on-screen number pad | new |
| `js/check5.js` | first-time check screens | new |
| `js/session.js` | session screens and mistake loop | new |
| `js/report.js` | parent note and week plan builders (pure) | new |
| `js/app.js` | router: Home, Check, Session, Mistakes, Grown-ups | new |
| `tests.html` | runs all `js/tests/*.js` | new |
| `tools/make_icons.py`, `tools/make_release.py` | icon, release zip | adapted |

---

### Task 1: Scaffold and checker

**Files:**
- Create: everything in the "copied" and "adapted" rows except `store.js` and `coach.js`, plus `tests.html` and `js/tests/checker.test.js`
- Modify: `~/claude-projects/.claude/launch.json` (add `math-master-coach` on port 8771)

**Interfaces:**
- Produces:
  - `check(user, answer, question?, {strict?}) → bool`
  - `diagnose(user, answer, question?, {traps}) → string|null`
  - `money(n) → "GH₵4.50"` (in `format.js`)
  - `grp(n) → "3 472"` (in `format.js`)
  - test harness `test(name, fn)` and `eq(a, b)` from `js/tests/harness.js`, with results shown on `tests.html` as `#sum` with text `N passed, 0 failed`

- [ ] Step 1: `git init`, then copy the files.
- [ ] Step 2: Write `checker.test.js` cases (each is user input, model answer, expected result):

  | User input | Model answer | Expected |
  |---|---|---|
  | `3472` | `3 472` | true |
  | `3,472` | `3 472` | true |
  | `GH₵4.50` | `GH₵4.50` | true |
  | `4.5` | `GH₵4.50` | true |
  | `4,50` | `GH₵4.50` | true |
  | `450` | `GH₵4.50` | false |
  | `3/4` | `3/4` | true |
  | `6/8` | `3/4`, strict | false |
  | `14 r 2` | `14 r 2` | true |
  | `14r2` | `14 r 2` | true |
  | `14 remainder 2` | `14 r 2` | true |

  Also `diagnose("4", "4 000", "", {traps:[{v:4,msg:"X"}]})` must return `"X"`.
- [ ] Step 3: Open `tests.html` in the preview. The new cases fail.
- [ ] Step 4: In `checker.js`, add a `GH₵`/`₵`/`cedis` prefix strip, the comma-2-digit decimal rule, and `r`/`remainder` normalising. Add `money()` and `grp()` to `format.js`.
- [ ] Step 5: Run the tests: all pass. Commit `scaffold: copy Math Coach base, extend checker for cedis`.

### Task 2: Skill ladders and generators

**Files:** Create `js/skills.js` and `js/tests/skills.test.js`.

**Interfaces:**
- Produces:
  - `AREAS = ["pv","as","md","fr","mw"]`
  - `LADDERS: {area: Rung[]}`
  - `RUNG: {id: Rung}`
  - `ENTRY: {pv:"pv3", as:"as4", md:"md3", fr:"fr3", mw:"mw3"}`
  - `TOPICS: [{id, name, rungs:[ids], soon?:bool}]`, with the values from design §5.8
- A Rung is `{id:"pv3", area, n, name, gen() → Q, home:[string]}`.
- A Q is:

  ```
  {
    q, a, strict?,
    steps: [{ say, why, ask?, a? }],
    traps: [{ v, msg, parent }],
    visual?: { kind, ...params },
    methods?: [{ t, sound, note? }],
    praise?: (given) → string|null
  }
  ```

  The fields:
  - `steps[].say` is the hint and worked-example text, and `why` is the reason for it. `ask` and `a` make the step fillable in "Together". The last step's `a` equals `q.a`.
  - `traps[].parent` is the same mistake described for the parent note.
  - `praise(given)` returns the "what you got right" line used in design §5.3. For example, the ones digit is right but the tens are not.
- Rung ids and names come from design §5.4: `pv1–pv6`, `as1–as6`, `md1–md6`, `fr1–fr6`, `mw1–mw4`.

Contexts, names and items come from design §6. Each rung has at least 3 `home` activities.

- [ ] Step 1: Write the tests.
  - `genSelfCheck`: for every rung, run `gen()` 300 times. Assert all of these:
    - `check(Q.a, Q.a, Q.q, {strict:Q.strict})`
    - every step with `a` passes `check(step.a, step.a)`
    - the last step's `a` equals `Q.a`
    - no text matches `/NaN|undefined|null/`
    - `steps.length ≥ 2`
  - `genSanity`: subtraction answers are ≥ 0; for `md5`, `q*d + r == n` and `r < d`; change in `mw` is ≥ 0.
  - `twin`: two `gen()` calls on a rung give a different `q` at least 280 times in 300.
  - `methodsShape`: wherever `methods` exists, there are 3 or 4 choices, at least one sound, and one is "I'm not sure" with `sound:false`.
  - `topicsCover`: every rung in `TOPICS` exists.
- [ ] Step 2: Run the tests: they fail.
- [ ] Step 3: Write the generators, starting with the entry rungs and working down and up.
- [ ] Step 4: Run the tests: they pass. Commit `skills: Stage 4 Number ladders`.

### Task 3: Ladder rules (pure)

**Files:** Create `js/ladder.js` and `js/tests/ladder.test.js`.

**Interfaces:**
- Consumes: `LADDERS`, `ENTRY`, `TOPICS` from Task 2.
- Produces:
  - `classify({correct, methodSound, hasMethod}) → "right"|"unsure"|"slip"|"gap"`
  - `placeFromCheck(results:[{area, kind}]) → {rungs:{id:{secured, how:"check"}}, start:{area:rungId}}`
  - `recordFinish(rungs, rungId, {correct, hints, methodSound, date}) → {rungs, promoted:bool}`
  - `recordMissRun(rungs, rungId, missesInRow) → {rungs, reviewRung:rungId|null}`
  - `nextMainSkill({rungs, start, lastMain, topics:[topicId]}) → rungId`
  - `reviewPicks({rungs, mistakes, n, strongestArea?}) → [rungId|mistakeKey]`

The rules are the ones in design §5.1, §5.4 and §5.5:
- **`classify`:** correct and sound → right; correct but unsound or not sure → unsure; wrong and sound → slip; wrong and unsound → gap. A question with no methods (fractions) is right or gap.
- **`placeFromCheck`:** right → start one rung above the entry rung, with the entry rung and below secured. unsure or slip → start at the entry rung, with the rungs below it secured. gap → start two rungs below the entry rung (never below rung 1), with the rungs below that secured. The start is clamped to the top rung.
- **`recordFinish`:** a "win" is correct, with 0 hints, and a sound method. A rung is promoted once it has wins on 2 different dates.
- **`recordMissRun`:** at 3 misses in a row, it returns the rung below.
- **`nextMainSkill`:**
  1. If `lastMain` isn't secured, return `lastMain`.
  2. Otherwise, the lowest unsecured rung in a ticked topic.
  3. Otherwise, the lowest unsecured rung in the weakest area. The weakest area is the one with the fewest secured rungs; ties go to the `AREAS` order.

- [ ] Step 1: Write the tests.
  - `placeNoBaby`: all five areas "right" → each start is at `n ≥ ENTRY.n + 1`, and no start is rung 1.
  - `placeGap`: as "gap" → start `as2`, with `as1` secured.
  - `promoteTwoDays`: two wins on the same date → not promoted; on two different dates → promoted.
  - `hintBlocksWin`: a correct answer with hints=1 → no win.
  - `nextPrefersUnsecuredLast`
  - `nextPrefersTopic`
  - `nextWeakestArea`
  - `missRunReview`: 3 misses in a row on `md4` → returns `md3`.
- [ ] Step 2: Run the tests: they fail.
- [ ] Step 3: Write `ladder.js`.
- [ ] Step 4: Run the tests: they pass. Commit `ladder: placement, promotion and next-skill rules`.

### Task 4: Report builders (pure)

**Files:** Create `js/report.js` and `js/tests/report.test.js`.

**Interfaces:**
- Consumes: `RUNG` (for names and `home`) and the session record shape below.
- Produces:
  - `sessionNote(session, {name}) → {title, understood:[str], help:[str], home:str, text:str}`
  - `weekPlan({check, session, rungs, name, startDate}) → {days:[{date, kind:"app"|"home"|"fun", focus, text}], text}`

A session record, built by Task 6:

```
{
  id, date, mins, main: rungId,
  review: [{rung, correct}],
  items: [{rung, part: "together"|"turn"|"finish", correct, tries, hints, walked, trapParents:[str], method?:{t, sound, note}}],
  done: bool
}
```

How the note is built:
- **Understood** comes from correct items with hints=0, plus the sound methods chosen. Any method note is added, for example "still counting, not yet recalling".
- **Needed help** comes from items with hints>0 or walked=true, plus the `trapParents` text.
- **Before next time** is one `home` activity from the main rung, chosen the same way each time by session id.

How the week plan is built (`weekPlan`):
- It starts at `startDate`, which is the day after session 1.
- Days 1, 3 and 5 are app sessions. Each one names the next skill from `nextMainSkill`, or the weakest areas.
- Days 2, 4 and 6 are home activities taken from the 3 weakest areas' current rungs.
- Day 7 is a fun day: a times-table clap game for the multiply/divide area.

- [ ] Step 1: Write the tests.
  - `noGenderedWords`: build 50 notes and plans from random sessions. Assert none match `/\b(he|she|his|her|him|hers)\b/i`.
  - `homeIsOne`: `home` is a single string.
  - `planShape`: there are 7 days, kinds go `app, home, app, home, app, home, fun`, and the dates run in order starting at `startDate`.
  - `noteMentionsMain`: `title` includes the main rung's name.
- [ ] Step 2: Run the tests: they fail.
- [ ] Step 3: Write `report.js`.
- [ ] Step 4: Run the tests: they pass. Commit `report: parent note and week plan`.

### Task 5: Store, coach, visuals, number pad

**Files:** Create `js/store.js`, `js/coach.js`, `js/visuals.js`, `js/numpad.js` and `js/tests/store.test.js`.

**Interfaces:**
- `store.js` produces:
  - `state`, with fields `{v:1, name, created, lock, settings, check, rungs, start, sessions, mistakes, topics, topicNote, plan, coach, days, drawings}`
  - `save()`, `saveNow()`, `replaceState(s)`, `resetState()`, `today()`, `streak()`
  - `recordMistake(rungId, Q, given)`, `fixMistake(key)`, `openMistakes()`
  - `exportBackup() → string`, `importBackup(str) → bool`
  - The format for `lock` and `settings.childPin` matches what `lock.js` expects.
- `coach.js` produces:
  - `COACH = "Coach Kofi"`, `FACE = "🧑🏾‍🏫"`
  - `say(key)`, with keys `correct`, `firstWrong`, `walk`, `twin`, `checkThanks`, `sessionDone`, `struggle`, `greet`
  - `BADGES` (8, focused on effort), `checkBadges(state) → [badge]`
- `visuals.js` produces:
  - `svg(visual) → string`, for these kinds: `numberLine{from,to,marks,jumps}`, `blocks{th,h,t,o}`, `groups{n,size,item}`, `array{r,c}`, `fracBar{parts,shaded}`, `fracCircle{parts,shaded}`
  - `shadeBar(host, parts, onChange(count))` for tapping parts to shade them
- `numpad.js` produces `numpad(input, {keys})`: a big on-screen pad with 0–9, space, `/`, `.`, `r`, ⌫ and GH₵.

- [ ] Step 1: Write the tests.
  - `backupRoundTrip`
  - `loadMergesDefaults`: an old state that's missing `topics` still loads.
  - `svgKinds`: every kind returns `<svg` with no `NaN`.
- [ ] Step 2: Write the modules.
- [ ] Step 3: Run the tests: they pass. Commit `store, coach, visuals, numpad`.

### Task 6: Check and session screens

**Files:** Create `js/check5.js`, `js/session.js`, `js/app.js`, and add styles to `css/styles.css`.

**Interfaces:**
- Consumes everything above.
- Produces:
  - `runCheck(host, onDone(results))`
  - `runSession(host, {firstAfterCheck:bool}, onDone(sessionRecord))`
  - routes:

    | Route | Screen |
    |---|---|
    | `#/` | Home |
    | `#/check` | the check |
    | `#/session` | a session |
    | `#/mistakes` | My Mistakes |
    | `#/grown-ups` | parent area, behind the PIN |
    | `#/grown-ups/note/:id` | one session note |
    | `#/grown-ups/plan` | the week plan |

How the screens behave:
- **The check** follows design §5.1. Q4 uses `shadeBar`. Each method choice appears after the answer is submitted. Results are classified with `classify`. Then it shows the break screen.
- **A session** follows design §5.2 and §5.3. It shows the progress strip of five dots.
- **Soft clock:** at 11 minutes, after the current question, it skips straight to Finish. A hidden `?fast=1` URL flag shrinks the clock to 11 seconds for testing.
- **Saving:** the session record is saved with `done:false` as it goes. It changes to `done:true` only on reaching Celebrate. Home ignores records that aren't done when it calculates the next skill and the note list.
- **Twin:** after a walk-through, the same rung's `gen()` gives the twin question.
- **Drawing pad:** every question has the ✏️ drawing pad from `ink.js`. Anything drawn during the check or the Finish question is saved as a PNG data URL in `state.drawings` (`{id, date, q, png}`). Only the last 30 are kept. The parent sees them in the Grown-ups area.
- **Grown-ups area** follows design §5.8. It reuses `pinPad` and `createPinFlow` from `lock.js`. Notes and the plan have a "Share" button that uses `navigator.share`, falling back to copying the text.

- [ ] Step 1: Build the screens.
- [ ] Step 2: Test in the preview at 1280×800 and 800×1280.
  - `firstRun`: set the parent PIN → Home shows "Start the check" → 5 questions → the break screen → the session runs through all five parts → the parent note is shown behind the PIN → the week plan has 7 days.
  - `mistakeLoop`: a wrong answer shows the praise and one hint; a second wrong answer shows the walk-through, then the twin.
  - `softClock`: with `?fast=1`, the session reaches Finish early.
  - `abandonSafe`: reload in the middle of a session → Home still works, and the note list doesn't include the half-finished session.
  - No console errors.
- [ ] Step 3: Commit `screens: check, session, grown-ups`.

### Task 7: Icons, README, release

**Files:** Create `tools/make_icons.py`, `tools/make_release.py`, `README.md`, `INSTALL.md` and `icons/*`.

- [ ] Step 1: Run `make_icons.py`. The new icon shows "4" with ✓ and a GH₵ coin colour. `make_release.py` checks that `sw.js` FILES matches `js/*.js`.
- [ ] Step 2: Write `INSTALL.md`: upload to GitHub Pages, then on the Lenovo, Chrome ⋮ → Install app, then set the parent PIN.
- [ ] Step 3: Run `python3 tools/make_release.py`. The zip exists. Serve the release folder and check that `tests.html` shows all tests passing.
- [ ] Step 4: Commit `release tooling and docs`.
