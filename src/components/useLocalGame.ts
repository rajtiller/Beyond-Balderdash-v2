"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { planBotMove } from "@/game/bots";
import { applyAction } from "@/game/engine";
import { nextRandom } from "@/game/rng";
import type { GameAction, GameState } from "@/game/types";
import { viewFor } from "@/game/view";

/**
 * Runs the game engine in the browser for the Phase 1 prototype.
 * In Phase 2 this hook is replaced by one that sends actions to the room
 * server and receives a PlayerView back; components don't change.
 */
export function useLocalGame(initial: GameState) {
  const [state, setState] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const botTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const botRng = useRef(initial.rngState ^ 0x5bd1e995);

  const dispatch = useCallback((action: GameAction, quiet = false) => {
    setState((current) => {
      const result = applyAction(current, action);
      if (!result.ok) {
        if (!quiet) setError(result.error);
        return current;
      }
      return result.state;
    });
  }, []);

  // Clock: drives countdowns and ends phases when their timers run out.
  useEffect(() => {
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      dispatch({ type: "TICK", now: t }, true);
    }, 250);
    return () => clearInterval(id);
  }, [dispatch]);

  // Simulated players: each acts once per phase, after a human-ish delay.
  useEffect(() => {
    const round = state.currentRound;
    if (state.phase !== "playing" || !round) return;
    for (const bot of state.players.filter((p) => p.isBot && p.isConnected)) {
      const key = `${bot.id}:${state.roundNumber}:${round.phase}`;
      if (botTimers.current.has(key)) continue;
      const random = () => {
        const [value, next] = nextRandom(botRng.current);
        botRng.current = next;
        return value;
      };
      const plan = planBotMove(viewFor(state, bot.id), random, Date.now());
      if (!plan) continue;
      botTimers.current.set(
        key,
        setTimeout(() => dispatch({ ...plan.action, now: Date.now() } as GameAction, true), plan.delayMs),
      );
    }
  }, [state, dispatch]);

  useEffect(() => {
    const timers = botTimers.current;
    return () => {
      timers.forEach(clearTimeout);
      timers.clear();
    };
  }, []);

  useEffect(() => {
    if (!error) return;
    const id = setTimeout(() => setError(null), 3500);
    return () => clearTimeout(id);
  }, [error]);

  return { state, dispatch, error, now };
}
