import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { ArrowLeft, ArrowRight, Car, Headphones, Mic, Shuffle, Square, Volume2 } from "lucide-react";
import type { Word } from "@arabic/lesson-types";
import { useLang, type Key } from "../../shared/i18n";
import { pickWord, progressKey, recordScore } from "../../shared/progress";
import { Seg } from "../../shared/Seg";
import { useLesson } from "../../lessons/LessonLayout";
import { RECORDING_ENABLED, useRecorder } from "./recorder";
import { GEMINI_ENABLED, loadGeminiSettings, rateWithGemini, type GeminiRating } from "./gemini";
import { AnswerView } from "./AnswerView";
import { GeminiKeyPanel } from "./GeminiKeyPanel";
import { GeminiResult } from "./GeminiResult";
import { HandsFreeBar } from "./HandsFreeBar";
import { SelfRate, type SelfRating } from "./SelfRate";
import { usePracticeKeys } from "./usePracticeKeys";
import {
  BUILD_START, BUILD_STEP, isAbort, keepScreenOn, loadBuildUp, loadDelay, playClip, saveBuildUp, saveDelay, sayHebrew, sleep, unlockAudio,
} from "./handsFree";

type Grader = "self" | "gemini";

/** Self-rating buttons map to scores on the same 1-10 scale Gemini uses */
const SELF_SCORES: Record<SelfRating, number> = { miss: 3, almost: 7, got: 9 };

/** A word that was shown, and which way it was asked in mixed mode */
interface TrailStep { word: Word; reverse: boolean }

