import { nextRandom, shuffle } from "./rng";
import { BOT_NAMES } from "./bots";
import {
  MAX_DEFINITION_LENGTH,
  MAX_NAME_LENGTH,
  REAL,
  type ActionResult,
  type Definition,
  type GameAction,
  type GameState,
  type LogEntry,
  type Player,
  type Round,
  type RoundResult,
  type Settings,
  BUILT_IN_CATEGORIES,
} from "./types";
import { normalizeDefinition, parsePack } from "./packs";
import { wordPool } from "./words";
import { revealDurationMs } from "./pacing";

export { wordPool };

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 8;
/** Added to the writing timer so the "Round N" intro doesn't eat into writing time. */
export const ROUND_INTRO_MS = 2500;
/** Once everyone has voted, voting stays open this long, so the last voter sees their pick land before the reveal. */
export const VOTE_GRACE_MS = 1500;
const LOG_LIMIT = 150;

export const DEFAULT_SETTINGS: Settings = {
  totalRounds: 5,
  definitionTimer: 60,
  votingTimer: 30,
  categories: [],
  pointsForFindingReal: 2,
  pointsPerVoteReceived: 1,
  bestBluffBonus: 0,
  nextRoundTimer: 20,
  wordSource: "builtin",
};

/** Named scoring setups the host can pick from. */
export const SCORING_PRESETS = {
  classic: { label: "Classic", pointsForFindingReal: 2, pointsPerVoteReceived: 1, bestBluffBonus: 0 },
  bluffer: { label: "Bluffer's game", pointsForFindingReal: 1, pointsPerVoteReceived: 2, bestBluffBonus: 2 },
  sleuth: { label: "Sleuth's game", pointsForFindingReal: 3, pointsPerVoteReceived: 1, bestBluffBonus: 0 },
} as const;

export interface NewPlayer {
  id: string;
  name: string;
  isBot?: boolean;
}

export function createGame(opts: {
  roomCode: string;
  players: NewPlayer[];
  seed: number;
  settings?: Partial<Settings>;
}): GameState {
  const players: Player[] = opts.players.map((p) => ({
    id: p.id,
    name: p.name.trim() || "Player",
    score: 0,
    isConnected: true,
    isBot: p.isBot ?? false,
  }));
  return {
    roomCode: opts.roomCode,
    phase: "lobby",
    hostId: players.find((p) => !p.isBot)?.id ?? "",
    players,
    currentRound: null,
    roundNumber: 0,
    settings: { ...DEFAULT_SETTINGS, ...opts.settings },
    usedWordIds: [],
    wordPack: null,
    log: [],
    rngState: opts.seed | 0,
  };
}

/** Pure reducer: never mutates `state`. Rejects illegal actions with a readable error. */
export function applyAction(state: GameState, action: GameAction): ActionResult {
  switch (action.type) {
    case "JOIN":
      return join(state, action.playerId, action.name);
    case "LEAVE":
      return leave(state, action.playerId, action.now);
    case "UPDATE_SETTINGS":
      return updateSettings(state, action.playerId, action.settings);
    case "ADD_BOT":
      return addBot(state, action.playerId);
    case "SET_WORD_PACK":
      return setWordPack(state, action.playerId, action.text);
    case "REMOVE_PLAYER":
      return removePlayer(state, action.playerId, action.targetId);
    case "START_GAME":
      return startGame(state, action.playerId, action.now);
    case "SUBMIT_DEFINITION":
      return submitDefinition(state, action.playerId, action.text, action.now);
    case "VOTE":
      return vote(state, action.playerId, action.definitionId, action.now);
    case "TICK":
      return ok(tick(state, action.now));
    case "SKIP_PHASE":
      return skipPhase(state, action.playerId, action.now);
    case "NEXT_ROUND":
      return nextRound(state, action.playerId, action.now);
    case "HOLD":
      return hold(state, action.playerId);
    case "REMATCH":
      return rematch(state, action.playerId);
    case "SET_CONNECTED":
      return setConnected(state, action.playerId, action.isConnected, action.now);
  }
}

