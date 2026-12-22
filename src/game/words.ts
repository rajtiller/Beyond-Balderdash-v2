import { BUILT_IN_CATEGORIES, type Category, type Settings, type WordCategory, type WordEntry, type WordKind } from "./types";
import { BUILT_IN_WORDS } from "./wordlist";
import { DATES, INITIALS, LAWS, MOVIES, PEOPLE } from "./prompts";

/** How each category reads on screen. */
export interface CategoryInfo {
  label: string;
  /** Shown under the prompt. */
  question: string;
  /** What players write, for "Write a … that sounds real". */
  answer: string;
  /** Form placeholder. */
  placeholder: string;
}

export const CATEGORY_INFO: Record<Category, CategoryInfo> = {
  words: { label: "Words", question: "What does this word mean?", answer: "definition", placeholder: "It means…" },
  people: { label: "People", question: "Who is this person, and what are they known for?", answer: "answer", placeholder: "They were the first…" },
  initials: { label: "Initials", question: "What do these letters stand for?", answer: "meaning", placeholder: "It stands for…" },
  movies: { label: "Movies", question: "What is this movie about?", answer: "plot", placeholder: "A young woman discovers…" },
  dates: { label: "Dates", question: "What happened on this date?", answer: "event", placeholder: "On this day…" },
  laws: { label: "Laws", question: "This is the start of a real law. How does it end?", answer: "ending", placeholder: "…and finish the sentence" },
};

export const CATEGORY_LABELS: Record<WordCategory, string> = {
  house: "House prompts",
  ...Object.fromEntries(BUILT_IN_CATEGORIES.map((c) => [c, CATEGORY_INFO[c].label])),
} as Record<WordCategory, string>;

const PROMPTS: Record<Exclude<Category, "words">, [string, string][]> = {
  people: PEOPLE,
  initials: INITIALS,
  movies: MOVIES,
  dates: DATES,
  laws: LAWS,
};

export const WORDS: WordEntry[] = [
  // Word ids are the bare word, as before categories existed.
  ...BUILT_IN_WORDS.map(([word, kind, definition]): WordEntry => ({ id: word, word, definition, kind, type: "words", category: "words" })),
  ...Object.entries(PROMPTS).flatMap(([type, list]) =>
    list.map(([word, definition]): WordEntry => ({ id: `${type}:${word}`, word, definition, kind: null, type: type as Category, category: type as Category })),
  ),
];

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

/** Fake answers for simulated players in the other categories. */
export const PROMPT_DECOYS: Record<Exclude<Category, "words" | "initials">, string[]> = {
  people: [
    "A Victorian inventor who patented a mechanical potato peeler that never worked.",
    "The first woman to swim the length of the Mississippi River.",
    "A lighthouse keeper who kept a diary of every ship that passed for 40 years.",
    "A circus strongman who could lift a horse over his head.",
    "Founded the first public library on wheels, pulled by a mule.",
    "A chef who claimed to have invented the sandwich toaster in 1911.",
    "A schoolteacher who mapped every cave in Kentucky by candlelight.",
    "A con artist who sold fake tickets to the Moon in the 1920s.",
  ],
  movies: [
    "A lonely lighthouse keeper befriends a seal that may be his late wife.",
    "Two rival bakers are trapped in a snowed-in village during a baking contest.",
    "A retired spy becomes a crossing guard and uncovers a plot at the local school.",
    "A family inherits a hotel where every room is stuck in a different decade.",
    "A girl's goldfish grows to the size of a whale and has to be returned to the sea.",
    "A failing magician discovers his tricks have started working for real.",
    "Strangers stuck in a lift discover they have all dated the same man.",
    "A postman delivers letters that arrive one day before they are written.",
  ],
  dates: [
    "A ship carrying thousands of rubber boots sank off the coast of Norway.",
    "The first escalator opened in a department store, and customers were given brandy at the top.",
    "A town in Texas voted to make the armadillo its mayor for a day.",
    "The world's largest pancake was cooked in a field in England.",
    "A hot-air balloon carrying a sheep, a duck and a rooster flew over Paris.",
    "A blizzard buried an entire train in Wyoming for nine days.",
    "The first vending machine selling postcards was installed in London.",
    "An earthquake rang every church bell in Lisbon at once.",
  ],
  laws: [
    "wear a hat while dancing in a public square.",
    "keep more than three cats in a flat above the ground floor.",
    "whistle on Sundays within earshot of a church.",
    "sell a goldfish to anyone under the age of 16.",
    "push a pram on the pavement after dark without a light.",
    "carry a ladder through the town centre on market day.",
    "name a pet after a sitting politician.",
    "hang laundry where it can be seen from the street.",
  ],
};

