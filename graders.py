"""Who rates a recording: Instinct (iMessage, free, transcript only) or Gemini (hears the audio).

grade(word, plural, audio_path, grader="instinct" | "gemini" | "both") -> {
    "score": float | None,            # the score used for progress (Gemini's when it ran)
    "results": [{"grader", "score", "text", "error"?}, ...]
}
"""

from __future__ import annotations

import base64
import json
import subprocess
import sys
import tempfile
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "messenger"))
import imessage  # noqa: E402
import practice  # noqa: E402

GRADERS = ("instinct", "gemini", "both")
GEMINI_KEY = imessage.ENV.get("GEMINI_API_KEY", "")
GEMINI_MODEL = imessage.ENV.get("GEMINI_MODEL") or "gemini-3.8-flash"
DEFAULT_GRADER = imessage.ENV.get("DEFAULT_GRADER") or ("gemini" if GEMINI_KEY else "instinct")

GEMINI_SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "heard": {"type": "STRING", "description": "What you actually heard, in Latin letters"},
        "correct_word": {"type": "BOOLEAN", "description": "Was it the target word?"},
        "score": {"type": "INTEGER", "description": "Pronunciation score 1-10"},
        "good": {"type": "STRING", "description": "One sound that was pronounced well"},
        "fix": {"type": "STRING", "description": "The one sound to fix, and how to make it"},
    },
    "required": ["heard", "correct_word", "score", "good", "fix"],
}


# ---------- Instinct ----------

def grade_instinct(word: dict, plural: bool, audio: Path) -> dict:
    try:
        replies = imessage.ask(practice.attempt_message(word, plural), file=str(audio))
    except SystemExit as e:
        return {"grader": "instinct", "score": None, "text": "", "error": str(e)}
    text = "\n\n".join(r["text"] for r in replies if r["text"])
    return {"grader": "instinct", "score": practice.parse_score(replies),
            "text": text or "Instinct didn't answer within 2 minutes."}


# ---------- Gemini ----------

def _gemini_prompt(word: dict, plural: bool, dialect: str) -> str:
    form = word["plural"] if plural else word["singular"]
    label = "the plural of " if plural else ""
    return (
        f"You are a strict but kind pronunciation coach for {dialect}. "
        f"The learner (a Hebrew speaker) tried to say {label}'{word['hebrew']}': "
        f"{form['arabic']} ({form['latin']}, Hebrew letters: {form['hebrew_letters']}). "
        "Listen to the AUDIO itself and judge the PRONUNCIATION sound by sound: "
        "throat letters (ع ح خ غ ه), ق, emphatic letters (ص ض ط ظ), vowel length, stress. "
        "Hebrew speakers often say ח for both ح and خ, א for ع, and miss emphatics - listen for that. "
        "Do not penalize normal Levantine dialect features. "
        "Score 9-10 = sounds native, 7-8 = clear with small issues, 5-6 = understandable but a key sound is wrong, "
        "1-4 = wrong word or hard to understand. Keep 'good' and 'fix' to one short sentence each."
    )


def _to_wav(audio: Path) -> bytes:
    with tempfile.NamedTemporaryFile(suffix=".wav") as tmp:
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(audio),
                        "-ac", "1", "-ar", "16000", tmp.name], check=True)
        return Path(tmp.name).read_bytes()


def grade_gemini(word: dict, plural: bool, audio: Path, dialect: str) -> dict:
    if not GEMINI_KEY:
        return {"grader": "gemini", "score": None, "text": "",
                "error": "Set GEMINI_API_KEY in .env (free key at aistudio.google.com)"}
    body = {
        "contents": [{"parts": [
            {"text": _gemini_prompt(word, plural, dialect)},
            {"inlineData": {"mimeType": "audio/wav", "data": base64.b64encode(_to_wav(audio)).decode()}},
        ]}],
        "generationConfig": {"responseMimeType": "application/json", "responseSchema": GEMINI_SCHEMA},
    }
    req = urllib.request.Request(
        f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent",
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json", "x-goog-api-key": GEMINI_KEY},
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            data = json.loads(r.read())
        result = json.loads(data["candidates"][0]["content"]["parts"][0]["text"])
    except urllib.error.HTTPError as e:
        return {"grader": "gemini", "score": None, "text": "",
                "error": f"Gemini error {e.code}: {e.read().decode()[:300]}"}
    except Exception as e:
        return {"grader": "gemini", "score": None, "text": "", "error": f"Gemini failed: {e}"}
    text = (f"Heard: {result['heard']}" + ("" if result["correct_word"] else "  (not the target word)") +
            f"\n✓ {result['good']}\n→ {result['fix']}")
    return {"grader": "gemini", "score": float(result["score"]), "text": text}


# ---------- both ----------

def grade(word: dict, plural: bool, audio: Path, grader: str, dialect: str) -> dict:
    if grader not in GRADERS:
        grader = DEFAULT_GRADER
    jobs = []
    with ThreadPoolExecutor() as pool:
        if grader in ("gemini", "both"):
            jobs.append(pool.submit(grade_gemini, word, plural, audio, dialect))
        if grader in ("instinct", "both"):
            jobs.append(pool.submit(grade_instinct, word, plural, audio))
        results = [j.result() for j in jobs]
    # progress uses the score from whoever actually listened (Gemini first)
    score = next((r["score"] for r in results if r["score"] is not None), None)
    return {"score": score, "results": results}
