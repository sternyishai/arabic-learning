// Checks an answer typed in Hebrew letters with nikud against a sentence's right answers.
//
// The text is split into letters, each with the points (nikud, dagesh, shin dot) on it.
// The letters are lined up with the answer's (longest common subsequence), so one missing
// or extra letter marks only the words around it. Spaces, hyphens and punctuation are not
// graded: "אֶל-בֶּית", "אֶל בֶּית" and "אֶלבֶּית" are the same answer.
//   exact   = every letter and every point is right
//   letters = every letter is right, some points are missing or different
//   wrong   = a letter is missing, extra or different

export type Level = "exact" | "letters" | "wrong";
export type WordStatus = "ok" | "nikud" | "wrong";

export interface CheckedWord {
  /** The answer's word as written, or the separator after it (status null) */
  text: string;
  status: WordStatus | null;
}

export interface CheckResult {
  level: Level;
  /** Which of the answers the input is closest to */
  answer: number;
  /** That answer, word by word, each marked by how the input matched it */
  words: CheckedWord[];
}

/** Not graded: whitespace, hyphen, maqaf, paseq, sof pasuq, punctuation */
const SEP = /([\s\-\u05BE\u05C0\u05C3,.?!:;()"״…]+)/;
/** Points that sit on a letter (U+0591–U+05C7 minus the separators above) */
const isPoint = (c: string) => c >= "\u0591" && c <= "\u05C7" && !"\u05BE\u05C0\u05C3\u05C6".includes(c);
const GERESH = /['’`\u05F3]/g;
const FINALS: Record<string, string> = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };

interface Letter {
  /** The letter, with ׳ if it has one (ח׳ is its own sound, so it counts as a letter) */
  base: string;
  /** Its points, sorted, so typing order never matters */
  points: string;
  /** Index of the answer word it belongs to */
  word: number;
}

/** Splits text into letters with their points; `word` counts the words */
function letters(word: string, index: number): Letter[] {
  const out: Letter[] = [];
  for (const c of word.normalize("NFD").replace(GERESH, "\u05F3")) {
    const last = out[out.length - 1];
    if (isPoint(c)) { if (last) last.points = [...last.points, c].sort().join(""); }
    // the teacher writes ث both as ת׳ and as ת (תַ׳לַאתֶ׳ה, תַלַאתֶה), so ׳ on a ת is not graded
    else if (c === "\u05F3") { if (last && last.base !== "ת") last.base += c; }
    else out.push({ base: FINALS[c] ?? c, points: "", word: index });
  }
  return out;
}

const split = (text: string) => text.split(SEP);
const isSep = (part: string) => SEP.test(part) || part === "";

function flatten(text: string): Letter[] {
  return split(text).flatMap((part, i) => (isSep(part) ? [] : letters(part, i)));
}

/** Pairs of indexes (in a, in b) with the same base letter, as many as possible, in order */
function align(a: Letter[], b: Letter[]): [number, number][] {
  const n = a.length, m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i].base === b[j].base ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const pairs: [number, number][] = [];
  for (let i = 0, j = 0; i < n && j < m;) {
    if (a[i].base === b[j].base) { pairs.push([i, j]); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return pairs;
}

function checkOne(input: string, answer: string) {
  const want = flatten(answer);
  const got = flatten(input);
  const pairs = align(want, got);
  const status: ("ok" | "nikud" | "missing")[] = want.map(() => "missing");
  for (const [i, j] of pairs) status[i] = want[i].points === got[j].points ? "ok" : "nikud";
  const extra = got.length - pairs.length;
  const missing = status.filter((s) => s === "missing").length;
  const okCount = status.filter((s) => s === "ok").length;

  const level: Level = missing || extra ? "wrong" : okCount === want.length ? "exact" : "letters";
  // a word takes the worst status of its letters
  const parts = split(answer);
  const words: CheckedWord[] = parts.map((text, w) => {
    if (isSep(text)) return { text, status: null };
    const mine = want.map((l, i) => (l.word === w ? status[i] : null)).filter((s) => s);
    const st: WordStatus = mine.includes("missing") ? "wrong" : mine.includes("nikud") ? "nikud" : "ok";
    return { text, status: st };
  }).filter((p) => p.text !== "");
  // matching letters count most, right points next, and stray letters count against
  const score = pairs.length * 2 + okCount - extra - missing;
  return { level, words, score };
}

/** Grades `input` against every answer and keeps the closest one */
export function checkAnswer(input: string, answers: string[]): CheckResult {
  let best: CheckResult & { score: number } = { level: "wrong", answer: 0, words: [], score: -Infinity };
  answers.forEach((a, i) => {
    const r = checkOne(input, a);
    const rank = { exact: 2, letters: 1, wrong: 0 };
    if (rank[r.level] > rank[best.level] || (rank[r.level] === rank[best.level] && r.score > best.score)) {
      best = { ...r, answer: i };
    }
  });
  const { score: _, ...result } = best;
  return result;
}
