/**
 * Which way a word is asked: "he" shows the Hebrew and asks for the Arabic (recall),
 * "ar" shows the Arabic, plays it, and asks what it means in Hebrew (recognition).
 */
export type Direction = "he" | "ar";

const KEY = "wordsDirection";

export function loadDirection(): Direction {
  return localStorage.getItem(KEY) === "ar" ? "ar" : "he";
}

export function saveDirection(d: Direction): void {
  localStorage.setItem(KEY, d);
}
