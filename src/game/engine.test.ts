import { describe, expect, it } from "vitest";
import { applyAction, createGame, ROUND_INTRO_MS, SCORING_PRESETS, VOTE_GRACE_MS } from "./engine";
import { parsePack } from "./packs";
import { CATEGORY_INFO, WORDS } from "./words";
import { BUILT_IN_CATEGORIES } from "./types";
import { planBotMove } from "./bots";
import { REAL, type GameAction, type GameState } from "./types";
import { viewFor } from "./view";

const T0 = 1_000_000;

function newGame(players = 4, rounds = 2): GameState {
  return createGame({
    roomCode: "TEST",
    seed: 42,
    players: Array.from({ length: players }, (_, i) => ({ id: `p${i}`, name: `P${i}` })),
    settings: { totalRounds: rounds, definitionTimer: 60, votingTimer: 30 },
  });
}

function act(state: GameState, action: GameAction): GameState {
  const result = applyAction(state, action);
  if (!result.ok) throw new Error(result.error);
  return result.state;
}

function rejects(state: GameState, action: GameAction): string {
  const result = applyAction(state, action);
  if (result.ok) throw new Error("expected the action to be rejected");
  return result.error;
}

function started(players = 4, rounds = 2) {
  return act(newGame(players, rounds), { type: "START_GAME", playerId: "p0", now: T0 });
}

function allSubmit(state: GameState): GameState {
  return state.players.reduce(
    (s, p) => act(s, { type: "SUBMIT_DEFINITION", playerId: p.id, text: `fake by ${p.id}`, now: T0 + 1 }),
    state,
  );
}

function realId(state: GameState) {
  return state.currentRound!.definitions.find((d) => d.authorId === REAL)!.id;
}

function defBy(state: GameState, authorId: string) {
  return state.currentRound!.definitions.find((d) => d.authorId === authorId)!.id;
}

describe("lobby", () => {
  it("only the host can start, with enough players", () => {
    expect(rejects(newGame(), { type: "START_GAME", playerId: "p1", now: T0 })).toMatch(/host/);
    expect(rejects(newGame(2), { type: "START_GAME", playerId: "p0", now: T0 })).toMatch(/At least/);
    const s = started();
    expect(s.phase).toBe("playing");
    expect(s.roundNumber).toBe(1);
    expect(s.currentRound?.phase).toBe("writing");
    expect(s.currentRound?.phaseEndsAt).toBe(T0 + ROUND_INTRO_MS + 60_000);
  });
});

describe("writing", () => {
  it("rejects empty or overlong definitions and normalizes whitespace", () => {
    const s = started();
    expect(rejects(s, { type: "SUBMIT_DEFINITION", playerId: "p1", text: "   ", now: T0 })).toMatch(/Write/);
    expect(rejects(s, { type: "SUBMIT_DEFINITION", playerId: "p1", text: "x".repeat(161), now: T0 })).toMatch(/under/);
    const s2 = act(s, { type: "SUBMIT_DEFINITION", playerId: "p1", text: "  a   small\nfish ", now: T0 });
    expect(s2.currentRound!.submissions.p1).toBe("a small fish");
  });

  it("lets a player edit their definition before the phase ends", () => {
    let s = started();
    s = act(s, { type: "SUBMIT_DEFINITION", playerId: "p1", text: "first", now: T0 });
    s = act(s, { type: "SUBMIT_DEFINITION", playerId: "p1", text: "second", now: T0 });
    expect(s.currentRound!.submissions.p1).toBe("second");
  });

  it("keeps submissions private until voting", () => {
    const s = act(started(), { type: "SUBMIT_DEFINITION", playerId: "p1", text: "secret", now: T0 });
    const other = viewFor(s, "p2");
    expect(JSON.stringify(other)).not.toContain("secret");
    expect(other.players.find((p) => p.id === "p1")!.hasSubmitted).toBe(true);
    expect(viewFor(s, "p1").round!.myDefinition).toBe("secret");
    // The real definition is hidden from everyone before the reveal.
    expect(JSON.stringify(other)).not.toContain(s.currentRound!.realDefinition);
  });

  it("opens voting as soon as everyone has submitted", () => {
    const s = allSubmit(started());
    const round = s.currentRound!;
    expect(round.phase).toBe("voting");
    expect(round.definitions).toHaveLength(5);
    expect(round.definitions.filter((d) => d.authorId === REAL)).toHaveLength(1);
    expect(round.phaseEndsAt).toBe(T0 + 1 + 30_000);
  });

  it("opens voting when the timer runs out, with whatever was submitted", () => {
    let s = act(started(), { type: "SUBMIT_DEFINITION", playerId: "p1", text: "lonely", now: T0 });
    s = act(s, { type: "TICK", now: T0 + ROUND_INTRO_MS + 59_999 });
    expect(s.currentRound!.phase).toBe("writing");
    s = act(s, { type: "TICK", now: T0 + ROUND_INTRO_MS + 60_000 });
    expect(s.currentRound!.phase).toBe("voting");
    expect(s.currentRound!.definitions).toHaveLength(2);
  });
});

