import type { Word } from "@arabic/lesson-types";
import { toWav16k } from "./recorder";

export const DEFAULT_MODEL = "gemini-3.8-flash";

export interface GeminiSettings {
  key: string;
  model: string;
}

export function loadGeminiSettings(): GeminiSettings {
  return { key: localStorage.getItem("gemini_key") ?? "", model: localStorage.getItem("gemini_model") || DEFAULT_MODEL };
}

export function saveGeminiSettings(s: GeminiSettings): void {
  if (s.key) localStorage.setItem("gemini_key", s.key);
  else localStorage.removeItem("gemini_key");
  localStorage.setItem("gemini_model", s.model || DEFAULT_MODEL);
}

export interface GeminiRating {
  heard: string;
  correct_word: boolean;
  score: number;
  good: string;
  fix: string;
}

const SCHEMA = {
  type: "OBJECT",
  properties: {
    heard: { type: "STRING", description: "What you actually heard, in Latin letters" },
    correct_word: { type: "BOOLEAN", description: "Was it the target word?" },
    score: { type: "INTEGER", description: "Pronunciation score 1-10" },
    good: { type: "STRING", description: "One sound that was pronounced well" },
    fix: { type: "STRING", description: "The one sound to fix, and how to make it" },
  },
  required: ["heard", "correct_word", "score", "good", "fix"],
};

// Same prompt as libs/python/arabic_core/graders.py
function prompt(word: Word, plural: boolean, dialect: string): string {
  const form = plural ? word.plural! : word.singular;
  const label = plural ? "the plural of " : "";
  return (
    `You are a strict but kind pronunciation coach for ${dialect}. ` +
    `The learner (a Hebrew speaker) tried to say ${label}'${word.hebrew}': ` +
    [form, ...(form.also ?? [])].map((f) => `${f.arabic} (${f.latin}, Hebrew letters: ${f.hebrew_letters})`).join(" or ") +
    (form.also?.length ? " (either word is correct). " : ". ") +
    "Listen to the AUDIO itself and judge the PRONUNCIATION sound by sound: " +
    "throat letters (ع ح خ غ ه), ق, emphatic letters (ص ض ط ظ), vowel length, stress. " +
    "Hebrew speakers often say ח for both ح and خ, א for ع, and miss emphatics - listen for that. " +
    "Do not penalize normal Levantine dialect features. " +
    "Score 9-10 = sounds native, 7-8 = clear with small issues, 5-6 = understandable but a key sound is wrong, " +
    "1-4 = wrong word or hard to understand. Keep 'good' and 'fix' to one short sentence each."
  );
}

function base64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export async function rateWithGemini(
  settings: GeminiSettings, word: Word, plural: boolean, dialect: string, audio: Blob,
): Promise<GeminiRating> {
  const body = {
    contents: [{ parts: [
      { text: prompt(word, plural, dialect) },
      { inlineData: { mimeType: "audio/wav", data: base64(await toWav16k(audio)) } },
    ] }],
    generationConfig: { responseMimeType: "application/json", responseSchema: SCHEMA },
  };
  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(settings.model)}:generateContent`,
    { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": settings.key }, body: JSON.stringify(body) },
  );
  if (!r.ok) throw new Error(`Gemini error ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const data = await r.json();
  return JSON.parse(data.candidates[0].content.parts[0].text) as GeminiRating;
}

/**
 * Gemini rating is offered only when the app runs locally (`npm run dev`).
 * The GitHub Pages build leaves it out for now.
 */
export const GEMINI_ENABLED = import.meta.env.DEV;
