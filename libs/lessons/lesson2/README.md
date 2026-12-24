# Lesson 2 · The village

| Path | What it is |
|---|---|
| `words.json` | The words (Hebrew letters from the teacher's "אוצר מילים הכפר" PDF; Arabic script and Latin added by Claude, check them) |
| `teacher/` | The teacher's original recordings (.opus), used by the local server |
| `audio/` | The same recordings as .m4a, so every browser (including Safari) can play them on the website |
| `audio/words/` | The word clips the web app plays, named by word id: `village-05.mp3` (singular), `village-05-pl.mp3` (plural); a second right answer adds `-2` (`village-16-2.mp3`). A few forms have no clip yet: see `KNOWN_MISSING_CLIPS` in apps/web/src/lessons/catalog.test.ts |
| `audio/words-he/` | Optional clips of the Hebrew meaning, for hands-free practice. A word without one is read aloud by the browser's speech synthesis |
| `sentences.json` | Sentence practice: the 28 sentences of the teacher's practice sheet (דף תרגול שיעור 2), the exercises in the slides (מערך דרכי היידוע) and single words to make definite. Each has its answers in Hebrew letters with nikud (what the learner types), Arabic and Latin; the grammar rules it uses (hints, from the slides); and its words in the teacher's spelling. Written by Claude from the lesson 1, lesson 2 and slide words: check them with your teacher |
| `audio/sentences/` | A clip of each answer: `sheet-10.mp3` (first answer), `sheet-10-2.mp3` (second). Made by `python3 scripts/sentence_audio.py libs/lessons/lesson2` with the Mac's Arabic voice; replace a file with a teacher recording of the same name whenever you have one |
| `index.ts` | What the web app imports |

Same layout as [lesson1](../lesson1/README.md).
