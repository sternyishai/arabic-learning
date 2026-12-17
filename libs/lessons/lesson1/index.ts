import type { Lesson, Word } from "@arabic/lesson-types";
import data from "./words.json";

// Short clips of the teacher saying each word: audio/words/<word id>.mp3 for the
// singular, <word id>-pl.mp3 for the plural.
const clips = import.meta.glob<string>("./audio/words/*.mp3", { eager: true, query: "?url", import: "default" });
const clip = (name: string) => clips[`./audio/words/${name}.mp3`];

const words = (data.words as Word[]).map((w) => ({
  ...w,
  singular: { ...w.singular, audio: clip(w.id) },
  plural: w.plural && { ...w.plural, audio: clip(`${w.id}-pl`) },
}));

const lesson: Lesson = {
  id: "lesson1",
  number: 1,
  title: { en: "Lesson 1 · Family and house", he: "שיעור 1 · משפחה ובית" },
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