describe("voting", () => {
  it("hides authors during voting and forbids voting for yourself", () => {
    const s = allSubmit(started());
    const view = viewFor(s, "p1");
    expect(view.round!.definitions.every((d) => d.authorId === null && d.votes === null)).toBe(true);
    expect(view.round!.definitions.filter((d) => d.isMine)).toHaveLength(1);
    expect(rejects(s, { type: "VOTE", playerId: "p1", definitionId: defBy(s, "p1"), now: T0 })).toMatch(/own/);
  });

  it("scores finding the real definition and fooling others", () => {
    let s = allSubmit(started());
    const real = realId(s);
    s = act(s, { type: "VOTE", playerId: "p0", definitionId: real, now: T0 + 2 });
    s = act(s, { type: "VOTE", playerId: "p1", definitionId: defBy(s, "p0"), now: T0 + 2 });
    s = act(s, { type: "VOTE", playerId: "p2", definitionId: defBy(s, "p0"), now: T0 + 2 });
    expect(s.currentRound!.phase).toBe("voting");
    s = act(s, { type: "VOTE", playerId: "p3", definitionId: real, now: T0 + 2 });
    // Everyone has voted: voting closes after a short pause, without a "Time's up".
    expect(s.currentRound!.phase).toBe("voting");
    expect(s.currentRound!.phaseEndsAt).toBe(T0 + 2 + VOTE_GRACE_MS);
    s = act(s, { type: "TICK", now: T0 + 2 + VOTE_GRACE_MS });

    const round = s.currentRound!;
    expect(round.phase).toBe("reveal");
    expect(s.log.some((e) => e.text === "Time's up.")).toBe(false);
    expect(round.results!.p0).toEqual({ delta: 4, foundReal: true, fooled: 2, bestBluff: true, knewIt: false });
    expect(round.results!.p1).toEqual({ delta: 0, foundReal: false, fooled: 0, bestBluff: false, knewIt: false });
    expect(round.results!.p3).toEqual({ delta: 2, foundReal: true, fooled: 0, bestBluff: false, knewIt: false });
    expect(s.players.map((p) => p.score)).toEqual([4, 0, 0, 2]);

    const view = viewFor(s, "p1");
    expect(view.round!.realDefinition).toBe(round.realDefinition);
    expect(view.round!.definitions.find((d) => d.id === real)!.votes).toEqual(["p0", "p3"]);
    expect(s.log.at(-1)!.kind).toBe("reveal");
  });

  it("moves on by itself after the reveal, unless the host holds it", () => {
    let s = allSubmit(started(3, 2));
    s = act(s, { type: "SKIP_PHASE", playerId: "p0", now: T0 });
    const endsAt = s.currentRound!.phaseEndsAt!;
    // The reveal's own length, plus the default 20 seconds.
    expect(endsAt).toBeGreaterThan(T0 + 20_000);
    expect(act(s, { type: "TICK", now: endsAt - 1 }).currentRound!.phase).toBe("reveal");
    expect(act(s, { type: "TICK", now: endsAt }).roundNumber).toBe(2);

    expect(rejects(s, { type: "HOLD", playerId: "p1" })).toMatch(/host/);
    const held = act(s, { type: "HOLD", playerId: "p0" });
    expect(held.currentRound!.phaseEndsAt).toBeNull();
    expect(act(held, { type: "TICK", now: endsAt + 60_000 }).roundNumber).toBe(1);
    expect(act(held, { type: "NEXT_ROUND", playerId: "p0", now: endsAt }).roundNumber).toBe(2);

    // With the timer off, only the host moves on.
    let manual = act(newGame(3), { type: "UPDATE_SETTINGS", playerId: "p0", settings: { nextRoundTimer: 0 } });
    manual = act(allSubmit(act(manual, { type: "START_GAME", playerId: "p0", now: T0 })), { type: "SKIP_PHASE", playerId: "p0", now: T0 });
    expect(manual.currentRound!.phaseEndsAt).toBeNull();
  });

  it("a changed vote replaces the old one", () => {
    let s = allSubmit(started());
    s = act(s, { type: "VOTE", playerId: "p0", definitionId: defBy(s, "p1"), now: T0 });
    s = act(s, { type: "VOTE", playerId: "p0", definitionId: realId(s), now: T0 });
    s = act(s, { type: "SKIP_PHASE", playerId: "p0", now: T0 });
    expect(s.currentRound!.results!.p1.fooled).toBe(0);
    expect(s.currentRound!.results!.p0.foundReal).toBe(true);
  });
});

