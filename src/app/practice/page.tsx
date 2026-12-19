"use client";

import { useMemo, useState } from "react";
import { Game } from "@/components/game/Game";
import { Setup, type SetupResult } from "@/components/Setup";
import { BOT_NAMES } from "@/game/bots";
import { useLocalGame } from "@/components/useLocalGame";
import { applyAction, createGame } from "@/game/engine";
import type { GameState } from "@/game/types";
import { viewFor } from "@/game/view";

const HUMAN_ID = "p0";

function newRoomCode() {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  return Array.from({ length: 4 }, () => letters[Math.floor(Math.random() * letters.length)]).join("");
}

function startLocalGame(setup: SetupResult): GameState {
  const game = createGame({
    roomCode: newRoomCode(),
    seed: Math.floor(Math.random() * 2 ** 31),
    settings: setup.settings,
    players: [
      { id: HUMAN_ID, name: setup.name },
      ...BOT_NAMES.slice(0, setup.botCount).map((name, i) => ({ id: `p${i + 1}`, name, isBot: true })),
    ],
  });
  const started = applyAction(game, { type: "START_GAME", playerId: HUMAN_ID, now: Date.now() });
  if (!started.ok) throw new Error(started.error);
  return started.state;
}

export default function PracticePage() {
  const [game, setGame] = useState<{ key: number; state: GameState } | null>(null);
  if (!game) return <Setup onStart={(setup) => setGame({ key: Date.now(), state: startLocalGame(setup) })} />;
  return <LocalGame key={game.key} initial={game.state} onQuit={() => setGame(null)} />;
}

function LocalGame({ initial, onQuit }: { initial: GameState; onQuit: () => void }) {
  const { state, dispatch, error, now } = useLocalGame(initial);
  const [viewerId, setViewerId] = useState(HUMAN_ID);
  const view = useMemo(() => viewFor(state, viewerId), [state, viewerId]);
  return (
    <Game
      view={view}
      dispatch={dispatch}
      now={now}
      error={error}
      onQuit={onQuit}
      onRename={(name) => dispatch({ type: "JOIN", playerId: viewerId, name, now: Date.now() })}
      viewAs={{ options: state.players.map((p) => ({ id: p.id, name: p.name })), onChange: setViewerId }}
    />
  );
}
