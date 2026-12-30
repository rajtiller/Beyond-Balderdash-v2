import { describe, expect, it } from "vitest";
import { isValidCode, normalizeCode, parseRoomCode } from "./identity";

describe("room codes", () => {
  it("normalizes typed codes with lower case and spaces", () => {
    expect(normalizeCode(" a b c ")).toBe("ABC");
    expect(normalizeCode("ab1c2")).toBe("ABC");
    expect(normalizeCode("abcd")).toBe("ABC");
  });

  it("parses room URL codes without silently truncating invalid ones", () => {
    expect(isValidCode(parseRoomCode("UKP"))).toBe(true);
    expect(parseRoomCode("ukp")).toBe("UKP");
    expect(parseRoomCode("u%20k%20p")).toBe("UKP");
    expect(isValidCode(parseRoomCode("abcd"))).toBe(false);
    expect(isValidCode(parseRoomCode("hello"))).toBe(false);
    expect(isValidCode(parseRoomCode("ab1"))).toBe(false);
    expect(isValidCode(parseRoomCode("12"))).toBe(false);
    expect(isValidCode(parseRoomCode("%ZZ"))).toBe(false);
  });
});
