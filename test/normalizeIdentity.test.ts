import { normalizeSocialIdentity } from '../src/utils/normalizeIdentity';

describe('normalizeSocialIdentity', () => {
  it.each([
    // X: platform casing and leading @ must not change the key
    ['x', 'alice', 'x', 'alice'],
    ['x', '@alice', 'x', 'alice'],
    ['X', 'alice', 'x', 'alice'],
    ['X', '@alice', 'x', 'alice'],
    // Other platforms: platform lowercased, identifier untouched
    ['tiktok', '@alice', 'tiktok', '@alice'],
    ['TikTok', '@alice', 'tiktok', '@alice'],
    ['TikTok', 'alice', 'tiktok', 'alice'],
    ['google account', 'alice@example.com', 'google account', 'alice@example.com'],
    ['Google Account', 'alice@example.com', 'google account', 'alice@example.com'],
    ['xiaohongshu', 'alice', 'xiaohongshu', 'alice'],
  ])('normalizeSocialIdentity(%s, %s) -> (%s, %s)', (platform, identifier, expectedPlatform, expectedIdentifier) => {
    expect(normalizeSocialIdentity(platform, identifier)).toEqual({
      socialPlatform: expectedPlatform,
      userIdentifier: expectedIdentifier,
    });
  });

  it('gives the same key for every spelling of the same X identity', () => {
    const keys = [
      normalizeSocialIdentity('x', 'alice'),
      normalizeSocialIdentity('x', '@alice'),
      normalizeSocialIdentity('X', 'alice'),
      normalizeSocialIdentity('X', '@alice'),
    ];
    for (const key of keys) {
      expect(key).toEqual({ socialPlatform: 'x', userIdentifier: 'alice' });
    }
  });

  it('only strips a single leading @', () => {
    expect(normalizeSocialIdentity('x', '@@alice')).toEqual({
      socialPlatform: 'x',
      userIdentifier: '@alice',
    });
  });
});

describe('normalizeSocialIdentity edge cases', () => {
  it.each([
    // Copy-pasted surrounding whitespace must not change the key, on any platform
    [' X ', ' @alice ', 'x', 'alice'],
    ['x', '@ alice', 'x', 'alice'],
    ['TikTok', ' @alice ', 'tiktok', '@alice'],
    [' Google  Account ', ' alice@example.com ', 'google account', 'alice@example.com'],
    ['google\taccount', 'alice@example.com', 'google account', 'alice@example.com'],
    // Identifier case is preserved (attestation compares it exactly)
    ['X', '@Alice', 'x', 'Alice'],
  ])('normalizeSocialIdentity(%j, %j) -> (%s, %s)', (platform, identifier, expectedPlatform, expectedIdentifier) => {
    expect(normalizeSocialIdentity(platform, identifier)).toEqual({
      socialPlatform: expectedPlatform,
      userIdentifier: expectedIdentifier,
    });
  });

  it('NFC-normalizes the identifier so decomposed spellings key the same record', () => {
    // 'e' + combining acute accent vs precomposed 'é'
    expect(normalizeSocialIdentity('xiaohongshu', 'cafe\u0301').userIdentifier).toBe('caf\u00e9');
  });

  it.each([
    ['x', '@'],
    ['x', ''],
    ['x', '   '],
    ['', 'alice'],
    ['   ', 'alice'],
    [null, 'alice'],
    [undefined, 'alice'],
    ['x', null],
    ['x', undefined],
    ['x', 123],
    [123, 'alice'],
  ])('throws instead of keying funds to an empty/invalid identity: (%j, %j)', (platform, identifier) => {
    expect(() => normalizeSocialIdentity(platform as any, identifier as any)).toThrow();
  });
});
