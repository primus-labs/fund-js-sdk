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
