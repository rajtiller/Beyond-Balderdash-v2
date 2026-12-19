"use client";

import { useEffect, useState } from "react";
import { DEFAULT_SETTINGS } from "@/game/engine";
import type { Settings } from "@/game/types";
import { getSavedName } from "./identity";
import { SettingsForm } from "./SettingsForm";

export interface SetupResult {
  name: string;
  botCount: number;
  settings: Settings;
}

/** Practice mode: you against simulated players, entirely in the browser. */
export function Setup({ onStart }: { onStart: (setup: SetupResult) => void }) {
  const [name, setName] = useState("You");
  useEffect(() => setName(getSavedName() || "You"), []);
  const [botCount, setBotCount] = useState(3);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);

  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 px-5 py-10">
      <header className="text-center">
        <a href="/" className="text-sm text-muted hover:text-ink">
          ← Home
        </a>
        <h1 className="mt-2 font-display text-4xl font-bold tracking-tight">Practice</h1>
        <p className="mt-2 text-muted">Play against simulated players on this device.</p>
      </header>

      <form
        className="flex flex-col gap-5 rounded-2xl border border-line bg-card p-5 shadow-sm"
        onSubmit={(e) => {
          e.preventDefault();
          onStart({ name: name.trim() || "You", botCount, settings });
        }}
      >
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Your name
          <input
            value={name}
            maxLength={20}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-line px-3 py-2 outline-accent"
          />
        </label>

        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Simulated players: {botCount} ({botCount + 1} at the table)
          <input type="range" min={2} max={5} value={botCount} onChange={(e) => setBotCount(+e.target.value)} className="w-full accent-accent" />
        </label>

        <SettingsForm settings={settings} onChange={(patch) => setSettings((s) => ({ ...s, ...patch }))} />

        <button type="submit" className="rounded-xl bg-accent py-3 text-lg font-semibold text-white hover:opacity-90">
          Start practice game
        </button>
      </form>
    </main>
  );
}
