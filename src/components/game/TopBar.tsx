"use client";

import { useEffect, useState } from "react";
import type { PlayerView } from "@/game/view";
import { isMuted, onMutedChange, setMuted } from "./sound";

export interface ViewAs {
  options: { id: string; name: string }[];
  onChange: (id: string) => void;
}

export function TopBar({ view, onQuit, quitLabel, viewAs }: { view: PlayerView; onQuit: () => void; quitLabel: string; viewAs?: ViewAs }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h1 className="font-display text-2xl font-bold">Beyond Balderdash</h1>
        <p className="text-xs text-muted">
          Room {view.roomCode}
          {view.roundNumber > 0 && view.phase !== "lobby" && ` · Round ${view.roundNumber} of ${view.settings.totalRounds}`}
        </p>
      </div>
      <div className="flex items-center gap-2 text-xs">
        {viewAs && (
          <label className="flex items-center gap-1 text-muted" title="Practice aid: see exactly what another player sees">
            View as
            <select
              value={view.viewerId}
              onChange={(e) => viewAs.onChange(e.target.value)}
              className="rounded-md border border-line bg-card px-2 py-1 text-ink"
            >
              {viewAs.options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <MuteButton />
        <button onClick={onQuit} className="min-h-10 rounded-md border border-line px-3 py-2 text-muted hover:text-ink">
          {quitLabel}
        </button>
      </div>
    </header>
  );
}

function MuteButton() {
  const [muted, setState] = useState(false);
  useEffect(() => {
    setState(isMuted());
    return onMutedChange(setState);
  }, []);
  return (
    <button
      onClick={() => setMuted(!muted)}
      aria-pressed={muted}
      aria-label={muted ? "Turn sound on" : "Mute sound"}
      title={muted ? "Turn sound on" : "Mute sound"}
      className="min-h-10 min-w-10 rounded-md border border-line px-2.5 py-2 text-muted hover:text-ink"
    >
      {muted ? "🔇" : "🔊"}
    </button>
  );
}

/** Who's here, their scores, and whether they've written or voted yet. */
export function PlayerStrip({ view, holdScores }: { view: PlayerView; holdScores: boolean }) {
  const phase = view.phase === "playing" ? view.round?.phase : null;
  const results = view.round?.results;
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Players">
      {view.players.map((p) => {
        const done = phase === "writing" ? p.hasSubmitted : phase === "voting" ? p.hasVoted : null;
        const status = !p.isConnected ? "away" : done === null ? null : done ? "✓ done" : phase === "writing" ? "writing…" : "voting…";
        // While the reveal plays, show last round's scores so they don't give the answer away.
        const score = holdScores && results ? p.score - (results[p.id]?.delta ?? 0) : p.score;
        return (
          <li
            key={p.id}
            className={`flex items-center gap-2 rounded-full border px-3 py-1 text-sm transition-colors ${
              p.id === view.viewerId ? "border-accent bg-accent-soft" : done ? "border-real/40 bg-card" : "border-line bg-card"
            } ${p.isConnected ? "" : "opacity-50"}`}
          >
            <span className="font-medium">
              {p.id === view.hostId && (
                <span title="Host" aria-label="Host" className="mr-1">
                  ★
                </span>
              )}
              {p.name}
              {p.id === view.viewerId && p.name.toLowerCase() !== "you" && " (you)"}
            </span>
            <span className="tabular-nums text-muted">{score}</span>
            {status && <span className={`text-xs ${done ? "text-real" : "text-muted"}`}>{status}</span>}
          </li>
        );
      })}
    </ul>
  );
}
