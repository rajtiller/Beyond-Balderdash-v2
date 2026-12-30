"use client";

import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { MAX_PLAYERS, MIN_PLAYERS } from "@/game/engine";
import { MAX_NAME_LENGTH } from "@/game/types";
import type { PlayerView } from "@/game/view";
import { SettingsForm } from "../SettingsForm";
import { WordPackPanel } from "../WordPackPanel";
import type { Dispatch } from "./shared";

export function Lobby({
  view,
  dispatch,
  inviteUrl,
  onRename,
}: {
  view: PlayerView;
  dispatch: Dispatch;
  inviteUrl?: string;
  onRename?: (name: string) => void;
}) {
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
          <>
            <QRCodeSVG value={inviteUrl} size={160} marginSize={4} title={`QR code to join room ${view.roomCode}`} className="mx-auto mt-2" />
            <p className="text-xs text-muted">Scan with a phone camera to join</p>
            <button onClick={copy} className="mt-3 min-h-10 rounded-lg border border-line px-4 py-2 text-sm hover:border-accent">
              {copied ? "Link copied!" : "Copy invite link"}
            </button>
          </>
        )}
        {present <= 1 && !view.isSpectator && (
          <p className="mt-3 text-sm text-muted">You&apos;re the first one here. Share the QR code, room code or link to invite friends.</p>
        )}
      </div>

      <div className="rounded-2xl border border-line bg-card p-4">
        <h2 className="mb-2 text-sm font-semibold">
          Players <span className="font-normal text-muted">({view.players.length}/{MAX_PLAYERS})</span>
        </h2>
        <ul className="flex flex-col divide-y divide-line">
          {view.players.map((p) => (
            <li key={p.id} className={`animate-rise flex items-center gap-2 py-2 ${p.isConnected ? "" : "opacity-50"}`}>
              {p.id === me && onRename ? (
                <NameEditor name={p.name} onRename={onRename} />
              ) : (
                <span className="min-w-0 flex-1 break-words font-medium">{p.name}</span>
              )}
              {p.id === view.hostId && <span className="shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-xs text-accent">host</span>}
              {view.isHost && p.id !== me && (
                <button
                  onClick={() => dispatch({ type: "REMOVE_PLAYER", playerId: me, targetId: p.id, now: Date.now() })}
                  aria-label={`Remove ${p.name}`}
                  className="inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded text-lg text-muted hover:bg-paper hover:text-red-600"
                >
                  ×
                </button>
              )}
            </li>
          ))}
        </ul>
        {view.isHost && !full && (
          <button
            onClick={() => dispatch({ type: "ADD_BOT", playerId: me })}
            className="mt-1 inline-flex min-h-10 items-center text-sm text-accent underline underline-offset-4"
          >
            + Add a bot
          </button>
        )}
      </div>

      <div className="rounded-2xl border border-line bg-card p-4">
        <WordPackPanel
          // Remount when the pack changes hands, so the editor starts from the right text.
          key={view.wordPack?.authorId ?? "none"}
          canEdit={view.isHost}
          source={view.settings.wordSource}
          onSourceChange={(wordSource) => dispatch({ type: "UPDATE_SETTINGS", playerId: me, settings: { wordSource } })}
          loadedCount={view.wordPack?.wordCount ?? null}
          loadedBy={view.players.find((p) => p.id === view.wordPack?.authorId)?.name ?? null}
          loadedText={view.wordPack?.text ?? null}
          onLoad={(text) => dispatch({ type: "SET_WORD_PACK", playerId: me, text })}
          poolSize={view.poolSize}
        />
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
            <p className="text-center text-sm text-muted">
              {MIN_PLAYERS - present === 1 ? "Add 1 more player or bot to start." : `Add ${MIN_PLAYERS - present} more players or bots to start.`}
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

function NameEditor({ name, onRename }: { name: string; onRename: (name: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  if (!editing) {
    return (
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 font-medium">
        <span className="break-words">
          {name} <span className="text-muted">(you)</span>
        </span>
        <button
          onClick={() => {
            setValue(name);
            setEditing(true);
          }}
          className="inline-flex min-h-10 items-center whitespace-nowrap text-xs font-normal text-accent underline underline-offset-4"
        >
          Change name
        </button>
      </span>
    );
  }
  return (
    <form
      className="flex flex-1 gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim()) onRename(value.trim());
        setEditing(false);
      }}
    >
      <input
        autoFocus
        value={value}
        maxLength={MAX_NAME_LENGTH}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
        aria-label="Your name"
        className="min-h-10 min-w-0 flex-1 rounded-lg border border-line px-2 py-1 outline-accent"
      />
      <button disabled={!value.trim()} className="min-h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-white disabled:opacity-40">
        Save
      </button>
    </form>
  );
}
