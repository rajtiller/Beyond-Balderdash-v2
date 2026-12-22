/**
 * What kind of prompt a round is, which sets the question players answer:
 * a word to define, a person to identify, initials to expand, a film plot,
 * an event on a date, or the ending of a real law. The host can pick which.
 */
export type Category = "words" | "people" | "initials" | "movies" | "dates" | "laws";
export const BUILT_IN_CATEGORIES: Category[] = ["words", "people", "initials", "movies", "dates", "laws"];

/** Where a prompt came from: the built-in set, or "house" for the host's own pack. */
export type WordCategory = Category | "house";

/** Part of speech of a word prompt, used to pick plausible decoys for bots. */
export type WordKind = "person" | "thing" | "abstract" | "verb" | "adjective" | "adverb";

/** One prompt and its real answer. "word" and "definition" are the prompt and answer for every category. */
export interface WordEntry {
  id: string;
  word: string;
  definition: string;
  /** Part of speech, for built-in words only. */
  kind: WordKind | null;
  /** The question this prompt asks. */
  type: Category;
  /** Its type for built-in prompts, or "house". */
  category: WordCategory;
}

/** The host's own words. Only the person who wrote the pack ever sees its definitions. */
export interface WordPack {
  authorId: string;
  /** As pasted, so the author can edit it later. */
  text: string;
  words: WordEntry[];
}

export type WordSource = "builtin" | "mixed" | "house";

export interface Player {
  id: string;
  name: string;
  score: number;
  isConnected: boolean;
  isBot: boolean;
}

/** Marks the real definition in Definition.authorId. */
export const REAL = "real" as const;

export interface Definition {
  /** Opaque id assigned after shuffling, so it never hints at the author. */
  id: string;
  text: string;
  authorId: string | typeof REAL;
  /** Ids of players who voted for this definition. */
  votes: string[];
}

export type RoundPhase = "writing" | "voting" | "reveal";

export interface RoundResult {
  delta: number;
  /** Picked the real definition. */
  foundReal: boolean;
  /** Number of other players who voted for this player's definition. */
  fooled: number;
  /** Fooled the most players this round (only scored when the bonus is on). */
  bestBluff: boolean;
  /** Wrote the real definition word for word. */
  knewIt: boolean;
}

export interface Round {
  wordId: string;
  word: string;
  type: Category;
  kind: WordKind | null;
  category: WordCategory;
  realDefinition: string;
  phase: RoundPhase;
  /** Epoch ms when the current phase ends on its own. Null in "reveal". */
  phaseEndsAt: number | null;
  /** Private until voting: playerId -> definition text. */
  submissions: Record<string, string>;
  /** Built (and shuffled) when voting starts. */
  definitions: Definition[];
  /** Private until reveal: playerId -> definitionId. */
  votes: Record<string, string>;
  /** Players whose submission matched the real definition. It's shown once, as the real one. */
  knewIt: string[];
  /** Filled at reveal. */
  results: Record<string, RoundResult> | null;
}

export interface Settings {
  totalRounds: number;
  /** Seconds. */
  definitionTimer: number;
  /** Seconds. */
  votingTimer: number;
  /** Which prompt types to play. Empty means all of them. */
  categories: Category[];
  pointsForFindingReal: number;
  pointsPerVoteReceived: number;
  /** Extra points for whoever fooled the most players in a round (0 = off). */
  bestBluffBonus: number;
  /** Seconds after the reveal before the next round starts on its own. 0 = wait for the host. */
  nextRoundTimer: number;
  wordSource: WordSource;
}

export interface LogEntry {
  seq: number;
  round: number;
  text: string;
  /** "reveal" entries give away the answer; screens hold them back until the reveal has played. */
  kind?: "reveal";
}

export interface GameState {
  roomCode: string;
  phase: "lobby" | "playing" | "gameover";
  hostId: string;
  players: Player[];
  currentRound: Round | null;
  roundNumber: number;
  settings: Settings;
  usedWordIds: string[];
  wordPack: WordPack | null;
  log: LogEntry[];
  /** Seeded RNG state: the game is deterministic given its seed and actions. */
  rngState: number;
}

export type GameAction =
  /** Join (or rejoin) the room. Rejoining with the same id restores your seat and score. */
  | { type: "JOIN"; playerId: string; name: string; now: number }
  /** Leave on purpose. In the lobby your seat is freed; mid-game you're marked away. */
  | { type: "LEAVE"; playerId: string; now: number }
  /** Host, lobby only. Values are clamped to sensible ranges. */
  | { type: "UPDATE_SETTINGS"; playerId: string; settings: Partial<Settings> }
  /** Host, lobby only: load house words from "word: definition" lines. Empty text removes the pack. */
  | { type: "SET_WORD_PACK"; playerId: string; text: string }
  /** Host, lobby only: add a simulated player. */
  | { type: "ADD_BOT"; playerId: string }
  /** Host, lobby only: remove a player or bot. */
  | { type: "REMOVE_PLAYER"; playerId: string; targetId: string; now: number }
  | { type: "START_GAME"; playerId: string; now: number }
  | { type: "SUBMIT_DEFINITION"; playerId: string; text: string; now: number }
  | { type: "VOTE"; playerId: string; definitionId: string; now: number }
  /** Ends a timed phase once its deadline has passed. Safe to send at any time. */
  | { type: "TICK"; now: number }
  /** Host: end the current writing or voting phase early. */
  | { type: "SKIP_PHASE"; playerId: string; now: number }
  /** Host: from reveal, start the next round (or finish the game). */
  | { type: "NEXT_ROUND"; playerId: string; now: number }
  /** Host, during the reveal: stop the next round from starting on its own. */
  | { type: "HOLD"; playerId: string }
  /** Host: from game over, reset scores and return to the lobby. */
  | { type: "REMATCH"; playerId: string }
  | { type: "SET_CONNECTED"; playerId: string; isConnected: boolean; now: number };

export type ActionResult = { ok: true; state: GameState } | { ok: false; error: string };

export const MAX_DEFINITION_LENGTH = 160;
export const MAX_NAME_LENGTH = 20;
