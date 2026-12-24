import BN from "bn.js";

// SPL mint decimals is a u8, and the red-packet program's amount is a u64
// (see redPacketIdl.json), so a raw amount above u64 max can never be
// transferred; reject it here with a clear error instead of letting it
// fail later inside Anchor's u64 serialization.
const MAX_DECIMALS = 255;
const U64_MAX = new BN("18446744073709551615");

/**
 * Convert a human-readable token amount to its raw on-chain integer amount.
 *
 * Throws instead of silently producing a wrong amount when the input cannot
 * be represented exactly: unknown/invalid `decimals`, excess precision
 * (e.g. "0.0000009" at 6 decimals), a negative/empty/malformed amount, or
 * a raw amount exceeding u64. Like ethers' parseUnits on the EVM path,
 * exponent ("1e3") and signed ("+5") spellings are rejected, while ".5"
 * and "5." are accepted.
 */
export const toTokenAmount = (amount: number | string, decimals: number) => {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > MAX_DECIMALS) {
    throw new Error(`Invalid token decimals: ${decimals}`);
  }
  if (typeof amount !== "number" && typeof amount !== "string") {
    throw new Error(`Invalid token amount: ${amount}`);
  }

  const amountStr = String(amount).trim();
  // Keep error messages bounded even for an absurdly long amount string.
  const amountForError =
    amountStr.length > 64 ? `${amountStr.slice(0, 64)}...` : amountStr;
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(amountStr)) {
    throw new Error(`Invalid token amount: ${amountForError}`);
  }

  const [integerPart, fractionalPart = ""] = amountStr.split(".");
  // Trailing zeros carry no value, so they don't count as excess precision.
  const significantFraction = fractionalPart.replace(/0+$/, "");
  if (significantFraction.length > decimals) {
    throw new Error(
      `Amount ${amountForError} has more than ${decimals} decimal places`
    );
  }

  const fractionalPadded = fractionalPart.padEnd(decimals, "0").slice(0, decimals);
  const raw = integerPart + fractionalPadded;

  const cleaned = raw.replace(/^0+/, "") || "0";
  // Length-check before BN construction so a huge digit string (or a huge
  // decimals value padding it out) cannot make BN parse an enormous number.
  if (cleaned.length > U64_MAX.toString().length) {
    throw new Error(`Amount ${amountForError} exceeds the maximum u64 token amount`);
  }
  const rawAmount = new BN(cleaned);
  if (rawAmount.gt(U64_MAX)) {
    throw new Error(`Amount ${amountForError} exceeds the maximum u64 token amount`);
  }

  return rawAmount;
};