// ---------------------------------------------------------------------------
// Room membership

function join(state: GameState, playerId: string, rawName: string): ActionResult {
  if (!playerId) return fail("Missing player id.");
  const name = cleanName(rawName);
  if (!name) return fail("Pick a name first.");
  const existing = findPlayer(state, playerId);
  if (existing?.isBot) return fail("That seat belongs to a bot.");

  let next: GameState;
  if (existing) {
    next = {
      ...state,
      players: state.players.map((p) =>
        p.id === playerId ? { ...p, name: uniqueName(state, name, playerId), isConnected: true } : p,
      ),
    };
    if (!existing.isConnected) next = addLog(next, `${existing.name} is back.`);
    const renamed = findPlayer(next, playerId)!.name;
    if (renamed !== existing.name) next = addLog(next, `${existing.name} is now called ${renamed}.`);
  } else {
    if (state.players.length >= MAX_PLAYERS) return fail("The room is full.");
    const player: Player = { id: playerId, name: uniqueName(state, name), score: 0, isConnected: true, isBot: false };
    next = addLog({ ...state, players: [...state.players, player] }, `${player.name} joined.`);
  }

  // Claim the host role if nobody present holds it.
  const host = findPlayer(next, next.hostId);
  if (!host || !host.isConnected) {
    next = { ...next, hostId: playerId };
    if (host || state.players.length > 0) next = addLog(next, `${findPlayer(next, playerId)!.name} is now the host.`);
  }
  return ok(next);
}

function leave(state: GameState, playerId: string, now: number): ActionResult {
  if (!findPlayer(state, playerId)) return ok(state);
  if (state.phase === "lobby") return ok(dropPlayer(state, playerId, "left"));
  return setConnected(state, playerId, false, now);
}

function removePlayer(state: GameState, hostId: string, targetId: string): ActionResult {
  if (hostId !== state.hostId) return fail("Only the host can remove players.");
  if (state.phase !== "lobby") return fail("Players can only be removed in the lobby.");
  if (targetId === hostId) return fail("You can't remove yourself.");
  if (!findPlayer(state, targetId)) return fail("Unknown player.");
  return ok(dropPlayer(state, targetId, "was removed"));
}

function addBot(state: GameState, hostId: string): ActionResult {
  if (hostId !== state.hostId) return fail("Only the host can add bots.");
  if (state.phase !== "lobby") return fail("Bots can only be added in the lobby.");
  if (state.players.length >= MAX_PLAYERS) return fail("The room is full.");
  let n = 1;
  while (findPlayer(state, `bot-${n}`)) n++;
  const taken = new Set(state.players.map((p) => p.name.toLowerCase()));
  const base = BOT_NAMES.find((b) => !taken.has(`${b} (bot)`.toLowerCase())) ?? `Bot ${n}`;
  const bot: Player = { id: `bot-${n}`, name: `${base} (bot)`, score: 0, isConnected: true, isBot: true };
  return ok(addLog({ ...state, players: [...state.players, bot] }, `${bot.name} joined.`));
}

function updateSettings(state: GameState, hostId: string, patch: Partial<Settings>): ActionResult {
  if (hostId !== state.hostId) return fail("Only the host can change settings.");
  if (state.phase !== "lobby") return fail("Settings can only be changed in the lobby.");
  const s = { ...state.settings, ...patch };
  const settings: Settings = {
    totalRounds: clampInt(s.totalRounds, 1, 20),
    definitionTimer: clampInt(s.definitionTimer, 10, 300),
    votingTimer: clampInt(s.votingTimer, 10, 180),
    categories: [...new Set(s.categories)].filter((c) => BUILT_IN_CATEGORIES.includes(c)),
    pointsForFindingReal: clampInt(s.pointsForFindingReal, 0, 10),
    pointsPerVoteReceived: clampInt(s.pointsPerVoteReceived, 0, 10),
    bestBluffBonus: clampInt(s.bestBluffBonus, 0, 10),
    nextRoundTimer: clampInt(s.nextRoundTimer ?? 0, 0, 120),
    wordSource: (["builtin", "mixed", "house"] as const).includes(s.wordSource) ? s.wordSource : "builtin",
  };
  return ok({ ...state, settings });
}

