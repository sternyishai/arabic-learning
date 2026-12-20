import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import type { Word } from "@arabic/lesson-types";
import { useLang } from "../../shared/i18n";
import { pickWord, progressKey, recordScore } from "../../shared/progress";
import { Seg } from "../../shared/Seg";
import { useLesson } from "../../lessons/LessonLayout";
import { RECORDING_ENABLED, useRecorder } from "./recorder";
import { GEMINI_ENABLED, loadGeminiSettings, rateWithGemini, type GeminiRating } from "./gemini";
import { GeminiKeyPanel } from "./GeminiKeyPanel";

type Grader = "self" | "gemini";

/** Self-rating buttons map to scores on the same 1-10 scale Gemini uses */
const SELF_SCORES = { miss: 3, almost: 7, got: 9 } as const;

export function PracticePage() {
  const { lesson, progress, setProgress } = useLesson();
  const { t, loc } = useLang();

  // Topic and form live in the URL (?topic=family&form=plural) instead of useState, so a link
  // or a reload opens the same practice. Reading them works like useState; "setting" them
  // navigates to the new URL, which re-renders this page with the new values.
  const [params, setParams] = useSearchParams();
  const topic = lesson.topics.some((tp) => tp.id === params.get("topic")) ? params.get("topic")! : "";
  const plural = params.get("form") === "plural";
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
  const [answerShown, setAnswerShown] = useState(false);
  const [rated, setRated] = useState<number | null>(null);
  const [rating, setRating] = useState<GeminiRating | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const rec = useRecorder();

  const setGrader = (g: Grader) => { localStorage.setItem("grader", g); setGraderState(g); };

  // A round is the topic's words (or all of them). Plural is only a form of the same word, so it
  // doesn't change the list: a word with no plural is shown in singular even in plural mode.
  const words = lesson.words.filter((w) => !topic || w.topic === topic);
  const showPlural = plural && !!word?.plural;

  /** Clear the attempt on screen (recording, answer, rating) */
  const resetAttempt = () => {
    rec.reset();
    setAnswerShown(false); setRated(null); setRating(null); setError(""); setBusy(false);
  };

  const next = (skip?: string, round: ReadonlySet<string> = seen) => {
    resetAttempt();
    const w = pickWord(words, progress, plural, skip, round);
    setWord(w);
    // a word that was already seen means the round is over and a new one starts with it
    if (w) setSeen(round.has(w.id) ? new Set([w.id]) : new Set(round).add(w.id));
  };

  // new word and a fresh round whenever the topic changes
  useEffect(() => next(word?.id, new Set()), [topic]);

  // Singular <-> plural keeps the same word and the same round, and only switches its form
  const switchForm = (pl: boolean) => {
    if (pl === showPlural || (pl && !word?.plural)) return;
    resetAttempt();
    setPlural(pl);
  };

  const save = (score: number) => {
    if (!word) return;
    setProgress(recordScore(progress, progressKey(word.id, showPlural), score));
    setRated(score);
  };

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

  const form = word ? (showPlural ? word.plural : word.singular) : null;
  const needsKey = grader === "gemini" && (!gemini.key || editingKey);
  const hint = rec.recording ? "hint_recording" : rec.blob ? "hint_done" : "hint_idle";

  return (
    <section>
      <div className="controls">
        <Seg value={topic} onChange={setTopic}
          options={[{ value: "", label: t("all") }, ...lesson.topics.map((tp) => ({ value: tp.id, label: loc(tp) }))]} />
        <Seg value={showPlural ? "1" : "0"} onChange={(v) => switchForm(v === "1")}
          options={[
            { value: "0", label: t("singular") },
            { value: "1", label: t("plural"), disabled: !!word && !word.plural },
          ]} />
        {GEMINI_ENABLED && (
          <Seg value={grader} onChange={setGrader} title={t("rate_title")}
            options={[{ value: "self", label: t("rate_self") }, { value: "gemini", label: "Gemini 🎧" }]} />
        )}
      </div>

      {needsKey && (
        <GeminiKeyPanel settings={gemini} onSave={(s) => { setGemini(s); setEditingKey(false); }} />
      )}

      <div className="card">
        <div className="prompt">
          <div className="label">{t(showPlural ? "how_say_plural" : "how_say")}</div>
          {words.length > 0 && <div className="round">{Math.min(seen.size, words.length)} / {words.length}</div>}
          <div className="hebrew">{(showPlural && word?.plural?.hebrew) || word?.hebrew || "…"}</div>
        </div>

        <div className="answer">
          {answerShown && form ? (
            <div className="options">
              {[form, ...(form.also ?? [])].map((f, i) => (
                <div className="option" key={f.arabic}>
                  <div className="ar">{f.arabic}</div>
                  <div className="he">{f.hebrew_letters}</div>
                  <div className="lat">{f.latin}</div>
                  {f.audio && <audio key={f.audio} controls autoPlay={i === 0} src={f.audio} />}
                </div>
              ))}
            </div>
          ) : (
            <div className="hidden-answer">{t("try_memory")}</div>
          )}
        </div>

        {RECORDING_ENABLED && (
          <div className="rec-wrap">
            <button className={`rec ${rec.recording ? "live" : ""}`} title={t("record")} onClick={rec.toggle}>
              {rec.recording ? "■" : "🎙"}
            </button>
            <div className="rec-hint">{t(hint)}</div>
            {rec.url && <audio controls src={rec.url} />}
          </div>
        )}

        <div className="actions">
          <button className="btn" onClick={() => setAnswerShown(true)} disabled={answerShown}>{t("show_answer")}</button>
          {grader === "gemini" && (
            <button className="btn primary" id="send" onClick={askGemini} disabled={!rec.blob || busy || !gemini.key || rating != null}>
              {t("get_rating")}
            </button>
          )}
          <button className="btn" onClick={() => next(word?.id)}>{t("next_word")}</button>
        </div>

        {busy && <div className="status"><span className="spinner" />{t("gemini_waiting")}</div>}
        {(error || rec.error) && <div className="error">{error || t("mic_error") + rec.error}</div>}

        {rating && (
          <div className="result">
            <div className={`score ${rating.score >= 8 ? "good" : rating.score >= 6 ? "mid" : "bad"}`}>{rating.score}/10</div>
            <div className="bubble" dir="auto">
              {t("gemini_heard")}: {rating.heard} {rating.correct_word ? "" : t("gemini_wrong_word")}
              {"\n"}✓ {rating.good}{"\n"}→ {rating.fix}
            </div>
          </div>
        )}

        {grader === "self" && answerShown && word && (
          <div className="self-rate">
            {rated == null ? (
              <>
                <div className="q">{t("self_q")}</div>
                <div className="row">
                  <button className="btn miss" onClick={() => save(SELF_SCORES.miss)}>✗ {t("self_miss")}</button>
                  <button className="btn almost" onClick={() => save(SELF_SCORES.almost)}>~ {t("self_almost")}</button>
                  <button className="btn got" onClick={() => save(SELF_SCORES.got)}>✓ {t("self_got")}</button>
                </div>
              </>
            ) : (
              <div className="saved">
                {t("saved")}
                <button className="btn primary" onClick={() => next(word.id)}>{t("next_word")}</button>
              </div>
            )}
          </div>
        )}
      </div>

      {grader === "gemini" && gemini.key && !editingKey && (
        <div className="footer-tools">
          <button className="link-btn" onClick={() => setEditingKey(true)}>{t("gemini_change_key")}</button>
        </div>
      )}
    </section>
  );
}
