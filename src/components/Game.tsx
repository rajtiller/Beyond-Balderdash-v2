"use client";

import { useMemo, useState } from "react";
import { MAX_PLAYERS, MIN_PLAYERS } from "@/game/engine";
import { MAX_DEFINITION_LENGTH, REAL, type GameAction } from "@/game/types";
import type { PlayerView } from "@/game/view";
import { CATEGORY_LABELS } from "@/game/words";
import { SettingsForm } from "./SettingsForm";

type Dispatch = (action: GameAction) => void;

interface GameProps {
  view: PlayerView;
  dispatch: Dispatch;
  now: number;
  error: string | null;
  onQuit: () => void;
  quitLabel?: string;
  /** Practice aid: switch whose eyes you see the game through. */
  viewAs?: { options: { id: string; name: string }[]; onChange: (id: string) => void };
  /** Shown above the game, e.g. connection problems. */
  banner?: string | null;
  /** Online rooms: link to share from the lobby. */
  inviteUrl?: string;
}

export function Game({ view, dispatch, now, error, onQuit, quitLabel = "New game", viewAs, banner, inviteUrl }: GameProps) {
  const nameOf = useMemo(() => {
    const names = new Map(view.players.map((p) => [p.id, p.name]));
    return (id: string) => names.get(id) ?? "?";
  }, [view.players]);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-5 lg:flex-row lg:items-start">
      <main className="flex min-w-0 flex-1 flex-col gap-4">
        <TopBar view={view} onQuit={onQuit} quitLabel={quitLabel} viewAs={viewAs} />
        {banner && (
          <p role="status" className="rounded-xl bg-amber-100 px-4 py-2 text-center text-sm text-amber-900">
            {banner}
          </p>
        )}
        <PlayerStrip view={view} />
        {view.phase === "lobby" && <Lobby view={view} dispatch={dispatch} inviteUrl={inviteUrl} />}
        {view.phase === "playing" && view.round?.phase === "writing" && (
          // Keyed so the draft resets for a new round or a different viewer.
          <Writing key={`${view.viewerId}:${view.roundNumber}`} view={view} dispatch={dispatch} now={now} />
        )}
        {view.phase === "playing" && view.round?.phase === "voting" && <Voting view={view} dispatch={dispatch} now={now} />}
        {view.phase === "playing" && view.round?.phase === "reveal" && <Reveal view={view} dispatch={dispatch} nameOf={nameOf} />}
        {view.phase === "gameover" && <GameOver view={view} dispatch={dispatch} />}
      </main>
      <aside className="lg:w-72">
        <Log view={view} />
      </aside>
      {error && (
        <div role="alert" className="fixed inset-x-4 bottom-4 mx-auto max-w-sm rounded-xl bg-ink px-4 py-3 text-center text-sm text-white shadow-lg">
          {error}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

function TopBar({ view, onQuit, quitLabel, viewAs }: Pick<GameProps, "view" | "onQuit" | "quitLabel" | "viewAs">) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h1 className="font-display text-2xl font-bold">Beyond Balderdash</h1>
        <p className="text-xs text-muted">
          Room {view.roomCode}
          {view.roundNumber > 0 && ` · Round ${view.roundNumber} of ${view.settings.totalRounds}`}
        </p>
      </div>
      <div className="flex items-center gap-2 text-xs">
        {viewAs && (
        <label className="flex items-center gap-1 text-muted" title="Prototype aid: see exactly what another player sees">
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
        <button onClick={onQuit} className="rounded-md border border-line px-2 py-1 text-muted hover:text-ink">
          {quitLabel}
        </button>
      </div>
    </header>
  );
}

function PlayerStrip({ view }: { view: PlayerView }) {
  const phase = view.phase === "playing" ? view.round?.phase : null;
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Players">
      {view.players.map((p) => {
        const done = phase === "writing" ? p.hasSubmitted : phase === "voting" ? p.hasVoted : null;
        const status = !p.isConnected ? "away" : done === null ? null : done ? "✓ done" : phase === "writing" ? "writing…" : "voting…";
        return (
          <li
            key={p.id}
            className={`flex items-center gap-2 rounded-full border px-3 py-1 text-sm ${
              p.id === view.viewerId ? "border-accent bg-accent-soft" : "border-line bg-card"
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
            <span className="tabular-nums text-muted">{p.score}</span>
            {status && <span className={`text-xs ${done ? "text-real" : "text-muted"}`}>{status}</span>}
          </li>
        );
      })}
    </ul>
  );
}

function WordHeader({ view, now }: { view: PlayerView; now?: number }) {
  const round = view.round!;
  const total = (round.phase === "writing" ? view.settings.definitionTimer : view.settings.votingTimer) * 1000;
  const left = round.phaseEndsAt && now ? Math.min(total, Math.max(0, round.phaseEndsAt - now)) : null;
  return (
    <div className="rounded-2xl border border-line bg-card p-5 text-center shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-widest text-muted">{CATEGORY_LABELS[round.category]}</p>
      <h2 className="mt-1 break-words font-display text-4xl font-bold sm:text-5xl">{round.word}</h2>
      {left !== null && (
        <div className="mt-4">
          <div className="h-2 overflow-hidden rounded-full bg-line">
            <div
              className={`h-full transition-[width] duration-300 ease-linear ${left < 10_000 ? "bg-red-500" : "bg-accent"}`}
              style={{ width: `${(left / total) * 100}%` }}
            />
          </div>
          <p className={`mt-1 text-sm tabular-nums ${left < 10_000 ? "font-semibold text-red-600" : "text-muted"}`}>
            {Math.ceil(left / 1000)}s
          </p>
        </div>
      )}
    </div>
  );
}

function HostSkip({ view, dispatch, label }: { view: PlayerView; dispatch: Dispatch; label: string }) {
  if (!view.isHost) return null;
  return (
    <button
      onClick={() => dispatch({ type: "SKIP_PHASE", playerId: view.viewerId, now: Date.now() })}
      className="self-center text-sm text-muted underline underline-offset-4 hover:text-ink"
    >
      {label}
    </button>
  );
}

function waitingText(names: string[]) {
  if (names.length === 0) return "Everyone's in!";
  if (names.length <= 3) return `Waiting for ${names.join(", ")}…`;
  return `Waiting for ${names.length} players…`;
}

// ---------------------------------------------------------------------------

function Lobby({ view, dispatch, inviteUrl }: { view: PlayerView; dispatch: Dispatch; inviteUrl?: string }) {
  const [copied, setCopied] = useState(false);
  const me = view.viewerId;
  const host = view.players.find((p) => p.id === view.hostId);
  const present = view.players.filter((p) => p.isConnected).length;
  const canStart = present >= MIN_PLAYERS;
  const full = view.players.length >= MAX_PLAYERS;

  const copy = async () => {
    if (!inviteUrl) return;
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ title: "Beyond Balderdash", text: `Join my game: room ${view.roomCode}`, url: inviteUrl });
        return;
      }
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Share sheet dismissed or clipboard blocked: the code is on screen anyway.
    }
  };

  return (
    <section className="animate-rise flex flex-col gap-4">
      <div className="rounded-2xl border border-line bg-card p-5 text-center shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted">Room code</p>
        <p className="mt-1 font-mono text-5xl font-bold tracking-[0.3em]">{view.roomCode}</p>
        {inviteUrl && (
          <button onClick={copy} className="mt-3 rounded-lg border border-line px-3 py-1.5 text-sm hover:border-accent">
            {copied ? "Link copied!" : "Copy invite link"}
          </button>
        )}
      </div>

      <div className="rounded-2xl border border-line bg-card p-4">
        <h2 className="mb-2 text-sm font-semibold">
          Players <span className="font-normal text-muted">({view.players.length}/{MAX_PLAYERS})</span>
        </h2>
        <ul className="flex flex-col divide-y divide-line">
          {view.players.map((p) => (
            <li key={p.id} className={`flex items-center gap-2 py-2 ${p.isConnected ? "" : "opacity-50"}`}>
              <span className="flex-1 font-medium">
                {p.name}
                {p.id === me && <span className="ml-1 text-muted">(you)</span>}
              </span>
              {p.id === view.hostId && <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs text-accent">host</span>}
              {view.isHost && p.id !== me && (
                <button
                  onClick={() => dispatch({ type: "REMOVE_PLAYER", playerId: me, targetId: p.id, now: Date.now() })}
                  aria-label={`Remove ${p.name}`}
                  className="rounded px-2 text-muted hover:bg-paper hover:text-red-600"
                >
                  ×
                </button>
              )}
            </li>
          ))}
        </ul>
        {view.isHost && !full && (
          <button onClick={() => dispatch({ type: "ADD_BOT", playerId: me })} className="mt-2 text-sm text-accent underline underline-offset-4">
            + Add a bot
          </button>
        )}
      </div>

      <div className="rounded-2xl border border-line bg-card p-4">
        <h2 className="mb-3 text-sm font-semibold">
          Settings {!view.isHost && <span className="font-normal text-muted">(the host picks these)</span>}
        </h2>
        <SettingsForm
          settings={view.settings}
          disabled={!view.isHost}
          onChange={(patch) => dispatch({ type: "UPDATE_SETTINGS", playerId: me, settings: patch })}
        />
      </div>

      {view.isHost ? (
        <div className="flex flex-col items-center gap-1">
          <button
            disabled={!canStart}
            onClick={() => dispatch({ type: "START_GAME", playerId: me, now: Date.now() })}
            className="rounded-xl bg-accent px-8 py-3 text-lg font-semibold text-white disabled:opacity-40"
          >
            Start game
          </button>
          {!canStart && (
            <p className="text-sm text-muted">
              You need at least {MIN_PLAYERS} players. Invite friends or add a bot.
            </p>
          )}
        </div>
      ) : (
        <p className="text-center text-sm text-muted">
          {view.isSpectator ? "Watching." : `Waiting for ${host?.name ?? "the host"} to start…`}
        </p>
      )}
    </section>
  );
}

function Writing({ view, dispatch, now }: { view: PlayerView; dispatch: Dispatch; now: number }) {
  const round = view.round!;
  const [draft, setDraft] = useState(round.myDefinition ?? "");
  const [editing, setEditing] = useState(round.myDefinition === null);

  const waiting = view.players.filter((p) => p.isConnected && !p.hasSubmitted).map((p) => p.name);

  return (
    <section className="flex flex-col gap-4">
      <WordHeader view={view} now={now} />
      {view.isSpectator ? (
        <p className="text-center text-muted">Players are writing their definitions…</p>
      ) : editing ? (
        <form
          className="animate-rise flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            dispatch({ type: "SUBMIT_DEFINITION", playerId: view.viewerId, text: draft, now: Date.now() });
            if (draft.trim()) setEditing(false);
          }}
        >
          <label htmlFor="definition" className="text-sm font-medium">
            Write a definition that sounds real. Only you can see it until voting.
          </label>
          <textarea
            id="definition"
            autoFocus
            rows={3}
            maxLength={MAX_DEFINITION_LENGTH}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder={`${round.word}: …`}
            className="w-full resize-none rounded-xl border border-line bg-card p-3 text-lg outline-accent"
          />
          <div className="flex items-center justify-between">
            <span className="text-xs tabular-nums text-muted">
              {draft.length}/{MAX_DEFINITION_LENGTH}
            </span>
            <button disabled={!draft.trim()} className="rounded-xl bg-accent px-5 py-2.5 font-semibold text-white disabled:opacity-40">
              {round.myDefinition ? "Update" : "Submit"}
            </button>
          </div>
        </form>
      ) : (
        <div className="animate-rise rounded-xl border border-real/30 bg-real-soft p-4">
          <p className="text-sm font-semibold text-real">Submitted</p>
          <p className="mt-1 text-lg">{round.myDefinition}</p>
          <button onClick={() => setEditing(true)} className="mt-2 text-sm text-real underline underline-offset-4">
            Edit
          </button>
        </div>
      )}
      <p className="text-center text-sm text-muted">{waitingText(waiting)}</p>
      <HostSkip view={view} dispatch={dispatch} label="Skip to voting" />
    </section>
  );
}

function Voting({ view, dispatch, now }: { view: PlayerView; dispatch: Dispatch; now: number }) {
  const round = view.round!;
  const waiting = view.players.filter((p) => p.isConnected && !p.hasVoted).map((p) => p.name);
  return (
    <section className="flex flex-col gap-4">
      <WordHeader view={view} now={now} />
      <p className="text-center text-sm font-medium">Which one is the real definition? Your vote is private.</p>
      <ul className="flex flex-col gap-2">
        {round.definitions.map((d, i) => {
          const chosen = round.myVote === d.id;
          return (
            <li key={d.id} className="animate-rise" style={{ animationDelay: `${i * 60}ms` }}>
              <button
                disabled={d.isMine || view.isSpectator}
                aria-pressed={chosen}
                onClick={() => dispatch({ type: "VOTE", playerId: view.viewerId, definitionId: d.id, now: Date.now() })}
                className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left text-lg transition ${
                  chosen
                    ? "border-accent bg-accent-soft ring-2 ring-accent"
                    : d.isMine
                      ? "cursor-not-allowed border-dashed border-line bg-paper text-muted"
                      : "border-line bg-card hover:border-accent"
                }`}
              >
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-line text-xs font-bold text-muted">
                  {String.fromCharCode(65 + i)}
                </span>
                <span className="flex-1">{d.text}</span>
                {d.isMine && <span className="text-xs font-semibold uppercase">yours</span>}
                {chosen && <span className="text-xs font-semibold uppercase text-accent">your vote</span>}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-center text-sm text-muted">{waitingText(waiting)}</p>
      <HostSkip view={view} dispatch={dispatch} label="Close voting now" />
    </section>
  );
}

function Reveal({ view, dispatch, nameOf }: { view: PlayerView; dispatch: Dispatch; nameOf: (id: string) => string }) {
  const round = view.round!;
  const results = round.results ?? {};
  const mine = results[view.viewerId];
  const last = view.roundNumber >= view.settings.totalRounds;
  const ordered = [...round.definitions].sort((a, b) => (a.authorId === REAL ? -1 : b.authorId === REAL ? 1 : 0));

  return (
    <section className="flex flex-col gap-4">
      <div className="animate-rise rounded-2xl border border-real/30 bg-real-soft p-5 text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-real">The real meaning of</p>
        <h2 className="font-display text-4xl font-bold">{round.word}</h2>
        <p className="mt-2 text-lg">{round.realDefinition}</p>
        {mine && (
          <p className="mt-3 text-sm font-semibold">
            {mine.foundReal ? "You found it! " : "You didn't find it. "}
            {mine.fooled > 0 && `You fooled ${mine.fooled}. `}
            {mine.delta > 0 ? `+${mine.delta} points` : "No points this round."}
          </p>
        )}
      </div>

      <ul className="flex flex-col gap-2">
        {ordered.map((d, i) => {
          const real = d.authorId === REAL;
          return (
            <li
              key={d.id}
              style={{ animationDelay: `${150 + i * 90}ms` }}
              className={`animate-rise rounded-xl border p-4 ${real ? "border-real bg-card ring-2 ring-real/40" : "border-line bg-card"}`}
            >
              <p className="text-lg">{d.text}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                <span className={`font-semibold ${real ? "text-real" : "text-accent"}`}>
                  {real ? "Real definition" : d.isMine ? "by you" : `by ${nameOf(d.authorId!)}`}
                </span>
                <span className="text-muted">·</span>
                {d.votes!.length === 0 ? (
                  <span className="text-muted">no votes</span>
                ) : (
                  d.votes!.map((v) => (
                    <span key={v} className="rounded-full bg-paper px-2 py-0.5 text-xs">
                      {nameOf(v)}
                    </span>
                  ))
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <Standings view={view} />

      {view.isHost ? (
        <button
          onClick={() => dispatch({ type: "NEXT_ROUND", playerId: view.viewerId, now: Date.now() })}
          className="self-center rounded-xl bg-accent px-6 py-3 font-semibold text-white"
        >
          {last ? "See final scores" : "Next round"}
        </button>
      ) : (
        <p className="text-center text-sm text-muted">Waiting for the host…</p>
      )}
    </section>
  );
}

function Standings({ view, showDeltas = true }: { view: PlayerView; showDeltas?: boolean }) {
  const results = showDeltas ? view.round?.results : null;
  const sorted = [...view.players].sort((a, b) => b.score - a.score);
  return (
    <table className="w-full overflow-hidden rounded-xl border border-line bg-card text-sm">
      <tbody>
        {sorted.map((p, i) => (
          <tr key={p.id} className={`border-t border-line first:border-0 ${p.id === view.viewerId ? "bg-accent-soft" : ""}`}>
            <td className="w-8 px-3 py-2 text-muted tabular-nums">{i + 1}</td>
            <td className="py-2 font-medium">{p.name}</td>
            {results && <td className="px-3 py-2 text-right text-real tabular-nums">{results[p.id]?.delta ? `+${results[p.id].delta}` : ""}</td>}
            <td className="px-3 py-2 text-right font-semibold tabular-nums">{p.score}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function GameOver({ view, dispatch }: { view: PlayerView; dispatch: Dispatch }) {
  const sorted = [...view.players].sort((a, b) => b.score - a.score);
  // Ties share a place on the podium.
  const places = sorted.map((p) => 1 + sorted.filter((q) => q.score > p.score).length);
  const podium = sorted.slice(0, 3);
  const heights = ["h-28", "h-20", "h-14"];
  const order = podium.length === 3 ? [1, 0, 2] : podium.map((_, i) => i);
  return (
    <section className="flex flex-col gap-5">
      <h2 className="text-center font-display text-3xl font-bold">Final scores</h2>
      <div className="flex items-end justify-center gap-3">
        {order.map((i) => {
          const p = podium[i];
          return (
            <div key={p.id} className="animate-rise flex w-24 flex-col items-center gap-1" style={{ animationDelay: `${(2 - i) * 200}ms` }}>
              <span className="text-center font-semibold">{p.name}</span>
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
      <Standings view={view} showDeltas={false} />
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

function Log({ view }: { view: PlayerView }) {
  const entries = view.log.slice(-40).reverse();
  return (
    <details open className="rounded-2xl border border-line bg-card p-4 text-sm">
      <summary className="cursor-pointer font-semibold">Game log</summary>
      <ol className="mt-2 flex max-h-80 flex-col gap-1.5 overflow-y-auto lg:max-h-[70vh]">
        {entries.map((e) => (
          <li key={e.seq} className="text-muted">
            {e.round > 0 && <span className="mr-1 text-xs tabular-nums text-line">R{e.round}</span>}
            {e.text}
          </li>
        ))}
      </ol>
    </details>
  );
}
