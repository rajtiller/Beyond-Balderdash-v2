"use client";

import { useState } from "react";
import { DEFAULT_SETTINGS } from "@/game/engine";
import type { Category, Settings } from "@/game/types";
import { CATEGORY_LABELS } from "@/game/words";

export interface SetupResult {
  name: string;
  botCount: number;
  settings: Settings;
}

const BOT_NAMES = ["Ada", "Basil", "Cleo", "Dmitri", "Esme", "Felix", "Greta"];
export { BOT_NAMES };

export function Setup({ onStart }: { onStart: (setup: SetupResult) => void }) {
  const [name, setName] = useState("You");
  const [botCount, setBotCount] = useState(3);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => setSettings((s) => ({ ...s, [key]: value }));
  const toggleCategory = (c: Category) =>
    set("categories", settings.categories.includes(c) ? settings.categories.filter((x) => x !== c) : [...settings.categories, c]);

  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 px-5 py-10">
      <header className="text-center">
        <h1 className="font-display text-4xl font-bold tracking-tight">Beyond Balderdash</h1>
        <p className="mt-2 text-muted">Write a fake definition. Find the real one. Fool your friends.</p>
      </header>

      <form
        className="flex flex-col gap-5 rounded-2xl border border-line bg-card p-5 shadow-sm"
        onSubmit={(e) => {
          e.preventDefault();
          onStart({ name: name.trim() || "You", botCount, settings });
        }}
      >
        <p className="rounded-lg bg-accent-soft px-3 py-2 text-sm text-accent">
          Local prototype: you play against simulated players on this device.
        </p>

        <Field label="Your name">
          <input
            value={name}
            maxLength={20}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-line px-3 py-2 outline-accent"
          />
        </Field>

        <Field label={`Simulated players: ${botCount} (${botCount + 1} at the table)`}>
          <input type="range" min={2} max={5} value={botCount} onChange={(e) => setBotCount(+e.target.value)} className="w-full accent-accent" />
        </Field>

        <div className="grid grid-cols-3 gap-3">
          <NumberField label="Rounds" value={settings.totalRounds} min={1} max={15} onChange={(v) => set("totalRounds", v)} />
          <NumberField label="Write (s)" value={settings.definitionTimer} min={10} max={180} step={5} onChange={(v) => set("definitionTimer", v)} />
          <NumberField label="Vote (s)" value={settings.votingTimer} min={10} max={120} step={5} onChange={(v) => set("votingTimer", v)} />
        </div>

        <Field label="Categories (none selected = all)">
          <div className="flex flex-wrap gap-2">
            {(Object.keys(CATEGORY_LABELS) as Category[]).map((c) => {
              const on = settings.categories.includes(c);
              return (
                <button
                  type="button"
                  key={c}
                  aria-pressed={on}
                  onClick={() => toggleCategory(c)}
                  className={`rounded-full border px-3 py-1 text-sm ${on ? "border-accent bg-accent text-white" : "border-line text-muted"}`}
                >
                  {CATEGORY_LABELS[c]}
                </button>
              );
            })}
          </div>
        </Field>

        <button type="submit" className="rounded-xl bg-accent py-3 text-lg font-semibold text-white hover:opacity-90">
          Start game
        </button>
      </form>

      <section className="text-sm text-muted">
        <h2 className="mb-1 font-semibold text-ink">How to play</h2>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Everyone sees an obscure word and privately writes a convincing fake definition.</li>
          <li>All definitions, plus the real one, are shuffled and shown anonymously.</li>
          <li>Vote for the one you think is real. You can&apos;t vote for your own.</li>
          <li>
            +{DEFAULT_SETTINGS.pointsForFindingReal} for finding the real definition, +{DEFAULT_SETTINGS.pointsPerVoteReceived} for every
            player your fake fools.
          </li>
        </ol>
      </section>
    </main>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium">
      {label}
      {children}
    </label>
  );
}

function NumberField(props: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void }) {
  return (
    <Field label={props.label}>
      <input
        type="number"
        value={props.value}
        min={props.min}
        max={props.max}
        step={props.step ?? 1}
        onChange={(e) => props.onChange(Math.min(props.max, Math.max(props.min, +e.target.value || props.min)))}
        className="w-full rounded-lg border border-line px-3 py-2 outline-accent"
      />
    </Field>
  );
}
