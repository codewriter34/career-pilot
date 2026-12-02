import {
  canonicalUrl,
  isDuplicate,
  isRecentPosting,
  locationMatches,
  plainText,
  searchTerms,
  titleMatches,
} from './discovery-policy';

describe('discovery policy', () => {
  it('reads search terms from a profile and falls back to software engineering', () => {
    expect(searchTerms('Backend engineer', 'TypeScript, NestJS')).toEqual([
      'Backend engineer',
      'TypeScript',
      'NestJS',
    ]);
    expect(searchTerms('', '')).toEqual(['software engineer']);
  });

  it('keeps a remote worldwide role for a Lagos search and drops a US-only role', () => {
    expect(locationMatches('Worldwide', 'remote', ['lagos', 'remote'])).toBe(true);
    expect(locationMatches('Remote', 'remote', ['lagos', 'remote'])).toBe(true);
    expect(locationMatches('Lagos, Nigeria', 'hybrid', ['lagos', 'remote'])).toBe(
      true,
    );
    expect(locationMatches('USA', 'remote', ['lagos', 'remote'])).toBe(false);
    expect(locationMatches('Berlin', 'onsite', ['lagos', 'remote'])).toBe(false);
  });

  it('keeps only work-from-anywhere roles when the search place is Remote', () => {
    expect(locationMatches('Remote', 'remote', ['remote'])).toBe(true);
    expect(locationMatches('Anywhere in the World', 'remote', ['remote'])).toBe(true);
    expect(locationMatches('Fully remote', 'remote', ['remote'])).toBe(true);
    expect(locationMatches('', 'remote', ['remote'])).toBe(true);
    expect(locationMatches('Remote - Brazil', 'remote', ['remote'])).toBe(false);
    expect(locationMatches('USA', 'remote', ['remote'])).toBe(false);
    expect(locationMatches('Europe', 'remote', ['remote'])).toBe(false);
    expect(locationMatches('Berlin', 'onsite', ['remote'])).toBe(false);
  });

  it('matches titles without trusting unrelated tags alone when the term is absent', () => {
    expect(titleMatches('Backend Engineer', ['node'], ['backend'])).toBe(true);
    expect(titleMatches('Account Manager', ['sales'], ['backend engineer'])).toBe(
      false,
    );
    expect(
      titleMatches('Frontend Engineer', ['backend', 'engineer'], ['backend engineer']),
    ).toBe(false);
  });

  it('stores one copy when two sources share a posting', () => {
    const seenUrls = new Set<string>();
    const seenRoles = new Set<string>();
    const first = {
      company: 'Northwind',
      title: 'Backend Engineer',
      url: 'https://example.com/jobs/1?utm=a',
    };
    const sameUrl = {
      company: 'Northwind Labs',
      title: 'Different title',
      url: 'https://www.example.com/jobs/1/',
    };
    const sameRole = {
      company: 'Northwind',
      title: 'Backend Engineer',
      url: 'https://other.example/jobs/9',
    };
    expect(isDuplicate(first, seenUrls, seenRoles)).toBe(false);
    expect(canonicalUrl(sameUrl.url)).toBe(canonicalUrl(first.url));
    expect(isDuplicate(sameUrl, seenUrls, seenRoles)).toBe(true);
    expect(isDuplicate(sameRole, seenUrls, seenRoles)).toBe(true);
  });

  it('removes markup from a posting', () => {
    expect(plainText('<p>Build <strong>APIs</strong>.</p>')).toBe('Build APIs.');
  });

  it('keeps postings from the last two weeks and drops older ones', () => {
    const now = new Date('2026-11-20T12:00:00.000Z');
    expect(isRecentPosting('2026-11-10T12:00:00.000Z', now)).toBe(true);
    expect(isRecentPosting('2026-11-06T12:00:00.000Z', now)).toBe(true);
    expect(isRecentPosting('2026-11-05T11:59:00.000Z', now)).toBe(false);
    expect(isRecentPosting('not-a-date', now)).toBe(false);
  });
});
