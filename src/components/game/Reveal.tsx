"use client";

import { REAL } from "@/game/types";
import type { DefinitionView, PlayerView } from "@/game/view";
import { CATEGORY_INFO } from "@/game/words";
import { promptSize, useCountUp, type Dispatch } from "./shared";
import type { RevealSequence } from "./useRevealSequence";

export function Reveal({
  view,
  dispatch,
  nameOf,
  sequence,
  now,
}: {
  view: PlayerView;
  dispatch: Dispatch;
  nameOf: (id: string) => string;
  sequence: RevealSequence;
  /** Server time, for the countdown to the next round. */
  now: number;
}) {
  const round = view.round!;
  const mine = round.results?.[view.viewerId];
  const last = view.roundNumber >= view.settings.totalRounds;
  const { order, shown, done } = sequence;

  return (
    <section className="flex flex-col gap-4">
      <div className="rounded-2xl border border-line bg-card p-4 text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted">Who wrote what?</p>
        <h2 className={`font-display font-bold ${promptSize(round.word, "text-3xl")}`}>{round.word}</h2>
      </div>

      <ul className="flex flex-col gap-2" aria-live="polite">
        {order.map((d, i) =>
          i < shown ? (
            <RevealedCard key={d.id} d={d} nameOf={nameOf} view={view} />
          ) : (
            <li
              key={d.id}
              aria-hidden
              className="flex h-16 items-center justify-center rounded-xl border border-line bg-[repeating-linear-gradient(45deg,var(--color-accent-soft)_0_10px,transparent_10px_20px)] font-display text-2xl text-accent/40"
            >
              ?
            </li>
          ),
        )}
      </ul>

      {!done && (
        <button
          onClick={sequence.skip}
          className="inline-flex min-h-10 items-center self-center px-3 text-sm text-muted underline underline-offset-4 hover:text-ink"
        >
          Show all
        </button>
      )}

      {done && (
        <>
          {nobodyFound(view) && (
            <p className="animate-pop rounded-xl border-2 border-dashed border-accent px-4 py-3 text-center font-display text-xl font-bold text-accent">
              🎭 Nobody found the real one! The bluffers win this round.
            </p>
          )}
          {mine && (
            <p className="animate-rise rounded-xl bg-accent-soft px-4 py-3 text-center font-semibold text-accent">
              {mine.knewIt ? "You knew it! " : mine.foundReal ? "You found it! " : "You didn't find it. "}
              {mine.fooled > 0 && `You fooled ${mine.fooled === 1 ? "1 player" : `${mine.fooled} players`}. `}
              {mine.bestBluff && view.settings.bestBluffBonus > 0 && "Best bluff! "}
              {mine.delta > 0 ? `+${mine.delta} point${mine.delta === 1 ? "" : "s"}` : "No points this round."}
            </p>
          )}
          <Standings view={view} animate />
          <NextRound view={view} dispatch={dispatch} now={now} last={last} />
        </>
      )}
    </section>
  );
}

function RevealedCard({ d, nameOf, view }: { d: DefinitionView; nameOf: (id: string) => string; view: PlayerView }) {
  const real = d.authorId === REAL;
  const votes = d.votes ?? [];
  const results = view.round?.results ?? {};
  const knewIt = real ? Object.keys(results).filter((id) => results[id].knewIt) : [];
  const bestBluff = !real && view.settings.bestBluffBonus > 0 && results[d.authorId!]?.bestBluff;
  return (
    <li
      className={`animate-flip rounded-xl border p-4 ${real ? "border-real bg-real-soft ring-2 ring-real/50" : "border-line bg-card"}`}
    >
      {real && (
        <p className="mb-1 text-xs font-bold uppercase tracking-widest text-real">The real {CATEGORY_INFO[view.round!.type].answer}</p>
      )}
      <p className={`${real ? "font-display text-xl" : "text-lg"} break-words`}>{d.text}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        {!real && <span className="font-semibold text-accent">{d.isMine ? "Your fake" : `${nameOf(d.authorId!)}'s fake`}</span>}
        {!real && <span className="text-muted">·</span>}
        {bestBluff && (
          <span className="animate-pop rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
            Best bluff +{view.settings.bestBluffBonus}
          </span>
        )}
        {knewIt.length > 0 && (
          <span className="text-muted">
            Written word for word by <span className="font-semibold text-real">{knewIt.map(nameOf).join(", ")}</span>.
          </span>
        )}
        {votes.length === 0 ? (
          <span className="text-muted">{real ? (knewIt.length ? "" : "Nobody found it!") : "fooled nobody"}</span>
        ) : (
          <>
            <span className="text-muted">{real ? "Found by" : "Fooled"}</span>
            {votes.map((v, i) => (
              <span
                key={v}
                className="animate-pop rounded-full bg-paper px-2 py-0.5 text-xs font-medium"
                style={{ animationDelay: `${300 + i * 120}ms` }}
              >
                {nameOf(v)}
              </span>
            ))}
          </>
        )}
      </div>
    </li>
  );
}

