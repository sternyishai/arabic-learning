// Hands-free practice (for the road): say the Hebrew, wait, play the Arabic answer
// (singular, then plural), and move on by itself. These helpers are the async steps;
// each takes an AbortSignal so stopping or leaving the page cuts the sequence at once.

const DELAY_KEY = "handsFreeDelay";
export const DEFAULT_DELAY = 2;

export function loadDelay(): number {
  const n = Number(localStorage.getItem(DELAY_KEY));
  return n >= 1 && n <= 60 ? n : DEFAULT_DELAY;
}

export function saveDelay(n: number): void {
  localStorage.setItem(DELAY_KEY, String(n));
}

// Build-up: practice a few words at a time, starting with BUILD_START and adding
// BUILD_STEP more whenever the learner asks after a round
const BUILD_KEY = "handsFreeBuildUp";
export const BUILD_START = 4;
export const BUILD_STEP = 3;

export const loadBuildUp = (): boolean => localStorage.getItem(BUILD_KEY) === "1";

export function saveBuildUp(on: boolean): void {
  localStorage.setItem(BUILD_KEY, on ? "1" : "0");
}

/** Rejects with an AbortError once the signal fires, so `await` chains stop */
function aborted(signal: AbortSignal): Promise<never> {
  return new Promise((_, reject) => {
    const fail = () => reject(new DOMException("Aborted", "AbortError"));
    if (signal.aborted) fail(); else signal.addEventListener("abort", fail, { once: true });
  });
}

export function sleep(ms: number, signal: AbortSignal): Promise<void> {
  let id: ReturnType<typeof setTimeout>;
  return Promise.race([
    new Promise<void>((resolve) => { id = setTimeout(resolve, ms); }),
    aborted(signal),
  ]).finally(() => clearTimeout(id));
}

// One shared element: mobile browsers allow play() without a tap only on an element
// that was already played from a tap, so unlock() runs it once from the Start button.
const player = typeof Audio !== "undefined" ? new Audio() : null;

/** Call from a click handler, before the first clip or speech, so later ones may play */
export function unlockAudio(): void {
  if (player) {
    player.src = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";
    player.play().catch(() => {});
  }
  if ("speechSynthesis" in window) speechSynthesis.speak(new SpeechSynthesisUtterance(""));
}

// Which call uses the player / the speech now. A step that was cut cleans up a moment later,
// when the next step may already be playing, and must not silence it.
let clipTurn = 0;
let speechTurn = 0;

/** Play a clip to its end. A clip that fails to load is skipped rather than stopping the run. */
export function playClip(url: string, signal: AbortSignal): Promise<void> {
  if (!player) return Promise.resolve();
  const p = player;
  const mine = ++clipTurn;
  const done = new Promise<void>((resolve) => {
    p.onended = () => resolve();
    p.onerror = () => resolve();
    p.src = url;
    p.play().catch(() => resolve());
  });
  return Promise.race([done, aborted(signal)]).finally(() => {
    if (mine !== clipTurn) return;
    p.onended = p.onerror = null;
    if (signal.aborted) p.pause();
  });
}

function hebrewVoice(): SpeechSynthesisVoice | undefined {
  return speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith("he"));
}

/** Read Hebrew text aloud with the device's speech synthesis, for at most `timeout` ms */
export function speakHebrew(text: string, signal: AbortSignal, timeout = 5000): Promise<void> {
  if (!("speechSynthesis" in window)) return Promise.resolve();
  const mine = ++speechTurn;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "he-IL";
  u.rate = 0.9;
  const voice = hebrewVoice();
  if (voice) u.voice = voice;
  const done = new Promise<void>((resolve) => {
    u.onend = () => resolve();
    u.onerror = () => resolve();
  });
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
  // some browsers never fire onend: give up after a generous time (the default fits one word)
  return Promise.race([done, sleep(timeout, signal), aborted(signal)]).finally(() => {
    if (signal.aborted && mine === speechTurn) speechSynthesis.cancel();
  });
}

/** The teacher's Hebrew clip if the lesson has one, else speech synthesis */
export function sayHebrew(text: string, clip: string | undefined, signal: AbortSignal): Promise<void> {
  return clip ? playClip(clip, signal) : speakHebrew(text, signal);
}

/**
 * Keep the screen on while hands-free runs, until `signal` aborts. No-op where unsupported.
 *
 * The phone drops a wake lock every time the page is hidden (another app, a notification,
 * the lock button), so it is asked for again each time the page comes back on screen.
 */
export function keepScreenOn(signal: AbortSignal): void {
  if (signal.aborted || !navigator.wakeLock) return;
  let lock: WakeLockSentinel | null = null;
  let asking = false;   // one request at a time, so a quick hide-and-show can't take two locks

  const acquire = async () => {
    if (asking || signal.aborted || document.visibilityState !== "visible" || (lock && !lock.released)) return;
    asking = true;
    try {
      const l = await navigator.wakeLock.request("screen");
      if (signal.aborted) l.release(); else lock = l;
    } catch {
      // denied (battery saver): the run works without it
    } finally {
      asking = false;
    }
  };

  const onVisible = () => { if (document.visibilityState === "visible") acquire(); };
  document.addEventListener("visibilitychange", onVisible);
  acquire();

  signal.addEventListener("abort", () => {
    document.removeEventListener("visibilitychange", onVisible);
    lock?.release().catch(() => {});
  }, { once: true });
}

export const isAbort = (e: unknown) => e instanceof DOMException && e.name === "AbortError";
