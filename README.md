# Arabic Learning

Practice spoken (Palestinian) Arabic vocabulary from your lessons. You record yourself saying a word and check it.

This is an [Nx](https://nx.dev) monorepo with two kinds of apps:

| App | Where it runs | Who rates you |
|---|---|---|
| **Website** (`apps/web`, React) | Anywhere, on GitHub Pages | You (Gemini too, but only when run locally with `npm run dev`) |
| **Local apps** (`apps/local-server`, `apps/telegram-bot`, Python) | Only on this Mac | **Instinct** over iMessage, or Gemini |

## Website (GitHub Pages)

Live: [production](https://sternyishai.github.io/arabic-learning/) · [staging](https://sternyishai.github.io/arabic-learning/staging/) (latest `main`). The repo's **Environments** list (sidebar of the GitHub repo page) also links to each one's current deployment.

```bash
nvm use              # Node 26.13 from .nvmrc (semantic-release needs it)
npm install          # once
npm run dev          # http://localhost:5173 while you work on it
npm run build        # builds apps/web/dist
npm test             # unit tests (vitest), also run by CI
```

What it has:

| Tab | What you do there |
|---|---|
| **Practice** | See a Hebrew word, click 🎙, say it in Arabic and listen back. Show the answer and rate yourself (*Missed it / Almost / Got it*), or, when running locally with `npm run dev`, switch **Rate with** to *Gemini 🎧* and paste your own Gemini key: it stays in that browser and goes only to Google. The GitHub Pages site does not show Gemini for now (`GEMINI_ENABLED` in `apps/web/src/features/practice/gemini.ts`). |
| **Lessons** | The teacher's recordings and the full word list. |
| **Endings** (הטיות, lesson 3) | A table per noun, like the teacher's: write the noun with each ending (my, your, his…) and check it. The same forms are in **Sentences**, one by one. |
| **Progress** | Words grouped from *new* to *known*. Saved in the browser, separate from the Mac apps' progress. |

Each page has its own link, so a reload or a shared link opens the same place: `#/lesson1/practice`, `#/lesson1/words`, `#/lesson1/progress`. Practice also keeps its filters in the link, e.g. `#/lesson1/practice?topic=family&form=plural`. All routes are listed in `apps/web/src/app/router.tsx` (React Router, hash mode, because GitHub Pages can't serve a path like `/lesson1/practice` on reload).

### Publishing

`.github/workflows/ci.yml` runs the typecheck, unit tests and build on every push and pull request. Tests live next to the code as `*.test.ts` in `apps/web/src`. Both environments are served from the `gh-pages` branch:

| Environment | URL | Updated |
|---|---|---|
| Staging | https://sternyishai.github.io/arabic-learning/staging/ | On every push to `main`, if everything passed |
| Production | https://sternyishai.github.io/arabic-learning/ | By hand: **Actions → Deploy to production → Run workflow**. In **Use workflow from**, pick `main` for the latest release, or a release tag (e.g. `v1.1.0`) to roll back to it. |

Staging and production share one origin, so they share the browser's saved progress and settings.

Once, on GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, branch `gh-pages`, folder `/ (root)`.

### Commits and releases

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org): `type(optional scope): message`. A git hook (husky + commitlint) rejects any other message.

| Type | Release on main |
|---|---|
| `fix:`, `perf:` | patch: 1.0.0 → 1.0.1 |
| `feat:` | minor: 1.0.0 → 1.1.0 |
| `feat!:` or a `BREAKING CHANGE:` footer | major: 1.0.0 → 2.0.0 |
| `chore:`, `docs:`, `refactor:`, `test:`, `ci:`, `build:`, `style:` | none |

After the tests pass on a push to `main`, CI runs semantic-release (`.releaserc.json`). It tags `vX.Y.Z`, creates a GitHub Release with the notes, and commits the new version and `CHANGELOG.md` back as `chore(release): X.Y.Z`. Don't edit the version by hand.

## Local apps (Mac only, with Instinct)

You can practice from a **web page** on your Mac or from a **Telegram bot** on your phone, and **Instinct** (an AI assistant reached over iMessage) rates your pronunciation.

```
you (browser or Telegram) → this Mac → iMessage → Instinct → score + tip → back to you
```

### What you need

- A Mac with the **Messages** app signed in to your Apple ID
- An Instinct account linked to that Apple ID
- `python3` and `ffmpeg` (`brew install ffmpeg`)
- macOS permissions for **Visual Studio Code** (or Terminal), in System Settings → Privacy & Security:
  - **Automation → Messages** (lets it send iMessages), which macOS asks for on the first send
  - **Full Disk Access** (lets it read Instinct's replies from `~/Library/Messages/chat.db`). Restart VS Code after turning it on.
  - **Microphone** (only for recording in the terminal; the browser asks for its own permission)

### Setup (once)

```bash
cp .env.example .env
```

Fill in `.env`:

| Setting | What it is |
|---|---|
| `INSTINCT_IMESSAGE` | Instinct's number, e.g. `+16505465990` |
| `TELEGRAM_BOT_TOKEN` | Only for the Telegram bot: from @BotFather |
| `TELEGRAM_ALLOWED_USER_ID` | Only for the Telegram bot: your Telegram id (the bot tells you on `/start`) |
| `GEMINI_API_KEY` | Only for Gemini ratings: from https://aistudio.google.com/apikey |

`.env` holds secrets and is never committed to git.

### Option 1: Web page (on this Mac)

```bash
npx nx serve local-server      # or: python3 apps/local-server/server.py
```

Then open **http://localhost:8765**. Stop it with `Ctrl+C`.

| Tab | What you do there |
|---|---|
| **Practice** | Pick a topic (All / Family / House) and Singular / Plural. You see a Hebrew word: click 🎙, say it in Arabic, listen back, click **Send to Instinct**. You get the answer, a score and a tip. |
| **Lessons** | Listen to the teacher's recordings, and see the full word list (Hebrew letters, Arabic script, Latin). |
| **Chat with Instinct** | Your iMessage thread with Instinct, updated live. Type to it, click **Explain the rules to Instinct** (do this once first), or start a conversation about family or house. |
| **Progress** | All words grouped from *new* to *known*. |

### Option 2: Telegram bot (from your phone)

1. In Telegram, message **@BotFather** and send `/newbot`. Put the token in `.env` as `TELEGRAM_BOT_TOKEN`.
2. Start the bot (`caffeinate` keeps the Mac awake):
   ```bash
   npx nx serve telegram-bot   # or: caffeinate -i python3 apps/telegram-bot/bot.py
   ```
3. Message your bot `/start`. It replies with your Telegram id. Put it in `.env` as `TELEGRAM_ALLOWED_USER_ID`, then stop the bot (`Ctrl+C`) and start it again.

| Command | What it does |
|---|---|
| `/word` or `/word house` | Shows a Hebrew word; reply with a voice note and you get Instinct's score |
| `/plural` | Same, for a plural form |
| `/answer` | Shows the answer for the current word |
| `/stats` | Your progress |
| `/converse family` | Starts a conversation with Instinct |
| `/brief` | Explains the rules to Instinct (do once) |
| any text or voice note | Forwarded to Instinct; its reply comes back |

The bot only works while this Mac is on, awake and signed in to Messages.

You can run the web page and the bot at the same time. They share the same words and progress.

### How scoring works: choose who rates

On the Practice tab, use the **Rate with** switch. In Telegram, send `/grader gemini`, `/grader instinct` or `/grader both`.

| Grader | Hears the sound? | Cost | Good for |
|---|---|---|---|
| **Gemini 🎧** | Yes: judges ح/خ, ع, emphatics, vowel length | About $0.002 a rating (free tier available) | Pronunciation |
| **Instinct** | No: gets a transcript of your voice note | Free | Did you say the right word; conversation |
| **Both** | | | Comparing the two |

For Gemini, get a key at https://aistudio.google.com/apikey and put it in `.env` as `GEMINI_API_KEY`. Then restart the web page / bot. `DEFAULT_GRADER` in `.env` sets the starting choice.

Each grader is told the target word (Arabic script, Latin, Hebrew letters and meaning) and the dialect. Gemini answers with what it heard, a score from 1 to 10, one sound you got right and one to fix. Scores of 8 or more move a word toward *known*, and scores under 6 send it back to *new*, so it comes up again sooner. With **Both**, progress uses Gemini's score.

## Project layout

```
apps/
  web/                     React website for GitHub Pages (no Instinct)
    src/app/                 router (every URL) and the header layout
    src/lessons/             lesson catalog and the /:lessonId route that loads one
    src/features/            one folder per page: practice/, sentences/, endings/, words/, progress/
    src/shared/              used by several pages: i18n, saved progress, Seg
  local-server/            Mac web page with Instinct (server.py + index.html)
  telegram-bot/            Telegram bot with Instinct
libs/
  lesson-types/            the shape every lesson has (TypeScript)
  lessons/lesson1/         one lesson = one module:
    words.json               the words (singular, plural, Arabic script, Latin)
    teacher/                 the teacher's recordings (.opus)
    audio/                   the same recordings as .m4a for the website
    progress.json            your scores from the Mac apps
    meta.ts                  id, number and title: what the lesson picker needs
    index.ts                 the full lesson, loaded only when it is opened
  python/arabic_core/      shared Python: practice.py, graders.py, imessage.py
recordings/                your own recordings from the Mac apps (not in git)
```

Useful Nx commands:

```bash
npx nx show projects         # every project
npx nx graph                 # how they depend on each other
npx nx run-many -t check     # compile-check the Python projects
npx nx stats arabic-core     # your progress, in the terminal
```

## Notes

- In `words.json`, the Hebrew-letter forms come from the teacher's files. The **Arabic script and Latin spellings were added by Claude, so check them with your teacher.**
- To protect your Apple account, the app sends at most 1 message every 5 seconds and 100 a day, and only to Instinct.
- Adding a new lesson: copy `libs/lessons/lesson1` to `libs/lessons/lesson2`, change its `words.json`, recordings, `meta.ts` and `package.json` name, add `"@arabic/lesson2": "*"` to `apps/web/package.json`, list it in `apps/web/src/lessons/catalog.ts`, and run `npm install`. Each lesson is a separate download, fetched when it is opened. The website shows a lesson picker once there are two. The Mac apps still use lesson 1 only.
