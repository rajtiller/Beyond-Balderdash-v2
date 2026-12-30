"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Game } from "@/components/game/Game";
import { fetchRoom, getSavedName, isValidCode, parseRoomCode, saveName } from "@/components/identity";
import { useRoom } from "@/components/useRoom";
import { MAX_PLAYERS } from "@/game/engine";
import { MAX_NAME_LENGTH } from "@/game/types";
import type { RoomInfo } from "@/game/protocol";

type Lookup = { state: "checking" } | { state: "found"; info: RoomInfo | null } | { state: "missing" } | { state: "unreachable" };

export default function RoomPage() {
  const params = useParams<{ code: string }>();
  const code = parseRoomCode(params.code ?? "");
  const [name, setName] = useState<string | null>(null);
  const [lookup, setLookup] = useState<Lookup>({ state: "checking" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => setName(getSavedName()), []);

  useEffect(() => {
    if (!isValidCode(code)) return;
    // "?new" comes from Create room on the home page: the room is ours to start.
    if (new URLSearchParams(window.location.search).has("new")) {
      setLookup({ state: "found", info: null });
      return;
    }
    let cancelled = false;
    setLookup({ state: "checking" });
    fetchRoom(code).then(
      (info) => !cancelled && setLookup(info.exists ? { state: "found", info } : { state: "missing" }),
      () => !cancelled && setLookup({ state: "unreachable" }),
    );
    return () => void (cancelled = true);
  }, [code, attempt]);

  if (!isValidCode(code)) return <Centered>That isn&apos;t a valid room code. Room codes are 3 letters.</Centered>;
  if (name === null || lookup.state === "checking") return <Centered spinner>Finding room {code}…</Centered>;
  if (lookup.state === "unreachable") {
    return (
      <Centered>
        Can&apos;t reach the game server. Check your internet connection.
        <button onClick={() => setAttempt((n) => n + 1)} className="mt-2 block w-full rounded-xl bg-accent py-3 font-semibold text-white">
          Try again
        </button>
      </Centered>
    );
  }
  if (lookup.state === "missing") return <MissingRoom code={code} onStart={() => setLookup({ state: "found", info: null })} />;
  if (!name) return <NameGate code={code} info={lookup.info} onDone={setName} />;
  return <OnlineRoom code={code} name={name} onRename={setName} />;
}

function OnlineRoom({ code, name, onRename }: { code: string; name: string; onRename: (name: string) => void }) {
  const router = useRouter();
  const { view, status, error, now, dispatch, join } = useRoom(code, name);
  const [inviteUrl, setInviteUrl] = useState("");
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setInviteUrl(`${window.location.origin}/room/${code}`);
    // Once in, a refresh should rejoin the room, not start it again.
    if (window.location.search) window.history.replaceState(null, "", `/room/${code}`);
  }, [code]);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(t);
  }, []);

  if (!view) {
    return (
      <Centered spinner={!slow || status === "connecting"}>
        {slow ? "Still connecting to the game server… Check your internet connection; this page keeps trying." : `Joining room ${code} as ${name}…`}
      </Centered>
    );
  }

  const banner =
    status !== "open"
      ? "Connection lost. Reconnecting…"
      : view.isSpectator
        ? "The room is full, so you're watching. You'll get a seat if one frees up before the next game."
        : null;

  return (
    <Game
      view={view}
      dispatch={dispatch}
      now={now}
      error={error}
      banner={banner}
      inviteUrl={inviteUrl}
      quitLabel="Leave"
      onRename={(newName) => {
        saveName(newName);
        onRename(newName);
        join(newName);
      }}
      onQuit={() => {
        dispatch({ type: "LEAVE", playerId: view.viewerId, now: Date.now() });
        router.push("/");
      }}
    />
  );
}

function roomStatus(info: RoomInfo | null): string | null {
  if (!info) return null;
  const people = `${info.playerCount} ${info.playerCount === 1 ? "person is" : "people are"} here`;
  if (info.playerCount >= MAX_PLAYERS) return `${people}, so the room is full. You can still join and watch.`;
  if (info.phase === "playing") return `${people} and a game is under way. You'll join in from the current round.`;
  if (info.phase === "gameover") return `${people}, looking at the final scores.`;
  return `${people}, waiting in the lobby.`;
}

function NameGate({ code, info, onDone }: { code: string; info: RoomInfo | null; onDone: (name: string) => void }) {
  const [error, setError] = useState<string | null>(null);
  const status = roomStatus(info);
  return (
    <main className="mx-auto flex max-w-sm flex-col gap-4 px-5 py-16 text-center">
      <h1 className="font-display text-3xl font-bold">Join room {code}</h1>
      {status && <p className="text-sm text-muted">{status}</p>}
      <form
        className="flex flex-col gap-3"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          // Read the field itself, not React state: autofill and some browsers fill it without a typing event.
          const value = String(new FormData(e.currentTarget).get("name") ?? "").trim();
          if (!value) {
            setError("Type your name first.");
            return;
          }
          saveName(value);
          onDone(value);
        }}
      >
        <input
          name="name"
          autoFocus
          maxLength={MAX_NAME_LENGTH}
          autoComplete="nickname"
          onChange={() => setError(null)}
          placeholder="Your name"
          aria-label="Your name"
          aria-invalid={!!error}
          aria-describedby={error ? "name-error" : undefined}
          className="rounded-lg border border-line px-3 py-2 text-center text-lg outline-accent"
        />
        {error && (
          <p id="name-error" role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        <button className="rounded-xl bg-accent py-3 font-semibold text-white">Join</button>
      </form>
      <p className="text-sm text-muted">
        Everyone sees something obscure, writes a fake answer that sounds real, then votes for the real one.{" "}
        <a href="/#how-to-play" className="underline underline-offset-4">
          How to play
        </a>
      </p>
    </main>
  );
}

function MissingRoom({ code, onStart }: { code: string; onStart: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-4 px-5 text-center">
      <h1 className="font-display text-2xl font-bold">No game in room {code}</h1>
      <p className="text-muted">
        Check the code with whoever invited you. Rooms are cleared after 2 hours with nobody in them.
      </p>
      <button onClick={onStart} className="w-full rounded-xl bg-accent py-3 font-semibold text-white">
        Start a new game in room {code}
      </button>
      <a href="/" className="inline-flex min-h-10 items-center px-3 text-sm text-muted underline underline-offset-4">
        Back home
      </a>
    </main>
  );
}

function Centered({ children, spinner = false }: { children: React.ReactNode; spinner?: boolean }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-4 px-5 text-center text-muted" aria-live="polite">
      {spinner && <span className="size-8 animate-spin rounded-full border-4 border-line border-t-accent" aria-hidden />}
      <div>{children}</div>
      <a href="/" className="inline-flex min-h-10 items-center px-3 text-sm underline underline-offset-4">
        Back home
      </a>
    </main>
  );
}
