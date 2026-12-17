"""Send text or files to Instinct over iMessage, and read its replies.

Sending drives the macOS Messages app with AppleScript, from whatever Apple ID
is signed in there. Reading replies queries ~/Library/Messages/chat.db, which
needs Full Disk Access for the app running this script (Terminal / VS Code).

Usage:
  python3 libs/python/arabic_core/imessage.py send "hello"
  python3 libs/python/arabic_core/imessage.py send-file recordings/word.m4a [--text "rate this"]
  python3 libs/python/arabic_core/imessage.py replies [--since-minutes 10]
  python3 libs/python/arabic_core/imessage.py ask "question" [--file path] [--wait 120]
"""

from __future__ import annotations

import argparse
import json
import shutil
import sqlite3
import subprocess
import sys
import time
from datetime import date, datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]  # repo root (holds .env)
STATE_FILE = ROOT / ".messenger_state.json"
CHAT_DB = Path.home() / "Library/Messages/chat.db"
# Messages can't attach files from arbitrary folders; ~/Pictures is reliably allowed.
OUTBOX = Path.home() / "Pictures/arabic-learning-outbox"

MIN_SECONDS_BETWEEN_SENDS = 5
MAX_SENDS_PER_DAY = 100
APPLE_EPOCH = datetime(2001, 1, 1, tzinfo=timezone.utc)


def load_env() -> dict[str, str]:
    env = {}
    env_file = ROOT / ".env"
    if env_file.exists():
        for line in env_file.read_text().splitlines():
            line = line.split("#", 1)[0].strip()
            if "=" in line:
                key, value = line.split("=", 1)
                env[key.strip()] = value.strip()
    return env


ENV = load_env()
RECIPIENT = ENV.get("INSTINCT_IMESSAGE", "")
ACCOUNT = ENV.get("IMESSAGE_ACCOUNT", "")


# ---------- rate limit ----------

def check_rate_limit() -> None:
    state = json.loads(STATE_FILE.read_text()) if STATE_FILE.exists() else {}
    today = date.today().isoformat()
    if state.get("day") != today:
        state = {"day": today, "count": 0, "last": 0}
    wait = MIN_SECONDS_BETWEEN_SENDS - (time.time() - state["last"])
    if wait > 0:
        time.sleep(wait)
    if state["count"] >= MAX_SENDS_PER_DAY:
        sys.exit(f"Daily limit of {MAX_SENDS_PER_DAY} messages reached.")
    state["count"] += 1
    state["last"] = time.time()
    STATE_FILE.write_text(json.dumps(state))


# ---------- sending ----------

def _as_string(value: str) -> str:
    return '"' + value.replace("\\", "\\\\").replace('"', '\\"') + '"'


def _run_applescript(action: str) -> None:
    if not RECIPIENT:
        sys.exit("Set INSTINCT_IMESSAGE in .env first.")
    if ACCOUNT:
        account = f"(1st account whose service type = iMessage and description = {_as_string(ACCOUNT)})"
    else:
        account = "(1st account whose service type = iMessage)"
    script = f"""
    tell application "Messages"
        set svc to {account}
        set target to participant {_as_string(RECIPIENT)} of svc
        {action}
    end tell
    """
    check_rate_limit()
    result = subprocess.run(["osascript", "-e", script], capture_output=True, text=True)
    if result.returncode != 0:
        sys.exit(f"Messages refused to send: {result.stderr.strip()}")


def send_text(text: str) -> None:
    _run_applescript(f"send {_as_string(text)} to target")


def send_file(path: str) -> None:
    src = Path(path).expanduser().resolve()
    if not src.is_file():
        sys.exit(f"No such file: {src}")
    OUTBOX.mkdir(parents=True, exist_ok=True)
    staged = OUTBOX / src.name
    shutil.copy2(src, staged)
    _run_applescript(f"send (POSIX file {_as_string(str(staged))}) to target")


# ---------- reading replies ----------

