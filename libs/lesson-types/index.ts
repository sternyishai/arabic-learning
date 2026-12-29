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
  /** The lesson has sentence practice (Lesson.sentences), so the site shows its tab */
  hasSentences?: boolean;
  /** The lesson has ending tables (Lesson.endings), so the site shows their tab */
  hasEndings?: boolean;
}

/** One right way to say a sentence */
export interface SentenceAnswer {
  /** In Hebrew letters with nikud, as the teacher writes it: what the learner types */
  hebrew_letters: string;
  arabic: string;
  latin: string;
  /** URL of a clip of this answer, if there is one */
  audio?: string;
}

/** A Hebrew sentence to say (and write) in Arabic */
export interface Sentence {
  id: string;
  /** Which SentenceSet it belongs to */
  set: string;
  /** With nikud, so speech synthesis reads it right in hands-free practice */
  hebrew: string;
  /** Every right answer; the first is the main one */
  answers: SentenceAnswer[];
  /** Ids of the grammar rules (Lesson.rules) the sentence uses, shown as hints */
  rules: string[];
  /** Hebrew word → how the teacher writes it, the second hint */
  words: Record<string, string>;
}

/** A group of sentences, e.g. the practice sheet or the slides' exercises */
export interface SentenceSet extends Localized {
  id: string;
}

/** A grammar rule from the lesson, shown as a hint */
export interface GrammarRule extends Localized {
  /** A short example in Hebrew letters */
  example: string;
}

/** One of the 8 persons (אני, אתה…) and its ownership ending */
export interface Person {
  id: string;
  /** The Hebrew pronoun: אֲנִי */
  hebrew: string;
  pronoun: SentenceAnswer;
  /** The Hebrew "of" word: שֶׁלִּי */
  of: string;
  /** The ending added to the noun, in Hebrew letters */
  ending: string;
  /** English: my, your (m)… */
  en: string;
}

/** A noun with its form for every person */
export interface EndingNoun {
  id: string;
  /** Which SentenceSet it belongs to */
  set: string;
  hebrew: string;
  /** The Hebrew with "the": הַבַּיִת */
  the: string;
  word: SentenceAnswer;
  /** Person id → every right answer, the main one first */
  forms: Record<string, SentenceAnswer[]>;
}

export interface Endings {
  persons: Person[];
  nouns: EndingNoun[];
}

export interface Lesson extends LessonMeta {
  dialect: string;
  topics: Topic[];
  words: Word[];
  recordings: Recording[];
  /** Sentence practice, for lessons that have it */
  sentences?: Sentence[];
  sentenceSets?: SentenceSet[];
  rules?: Record<string, GrammarRule>;
  /** Ending tables (הטיות). Each form is also a sentence, with the id <noun id>-<person id> */
  endings?: Endings;
}
