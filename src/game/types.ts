export type Category = "people" | "things" | "ideas" | "actions" | "descriptions";

/** Part of speech, used to pick plausible decoys for bots. */
export type WordKind = "person" | "thing" | "abstract" | "verb" | "adjective" | "adverb";

export interface WordEntry {
  id: string;
  word: string;
  definition: string;
  kind: WordKind;
  category: Category;
}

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
}

export interface Round {
  wordId: string;
  word: string;
  category: Category;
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
  /** Filled at reveal. */
  results: Record<string, RoundResult> | null;
}

export interface Settings {
  totalRounds: number;
  /** Seconds. */
  definitionTimer: number;
  /** Seconds. */
  votingTimer: number;
  /** Empty means every category. */
  categories: Category[];
  pointsForFindingReal: number;
  pointsPerVoteReceived: number;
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
  /** Host: from game over, reset scores and return to the lobby. */
  | { type: "REMATCH"; playerId: string }
  | { type: "SET_CONNECTED"; playerId: string; isConnected: boolean; now: number };

export type ActionResult = { ok: true; state: GameState } | { ok: false; error: string };

export const MAX_DEFINITION_LENGTH = 160;
export const MAX_NAME_LENGTH = 20;