def _decode_attributed_body(blob: bytes | None) -> str:
    """Newer macOS keeps message text only in an NSAttributedString blob."""
    if not blob or b"NSString" not in blob:
        return ""
    data = blob.split(b"NSString", 1)[1][5:]  # skip class header bytes
    length, start = data[0], 1
    if length == 0x81:  # 2-byte little-endian length follows
        length, start = int.from_bytes(data[1:3], "little"), 3
    return data[start:start + length].decode("utf-8", errors="replace")


def _to_apple_ns(dt: datetime) -> int:
    return int((dt - APPLE_EPOCH).total_seconds() * 1e9)


def fetch_replies(since: datetime, include_mine: bool = False) -> list[dict]:
    """Instinct's messages since `since`; with include_mine, the whole thread both ways."""
    digits = "".join(c for c in RECIPIENT if c.isdigit())
    try:
        db = sqlite3.connect(f"file:{CHAT_DB}?mode=ro", uri=True)
    except sqlite3.OperationalError as e:
        sys.exit(f"Can't read {CHAT_DB} ({e}). Give your terminal/VS Code Full Disk Access.")
    rows = db.execute(
        """
        SELECT m.ROWID, m.date, m.text, m.attributedBody, m.cache_has_attachments, m.is_from_me
        FROM message m JOIN handle h ON m.handle_id = h.ROWID
        WHERE (m.is_from_me = 0 OR ?) AND m.date > ?
          AND replace(replace(replace(replace(h.id,'+',''),' ',''),'-',''),'(','') LIKE ?
        ORDER BY m.date
        """,
        (int(include_mine), _to_apple_ns(since), f"%{digits[-10:]}%"),
    ).fetchall()
    replies = []
    for rowid, ns, text, body, has_att, from_me in rows:
        attachments = []
        if has_att:
            attachments = [
                str(Path(p).expanduser()) for (p,) in db.execute(
                    """SELECT a.filename FROM attachment a
                       JOIN message_attachment_join j ON j.attachment_id = a.ROWID
                       WHERE j.message_id = ?""", (rowid,)) if p
            ]
        replies.append({
            "time": (APPLE_EPOCH.timestamp() + ns / 1e9),
            "text": text or _decode_attributed_body(body),
            "attachments": attachments,
            "from_me": bool(from_me),
        })
    db.close()
    return replies


def print_replies(replies: list[dict]) -> None:
    if not replies:
        print("(no replies)")
    for r in replies:
        stamp = datetime.fromtimestamp(r["time"]).strftime("%H:%M:%S")
        print(f"[{stamp}] {r['text']}")
        for a in r["attachments"]:
            print(f"   attachment: {a}")


def ask(text: str, file: str | None = None, wait: int = 120) -> list[dict]:
    """Send, then wait until Instinct has replied and gone quiet for a few seconds."""
    started = datetime.now(timezone.utc)
    if file:
        send_file(file)
    if text:
        send_text(text)
    deadline, last_count, quiet_since = time.time() + wait, 0, None
    while time.time() < deadline:
        time.sleep(3)
        replies = fetch_replies(started)
        if len(replies) != last_count:
            last_count, quiet_since = len(replies), time.time()
        elif replies and time.time() - quiet_since > 10:
            break
    return fetch_replies(started)


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("send"); s.add_argument("text")
    f = sub.add_parser("send-file"); f.add_argument("path"); f.add_argument("--text")
    r = sub.add_parser("replies"); r.add_argument("--since-minutes", type=float, default=10)
    a = sub.add_parser("ask"); a.add_argument("text"); a.add_argument("--file"); a.add_argument("--wait", type=int, default=120)
    args = p.parse_args()

    if args.cmd == "send":
        send_text(args.text); print("sent")
    elif args.cmd == "send-file":
        send_file(args.path)
        if args.text:
            send_text(args.text)
        print("sent")
    elif args.cmd == "replies":
        since = datetime.fromtimestamp(time.time() - args.since_minutes * 60, timezone.utc)
        print_replies(fetch_replies(since))
    elif args.cmd == "ask":
        print_replies(ask(args.text, args.file, args.wait))


if __name__ == "__main__":
    main()