describe("flow", () => {
  it("runs the set number of rounds, then ends; rematch resets scores", () => {
    let s = started(3, 2);
    const words = new Set<string>();
    for (let r = 1; r <= 2; r++) {
      words.add(s.currentRound!.word);
      s = allSubmit(s);
      s = act(s, { type: "VOTE", playerId: "p1", definitionId: realId(s), now: T0 });
      s = act(s, { type: "SKIP_PHASE", playerId: "p0", now: T0 });
      expect(s.currentRound!.phase).toBe("reveal");
      expect(rejects(s, { type: "NEXT_ROUND", playerId: "p1", now: T0 })).toMatch(/host/);
      s = act(s, { type: "NEXT_ROUND", playerId: "p0", now: T0 });
    }
    expect(words.size).toBe(2);
    expect(s.phase).toBe("gameover");
    expect(s.players.find((p) => p.id === "p1")!.score).toBe(4);

    s = act(s, { type: "REMATCH", playerId: "p0" });
    expect(s.phase).toBe("lobby");
    expect(s.players.every((p) => p.score === 0)).toBe(true);
  });

  it("is deterministic for a given seed", () => {
    const a = allSubmit(started());
    const b = allSubmit(started());
    expect(a.currentRound!.word).toBe(b.currentRound!.word);
    expect(a.currentRound!.definitions).toEqual(b.currentRound!.definitions);
  });

  it("doesn't wait for disconnected players, and passes the host role on", () => {
    let s = started();
    s = act(s, { type: "SET_CONNECTED", playerId: "p0", isConnected: false, now: T0 });
    expect(s.hostId).toBe("p1");
    for (const id of ["p1", "p2", "p3"]) {
      s = act(s, { type: "SUBMIT_DEFINITION", playerId: id, text: `by ${id}`, now: T0 });
    }
    expect(s.currentRound!.phase).toBe("voting");
  });

  it("plays only the chosen categories", () => {
    const s = act(
      createGame({
        roomCode: "T",
        seed: 7,
        players: [{ id: "a", name: "A" }, { id: "b", name: "B" }, { id: "c", name: "C" }],
        settings: { categories: ["laws"] },
      }),
      { type: "START_GAME", playerId: "a", now: T0 },
    );
    expect(s.currentRound!.type).toBe("laws");
    expect(viewFor(s, "a").round!.type).toBe("laws");
  });
});

