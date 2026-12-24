import type { GrammarRule, Lesson, Sentence, SentenceSet, Word, WordForm } from "@arabic/lesson-types";
import data from "./words.json";
import sentenceData from "./sentences.json";
import meta from "./meta";

// Short clips of the teacher saying each word: audio/words/<word id>.mp3 for the
// singular, <word id>-pl.mp3 for the plural. A second right answer ("also") adds -2:
// <word id>-2.mp3, <word id>-pl-2.mp3.
const clips = import.meta.glob<string>("./audio/words/*.mp3", { eager: true, query: "?url", import: "default" });
const clip = (name: string) => clips[`./audio/words/${name}.mp3`];

// The Hebrew side, for hands-free practice: audio/words-he/<word id>.mp3 says the Hebrew
// meaning, <word id>-pl.mp3 the plural's. A word with no clip is read by speech synthesis.
const heClips = import.meta.glob<string>("./audio/words-he/*.mp3", { eager: true, query: "?url", import: "default" });
const heClip = (name: string) => heClips[`./audio/words-he/${name}.mp3`];

const withAudio = (form: WordForm, name: string): WordForm => ({
  ...form,
  audio: clip(name),
  hebrew_audio: heClip(name),
  also: form.also?.map((f, i) => ({ ...f, audio: clip(`${name}-${i + 2}`) })),
});

const words = (data.words as Word[]).map((w) => ({
  ...w,
  singular: withAudio(w.singular, w.id),
  plural: w.plural && withAudio(w.plural, `${w.id}-pl`),
}));

// Sentence practice: audio/sentences/<sentence id>.mp3 says the first answer,
// <sentence id>-2.mp3 the second, and so on.
const sentenceClips = import.meta.glob<string>("./audio/sentences/*.mp3", { eager: true, query: "?url", import: "default" });
const sentences: Sentence[] = (sentenceData.sentences as unknown as Sentence[]).map((s) => ({
  ...s,
  answers: s.answers.map((a, i) => ({ ...a, audio: sentenceClips[`./audio/sentences/${s.id}${i ? `-${i + 1}` : ""}.mp3`] })),
}));

const lesson: Lesson = {
  ...meta,
  dialect: data.dialect,
  topics: [
    { id: "village", en: "Buildings and businesses", he: "מבנים ועסקים" },
    { id: "jobs", en: "Professions", he: "בעלי מקצוע" },
    { id: "landscape", en: "Street and landscape", he: "פריטי נוף" },
    { id: "more", en: "More words", he: "מילים נוספות" },
  ],
  words,
  recordings: [
    {
      title: { en: "The village · Hebrew → Arabic", he: "הכפר · מעברית לערבית" },
      url: new URL("./audio/village-he-to-ar.m4a", import.meta.url).href,
    },
    {
      title: { en: "The village · Arabic → Hebrew", he: "הכפר · מערבית לעברית" },
      url: new URL("./audio/village-ar-to-he.m4a", import.meta.url).href,
    },
  ],
  sentences,
  sentenceSets: sentenceData.sets as SentenceSet[],
  rules: sentenceData.rules as Record<string, GrammarRule>,
};

export default lesson;
