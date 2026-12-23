import BN from "bn.js";

/**
 * Convert a human-readable token amount to its raw on-chain integer amount.
 *
 * Throws instead of silently producing a wrong amount when the input cannot
 * be represented exactly: unknown/invalid `decimals`, excess precision
 * (e.g. "0.0000009" at 6 decimals), or a negative/empty/malformed amount.
 * This mirrors ethers' parseUnits behavior on the EVM path.
 */
export const toTokenAmount = (amount: number | string, decimals: number) => {
  if (!Number.isInteger(decimals) || decimals < 0) {
    throw new Error(`Invalid token decimals: ${decimals}`);
  }

  const amountStr = String(amount).trim();
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(amountStr)) {
    throw new Error(`Invalid token amount: ${amount}`);
  }

  const [integerPart, fractionalPart = ""] = amountStr.split(".");
  // Trailing zeros carry no value, so they don't count as excess precision.
  const significantFraction = fractionalPart.replace(/0+$/, "");
  if (significantFraction.length > decimals) {
    throw new Error(
      `Amount ${amount} has more than ${decimals} decimal places`
    );
  }

  const fractionalPadded = fractionalPart.padEnd(decimals, "0").slice(0, decimals);
  const raw = integerPart + fractionalPadded;

  const cleaned = raw.replace(/^0+/, "") || "0";

  return new BN(cleaned);
};
