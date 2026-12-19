import type { Category, WordEntry, WordKind } from "./types";

const CATEGORY_FOR_KIND: Record<WordKind, Category> = {
  person: "people",
  thing: "things",
  abstract: "ideas",
  verb: "actions",
  adjective: "descriptions",
  adverb: "descriptions",
};

export const CATEGORY_LABELS: Record<Category, string> = {
  people: "People",
  things: "Things",
  ideas: "Ideas & acts",
  actions: "Actions",
  descriptions: "Descriptions",
};

const RAW: [string, WordKind, string][] = [
  ["snollygoster", "person", "A shrewd, unprincipled person, especially a politician."],
  ["borborygmus", "abstract", "A rumbling or gurgling noise made by gas moving in the intestines."],
  ["absquatulate", "verb", "To leave abruptly; to abscond."],
  ["widdershins", "adverb", "In a direction contrary to the sun's course; counterclockwise."],
  ["cattywampus", "adjective", "Askew, crooked, or in disarray."],
  ["crapulence", "abstract", "Sickness caused by excessive eating or drinking."],
  ["ultracrepidarian", "person", "A person who gives opinions on matters beyond their knowledge."],
  ["gongoozler", "person", "A person who enjoys watching activity on canals."],
  ["kakistocracy", "abstract", "Government by the least suitable or competent citizens."],
  ["bumbershoot", "thing", "An umbrella."],
  ["collywobbles", "abstract", "Stomach pain or queasiness, often from nervousness."],
  ["flibbertigibbet", "person", "A frivolous, flighty, or excessively talkative person."],
  ["pettifogger", "person", "An inferior lawyer who handles petty cases or uses dubious practices."],
  ["zugzwang", "abstract", "In chess, a position where any move a player makes will weaken it."],
  ["quockerwodger", "thing", "A wooden puppet worked by strings; figuratively, a politician controlled by others."],
  ["mumpsimus", "person", "A person who obstinately clings to a custom or belief even after it is shown to be wrong."],
  ["sesquipedalian", "adjective", "Given to using long words."],
  ["bibliopole", "person", "A person who buys and sells books, especially rare ones."],
  ["jentacular", "adjective", "Relating to breakfast."],
  ["cacography", "abstract", "Bad handwriting or poor spelling."],
  ["apricity", "abstract", "The warmth of the sun in winter."],
  ["groak", "verb", "To watch people silently while they eat, hoping to be invited to join."],
  ["snickersnee", "thing", "A large knife, or a fight with knives."],
  ["erinaceous", "adjective", "Of, like, or relating to a hedgehog."],
  ["pandiculation", "abstract", "The act of stretching and yawning at the same time."],
  ["hobbledehoy", "person", "A clumsy or awkward youth."],
  ["nudiustertian", "adjective", "Relating to the day before yesterday."],
  ["brabble", "verb", "To quarrel noisily about trivial matters."],
  ["crwth", "thing", "An ancient Celtic stringed instrument played with a bow."],
  ["fard", "verb", "To paint the face with cosmetics."],
  ["psithurism", "abstract", "The rustling sound of wind in the trees."],
  ["sialoquent", "adjective", "Spraying saliva while speaking."],
  ["taradiddle", "abstract", "A petty lie, or pretentious nonsense."],
  ["yarborough", "thing", "A hand in bridge or whist containing no card higher than a nine."],
  ["ninnyhammer", "person", "A fool or simpleton."],
  ["oxter", "thing", "The armpit."],
  ["quidnunc", "person", "An inquisitive and gossipy person."],
  ["hornswoggle", "verb", "To get the better of someone by cheating or deception."],
  ["bindlestiff", "person", "A hobo, especially one who carries a bedroll."],
  ["gardyloo", "abstract", "A warning cry once used in Edinburgh before throwing slops from a window."],
  ["pogonotrophy", "abstract", "The growing of a beard."],
  ["vexillology", "abstract", "The study of flags."],
  ["sternutation", "abstract", "The act of sneezing."],
  ["tatterdemalion", "person", "A person dressed in ragged clothing."],
  ["bloviate", "verb", "To talk at length in a pompous, empty way."],
  ["limerence", "abstract", "The state of being infatuated with another person."],
  ["mondegreen", "thing", "A misheard word or phrase, especially in a song lyric."],
];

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
