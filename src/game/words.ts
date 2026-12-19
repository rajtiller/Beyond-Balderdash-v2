import type { Category, Settings, WordCategory, WordEntry, WordKind } from "./types";
import { BUILT_IN_WORDS } from "./wordlist";

const CATEGORY_FOR_KIND: Record<WordKind, Category> = {
  person: "people",
  thing: "things",
  abstract: "ideas",
  verb: "actions",
  adjective: "descriptions",
  adverb: "descriptions",
};

export const CATEGORY_LABELS: Record<WordCategory, string> = {
  house: "House words",
  people: "People",
  things: "Things",
  ideas: "Ideas & acts",
  actions: "Actions",
  descriptions: "Descriptions",
};

const RAW = BUILT_IN_WORDS;

export const WORDS: WordEntry[] = RAW.map(([word, kind, definition]) => ({
  id: word,
  word,
  definition,
  kind,
  category: CATEGORY_FOR_KIND[kind],
}));

const WORD_BY_ID = new Map(WORDS.map((w) => [w.id, w]));

export function wordById(id: string): WordEntry | undefined {
  return WORD_BY_ID.get(id);
}

/** Plausible fake definitions for simulated players, by part of speech. */
export const DECOYS: Record<WordKind, string[]> = {
  person: [
    "A traveling tinker who mended pots in exchange for meals.",
    "A servant responsible for lighting the lamps in a large house.",
    "A person who collects buttons as a hobby.",
    "A medieval official who counted the sheep entering a town.",
    "A child born during a thunderstorm, once thought to be lucky.",
    "A sailor assigned to watch for icebergs.",
    "A person who talks in their sleep.",
    "A judge at a cheese-rolling contest.",
  ],
  thing: [
    "A small iron hook used to hang cured hams.",
    "The skin that forms on top of cooling porridge.",
    "A wooden paddle used for stirring dye.",
    "A shallow wicker basket for carrying eels.",
    "The last loaf of bread in a baker's batch.",
    "A Victorian device for curling moustaches.",
    "The groove on the underside of a boot heel.",
    "A thick woolen sock worn by shepherds.",
  ],
  abstract: [
    "The fear of running out of string.",
    "A sudden urge to whistle in a quiet room.",
    "The sound a kettle makes just before it boils.",
    "The act of tapping a table to call for silence.",
    "A fondness for very old maps.",
    "The habit of counting stairs while climbing them.",
    "A brief dizziness felt when standing up too quickly.",
    "The art of folding napkins into animal shapes.",
  ],
  verb: [
    "To hide food in one's pockets at a banquet.",
    "To polish shoes with candle wax.",
    "To walk sideways along a narrow ledge.",
    "To haggle with a shopkeeper over the weight of flour.",
    "To fold a letter so it cannot be opened unnoticed.",
    "To hum loudly to drown out bad news.",
    "To sweep a chimney from the top down.",
  ],
  adjective: [
    "Shaped like a pear.",
    "Smelling faintly of wet wool.",
    "Easily startled by bells.",
    "Having one eyebrow higher than the other.",
    "Relating to the second Tuesday of the month.",
    "Fond of sitting near windows.",
    "Covered in tiny bumps, like lemon peel.",
  ],
  adverb: [
    "In a hurried, stumbling manner.",
    "While facing backwards.",
    "Quietly, so as not to wake a baby.",
    "With great reluctance.",
    "In the manner of a startled goose.",
  ],
};

/** Every word this room can draw from, given its settings and pack. */
export function wordPool(state: { settings: Settings; wordPack: { words: WordEntry[] } | null }): WordEntry[] {
  const { wordSource, categories } = state.settings;
  const builtIn = wordSource === "house" ? [] : WORDS.filter((w) => categories.length === 0 || categories.includes(w.category as Category));
  const house = wordSource === "builtin" ? [] : (state.wordPack?.words ?? []);
  return [...builtIn, ...house];
}
