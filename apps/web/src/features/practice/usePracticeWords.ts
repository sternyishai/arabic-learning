import { useEffect, useState } from "react";
import type { Word } from "@arabic/lesson-types";
import type { Progress } from "../../shared/progress";
import { loadBuildUp, saveBuildUp } from "./handsFree";
import { currentPosition, currentWord, drawReverse, drawWord, goToStep, growPool, newRound, nextWord, poolOf, type Direction, type Round } from "./round";

/** The word on screen and moving between words. The rules themselves are in round.ts. */
export function usePracticeWords({ words, topic, progress, plural, direction, handsFree, onWordChange }: {
  /** The words of the topic (or all of them) */
  words: Word[];
  topic: string;
  progress: Progress;
  plural: boolean;
  direction: Direction;
  handsFree: boolean;
  /** Called on every move to another word, to clear the attempt on screen */
  onWordChange: () => void;
}) {
  const [round, setRound] = useState(newRound);
  // Build-up (hands-free only): practice a few words, and after each round offer to add more
  const [buildUp, setBuildUp] = useState(loadBuildUp);

  const word = currentWord(round);
  const active = poolOf(words, round.poolSize, handsFree && buildUp);
  const canAddMore = handsFree && buildUp && active.length < words.length;

  const show = (r: Round) => { onWordChange(); setRound(r); };

  /** A fresh round, back to the first few words when build-up is `on` */
  const restart = (on: boolean, skipId?: string) => {
    const fresh = newRound(round.turn);
    show(drawWord(fresh, { pool: poolOf(words, fresh.poolSize, on), progress, plural, direction, skipId }));
  };

  // new word and a fresh round whenever the topic changes
  useEffect(() => restart(handsFree && buildUp, word?.id), [topic]);

  return {
    word,
    /** Changes on every move, even when the same word comes again */
    turn: round.turn,
    reverse: direction === "ar" || (direction === "mix" && round.mixReverse),
    /** Words in play now, and the number of the word on screen among them */
    activeCount: active.length,
    position: Math.min(currentPosition(round), active.length),
    next: () => show(nextWord(round, { pool: active, progress, plural, direction, skipId: word?.id, canGrow: canAddMore })),
    previous: round.at > 0 ? () => show(goToStep(round, round.at - 1)) : null,
    /** Mixed mode was just turned on: draw a direction for the word on screen */
    redrawDirection: () => setRound({ ...round, mixReverse: drawReverse() }),

    buildUp,
    toggleBuildUp: () => {
      saveBuildUp(!buildUp); setBuildUp(!buildUp);
      restart(handsFree && !buildUp);
    },
    offerMore: round.askMore && canAddMore,
    addMore: () => setRound(growPool(round, words.length)),
    declineMore: () => setRound({ ...round, askMore: false }),
    /** Call when hands-free is turned on or off: build-up begins with the first few words */
    handsFreeToggled: (on: boolean) => {
      if (on && buildUp) restart(true);
      else setRound({ ...round, askMore: false });
    },
  };
}
