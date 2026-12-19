"use client";

const SECRET_KEY = "bb:secret";
const NAME_KEY = "bb:name";

/** Private per-browser secret. The server derives your public player id from it. */
export function getSecret(): string {
  let secret = localStorage.getItem(SECRET_KEY);
  if (!secret) {
    secret = crypto.randomUUID();
    localStorage.setItem(SECRET_KEY, secret);
  }
  return secret;
}

export function getSavedName(): string {
  return typeof localStorage === "undefined" ? "" : (localStorage.getItem(NAME_KEY) ?? "");
}

export function saveName(name: string) {
  localStorage.setItem(NAME_KEY, name.trim());
}

const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // no I or O: they read like 1 and 0

export function newRoomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return Array.from(bytes, (b) => CODE_LETTERS[b % CODE_LETTERS.length]).join("");
}

export function normalizeCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4);
}

export const isValidCode = (code: string) => /^[A-Z]{4}$/.test(code);

/** Where the game server (Cloudflare Worker) runs. Set NEXT_PUBLIC_PARTYKIT_HOST in production. */
export const PARTYKIT_HOST = process.env.NEXT_PUBLIC_PARTYKIT_HOST || "localhost:1999";

export function roomHttpUrl(code: string): string {
  const local = /^(localhost|127\.0\.0\.1|0\.0\.0\.0)(:|$)/.test(PARTYKIT_HOST);
  return `${local ? "http" : "https"}://${PARTYKIT_HOST}/parties/main/${code}`;
}
