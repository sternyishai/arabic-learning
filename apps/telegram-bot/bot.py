"""Telegram bot that bridges you (on your phone) to Instinct (over iMessage on this Mac).

  python3 apps/telegram-bot/bot.py

Needs in .env:
  TELEGRAM_BOT_TOKEN        from @BotFather
  TELEGRAM_ALLOWED_USER_ID  your numeric Telegram id (send /start to the bot to see it)

In the chat with the bot:
  /word            practice a word: the bot shows Hebrew, you answer with a voice note
  /word house      only house words      /plural  practice a plural
  /answer          show the answer for the current word
  /stats           your progress
  /grader gemini   who rates: gemini (hears audio), instinct, or both
  /converse family start a conversation with Instinct
  any text         forwarded to Instinct, its reply comes back here
  any voice note   if a word is active, rated as that word; otherwise forwarded as is
"""

from __future__ import annotations

import json
import subprocess
import sys
import time
import urllib.parse
import urllib.request
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]  # repo root
sys.path.insert(0, str(ROOT / "libs/python/arabic_core"))
import imessage  # noqa: E402
import practice  # noqa: E402
import graders  # noqa: E402

TOKEN = imessage.ENV.get("TELEGRAM_BOT_TOKEN", "")
ALLOWED = imessage.ENV.get("TELEGRAM_ALLOWED_USER_ID", "")
API = f"https://api.telegram.org/bot{TOKEN}"
LESSON = 1

current: dict = {}  # chat_id -> {"word": ..., "plural": bool}
grader_choice: dict = {}  # chat_id -> "instinct" | "gemini" | "both"


def tg(method: str, **params) -> dict:
    data = urllib.parse.urlencode(params).encode()
    with urllib.request.urlopen(f"{API}/{method}", data=data, timeout=70) as r:
        return json.loads(r.read())


def say(chat_id: int, text: str) -> None:
    for i in range(0, len(text), 4000):  # Telegram message limit is 4096
        tg("sendMessage", chat_id=chat_id, text=text[i:i + 4000])


def download_voice(file_id: str, dest: Path) -> None:
    path = tg("getFile", file_id=file_id)["result"]["file_path"]
    with urllib.request.urlopen(f"https://api.telegram.org/file/bot{TOKEN}/{path}", timeout=60) as r:
        dest.write_bytes(r.read())


def form(entry: dict) -> dict:
    return entry["word"]["plural"] if entry["plural"] else entry["word"]["singular"]


def relay(chat_id: int, text: str, file: str | None = None) -> list[dict]:
    tg("sendChatAction", chat_id=chat_id, action="typing")
    try:
        replies = imessage.ask(text, file=file)
    except SystemExit as e:
        say(chat_id, f"⚠️ {e}")
        return []
    if replies:
        say(chat_id, "\n\n".join(r["text"] for r in replies if r["text"]) or "(Instinct sent an attachment)")
    else:
        say(chat_id, "Instinct didn't answer within 2 minutes. Check Messages on the Mac.")
    return replies


def cmd_word(chat_id: int, args: list[str], plural: bool) -> None:
    lesson = practice.load_lesson(LESSON)
    topic = args[0] if args and args[0] in ("family", "house") else None
    words = [w for w in lesson["words"] if (not topic or w["topic"] == topic) and (w["plural"] or not plural)]
    progress = practice.load_progress(LESSON)
    if plural:
        progress = {k[:-3]: v for k, v in progress.items() if k.endswith("-pl")}
    word = practice.pick_words(words, progress, 1)[0]
    current[chat_id] = {"word": word, "plural": plural}
    shown = (plural and word["plural"].get("hebrew")) or word["hebrew"]
    say(chat_id, f"How do you say{' (plural)' if plural else ''} « {shown} » ?\n\nSend a voice note 🎙  (/answer to peek)")


