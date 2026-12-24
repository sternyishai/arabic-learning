#!/usr/bin/env python3
"""Makes a clip of every sentence answer with the Mac's Arabic voice (Majed).

    python3 scripts/sentence_audio.py libs/lessons/lesson2            # only missing clips
    python3 scripts/sentence_audio.py libs/lessons/lesson2 --force    # all of them again
    python3 scripts/sentence_audio.py libs/lessons/lesson2 sheet-10   # just these sentences

Reads <lesson>/sentences.json and writes <lesson>/audio/sentences/<id>.mp3 for the first
answer, <id>-2.mp3 for the second, and so on (the names index.ts looks for). Majed reads the
answer's Arabic script, so the harakat in it steer the pronunciation. It is a computer voice
speaking close to standard Arabic: a stand-in until a teacher recording replaces the file.
Needs macOS (`say`) and ffmpeg.
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

VOICE = "Majed"
RATE = "140"  # words per minute: a bit slower than the default, for learning


def main() -> None:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    force = "--force" in sys.argv
    if not args:
        sys.exit(__doc__)
    lesson = Path(args[0])
    only = set(args[1:])
    data = json.loads((lesson / "sentences.json").read_text(encoding="utf-8"))
    out = lesson / "audio" / "sentences"
    out.mkdir(parents=True, exist_ok=True)
    made = skipped = 0
    with tempfile.TemporaryDirectory() as tmp:
        aiff = Path(tmp) / "clip.aiff"
        for s in data["sentences"]:
            if only and s["id"] not in only:
                continue
            for i, answer in enumerate(s["answers"]):
                mp3 = out / f"{s['id']}{'' if i == 0 else f'-{i + 1}'}.mp3"
                if mp3.exists() and not force and not only:
                    skipped += 1
                    continue
                subprocess.run(["say", "-v", VOICE, "-r", RATE, "-o", str(aiff), answer["arabic"]], check=True)
                subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(aiff),
                                "-ac", "1", "-ar", "22050", "-b:a", "48k", str(mp3)], check=True)
                made += 1
    print(f"made {made} clips, kept {skipped} that were already there, in {out}")


if __name__ == "__main__":
    main()
