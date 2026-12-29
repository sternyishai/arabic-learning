import type { LessonMeta } from "@arabic/lesson-types";

/** What the site needs to list this lesson without loading its words and audio. */
const meta: LessonMeta = {
  id: "lesson3",
  number: 3,
  title: { en: "Lesson 3 · Endings and numbers", he: "שיעור 3 · הקניין והמספרים" },
  hasSentences: true,
  hasEndings: true,
};

export default meta;
