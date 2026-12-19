import type { GameAction } from "./types";
import type { PlayerView } from "./view";
import { seedFromString } from "./rng";
import { DECOYS, wordById } from "./words";

/**
 * Simulated players for the local prototype. A bot only ever sees its own
 * PlayerView, exactly like a human, so it can't cheat.
 */
export interface BotPlan {
  /** Ms from now until the bot acts. */
  delayMs: number;
  action: GameAction;
}

/** `now` is stamped on the action; callers should re-stamp it when the delay elapses. */
export function planBotMove(view: PlayerView, random: () => number, now: number): BotPlan | null {
  const round = view.round;
  if (view.phase !== "playing" || !round) return null;
  const me = view.viewerId;

  if (round.phase === "writing" && round.myDefinition === null) {
    const kind = wordById(round.word)?.kind ?? "thing";
    // Bots in the same round should write different decoys.
    const pool = DECOYS[kind];
    const offset = Number(me.replace(/\D/g, "")) || 0;
    // Same base for every bot this round, shifted by seat, so decoys rarely repeat.
    const base = Math.abs(seedFromString(round.word));
    const text = pool[(base + offset) % pool.length];
    return {
      delayMs: 1500 + random() * 6000,
      action: { type: "SUBMIT_DEFINITION", playerId: me, text, now },
    };
  }

  if (round.phase === "voting" && round.myVote === null) {
    const options = round.definitions.filter((d) => !d.isMine);
    if (options.length === 0) return null;
    const choice = options[Math.floor(random() * options.length)];
    return {
      delayMs: 1500 + random() * 5000,
      action: { type: "VOTE", playerId: me, definitionId: choice.id, now },
    };
  }

  return null;
}