describe("rooms", () => {
  const empty = () => createGame({ roomCode: "ROOM", seed: 1, players: [] });
  const join = (s: GameState, id: string, name = id) => act(s, { type: "JOIN", playerId: id, name, now: T0 });

  it("the first human to join hosts; names are cleaned and made unique", () => {
    let s = join(empty(), "a", "  Sam   Lee ");
    s = join(s, "b", "sam lee");
    expect(s.hostId).toBe("a");
    expect(s.players.map((p) => p.name)).toEqual(["Sam Lee", "sam lee 2"]);
    expect(rejects(s, { type: "JOIN", playerId: "c", name: "   ", now: T0 })).toMatch(/name/);
  });

  it("joining again with a new name renames you", () => {
    let s = join(join(empty(), "a", "Sam"), "b", "Kai");
    s = join(s, "a", "Kai");
    expect(s.players.map((p) => p.name)).toEqual(["Kai 2", "Kai"]);
    expect(s.log.at(-1)!.text).toBe("Sam is now called Kai 2.");
  });

  it("rejoining keeps your seat and score", () => {
    let s = started();
    s = act(s, { type: "SET_CONNECTED", playerId: "p2", isConnected: false, now: T0 });
    s = { ...s, players: s.players.map((p) => (p.id === "p2" ? { ...p, score: 7 } : p)) };
    s = join(s, "p2", "P2");
    expect(s.players).toHaveLength(4);
    expect(s.players.find((p) => p.id === "p2")).toMatchObject({ score: 7, isConnected: true });
  });

  it("in the lobby, leaving frees the seat and passes the host role to a human", () => {
    let s = join(join(empty(), "a"), "b");
    s = act(s, { type: "ADD_BOT", playerId: "a" });
    s = act(s, { type: "LEAVE", playerId: "a", now: T0 });
    expect(s.players.map((p) => p.id)).toEqual(["b", "bot-1"]);
    expect(s.hostId).toBe("b");
  });

  it("a bot never becomes host; the next human to arrive does", () => {
    let s = act(join(empty(), "a"), { type: "ADD_BOT", playerId: "a" });
    s = act(s, { type: "LEAVE", playerId: "a", now: T0 });
    expect(s.hostId).toBe("a");
    s = join(s, "z");
    expect(s.hostId).toBe("z");
  });

  it("caps the room at 8 seats", () => {
    let s = join(empty(), "h");
    for (let i = 0; i < 7; i++) s = act(s, { type: "ADD_BOT", playerId: "h" });
    expect(s.players).toHaveLength(8);
    expect(rejects(s, { type: "JOIN", playerId: "late", name: "Late", now: T0 })).toMatch(/full/);
    expect(rejects(s, { type: "ADD_BOT", playerId: "h" })).toMatch(/full/);
  });

  it("only the host edits settings, in the lobby, within limits", () => {
    let s = join(join(empty(), "a"), "b");
    expect(rejects(s, { type: "UPDATE_SETTINGS", playerId: "b", settings: { totalRounds: 3 } })).toMatch(/host/);
    s = act(s, {
      type: "UPDATE_SETTINGS",
      playerId: "a",
      settings: { totalRounds: 99, votingTimer: 1, categories: ["people", "bogus" as never, "people"] },
    });
    expect(s.settings).toMatchObject({ totalRounds: 20, votingTimer: 10, categories: ["people"] });
  });

  it("only the host can remove players, and only in the lobby", () => {
    let s = join(join(empty(), "a"), "b");
    expect(rejects(s, { type: "REMOVE_PLAYER", playerId: "b", targetId: "a", now: T0 })).toMatch(/host/);
    s = act(s, { type: "REMOVE_PLAYER", playerId: "a", targetId: "b", now: T0 });
    expect(s.players.map((p) => p.id)).toEqual(["a"]);
  });

  it("players can join mid-game and take part in the current round", () => {
    let s = join(started(3), "late", "Late");
    expect(s.players).toHaveLength(4);
    s = allSubmit(s);
    expect(s.currentRound!.definitions).toHaveLength(5);
  });

  it("spectators see no private data", () => {
    const s = act(started(), { type: "SUBMIT_DEFINITION", playerId: "p1", text: "secret", now: T0 });
    const v = viewFor(s, "watcher");
    expect(v.isSpectator).toBe(true);
    expect(JSON.stringify(v)).not.toContain("secret");
  });
});

