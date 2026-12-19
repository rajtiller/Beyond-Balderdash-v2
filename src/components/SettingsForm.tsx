"use client";

import type { Category, Settings } from "@/game/types";
import { CATEGORY_LABELS } from "@/game/words";

const ROUND_OPTIONS = [3, 5, 7, 10, 15];
const WRITE_OPTIONS = [30, 45, 60, 90, 120, 180];
const VOTE_OPTIONS = [15, 20, 30, 45, 60, 90];

/** Game settings. Read-only for everyone but the host. */
export function SettingsForm({
  settings,
  onChange,
  disabled = false,
}: {
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
  disabled?: boolean;
}) {
  const toggleCategory = (c: Category) =>
    onChange({
      categories: settings.categories.includes(c) ? settings.categories.filter((x) => x !== c) : [...settings.categories, c],
    });

  return (
    <fieldset disabled={disabled} className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-3">
        <Choice label="Rounds" value={settings.totalRounds} options={ROUND_OPTIONS} onChange={(v) => onChange({ totalRounds: v })} />
        <Choice label="Writing" unit="s" value={settings.definitionTimer} options={WRITE_OPTIONS} onChange={(v) => onChange({ definitionTimer: v })} />
        <Choice label="Voting" unit="s" value={settings.votingTimer} options={VOTE_OPTIONS} onChange={(v) => onChange({ votingTimer: v })} />
      </div>
      <div className="flex flex-col gap-1.5 text-sm font-medium">
        Categories <span className="font-normal text-muted">(none selected means all)</span>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(CATEGORY_LABELS) as Category[]).map((c) => {
            const on = settings.categories.includes(c);
            return (
              <button
                type="button"
                key={c}
                aria-pressed={on}
                onClick={() => toggleCategory(c)}
                className={`rounded-full border px-3 py-1 text-sm disabled:cursor-default ${
                  on ? "border-accent bg-accent text-white" : "border-line text-muted"
                }`}
              >
                {CATEGORY_LABELS[c]}
              </button>
            );
          })}
        </div>
      </div>
    </fieldset>
  );
}

function Choice(props: { label: string; unit?: string; value: number; options: number[]; onChange: (v: number) => void }) {
  // Keep a non-preset value (e.g. from an older room) selectable.
  const options = props.options.includes(props.value) ? props.options : [...props.options, props.value].sort((a, b) => a - b);
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium">
      {props.label}
      <select
        value={props.value}
        onChange={(e) => props.onChange(Number(e.target.value))}
        className="w-full rounded-lg border border-line bg-card px-2 py-2 outline-accent disabled:bg-paper disabled:text-muted"
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
            {props.unit}
          </option>
        ))}
      </select>
    </label>
  );
}
