"use client";

import { useMemo, useState } from "react";
import { MAX_PACK_WORDS, parsePack } from "@/game/packs";
import type { WordSource } from "@/game/types";
import { WORDS } from "@/game/words";

const EXAMPLE = `# One per line: the prompt, then the real answer.
zorp: The noise our dishwasher makes when it's done.
Grandpa's hat - The old fedora nobody is allowed to touch.
# Lines after [people], [initials], [movies], [dates] or [laws] are in that category.
[people]
Aunt Bev: Once drove to Ohio by accident on the way to the dentist.`;

const SOURCES: { value: WordSource; label: string }[] = [
  { value: "builtin", label: "Built-in prompts" },
  { value: "mixed", label: "Built-in + house prompts" },
  { value: "house", label: "House prompts only" },
];

/**
 * Choose where words come from, and (for the host) paste in house words.
 * The pack is checked here as you type, then again by the server.
 */
export function WordPackPanel(props: {
  canEdit: boolean;
  source: WordSource;
  onSourceChange: (source: WordSource) => void;
  /** Number of house words loaded, or null for none. */
  loadedCount: number | null;
  loadedBy: string | null;
  /** The loaded pack's text, if this viewer wrote it. */
  loadedText: string | null;
  onLoad: (text: string) => void;
  poolSize: number;
}) {
  const { canEdit, source, loadedCount } = props;
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(props.loadedText ?? "");
  const parsed = useMemo(() => parsePack(text), [text]);
  const dirty = text !== (props.loadedText ?? "");

  return (
    <div className="flex flex-col gap-3 text-sm">
      <fieldset disabled={!canEdit} className="flex flex-col">
        <legend className="mb-1 font-medium">Prompts</legend>
        {SOURCES.map((s) => {
          const needsPack = s.value !== "builtin" && !loadedCount;
          return (
            <label key={s.value} className={`flex min-h-10 items-center gap-2 ${needsPack ? "text-muted" : ""}`}>
              <input
                type="radio"
                name="word-source"
                value={s.value}
                checked={source === s.value}
                disabled={needsPack}
                onChange={() => props.onSourceChange(s.value)}
                className="accent-accent"
              />
              {s.label}
              {s.value === "builtin" && <span className="text-muted">({WORDS.length})</span>}
            </label>
          );
        })}
      </fieldset>

      <p className="text-muted">
        {loadedCount
          ? `${loadedCount} house prompt${loadedCount === 1 ? "" : "s"} loaded${props.loadedBy ? ` by ${props.loadedBy}` : ""}. `
          : "No house prompts yet. "}
        {props.poolSize} prompt{props.poolSize === 1 ? "" : "s"} in play.
      </p>

      {canEdit && !open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-10 items-center self-start text-accent underline underline-offset-4"
        >
          {loadedCount ? "Edit house prompts" : "Add your own prompts"}
        </button>
      )}

      {canEdit && open && (
        <div className="flex flex-col gap-2">
          <label htmlFor="word-pack" className="font-medium">
            House prompts <span className="font-normal text-muted">(one per line: the prompt, then its real answer)</span>
          </label>
          <textarea
            id="word-pack"
            rows={6}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={EXAMPLE}
            spellCheck={false}
            className="w-full rounded-lg border border-line bg-card p-2 font-mono text-xs outline-accent"
          />
          <p className="text-muted">
            Inside jokes, family words, terms from your job: anything only someone in on it would know. Other players never see your
            answers, but you will, so maybe don&apos;t vote on your own prompts.
          </p>
          {text.trim() && (
            <p className={parsed.errors.length ? "text-red-600" : "text-real"} aria-live="polite">
              {parsed.errors.length
                ? parsed.errors.slice(0, 3).join(" ")
                : `${parsed.words.length} prompt${parsed.words.length === 1 ? "" : "s"} ready (up to ${MAX_PACK_WORDS}).`}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!text.trim() || parsed.errors.length > 0 || !dirty}
              onClick={() => props.onLoad(text)}
              className="min-h-10 rounded-lg bg-accent px-4 py-2 font-semibold text-white disabled:opacity-40"
            >
              {loadedCount ? "Update prompts" : "Load prompts"}
            </button>
            {loadedCount ? (
              <button
                type="button"
                onClick={() => {
                  setText("");
                  props.onLoad("");
                }}
                className="min-h-10 rounded-lg px-3 py-2 text-muted hover:text-red-600"
              >
                Remove all
              </button>
            ) : null}
            <button type="button" onClick={() => setOpen(false)} className="min-h-10 rounded-lg px-3 py-2 text-muted">
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
