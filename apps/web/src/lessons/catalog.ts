import type { Lesson, LessonMeta } from "@arabic/lesson-types";
import lesson1 from "@arabic/lesson1/meta";
import lesson2 from "@arabic/lesson2/meta";
import lesson3 from "@arabic/lesson3/meta";

export interface LessonEntry extends LessonMeta {
  /** Loads the full lesson. A dynamic import(), so Vite puts each lesson in its own chunk,
   *  fetched only when someone opens that lesson. */
  load: () => Promise<Lesson>;
}

/** Every lesson the site offers. To add one: create libs/lessons/lessonN (index.ts + meta.ts),
 *  add it to apps/web/package.json, and list it here. */
export const LESSONS: LessonEntry[] = [
  { ...lesson1, load: () => import("@arabic/lesson1").then((m) => m.default) },
  { ...lesson2, load: () => import("@arabic/lesson2").then((m) => m.default) },
  { ...lesson3, load: () => import("@arabic/lesson3").then((m) => m.default) },
];

export const findLesson = (id: string | undefined) => LESSONS.find((l) => l.id === id);

const LAST_LESSON = "lesson";

/** The lesson to open at #/ : the last one visited, else the first. */
export function lastLessonId(): string {
  return findLesson(localStorage.getItem(LAST_LESSON) ?? undefined)?.id ?? LESSONS[0].id;
}

export function rememberLesson(id: string): void {
  localStorage.setItem(LAST_LESSON, id);
}
