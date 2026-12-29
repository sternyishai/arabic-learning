/** The Hebrew as it should be read aloud: "השעה / השעון" is a pause, not the word "slash" */
export const speechText = (hebrew: string) => hebrew.replace(/\s*\/\s*/g, ", ");

/** How long to wait for a sentence to be read before giving up (ms). Points are not counted. */
export const speechTimeout = (hebrew: string) =>
  Math.max(5000, 3000 + 200 * hebrew.replace(/[\u05B0-\u05C7]/g, "").length);
