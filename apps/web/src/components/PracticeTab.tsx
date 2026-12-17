import { useEffect, useState } from "react";
import type { Lesson, Word } from "@arabic/lesson-types";
import { useLang } from "../i18n";
import { pickWord, progressKey, recordScore, type Progress } from "../progress";
import { useRecorder } from "../recorder";
import { Seg } from "./Seg";

/** Self-rating buttons map to scores on a 1-10 scale (8+ moves a word up, under 6 sends it back) */
const SELF_SCORES = { miss: 3, almost: 7, got: 9 } as const;

export function PracticeTab({ lesson, progress, setProgress }: {
  lesson: Lesson; progress: Progress; setProgress: (p: Progress) => void;
}) {
  const { t, loc } = useLang();
  const [topic, setTopic] = useState("");
  const [plural, setPlural] = useState(false);
  const [word, setWord] = useState<Word | null>(null);
  const [answerShown, setAnswerShown] = useState(false);
  const [rated, setRated] = useState<number | null>(null);
  const rec = useRecorder();

  const words = lesson.words.filter((w) => (!topic || w.topic === topic) && (!plural || w.plural));

  const next = (skip?: string) => {
    rec.reset();
    setAnswerShown(false); setRated(null);
    setWord(pickWord(words, progress, plural, skip));
  };

  // new word whenever the filters change
  useEffect(() => next(word?.id), [topic, plural]);

  const save = (score: number) => {
    if (!word) return;
    setProgress(recordScore(progress, progressKey(word.id, plural), score));
    setRated(score);
  };

  const form = word ? (plural ? word.plural : word.singular) : null;
  const hint = rec.recording ? "hint_recording" : rec.blob ? "hint_done" : "hint_idle";

  return (
    <section>
      <div className="controls">
        <Seg value={topic} onChange={setTopic}
          options={[{ value: "", label: t("all") }, ...lesson.topics.map((tp) => ({ value: tp.id, label: loc(tp) }))]} />
        <Seg value={plural ? "1" : "0"} onChange={(v) => setPlural(v === "1")}
          options={[{ value: "0", label: t("singular") }, { value: "1", label: t("plural") }]} />
      </div>

      <div className="card">
        <div className="prompt">
          <div className="label">{t(plural ? "how_say_plural" : "how_say")}</div>
          <div className="hebrew">{word?.hebrew ?? "…"}</div>
        </div>

        <div className="answer">
          {answerShown && form ? (
            <>
              <div className="ar">{form.arabic}</div>
              <div className="he">{form.hebrew_letters}</div>
              <div className="lat">{form.latin}</div>
              {form.audio && <audio key={form.audio} controls autoPlay src={form.audio} />}
            </>
          ) : (
            <div className="hidden-answer">{t("try_memory")}</div>
          )}
        </div>

        <div className="rec-wrap">
          <button className={`rec ${rec.recording ? "live" : ""}`} title={t("record")} onClick={rec.toggle}>
            {rec.recording ? "■" : "🎙"}
          </button>
          <div className="rec-hint">{t(hint)}</div>
          {rec.url && <audio controls src={rec.url} />}
        </div>

        <div className="actions">
          <button className="btn" onClick={() => setAnswerShown(true)} disabled={answerShown}>{t("show_answer")}</button>
          <button className="btn" onClick={() => next(word?.id)}>{t("next_word")}</button>
        </div>

        {rec.error && <div className="error">{t("mic_error") + rec.error}</div>}

        {answerShown && word && (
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
    </section>
  );
}
