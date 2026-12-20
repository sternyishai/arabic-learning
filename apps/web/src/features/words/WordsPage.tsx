import type { WordForm } from "@arabic/lesson-types";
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
        <div key={tp.id}>
          <div className="section-title">{t("words")} · {loc(tp)}</div>
          <div className="card">
            <div className="table-wrap">
              <table className="words">
                <thead>
                  <tr><th>{t("th_hebrew")}</th><th>{t("th_singular")}</th><th>{t("th_plural")}</th><th>{t("th_arabic")}</th><th>{t("th_latin")}</th></tr>
                </thead>
                <tbody>
                  {lesson.words.filter((w) => w.topic === tp.id).map((w) => (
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
