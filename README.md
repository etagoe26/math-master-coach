# Math Master Coach

A tablet maths coach for a Grade 4 child at École Ronsard in Accra, following **Cambridge Primary Stage 4**. It runs offline in the browser, installs to the home screen, and keeps everything on the device. **There is no AI and nothing is sent online:** Coach Kofi's words all come from rules in `js/coach.js` and `js/skills.js`.

Design: `docs/design.md`. Build plan: `docs/plan.md`.

## What it does

- **First-time check:** five relaxed, untimed questions covering place value, + and −, × and ÷, fractions and a word problem, each followed by "How did you work it out?". The answers set a starting rung on five skill ladders (`js/ladder.js`).
- **15-minute sessions:**
  1. Quick review: mistakes first, then skills already secured.
  2. Worked example, explaining *why* each step works.
  3. Solve one together, step by step.
  4. 2–4 on their own.
  5. One finish question.

  A soft clock skips ahead to Finish at about 11 minutes.
- **Hints before answers:** a first miss gets praise for what was right plus one hint. A second miss gets a walk-through, then a similar question straight away.
- **Three levels inside every skill:** warm-up, core and challenge. The level goes up after 2 right in a row and down after a miss, and it's saved for next time. Reviews of secured skills use core or challenge questions.
- **Moving up:** a skill is secured after a Finish question at core level or above, right with no hints and a sound method, on 2 different days.
- **⭐ Challenge question:** offered after a Finish done alone. It's optional and never counts against the child. Badges reward trying.
- **Stage 5 stretch skills** once all of Stage 4 is secured: numbers to 100 000, negative numbers, 4-digit adding and subtracting, short division, 2-digit × 2-digit, adding fractions, decimals, and budgets.
- **📝 Test myself** (its own tab, `js/testme.js`): the child ticks skills (or a whole area), picks 20 to 100 questions in steps of 20, and a mode.
  - **Learning mode:** hints, a second try and a walk-through, with the level moving with the answers (starting where the lessons have got to).
  - **Test mode:** one try, no hints, a Skip button, a mix of warm-up, core and challenge questions with no repeats; then the score, time, a score per skill, and every question with the right answer and how to solve it.
  - Missed questions go to My Mistakes. Tests never change the skill ladder. Every skill can make at least 40 different questions (`js/tests/quiz.test.js` checks it).
- **Grown-ups area (parent PIN):**
  - **🔍 Search progress** (`js/search.js`): a date or date range (Today / This week / This month / Last 30 days), a topic or single skill, and "only mistakes". Each day lists its lessons, tests and the first check; tap one to see every question with the answer typed, tries, hints and the correct answer. Days with no practice are shown, and a Share button sends a text summary. Lessons from before this was added show right/wrong per question without the question text.
  - **📝 Parent-teacher conference report** (`js/conference.js`): pick a date range (the last four weeks to start with) and the app writes a seven-part report from the lessons and Test myself sessions saved on this tablet: what the child does alone, where support is needed (with the app's spotted slip as a hypothesis), progress against the same length of time before, a two-week plan, help at home, and a question to ask. Pure rules, no AI, nothing leaves the tablet; Share, Copy or Print it. It names the child and never guesses at scores, quotes or feelings; thin records give a shorter report.
  - session notes (understood / needed help / one thing to practise at home)
  - a one-week plan after session 1
  - "What class is doing now" topics
  - progress and drawings
  - backup and restore, child PIN, reset
- **Data safety:** at start-up the app asks Chrome to keep its data even when the tablet is low on space. The Grown-ups area shows the last backup date and whether Chrome will keep the data. After 3 days of practice with no backup for 30 days (or ever), Home shows a 🔔 note for a grown-up.
- **Accra contexts:** Ghana cedis and pesewas, Makola Market, kelewele, sachet water, exercise books, and Ghanaian and international names.

## Run it on this Mac

```bash
python3 tools/dev_server.py 8771
```

Open http://localhost:8771. Tests: http://localhost:8771/tests.html. Add `?fast=1` to shrink the session clock to 11 seconds for testing.

## Release

1. Bump `VERSION` in `sw.js`.
2. Run `python3 tools/make_release.py`.
3. Upload `release/math-master-coach-site.zip` as described in `INSTALL.md`.
