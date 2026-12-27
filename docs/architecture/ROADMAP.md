# Architecture roadmap

Improvements found in the architecture review of 2026-12-21 (the full visual report is
[review-2026-12-21.html](review-2026-12-21.html)). Do them one per session, in this order. Each item has a
prompt you can paste into a new Claude Code session.

## Start here: your first prompt in a new session

Open a new Claude Code session at the repo root and paste:

```
Read docs/architecture/ROADMAP.md and docs/adr/, then do the first item that is not ticked (☐).
Follow the ground rules in the roadmap: start with /mattpocock-skills:grilling on the module's shape,
then build it with /mattpocock-skills:tdd. When it's done, tick the item in the roadmap.
```

This always picks up the next open item, so the same prompt works for every session. To pick a specific
item instead, use the prompt under that item.

## Ground rules for every item

- Read [docs/adr/](../adr/) first. ADR 0001: the future backend is **Python** (FastAPI), and the Mac apps
  (`apps/local-server`, `apps/telegram-bot`, the `practice.py` CLI) must keep working.
- The backend is **not** being built yet. These items improve today's code and make the backend easier later.
- Keep behaviour identical unless the item says otherwise. Start with a short design discussion
  (`/mattpocock-skills:grilling`), then write tests first (`/mattpocock-skills:tdd`).
- Check with `npm test` and `npm run typecheck`. Work on a branch, Conventional Commits (`refactor(scope): …`).
- When an item is done, tick it here and add anything learned.

## 1. Practice session module (web) ☐

**Progress (2026-12-27):** the Round rules moved to `practice/round.ts` with vitest tests, and
`usePracticeWords.ts` connects them to the page. Still open: singular/plural switching and the asked Form
are in `PracticePage.tsx`, `useHandsFree.ts` and `gemini.ts`, without tests.

**Why:** the Round rules live in React handlers in `PracticePage.tsx` and have no tests. `pickWord` is tested,
but the code around it (where the bugs would be) is not. "Which Form is asked" is written 5 different ways.

**Files:** `apps/web/src/features/practice/PracticePage.tsx`, `apps/web/src/shared/progress.ts`,
`apps/web/src/features/practice/gemini.ts`.

**What moves into the module:** the words seen this round, the turn counter, picking the next word, starting
a new round when a seen word comes back, a topic change starting a fresh round, switching singular/plural
(keeps the word and the round, clears the attempt), the asked Form with its fallback to singular, the
"n / total" counter. The page only renders and dispatches.

**Done when:** the Round rules have vitest tests, PracticePage is mostly JSX, practice and hands-free still
behave the same.

```
Do item 1 of docs/architecture/ROADMAP.md (Practice session module). Read the ground rules and ADRs first.
Start with /mattpocock-skills:grilling on the module's shape, then /mattpocock-skills:tdd.
```

## 2. Learner store, local adapter only (web) ☐

**Why:** progress and settings are read and written to `localStorage` directly from 7 files. Login (backend,
later) needs them in one place so that syncing is one new adapter, not 7 edits.

**Files:** `apps/web/src/shared/progress.ts`, `apps/web/src/lessons/LessonLayout.tsx`, and every
`localStorage` use: `gemini.ts`, `handsFree.ts`, `PracticePage.tsx` ("grader"), `shared/theme.tsx`,
`shared/i18n.tsx`, `lessons/catalog.ts`.

**Done when:** only the store touches `localStorage`; pages can be tested with an in-memory store; no change
for users (existing saved progress still loads).

```
Do item 2 of docs/architecture/ROADMAP.md (Learner store). Read the ground rules and ADRs first.
Start with /mattpocock-skills:grilling, then /mattpocock-skills:tdd.
```

## 3. `arabic_core` as a real Python package ☐

**Why:** the Python code loads modules with `sys.path` hacks; `practice.py` mixes CLI, ffmpeg recording,
prompts and progress files; `graders.py` reads settings through `imessage.ENV`. The future backend will build
on this package (ADR 0001).

**Files:** `libs/python/arabic_core/*`, `apps/local-server/server.py`, `apps/telegram-bot/bot.py`.

**What changes:** a `pyproject.toml` managed with uv; split into domain (lessons, Box rules, prompts),
adapters (Gemini, Instinct/iMessage, Mac-only) and storage (progress files); config loaded once, not via
`imessage`. Add pytest tests for the domain part.