describe("built-in prompts", () => {
  it("has plenty of distinct words with tidy, short definitions", () => {
    const words = WORDS.filter((w) => w.type === "words");
    expect(words.length).toBeGreaterThanOrEqual(200);
    expect(new Set(words.map((w) => w.word)).size).toBe(words.length);
    for (const w of words) {
      // A definition that repeats its word is a giveaway.
      expect(w.definition.toLowerCase(), w.word).not.toContain(w.word.toLowerCase());
    }
  });

  it("covers every category, with answers that could pass as a player's", () => {
    for (const c of BUILT_IN_CATEGORIES) {
      const list = WORDS.filter((w) => w.type === c);
      expect(list.length, c).toBeGreaterThanOrEqual(15);
      expect(new Set(list.map((w) => w.word)).size, c).toBe(list.length);
      expect(CATEGORY_INFO[c].question, c).toMatch(/\?$/);
    }
    for (const w of WORDS) {
      expect(w.definition.length, w.word).toBeLessThanOrEqual(160);
      // Laws give the start of a sentence; their answers finish it.
      if (w.type === "laws") {
        expect(w.word, w.word).toMatch(/…$/);
        expect(w.definition, w.word).toMatch(/^[a-z].*\.$/);
      } else {
        expect(w.definition, w.word).toMatch(/^[A-Z“"'].*[.!?]['"”]?$/);
      }
    }
    expect(new Set(WORDS.map((w) => w.id)).size).toBe(WORDS.length);
  });

  it("gives every category a fair share of rounds, however many prompts it has", () => {
    const counts: Record<string, number> = {};
    for (let seed = 1; seed <= 600; seed++) {
      const s = act({ ...newGame(3), rngState: seed }, { type: "START_GAME", playerId: "p0", now: T0 });
      counts[s.currentRound!.type] = (counts[s.currentRound!.type] ?? 0) + 1;
    }
    for (const c of BUILT_IN_CATEGORIES) expect(counts[c], c).toBeGreaterThan(60);
  });

  it("bots answer in kind: invented initials use the right letters", () => {
    const s = act(
      createGame({ roomCode: "T", seed: 3, players: [{ id: "a", name: "A" }, { id: "bot-1", name: "B", isBot: true }, { id: "c", name: "C" }], settings: { categories: ["initials"] } }),
      { type: "START_GAME", playerId: "a", now: T0 },
    );
    const plan = planBotMove(viewFor(s, "bot-1"), () => 0.5, T0)!;
    expect(plan.action.type).toBe("SUBMIT_DEFINITION");
    const text = (plan.action as { text: string }).text;
    const letters = s.currentRound!.word.replace(/\(.*\)/, "").toUpperCase().replace(/[^A-Z]/g, "");
    const initials = text.replace(/\.$/, "").split(" ").map((w) => w[0]).join("");
    expect(initials).toBe(letters);
  });
});