function setWordPack(state: GameState, hostId: string, text: string): ActionResult {
  if (hostId !== state.hostId) return fail("Only the host can load prompts.");
  if (state.phase !== "lobby") return fail("Words can only be changed in the lobby.");
  if (typeof text !== "string") return fail("That isn't a prompt pack.");
  if (!text.trim()) {
    const settings = state.settings.wordSource === "builtin" ? state.settings : { ...state.settings, wordSource: "builtin" as const };
    return ok(state.wordPack ? addLog({ ...state, wordPack: null, settings }, "The house prompts were removed.") : state);
  }
  const { words, errors } = parsePack(text);
  if (errors.length) return fail(errors.slice(0, 3).join(" ") + (errors.length > 3 ? ` (and ${errors.length - 3} more)` : ""));
  if (words.length === 0) return fail("Add at least one line, as “prompt: answer”.");
  const host = findPlayer(state, hostId)!;
  // Loading a pack switches the room to use it, mixed in with the built-in words.
  const settings = state.settings.wordSource === "builtin" ? { ...state.settings, wordSource: "mixed" as const } : state.settings;
  return ok(
    addLog(
      { ...state, settings, wordPack: { authorId: hostId, text, words } },
      `${host.name} loaded ${words.length} house word${words.length === 1 ? "" : "s"}.`,
    ),
  );
}


/** Removes a player entirely (lobby only) and hands on the host role if needed. */
function dropPlayer(state: GameState, playerId: string, verb: string): GameState {
  const player = findPlayer(state, playerId)!;
  const next = addLog({ ...state, players: state.players.filter((p) => p.id !== playerId) }, `${player.name} ${verb}.`);
  return playerId === state.hostId ? handOffHost(next) : next;
}

/** Gives the host role to a connected human. With nobody here, it waits for the next one to join. */
function handOffHost(state: GameState): GameState {
  const heir = state.players.find((p) => p.isConnected && !p.isBot);
  if (!heir) return state;
  return addLog({ ...state, hostId: heir.id }, `${heir.name} is now the host.`);
}

function cleanName(name: string): string {
  return name.replace(/\s+/g, " ").trim().slice(0, MAX_NAME_LENGTH).trim();
}

function uniqueName(state: GameState, name: string, selfId?: string): string {
  const taken = new Set(state.players.filter((p) => p.id !== selfId).map((p) => p.name.toLowerCase()));
  if (!taken.has(name.toLowerCase())) return name;
  let n = 2;
  while (taken.has(`${name} ${n}`.toLowerCase())) n++;
  return `${name} ${n}`;
}

function clampInt(value: unknown, min: number, max: number): number {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
}

// ---------------------------------------------------------------------------
// Actions

function startGame(state: GameState, playerId: string, now: number): ActionResult {
  if (state.phase !== "lobby") return fail("The game has already started.");
  if (playerId !== state.hostId) return fail("Only the host can start the game.");
  const count = state.players.filter((p) => p.isConnected).length;
  if (count < MIN_PLAYERS) return fail(`At least ${MIN_PLAYERS} players are needed.`);
  if (count > MAX_PLAYERS) return fail(`At most ${MAX_PLAYERS} players can play.`);
  if (wordPool(state).length === 0) {
    return fail(state.settings.wordSource === "house" ? "Load some house prompts first, or include the built-in ones." : "Nothing to play in those categories.");
  }
  const started: GameState = { ...state, phase: "playing", roundNumber: 0 };
  return ok(beginRound(addLog(started, "The game has started."), now));
}