/** Scores table. With `animate`, points count up and rank changes are marked. */
export function Standings({ view, animate = false }: { view: PlayerView; animate?: boolean }) {
  const results = animate ? view.round?.results : null;
  const before = (id: string, score: number) => score - (results?.[id]?.delta ?? 0);
  // Ties share a place, so only real overtakes show an arrow.
  const place = (score: number, all: number[]) => 1 + all.filter((s) => s > score).length;
  const oldScores = view.players.map((p) => before(p.id, p.score));
  const newScores = view.players.map((p) => p.score);
  const sorted = [...view.players].sort((a, b) => b.score - a.score);

  return (
    <table className="animate-rise w-full overflow-hidden rounded-xl border border-line bg-card text-sm">
      <caption className="sr-only">Scores</caption>
      <tbody>
        {sorted.map((p) => (
          <ScoreRow
            key={p.id}
            place={place(p.score, newScores)}
            name={p.name}
            mine={p.id === view.viewerId}
            from={before(p.id, p.score)}
            to={p.score}
            delta={results?.[p.id]?.delta ?? 0}
            // From round 2: after round 1, moving off a 0-0-0 tie isn't news.
            moved={results && view.roundNumber > 1 ? place(before(p.id, p.score), oldScores) - place(p.score, newScores) : 0}
          />
        ))}
      </tbody>
    </table>
  );
}

function ScoreRow(props: { place: number; name: string; mine: boolean; from: number; to: number; delta: number; moved: number }) {
  const score = useCountUp(props.from, props.to, true);
  return (
    <tr className={`border-t border-line first:border-0 ${props.mine ? "bg-accent-soft" : ""}`}>
      <td className="w-8 px-3 py-2 tabular-nums text-muted">{props.place}</td>
      <td className="py-2 font-medium">
        {props.name}
        {props.moved > 0 && <span className="ml-2 text-xs text-real">▲{props.moved}</span>}
        {props.moved < 0 && <span className="ml-2 text-xs text-red-600">▼{-props.moved}</span>}
      </td>
      <td className="px-3 py-2 text-right tabular-nums text-real">{props.delta > 0 && <span className="animate-pop inline-block">+{props.delta}</span>}</td>
      <td className="w-12 px-3 py-2 text-right font-semibold tabular-nums">{score}</td>
    </tr>
  );
}

function nobodyFound(view: PlayerView): boolean {
  const results = Object.values(view.round?.results ?? {});
  return results.length > 0 && !results.some((r) => r.foundReal);
}

/** A countdown to the next round (the host can hold it or skip it), or the host's button. */
function NextRound({ view, dispatch, now, last }: { view: PlayerView; dispatch: Dispatch; now: number; last: boolean }) {
  const endsAt = view.round?.phaseEndsAt ?? null;
  const next = last ? "Final scores" : "Next round";
  const go = () => dispatch({ type: "NEXT_ROUND", playerId: view.viewerId, now: Date.now() });
  const seconds = endsAt === null ? null : Math.max(0, Math.ceil((endsAt - now) / 1000));
  return (
    <div className="animate-rise flex flex-col items-center gap-2">
      {seconds !== null && (
        <p className="text-sm text-muted tabular-nums" role="timer">
          {next} in {seconds}s
        </p>
      )}
      {view.isHost ? (
        <div className="flex items-center gap-3">
          <button onClick={go} className="rounded-xl bg-accent px-6 py-3 font-semibold text-white">
            {last ? "See final scores" : seconds !== null ? "Next round now" : "Next round"}
          </button>
          {seconds !== null && (
            <button
              onClick={() => dispatch({ type: "HOLD", playerId: view.viewerId })}
              className="rounded-xl border border-line px-4 py-3 text-sm text-muted hover:text-ink"
            >
              Wait
            </button>
          )}
        </div>
      ) : (
        seconds === null && <p className="text-center text-sm text-muted">Waiting for the host…</p>
      )}
    </div>
  );
}
