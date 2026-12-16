# Arabic Learning

Practice spoken (Palestinian) Arabic vocabulary from your lessons. You record yourself saying a word, and **Instinct** (an AI assistant reached over iMessage) rates your pronunciation. You can practice from a **web page** on your Mac or from a **Telegram bot** on your phone.

```
you (browser or Telegram) → this Mac → iMessage → Instinct → score + tip → back to you
```

## What you need

- A Mac with the **Messages** app signed in to your Apple ID
- An Instinct account linked to that Apple ID
- `python3` and `ffmpeg` (`brew install ffmpeg`)
- macOS permissions for **Visual Studio Code** (or Terminal), in System Settings → Privacy & Security:
  - **Automation → Messages** (lets it send iMessages), which macOS asks for on the first send
  - **Full Disk Access** (lets it read Instinct's replies from `~/Library/Messages/chat.db`). Restart VS Code after turning it on.
  - **Microphone** (only for recording in the terminal; the browser asks for its own permission)

## Setup (once)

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

## Option 1: Web page (on this Mac)

```bash
python3 app/server.py
```

Then open **http://localhost:8765**. Stop it with `Ctrl+C`.

| Tab | What you do there |
|---|---|
| **Practice** | Pick a topic (All / Family / House) and Singular / Plural. You see a Hebrew word: click 🎙, say it in Arabic, listen back, click **Send to Instinct**. You get the answer, a score and a tip. |
| **Lessons** | Listen to the teacher's recordings, and see the full word list (Hebrew letters, Arabic script, Latin). |
| **Chat with Instinct** | Your iMessage thread with Instinct, updated live. Type to it, click **Explain the rules to Instinct** (do this once first), or start a conversation about family or house. |
| **Progress** | All words grouped from *new* to *known*. |

## Option 2: Telegram bot (from your phone)

1. In Telegram, message **@BotFather** and send `/newbot`. Put the token in `.env` as `TELEGRAM_BOT_TOKEN`.
2. Start the bot (`caffeinate` keeps the Mac awake):
   ```bash
   caffeinate -i python3 telegram_bot/bot.py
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

## How scoring works: choose who rates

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
assets/lesson1/          the teacher's files (Word lists, recordings, slides)
lessons/lesson1/
  words.json             the lesson's words (singular, plural, Arabic script, Latin)
  progress.json          your scores (created when you practice)
app/                     web page (server.py + index.html)
telegram_bot/bot.py      Telegram bot
messenger/imessage.py    sends to / reads from Instinct over iMessage
practice.py              shared practice logic (also a terminal version: python3 practice.py --help)
recordings/              your own recordings (not in git)
```

## Notes

- In `words.json`, the Hebrew-letter forms come from the teacher's files. The **Arabic script and Latin spellings were added by Claude, so check them with your teacher.**
- To protect your Apple account, the app sends at most 1 message every 5 seconds and 100 a day, and only to Instinct.
- Adding a new lesson: put the files in `assets/lesson2/` (the recordings show up in the Lessons tab right away). Practice currently uses lesson 1 only. Ask Claude Code to create `lessons/lesson2/words.json` from the Word file and add a lesson picker.
