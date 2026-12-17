"""Practice a lesson's words with Instinct over iMessage.

  python3 libs/python/arabic_core/practice.py brief                 # tell Instinct once what we're doing
  python3 libs/python/arabic_core/practice.py drill                 # say words, Instinct rates them (5 words)
  python3 libs/python/arabic_core/practice.py drill --topic house --count 10 --plural
  python3 libs/python/arabic_core/practice.py converse --topic family   # start a short conversation, continue in Messages
  python3 libs/python/arabic_core/practice.py stats                 # what you know / what needs work
"""

from __future__ import annotations

import argparse
import json
import random
import re
import subprocess
import sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]  # repo root
LESSONS = ROOT / "libs/lessons"
sys.path.insert(0, str(Path(__file__).resolve().parent))
import imessage  # noqa: E402

MIC = ":0"  # ffmpeg avfoundation device; list with: ffmpeg -f avfoundation -list_devices true -i ""
BOXES = 5   # Leitner boxes: 0 = new/struggling ... 4 = known


def load_lesson(n: int) -> dict:
    return json.loads((LESSONS / f"lesson{n}/words.json").read_text())


def progress_path(n: int) -> Path:
    return LESSONS / f"lesson{n}/progress.json"


def load_progress(n: int) -> dict:
    p = progress_path(n)
    return json.loads(p.read_text()) if p.exists() else {}


def save_progress(n: int, progress: dict) -> None:
    progress_path(n).write_text(json.dumps(progress, ensure_ascii=False, indent=1))


def pick_words(words: list[dict], progress: dict, count: int) -> list[dict]:
    """Lowest box first (never tried counts as box 0), random within a box."""
    def key(w):
        p = progress.get(w["id"], {})
        return (p.get("box", 0), p.get("attempts", 0), random.random())
    return sorted(words, key=key)[:count]


def record(path: Path, seconds: float) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    print(f"  🎙  Recording {seconds:.0f}s... speak now!")
    subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "avfoundation",
         "-i", MIC, "-t", str(seconds), "-ac", "1", "-c:a", "aac", str(path)],
        check=True,
    )


def parse_score(replies: list[dict]) -> float | None:
    for r in replies:
        m = re.search(r"(\d+(?:\.\d+)?)\s*/\s*10", r["text"])
        if m:
            return float(m.group(1))
    return None


def update(progress: dict, word_id: str, score: float | None) -> None:
    p = progress.setdefault(word_id, {"box": 0, "attempts": 0, "scores": []})
    p["attempts"] += 1
    p["last"] = datetime.now().isoformat(timespec="seconds")
    if score is None:
        return
    p["scores"].append(score)
    if score >= 8:
        p["box"] = min(p["box"] + 1, BOXES - 1)
    elif score < 6:
        p["box"] = 0


def brief_message(lesson: dict) -> str:
    return (
        f"I'm practicing {lesson['dialect']} (lesson {lesson['lesson']}: family and house vocabulary). "
        "I'll send voice notes of single words, each with the word I meant to say. "
        "Please rate my PRONUNCIATION from the SOUND of the recording, not from a transcript: "
        "the throat letters (ع ح خ غ ق), emphatic letters (ص ض ط), vowel length and stress. "
        "Start your reply with 'Score: N/10', then one sound that was right and one sound to fix. "
        "If you can only see a transcript and can't hear the audio, say 'Transcript only' and give no score. "
        "Don't mark Levantine dialect features as mistakes. Keep replies short."
    )


def attempt_message(w: dict, plural: bool) -> str:
    form = w["plural"] if plural else w["singular"]
    label = "plural of " if plural else ""
    return (f"Target word: {form['latin']} ({form['arabic']}, Hebrew letters: {form['hebrew_letters']}) "
            f"= '{label}{w['hebrew']}'. Listen to the audio and rate how I PRONOUNCED it, sound by sound "
            "(not whether the transcript matches). Start with 'Score: N/10'. "
            "If you can't hear the audio itself, reply 'Transcript only' with no score.")


