/** The shape every lesson module exports. Add a lesson by creating libs/lessons/lessonN with this shape. */

export interface Localized {
  en: string;
  he: string;
}

export interface WordForm {
  /** The Hebrew meaning of this form, when it differs from Word.hebrew (plurals: "בנות" for "בת") */
  hebrew?: string;
  /** The word written in Hebrew letters, as the teacher writes it */
  hebrew_letters: string;
  arabic: string;
  latin: string;
  /** URL of a short clip of the teacher saying this form, if there is one */
  audio?: string;
  /** URL of a clip of the Hebrew meaning of this form (Word.hebrew, or the plural's hebrew), if there is one */
  hebrew_audio?: string;
  /** Other words that are also a right answer (מיטה: تخت or فرشة) */
  also?: WordForm[];
}

export interface Word {
  id: string;
  topic: string;
  /** The Hebrew meaning, shown as the prompt */
  hebrew: string;
  singular: WordForm;
  plural: WordForm | null;
  note?: string;
}

export interface Topic extends Localized {
  id: string;
}

export interface Recording {
  title: Localized;
  url: string;
}

/** The part of a lesson the site lists before loading it (libs/lessons/lessonN/meta.ts) */
export interface LessonMeta {
  /** Stable id, also used in the URL and as the key for saved progress */
  id: string;
  number: number;
  title: Localized;
}

export interface Lesson extends LessonMeta {
  dialect: string;
  topics: Topic[];
  words: Word[];
  recordings: Recording[];
}
