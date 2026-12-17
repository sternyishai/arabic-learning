import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export type Lang = "en" | "he";

const en = {
  title: "Arabic practice",
  nav_practice: "Practice", nav_lessons: "Lessons", nav_progress: "Progress",
  all: "All", singular: "Singular", plural: "Plural",
  how_say: "How do you say", how_say_plural: "How do you say the plural of",
  record: "Record",
  hint_idle: "Tap to record, tap again to stop (stops by itself after 4s)",
  hint_recording: "Recording… tap to stop",
  hint_done: "Listen back, then check the answer, or record again",
  show_answer: "Show answer", next_word: "Next word →",
  try_memory: "Try from memory, or tap “Show answer”.",
  mic_error: "Microphone not available: ",
  self_q: "How did you do?", self_miss: "Missed it", self_almost: "Almost", self_got: "Got it",
  saved: "Saved. ",
  boxes: "New / weak|Learning|Okay|Good|Known",
  reset_progress: "Reset progress for this lesson", reset_confirm: "Delete all progress for this lesson?",
  progress_note: "Progress is saved in this browser only.",
  th_hebrew: "Hebrew", th_singular: "Singular", th_plural: "Plural", th_arabic: "Arabic", th_latin: "Latin",
  teacher_recordings: "Teacher recordings", words: "Words",
  check_note: "Arabic script and Latin spellings were added by Claude: check them with your teacher.",
};

const he: Partial<typeof en> = {
  title: "תרגול ערבית",
  nav_practice: "תרגול", nav_lessons: "שיעורים", nav_progress: "התקדמות",
  all: "הכל", singular: "יחיד", plural: "רבים",
  how_say: "איך אומרים", how_say_plural: "איך אומרים ברבים",
  record: "הקלטה",
  hint_idle: "הקישו כדי להקליט, הקישו שוב כדי לעצור (נעצר לבד אחרי 4 שניות)",
  hint_recording: "מקליט… הקישו כדי לעצור",
  hint_done: "האזינו להקלטה, ואז בדקו את התשובה או הקליטו שוב",
  show_answer: "הצג תשובה", next_word: "המילה הבאה ←",
  try_memory: "נסו מהזיכרון, או הקישו ״הצג תשובה״.",
  mic_error: "המיקרופון לא זמין: ",
  self_q: "איך הלך?", self_miss: "פספסתי", self_almost: "כמעט", self_got: "הצלחתי",
  saved: "נשמר. ",
  boxes: "חדש / חלש|בלמידה|סביר|טוב|יודע",
  reset_progress: "איפוס ההתקדמות בשיעור הזה", reset_confirm: "למחוק את כל ההתקדמות בשיעור הזה?",
  progress_note: "ההתקדמות נשמרת רק בדפדפן הזה.",
  th_hebrew: "עברית", th_singular: "יחיד", th_plural: "רבים", th_arabic: "ערבית", th_latin: "תעתיק לטיני",
  teacher_recordings: "הקלטות של המורה", words: "מילים",
  check_note: "הכתב הערבי והתעתיק הלטיני נוספו על ידי Claude: כדאי לבדוק אותם עם המורה.",
};

export type Key = keyof typeof en;
const STRINGS: Record<Lang, Partial<typeof en>> = { en, he };

interface LangCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: Key) => string;
  /** Pick the right side of a { en, he } pair */
  loc: (v: { en: string; he: string }) => string;
}

const Ctx = createContext<LangCtx | null>(null);

function initialLang(): Lang {
  const saved = localStorage.getItem("lang");
  if (saved === "en" || saved === "he") return saved;
  return navigator.language.startsWith("he") ? "he" : "en";
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "he" ? "rtl" : "ltr";
  }, [lang]);
  const setLang = useCallback((l: Lang) => {
    localStorage.setItem("lang", l);
    setLangState(l);
  }, []);
  const t = useCallback((key: Key) => STRINGS[lang][key] ?? en[key], [lang]);
  const loc = useCallback((v: { en: string; he: string }) => v[lang], [lang]);
  return <Ctx.Provider value={{ lang, setLang, t, loc }}>{children}</Ctx.Provider>;
}

export function useLang(): LangCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useLang must be used inside <LangProvider>");
  return ctx;
}