def converse_message(lesson: dict, topic: str) -> str:
    vocab = ", ".join(f"{w['singular']['latin']} ({w['hebrew']})" for w in lesson["words"] if w["topic"] == topic)
    return (
        f"Let's have a short practice conversation in {lesson['dialect']} about '{topic}'. "
        f"Use mostly these words I'm learning: {vocab}. "
        "Ask me one simple question at a time, write Arabic in Latin letters with a Hebrew translation, "
        "and gently correct my answers. Start now."
    )


def cmd_brief(lesson: dict) -> None:
    imessage.print_replies(imessage.ask(brief_message(lesson)))


def cmd_drill(n: int, lesson: dict, topic: str | None, count: int, plural: bool, seconds: float) -> None:
    words = [w for w in lesson["words"] if not topic or w["topic"] == topic]
    if plural:
        words = [w for w in words if w["plural"]]
    progress = load_progress(n)
    for i, w in enumerate(pick_words(words, progress, count), 1):
        form = w["plural"] if plural else w["singular"]
        label = "plural of " if plural else ""
        print(f"\n[{i}/{count}] How do you say{' (plural)' if plural else ''}: {form.get('hebrew') or w['hebrew']} ?")
        choice = input("  Enter = record from memory, s = show answer first, q = quit: ").strip().lower()
        if choice == "q":
            break
        answer = f"  → {form['hebrew_letters']}   {form['arabic']}   ({form['latin']})"
        if choice == "s":
            print(answer)
            input("  Enter = record: ")
        stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
        audio = ROOT / f"recordings/lesson{n}/{w['id']}{'-pl' if plural else ''}-{stamp}.m4a"
        record(audio, seconds)
        if choice != "s":
            print(answer)
        text =(f"Word: {form['latin']} ({form['arabic']}, Hebrew letters: {form['hebrew_letters']}) "
                f"= '{label}{w['hebrew']}'. Please rate.")
        print("  📤 Sent to Instinct, waiting for reply...")
        replies = imessage.ask(text, file=str(audio))
        imessage.print_replies(replies)
        score = parse_score(replies)
        update(progress, w["id"] + ("-pl" if plural else ""), score)
        save_progress(n, progress)
        if score is None:
            print("  (no score found in the reply; attempt saved without one)")
    print("\nDone. Run `python3 libs/python/arabic_core/practice.py stats` to see progress.")


def cmd_converse(lesson: dict, topic: str) -> None:
    imessage.print_replies(imessage.ask(converse_message(lesson, topic)))
    print("\nContinue the conversation in the Messages app (type or send voice notes).")


def cmd_stats(n: int, lesson: dict) -> None:
    progress = load_progress(n)
    names = ["new/weak", "learning", "okay", "good", "known"]
    buckets: dict[int, list[str]] = {b: [] for b in range(BOXES)}
    for w in lesson["words"]:
        buckets[progress.get(w["id"], {}).get("box", 0)].append(w["singular"]["latin"])
    for b in range(BOXES):
        print(f"{names[b]:>9} ({len(buckets[b]):2}): {', '.join(buckets[b])}")


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--lesson", type=int, default=1)
    sub = p.add_subparsers(dest="cmd", required=True)
    sub.add_parser("brief")
    d = sub.add_parser("drill")
    d.add_argument("--topic", choices=["family", "house"])
    d.add_argument("--count", type=int, default=5)
    d.add_argument("--plural", action="store_true")
    d.add_argument("--seconds", type=float, default=3)
    c = sub.add_parser("converse"); c.add_argument("--topic", choices=["family", "house"], default="family")
    sub.add_parser("stats")
    args = p.parse_args()

    lesson = load_lesson(args.lesson)
    if args.cmd == "brief":
        cmd_brief(lesson)
    elif args.cmd == "drill":
        cmd_drill(args.lesson, lesson, args.topic, args.count, args.plural, args.seconds)
    elif args.cmd == "converse":
        cmd_converse(lesson, args.topic)
    elif args.cmd == "stats":
        cmd_stats(args.lesson, lesson)


if __name__ == "__main__":
    main()
