import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export type Lang = "en" | "he";

const en = {
  title: "Arabic practice",
  nav_practice: "Practice", nav_lessons: "Lessons", nav_progress: "Progress",
  all: "All", singular: "Singular", plural: "Plural",
  rate_self: "Myself", rate_title: "Who rates your recording",
  how_say: "How do you say", how_say_plural: "How do you say (plural)",
  what_means: "What does it mean?", what_means_plural: "What does it mean? (plural)",
  dir_title: "Which side is shown and which you guess",
  dir_he_ar: "Hebrew → Arabic", dir_ar_he: "Arabic → Hebrew", dir_mix: "Mixed",
  record: "Record",
  hint_idle: "Tap to record, tap again to stop (stops by itself after 4s)",
  hint_recording: "Recording… tap to stop",
  hint_done: "Listen back, then check the answer, or record again",
  show_answer: "Show answer", get_rating: "Get rating", next_word: "Next word", prev_word: "Previous",
  try_memory: "Try from memory, or tap “Show answer”.",
  kbd_record: "Space record", kbd_show: "Enter show answer", kbd_rate: "1 2 3 rate", kbd_next: "→ next word", kbd_prev: "← previous word",
  mic_error: "Microphone not available: ",
  self_q: "How did you do?", self_miss: "Missed it", self_almost: "Almost", self_got: "Got it",
  saved: "Saved. ",
  gemini_waiting: "Gemini is listening…",
  gemini_heard: "Heard", gemini_wrong_word: "(not the target word)",
  gemini_key_intro: "Gemini listens to your recording and rates the pronunciation. Paste your own Gemini API key (free at aistudio.google.com/apikey). It stays in this browser and is sent only to Google.",
  gemini_key_placeholder: "Gemini API key", gemini_model: "Model", save: "Save",
  gemini_change_key: "Change Gemini key", gemini_remove_key: "Remove key",
  boxes: "New / weak|Learning|Okay|Good|Known",
  reset_progress: "Reset progress for this lesson", reset_confirm: "Delete all progress for this lesson?",
  progress_note: "Progress is saved in this browser only.",
  th_hebrew: "Hebrew", th_singular: "Singular", th_plural: "Plural", th_arabic: "Arabic", th_latin: "Latin",
  teacher_recordings: "Teacher recordings", words: "Words",
  shuffle_words: "Shuffle words", original_order: "Original order",
  show_all: "Show all", hide_all: "Hide all", hide_answer: "Hide answer", answer: "Answer",
  check_note: "Arabic script and Latin spellings were added by Claude: check them with your teacher.",
  go_home: "Back to practice",
  theme: "Theme", theme_light: "Light mode", theme_dark: "Dark mode",
  hands_free: "Hands-free",
  hands_free_title: "For the road: plays the word, plays the answer after a few seconds, and moves on by itself",
  nav_sentences: "Sentences",
  sent_hf_title: "For the road: reads the sentence, plays the answer after a few seconds, and moves on by itself",
  sent_hf_prompt: "Say it in Arabic",
  sent_prompt: "Write it in Arabic, in Hebrew letters with nikud",
  sent_placeholder: "Type here (the keyboard has the nikud)",
  sent_keyboard: "Nikud keyboard",
  sent_hint: "Hint", sent_more_hint: "More: words", sent_check: "Check",
  sent_exact: "Perfect! Letters and nikud ✓",
  sent_letters: "The letters are right, check the nikud",
  sent_wrong: "Not yet: compare with the answer",
  sent_legend: "Green: right · Yellow: nikud differs · Red: a letter is wrong or missing",
  sent_prev: "Previous", sent_next: "Next sentence", sent_in_order: "In order",
  sent_kbd: "Enter check · Enter again next sentence · Shift+Enter new line",
  sent_none: "This lesson has no sentences yet.",
  sent_shuffle: "Shuffle",
  sent_send_title: "Send to the teacher",
  sent_send_count: "Answers: {n}",
  sent_whatsapp: "WhatsApp", sent_pdf: "PDF",
  sent_clear: "Clear my answers", sent_clear_confirm: "Clear the answers saved for sending?",
  sent_pdf_note: "For a PDF, choose “Save as PDF” in the print window.",
  sent_report_title: "Arabic sentences", sent_q: "Sentence", sent_mine: "My answer", sent_answer: "Answer",
  sent_check_note: "Answers by Claude, in the teacher's spellings; the recording is a computer voice. Check them with your teacher.",
  nav_endings: "Endings",
  end_prompt: "Add the ending: write each form in Hebrew letters with nikud",
  end_show_endings: "Show endings", end_noun: "Noun", end_check_all: "Check all", end_show_all: "Show all answers",
  end_clear: "Start over", end_next: "Next noun", end_prev: "Previous noun", end_also: "also",
  end_score: "Right: {n} of {total}", end_one_by_one: "Practise these one by one, or send them to the teacher",
  end_kbd: "Enter checks the row and moves to the next one",
  end_none: "This lesson has no endings to practise.",
  hf_delay: "Answer after (seconds)", hf_stop: "Stop", hf_answer_in: "Answer in", hf_listen: "Listen…", hf_again: "Hear again",
  hf_build: "Build up", hf_build_title: "Start with 4 words and add 3 more after each round",
  hf_more_q: "Round done. Add 3 more words?", hf_more_yes: "+3 words", hf_more_no: "Not now",
};

