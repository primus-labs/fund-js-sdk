/**
 * Normalize a social identity to the canonical (idSource, id) key used
 * on-chain, so every code path (fund / approve / onlyFund / claim /
 * getFundRecords / refund / attest) agrees on the same key for the
 * same person.
 *
 * - The platform name is trimmed, its internal whitespace collapsed and
 *   lowercased (" X " -> "x", "Google  Account" -> "google account").
 * - The identifier is trimmed and NFC-normalized, so a copy-pasted
 *   " @alice " or a decomposed unicode spelling keys the same record
 *   as "alice". No supported identifier (X/TikTok handle, Google
 *   account, Xiaohongshu red_id) legitimately carries surrounding
 *   whitespace. Identifier case is preserved: the attestation
 *   template compares it exactly against the account name.
 * - For X, a single leading "@" is stripped from the handle
 *   ("@alice" -> "alice"), matching the attestation template, which
 *   compares against the account's `screen_name` (no "@").
 * - Other platforms keep the identifier otherwise untouched.
 *
 * Throws on a missing/non-string/empty platform or identifier (e.g.
 * "@" alone for X) instead of keying funds to an empty identity that
 * nobody can ever claim.
 *
 * Already-normalized inputs (lowercase platform, no "@") are returned
 * unchanged.
 */
export function normalizeSocialIdentity(
  socialPlatform: string,
  userIdentifier: string
): { socialPlatform: string; userIdentifier: string } {
  if (typeof socialPlatform !== 'string' || typeof userIdentifier !== 'string') {
    throw new Error('socialPlatform and userIdentifier must be strings');
  }
  const normalizedPlatform = socialPlatform
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
  let normalizedIdentifier = userIdentifier.trim().normalize('NFC');
  if (normalizedPlatform === 'x' && normalizedIdentifier.startsWith('@')) {
    normalizedIdentifier = normalizedIdentifier.slice(1).trim();
  }
  if (!normalizedPlatform || !normalizedIdentifier) {
    throw new Error('socialPlatform and userIdentifier must not be empty');
  }
  return {
    socialPlatform: normalizedPlatform,
    userIdentifier: normalizedIdentifier,
  };
}
