"use client";

import { useEffect, useMemo, useState } from "react";
import { REAL } from "@/game/types";
import type { DefinitionView, PlayerView } from "@/game/view";

export interface RevealSequence {
  /** Fakes from fewest to most votes, then the real definition. */
  order: DefinitionView[];
  /** How many of `order` are turned over. */
  shown: number;
  /** Everything is shown and the scores can be counted up. */
  done: boolean;
  skip: () => void;
}

const FIRST_DELAY_MS = 700;
const FAKE_MS = 1100;
const FAKE_WITH_VOTES_MS = 1600;
const REAL_MS = 1500;

/**
 * Plays the reveal one card at a time, on each device. The server has already
 * scored the round; this only paces how the answer is shown.
 */
export function useRevealSequence(view: PlayerView): RevealSequence | null {
  const round = view.phase === "playing" && view.round?.phase === "reveal" ? view.round : null;
  // Identifies this particular reveal, even across rematches that reuse round numbers.
  const revealId = round ? (view.log.findLast((e) => e.kind === "reveal")?.seq ?? -view.roundNumber) : 0;

  const order = useMemo(() => {
    if (!round) return [];
    const fakes = round.definitions
      .filter((d) => d.authorId !== REAL)
      .sort((a, b) => a.votes!.length - b.votes!.length || a.id.localeCompare(b.id));
    return [...fakes, ...round.definitions.filter((d) => d.authorId === REAL)];
  }, [round]);

  // Progress is per reveal, so switching "view as" mid-reveal doesn't restart it.
  const [progress, setProgress] = useState({ revealId: 0, shown: 0 });
  const shown = progress.revealId === revealId ? progress.shown : 0;
  const total = order.length;

  const active = !!round && shown <= total;
  const last = order[shown - 1];
  const delay = shown === 0 ? FIRST_DELAY_MS : !last ? 0 : last.authorId === REAL ? REAL_MS : last.votes!.length ? FAKE_WITH_VOTES_MS : FAKE_MS;

  // Depends only on plain values: views are rebuilt often, and a new object must not restart the timer.
  useEffect(() => {
    if (!active) return;
    const id = setTimeout(() => setProgress({ revealId, shown: shown + 1 }), delay);
    return () => clearTimeout(id);
  }, [active, shown, delay, revealId]);

  if (!round) return null;
  return {
    order,
    shown: Math.min(shown, total),
    done: shown > total,
    skip: () => setProgress({ revealId, shown: total + 1 }),
  };
}