function submitDefinition(state: GameState, playerId: string, text: string, now: number): ActionResult {
  const round = state.currentRound;
  if (state.phase !== "playing" || round?.phase !== "writing") return fail("Answers are not being collected.");
  const player = findPlayer(state, playerId);
  if (!player) return fail("Unknown player.");
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return fail("Write an answer first.");
  if (clean.length > MAX_DEFINITION_LENGTH) return fail(`Keep it under ${MAX_DEFINITION_LENGTH} characters.`);
  // Two identical cards would give themselves away as fakes.
  const key = normalizeDefinition(clean);
  if (Object.entries(round.submissions).some(([id, t]) => id !== playerId && normalizeDefinition(t) === key)) {
    return fail("Someone already wrote exactly that. Try something different!");
  }
  const firstTime = !(playerId in round.submissions);
  let next = withRound(state, { ...round, submissions: { ...round.submissions, [playerId]: clean } });
  if (firstTime) next = addLog(next, `${player.name} submitted an answer.`);
  return ok(advanceIfComplete(next, now));
}

function vote(state: GameState, playerId: string, definitionId: string, now: number): ActionResult {
  const round = state.currentRound;
  if (state.phase !== "playing" || round?.phase !== "voting") return fail("Voting is not open.");
  const player = findPlayer(state, playerId);
  if (!player) return fail("Unknown player.");
  const def = round.definitions.find((d) => d.id === definitionId);
  if (!def) return fail("That answer doesn't exist.");
  if (def.authorId === playerId || (def.authorId === REAL && round.knewIt.includes(playerId))) {
    return fail("You can't vote for your own answer.");
  }
  const firstTime = !(playerId in round.votes);
  let next = withRound(state, { ...round, votes: { ...round.votes, [playerId]: definitionId } });
  if (firstTime) next = addLog(next, `${player.name} voted.`);
  return ok(advanceIfComplete(next, now));
}

/** Ends the current phase if its deadline has passed. */
export function tick(state: GameState, now: number): GameState {
  const round = state.currentRound;
  if (state.phase !== "playing" || !round || round.phaseEndsAt === null) return state;
  if (now < round.phaseEndsAt) return state;
  if (round.phase === "reveal") return advanceRound(state, now);
  // After everyone voted, the deadline is just the short grace period: nobody ran out of time.
  return endPhase(everyoneDone(state) ? state : addLog(state, "Time's up."), now);
}

function hold(state: GameState, playerId: string): ActionResult {
  if (playerId !== state.hostId) return fail("Only the host can do that.");
  const round = state.currentRound;
  if (state.phase !== "playing" || round?.phase !== "reveal") return fail("There's no round to hold.");
  if (round.phaseEndsAt === null) return ok(state);
  return ok(addLog(withRound(state, { ...round, phaseEndsAt: null }), "The host is holding the next round."));
}

function skipPhase(state: GameState, playerId: string, now: number): ActionResult {
  if (playerId !== state.hostId) return fail("Only the host can skip ahead.");
  const round = state.currentRound;
  if (state.phase !== "playing" || !round || round.phase === "reveal") return fail("There's nothing to skip.");
  return ok(endPhase(addLog(state, "The host skipped ahead."), now));
}

function nextRound(state: GameState, playerId: string, now: number): ActionResult {
  if (playerId !== state.hostId) return fail("Only the host can move on.");
  if (state.phase !== "playing" || state.currentRound?.phase !== "reveal") return fail("Finish this round first.");
  return ok(advanceRound(state, now));
}

/** From the reveal: the next round, or game over after the last one. */
function advanceRound(state: GameState, now: number): GameState {
  if (state.roundNumber >= state.settings.totalRounds) {
    const best = Math.max(...state.players.map((p) => p.score));
    const winners = state.players.filter((p) => p.score === best).map((p) => p.name);
    return addLog({ ...state, phase: "gameover" }, `Game over. Winner: ${winners.join(" & ")} with ${best} points.`);
  }
  return beginRound(state, now);
}

function rematch(state: GameState, playerId: string): ActionResult {
  if (playerId !== state.hostId) return fail("Only the host can start a rematch.");
  if (state.phase !== "gameover") return fail("The game isn't over yet.");
  return ok(
    addLog(
      {
        ...state,
        phase: "lobby",
        currentRound: null,
        roundNumber: 0,
        // Players who left during the game don't keep a seat in the new lobby.
        players: state.players.filter((p) => p.isConnected).map((p) => ({ ...p, score: 0 })),
      },
      "Rematch! Back to the lobby.",
    ),
  );
}

