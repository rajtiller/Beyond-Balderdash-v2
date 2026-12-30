"use client";

import { useEffect, useState } from "react";
import { MAX_DEFINITION_LENGTH } from "@/game/types";
import type { PlayerView } from "@/game/view";
import { CATEGORY_INFO } from "@/game/words";
import { HostSkip, Progress, WordHeader, type Dispatch } from "./shared";

export function Writing({ view, dispatch, now }: { view: PlayerView; dispatch: Dispatch; now: number }) {
  const round = view.round!;
  const [draft, setDraft] = useState(round.myDefinition ?? "");
  const [editing, setEditing] = useState(round.myDefinition === null);
  const [pending, setPending] = useState<string | null>(null);
  const clean = draft.replace(/\s+/g, " ").trim();
  const left = MAX_DEFINITION_LENGTH - draft.length;
  const info = CATEGORY_INFO[round.type];

  // Close the editor only after the server accepts the submitted text, so a refused edit isn't lost.
  useEffect(() => {
    if (pending !== null && round.myDefinition === pending) {
      setPending(null);
      setEditing(false);
    }
  }, [pending, round.myDefinition]);

  return (
    <section className="flex flex-col gap-4">
      <WordHeader view={view} now={now} />
      {view.isSpectator ? (
        <p className="text-center text-muted">Players are writing their fakes…</p>
      ) : editing || round.myDefinition === null ? (
        <form
          className="animate-rise flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!clean) return;
            if (clean === round.myDefinition) {
              setPending(null);
              setEditing(false);
              return;
            }
            setPending(clean);
            dispatch({ type: "SUBMIT_DEFINITION", playerId: view.viewerId, text: draft, now: Date.now() });
          }}
        >
          <label htmlFor="definition" className="text-sm font-medium">
            Write a fake {info.answer} that sounds real. Only you can see it until voting.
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
            placeholder={info.placeholder}
            enterKeyHint="send"
            className="w-full resize-none rounded-xl border border-line bg-card p-3 text-lg outline-accent"
          />
          <div className="flex items-center justify-between gap-3">
            <span className={`text-xs tabular-nums ${left <= 20 ? "font-semibold text-amber-700" : "text-muted"}`}>
              {left} characters left
            </span>
            <div className="flex gap-2">
              {round.myDefinition && (
                <button
                  type="button"
                  onClick={() => {
                    setDraft(round.myDefinition!);
                    setPending(null);
                    setEditing(false);
                  }}
                  className="rounded-xl px-3 py-2.5 text-sm text-muted"
                >
                  Cancel
                </button>
              )}
              <button disabled={!clean} className="rounded-xl bg-accent px-5 py-2.5 font-semibold text-white disabled:opacity-40">
                {round.myDefinition ? "Update" : "Submit"}
              </button>
            </div>
          </div>
          {clean && (
            <div className="mt-1" aria-hidden>
              <p className="mb-1 text-xs uppercase tracking-widest text-muted">How others will see it</p>
              <div className="break-words rounded-xl border border-dashed border-line bg-card p-4 text-lg">{clean}</div>
            </div>
          )}
        </form>
      ) : (
        <div className="animate-rise rounded-xl border border-real/30 bg-real-soft p-4">
          <p className="text-sm font-semibold text-real">✓ Submitted. You can change it until time runs out.</p>
          <p className="mt-1 break-words text-lg">{round.myDefinition}</p>
          <button
            onClick={() => setEditing(true)}
            className="mt-1 -ml-2 inline-flex min-h-10 items-center px-2 text-sm text-real underline underline-offset-4"
          >
            Edit
          </button>
        </div>
      )}
      <Progress view={view} doneKey="hasSubmitted" />
      <HostSkip view={view} dispatch={dispatch} label="Skip to voting" />
    </section>
  );
}
