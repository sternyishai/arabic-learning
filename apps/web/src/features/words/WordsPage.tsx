import { useState } from "react";
import { Eye, EyeOff, Shuffle, Volume2 } from "lucide-react";
import type { Word, WordForm } from "@arabic/lesson-types";
import { useLang } from "../../shared/i18n";
import { useLesson } from "../../lessons/LessonLayout";
import { freshShuffle } from "../../shared/shuffle";

/** Plays a word clip on click; one shared player so clips never overlap */
const player = new Audio();
function PlayBtn({ src }: { src?: string }) {
  if (!src) return null;
  return (
    <button className="play-btn" title="▶" aria-label="▶" onClick={() => { player.src = src; player.play(); }}><Volume2 className="icon" /></button>
  );
}

/** The form and any other right answers, e.g. تخت / فرشة */
const options = (f: WordForm | null) => (f ? [f, ...(f.also ?? [])] : []);
const join = (f: WordForm | null, key: "arabic" | "latin") => options(f).map((o) => o[key]).join(" · ");

/** Hebrew letters with a play button for each right answer */
function Spellings({ form }: { form: WordForm | null }) {
  return <>{options(form).map((o, i) => (
    <span key={o.arabic}>{i > 0 && " · "}<span lang="he">{o.hebrew_letters}</span> <PlayBtn src={o.audio} /></span>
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
  /** ids of the words whose answer (spellings and recordings) is covered */
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const toggle = (id: string) => {
    const next = new Set(hidden);
    if (!next.delete(id)) next.add(id);
    setHidden(next);
  };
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
          <button className="btn" disabled={hidden.size === words.length} onClick={() => setHidden(new Set(words.map((w) => w.id)))}><EyeOff className="icon" /> {t("hide_all")}</button>
          <button className="btn" disabled={hidden.size === 0} onClick={() => setHidden(new Set())}><Eye className="icon" /> {t("show_all")}</button>
          <button className={"btn" + (order ? "" : " is-hidden")} disabled={!order} aria-hidden={!order} onClick={() => setOrder(null)}>{t("original_order")}</button>
          <button className="btn" onClick={shuffle}><Shuffle className="icon" /> {t("shuffle_words")}</button>
        </div>
      </div>
      <div className="card">
        <div className="table-wrap">
          <table className="words">
            <thead>
              <tr><th aria-label={t("answer")} /><th>{t("th_hebrew")}</th><th>{t("th_singular")}</th><th>{t("th_plural")}</th><th>{t("th_arabic")}</th><th>{t("th_latin")}</th></tr>
            </thead>
            <tbody>
              {rows.map((w) => {
                const isHidden = hidden.has(w.id);
                return (
                  <tr key={w.id} className={isHidden ? "is-covered" : undefined}>
                    <td className="row-toggle">
                      <button className="play-btn" title={t(isHidden ? "show_answer" : "hide_answer")} aria-label={t(isHidden ? "show_answer" : "hide_answer")}
                        onClick={() => toggle(w.id)}>{isHidden ? <Eye className="icon" /> : <EyeOff className="icon" />}</button>
                    </td>
                    <td className="rtl" lang="he">{w.hebrew}</td>
                    {/* the answer stays laid out while covered, so columns never change width;
                        inert keeps its play buttons out of reach until it is shown */}
                    {[
                      ["rtl", <Spellings form={w.singular} />],
                      ["rtl", <Spellings form={w.plural} />],
                      ["rtl", <>{join(w.singular, "arabic")}{w.plural ? " / " + join(w.plural, "arabic") : ""}</>],
                      ["ltr", <>{join(w.singular, "latin")}{w.plural ? " / " + join(w.plural, "latin") : ""}</>],
                    ].map(([dir, content], i) => (
                      <td key={i} className={dir + " answer"} onClick={isHidden ? () => toggle(w.id) : undefined}>
                        <span className="ans" inert={isHidden}>{content}</span>
                      </td>
                    ))}
                  </tr>
                );
              })}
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
