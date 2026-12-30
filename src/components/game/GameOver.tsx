"use client";

import type { PlayerView } from "@/game/view";
import { Standings } from "./Reveal";
import type { Dispatch } from "./shared";

export function GameOver({ view, dispatch }: { view: PlayerView; dispatch: Dispatch }) {
  const sorted = [...view.players].sort((a, b) => b.score - a.score);
  // Ties share a place on the podium.
  const places = sorted.map((p) => 1 + sorted.filter((q) => q.score > p.score).length);
  const podium = sorted.slice(0, 3);
  const heights = ["h-28", "h-20", "h-14"];
  const order = podium.length === 3 ? [1, 0, 2] : podium.map((_, i) => i);
  return (
    <section className="flex flex-col gap-5">
      <h2 className="text-center font-display text-3xl font-bold">Final scores</h2>
      <p className="-mt-3 text-center text-muted">{headline(sorted, places, view.viewerId)}</p>
      <div className="flex items-end justify-center gap-3">
        {order.map((i) => {
          const p = podium[i];
          return (
            <div key={p.id} className="animate-podium flex min-w-0 max-w-28 flex-1 flex-col items-center gap-1" style={{ animationDelay: `${(2 - i) * 200}ms` }}>
              <span className="max-w-full break-words text-center font-semibold">{p.name}</span>
              <span className="text-sm tabular-nums text-muted">{p.score} pts</span>
              <div
                className={`${heights[places[i] - 1] ?? "h-10"} flex w-full items-start justify-center rounded-t-lg pt-2 text-2xl font-bold text-white ${
                  places[i] === 1 ? "bg-accent" : "bg-accent/60"
                }`}
              >
                {places[i]}
              </div>
            </div>
          );
        })}
      </div>
      <Standings view={view} />
      {view.isHost && (
        <button
          onClick={() => dispatch({ type: "REMATCH", playerId: view.viewerId })}
          className="self-center rounded-xl bg-accent px-6 py-3 font-semibold text-white"
        >
          Rematch
        </button>
      )}
    </section>
  );
}

function headline(sorted: PlayerView["players"], places: number[], me: string): string {
  const winners = sorted.filter((_, i) => places[i] === 1);
  const iWon = winners.some((p) => p.id === me);
  if (winners.length > 1) return iWon ? "A shared victory, and you're in it!" : `A tie between ${winners.map((p) => p.name).join(" & ")}!`;
  return iWon ? "You win! Master of balderdash." : `${winners[0].name} wins!`;
}
