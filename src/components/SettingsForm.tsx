"use client";

import { SCORING_PRESETS } from "@/game/engine";
import { BUILT_IN_CATEGORIES, type Category, type Settings } from "@/game/types";
import { CATEGORY_LABELS } from "@/game/words";

const ROUND_OPTIONS = [3, 5, 7, 10, 15];
const WRITE_OPTIONS = [30, 45, 60, 90, 120, 180];
const VOTE_OPTIONS = [15, 20, 30, 45, 60, 90];
const POINT_OPTIONS = [0, 1, 2, 3, 4, 5];

type PresetKey = keyof typeof SCORING_PRESETS;

function presetOf(s: Settings): PresetKey | "custom" {
  const found = (Object.keys(SCORING_PRESETS) as PresetKey[]).find((k) => {
    const p = SCORING_PRESETS[k];
    return p.pointsForFindingReal === s.pointsForFindingReal && p.pointsPerVoteReceived === s.pointsPerVoteReceived && p.bestBluffBonus === s.bestBluffBonus;
  });
  return found ?? "custom";
}

/** One line describing the scoring, e.g. for the rules. */
export function scoringSummary(s: Settings): string {
  const parts = [`+${s.pointsForFindingReal} for finding the real definition`, `+${s.pointsPerVoteReceived} for each player your fake fools`];
  if (s.bestBluffBonus) parts.push(`+${s.bestBluffBonus} for the round's best bluff`);
  return parts.join(", ") + ".";
}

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
      <Scoring settings={settings} onChange={onChange} />
      <div className={`flex flex-col gap-1.5 text-sm font-medium ${settings.wordSource === "house" ? "opacity-50" : ""}`}>
        <span>
          Categories{" "}
          <span className="font-normal text-muted">
            {settings.wordSource === "house" ? "(built-in words are off)" : "of built-in words (none selected means all)"}
          </span>
        </span>
        <div className="flex flex-wrap gap-2">
          {BUILT_IN_CATEGORIES.map((c) => {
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

function Scoring({ settings, onChange }: { settings: Settings; onChange: (patch: Partial<Settings>) => void }) {
  const preset = presetOf(settings);
  return (
    <div className="flex flex-col gap-2 text-sm font-medium">
      <label className="flex flex-col gap-1.5">
        Scoring
        <select
          value={preset}
          onChange={(e) => {
            const key = e.target.value as PresetKey | "custom";
            if (key !== "custom") {
              const { label: _label, ...points } = SCORING_PRESETS[key];
              onChange(points);
            }
          }}
          className="w-full rounded-lg border border-line bg-card px-2 py-2 outline-accent disabled:bg-paper disabled:text-muted"
        >
          {(Object.keys(SCORING_PRESETS) as PresetKey[]).map((k) => (
            <option key={k} value={k}>
              {SCORING_PRESETS[k].label}
            </option>
          ))}
          <option value="custom">Custom</option>
        </select>
      </label>
      <div className="grid grid-cols-3 gap-3">
        <Choice label="Finding it" value={settings.pointsForFindingReal} options={POINT_OPTIONS} onChange={(v) => onChange({ pointsForFindingReal: v })} />
        <Choice label="Per fooled" value={settings.pointsPerVoteReceived} options={POINT_OPTIONS} onChange={(v) => onChange({ pointsPerVoteReceived: v })} />
        <Choice label="Best bluff" value={settings.bestBluffBonus} options={POINT_OPTIONS} onChange={(v) => onChange({ bestBluffBonus: v })} />
      </div>
      <p className="font-normal text-muted">{scoringSummary(settings)}</p>
    </div>
  );
}