export function PracticePage() {
  const { lesson, progress, setProgress } = useLesson();
  const { t, loc } = useLang();

  // Topic and form live in the URL (?topic=family&form=plural) instead of useState, so a link
  // or a reload opens the same practice. Reading them works like useState; "setting" them
  // navigates to the new URL, which re-renders this page with the new values.
  const [params, setParams] = useSearchParams();
  const topic = lesson.topics.some((tp) => tp.id === params.get("topic")) ? params.get("topic")! : "";
  const plural = params.get("form") === "plural";
  // dir=ar: show (and play) the Arabic and guess the Hebrew, instead of the other way round;
  // dir=mix: each word goes one way or the other at random
  const dirMode = params.get("dir") === "ar" ? "ar" : params.get("dir") === "mix" ? "mix" : "he";
  // in mixed mode, the direction drawn for the word on screen
  const [mixReverse, setMixReverse] = useState(() => Math.random() < 0.5);
  const reverse = dirMode === "ar" || (dirMode === "mix" && mixReverse);
  const setParam = (key: string, value: string | null) =>
    setParams((p) => {
      if (value) p.set(key, value); else p.delete(key);
      return p;
    }, { replace: true }); // replace: don't add a Back-button step for every filter click
  const setTopic = (v: string) => setParam("topic", v || null);
  const setPlural = (pl: boolean) => setParam("form", pl ? "plural" : null);
  const [grader, setGraderState] = useState<Grader>(() => (GEMINI_ENABLED && localStorage.getItem("grader") === "gemini" ? "gemini" : "self"));
  const [gemini, setGemini] = useState(loadGeminiSettings);
  const [editingKey, setEditingKey] = useState(false);
  const [word, setWord] = useState<Word | null>(null);
  // Words shown in this round: every word comes once before any comes again
  const [seen, setSeen] = useState<ReadonlySet<string>>(new Set());
  // The words shown so far and where we are in them, for going back (and forward again)
  const [trail, setTrail] = useState<{ steps: TrailStep[]; at: number }>({ steps: [], at: -1 });
  const [answerShown, setAnswerShown] = useState(false);
  const [rated, setRated] = useState<number | null>(null);
  const [rating, setRating] = useState<GeminiRating | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const rec = useRecorder();
  // Hands-free: the page says the word, waits `delay` seconds, plays the answer, and moves on
  const [handsFree, setHandsFree] = useState(false);
  const [delay, setDelayState] = useState(loadDelay);
  const [countdown, setCountdown] = useState<number | null>(null);
  // counts every new word, so hands-free restarts even when the same word comes again
  const [turn, setTurn] = useState(0);
  // counts taps on "hear again", which restart the hands-free step on the same word
  const [replay, setReplay] = useState(0);
  // Build-up (hands-free only): practice the first `poolSize` words, and after each round
  // offer to add BUILD_STEP more (`askMore` shows the offer)
  const [buildUp, setBuildUpState] = useState(loadBuildUp);
  const [poolSize, setPoolSize] = useState(BUILD_START);
  const [askMore, setAskMore] = useState(false);

  const setGrader = (g: Grader) => { localStorage.setItem("grader", g); setGraderState(g); };

  // A round is the topic's words (or all of them). Plural is only a form of the same word, so it
  // doesn't change the list: a word with no plural is shown in singular even in plural mode.
  const words = lesson.words.filter((w) => !topic || w.topic === topic);
  /** The words in play: in build-up, only the first `size` of the round's words */
  const poolOf = (size: number, on = handsFree && buildUp) => (on ? words.slice(0, size) : words);
  const active = poolOf(poolSize);
  const canAddMore = handsFree && buildUp && active.length < words.length;
  const showPlural = plural && !!word?.plural;

  /** Clear the attempt on screen (recording, answer, rating) */
  const resetAttempt = () => {
    rec.reset();
    setAnswerShown(false); setRated(null); setRating(null); setError(""); setBusy(false);
  };

  /** Show a word that is already in the trail */
  const goTo = (at: number) => {
    const step = trail.steps[at];
    if (!step) return;
    resetAttempt(); setCountdown(null);
    setMixReverse(step.reverse);
    setWord(step.word);
    setTurn((n) => n + 1);
    setTrail({ ...trail, at });
  };
  const canGoBack = trail.at > 0;
  const previous = () => goTo(trail.at - 1);

  /** The next word: after going back, the one that came next then; otherwise a new one */
  const next = (skip?: string) => {
    if (trail.at < trail.steps.length - 1) goTo(trail.at + 1);
    else draw(skip, seen, active, trail.steps);
  };

  /** Pick a new word and add it to the end of `steps` */
  const draw = (skip: string | undefined, round: ReadonlySet<string>, list: Word[], steps: TrailStep[]) => {
    resetAttempt();
    const r = dirMode === "mix" ? Math.random() < 0.5 : dirMode === "ar";
    setMixReverse(r);
    const w = pickWord(list, progress, plural, skip, round, r);
    setWord(w);
    setTurn((n) => n + 1);
    setTrail({ steps: w ? [...steps, { word: w, reverse: r }] : steps, at: w ? steps.length : steps.length - 1 });
    // a word that was already seen means the round is over and a new one starts with it
    const roundOver = !!w && round.has(w.id);
    if (w) setSeen(roundOver ? new Set([w.id]) : new Set(round).add(w.id));
    if (roundOver && handsFree && buildUp && list.length < words.length) setAskMore(true);
  };

  /** Start build-up over: back to the first BUILD_START words, in a fresh round */
  const restartPool = (on: boolean, skip?: string) => {
    setPoolSize(BUILD_START); setAskMore(false);
    draw(skip, new Set(), poolOf(BUILD_START, on), []);
  };

  // new word and a fresh round whenever the topic changes
  useEffect(() => restartPool(handsFree && buildUp, word?.id), [topic]);

  // Singular <-> plural keeps the same word and the same round, and only switches its form
  const switchForm = (pl: boolean) => {
    if (pl === showPlural || (pl && !word?.plural)) return;
    resetAttempt();
    setPlural(pl);
  };

  // Switching direction keeps the same word and round, and only flips what is asked
  // (mixed draws a direction for the word on screen right away)
  const switchDirection = (d: string) => {
    if (d === dirMode) return;
    resetAttempt();
    if (d === "mix") setMixReverse(Math.random() < 0.5);
    setParam("dir", d === "he" ? null : d);
  };

  const nextRef = useRef(next);
  nextRef.current = next;

  const setDelay = (n: number) => {
    const v = Math.min(60, Math.max(1, Math.round(n) || 1));
    saveDelay(v); setDelayState(v);
  };

  const toggleHandsFree = () => {
    if (!handsFree) unlockAudio(); // from the tap, so the page may play sound by itself later
    resetAttempt(); setCountdown(null); setAskMore(false);
    // starting in build-up begins with the first few words
    if (!handsFree && buildUp) restartPool(true);
    setHandsFree(!handsFree);
  };

  const toggleBuildUp = () => {
    const on = !buildUp;
    saveBuildUp(on); setBuildUpState(on); setCountdown(null);
    restartPool(handsFree && on);
  };

  const addMore = () => {
    setPoolSize(Math.min(active.length + BUILD_STEP, words.length));
    setAskMore(false);
  };

  // keep the screen on while hands-free runs
  useEffect(() => {
    if (!handsFree) return;
    const ac = new AbortController();
    keepScreenOn(ac.signal);
    return () => ac.abort();
  }, [handsFree]);

  // Arabic → Hebrew by hand: play the Arabic as soon as the word shows
  useEffect(() => {
    if (handsFree || !reverse || !word) return;
    const clip = (showPlural ? word.plural! : word.singular).audio;
    if (!clip) return;
    const ac = new AbortController();
    playClip(clip, ac.signal).catch(() => {});
    return () => ac.abort();
  }, [handsFree, reverse, turn, showPlural]);

  // One hands-free step per word: say the Hebrew, count down, show and play the answer
  // (singular, then plural if there is one), pause, next word. Arabic → Hebrew: play the
  // Arabic, count down, say the Hebrew, play the Arabic again. Stopping aborts it.
  // "Hear again" reruns it: with the answer on screen, only the Arabic is played again.
  useEffect(() => {
    if (!handsFree || !word) return;
    const ac = new AbortController();
    const s = ac.signal;
    const asked = showPlural ? word.plural! : word.singular;
    if (reverse) {
      (async () => {
        const playArabic = () => (asked.audio ? playClip(asked.audio, s) : sleep(1500, s));
        if (!answerShown) {
          await playArabic();
          for (let i = delay; i > 0; i--) { setCountdown(i); await sleep(1000, s); }
          setCountdown(null);
          setAnswerShown(true);
          await sayHebrew((showPlural && word.plural?.hebrew) || word.hebrew, asked.hebrew_audio, s);
          await sleep(700, s);
        }
        await playArabic();
        await sleep(2000, s);
        nextRef.current(word.id);
      })().catch((e) => { if (!isAbort(e)) setError(String(e)); });
      return () => ac.abort();
    }
    (async () => {
      if (!answerShown) {
        await sayHebrew((showPlural && word.plural?.hebrew) || word.hebrew, asked.hebrew_audio, s);
        for (let i = delay; i > 0; i--) { setCountdown(i); await sleep(1000, s); }
        setCountdown(null);
        setAnswerShown(true);
      }
      let played = false;
      for (const f of [word.singular, word.plural]) {
        if (!f?.audio) continue;
        await playClip(f.audio, s);
        await sleep(700, s);
        played = true;
      }
      await sleep(played ? 2000 : 4000, s); // time to repeat it out loud
      nextRef.current(word.id);
    })().catch((e) => { if (!isAbort(e)) setError(String(e)); });
    return () => ac.abort();
  }, [handsFree, turn, showPlural, reverse, replay]);

  const save = (score: number) => {
    if (!word) return;
    setProgress(recordScore(progress, progressKey(word.id, showPlural, reverse), score));
    setRated(score);
  };
  const rateSelf = (r: SelfRating) => save(SELF_SCORES[r]);

  const askGemini = async () => {
    if (!word || !rec.blob) return;
    setBusy(true); setError(""); setRating(null);
    try {
      const r = await rateWithGemini(gemini, word, showPlural, lesson.dialect, rec.blob);
      setRating(r); setAnswerShown(true); save(r.score);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  // Gemini and recording rate Arabic pronunciation, so Arabic → Hebrew is always self-rated
  const rater: Grader = reverse ? "self" : grader;

  usePracticeKeys({
    enabled: !handsFree,
    record: RECORDING_ENABLED && !reverse ? rec.toggle : null,
    showAnswer: answerShown ? null : () => setAnswerShown(true),
    rate: rater === "self" && answerShown && word && rated == null ? rateSelf : null,
    next: () => next(word?.id),
    previous: canGoBack ? previous : null,
    enterMovesOn: rated != null,
  });

  const form = word ? (showPlural ? word.plural : word.singular) : null;
  // Hebrew → Arabic: the Arabic is the answer, so it can be heard again only once it is shown
  const canReplay = reverse ? !!form?.audio : answerShown && !!(word?.singular.audio || word?.plural?.audio);
  const meaning = (showPlural && word?.plural?.hebrew) || word?.hebrew;
  // asked about Gemini whenever some words may go Hebrew → Arabic, so mixed mode doesn't flicker
  const needsKey = grader === "gemini" && dirMode !== "ar" && (!gemini.key || editingKey);
  const hint = rec.recording ? "hint_recording" : rec.blob ? "hint_done" : "hint_idle";

  return (
    <section className="practice">
      <div className="controls">
        <Seg className="topic-pick" value={topic} onChange={setTopic}
          options={[{ value: "", label: t("all") }, ...lesson.topics.map((tp) => ({ value: tp.id, label: loc(tp) }))]} />
        <Seg value={showPlural ? "1" : "0"} onChange={(v) => switchForm(v === "1")}
          options={[
            { value: "0", label: t("singular") },
            { value: "1", label: t("plural"), disabled: !!word && !word.plural },
          ]} />
        <Seg value={dirMode} onChange={switchDirection} title={t("dir_title")}
          options={[{ value: "he", label: t("dir_he_ar") }, { value: "ar", label: t("dir_ar_he") }, { value: "mix", label: <><Shuffle className="icon" /> {t("dir_mix")}</> }]} />
        {GEMINI_ENABLED && dirMode !== "ar" && (
          <Seg value={grader} onChange={setGrader} title={t("rate_title")}
            options={[{ value: "self", label: t("rate_self") }, { value: "gemini", label: <>Gemini <Headphones className="icon" /></> }]} />
        )}
        <button className={`hf-toggle ${handsFree ? "on" : ""}`} aria-pressed={handsFree}
          title={t("hands_free_title")} onClick={toggleHandsFree}>
          <Car className="icon" /> {t("hands_free")}
        </button>
      </div>

      <div className="practice-main">
      {handsFree && (
        <HandsFreeBar delay={delay} onDelay={setDelay} buildUp={buildUp} onToggleBuildUp={toggleBuildUp}
          activeCount={active.length} totalCount={words.length} onStop={toggleHandsFree}
          offerMore={askMore && canAddMore} onAddMore={addMore} onDeclineMore={() => setAskMore(false)} />
      )}

      {needsKey && (
        <GeminiKeyPanel settings={gemini} onSave={(s) => { setGemini(s); setEditingKey(false); }} />
      )}

      <div className="card">
        <div className="prompt">
          <div className="label">{t(reverse ? (showPlural ? "what_means_plural" : "what_means") : (showPlural ? "how_say_plural" : "how_say"))}</div>
          {active.length > 0 && <div className="round">{Math.min(seen.size, active.length)} / {active.length}</div>}
          {reverse ? (
            <div className="prompt-ar">
              <div className="ar" lang="ar">
                {form?.arabic ?? "…"}
                {form?.audio && !handsFree && (
                  <button className="play-btn" title="▶" aria-label="▶"
                    onClick={() => playClip(form.audio!, new AbortController().signal).catch(() => {})}><Volume2 className="icon" /></button>
                )}
              </div>
              {form && <div className="he" lang="he">{form.hebrew_letters}</div>}
              {form && <div className="lat">{form.latin}</div>}
            </div>
          ) : (
            <div className="hebrew" lang="he">{meaning || "…"}</div>
          )}
        </div>

        <AnswerView word={word} form={form} meaning={meaning} shown={answerShown}
          reverse={reverse} handsFree={handsFree} countdown={countdown} />

        {RECORDING_ENABLED && !handsFree && !reverse && (
          <div className="rec-wrap">
            <button className={`rec ${rec.recording ? "live" : ""}`} title={t("record")} onClick={rec.toggle}>
              {rec.recording ? <Square className="icon filled" /> : <Mic className="icon" />}
            </button>
            <div className="rec-hint">{t(hint)}</div>
            {rec.url && <audio controls src={rec.url} />}
          </div>
        )}

        {handsFree && <div className="actions hf-actions">
          <button className="btn" onClick={previous} disabled={!canGoBack}><ArrowLeft className="icon flip-rtl" /> {t("prev_word")}</button>
          <button className="btn primary" onClick={() => { setCountdown(null); setReplay((n) => n + 1); }} disabled={!canReplay}>
            <Volume2 className="icon" /> {t("hf_again")}
          </button>
        </div>}

        {!handsFree && <div className="actions">
          <button className="btn" onClick={previous} disabled={!canGoBack}><ArrowLeft className="icon flip-rtl" /> {t("prev_word")}</button>
          <button className="btn show-answer" onClick={() => setAnswerShown(true)} disabled={answerShown}>{t("show_answer")}</button>
          {rater === "gemini" && (
            <button className="btn primary" id="send" onClick={askGemini} disabled={!rec.blob || busy || !gemini.key || rating != null}>
              {t("get_rating")}
            </button>
          )}
          <button className="btn" onClick={() => next(word?.id)}>{t("next_word")} <ArrowRight className="icon flip-rtl" /></button>
        </div>}
        {!handsFree && (
          <div className="kbd-hint">
            {([RECORDING_ENABLED && !reverse && "kbd_record", "kbd_show", rater === "self" && "kbd_rate", "kbd_next", "kbd_prev"] as const)
              .filter((k) => k).map((k) => t(k as Key)).join(" · ")}
          </div>
        )}

        {busy && <div className="status"><span className="spinner" />{t("gemini_waiting")}</div>}
        {(error || rec.error) && <div className="error">{error || t("mic_error") + rec.error}</div>}

        {rating && <GeminiResult rating={rating} />}

        {rater === "self" && answerShown && word && !handsFree && (
          <SelfRate rated={rated != null} onRate={rateSelf} onNext={() => next(word.id)} />
        )}
      </div>

      {grader === "gemini" && dirMode !== "ar" && gemini.key && !editingKey && (
        <div className="footer-tools">
          <button className="link-btn" onClick={() => setEditingKey(true)}>{t("gemini_change_key")}</button>
        </div>
      )}
      </div>
    </section>
  );
}
