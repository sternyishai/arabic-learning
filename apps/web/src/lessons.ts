import type { Lesson } from "@arabic/lesson-types";
import lesson1 from "@arabic/lesson1";

/** Every lesson the site offers. To add one: create libs/lessons/lessonN, add it to package.json, list it here. */
export const LESSONS: Lesson[] = [lesson1];
