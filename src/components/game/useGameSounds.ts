"use client";

import { useEffect, useRef } from "react";
import { REAL } from "@/game/types";
import type { PlayerView } from "@/game/view";
import { buzz, sfx } from "./sound";
import type { RevealSequence } from "./useRevealSequence";

/** Plays sound effects (and a buzz on phones) as the game moves along. */
export function useGameSounds(view: PlayerView, now: number, reveal: RevealSequence | null) {
  const round = view.round;
  const stage = `${view.phase}:${view.roundNumber}:${round?.phase ?? ""}`;
  const mounted = useRef(false);

  // Phase changes. Nothing plays on first load, e.g. when rejoining mid-round.
  const lastStage = useRef(stage);
  useEffect(() => {
    if (lastStage.current === stage) return;
    lastStage.current = stage;
    if (!mounted.current) return;
    if (view.phase === "gameover") sfx.fanfare();
    else if (round?.phase === "writing") {
      sfx.roundStart();
      if (!view.isSpectator) buzz();
    } else if (round?.phase === "voting") {
      sfx.deal();
      if (!view.isSpectator) buzz();
    }
  }, [stage, view.phase, round?.phase, view.isSpectator]);

  // Your own definition or vote going in.
  const mine = `${round?.myDefinition ?? ""}|${round?.myVote ?? ""}`;
  const lastMine = useRef(mine);
  useEffect(() => {
    if (lastMine.current !== mine && mounted.current && mine !== "|") sfx.submit();
    lastMine.current = mine;
  }, [mine]);

  // Ticking in the last five seconds, only if you still have something to do.
  const lastTick = useRef(0);
  const ends = round?.phaseEndsAt;
  const todo =
    !view.isSpectator && ((round?.phase === "writing" && !round.myDefinition) || (round?.phase === "voting" && !round.myVote));
  useEffect(() => {
    if (!ends || !todo) return;
    const secs = Math.ceil((ends - now) / 1000);
    if (secs >= 1 && secs <= 5 && secs !== lastTick.current) {
      lastTick.current = secs;
      sfx.tick();
    }
  }, [ends, now, todo]);

  // The reveal: a flip per fake, a chord for the real one, a jingle if you scored.
  const shown = reveal?.shown ?? 0;
  const done = reveal?.done ?? false;
  const myDelta = round?.results?.[view.viewerId]?.delta ?? 0;
  useEffect(() => {
    if (!reveal || shown === 0) return;
    if (reveal.order[shown - 1]?.authorId === REAL) sfx.real();
    else sfx.flip();
    // Runs once per newly shown card, not when other values change.
  }, [shown]);
  useEffect(() => {
    if (done && myDelta > 0) sfx.points();
  }, [done, myDelta]);

  useEffect(() => {
    mounted.current = true;
  }, []);
}
