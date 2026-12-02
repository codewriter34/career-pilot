export type Workplace = 'remote' | 'hybrid' | 'onsite';

export type SourceQuery = {
  terms: string[];
  locations: string[];
};

export type RawJob = {
  sourceKey: string;
  sourceName: string;
  externalId: string;
  company: string;
  title: string;
  location: string;
  workplace: Workplace;
  url: string;
  description: string;
  discoveredAt: string;
};

const PLACE_WORDS = new Set([
  'remote',
  'hybrid',
  'on-site',
  'onsite',
  'on site',
  'worldwide',
  'anywhere',
  'global',
]);

const OPEN_WORDS = new Set([
  'remote',
  'worldwide',
  'anywhere',
  'global',
  'world',
  'international',
  'fully',
  'full',
  'job',
  'jobs',
  'work',
  'working',
  'from',
  'the',
  'and',
  'or',
  'a',
  'in',
  'to',
]);

export function searchTerms(titles: string, keywords: string) {
  const terms = `${titles}\n${keywords}`
    .split(/[,/|\n]+/)
    .map((term) => term.trim())
    .filter((term) => term.length > 2);
  return terms.length > 0 ? terms : ['software engineer'];
}

export function locationTokens(locations: string) {
  return locations
    .split(/[,/|\n]+/)
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);
}

export function plainText(value: string) {
  return value
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+([.,;:!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export function titleMatches(title: string, _tags: string[], terms: string[]) {
  const haystack = title.toLowerCase();
  return terms.some((term) => {
    const words = term
      .toLowerCase()
      .split(/\s+/)
      .filter((word) => word.length > 2);
    if (words.length === 0) return false;
    return words.every((word) => haystack.includes(word));
  });
}

export const MAX_JOB_AGE_DAYS = 14;

export function freshSince(now = new Date()) {
  return new Date(now.getTime() - MAX_JOB_AGE_DAYS * 24 * 60 * 60 * 1000);
}

export function isRecentPosting(value: string, now = new Date()) {
  const posted = new Date(value);
  if (Number.isNaN(posted.getTime())) return false;
  return posted.getTime() >= freshSince(now).getTime();
}

export function openToAnywhere(location: string) {
  const words = location
    .toLowerCase()
    .replace(/[^a-z]+/g, ' ')
    .split(' ')
    .filter(Boolean);
  return words.every((word) => OPEN_WORDS.has(word));
}

export function searchLocationTokens(locations: string, workplace: string) {
  const tokens = locationTokens(locations);
  const named = tokens.filter((token) => !PLACE_WORDS.has(token));
  const asksForAnywhere =
    workplace.trim().toLowerCase() === 'remote' ||
    tokens.some((token) => /remote|anywhere|worldwide|global/.test(token));
  if (asksForAnywhere && named.length === 0 && !tokens.some((token) => token.includes('remote'))) {
    return [...tokens, 'remote'];
  }
  return tokens;
}

export function locationMatches(
  location: string,
  workplace: Workplace,
  tokens: string[],
) {
  if (tokens.length === 0) return true;
  const places = tokens.filter((token) => !PLACE_WORDS.has(token));
  const wantsAnywhere = tokens.some((token) => /remote|anywhere|worldwide|global/.test(token));
  if (places.some((place) => location.toLowerCase().includes(place))) return true;
  if (!wantsAnywhere) return places.length === 0;
  return workplace === 'remote' && openToAnywhere(location);
}

export function canonicalUrl(url: string) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');
    const path = parsed.pathname.replace(/\/$/, '');
    return `${host}${path}`.toLowerCase();
  } catch {
    return url.trim().toLowerCase();
  }
}

export function looseFingerprint(company: string, title: string) {
  const normalize = (value: string) =>
    value
      .toLowerCase()
      .replace(/&/g, ' and ')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  return `${normalize(company)}|${normalize(title)}`;
}

export function isDuplicate(
  job: { company: string; title: string; url: string },
  seenUrls: Set<string>,
  seenRoles: Set<string>,
) {
  const url = canonicalUrl(job.url);
  const role = looseFingerprint(job.company, job.title);
  if (seenUrls.has(url) || seenRoles.has(role)) return true;
  seenUrls.add(url);
  seenRoles.add(role);
  return false;
}
