"use client";

import { useEffect, useState } from "react";
import type { PlayerView } from "@/game/view";

export function Log({ view, hideReveal }: { view: PlayerView; hideReveal: boolean }) {
  // Start collapsed on phones, where the log would push the game down.
  const [open, setOpen] = useState(true);
  useEffect(() => setOpen(matchMedia("(min-width: 1024px)").matches), []);
  const entries = view.log
    .filter((e) => !(hideReveal && e.kind === "reveal" && e.round === view.roundNumber))
    .slice(-40)
    .reverse();
  return (
    <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)} className="rounded-2xl border border-line bg-card p-4 text-sm">
      <summary className="-my-2 cursor-pointer py-2 font-semibold">Game log</summary>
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
