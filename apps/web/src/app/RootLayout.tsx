import { NavLink, Outlet, useLocation, useNavigate, useNavigation, useParams } from "react-router";
import { Moon, Sun } from "lucide-react";
import { useLang, type Key } from "../shared/i18n";
import { Picker } from "../shared/Picker";
import { Seg } from "../shared/Seg";
import { useTheme } from "../shared/theme";
import { findLesson, LESSONS } from "../lessons/catalog";

const TABS: { path: string; label: Key; needs?: "hasSentences" | "hasEndings" }[] = [
  { path: "practice", label: "nav_practice" },
  { path: "endings", label: "nav_endings", needs: "hasEndings" },
  { path: "sentences", label: "nav_sentences", needs: "hasSentences" },
  { path: "words", label: "nav_lessons" },
  { path: "progress", label: "nav_progress" },
];

/** The header and the page under it. <Outlet /> renders whichever child route matched. */
export function RootLayout() {
  const { lang, setLang, t, loc } = useLang();
  const { theme, setTheme } = useTheme();
  const { lessonId } = useParams();           // set while the URL is under /:lessonId
  const lesson = findLesson(lessonId);
  const known = !!lesson;
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const loading = useNavigation().state === "loading"; // a loader or a lazy page is still fetching

  // Switching lesson keeps the open page: #/lesson1/progress → #/lesson2/progress.
  // The search (?topic=…) is dropped, since topics differ between lessons.
  // A lesson without that page (no sentences, no endings) opens on practice instead.
  const page = pathname.split("/")[2] ?? "practice";
  const chooseLesson = (id: string) => {
    const needs = TABS.find((x) => x.path === page)?.needs;
    navigate(`/${id}/${needs && !findLesson(id)?.[needs] ? "practice" : page}`);
  };

  return (
    <>
      <div className={`route-loading ${loading ? "on" : ""}`} />
      <header>
        <h1>{t("title")}</h1>
        {LESSONS.length > 1 && known ? (
          <Picker className="lesson-pick" value={lessonId!} onChange={chooseLesson} dir={lang === "he" ? "rtl" : "ltr"}
            ariaLabel={t("nav_lessons")} options={LESSONS.map((l) => ({ value: l.id, label: loc(l.title) }))} />
        ) : null}
        <div id="lang">
          <Seg options={[{ value: "en", label: "EN" }, { value: "he", label: "עב" }]} value={lang} onChange={setLang} />
        </div>
        <Seg title={t("theme")} value={theme} onChange={setTheme} options={[
          { value: "light", label: <Sun className="icon" />, ariaLabel: t("theme_light") },
          { value: "dark", label: <Moon className="icon" />, ariaLabel: t("theme_dark") },
        ]} />
        {known && (
          <nav>
            {/* NavLink adds class="active" when its URL matches */}
            {TABS.filter((x) => !x.needs || lesson?.[x.needs]).map((x) => <NavLink key={x.path} to={`/${lessonId}/${x.path}`}>{t(x.label)}</NavLink>)}
          </nav>
        )}
      </header>
      <main>
        <Outlet />
      </main>
    </>
  );
}
