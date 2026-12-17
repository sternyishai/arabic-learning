"""Local web UI for practicing with Instinct.

  python3 apps/local-server/server.py       then open http://localhost:8765
"""

from __future__ import annotations

import json
import subprocess
import sys
import threading
import urllib.parse
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parents[2]  # repo root
sys.path.insert(0, str(ROOT / "libs/python/arabic_core"))
import imessage  # noqa: E402
import practice  # noqa: E402
import graders  # noqa: E402

PORT = 8765
LESSON = 1
SEND_LOCK = threading.Lock()  # one conversation with Instinct at a time


AUDIO_EXT = {".opus", ".mp3", ".m4a", ".wav", ".ogg", ".aac"}


def list_recordings():
    """Teacher recordings per lesson (libs/lessons/<lesson>/teacher/), with a readable title."""
    lessons = []
    for folder in sorted(p for p in practice.LESSONS.iterdir() if (p / "teacher").is_dir()):
        files = sorted(f for f in (folder / "teacher").iterdir() if f.suffix.lower() in AUDIO_EXT)
        lessons.append({"lesson": folder.name, "recordings": [
            {"title": f.stem.replace("-", " "), "url": "/media/" + urllib.parse.quote(f"{folder.name}/{f.name}")}
            for f in files]})
    return {"lessons": lessons}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):  # quieter console
        pass

    # ---------- helpers ----------
    def _json(self, data, status=200):
        body = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _body(self) -> bytes:
        return self.rfile.read(int(self.headers.get("Content-Length", 0)))

    def _query(self) -> dict:
        return {k: v[0] for k, v in parse_qs(urlparse(self.path).query).items()}

    def _safe(self, fn):
        try:
            self._json(fn())
        except SystemExit as e:  # imessage.py exits with a readable message on failure
            self._json({"error": str(e)}, 500)
        except Exception as e:
            self._json({"error": f"{type(e).__name__}: {e}"}, 500)

    # ---------- routes ----------
    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/":
            body = (Path(__file__).resolve().parent / "index.html").read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            self.wfile.write(body)
        elif path == "/api/lesson":
            self._safe(lambda: {"lesson": practice.load_lesson(LESSON),
                                "progress": practice.load_progress(LESSON)})
        elif path == "/api/next":
            self._safe(self.next_word)
        elif path == "/api/config":
            self._safe(lambda: {"default_grader": graders.DEFAULT_GRADER, "gemini_ready": bool(graders.GEMINI_KEY),
                                "gemini_model": graders.GEMINI_MODEL})
        elif path == "/api/recordings":
            self._safe(list_recordings)
        elif path.startswith("/media/"):
            self.serve_media(path[len("/media/"):])
        elif path == "/api/thread":
            q = self._query()
            since = datetime.now(timezone.utc) - timedelta(minutes=float(q.get("minutes", 180)))
            self._safe(lambda: {"messages": imessage.fetch_replies(since, include_mine=True)})
        else:
            self.send_error(404)

    def do_POST(self):
        path = urlparse(self.path).path
        if path == "/api/attempt":
            self._safe(self.attempt)
        elif path == "/api/send":
            self._safe(self.send_text)
        elif path == "/api/brief":
            self._safe(lambda: self.send_and_wait(practice.brief_message(practice.load_lesson(LESSON))))
        elif path == "/api/converse":
            topic = self._query().get("topic", "family")
            self._safe(lambda: self.send_and_wait(practice.converse_message(practice.load_lesson(LESSON), topic)))
        else:
            self.send_error(404)

    def serve_media(self, rel: str):
        """Serve a teacher recording as m4a (converted once, cached), with Range support for seeking."""
        rel = urllib.parse.unquote(rel)
        lesson, _, name = rel.partition("/")
        src = (practice.LESSONS / lesson / "teacher" / name).resolve()
        if not src.is_file() or practice.LESSONS.resolve() not in src.parents:
            return self.send_error(404)
        cached = ROOT / ".cache/audio" / Path(rel).with_suffix(".m4a")
        if not cached.exists() or cached.stat().st_mtime < src.stat().st_mtime:
            cached.parent.mkdir(parents=True, exist_ok=True)
            subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(src),
                            "-c:a", "aac", "-b:a", "96k", str(cached)], check=True)
        data = cached.read_bytes()
        start, end = 0, len(data) - 1
        rng = self.headers.get("Range")
        if rng and rng.startswith("bytes="):
            a, _, b = rng[6:].partition("-")
            start, end = int(a or 0), int(b) if b else end
            self.send_response(206)
            self.send_header("Content-Range", f"bytes {start}-{end}/{len(data)}")
        else:
            self.send_response(200)
        self.send_header("Content-Type", "audio/mp4")
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(end - start + 1))
        self.end_headers()
        self.wfile.write(data[start:end + 1])

    # ---------- actions ----------
    def next_word(self):
        q = self._query()
        topic, plural = q.get("topic") or None, q.get("plural") == "1"
        skip = q.get("skip", "")
        lesson = practice.load_lesson(LESSON)
        words = [w for w in lesson["words"] if (not topic or w["topic"] == topic) and (w["plural"] or not plural)]
        words = [w for w in words if w["id"] != skip] or words
        progress = practice.load_progress(LESSON)
        if plural:  # plural attempts are tracked under "<id>-pl"
            progress = {k[:-3]: v for k, v in progress.items() if k.endswith("-pl")}
        return {"word": practice.pick_words(words, progress, 1)[0]}

    def attempt(self):
        q = self._query()
        word_id, plural = q["id"], q.get("plural") == "1"
        lesson = practice.load_lesson(LESSON)
        w = next(w for w in lesson["words"] if w["id"] == word_id)

        stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
        out_dir = ROOT / f"recordings/lesson{LESSON}"
        out_dir.mkdir(parents=True, exist_ok=True)
        base = out_dir / f"{word_id}{'-pl' if plural else ''}-{stamp}"
        raw = base.with_suffix(".upload")
        raw.write_bytes(self._body())
        audio = base.with_suffix(".m4a")  # browsers record webm/mp4; send iMessage-friendly m4a
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(raw),
                        "-ac", "1", "-c:a", "aac", str(audio)], check=True)
        raw.unlink()

        grader = q.get("grader", graders.DEFAULT_GRADER)
        if grader in ("instinct", "both"):
            with SEND_LOCK:
                result = graders.grade(w, plural, audio, grader, lesson["dialect"])
        else:
            result = graders.grade(w, plural, audio, grader, lesson["dialect"])
        progress = practice.load_progress(LESSON)
        key = word_id + ("-pl" if plural else "")
        practice.update(progress, key, result["score"])
        practice.save_progress(LESSON, progress)
        return {**result, "progress": progress[key]}

    def send_text(self):
        text = json.loads(self._body())["text"].strip()
        if not text:
            return {"replies": []}
        return self.send_and_wait(text)

    def send_and_wait(self, text: str):
        with SEND_LOCK:
            return {"replies": imessage.ask(text)}


if __name__ == "__main__":
    print(f"Arabic practice UI → http://localhost:{PORT}")
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
