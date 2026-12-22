"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { PlayerView } from "@/game/view";
import { CATEGORY_INFO } from "@/game/words";
import { GameOver } from "./GameOver";
import { Lobby } from "./Lobby";
import { Log } from "./Log";
import { Reveal } from "./Reveal";
import { categoryLabel, promptSize, type Dispatch } from "./shared";
import { PlayerStrip, TopBar, type ViewAs } from "./TopBar";
import { useGameSounds } from "./useGameSounds";
import { useRevealSequence } from "./useRevealSequence";
import { Voting } from "./Voting";
import { Writing } from "./Writing";

export interface GameProps {
  view: PlayerView;
  dispatch: Dispatch;
  /** Current time on the server's clock. */
  now: number;
  error: string | null;
  onQuit: () => void;
  quitLabel?: string;
  /** Practice aid: switch whose eyes you see the game through. */
  viewAs?: ViewAs;
  /** Shown above the game, e.g. connection problems. */
  banner?: string | null;
  /** Online rooms: link to share from the lobby. */
  inviteUrl?: string;
  onRename?: (name: string) => void;
}

/** Every in-game screen. Renders only the PlayerView, so it works the same online and in practice. */
export function Game({ view, dispatch, now, error, onQuit, quitLabel = "New game", viewAs, banner, inviteUrl, onRename }: GameProps) {
  const nameOf = useMemo(() => {
    const names = new Map(view.players.map((p) => [p.id, p.name]));
    return (id: string) => names.get(id) ?? "?";
  }, [view.players]);
  const reveal = useRevealSequence(view);
  const revealing = !!reveal && !reveal.done;
  useGameSounds(view, now, reveal);

  const phase = view.phase === "playing" ? view.round?.phase : view.phase;
  const stage = `${view.roundNumber}:${phase}`;

  // An error belongs to the stage it happened in; don't carry it into the next one.
  const [shownError, setShownError] = useState<{ message: string; stage: string } | null>(null);
  // Only when a new error arrives; the stage is read at that moment.
  useEffect(() => setShownError(error ? { message: error, stage } : null), [error]);
  const errorText = shownError && shownError.stage === stage ? shownError.message : null;
  const arrivals = useArrivals(view);
  // The writing deadline includes a short intro; while it lasts, show the round card.
  const introEndsAt =
    view.round?.phase === "writing" && view.round.phaseEndsAt ? view.round.phaseEndsAt - view.settings.definitionTimer * 1000 : 0;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-5 lg:flex-row lg:items-start">
      <main className="flex min-w-0 flex-1 flex-col gap-4">
        <TopBar view={view} onQuit={onQuit} quitLabel={quitLabel} viewAs={viewAs} />
        {banner && (
          <p role="status" className="rounded-xl bg-amber-100 px-4 py-2 text-center text-sm text-amber-900">
            {banner}
          </p>
        )}
        <PlayerStrip view={view} holdScores={revealing} />
        {/* Keyed by stage so each one animates in. */}
        <div key={stage} className="animate-rise">
          {phase === "lobby" && <Lobby view={view} dispatch={dispatch} inviteUrl={inviteUrl} onRename={onRename} />}
          {phase === "writing" && (
            // Also keyed by viewer so the draft resets when switching "view as".
            <Writing key={view.viewerId} view={view} dispatch={dispatch} now={now} />
          )}
          {phase === "voting" && <Voting view={view} dispatch={dispatch} now={now} />}
          {phase === "reveal" && reveal && <Reveal view={view} dispatch={dispatch} nameOf={nameOf} sequence={reveal} now={now} />}
          {phase === "gameover" && <GameOver view={view} dispatch={dispatch} />}
        </div>
      </main>
      <aside className="lg:w-72">
        <Log view={view} hideReveal={revealing} />
      </aside>
      {now < introEndsAt && <RoundIntro view={view} />}
      {arrivals && !errorText && (
        <div
          role="status"
          className="animate-pop fixed inset-x-4 top-4 z-30 mx-auto max-w-xs rounded-full bg-ink px-4 py-2 text-center text-sm text-white shadow-lg"
        >
          {arrivals}
        </div>
      )}
      {errorText && (
        <div role="alert" className="fixed inset-x-4 bottom-4 z-30 mx-auto max-w-sm rounded-xl bg-ink px-4 py-3 text-center text-sm text-white shadow-lg">
          {errorText}
        </div>
      )}
    </div>
  );
}

function RoundIntro({ view }: { view: PlayerView }) {
  const round = view.round!;
  const final = view.roundNumber === view.settings.totalRounds && view.settings.totalRounds > 1;
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-paper/85 backdrop-blur-sm" role="status">
      <div className="animate-intro text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-accent">
          {final ? "Final round" : `Round ${view.roundNumber} of ${view.settings.totalRounds}`}
        </p>
        <p className="mt-3 text-xs uppercase tracking-widest text-muted">{categoryLabel(round)}</p>
        <p className={`mx-auto mt-1 max-w-xl px-4 font-display font-bold ${promptSize(round.word, "text-5xl sm:text-6xl")}`}>{round.word}</p>
        <p className="mt-4 text-muted">{CATEGORY_INFO[round.type].question}</p>
      </div>
    </div>
  );
}

/** "Alex joined", "Sam left", "Jo is back": a short note when the room changes. */
function useArrivals(view: PlayerView): string | null {
  const [note, setNote] = useState<string | null>(null);
  const seen = useRef<Map<string, { name: string; on: boolean }> | null>(null);
  const key = view.players.map((p) => `${p.id}:${p.isConnected ? 1 : 0}`).join(",");

  useEffect(() => {
    const now = new Map(view.players.map((p) => [p.id, { name: p.name, on: p.isConnected }]));
    const before = seen.current;
    seen.current = now;
    if (!before) return; // the room as it was when we arrived
    const notes: string[] = [];
    for (const p of view.players) {
      if (p.id === view.viewerId) continue;
      if (!before.has(p.id)) notes.push(`${p.name} joined`);
      else if (p.isConnected && !before.get(p.id)!.on) notes.push(`${p.name} is back`);
      else if (!p.isConnected && before.get(p.id)!.on) notes.push(`${p.name} left`);
    }
    for (const [id, p] of before) {
      if (!now.has(id) && id !== view.viewerId) notes.push(`${p.name} left`);
    }
    if (notes.length === 0) return;
    setNote(notes.join(" · "));
    const t = setTimeout(() => setNote(null), 3000);
    return () => clearTimeout(t);
    // The key captures every change that matters; the view object itself changes constantly.
  }, [key]);

  return note;
}
