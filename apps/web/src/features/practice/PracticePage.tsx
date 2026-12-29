import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { ArrowLeft, ArrowRight, Car, ChevronDown, Headphones, Mic, Shuffle, SlidersHorizontal, Square, Volume2 } from "lucide-react";
import { useLang, type Key } from "../../shared/i18n";
import { progressKey, recordScore } from "../../shared/progress";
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
import { playClip, unlockAudio } from "./handsFree";
import type { Direction } from "./round";
import { useHandsFree } from "./useHandsFree";
import { usePracticeWords } from "./usePracticeWords";

type Grader = "self" | "gemini";

/** Self-rating buttons map to scores on the same 1-10 scale Gemini uses */
const SELF_SCORES: Record<SelfRating, number> = { miss: 3, almost: 7, got: 9 };

const DIRECTION_LABELS = { he: "dir_he_ar", ar: "dir_ar_he", mix: "dir_mix" } as const;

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
  const dirMode: Direction = params.get("dir") === "ar" ? "ar" : params.get("dir") === "mix" ? "mix" : "he";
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
  const [answerShown, setAnswerShown] = useState(false);
  const [rated, setRated] = useState<number | null>(null);
  const [rating, setRating] = useState<GeminiRating | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const rec = useRecorder();
  const [handsFree, setHandsFree] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const setGrader = (g: Grader) => { localStorage.setItem("grader", g); setGraderState(g); };

  // A round is the topic's words (or all of them). Plural is only a form of the same word, so it
  // doesn't change the list: a word with no plural is shown in singular even in plural mode.
  const words = lesson.words.filter((w) => !topic || w.topic === topic);

  /** Clear the attempt on screen (recording, answer, rating) */
  const resetAttempt = () => {
    rec.reset();
    setAnswerShown(false); setRated(null); setRating(null); setError(""); setBusy(false);
  };

  const {
    word, turn, reverse, activeCount, position, next, previous, redrawDirection,
    buildUp, toggleBuildUp, offerMore, addMore, declineMore, handsFreeToggled,
  } = usePracticeWords({ words, topic, progress, plural, direction: dirMode, handsFree, onWordChange: resetAttempt });
  const showPlural = plural && !!word?.plural;

  const { delay, setDelay, countdown, replay } = useHandsFree({
    on: handsFree, word, turn, showPlural, reverse, answerShown,
    onReveal: () => setAnswerShown(true), onDone: next, onError: setError,
  });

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
    if (d === "mix") redrawDirection();
    setParam("dir", d === "he" ? null : d);
  };

  const toggleHandsFree = () => {
    if (!handsFree) unlockAudio(); // from the tap, so the page may play sound by itself later
    resetAttempt();
    handsFreeToggled(!handsFree);
    setHandsFree(!handsFree);
    setSettingsOpen(false);
  };
  // Nobody scrolls while driving: when hands-free starts, bring the whole card onto the screen
  const cardRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (handsFree) cardRef.current?.scrollIntoView({ block: "nearest" });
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
    next,
    previous,
    enterMovesOn: rated != null,
  });

  const form = word ? (showPlural ? word.plural : word.singular) : null;
  // Hebrew → Arabic: the Arabic is the answer, so it can be heard again only once it is shown
  const canReplay = reverse ? !!form?.audio : answerShown && !!(word?.singular.audio || word?.plural?.audio);
  const meaning = (showPlural && word?.plural?.hebrew) || word?.hebrew;
  // asked about Gemini whenever some words may go Hebrew → Arabic, so mixed mode doesn't flicker
  const needsKey = grader === "gemini" && dirMode !== "ar" && (!gemini.key || editingKey);
  const activeTopic = lesson.topics.find((tp) => tp.id === topic);
  const topicLabel = activeTopic ? loc(activeTopic) : t("all");
  const hint = rec.recording ? "hint_recording" : rec.blob ? "hint_done" : "hint_idle";

  return (
    <section className="practice">
      {/* Phone only (hidden by CSS elsewhere): the settings fold into this one line, so the word is on screen */}
      <button className="settings-toggle" aria-expanded={settingsOpen} aria-controls="practice-settings"
        onClick={() => setSettingsOpen(!settingsOpen)}>
        <SlidersHorizontal className="icon" />
        <span className="settings-summary">{topicLabel} · {t(DIRECTION_LABELS[dirMode])}</span>
        <ChevronDown className="icon chevron" />
      </button>
      <div id="practice-settings" className={`controls ${settingsOpen ? "open" : ""}`}>
        <Seg className="topic-pick" value={topic} onChange={setTopic}
          options={[{ value: "", label: t("all") }, ...lesson.topics.map((tp) => ({ value: tp.id, label: loc(tp) }))]} />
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
          activeCount={activeCount} totalCount={words.length} onStop={toggleHandsFree}
          offerMore={offerMore} onAddMore={addMore} onDeclineMore={declineMore} />
      )}

      {needsKey && (
        <GeminiKeyPanel settings={gemini} onSave={(s) => { setGemini(s); setEditingKey(false); }} />
      )}

      <div className="card" ref={cardRef}>
        <div className="prompt">
          <div className="prompt-top">
            <div className="round">{activeCount > 0 && <>{position} / {activeCount}</>}</div>
            <div className="label">{t(reverse ? (showPlural ? "what_means_plural" : "what_means") : (showPlural ? "how_say_plural" : "how_say"))}</div>
            {word?.plural && (
              <Seg className="form-pick" value={showPlural ? "1" : "0"} onChange={(v) => switchForm(v === "1")}
                options={[{ value: "0", label: t("singular") }, { value: "1", label: t("plural") }]} />
            )}
          </div>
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

        {/* On a phone this block sticks to the bottom of the screen, within reach of the thumb */}
        <div className={`dock ${handsFree ? "" : "stick"}`}>
        {handsFree && <div className="actions hf-actions">
          <button className="btn" onClick={() => previous?.()} disabled={!previous}><ArrowLeft className="icon flip-rtl" /> {t("prev_word")}</button>
          <button className="btn primary" onClick={replay} disabled={!canReplay}>
            <Volume2 className="icon" /> {t("hf_again")}
          </button>
          <button className="btn" onClick={next} disabled={!word}>{t("next_word")} <ArrowRight className="icon flip-rtl" /></button>
        </div>}

        {!handsFree && <div className="actions">
          <button className="btn" onClick={() => previous?.()} disabled={!previous}><ArrowLeft className="icon flip-rtl" /> {t("prev_word")}</button>
          <button className="btn show-answer" onClick={() => setAnswerShown(true)} disabled={answerShown}>{t("show_answer")}</button>
          {rater === "gemini" && (
            <button className="btn primary" id="send" onClick={askGemini} disabled={!rec.blob || busy || !gemini.key || rating != null}>
              {t("get_rating")}
            </button>
          )}
          <button className="btn" onClick={next}>{t("next_word")} <ArrowRight className="icon flip-rtl" /></button>
        </div>}
        {!handsFree && (
          <div className="kbd-hint">
            {([RECORDING_ENABLED && !reverse && "kbd_record", "kbd_show", rater === "self" && "kbd_rate", "kbd_next", "kbd_prev"] as const)
              .filter((k) => k).map((k) => t(k as Key)).join(" · ")}
          </div>
        )}

        {rater === "self" && answerShown && word && !handsFree && (
          <SelfRate rated={rated != null} onRate={rateSelf} onNext={next} />
        )}
        </div>

        {busy && <div className="status"><span className="spinner" />{t("gemini_waiting")}</div>}
        {(error || rec.error) && <div className="error">{error || t("mic_error") + rec.error}</div>}

        {rating && <GeminiResult rating={rating} />}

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