describe("house word packs", () => {
  const room = () => {
    let s = createGame({ roomCode: "P", seed: 3, players: [] });
    for (const id of ["host", "b", "c"]) s = act(s, { type: "JOIN", playerId: id, name: id, now: T0 });
    return s;
  };
  const PACK = "# our words\nGrandpa's hat: The old fedora nobody is allowed to touch.\nzorp - A noise the dishwasher makes.\n\nflumph\tTo sit down very heavily.";

  it("parses word: definition lines in several formats", () => {
    const { words, errors } = parsePack(PACK);
    expect(errors).toEqual([]);
    expect(words.map((w) => [w.word, w.definition])).toEqual([
      ["Grandpa's hat", "The old fedora nobody is allowed to touch."],
      ["zorp", "A noise the dishwasher makes."],
      ["flumph", "To sit down very heavily."],
    ]);
  });

  it("reports bad lines by number", () => {
    const { errors } = parsePack("good: fine\njust a word\ngood: again\nlong: " + "x".repeat(200));
    expect(errors).toEqual([
      'Line 2: write it as "prompt: answer", for example "word: definition".',
      'Line 3: "good" is already in the pack.',
      "Line 4: keep the answer under 160 characters, like the players' fakes.",
    ]);
  });

  it("puts lines after a [section] in that category", () => {
    const { words, errors } = parsePack("zorp: a noise\n[Movies]\nOur Trip (2019): Dad gets lost.\n[people]\nAunt Bev: Drove to Ohio.\n[nonsense]");
    expect(words.map((w) => [w.word, w.type, w.category])).toEqual([
      ["zorp", "words", "house"],
      ["Our Trip (2019)", "movies", "house"],
      ["Aunt Bev", "people", "house"],
    ]);
    expect(errors).toEqual(["Line 6: unknown section. Use one of [words], [people], [initials], [movies], [dates], [laws]."]);
  });

  it("only the host loads a pack; bad packs are refused whole", () => {
    const s = room();
    expect(rejects(s, { type: "SET_WORD_PACK", playerId: "b", text: PACK })).toMatch(/host/);
    expect(rejects(s, { type: "SET_WORD_PACK", playerId: "host", text: "oops" })).toMatch(/Line 1/);
    const loaded = act(s, { type: "SET_WORD_PACK", playerId: "host", text: PACK });
    expect(loaded.wordPack!.words).toHaveLength(3);
    expect(loaded.settings.wordSource).toBe("mixed");
    const cleared = act(loaded, { type: "SET_WORD_PACK", playerId: "host", text: "  " });
    expect(cleared.wordPack).toBeNull();
    expect(cleared.settings.wordSource).toBe("builtin");
  });

  it("plays only house words when asked, and keeps their definitions from other players", () => {
    let s = act(room(), { type: "SET_WORD_PACK", playerId: "host", text: PACK });
    s = act(s, { type: "UPDATE_SETTINGS", playerId: "host", settings: { wordSource: "house" } });
    const guest = JSON.stringify(viewFor(s, "b"));
    expect(guest).not.toContain("dishwasher");
    expect(viewFor(s, "b").wordPack).toEqual({ authorId: "host", wordCount: 3, text: null });
    expect(viewFor(s, "host").wordPack!.text).toBe(PACK);
    expect(viewFor(s, "b").poolSize).toBe(3);

    s = act(s, { type: "START_GAME", playerId: "host", now: T0 });
    expect(["Grandpa's hat", "zorp", "flumph"]).toContain(s.currentRound!.word);
    expect(s.currentRound!.category).toBe("house");
    expect(JSON.stringify(viewFor(s, "b"))).not.toContain(s.currentRound!.realDefinition);
  });

  it("won't start with house words only and no pack", () => {
    const s = act(room(), { type: "UPDATE_SETTINGS", playerId: "host", settings: { wordSource: "house" } });
    expect(rejects(s, { type: "START_GAME", playerId: "host", now: T0 })).toMatch(/house prompts/);
  });
});

