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
