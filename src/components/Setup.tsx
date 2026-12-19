"use client";

import { useEffect, useState } from "react";
import { DEFAULT_SETTINGS } from "@/game/engine";
import { parsePack } from "@/game/packs";
import type { Settings } from "@/game/types";
import { wordPool } from "@/game/words";
import { getSavedName } from "./identity";
import { SettingsForm } from "./SettingsForm";
import { WordPackPanel } from "./WordPackPanel";

export interface SetupResult {
  name: string;
  botCount: number;
  settings: Settings;
  /** House words, as pasted. Empty for none. */
  pack: string;
}

/** Practice mode: you against simulated players, entirely in the browser. */
export function Setup({ onStart }: { onStart: (setup: SetupResult) => void }) {
  const [name, setName] = useState("You");
  useEffect(() => setName(getSavedName() || "You"), []);
  const [botCount, setBotCount] = useState(3);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [pack, setPack] = useState("");
  const packWords = pack ? parsePack(pack).words.length : 0;
  const poolSize = wordPool({ settings, wordPack: packWords ? parsePack(pack) : null }).length;
  const [error, setError] = useState<string | null>(null);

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
          try {
            onStart({ name: name.trim() || "You", botCount, settings, pack });
          } catch (err) {
            setError(err instanceof Error ? err.message : String(err));
          }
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

        <WordPackPanel
          canEdit
          source={settings.wordSource}
          onSourceChange={(wordSource) => setSettings((s) => ({ ...s, wordSource }))}
          loadedCount={packWords || null}
          loadedBy={null}
          loadedText={pack || null}
          onLoad={(text) => {
            setPack(text);
            setSettings((s) => ({ ...s, wordSource: !text ? "builtin" : s.wordSource === "builtin" ? "mixed" : s.wordSource }));
          }}
          poolSize={poolSize}
        />

        <SettingsForm settings={settings} onChange={(patch) => setSettings((s) => ({ ...s, ...patch }))} />

        <button type="submit" className="rounded-xl bg-accent py-3 text-lg font-semibold text-white hover:opacity-90">
          Start practice game
        </button>
        {error && (
          <p role="alert" className="text-center text-sm text-red-600">
            {error}
          </p>
        )}
      </form>
    </main>
  );
}
