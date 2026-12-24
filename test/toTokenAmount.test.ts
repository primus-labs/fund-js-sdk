import { toTokenAmount } from "../src/classes/solana/tokenAmount";

describe("toTokenAmount", () => {
  it("converts valid amounts exactly as before", () => {
    expect(toTokenAmount("1.5", 6).toString()).toBe("1500000");
    expect(toTokenAmount("1", 9).toString()).toBe("1000000000");
    expect(toTokenAmount("0.000001", 6).toString()).toBe("1");
    expect(toTokenAmount("0", 6).toString()).toBe("0");
    expect(toTokenAmount(2.25, 2).toString()).toBe("225");
    expect(toTokenAmount("10.500", 2).toString()).toBe("1050");
  });

  it("throws instead of silently truncating excess precision", () => {
    expect(() => toTokenAmount("0.0000009", 6)).toThrow();
    expect(() => toTokenAmount("1.999", 2)).toThrow();
  });

  it("throws when decimals is unknown instead of sending a wrong amount", () => {
    expect(() => toTokenAmount("1.5", undefined as any)).toThrow();
    expect(() => toTokenAmount("1.5", NaN)).toThrow();
    expect(() => toTokenAmount("1.5", -1)).toThrow();
    expect(() => toTokenAmount("1.5", 2.5)).toThrow();
  });

  it("throws on negative, empty and malformed amounts", () => {
    expect(() => toTokenAmount("-1.5", 6)).toThrow();
    expect(() => toTokenAmount("", 6)).toThrow();
    expect(() => toTokenAmount("1.2.3", 6)).toThrow();
    expect(() => toTokenAmount("abc", 6)).toThrow();
    expect(() => toTokenAmount("1e-7", 9)).toThrow();
  });
});

describe("toTokenAmount edge cases", () => {
  it("accepts the same spellings ethers parseUnits accepts", () => {
    expect(toTokenAmount(".5", 6).toString()).toBe("500000");
    expect(toTokenAmount("5.", 6).toString()).toBe("5000000");
    expect(toTokenAmount(" 1.5 ", 6).toString()).toBe("1500000");
    expect(toTokenAmount("000.500", 3).toString()).toBe("500");
    expect(toTokenAmount("0.000", 0).toString()).toBe("0");
    expect(toTokenAmount("5.", 0).toString()).toBe("5");
  });

  it("rejects exponent/signed/grouped spellings like parseUnits", () => {
    expect(() => toTokenAmount("1e3", 6)).toThrow();
    expect(() => toTokenAmount("+5", 6)).toThrow();
    expect(() => toTokenAmount("1,000", 6)).toThrow();
    expect(() => toTokenAmount("0x10", 6)).toThrow();
    expect(() => toTokenAmount(1e-7, 9)).toThrow();
    expect(() => toTokenAmount(1e21, 9)).toThrow();
  });

  it("rejects non-number/string amounts instead of coercing them", () => {
    expect(() => toTokenAmount(null as any, 6)).toThrow();
    expect(() => toTokenAmount(undefined as any, 6)).toThrow();
    expect(() => toTokenAmount(true as any, 6)).toThrow();
    expect(() => toTokenAmount(["1.5"] as any, 6)).toThrow();
    expect(() => toTokenAmount(NaN, 6)).toThrow();
    expect(() => toTokenAmount(Infinity, 6)).toThrow();
  });

  it("bounds decimals to the u8 mint-decimals range", () => {
    // 255 decimals is representable for a sufficiently small amount...
    expect(toTokenAmount("0." + "0".repeat(254) + "1", 255).toString()).toBe("1");
    // ...but anything above the u8 range is invalid, and must throw
    // immediately instead of padding out an enormous digit string.
    expect(() => toTokenAmount("1", 256)).toThrow();
    expect(() => toTokenAmount("1", 1000000)).toThrow();
    expect(() => toTokenAmount("1.5", "6" as any)).toThrow();
  });

  it("rejects raw amounts above u64 (the program amount type)", () => {
    expect(toTokenAmount("18446744073709551615", 0).toString()).toBe(
      "18446744073709551615"
    );
    expect(toTokenAmount("18.446744073709551615", 18).toString()).toBe(
      "18446744073709551615"
    );
    expect(() => toTokenAmount("18446744073709551616", 0)).toThrow();
    expect(() => toTokenAmount("19", 18)).toThrow();
    expect(() => toTokenAmount("1", 255)).toThrow();
    expect(() => toTokenAmount("9".repeat(100000), 6)).toThrow();
  });
});
