import type { Category, GameState, LogEntry, Player, RoundPhase, RoundResult, Settings } from "./types";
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
}

export interface RoundView {
  word: string;
  category: Category;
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
    round: round
      ? {
          word: round.word,
          category: round.category,
          phase: round.phase,
          phaseEndsAt: round.phaseEndsAt,
          myDefinition: round.submissions[viewerId] ?? null,
          definitions: round.definitions.map((d) => ({
            id: d.id,
            text: d.text,
            isMine: d.authorId === viewerId,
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
