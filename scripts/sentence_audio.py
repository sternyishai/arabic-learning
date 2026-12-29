#!/usr/bin/env python3
"""Makes a clip of every sentence answer with the Mac's Arabic voice (Majed).

    python3 scripts/sentence_audio.py libs/lessons/lesson2            # only missing clips
    python3 scripts/sentence_audio.py libs/lessons/lesson2 --force    # all of them again
    python3 scripts/sentence_audio.py libs/lessons/lesson2 sheet-10   # just these sentences
    python3 scripts/sentence_audio.py libs/lessons/lesson3 --words    # its words too, not only sentences

Reads <lesson>/sentences.json and writes <lesson>/audio/sentences/<id>.mp3 for the first
answer, <id>-2.mp3 for the second, and so on (the names index.ts looks for). Majed reads the
answer's Arabic script, so the harakat in it steer the pronunciation. It is a computer voice
speaking close to standard Arabic: a stand-in until a teacher recording replaces the file.
A lesson with endings.json (lesson 3) also gets a clip of every noun form, as <noun>-<person>.mp3.
--words fills audio/words/ for words that have no clip: only for a lesson the
teacher did not record. Needs macOS (`say`) and ffmpeg.
"""
import json
import re
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

VOICE = "Majed"
RATE = "140"  # words per minute: a bit slower than the default, for learning
WORKERS = 4  # clips made at the same time


def spoken(arabic: str) -> str:
    """The text for the voice: "his" (ـُه) is said -o in spoken Arabic, but Majed reads -uh"""
    arabic = re.sub(r"\s*·\s*[٠-٩]+$", "", arabic)  # "تَلاتة · ٣": the numeral is only for the eyes
    return arabic[:-2] + "و" if arabic.endswith("\u064f\u0647") else arabic


def make_clip(text: str, mp3: Path) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        aiff = Path(tmp) / "clip.aiff"
        subprocess.run(["say", "-v", VOICE, "-r", RATE, "-o", str(aiff), text], check=True)
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(aiff),
                        "-ac", "1", "-ar", "22050", "-b:a", "48k", str(mp3)], check=True)


def load(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}


def main() -> None:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    force = "--force" in sys.argv
    if not args:
        sys.exit(__doc__)
    lesson = Path(args[0])
    only = set(args[1:])
    items = [(s["id"], s["answers"], "sentences") for s in load(lesson / "sentences.json").get("sentences", [])]
    items += [(f"{n['id']}-{person}", forms, "sentences")
              for n in load(lesson / "endings.json").get("nouns", []) for person, forms in n["forms"].items()]
    if "--words" in sys.argv:
        for w in load(lesson / "words.json").get("words", []):
            for form, name in ((w["singular"], w["id"]), (w["plural"], f"{w['id']}-pl")):
                if form:
                    items.append((name, [form, *form.get("also", [])], "words"))
    jobs, skipped = [], 0
    for item_id, answers, folder in items:
        if only and item_id not in only:
            continue
        out = lesson / "audio" / folder
        out.mkdir(parents=True, exist_ok=True)
        for i, answer in enumerate(answers):
            mp3 = out / f"{item_id}{'' if i == 0 else f'-{i + 1}'}.mp3"
            # a word clip may be the teacher's own, so --force never replaces one
            if mp3.exists() and (folder == "words" or (not force and not only)):
                skipped += 1
            else:
                jobs.append((spoken(answer["arabic"]), mp3))
    with ThreadPoolExecutor(WORKERS) as pool:
        list(pool.map(lambda job: make_clip(*job), jobs))  # list() raises the first error
    print(f"made {len(jobs)} clips, kept {skipped} that were already there, in {lesson / 'audio'}")


if __name__ == "__main__":
    main()
