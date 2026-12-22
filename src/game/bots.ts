import type { GameAction, GameState } from "./types";
import { viewFor, type PlayerView } from "./view";
import { nextRandom, seedFromString } from "./rng";
import type { Category, WordKind } from "./types";
import { DECOYS, PROMPT_DECOYS, inventInitials } from "./words";
import { bluff } from "./bluffs";

const WORD_KINDS = Object.keys(DECOYS) as WordKind[];

export const BOT_NAMES = ["Ada", "Basil", "Cleo", "Dmitri", "Esme", "Felix", "Greta"];

/**
 * Simulated players. A bot only ever sees its own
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
    const offset = Number(me.replace(/\D/g, "")) || 0;
    // Same base for every bot this round, shifted by seat, so decoys rarely repeat.
    const base = Math.abs(seedFromString(round.word));
    const text = decoyFor(round.type, round.kind, round.word, base + offset);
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

/**
 * Runs every bot in a game: call update() after each state change. Each bot
 * acts at most once per phase, after a human-like delay. Used by the browser
 * practice mode and by the room server.
 */
export class BotScheduler {
  private timers = new Map<string, ReturnType<typeof setTimeout>>();
  private rngState: number;

  constructor(
    seed: number,
    private dispatch: (action: GameAction) => void,
  ) {
    this.rngState = seed | 0;
  }

  update(state: GameState): void {
    const round = state.currentRound;
    const live = new Set<string>();
    if (state.phase === "playing" && round) {
      for (const bot of state.players) {
        if (!bot.isBot || !bot.isConnected) continue;
        const key = `${bot.id}:${state.roundNumber}:${round.phase}`;
        live.add(key);
        if (this.timers.has(key)) continue;
        const plan = planBotMove(viewFor(state, bot.id), this.random, Date.now());
        if (!plan) continue;
        // The timer stays in the map after firing, which marks this phase as done for the bot.
        this.timers.set(
          key,
          setTimeout(() => this.dispatch({ ...plan.action, now: Date.now() } as GameAction), plan.delayMs),
        );
      }
    }
    for (const [key, timer] of this.timers) {
      if (!live.has(key)) {
        clearTimeout(timer);
        this.timers.delete(key);
      }
    }
  }

  stop(): void {
    this.timers.forEach(clearTimeout);
    this.timers.clear();
  }

  private random = (): number => {
    const [value, next] = nextRandom(this.rngState);
    this.rngState = next;
    return value;
  };
}

/** A fake answer that fits the prompt's category (and, for words, its part of speech). */
function decoyFor(type: Category, kind: WordKind | null, prompt: string, n: number): string {
  if (type === "initials") return inventInitials(prompt, n);
  // House prompts have no part of speech: any kind of definition will do.
  const key = type === "words" ? (kind ?? WORD_KINDS[n % WORD_KINDS.length]) : type;
  // Mostly built from parts, so they rarely repeat; sometimes a hand-written one.
  if (n % 4 === 0) {
    const pool = type === "words" ? DECOYS[key as WordKind] : PROMPT_DECOYS[type];
    return pool[Math.floor(n / 4) % pool.length];
  }
  return bluff(key, Math.floor(n / 4) * 3 + (n % 4));
}
