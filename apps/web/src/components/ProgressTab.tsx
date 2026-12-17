import type { Lesson, Word } from "@arabic/lesson-types";
import { useLang } from "../i18n";
import { clearProgress, type Progress } from "../progress";

const COLORS = ["#d9d2c7", "#e8c27a", "#c9d97a", "#7fbf9f", "#1f6f5c"];

export function ProgressTab({ lesson, progress, setProgress }: {
  lesson: Lesson; progress: Progress; setProgress: (p: Progress) => void;
}) {
  const { t } = useLang();
  const names = t("boxes").split("|");
  const boxes: Word[][] = names.map(() => []);
  lesson.words.forEach((w) => boxes[progress[w.id]?.box ?? 0].push(w));
  const total = lesson.words.length;

  const reset = () => {
    if (!confirm(t("reset_confirm"))) return;
    clearProgress(lesson.id);
    setProgress({});
  };

  return (
    <section>
      <div className="bar">
        {boxes.map((b, i) => <div key={i} style={{ width: `${(b.length / total) * 100}%`, background: COLORS[i] }} />)}
      </div>
      {boxes.map((b, i) => b.length > 0 && (
        <div className="box" key={i}>
          <h3>{names[i]} · {b.length}</h3>
          <div className="chips">
            {b.map((w) => (
              <span className="chip" key={w.id}><bdi>{w.singular.latin}</bdi><bdi className="h" dir="rtl">{w.hebrew}</bdi></span>
            ))}
          </div>
        </div>
      ))}
      <p className="rec-hint">{t("progress_note")}</p>
      <div className="footer-tools">
        <button className="link-btn" onClick={reset}>{t("reset_progress")}</button>
      </div>
    </section>
  );
}