describe("fair play", () => {
  it("refuses a fake identical to someone else's", () => {
    let s = act(started(), { type: "SUBMIT_DEFINITION", playerId: "p1", text: "A small fish.", now: T0 });
    expect(rejects(s, { type: "SUBMIT_DEFINITION", playerId: "p2", text: "a small  FISH", now: T0 })).toMatch(/already/);
    // Resubmitting your own is fine.
    s = act(s, { type: "SUBMIT_DEFINITION", playerId: "p1", text: "A small fish!", now: T0 });
    expect(s.currentRound!.submissions.p1).toBe("A small fish!");
  });

  it("knowing the word: one real card, marked as yours, worth the finding points", () => {
    let s = started();
    const real = s.currentRound!.realDefinition;
    for (const p of s.players) {
      const text = p.id === "p1" ? real.toLowerCase() : `fake by ${p.id}`;
      s = act(s, { type: "SUBMIT_DEFINITION", playerId: p.id, text, now: T0 });
    }
    const round = s.currentRound!;
    expect(round.knewIt).toEqual(["p1"]);
    expect(round.definitions).toHaveLength(4);
    expect(round.definitions.filter((d) => d.text.toLowerCase() === real.toLowerCase())).toHaveLength(1);
    const realCard = viewFor(s, "p1").round!.definitions.find((d) => d.text === real)!;
    expect(realCard.isMine).toBe(true);
    expect(rejects(s, { type: "VOTE", playerId: "p1", definitionId: realId(s), now: T0 })).toMatch(/own/);

    s = act(s, { type: "VOTE", playerId: "p1", definitionId: defBy(s, "p2"), now: T0 });
    s = act(s, { type: "SKIP_PHASE", playerId: "p0", now: T0 });
    expect(s.currentRound!.results!.p1).toMatchObject({ knewIt: true, foundReal: true, delta: 2 });
    expect(s.currentRound!.results!.p2.fooled).toBe(1);
  });
});

describe("scoring options", () => {
  it("the best-bluff bonus goes to everyone tied for most votes", () => {
    let s = act(newGame(4), { type: "UPDATE_SETTINGS", playerId: "p0", settings: SCORING_PRESETS.bluffer });
    s = allSubmit(act(s, { type: "START_GAME", playerId: "p0", now: T0 }));
    s = act(s, { type: "VOTE", playerId: "p0", definitionId: defBy(s, "p1"), now: T0 });
    s = act(s, { type: "VOTE", playerId: "p1", definitionId: defBy(s, "p2"), now: T0 });
    s = act(s, { type: "VOTE", playerId: "p2", definitionId: realId(s), now: T0 });
    s = act(s, { type: "VOTE", playerId: "p3", definitionId: realId(s), now: T0 });
    s = act(s, { type: "TICK", now: T0 + VOTE_GRACE_MS });
    const r = s.currentRound!.results!;
    // Bluffer's game: 1 for finding, 2 per player fooled, +2 best bluff.
    expect(r.p1).toMatchObject({ fooled: 1, bestBluff: true, delta: 4 });
    expect(r.p2).toMatchObject({ fooled: 1, bestBluff: true, delta: 5 });
    expect(r.p3).toMatchObject({ bestBluff: false, delta: 1 });
  });

  it("no bonus when nobody was fooled", () => {
    let s = act(newGame(3), { type: "UPDATE_SETTINGS", playerId: "p0", settings: { bestBluffBonus: 3 } });
    s = allSubmit(act(s, { type: "START_GAME", playerId: "p0", now: T0 }));
    for (const id of ["p0", "p1", "p2"]) s = act(s, { type: "VOTE", playerId: id, definitionId: realId(s), now: T0 });
    s = act(s, { type: "TICK", now: T0 + VOTE_GRACE_MS });
    expect(Object.values(s.currentRound!.results!).some((r) => r.bestBluff)).toBe(false);
  });
});

describe("protocol", () => {
  it("lets clients send every player action, and nothing the server owns", async () => {
    const { CLIENT_ACTION_TYPES } = await import("./protocol");
    const serverOnly = ["JOIN", "TICK", "SET_CONNECTED"];
    // Every action type in the reducer, from its switch statement.
    const src = (await import("node:fs")).readFileSync(new URL("./engine.ts", import.meta.url), "utf8");
    const all = [...src.matchAll(/case "([A-Z_]+)":/g)].map((m) => m[1]);
    expect([...CLIENT_ACTION_TYPES].sort()).toEqual(all.filter((t) => !serverOnly.includes(t)).sort());
  });
});
