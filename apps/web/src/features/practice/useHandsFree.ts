import { useEffect, useRef, useState } from "react";
import type { Word } from "@arabic/lesson-types";
import { isAbort, keepScreenOn, loadDelay, playClip, saveDelay, sayHebrew, sleep } from "./handsFree";

/** Hands-free: the page says the word, waits `delay` seconds, plays the answer, and moves on */
export function useHandsFree({ on, word, turn, showPlural, reverse, answerShown, onReveal, onDone, onError }: {
  on: boolean;
  word: Word | null;
  /** Changes on every move to another word, which starts the next step */
  turn: number;
  showPlural: boolean;
  /** Arabic → Hebrew */
  reverse: boolean;
  answerShown: boolean;
  onReveal: () => void;
  /** The step is over: move on to the next word */
  onDone: () => void;
  onError: (message: string) => void;
}) {
  const [delay, setDelayState] = useState(loadDelay);
  const [countdown, setCountdown] = useState<number | null>(null);
  // counts taps on "hear again", which restart the step on the same word
  const [replays, setReplays] = useState(0);
  // a step lasts many renders, so it reads the latest onDone when it ends
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  const setDelay = (n: number) => {
    const v = Math.min(60, Math.max(1, Math.round(n) || 1));
    saveDelay(v); setDelayState(v);
  };

  // keep the screen on while hands-free runs
  useEffect(() => {
    if (!on) return;
    const ac = new AbortController();
    keepScreenOn(ac.signal);
    return () => ac.abort();
  }, [on]);

  // One step per word: say the Hebrew, count down, show and play the answer (singular, then
  // plural if there is one), pause, next word. Arabic → Hebrew: play the Arabic, count down,
  // say the Hebrew, play the Arabic again. Stopping aborts it.
  // "Hear again" reruns it: with the answer on screen, only the Arabic is played again.
  useEffect(() => {
    if (!on || !word) return;
    const ac = new AbortController();
    const s = ac.signal;
    const asked = showPlural ? word.plural! : word.singular;
    const sayMeaning = () => sayHebrew((showPlural && word.plural?.hebrew) || word.hebrew, asked.hebrew_audio, s);
    const waitAndReveal = async () => {
      for (let i = delay; i > 0; i--) { setCountdown(i); await sleep(1000, s); }
      setCountdown(null);
      onReveal();
    };

    const arabicToHebrew = async () => {
      const playArabic = () => (asked.audio ? playClip(asked.audio, s) : sleep(1500, s));
      if (!answerShown) {
        await playArabic();
        await waitAndReveal();
        await sayMeaning();
        await sleep(700, s);
      }
      await playArabic();
      await sleep(2000, s);
    };

    const hebrewToArabic = async () => {
      if (!answerShown) {
        await sayMeaning();
        await waitAndReveal();
      }
      let played = false;
      for (const f of [word.singular, word.plural]) {
        if (!f?.audio) continue;
        await playClip(f.audio, s);
        await sleep(700, s);
        played = true;
      }
      await sleep(played ? 2000 : 4000, s); // time to repeat it out loud
    };

    (reverse ? arabicToHebrew() : hebrewToArabic())
      .then(() => doneRef.current())
      .catch((e) => { if (!isAbort(e)) onError(String(e)); });
    return () => { ac.abort(); setCountdown(null); };
  }, [on, turn, showPlural, reverse, replays]);

  return { delay, setDelay, countdown, replay: () => setReplays((n) => n + 1) };
}
