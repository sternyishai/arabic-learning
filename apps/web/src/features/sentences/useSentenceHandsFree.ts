import { useEffect, useRef, useState } from "react";
import type { Sentence } from "@arabic/lesson-types";
import { isAbort, keepScreenOn, loadDelay, playClip, saveDelay, sleep, speakHebrew } from "../practice/handsFree";
import { speechText, speechTimeout } from "./speech";

/** Hands-free sentences: say the Hebrew, wait `delay` seconds, show and play the Arabic, move on */
export function useSentenceHandsFree({ on, sentence, turn, shown, onReveal, onDone }: {
  on: boolean;
  sentence: Sentence | undefined;
  /** Changes on every move to another sentence, which starts the next step */
  turn: number;
  shown: boolean;
  onReveal: () => void;
  /** The step is over: move on to the next sentence */
  onDone: () => void;
}) {
  const [delay, setDelayState] = useState(loadDelay); // the same setting as word practice
  const [countdown, setCountdown] = useState<number | null>(null);
  const [replays, setReplays] = useState(0);
  // a step lasts many renders, so it reads the latest onDone when it ends
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  const setDelay = (n: number) => {
    const v = Math.min(60, Math.max(1, Math.round(n) || 1));
    saveDelay(v); setDelayState(v);
  };

  useEffect(() => {
    if (!on) return;
    const ac = new AbortController();
    keepScreenOn(ac.signal);
    return () => ac.abort();
  }, [on]);

  // "Hear again" reruns the step: with the answer on screen, only the Arabic is played again
  useEffect(() => {
    if (!on || !sentence) return;
    const ac = new AbortController();
    const s = ac.signal;
    const step = async () => {
      if (!shown) {
        await speakHebrew(speechText(sentence.hebrew), s, speechTimeout(sentence.hebrew));
        for (let i = delay; i > 0; i--) { setCountdown(i); await sleep(1000, s); }
        setCountdown(null);
        onReveal();
      }
      const clip = sentence.answers[0].audio;
      if (clip) await playClip(clip, s);
      await sleep(clip ? 3000 : 5000, s); // time to repeat it out loud
    };
    step().then(() => doneRef.current()).catch((e) => { if (!isAbort(e)) throw e; });
    return () => { ac.abort(); setCountdown(null); };
  }, [on, turn, replays]);

  return { delay, setDelay, countdown, replay: () => setReplays((n) => n + 1) };
}