// For inventing what some initials stand for: describing words for the
// first letters, and a noun to finish on, like real organizations' names.
const LEAD_WORDS: Record<string, string[]> = {
  A: ["American", "Allied", "Automated", "Advanced"], B: ["British", "Basic", "Binary", "Baltic"],
  C: ["Central", "Combined", "Civic", "Coastal"], D: ["Digital", "Domestic", "Direct", "Dynamic"],
  E: ["Electric", "European", "Emergency", "Eastern"], F: ["Federal", "Free", "Flexible", "Foreign"],
  G: ["General", "Global", "Grand", "Geographic"], H: ["Home", "High", "Historic", "Hydraulic"],
  I: ["International", "Independent", "Integrated", "Industrial"], J: ["Joint", "Junior", "Judicial", "Japanese"],
  K: ["Key", "Kinetic", "Kentucky", "Knitted"], L: ["Local", "Liquid", "Lunar", "Literary"],
  M: ["Mutual", "Mobile", "Metropolitan", "Modern"], N: ["National", "Northern", "Natural", "Naval"],
  O: ["Official", "Overseas", "Optical", "Open"], P: ["Public", "Pacific", "Portable", "Professional"],
  Q: ["Quality", "Quick", "Quarterly", "Quiet"], R: ["Regional", "Remote", "Rapid", "Royal"],
  S: ["Standard", "Southern", "Scientific", "Secure"], T: ["Technical", "Tactical", "Thermal", "Transatlantic"],
  U: ["United", "Universal", "Urban", "Underwater"], V: ["Visual", "Volunteer", "Variable", "Vintage"],
  W: ["Western", "Wireless", "World", "Wholesale"], X: ["Extra", "Experimental", "Xenon", "Exclusive"],
  Y: ["Young", "Yearly", "Yellow", "Yorkshire"], Z: ["Zonal", "Zero", "Zoological", "Zinc"],
};
const END_WORDS: Record<string, string[]> = {
  A: ["Association", "Agency", "Authority", "Alliance"], B: ["Bureau", "Board", "Bank", "Brigade"],
  C: ["Council", "Company", "Commission", "Corporation"], D: ["Department", "Division", "Device", "Directory"],
  E: ["Exchange", "Enterprise", "Engine", "Exhibition"], F: ["Foundation", "Federation", "Fund", "Format"],
  G: ["Group", "Guild", "Gazette", "Generator"], H: ["Headquarters", "Hospital", "Hub", "Harness"],
  I: ["Institute", "Index", "Initiative", "Interface"], J: ["Journal", "Junction", "Jury", "Jamboree"],
  K: ["Kit", "Kitchen", "Kiosk", "Kingdom"], L: ["League", "Laboratory", "Line", "Library"],
  M: ["Movement", "Ministry", "Module", "Method"], N: ["Network", "Navigator", "Nursery", "Notice"],
  O: ["Office", "Organization", "Order", "Observatory"], P: ["Program", "Project", "Partnership", "Protocol"],
  Q: ["Quarterly", "Quorum", "Quartet", "Quotient"], R: ["Register", "Relay", "Review", "Reserve"],
  S: ["Society", "Service", "System", "Station"], T: ["Trust", "Transmitter", "Team", "Tribunal"],
  U: ["Union", "Unit", "University", "Utility"], V: ["Venture", "Vehicle", "Valve", "Vault"],
  W: ["Works", "Watch", "Warehouse", "Workshop"], X: ["Exchange", "Expedition", "X-ray", "Experiment"],
  Y: ["Yard", "Yearbook", "Youth", "Yacht"], Z: ["Zone", "Zoo", "Zeppelin", "Zipper"],
};

/** An invented expansion for some initials, such as "Southern Postal Federation" for SPF. */
export function inventInitials(prompt: string, seed: number): string {
  const letters = prompt.replace(/\(.*\)/, "").toUpperCase().replace(/[^A-Z]/g, "").split("");
  if (letters.length === 0) return "Nothing at all; it's just a name.";
  const used = new Set<string>();
  const words = letters.map((l, i) => {
    const options = (i === letters.length - 1 ? END_WORDS : LEAD_WORDS)[l] ?? [l];
    // Never repeat a word, even when a letter does (ASPCA).
    for (let k = 0; k < options.length; k++) {
      const w = options[Math.abs(seed + i * 3 + k) % options.length];
      if (!used.has(w)) return used.add(w), w;
    }
    return options[0];
  });
  return `${words.join(" ")}.`;
}

/** Every word this room can draw from, given its settings and pack. */
export function wordPool(state: { settings: Settings; wordPack: { words: WordEntry[] } | null }): WordEntry[] {
  const { wordSource } = state.settings;
  // Ignores names that aren't categories any more, e.g. in a room saved by an older version.
  const chosen = state.settings.categories.filter((c) => BUILT_IN_CATEGORIES.includes(c));
  const wanted = (w: WordEntry) => chosen.length === 0 || chosen.includes(w.type ?? "words");
  const builtIn = wordSource === "house" ? [] : WORDS;
  const house = wordSource === "builtin" ? [] : (state.wordPack?.words ?? []);
  return [...builtIn, ...house].filter(wanted);
}
