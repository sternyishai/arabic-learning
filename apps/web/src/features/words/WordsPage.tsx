import { useMemo, useState } from "react";
import type { Word, WordForm } from "@arabic/lesson-types";
import { useLang } from "../../shared/i18n";
import { useLesson } from "../../lessons/LessonLayout";

/** Plays a word clip on click; one shared player so clips never overlap */
const player = new Audio();
function PlayBtn({ src }: { src?: string }) {
  if (!src) return null;
  return (
    <button className="play-btn" title="▶" onClick={() => { player.src = src; player.play(); }}>🔊</button>
  );
}

/** The form and any other right answers, e.g. تخت / فرشة */
const options = (f: WordForm | null) => (f ? [f, ...(f.also ?? [])] : []);
const join = (f: WordForm | null, key: "arabic" | "latin") => options(f).map((o) => o[key]).join(" · ");

/** Hebrew letters with a play button for each right answer */
function Spellings({ form }: { form: WordForm | null }) {
  return <>{options(form).map((o, i) => (
    <span key={o.arabic}>{i > 0 && " · "}{o.hebrew_letters} <PlayBtn src={o.audio} /></span>
  ))}</>;
}

/** Fisher–Yates shuffle into a new array */
function shuffled<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function WordsPage() {
  const { lesson } = useLesson();
  const { t, loc } = useLang();
  /** 0 = lesson order; each press of "shuffle" bumps it for a fresh order */
  const [shuffleRound, setShuffleRound] = useState(0);
  const wordsByTopic = useMemo(() => {
    const byTopic = new Map<string, Word[]>();
    for (const tp of lesson.topics) {
      const words = lesson.words.filter((w) => w.topic === tp.id);
      byTopic.set(tp.id, shuffleRound ? shuffled(words) : words);
    }
    return byTopic;
  }, [lesson, shuffleRound]);
  return (
    <section>
      <div className="section-title">{t("teacher_recordings")} · {loc(lesson.title)}</div>
      <div className="card">
        {lesson.recordings.map((r) => (
          <div className="rec-item" key={r.url}>
            <div className="t">{loc(r.title)}</div>
            <audio controls preload="none" src={r.url} />
          </div>
        ))}
      </div>

      <div className="words-tools">
        <button className="btn" onClick={() => setShuffleRound((n) => n + 1)}>🔀 {t("shuffle_words")}</button>
        {shuffleRound > 0 && (
          <button className="btn" onClick={() => setShuffleRound(0)}>{t("original_order")}</button>
        )}
      </div>

      {lesson.topics.map((tp) => (
        <div key={tp.id}>
          <div className="section-title">{t("words")} · {loc(tp)}</div>
          <div className="card">
            <div className="table-wrap">
              <table className="words">
                <thead>
                  <tr><th>{t("th_hebrew")}</th><th>{t("th_singular")}</th><th>{t("th_plural")}</th><th>{t("th_arabic")}</th><th>{t("th_latin")}</th></tr>
                </thead>
                <tbody>
                  {(wordsByTopic.get(tp.id) ?? []).map((w) => (
                    <tr key={w.id}>
                      <td className="rtl">{w.hebrew}</td>
                      <td className="rtl"><Spellings form={w.singular} /></td>
                      <td className="rtl"><Spellings form={w.plural} /></td>
                      <td className="rtl">{join(w.singular, "arabic")}{w.plural ? " / " + join(w.plural, "arabic") : ""}</td>
                      <td className="ltr">{join(w.singular, "latin")}{w.plural ? " / " + join(w.plural, "latin") : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ))}
      <p className="rec-hint">{t("check_note")}</p>
    </section>
  );
}
