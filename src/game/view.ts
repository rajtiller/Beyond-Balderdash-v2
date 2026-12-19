import type { Category, GameState, LogEntry, Player, RoundPhase, RoundResult, Settings, WordCategory, WordKind } from "./types";
import { wordPool } from "./words";
import { REAL } from "./types";

/**
 * Everything one player is allowed to see. The UI renders only this, so the
 * private → public transition is enforced by data, not by hiding things in CSS.
 * In multiplayer the server sends each client its own view.
 */
export interface PlayerView {
  roomCode: string;
  phase: GameState["phase"];
  viewerId: string;
  isHost: boolean;
  /** Watching without a seat (room full, or joined as a spectator). */
  isSpectator: boolean;
  hostId: string;
  players: (Player & { hasSubmitted: boolean; hasVoted: boolean })[];
  roundNumber: number;
  settings: Settings;
  round: RoundView | null;
  log: LogEntry[];
  /** The house words. Only their author gets the text (which includes the definitions). */
  wordPack: { authorId: string; wordCount: number; text: string | null } | null;
  /** How many words this room can draw from right now. */
  poolSize: number;
}

export interface RoundView {
  /** The prompt: a word, a name, some initials, a film title, a date or the start of a law. */
  word: string;
  type: Category;
  kind: WordKind | null;
  category: WordCategory;
  phase: RoundPhase;
  phaseEndsAt: number | null;
  /** The viewer's own submission, if any. */
  myDefinition: string | null;
  /** Voting and reveal: definitions in shuffled order. */
  definitions: DefinitionView[];
  myVote: string | null;
  /** Reveal only. */
  realDefinition: string | null;
  results: Record<string, RoundResult> | null;
}

export interface DefinitionView {
  id: string;
  text: string;
  isMine: boolean;
  /** Reveal only: who wrote it (player id or "real"). */
  authorId: string | null;
  /** Reveal only. */
  votes: string[] | null;
}

export function viewFor(state: GameState, viewerId: string): PlayerView {
  const round = state.currentRound;
  const revealed = round?.phase === "reveal";

  return {
    roomCode: state.roomCode,
    phase: state.phase,
    viewerId,
    isHost: viewerId === state.hostId,
    isSpectator: !state.players.some((p) => p.id === viewerId),
    hostId: state.hostId,
    players: state.players.map((p) => ({
      ...p,
      hasSubmitted: !!round && p.id in round.submissions,
      hasVoted: !!round && p.id in round.votes,
    })),
    roundNumber: state.roundNumber,
    settings: state.settings,
    log: state.log,
    wordPack: state.wordPack
      ? {
          authorId: state.wordPack.authorId,
          wordCount: state.wordPack.words.length,
          text: state.wordPack.authorId === viewerId ? state.wordPack.text : null,
        }
      : null,
    poolSize: wordPool(state).length,
    round: round
      ? {
          word: round.word,
          // Rooms saved before categories existed only had words.
          type: round.type ?? "words",
          kind: round.kind ?? null,
          category: round.category,
          phase: round.phase,
          phaseEndsAt: round.phaseEndsAt,
          myDefinition: round.submissions[viewerId] ?? null,
          definitions: round.definitions.map((d) => ({
            id: d.id,
            text: d.text,
            // Writing the real definition word for word makes it "yours".
            isMine: d.authorId === viewerId || (d.authorId === REAL && round.knewIt.includes(viewerId)),
            authorId: revealed ? d.authorId : null,
            votes: revealed ? d.votes : null,
          })),
          myVote: round.votes[viewerId] ?? null,
          realDefinition: revealed ? round.realDefinition : null,
          results: revealed ? round.results : null,
        }
      : null,
  };
}

export { REAL };