function setConnected(state: GameState, playerId: string, isConnected: boolean, now: number): ActionResult {
  const player = findPlayer(state, playerId);
  if (!player) return fail("Unknown player.");
  if (player.isConnected === isConnected) return ok(state);
  // In the lobby there's no seat to keep: just free it.
  if (!isConnected && state.phase === "lobby") return ok(dropPlayer(state, playerId, "left"));
  let next: GameState = {
    ...state,
    players: state.players.map((p) => (p.id === playerId ? { ...p, isConnected } : p)),
  };
  next = addLog(next, `${player.name} ${isConnected ? "reconnected" : "disconnected"}.`);
  if (!isConnected && playerId === state.hostId) next = handOffHost(next);
  // A missing player shouldn't hold up the round.
  return ok(advanceIfComplete(next, now));
}

// ---------------------------------------------------------------------------
// Round flow

function beginRound(state: GameState, now: number): GameState {
  const pool = wordPool(state);
  if (pool.length === 0) return state; // startGame checks this; settings can't change mid-game
  let unused = pool.filter((w) => !state.usedWordIds.includes(w.id));
  let used = state.usedWordIds;
  if (unused.length === 0) {
    // Every word in the pool has been played: start over.
    unused = pool;
    used = used.filter((id) => !pool.some((w) => w.id === id));
  }
  // Pick a category first, then a prompt in it, so small categories (laws) come up as often as big ones (words).
  const types = [...new Set(unused.map((w) => w.type))];
  const [r1, rng1] = nextRandom(state.rngState);
  const type = types[Math.floor(r1 * types.length)];
  const ofType = unused.filter((w) => w.type === type);
  const [r2, rngState] = nextRandom(rng1);
  const entry = ofType[Math.floor(r2 * ofType.length)];
  const round: Round = {
    wordId: entry.id,
    word: entry.word,
    type: entry.type,
    kind: entry.kind,
    category: entry.category,
    realDefinition: entry.definition,
    phase: "writing",
    phaseEndsAt: now + ROUND_INTRO_MS + state.settings.definitionTimer * 1000,
    submissions: {},
    definitions: [],
    votes: {},
    knewIt: [],
    results: null,
  };
  const roundNumber = state.roundNumber + 1;
  return addLog(
    { ...state, rngState, roundNumber, currentRound: round, usedWordIds: [...used, entry.id] },
    `Round ${roundNumber}: “${entry.word}”.`,
  );
}

/** Moves on as soon as every connected player has done their part. */
function advanceIfComplete(state: GameState, now: number): GameState {
  const round = state.currentRound;
  if (state.phase !== "playing" || !round || round.phase === "reveal") return state;
  if (!everyoneDone(state)) return state;
  if (round.phase === "writing") return openVoting(state, now);
  // Voting: close shortly, rather than the instant the last vote lands.
  const endsAt = Math.min(round.phaseEndsAt ?? Infinity, now + VOTE_GRACE_MS);
  return endsAt === round.phaseEndsAt ? state : withRound(state, { ...round, phaseEndsAt: endsAt });
}

function everyoneDone(state: GameState): boolean {
  const round = state.currentRound!;
  const waitingOn = round.phase === "writing" ? round.submissions : round.votes;
  return state.players.filter((p) => p.isConnected).every((p) => p.id in waitingOn);
}

function endPhase(state: GameState, now: number): GameState {
  const round = state.currentRound!;
  return round.phase === "writing" ? openVoting(state, now) : revealRound(state, now);
}

