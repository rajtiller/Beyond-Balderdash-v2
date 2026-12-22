import type { Category, WordKind } from "./types";

/**
 * Builds fake answers for bots from parts, so that across a game they rarely
 * say the same thing twice. Each template is filled from short lists, which
 * gives hundreds of combinations per category.
 */

type Parts = Record<string, string[]>;
interface Recipe {
  templates: string[];
  parts: Parts;
}

const RECIPES: Record<Exclude<Category, "initials" | "words"> | WordKind, Recipe> = {
  // ---- words, by part of speech
  person: {
    templates: ["A {who} who {did}.", "In old {place}, a {who} who {did}."],
    parts: {
      who: ["servant", "village official", "travelling peddler", "apprentice", "night watchman", "ferryman", "market inspector", "monk", "shepherd", "dockworker"],
      did: [
        "counted the sheep entering a town",
        "lit the lamps along a street each evening",
        "tasted the king's soup for poison",
        "rang a bell to announce the post",
        "mended fishing nets on the quay",
        "carried messages between two rival families",
        "settled arguments over boundary stones",
        "kept the keys to the town granary",
        "woke workers by tapping on their windows",
        "weighed bread to catch dishonest bakers",
        "sold charms against bad weather",
        "collected tolls at a river crossing",
      ],
      place: ["England", "Scotland", "Holland", "Wales", "Normandy", "Bavaria"],
    },
  },
  thing: {
    templates: ["A {kind} used {for}.", "A {size} {kind} once used {for}.", "The {part} of a {object}, once given its own name."],
    parts: {
      kind: ["wooden paddle", "iron hook", "wicker basket", "brass clip", "clay pot", "leather pouch", "glass float", "linen bag", "bone needle", "copper tray"],
      size: ["small", "long-handled", "shallow", "heavy", "folding", "two-handled"],
      for: [
        "for stirring dye",
        "to carry eels to market",
        "for hanging cured hams",
        "to smooth the seams of sails",
        "for keeping bread warm",
        "to measure out salt",
        "for cracking walnuts",
        "to press flowers flat",
        "for scaring crows from a field",
        "to keep candle wax off a table",
      ],
      part: ["groove", "curved edge", "lowest rung", "loose flap", "hollow underside", "knotted end", "metal rim", "pointed tip"],
      object: ["boot heel", "church pew", "fishing rod", "loaf of bread", "barrel lid", "horse's saddle", "violin bow", "window shutter"],
    },
  },
  abstract: {
    templates: ["The {feeling} {when}.", "A {fondness} for {things}.", "The habit of {habit}."],
    parts: {
      feeling: ["sudden worry", "quiet pleasure", "brief dizziness", "vague guilt", "faint embarrassment", "restless boredom"],
      when: [
        "felt when standing up too quickly",
        "of hearing your name in a crowd",
        "of finding money in an old coat",
        "felt just before a sneeze",
        "of a room after guests leave",
        "of forgetting why you walked in",
        "when a clock stops ticking",
        "of the last day of a holiday",
      ],
      fondness: ["fondness", "strong dislike", "fear", "deep respect", "craving"],
      things: ["very old maps", "the smell of rain", "loud clocks", "crowded staircases", "odd numbers", "unopened letters", "puddles", "string"],
      habit: ["counting stairs while climbing them", "tapping a table to call for silence", "saving the best bite for last", "humming while reading", "reading the last page first", "naming houseplants"],
    },
  },
  verb: {
    templates: ["To {act}.", "To {act}, especially {when}."],
    parts: {
      act: [
        "hide food in one's pockets at a banquet",
        "polish shoes with candle wax",
        "walk sideways along a narrow ledge",
        "haggle over the weight of flour",
        "fold a letter so it cannot be opened unnoticed",
        "hum loudly to drown out bad news",
        "sweep a chimney from the top down",
        "whisper the answer to someone else's question",
        "stamp one's feet to keep warm",
        "pretend to be asleep",
        "pile hay into a tall stack",
        "read aloud to a crowd",
      ],
      when: ["at a wedding", "in winter", "on market day", "after dark", "in front of guests", "while travelling"],
    },
  },
  adjective: {
    templates: ["{trait}.", "{trait}, especially of {subject}."],
    parts: {
      trait: [
        "Shaped like a pear",
        "Smelling faintly of wet wool",
        "Easily startled by bells",
        "Having one eyebrow higher than the other",
        "Covered in tiny bumps, like lemon peel",
        "Fond of sitting near windows",
        "Slightly too long for its purpose",
        "Making a creaking sound when bent",
        "Pale green, like old copper",
        "Unwilling to be hurried",
      ],
      subject: ["a horse", "a voice", "weather", "a person's manner", "bread", "handwriting", "a room"],
    },
  },
  adverb: {
    templates: ["{how}.", "{how}, as if {as}."],
    parts: {
      how: ["In a hurried, stumbling manner", "While facing backwards", "Quietly", "With great reluctance", "Slowly and with much sighing", "Cheerfully but badly", "In short bursts"],
      as: ["afraid of waking a baby", "carrying something hot", "late for church", "being watched", "walking on ice", "startled by a goose"],
    },
  },

  // ---- other categories
  people: {
    templates: ["A {era} {job} who {feat}.", "{Did}, in {year}.", "The first {who} to {first}."],
    parts: {
      era: ["Victorian", "Edwardian", "19th-century", "Depression-era", "Gold Rush", "1920s"],
      job: ["inventor", "lighthouse keeper", "schoolteacher", "circus performer", "chef", "con artist", "explorer", "nurse", "pilot", "dressmaker"],
      feat: [
        "patented a mechanical potato peeler that never worked",
        "kept a diary of every ship that passed for 40 years",
        "mapped every cave in Kentucky by candlelight",
        "sold fake tickets to the Moon",
        "walked from New York to San Francisco on stilts",
        "trained pigeons to deliver medicine",
        "ran a library out of a mule cart",
        "wrote the first cookbook for sailors",
        "won a race across the Alps on a bicycle",
        "built a house entirely from bottles",
      ],
      Did: [
        "Invented an early umbrella for horses",
        "Founded the first travelling dentist service",
        "Designed the folding deckchair",
        "Opened the first tearoom in a railway station",
        "Patented a hat with a built-in fan",
        "Ran a famous school for butlers",
      ],
      year: ["1874", "1889", "1902", "1911", "1926", "1938"],
      who: ["woman", "man", "teenager", "postman", "farmer", "nurse"],
      first: ["swim the length of the Mississippi", "cross the Sahara by bicycle", "fly a kite over Niagara Falls", "climb Ben Nevis in winter", "drive across Australia", "sail alone around Ireland"],
    },
  },
  movies: {
    templates: ["{who} {plot}.", "When {who_lower} {plot}, {then}."],
    parts: {
      who: ["A lonely lighthouse keeper", "A rival baker", "A retired spy", "A struggling magician", "A grumpy postman", "A teenage chess champion", "An elderly widow", "A small-town vet", "A failed opera singer", "An out-of-work clown"],
      who_lower: ["a lonely lighthouse keeper", "a rival baker", "a retired spy", "a struggling magician", "a grumpy postman", "a teenage chess champion", "an elderly widow", "a small-town vet"],
      plot: [
        "inherits a hotel stuck in a different decade",
        "is snowed in during a village contest",
        "finds a map hidden in a library book",
        "befriends a seal that seems to understand everything",
        "gets trapped in a lift with an old enemy",
        "has to win back the family farm in a card game",
        "discovers their tricks have started working for real",
        "starts receiving letters from the future",
      ],
      then: ["the whole town gets involved", "an old secret comes out", "nothing goes to plan", "a long-lost relative turns up", "it comes down to love or money"],
    },
  },
  dates: {
    templates: ["{thing} {happened} in {place}.", "The first {first} opened in {place}."],
    parts: {
      thing: ["A ship carrying rubber boots", "A circus train", "A hot-air balloon", "A runaway wheel of cheese", "A herd of escaped cows", "A giant pumpkin", "A crate of parrots", "A homemade submarine"],
      happened: ["sank", "caused a traffic jam", "won first prize at a fair", "landed in a cathedral square", "delayed a royal wedding", "was declared a public holiday", "stopped all the trams", "made front-page news"],
      place: ["Norway", "Ohio", "Lisbon", "Glasgow", "Melbourne", "Wyoming", "Bordeaux", "Copenhagen", "Ontario", "Naples"],
      first: ["escalator", "drive-in bank", "public aquarium", "vending machine for postcards", "parking meter", "self-service grocery store", "telephone box", "ice rink indoors"],
    },
  },
  laws: {
    templates: ["{act} {when}."],
    parts: {
      act: [
        "wear a hat while dancing",
        "keep more than three cats in a flat",
        "whistle within earshot of a church",
        "sell a goldfish to a child",
        "push a pram without a lantern",
        "carry a ladder through the town centre",
        "name a pet after a politician",
        "hang laundry where it can be seen",
        "sing in the bath",
        "ride a bicycle with no hands",
        "eat ice cream on the pavement",
        "play the bagpipes",
      ],
      when: ["on a Sunday", "after dark", "on market day", "in a public square", "during a full moon", "near a school", "between noon and two", "without a permit"],
    },
  },
};

/** A fake answer for a bot: the same n always gives the same answer. */
export function bluff(key: Exclude<Category, "initials" | "words"> | WordKind, n: number): string {
  const recipe = RECIPES[key];
  let k = Math.abs(Math.floor(n));
  const template = recipe.templates[k % recipe.templates.length];
  k = Math.floor(k / recipe.templates.length);
  // Each slot takes the next "digit" of n, so nearby numbers give different answers.
  return template.replace(/\{(\w+)\}/g, (_, name: string) => {
    const options = recipe.parts[name];
    const pick = options[k % options.length];
    k = Math.floor(k / options.length) + 7;
    return pick;
  });
}

export const BLUFF_KEYS = Object.keys(RECIPES) as (keyof typeof RECIPES)[];
