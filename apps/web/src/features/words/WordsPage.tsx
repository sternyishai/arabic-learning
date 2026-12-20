import { useState } from "react";
import type { Word, WordForm } from "@arabic/lesson-types";
import { useLang } from "../../shared/i18n";
import { useLesson } from "../../lessons/LessonLayout";
import { freshShuffle } from "../../shared/shuffle";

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

/** How many past orders a new shuffle stays away from */
const HISTORY = 5;

/** One topic's table, with its own shuffle buttons */
function TopicWords({ title, words }: { title: string; words: Word[] }) {
  const { t } = useLang();
  /** null = lesson order; otherwise the shuffled order */
  const [order, setOrder] = useState<Word[] | null>(null);
  /** the last few orders shown, newest first */
  const [history, setHistory] = useState<Word[][]>([]);
  const rows = order ?? words;
  const shuffle = () => {
    // stay away from what is on screen, the lesson order and recent shuffles
    const next = freshShuffle(rows, (w) => w.id, [words, ...history]);
    setHistory([rows, ...history].slice(0, HISTORY));
    setOrder(next);
  };
  return (
    <div>
      <div className="topic-head">
        <div className="section-title">{t("words")} · {title}</div>
        <div className="words-tools">
          {/* always laid out, only hidden, so showing it never moves the shuffle button,
              which stays last, at the edge */}
          <button className={"btn" + (order ? "" : " is-hidden")} disabled={!order} aria-hidden={!order} onClick={() => setOrder(null)}>{t("original_order")}</button>
          <button className="btn" onClick={shuffle}>🔀 {t("shuffle_words")}</button>
        </div>
      </div>
      <div className="card">
        <div className="table-wrap">
          <table className="words">
            <thead>
              <tr><th>{t("th_hebrew")}</th><th>{t("th_singular")}</th><th>{t("th_plural")}</th><th>{t("th_arabic")}</th><th>{t("th_latin")}</th></tr>
            </thead>
            <tbody>
              {rows.map((w) => (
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
  );
}

export function WordsPage() {
  const { lesson } = useLesson();
  const { t, loc } = useLang();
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

      {lesson.topics.map((tp) => (
        <TopicWords
          // a new lesson starts in lesson order
          key={`${lesson.id}/${tp.id}`}
          title={loc(tp)}
          words={lesson.words.filter((w) => w.topic === tp.id)}
        />
      ))}
      <p className="rec-hint">{t("check_note")}</p>
    </section>
  );
}
