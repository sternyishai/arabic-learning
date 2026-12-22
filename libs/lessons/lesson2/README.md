# Lesson 2 · The village

| Path | What it is |
|---|---|
| `words.json` | The words (Hebrew letters from the teacher's "אוצר מילים הכפר" PDF; Arabic script and Latin added by Claude, check them) |
| `teacher/` | The teacher's original recordings (.opus), used by the local server |
| `audio/` | The same recordings as .m4a, so every browser (including Safari) can play them on the website |
| `audio/words/` | The word clips the web app plays, named by word id: `village-05.mp3` (singular), `village-05-pl.mp3` (plural); a second right answer adds `-2` (`village-16-2.mp3`). A few forms have no clip yet: see `KNOWN_MISSING_CLIPS` in apps/web/src/lessons/catalog.test.ts |
| `audio/words-he/` | Optional clips of the Hebrew meaning, for hands-free practice. A word without one is read aloud by the browser's speech synthesis |
| `index.ts` | What the web app imports |

Same layout as [lesson1](../lesson1/README.md).