def handle_voice(chat_id: int, msg: dict) -> None:
    voice = msg.get("voice") or msg.get("audio")
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    out = ROOT / f"recordings/lesson{LESSON}"
    out.mkdir(parents=True, exist_ok=True)
    entry = current.pop(chat_id, None)
    name = f"{entry['word']['id']}{'-pl' if entry['plural'] else ''}" if entry else "telegram"
    raw, audio = out / f"{name}-{stamp}.oga", out / f"{name}-{stamp}.m4a"
    download_voice(voice["file_id"], raw)
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(raw),
                    "-ac", "1", "-c:a", "aac", str(audio)], check=True)
    raw.unlink()

    if not entry:  # free voice note: forward with the caption (if any)
        relay(chat_id, msg.get("caption") or "(voice note)", file=str(audio))
        return

    f = form(entry)
    grader = grader_choice.get(chat_id, graders.DEFAULT_GRADER)
    say(chat_id, f"Answer: {f['hebrew_letters']}  {f['arabic']}  ({f['latin']})\nRating with {grader}, waiting…")
    tg("sendChatAction", chat_id=chat_id, action="typing")
    result = graders.grade(entry["word"], entry["plural"], audio, grader, practice.load_lesson(LESSON)["dialect"])
    for r in result["results"]:
        head = "🎧 Gemini" if r["grader"] == "gemini" else "💬 Instinct"
        if r.get("error"):
            say(chat_id, f"{head}: ⚠️ {r['error']}")
        else:
            say(chat_id, f"{head}: {r['score']:g}/10\n{r['text']}" if r["score"] is not None else f"{head}:\n{r['text']}")
    score = result["score"]
    progress = practice.load_progress(LESSON)
    key = entry["word"]["id"] + ("-pl" if entry["plural"] else "")
    practice.update(progress, key, score)
    practice.save_progress(LESSON, progress)
    say(chat_id, (f"Saved: {score}/10. " if score is not None else "Saved (no score found). ") + "/word for the next one")


def cmd_stats(chat_id: int) -> None:
    lesson, progress = practice.load_lesson(LESSON), practice.load_progress(LESSON)
    names = ["New/weak", "Learning", "Okay", "Good", "Known"]
    boxes = {i: [] for i in range(5)}
    for w in lesson["words"]:
        boxes[progress.get(w["id"], {}).get("box", 0)].append(w["singular"]["latin"])
    say(chat_id, "\n".join(f"{names[i]} ({len(b)}): {', '.join(b)}" for i, b in boxes.items() if b))


def handle(msg: dict) -> None:
    chat_id, user_id = msg["chat"]["id"], str(msg["from"]["id"])
    text = (msg.get("text") or "").strip()
    if user_id != ALLOWED:
        say(chat_id, f"Your Telegram id is {user_id}. Put it in .env as TELEGRAM_ALLOWED_USER_ID and restart the bot.")
        print(f"Ignored message from user {user_id}")
        return
    if msg.get("voice") or msg.get("audio"):
        return handle_voice(chat_id, msg)
    if not text:
        return
    cmd, *args = text.split()
    cmd = cmd.split("@")[0].lower()
    if cmd in ("/start", "/help"):
        say(chat_id, __doc__.split("In the chat with the bot:")[1])
    elif cmd == "/word":
        cmd_word(chat_id, args, plural=False)
    elif cmd == "/plural":
        cmd_word(chat_id, args, plural=True)
    elif cmd == "/answer":
        entry = current.get(chat_id)
        say(chat_id, "No active word. Send /word" if not entry else
            f"{form(entry)['hebrew_letters']}  {form(entry)['arabic']}  ({form(entry)['latin']})")
    elif cmd == "/grader":
        if args and args[0] in graders.GRADERS:
            grader_choice[chat_id] = args[0]
            say(chat_id, f"Ratings now by: {args[0]}")
        else:
            say(chat_id, f"Now: {grader_choice.get(chat_id, graders.DEFAULT_GRADER)}. Use /grader gemini, /grader instinct or /grader both")
    elif cmd == "/stats":
        cmd_stats(chat_id)
    elif cmd == "/converse":
        topic = args[0] if args and args[0] in ("family", "house") else "family"
        relay(chat_id, practice.converse_message(practice.load_lesson(LESSON), topic))
    elif cmd == "/brief":
        relay(chat_id, practice.brief_message(practice.load_lesson(LESSON)))
    else:
        relay(chat_id, text)


def main() -> None:
    if not TOKEN:
        sys.exit("Set TELEGRAM_BOT_TOKEN in .env (get one from @BotFather).")
    me = tg("getMe")["result"]
    print(f"Bot @{me['username']} running. Keep this Mac awake. Ctrl+C to stop.")
    offset = 0
    while True:
        try:
            updates = tg("getUpdates", offset=offset, timeout=50)["result"]
        except Exception as e:
            print("network error, retrying:", e)
            time.sleep(5)
            continue
        for u in updates:
            offset = u["update_id"] + 1
            if "message" in u:
                try:
                    handle(u["message"])
                except Exception as e:
                    print("error:", e)
                    try:
                        say(u["message"]["chat"]["id"], f"⚠️ Error: {e}")
                    except Exception:
                        pass


if __name__ == "__main__":
    main()
