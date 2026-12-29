// Putting a point (nikud, dagesh, shin dot) on the letter before the caret.
//
// A letter has at most one vowel, so a new vowel replaces the one already there
// (changing ַ to ָ needs no backspace). Dagesh and the shin dot sit beside the vowel.
// Pressing a point the letter already has takes it off again.

/** Points that sit on a letter (U+0591–U+05C7, minus maqaf, paseq, sof pasuq and nun hafukha) */
export const isPoint = (c: string) => c >= "\u0591" && c <= "\u05C7" && !"\u05BE\u05C0\u05C3\u05C6".includes(c);
/** Sheva, the hatafs, hiriq, tsere, segol, patah, qamats, holam (both), qubuts, qamats qatan */
const isVowel = (c: string) => (c >= "\u05B0" && c <= "\u05BB") || c === "\u05C7";
const isLetter = (c: string) => c >= "\u05D0" && c <= "\u05EA";

/** Adds `mark` to the letter before `caret` in `text`; returns the new text and caret */
export function addPoint(text: string, caret: number, mark: string): { text: string; caret: number } {
  // walk back over the points (and a geresh, ג׳) to the letter they sit on
  let base = caret - 1;
  while (base >= 0 && (isPoint(text[base]) || text[base] === "\u05F3")) base--;
  if (base < 0 || !isLetter(text[base])) {
    // no letter to put it on: just type it
    return { text: text.slice(0, caret) + mark + text.slice(caret), caret: caret + mark.length };
  }
  // the letter's points run past the caret if it sat between them
  let end = base + 1;
  while (end < text.length && (isPoint(text[end]) || text[end] === "\u05F3")) end++;
  const marks = [...text.slice(base + 1, end)];
  const next = marks.includes(mark)
    ? marks.filter((c) => c !== mark)
    : [...marks.filter((c) => !(isVowel(mark) && isVowel(c))), mark];
  const cluster = next.join("");
  return { text: text.slice(0, base + 1) + cluster + text.slice(end), caret: base + 1 + cluster.length };
}

export interface Edit { text: string; caret: number }

/** Types `key` over the selection; a point goes on the letter before the caret instead */
export function typeKey(text: string, start: number, end: number, key: string): Edit {
  return key.length === 1 && isPoint(key) && start === end
    ? addPoint(text, start, key)
    : { text: text.slice(0, start) + key + text.slice(end), caret: start + key.length };
}

/** Deletes the selection, or the character before the caret */
export function deleteBack(text: string, start: number, end: number): Edit {
  const from = start === end ? Math.max(0, start - 1) : start;
  return { text: text.slice(0, from) + text.slice(end), caret: from };
}
