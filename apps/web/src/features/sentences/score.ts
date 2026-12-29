/** Same 1-10 scale as word practice */
export const SCORES = { exact: 9, letters: 7, wrong: 3 } as const;
/** Progress key of a sentence, kept apart from the words' keys */
export const sentenceKey = (id: string) => `sentence:${id}`;
