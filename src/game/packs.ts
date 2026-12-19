import { MAX_DEFINITION_LENGTH, type WordEntry } from "./types";

export const MAX_PACK_WORDS = 300;
export const MAX_PACK_CHARS = 30_000;
export const MAX_WORD_LENGTH = 40;

export interface ParsedPack {
  words: WordEntry[];
  errors: string[];
}

// "word: definition", "word - definition", "word — definition", "word = definition" or tab-separated.
const SEPARATOR = /\s*(?:\t|:|=|\s[-–—]\s)\s*/;

/**
 * Parses a house word pack, one "word: definition" per line. Blank lines
 * and lines starting with # are ignored.
 */
export function parsePack(text: string): ParsedPack {
  const errors: string[] = [];
  const words: WordEntry[] = [];
  if (text.length > MAX_PACK_CHARS) return { words, errors: [`The pack is too long (over ${MAX_PACK_CHARS.toLocaleString("en-US")} characters).`] };

  const seen = new Set<string>();
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith("#")) return;
    const n = i + 1;
    const match = SEPARATOR.exec(line);
    if (!match || match.index === 0) {
      errors.push(`Line ${n}: write it as "word: definition".`);
      return;
    }
    const word = line.slice(0, match.index).replace(/\s+/g, " ").trim();
    const definition = line.slice(match.index + match[0].length).replace(/\s+/g, " ").trim();
    if (!definition) return void errors.push(`Line ${n}: "${word}" has no definition.`);
    if (word.length > MAX_WORD_LENGTH) return void errors.push(`Line ${n}: the word is over ${MAX_WORD_LENGTH} characters.`);
    if (definition.length > MAX_DEFINITION_LENGTH) {
      return void errors.push(`Line ${n}: keep the definition under ${MAX_DEFINITION_LENGTH} characters, like the players' fakes.`);
    }
    const key = word.toLowerCase();
    if (seen.has(key)) return void errors.push(`Line ${n}: "${word}" is already in the pack.`);
    seen.add(key);
    words.push({ id: `house:${key}`, word, definition, kind: null, category: "house" });
  });

  if (words.length > MAX_PACK_WORDS) errors.push(`A pack can hold up to ${MAX_PACK_WORDS} words.`);
  return { words, errors };
}

/** For comparing definitions: case, punctuation and spacing don't count. */
export function normalizeDefinition(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}
