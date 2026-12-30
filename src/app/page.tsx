"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CODE_LENGTH, fetchRoom, getSavedName, isValidCode, newRoomCode, normalizeCode, saveName } from "@/components/identity";

export default function Home() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [typedCode, setCode] = useState("");
  const [busy, setBusy] = useState<"create" | "join" | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Read the fields themselves, not just React state: autofill and some
  // browsers fill them in without a typing event.
  const nameRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => setName(getSavedName()), []);

  const needName = () => {
    const typed = (nameRef.current?.value ?? name).trim();
    if (typed) {
      saveName(typed);
      return false;
    }
    setError("Enter your name first.");
    return true;
  };

  const create = async () => {
    if (needName()) return;
    setBusy("create");
    setError(null);
    try {
      // Codes are random; just make sure we don't land in someone else's room.
      let room = newRoomCode();
      for (let i = 0; i < 5 && (await fetchRoom(room)).exists; i++) room = newRoomCode();
      router.push(`/room/${room}?new`);
    } catch {
      setError("Can't reach the game server. Is it running?");
      setBusy(null);
    }
  };

  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    if (needName()) return;
    const code = normalizeCode(codeRef.current?.value ?? typedCode);
    if (!isValidCode(code)) return setError(`Room codes are ${CODE_LENGTH} letters.`);
    setBusy("join");
    setError(null);
    try {
      const info = await fetchRoom(code);
      if (!info.exists) {
        setError(`No room called ${code}. Check the code with your host.`);
        setBusy(null);
        return;
      }
      router.push(`/room/${code}`);
    } catch {
      setError("Can't reach the game server. Is it running?");
      setBusy(null);
    }
  };

  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 px-5 py-10">
      <header className="text-center">
        <h1 className="font-display text-4xl font-bold tracking-tight">Beyond Balderdash</h1>
        <p className="mt-2 text-muted">Make up a convincing answer. Find the real one. Fool your friends.</p>
      </header>

      <section className="flex flex-col gap-5 rounded-2xl border border-line bg-card p-5 shadow-sm">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Your name
          <input
            ref={nameRef}
            value={name}
            maxLength={20}
            autoComplete="nickname"
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Sam"
            className="w-full rounded-lg border border-line px-3 py-2 text-lg outline-accent"
          />
        </label>

        <button
          onClick={create}
          disabled={busy !== null}
          className="rounded-xl bg-accent py-3 text-lg font-semibold text-white hover:opacity-90 disabled:opacity-50"
        >
          {busy === "create" ? "Creating…" : "Create a room"}
        </button>

        <div className="flex items-center gap-3 text-xs uppercase tracking-widest text-muted">
          <span className="h-px flex-1 bg-line" />
          or join one
          <span className="h-px flex-1 bg-line" />
        </div>

        <form onSubmit={join} className="flex gap-2">
          <input
            ref={codeRef}
            value={typedCode}
            onChange={(e) => setCode(normalizeCode(e.target.value))}
            placeholder="CODE"
            aria-label="Room code"
            autoCapitalize="characters"
            autoComplete="off"
            className="w-full min-w-0 rounded-lg border border-line px-3 py-2 text-center font-mono text-lg tracking-[0.4em] outline-accent"
          />
          <button
            disabled={busy !== null}
            className="rounded-xl border-2 border-accent px-5 font-semibold text-accent disabled:opacity-40"
          >
            {busy === "join" ? "…" : "Join"}
          </button>
        </form>

        {error && (
          <p role="alert" className="text-center text-sm text-red-600">
            {error}
          </p>
        )}
      </section>

      <a href="/practice" className="self-center px-3 py-2 text-center text-sm text-muted underline underline-offset-4 hover:text-ink">
        Practice on your own against bots
      </a>

      <section id="how-to-play" className="text-sm text-muted">
        <h2 className="mb-1 font-semibold text-ink">How to play</h2>
        <ol className="list-decimal space-y-1 pl-5">
          <li>
            Everyone sees something obscure: a word to define, a person to identify, initials to expand, a film to describe, a date
            to explain, or a real law to finish. Each player privately writes a convincing fake answer.
          </li>
          <li>All the answers, plus the real one, are shuffled and shown anonymously.</li>
          <li>Vote for the one you think is real. You can&apos;t vote for your own.</li>
          <li>Classic scoring: +2 for finding the real answer, +1 for every player your fake fools. The host can change it, or add house prompts of your own.</li>
        </ol>
      </section>
    </main>
  );
}