**Done when:** the Mac apps still run exactly as the README describes; no `sys.path.insert` left; domain
code has tests.

```
Do item 3 of docs/architecture/ROADMAP.md (arabic_core package). Read the ground rules and ADRs first:
the Mac apps must keep working. Start with /mattpocock-skills:grilling.
```

## 4. Hands-free step inside `handsFree.ts` (web) ☐

**Progress (2026-12-27):** the sequence moved from `PracticePage.tsx` to `practice/useHandsFree.ts`.
Still open: the voice seam, a test without real audio or time, and the delay clamp written twice.

**Why:** `handsFree.ts` exports 8 small helpers, while the real sequence (say the Hebrew, count down, reveal,
play singular then plural, pause, next) sits in a `useEffect` in `PracticePage.tsx` and can only be checked
by hand. The 1–60 delay clamp is written twice.

**What changes:** `handsFree.ts` owns the whole step for one Word; audio goes through a small voice seam
(browser adapter + test adapter with an instant clock). The page shows only the countdown and whether the
answer is revealed.

**Done when:** a test checks the order of events without real audio or time.

```
Do item 4 of docs/architecture/ROADMAP.md (hands-free step). Read the ground rules and ADRs first.
Start with /mattpocock-skills:grilling, then /mattpocock-skills:tdd.
```

## 5. Lessons as data ☐ (before adding lesson2)

**Why:** adding a lesson takes about 6 edits: copy `index.ts` (audio naming rules), `meta.ts`,
`package.json`, `apps/web/package.json`, `catalog.ts`, plus hard-coded topics and `LESSON = 1` in Python.

**What changes:** a lesson is a folder of data (words, topics, recordings, audio); one catalog module applies
the audio naming rules and registration, for the web app and the Python side.

```
Do item 5 of docs/architecture/ROADMAP.md (lessons as data). Read the ground rules and ADRs first.
Start with /mattpocock-skills:grilling.
```

## 6. AI grader that compares the learner to the teacher ☐ (planning, not building)

**Why:** today's graders (Gemini, Instinct) hear only the learner's recording and a text prompt. The teacher's
clip of every word is already in the lesson, but nothing compares against it. The goal is a grader that does,
for words and full sentences, in a Quiz on the website (through a local backend) and in the Telegram bot,
with the model picked by testing (Gemini, Gemma 4 on Ollama, OpenAI audio; Claude can't hear audio).

**Where:** the Wayfinder map
[AI grader that compares the learner to the teacher](https://github.com/sternyishai/arabic-learning/issues/7).
Its tickets are the checklist; work one per session. Terms are in [GLOSSARY.md](../../GLOSSARY.md).

- [ ] [Which models can hear audio and compare two clips?](https://github.com/sternyishai/arabic-learning/issues/8): research done ([findings](https://github.com/sternyishai/arabic-learning/blob/research/audio-grader-models/docs/research/audio-grader-models.md)), close it on the map
- [ ] [What goes into and comes out of a grader?](https://github.com/sternyishai/arabic-learning/issues/9): **next**, decided together
- [ ] [Record a test set](https://github.com/sternyishai/arabic-learning/issues/11): yours to do, about 10 recordings, each with your own score
- [ ] [How is a sentence item stored in lesson data?](https://github.com/sternyishai/arabic-learning/issues/10)
- [ ] [Model bake-off](https://github.com/sternyishai/arabic-learning/issues/12)
- [ ] [Local backend shape](https://github.com/sternyishai/arabic-learning/issues/13): check it against ADR 0001 (Python, FastAPI)
- [ ] [Telegram Quiz flow](https://github.com/sternyishai/arabic-learning/issues/14)
- [ ] [Website Quiz flow](https://github.com/sternyishai/arabic-learning/issues/15)

**Done when:** every ticket on the map is closed and the spec is ready to hand off for building.

```
/mattpocock-skills:wayfinder https://github.com/sternyishai/arabic-learning/issues/7
```

## Later, with the backend (own design session)

- **Grading on the backend:** one call grades the recording and updates progress; Gemini goes to
  production; self, Gemini and Instinct as interchangeable graders. The teacher-compare grader is planned in
  item 6.
- **Coach:** one home for every LLM prompt, including the conversation feature.
- Already decided: FastAPI in `apps/api`, Google sign-in with an email allowlist, frontend stays on GitHub
  Pages, backend stores Progress from the first slice. Still open: whether the backend looks words up by id,
  and whether it converts audio.
