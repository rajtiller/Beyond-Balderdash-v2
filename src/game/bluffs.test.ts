import { describe, expect, it } from "vitest";
import { bluff, BLUFF_KEYS } from "./bluffs";

describe("bot bluffs", () => {
  it("give many different, complete answers in every category", () => {
    for (const k of BLUFF_KEYS) {
      const seen = new Set<string>();
      for (let n = 0; n < 2000; n++) {
        const text = bluff(k, n * 7919 + 13);
        expect(text, k).not.toMatch(/[{}]/);
        expect(text.length, k).toBeLessThan(160);
        seen.add(text);
      }
      expect(seen.size, k).toBeGreaterThan(40);
      if (process.env.SHOW) console.log(k, seen.size, "|", [...seen].slice(0, 3).join(" | "));
    }
  });
});
