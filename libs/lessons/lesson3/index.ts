import type { EndingNoun, Endings, GrammarRule, Lesson, Person, Sentence, SentenceSet, Word, WordForm } from "@arabic/lesson-types";
import data from "./words.json";
import endingsData from "./endings.json";
import sentenceData from "./sentences.json";
import meta from "./meta";

// audio/words/<word id>.mp3, <word id>-pl.mp3 for the plural; a second right answer ("also") adds -2
const clips = import.meta.glob<string>("./audio/words/*.mp3", { eager: true, query: "?url", import: "default" });
const clip = (name: string) => clips[`./audio/words/${name}.mp3`];
const withClips = (form: WordForm, name: string): WordForm => ({
  ...form,
  audio: clip(name),
  also: form.also?.map((f, i) => ({ ...f, audio: clip(`${name}-${i + 2}`) })),
});
const words = (data.words as Word[]).map((w) => ({
  ...w,
  singular: withClips(w.singular, w.id),
  plural: w.plural && withClips(w.plural, `${w.id}-pl`),
}));

// audio/sentences/<sentence id>.mp3 for the first answer, <sentence id>-2.mp3 for the second.
// A noun with an ending is a sentence too, with the id <noun id>-<person id>.
const sentenceClips = import.meta.glob<string>("./audio/sentences/*.mp3", { eager: true, query: "?url", import: "default" });
const withAudio = (s: Sentence): Sentence => ({
  ...s,
  answers: s.answers.map((a, i) => ({ ...a, audio: sentenceClips[`./audio/sentences/${s.id}${i ? `-${i + 1}` : ""}.mp3`] })),
});

const persons = endingsData.persons as Person[];
const nouns = endingsData.nouns as EndingNoun[];

const LONG = new Set(["she", "we", "you-pl", "they"]);
const bare = (he: string) => he.replace(/[\u0591-\u05BD\u05BF-\u05C7]/g, "");

/** "הַדּוֹד (מִצַּד הָאָב)" + "שֶׁלִּי" → "הַדּוֹד שֶׁלִּי (מִצַּד הָאָב)" */
const withOwner = (the: string, of: string) => the.replace(/(?= \()|$/, ` ${of}`);

/** Every noun with every ending, so sentence practice (hints, hands-free, sending) has them too */
const endingSentences: Sentence[] = nouns.flatMap((n) => persons.map((p) => ({
  id: `${n.id}-${p.id}`,
  set: n.set,
  hebrew: withOwner(n.the, p.of),
  answers: n.forms[p.id],
  rules: n.word.hebrew_letters.endsWith("ה") ? ["suffix", "t_link", ...(LONG.has(p.id) ? ["stress"] : [])] : ["suffix", ...(LONG.has(p.id) ? ["long"] : [])],
  words: { [bare(n.hebrew)]: n.word.hebrew_letters, [bare(p.of)]: `־${p.ending}` },
})));

const sentences = [...endingSentences, ...(sentenceData.sentences as unknown as Sentence[])].map(withAudio);

/** The numbers of the slides' exercise (23 to 123,456) and of the practice sheet (1 to 1437) as word
 *  cards too, from the same answers. number-01 to -04 are the slides' worked examples, not part of the exercise. */
const EXAMPLES = new Set(["number-01", "number-02", "number-03", "number-04"]);
const NUMBER_TOPICS: Record<string, string> = { numbers: "exercise", "num-sheet": "num-sheet" };
const numberCards: Word[] = sentences.filter((s) => NUMBER_TOPICS[s.set] && !EXAMPLES.has(s.id)).map((s) => {
  const [main, ...also] = s.answers;
  return {
    id: s.id.replace("number-", "exercise-"),
    topic: NUMBER_TOPICS[s.set],
    hebrew: s.hebrew,
    singular: also.length ? { ...main, also } : main,
    plural: null,
  };
});

const endings: Endings = { persons, nouns };

const lesson: Lesson = {
  ...meta,
  dialect: data.dialect,
  topics: [
    { id: "nouns", en: "New nouns", he: "שמות עצם חדשים" },
    { id: "adjectives", en: "Adjectives", he: "תארים" },
    { id: "numbers", en: "Numbers 0–20", he: "מספרים 0–20" },
    { id: "short", en: "Numbers before a noun", he: "מספר לפני שם עצם" },
    { id: "big", en: "Tens to thousands", he: "עשרות, מאות ואלפים" },
    { id: "exercise", en: "Numbers exercise", he: "תרגול המספרים" },
    { id: "num-sheet", en: "Numbers: practice sheet", he: "מספרים: דף תרגול" },
    { id: "ordinals", en: "First, second…", he: "ראשון, שני…" },
    { id: "times", en: "\"Time\" phrases and words", he: "פעם ראשונה, ועוד מילים" },
    { id: "weapons", en: "Weapons", he: "אמל״ח" },
    { id: "people", en: "People", he: "דמויות" },
    { id: "actions", en: "Actions", he: "פעולות" },
    { id: "general", en: "General (security)", he: "כללי (ביטחון)" },
    { id: "crime", en: "Terror and crime", he: "פח״ע ופלילים" },
    { id: "orgs", en: "Organisations", he: "ארגונים" },
  ],
  words: [...words, ...numberCards],
  recordings: [],
  sentences,
  sentenceSets: sentenceData.sets as SentenceSet[],
  rules: sentenceData.rules as Record<string, GrammarRule>,
  endings,
};

export default lesson;
