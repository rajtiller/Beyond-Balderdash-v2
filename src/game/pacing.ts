import { REAL } from "./types";

/**
 * How the reveal is paced on each screen. The server uses the same numbers to
 * estimate when everyone has seen it, so the next round never starts mid-reveal.
 */
export const REVEAL_FIRST_DELAY_MS = 700;
export const REVEAL_FAKE_MS = 1100;
export const REVEAL_FAKE_WITH_VOTES_MS = 1600;
export const REVEAL_REAL_MS = 1500;
/** Scores counting up after the last card. */
const SCORE_COUNT_MS = 1500;

export function revealDurationMs(definitions: { authorId: string; votes: string[] }[]): number {
  let total = REVEAL_FIRST_DELAY_MS + SCORE_COUNT_MS;
  for (const d of definitions) {
    total += d.authorId === REAL ? REVEAL_REAL_MS : d.votes.length ? REVEAL_FAKE_WITH_VOTES_MS : REVEAL_FAKE_MS;
  }
  return total;
}
