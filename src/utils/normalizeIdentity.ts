/**
 * Normalize a social identity to the canonical (idSource, id) key used
 * on-chain, so every code path (fund / approve / onlyFund / claim /
 * getFundRecords / refund / attest) agrees on the same key for the
 * same person.
 *
 * - The platform name is lowercased ("X" -> "x", "TikTok" -> "tiktok").
 * - For X, a single leading "@" is stripped from the handle
 *   ("@alice" -> "alice"), matching the attestation template, which
 *   compares against the account's `screen_name` (no "@").
 * - Other platforms keep the identifier untouched.
 *
 * Already-normalized inputs (lowercase platform, no "@") are returned
 * unchanged.
 */
export function normalizeSocialIdentity(
  socialPlatform: string,
  userIdentifier: string
): { socialPlatform: string; userIdentifier: string } {
  const normalizedPlatform = socialPlatform.toLowerCase();
  const normalizedIdentifier =
    normalizedPlatform === 'x' && userIdentifier.startsWith('@')
      ? userIdentifier.slice(1)
      : userIdentifier;
  return {
    socialPlatform: normalizedPlatform,
    userIdentifier: normalizedIdentifier,
  };
}
