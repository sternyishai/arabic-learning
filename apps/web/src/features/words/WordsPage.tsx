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
                      <td className="rtl">{w.singular.hebrew_letters} <PlayBtn src={w.singular.audio} /></td>
                      <td className="rtl">{w.plural?.hebrew_letters ?? ""} <PlayBtn src={w.plural?.audio} /></td>
                      <td className="rtl">{w.singular.arabic}{w.plural ? " / " + w.plural.arabic : ""}</td>
                      <td className="ltr">{w.singular.latin}{w.plural ? " / " + w.plural.latin : ""}</td>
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