const he: Partial<typeof en> = {
  title: "תרגול ערבית",
  nav_practice: "תרגול", nav_lessons: "שיעורים", nav_progress: "התקדמות",
  all: "הכל", singular: "יחיד", plural: "רבים",
  rate_self: "אני", rate_title: "מי מדרג את ההקלטה",
  how_say: "איך אומרים", how_say_plural: "איך אומרים ברבים",
  what_means: "מה זה אומר?", what_means_plural: "מה זה אומר? (רבים)",
  dir_title: "איזה צד מוצג ואיזה צריך לנחש",
  dir_he_ar: "עברית ← ערבית", dir_ar_he: "ערבית ← עברית", dir_mix: "מעורב",
  record: "הקלטה",
  hint_idle: "הקישו כדי להקליט, הקישו שוב כדי לעצור (נעצר לבד אחרי 4 שניות)",
  hint_recording: "מקליט… הקישו כדי לעצור",
  hint_done: "האזינו להקלטה, ואז בדקו את התשובה או הקליטו שוב",
  show_answer: "הצג תשובה", get_rating: "קבל ציון", next_word: "המילה הבאה", prev_word: "הקודמת",
  try_memory: "נסו מהזיכרון, או הקישו ״הצג תשובה״.",
  kbd_record: "רווח הקלטה", kbd_show: "Enter הצג תשובה", kbd_rate: "1 2 3 דירוג", kbd_next: "← המילה הבאה", kbd_prev: "→ המילה הקודמת",
  mic_error: "המיקרופון לא זמין: ",
  self_q: "איך הלך?", self_miss: "פספסתי", self_almost: "כמעט", self_got: "הצלחתי",
  saved: "נשמר. ",
  gemini_waiting: "Gemini מקשיב…",
  gemini_heard: "שמע", gemini_wrong_word: "(לא המילה המבוקשת)",
  gemini_key_intro: "Gemini מקשיב להקלטה ומדרג את ההגייה. הדביקו מפתח API משלכם של Gemini (בחינם ב־aistudio.google.com/apikey). המפתח נשמר רק בדפדפן הזה ונשלח רק לגוגל.",
  gemini_key_placeholder: "מפתח API של Gemini", gemini_model: "מודל", save: "שמור",
  gemini_change_key: "החלפת מפתח Gemini", gemini_remove_key: "מחיקת המפתח",
  boxes: "חדש / חלש|בלמידה|סביר|טוב|יודע",
  reset_progress: "איפוס ההתקדמות בשיעור הזה", reset_confirm: "למחוק את כל ההתקדמות בשיעור הזה?",
  progress_note: "ההתקדמות נשמרת רק בדפדפן הזה.",
  th_hebrew: "עברית", th_singular: "יחיד", th_plural: "רבים", th_arabic: "ערבית", th_latin: "תעתיק לטיני",
  teacher_recordings: "הקלטות של המורה", words: "מילים",
  shuffle_words: "ערבוב המילים", original_order: "סדר מקורי",
  show_all: "הצג הכל", hide_all: "הסתר הכל", hide_answer: "הסתר תשובה", answer: "תשובה",
  check_note: "הכתב הערבי והתעתיק הלטיני נוספו על ידי Claude: כדאי לבדוק אותם עם המורה.",
  go_home: "חזרה לתרגול",
  theme: "ערכת צבעים", theme_light: "מצב בהיר", theme_dark: "מצב כהה",
  hands_free: "ללא ידיים",
  hands_free_title: "לדרך: אומר את המילה, משמיע את התשובה אחרי כמה שניות, וממשיך לבד",
  nav_sentences: "משפטים",
  sent_hf_title: "לדרך: מקריא את המשפט, משמיע את התשובה אחרי כמה שניות, וממשיך לבד",
  sent_hf_prompt: "אמרו בערבית",
  sent_prompt: "כתבו בערבית, באותיות עבריות עם ניקוד",
  sent_placeholder: "הקלידו כאן (במקלדת יש ניקוד)",
  sent_keyboard: "מקלדת ניקוד",
  sent_hint: "רמז", sent_more_hint: "רמז נוסף: מילים", sent_check: "בדיקה",
  sent_exact: "מושלם! אותיות וניקוד ✓",
  sent_letters: "האותיות נכונות, בדקו את הניקוד",
  sent_wrong: "עוד לא: השוו לתשובה",
  sent_legend: "ירוק: נכון · צהוב: הניקוד שונה · אדום: אות שגויה או חסרה",
  sent_prev: "הקודם", sent_next: "המשפט הבא", sent_in_order: "לפי הסדר",
  sent_kbd: "Enter בדיקה · Enter שוב למשפט הבא · Shift+Enter שורה חדשה",
  sent_none: "בשיעור הזה עוד אין משפטים.",
  sent_shuffle: "ערבוב",
  sent_send_title: "שליחה למורה",
  sent_send_count: "תשובות: {n}",
  sent_whatsapp: "וואטסאפ", sent_pdf: "PDF",
  sent_clear: "מחיקת התשובות", sent_clear_confirm: "למחוק את התשובות שנשמרו לשליחה?",
  sent_pdf_note: "ל־PDF בוחרים „שמירה כ־PDF” בחלון ההדפסה.",
  sent_report_title: "משפטים בערבית", sent_q: "משפט", sent_mine: "התשובה שלי", sent_answer: "תשובה",
  sent_check_note: "התשובות נכתבו על ידי Claude באיות של המורה, וההקלטה היא קול ממוחשב: כדאי לבדוק עם המורה.",
  nav_endings: "הטיות",
  end_prompt: "הוסיפו את הסיומת: כתבו כל צורה באותיות עבריות עם ניקוד",
  end_show_endings: "הצגת הסיומות", end_noun: "שם עצם", end_check_all: "בדיקת הכל", end_show_all: "הצג את כל התשובות",
  end_clear: "מההתחלה", end_next: "המילה הבאה", end_prev: "הקודמת", end_also: "גם",
  end_score: "נכון: {n} מתוך {total}", end_one_by_one: "לתרגל אותן אחת־אחת, או לשלוח למורה",
  end_kbd: "Enter בודק את השורה ועובר לשורה הבאה",
  end_none: "בשיעור הזה אין הטיות לתרגול.",
  hf_delay: "התשובה אחרי (שניות)", hf_stop: "עצירה", hf_answer_in: "התשובה בעוד", hf_listen: "הקשיבו…", hf_again: "שוב בערבית",
  hf_build: "בהדרגה", hf_build_title: "מתחילים עם 4 מילים ומוסיפים עוד 3 אחרי כל סבב",
  hf_more_q: "סיימתם סבב. להוסיף עוד 3 מילים?", hf_more_yes: "עוד 3 מילים", hf_more_no: "לא עכשיו",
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