function openVoting(state: GameState, now: number): GameState {
  const round = state.currentRound!;
  // Someone who wrote the real definition word for word isn't shown twice: that would give it away.
  const real = normalizeDefinition(round.realDefinition);
  const knewIt = Object.keys(round.submissions).filter((id) => normalizeDefinition(round.submissions[id]) === real);
  const entries: Omit<Definition, "id">[] = [
    { text: round.realDefinition, authorId: REAL, votes: [] },
    ...Object.entries(round.submissions)
      .filter(([authorId]) => !knewIt.includes(authorId))
      .map(([authorId, text]) => ({ text, authorId, votes: [] })),
  ];
  const [shuffled, rngState] = shuffle(entries, state.rngState);
  const definitions = shuffled.map((d, i) => ({ ...d, id: `d${i + 1}` }));
  const next = withRound(
    { ...state, rngState },
    { ...round, phase: "voting", phaseEndsAt: now + state.settings.votingTimer * 1000, definitions, knewIt },
  );
  return addLog(next, `Voting is open: ${definitions.length} answers.`);
}

function revealRound(state: GameState, now: number): GameState {
  const round = state.currentRound!;
  const { pointsForFindingReal, pointsPerVoteReceived, bestBluffBonus } = state.settings;

  const definitions = round.definitions.map((d) => ({
    ...d,
    votes: Object.entries(round.votes)
      .filter(([, defId]) => defId === d.id)
      .map(([voterId]) => voterId),
  }));

  const results: Record<string, RoundResult> = {};
  for (const p of state.players) results[p.id] = { delta: 0, foundReal: false, fooled: 0, bestBluff: false, knewIt: false };
  // Knowing the word counts as finding it.
  for (const id of round.knewIt) {
    if (!results[id]) continue;
    results[id].knewIt = results[id].foundReal = true;
    results[id].delta += pointsForFindingReal;
  }
  for (const d of definitions) {
    for (const voterId of d.votes) {
      if (!results[voterId]) continue;
      if (d.authorId === REAL) {
        if (results[voterId].foundReal) continue;
        results[voterId].foundReal = true;
        results[voterId].delta += pointsForFindingReal;
      } else if (d.authorId !== voterId && results[d.authorId]) {
        results[d.authorId].fooled += 1;
        results[d.authorId].delta += pointsPerVoteReceived;
      }
    }
  }
  const mostFooled = Math.max(0, ...Object.values(results).map((r) => r.fooled));
  if (mostFooled > 0) {
    for (const r of Object.values(results)) {
      if (r.fooled !== mostFooled) continue;
      r.bestBluff = true;
      r.delta += bestBluffBonus;
    }
  }

  const players = state.players.map((p) => ({ ...p, score: p.score + results[p.id].delta }));
  const finders = state.players.filter((p) => results[p.id].foundReal).map((p) => p.name);
  // Optionally move on by itself, once everyone has had time to watch the reveal.
  const auto = state.settings.nextRoundTimer ?? 0;
  const phaseEndsAt = auto > 0 ? now + revealDurationMs(definitions) + auto * 1000 : null;
  const next = withRound({ ...state, players }, { ...round, phase: "reveal", phaseEndsAt, definitions, results });
  return addLog(
    next,
    `The real answer for “${round.word}”: ${round.realDefinition} ` +
      (finders.length ? `Found by ${finders.join(", ")}.` : "Nobody found it!"),
    "reveal",
  );
}

// ---------------------------------------------------------------------------
// Helpers

function ok(state: GameState): ActionResult {
  return { ok: true, state };
}

function fail(error: string): ActionResult {
  return { ok: false, error };
}

function findPlayer(state: GameState, id: string): Player | undefined {
  return state.players.find((p) => p.id === id);
}

function withRound(state: GameState, round: Round): GameState {
  return { ...state, currentRound: round };
}

function addLog(state: GameState, text: string, kind?: LogEntry["kind"]): GameState {
  const seq = (state.log.at(-1)?.seq ?? 0) + 1;
  const entry: LogEntry = kind ? { seq, round: state.roundNumber, text, kind } : { seq, round: state.roundNumber, text };
  // Bounded, so long-lived rooms stay small to store and send.
  const log = [...state.log, entry].slice(-LOG_LIMIT);
  return { ...state, log };
}
