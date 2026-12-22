"use client";

import { storageGet, storageSet } from "@/components/identity";

/**
 * Tiny synthesized sound effects: no audio files to load. Browsers only allow
 * audio after a user gesture, so the context is created on the first tap.
 */

const MUTE_KEY = "bb:muted";
let ctx: AudioContext | null = null;
let muted = false;
const listeners = new Set<(muted: boolean) => void>();

if (typeof window !== "undefined") {
  muted = storageGet(MUTE_KEY) === "1";
  const unlock = () => {
    try {
      ctx ??= new AudioContext();
      void ctx.resume();
    } catch {
      // No Web Audio: stay silent.
    }
  };
  window.addEventListener("pointerdown", unlock, { capture: true });
  window.addEventListener("keydown", unlock, { capture: true });
}

export function isMuted() {
  return muted;
}

export function setMuted(value: boolean) {
  muted = value;
  storageSet(MUTE_KEY, value ? "1" : "0");
  listeners.forEach((l) => l(value));
}

export function onMutedChange(listener: (muted: boolean) => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function tone(freq: number, { at = 0, dur = 0.12, type = "sine" as OscillatorType, gain = 0.07, slideTo = 0 } = {}) {
  if (muted || !ctx || ctx.state !== "running") return;
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  /** A new round begins. */
  roundStart() {
    [523, 659, 784].forEach((f, i) => tone(f, { at: i * 0.09, dur: 0.18, type: "triangle" }));
  },
  /** Voting opens: cards are dealt. */
  deal() {
    for (let i = 0; i < 4; i++) tone(1400 - i * 120, { at: i * 0.05, dur: 0.05, type: "square", gain: 0.02 });
  },
  /** Your definition or vote is in. */
  submit() {
    tone(660, { dur: 0.08, type: "triangle" });
    tone(990, { at: 0.07, dur: 0.12, type: "triangle" });
  },
  /** Last seconds of a phase. */
  tick() {
    tone(1200, { dur: 0.04, type: "square", gain: 0.025 });
  },
  /** A fake definition is turned over. */
  flip() {
    tone(320, { dur: 0.14, type: "triangle", slideTo: 520 });
  },
  /** The real definition is revealed. */
  real() {
    [523, 659, 784, 1047].forEach((f) => tone(f, { dur: 0.6, type: "sine", gain: 0.05 }));
  },
  /** You scored. */
  points() {
    [880, 1175, 1568].forEach((f, i) => tone(f, { at: i * 0.07, dur: 0.1, type: "triangle", gain: 0.05 }));
  },
  /** Game over. */
  fanfare() {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, { at: i * 0.12, dur: 0.22, type: "triangle" }));
  },
};

export function buzz(ms = 35) {
  if (!muted && typeof navigator !== "undefined") navigator.vibrate?.(ms);
}
