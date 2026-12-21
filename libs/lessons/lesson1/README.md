# Lesson 1 · Family and house

| Path | What it is |
|---|---|
| `words.json` | The words (Hebrew letters from the teacher; Arabic script and Latin added by Claude, check them) |
| `teacher/` | The teacher's original recordings (.opus), used by the local server |
| `teacher/words-family/`, `teacher/words-house/` | The teacher's short clip of each word, numbered as the teacher sent them |
| `audio/` | The same recordings as .m4a, so every browser (including Safari) can play them on the website |
| `audio/words/` | The word clips the web app plays, named by word id: `family-05.mp3` (singular), `family-05-pl.mp3` (plural); a second right answer adds `-2` (`house-17-2.mp3`, `house-17-pl-2.mp3`) |
| `audio/words-he/` | Optional clips of the Hebrew meaning, for hands-free practice: `family-05.mp3`, `family-05-pl.mp3`. A word without one is read aloud by the browser's speech synthesis |
| `progress.json` | Your scores from the local Python apps (the website keeps its own progress in the browser) |
| `index.ts` | What the web app imports |
