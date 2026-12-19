"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BotScheduler } from "@/game/bots";
import { applyAction } from "@/game/engine";
import type { GameAction, GameState } from "@/game/types";

/**
 * Practice mode: runs the game engine in the browser, with simulated players.
 * Online rooms use useRoom instead; the screens are the same.
 */
export function useLocalGame(initial: GameState) {
  const [state, setState] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const bots = useRef<BotScheduler | null>(null);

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

  useEffect(() => {
    const scheduler = new BotScheduler(initial.rngState ^ 0x5bd1e995, (a) => dispatch(a, true));
    bots.current = scheduler;
    return () => scheduler.stop();
  }, [dispatch, initial.rngState]);

  useEffect(() => {
    bots.current?.update(state);
  }, [state]);

  useEffect(() => {
    if (!error) return;
    const id = setTimeout(() => setError(null), 3500);
    return () => clearTimeout(id);
  }, [error]);

  return { state, dispatch, error, now };
}
