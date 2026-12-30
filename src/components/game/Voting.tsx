"use client";

import type { PlayerView } from "@/game/view";
import { CATEGORY_INFO } from "@/game/words";
import { HostSkip, Progress, WordHeader, type Dispatch } from "./shared";

export function Voting({ view, dispatch, now }: { view: PlayerView; dispatch: Dispatch; now: number }) {
  const round = view.round!;
  const answer = CATEGORY_INFO[round.type].answer;
  return (
    <section className="flex flex-col gap-4">
      <WordHeader view={view} now={now} />
      <p className="text-center text-sm font-medium">
        {view.isSpectator
          ? `Players are voting for the ${answer} they think is real.`
          : round.myVote
            ? "Vote in. You can change it until voting closes."
            : `Which one is the real ${answer}? Tap to vote. Nobody sees your vote until the reveal.`}
      </p>
      <ul className="flex flex-col gap-2">
        {round.definitions.map((d, i) => {
          const chosen = round.myVote === d.id;
          return (
            <li key={d.id} className="animate-deal" style={{ "--i": i } as React.CSSProperties}>
              <button
                disabled={d.isMine || view.isSpectator}
                aria-pressed={chosen}
                onClick={() => dispatch({ type: "VOTE", playerId: view.viewerId, definitionId: d.id, now: Date.now() })}
                className={`flex min-h-16 w-full items-start gap-3 rounded-xl border p-4 text-left text-lg transition active:scale-[0.99] ${
                  chosen
                    ? "border-accent bg-accent-soft ring-2 ring-accent"
                    : d.isMine
                      ? "cursor-not-allowed border-dashed border-line bg-paper text-muted"
                      : "border-line bg-card shadow-sm hover:border-accent hover:bg-accent-soft/40"
                }`}
              >
                <span
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    chosen ? "bg-accent text-white" : "bg-line text-muted"
                  }`}
                >
                  {chosen ? "✓" : String.fromCharCode(65 + i)}
                </span>
                <span className="min-w-0 flex-1 break-words">{d.text}</span>
                {d.isMine && <span className="text-xs font-semibold uppercase">yours</span>}
              </button>
            </li>
          );
        })}
      </ul>
      <Progress view={view} doneKey="hasVoted" />
      <HostSkip view={view} dispatch={dispatch} label="Close voting now" />
    </section>
  );
}
