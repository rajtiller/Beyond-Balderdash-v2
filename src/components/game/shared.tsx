"use client";

import { useEffect, useState } from "react";
import type { GameAction } from "@/game/types";
import type { PlayerView } from "@/game/view";
import { CATEGORY_INFO } from "@/game/words";
import type { RoundView } from "@/game/view";

export type Dispatch = (action: GameAction) => void;

/** "Movies", or "Movies · House" for a prompt from the host's pack. */
export function categoryLabel(round: RoundView): string {
  return CATEGORY_INFO[round.type].label + (round.category === "house" ? " · House" : "");
}

/** Long prompts (laws, film titles) get a smaller size than single words. */
export function promptSize(prompt: string, big = "text-4xl sm:text-5xl"): string {
  if (prompt.length > 60) return "text-xl sm:text-2xl";
  if (prompt.length > 24) return "text-2xl sm:text-3xl";
  return big;
}

export function WordHeader({ view, now }: { view: PlayerView; now?: number }) {
  const round = view.round!;
  const total = (round.phase === "writing" ? view.settings.definitionTimer : view.settings.votingTimer) * 1000;
  // During the round intro the deadline is further out than the timer; show it full.
  const left = round.phaseEndsAt && now ? Math.min(total, Math.max(0, round.phaseEndsAt - now)) : null;
  const urgent = left !== null && left < 10_000;
  return (
    <div className="rounded-2xl border border-line bg-card p-5 text-center shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-widest text-muted">{categoryLabel(round)}</p>
      <h2 className={`mt-1 break-words font-display font-bold ${promptSize(round.word)}`}>{round.word}</h2>
      <p className="mt-2 text-sm text-muted">{CATEGORY_INFO[round.type].question}</p>
      {left !== null && (
        <div className="mt-4" role="timer" aria-label={`${Math.ceil(left / 1000)} seconds left`}>
          <div className="h-2 overflow-hidden rounded-full bg-line">
            <div
              className={`h-full transition-[width] duration-300 ease-linear ${urgent ? "bg-red-500" : "bg-accent"}`}
              style={{ width: `${(left / total) * 100}%` }}
            />
          </div>
          <p className={`mt-1 text-sm tabular-nums ${urgent ? "animate-pulse font-semibold text-red-600" : "text-muted"}`}>
            {Math.ceil(left / 1000)}s
          </p>
        </div>
      )}
    </div>
  );
}

export function HostSkip({ view, dispatch, label }: { view: PlayerView; dispatch: Dispatch; label: string }) {
  if (!view.isHost) return null;
  return (
    <button
      onClick={() => dispatch({ type: "SKIP_PHASE", playerId: view.viewerId, now: Date.now() })}
      className="inline-flex min-h-10 items-center self-center px-3 text-sm text-muted underline underline-offset-4 hover:text-ink"
    >
      {label}
    </button>
  );
}

/** "Waiting for Ada, Basil… (3/5 in)" with a row of pips. */
export function Progress({ view, doneKey }: { view: PlayerView; doneKey: "hasSubmitted" | "hasVoted" }) {
  const present = view.players.filter((p) => p.isConnected);
  const done = present.filter((p) => p[doneKey]);
  const waiting = present.filter((p) => !p[doneKey]).map((p) => p.name);
  const text =
    waiting.length === 0
      ? "Everyone's in!"
      : waiting.length <= 3
        ? `Waiting for ${waiting.join(", ")}…`
        : `Waiting for ${waiting.length} players…`;
  return (
    <div className="flex flex-col items-center gap-2" aria-live="polite">
      <div className="flex gap-1.5" aria-hidden>
        {present.map((p) => (
          <span key={p.id} className={`h-2 w-2 rounded-full transition-colors ${p[doneKey] ? "bg-real" : "bg-line"}`} />
        ))}
      </div>
      <p className="text-center text-sm text-muted">
        {text}{" "}
        <span className="tabular-nums">
          ({done.length}/{present.length} in)
        </span>
      </p>
    </div>
  );
}

/** Counts from `from` up to `to` once `run` turns true. */
export function useCountUp(from: number, to: number, run: boolean, ms = 900): number {
  const [value, setValue] = useState(from);
  useEffect(() => {
    if (!run) {
      setValue(from);
      return;
    }
    if (from === to || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setValue(to);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / ms);
      setValue(Math.round(from + (to - from) * (1 - (1 - k) ** 3)));
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [from, to, run, ms]);
  return value;
}
