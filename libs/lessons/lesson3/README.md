# Lesson 3 · Endings and numbers

From the teacher's slides "הגופים וכינויי הקניין" and "המספרים", their practice sheets, and the vocabulary list "אוצר מילים פח״ע ופלילים". The Arabic script, Latin and inflected forms were written by
Claude from the slides' rules: check them with your teacher.

| Path | What it is |
|---|---|
| `words.json` | The slides' new nouns and the adjectives; the numbers (0–20, tens to thousands); the security and crime vocabulary under the list's own headings |
| `endings.json` | The הטיות: the 8 persons with their endings, and each noun of the slides' exercise tables and of the practice sheet (set "sheet") in all 8 forms. A form can have several right answers; the first is the main one (מְעַלֶמִי, then the contracted מְעַלְמִי) |
| `sentences.json` | The numbers exercise, the practice sets and the grammar hints. The set "num-sheet" is the numbers practice sheet. The exercise and sheet numbers are also word cards (topics "exercise" and "num-sheet"), built in `index.ts`. The sets "basic", "family", "ta" and "sheet" are built from `endings.json` in `index.ts` |
| `audio/words/` | Recorded clips of the security and crime vocabulary (topics "weapons" to "orgs"): `<word id>.mp3`, `<word id>-pl.mp3` for a plural, `-2` for a second right answer (`people-11-2.mp3`). The other topics, and `weapons-08` and `people-07`, have no clip yet: see `UNRECORDED_TOPICS` and `KNOWN_MISSING_CLIPS` in apps/web/src/lessons/catalog.test.ts |
| `audio/sentences/` | Not there yet. Add clips here later and they play by themselves: `<sentence id>.mp3`; `beit-i.mp3` is noun `beit` + person `i`; `-2` is a second right answer. Once the folder has one clip, the tests want all of them |
| `index.ts` | What the web app imports |

Same layout as [lesson2](../lesson2/README.md).
