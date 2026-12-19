"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Game } from "@/components/game/Game";
import { getSavedName, isValidCode, normalizeCode, saveName } from "@/components/identity";
import { useRoom } from "@/components/useRoom";

export default function RoomPage() {
  const params = useParams<{ code: string }>();
  const code = normalizeCode(params.code ?? "");
  const [name, setName] = useState<string | null>(null);

  useEffect(() => setName(getSavedName()), []);

  if (!isValidCode(code)) return <Centered>That isn&apos;t a valid room code.</Centered>;
  if (name === null) return null; // reading the saved name
  if (!name) return <NameGate code={code} onDone={setName} />;
  return <OnlineRoom code={code} name={name} onRename={setName} />;
}

function OnlineRoom({ code, name, onRename }: { code: string; name: string; onRename: (name: string) => void }) {
  const router = useRouter();
  const { view, status, error, now, dispatch, join } = useRoom(code, name);
  const [inviteUrl, setInviteUrl] = useState("");
  useEffect(() => setInviteUrl(`${window.location.origin}/room/${code}`), [code]);

  if (!view) {
    return <Centered>{status === "connecting" ? `Joining room ${code}…` : "Can't reach the game server. Retrying…"}</Centered>;
  }

  const banner =
    status !== "open"
      ? "Connection lost. Reconnecting…"
      : view.isSpectator
        ? "You're watching. The room is full, so you'll need a free seat to play."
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

function NameGate({ code, onDone }: { code: string; onDone: (name: string) => void }) {
  const [value, setValue] = useState("");
  return (
    <main className="mx-auto flex max-w-sm flex-col gap-4 px-5 py-16 text-center">
      <h1 className="font-display text-3xl font-bold">Join room {code}</h1>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!value.trim()) return;
          saveName(value);
          onDone(value.trim());
        }}
      >
        <input
          autoFocus
          value={value}
          maxLength={20}
          autoComplete="nickname"
          onChange={(e) => setValue(e.target.value)}
          placeholder="Your name"
          aria-label="Your name"
          className="rounded-lg border border-line px-3 py-2 text-center text-lg outline-accent"
        />
        <button disabled={!value.trim()} className="rounded-xl bg-accent py-3 font-semibold text-white disabled:opacity-40">
          Join
        </button>
      </form>
    </main>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-4 px-5 text-center text-muted">
      <p>{children}</p>
      <a href="/" className="text-sm underline underline-offset-4">
        Back home
      </a>
    </main>
  );
}
