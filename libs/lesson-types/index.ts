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

export interface Lesson {
  /** Stable id, also used as the key for saved progress */
  id: string;
  number: number;
  title: Localized;
  dialect: string;
  topics: Topic[];
  words: Word[];
  recordings: Recording[];
}
