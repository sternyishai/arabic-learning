import { useCallback, useState } from "react";
import { useLang, type Key } from "./i18n";
import { useHashTab } from "./hashTab";
import { LESSONS } from "./lessons";
import { loadProgress, saveProgress, type Progress } from "./progress";
import { Seg } from "./components/Seg";
import { PracticeTab } from "./components/PracticeTab";
import { LessonsTab } from "./components/LessonsTab";
import { ProgressTab } from "./components/ProgressTab";

type Tab = "practice" | "lessons" | "progress";
const TAB_IDS: readonly Tab[] = ["practice", "lessons", "progress"];
const TABS: { id: Tab; label: Key }[] = [
  { id: "practice", label: "nav_practice" },
  { id: "lessons", label: "nav_lessons" },
  { id: "progress", label: "nav_progress" },
];

export function App() {
  const { lang, setLang, t, loc } = useLang();
  const [tab, setTab] = useHashTab(TAB_IDS, "practice");
  const [lessonId, setLessonId] = useState(() => {
    const saved = localStorage.getItem("lesson");
    return LESSONS.some((l) => l.id === saved) ? saved! : LESSONS[0].id;
  });
  const lesson = LESSONS.find((l) => l.id === lessonId)!;
  const [progress, setProgressState] = useState<Progress>(() => loadProgress(lessonId));

  const chooseLesson = (id: string) => {
    localStorage.setItem("lesson", id);
    setLessonId(id);
    setProgressState(loadProgress(id));
  };
  const setProgress = useCallback((p: Progress) => {
    saveProgress(lesson.id, p);
    setProgressState(p);
  }, [lesson.id]);

  return (
    <>
      <header>
        <h1>{t("title")}</h1>
        {LESSONS.length > 1 ? (
          <select className="lesson-pick" value={lessonId} onChange={(e) => chooseLesson(e.target.value)}>
            {LESSONS.map((l) => <option key={l.id} value={l.id}>{loc(l.title)}</option>)}
          </select>
        ) : null}
        <div id="lang">
          <Seg options={[{ value: "en", label: "EN" }, { value: "he", label: "עב" }]} value={lang} onChange={setLang} />
        </div>
        <nav>
          {TABS.map((x) => (
            <button key={x.id} className={tab === x.id ? "active" : ""} onClick={() => setTab(x.id)}>{t(x.label)}</button>
          ))}
        </nav>
      </header>
      <main>
        {tab === "practice" && <PracticeTab key={lesson.id} lesson={lesson} progress={progress} setProgress={setProgress} />}
        {tab === "lessons" && <LessonsTab lesson={lesson} />}
        {tab === "progress" && <ProgressTab lesson={lesson} progress={progress} setProgress={setProgress} />}
      </main>
    </>
  );
}
