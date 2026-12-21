import type { Lesson, Word, WordForm } from "@arabic/lesson-types";
import data from "./words.json";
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

const lesson: Lesson = {
  ...meta,
  dialect: data.dialect,
  topics: [
    { id: "family", en: "Family", he: "משפחה" },
    { id: "house", en: "House", he: "בית" },
  ],
  words,
  recordings: [
    {
      title: { en: "Family · Hebrew → Arabic", he: "משפחה · מעברית לערבית" },
      url: new URL("./audio/family-he-to-ar.m4a", import.meta.url).href,
    },
    {
      title: { en: "Family · Arabic → Hebrew", he: "משפחה · מערבית לעברית" },
      url: new URL("./audio/family-ar-to-he.m4a", import.meta.url).href,
    },
    {
      title: { en: "House · Hebrew → Arabic", he: "הבית · מעברית לערבית" },
      url: new URL("./audio/house-he-to-ar.m4a", import.meta.url).href,
    },
    {
      title: { en: "House · Arabic → Hebrew", he: "הבית · מערבית לעברית" },
      url: new URL("./audio/house-ar-to-he.m4a", import.meta.url).href,
    },
  ],
};

export default lesson;
