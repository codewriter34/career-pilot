import { countryNames, type ExtractedRequirements } from './requirements';

export type MatchProfile = {
  location: string;
  headline: string;
  workAuthorization: string;
  locationConstraints: string;
  skills: string[];
  experience: { title: string; dates: string }[];
};

export type MatchSearch = {
  titles: string;
  keywords: string;
  locations: string;
  workplace: string;
  employmentType: string;
  seniority: string;
  salary: string;
  excluded: string;
};

export type MatchJob = {
  title: string;
  location: string;
  workplace: string;
  description: string;
};

export type MatchResult = {
  score: number;
  band: 'strong' | 'partial' | 'poor';
  eligibility: 'eligible' | 'ineligible' | 'uncertain';
  summary: string;
  matchedSkills: string[];
  missingSkills: string[];
  locationNote: string;
  remoteNote: string;
  authorizationNote: string;
  recommendation: 'apply' | 'review' | 'skip';
  recommendationReason: string;
};

const WEIGHTS = {
  skills: 0.35,
  experience: 0.25,
  location: 0.2,
  role: 0.1,
  preferences: 0.1,
} as const;

const STOP = new Set([
  'and',
  'the',
  'with',
  'for',
  'from',
  'role',
  'remote',
  'hybrid',
  'onsite',
  'job',
]);

const SENIOR = /\b(senior|staff|principal|lead)\b/i;

export function scoreJob(
  profile: MatchProfile,
  searches: MatchSearch[],
  job: MatchJob,
  requirements: ExtractedRequirements,
  now = new Date(),
): MatchResult {
  const skills = scoreSkills(profile.skills, requirements.skills);
  const experience = scoreExperience(profile, job, requirements, now);
  const place = scoreLocation(profile, job);
  const role = scoreRole(profile, searches, job.title);
  const preferences = scorePreferences(searches, job);
  const points = allocate([
    ['Skills', WEIGHTS.skills, skills.factor],
    ['Experience', WEIGHTS.experience, experience.factor],
    ['Location', WEIGHTS.location, place.factor],
    ['Role', WEIGHTS.role, role.factor],
    ['Preferences', WEIGHTS.preferences, preferences.factor],
  ]);
  const eligibility = decideEligibility(profile, searches, job, requirements);
  const band = points.total >= 75 ? 'strong' : points.total >= 45 ? 'partial' : 'poor';
  const breakdown = `${points.lines.join('. ')}. ${skills.note} ${experience.note} ${place.note} ${role.note} ${preferences.note}`;
  const recommendation = recommend(eligibility.level, points.total);
  return {
    score: points.total,
    band,
    eligibility: eligibility.level,
    summary:
      eligibility.level === 'eligible'
        ? breakdown
        : `${eligibility.level === 'ineligible' ? 'Ineligible.' : 'Eligibility is uncertain.'} ${breakdown}`,
    matchedSkills: skills.matched,
    missingSkills: skills.missing,
    locationNote: place.note,
    remoteNote: place.remoteNote,
    authorizationNote: eligibility.authorizationNote,
    recommendation,
    recommendationReason: reason(eligibility, points.total, recommendation),
  };
}

function scoreSkills(profileSkills: string[], required: string[]) {
  if (required.length === 0) {
    return {
      factor: 0.4,
      matched: [] as string[],
      missing: [] as string[],
      note: 'The posting did not name skills that could be compared.',
    };
  }
  const matched = required.filter((skill) => profileHas(profileSkills, skill));
  const missing = required.filter((skill) => !profileHas(profileSkills, skill));
  return {
    factor: matched.length / required.length,
    matched,
    missing: missing.slice(0, 8),
    note: `${matched.length} of ${required.length} skills named in the posting are on your profile.`,
  };
}

function profileHas(skills: string[], required: string) {
  const wanted = skillKey(required);
  return skills.some((skill) => skillKey(skill).includes(wanted));
}

function skillKey(value: string) {
  return value.toLowerCase().replace(/\.js\b/g, 'js').replace(/[^a-z0-9+#]+/g, '');
}

function scoreExperience(
  profile: MatchProfile,
  job: MatchJob,
  requirements: ExtractedRequirements,
  now: Date,
) {
  const read = experienceYears(profile.experience, now);
  let factor = 0;
  let note = 'No roles are saved on your profile.';
  if (profile.experience.length > 0 && requirements.years !== null && read.years !== null) {
    factor = Math.min(1, read.years / requirements.years);
    note = `${read.years} years can be read from your dates. The posting asks for ${requirements.years}.`;
  } else if (profile.experience.length > 0 && requirements.years !== null) {
    factor = 0.5;
    note = `The posting asks for ${requirements.years} years. Your saved dates could not be read, so that number was not invented.`;
  } else if (profile.experience.length > 0) {
    factor = titleOverlap(job.title, profile.experience.map((item) => item.title).join(' '));
    note = 'The posting did not ask for a number of years. The score uses the overlap with your role titles.';
  }
  if (SENIOR.test(job.title) && !profile.experience.some((item) => SENIOR.test(item.title)) && !SENIOR.test(profile.headline)) {
    factor *= 0.7;
    note = `${note} The title asks for a senior level that your saved titles do not show.`;
  }
  if (read.unreadable > 0 && profile.experience.length > 0) {
    note = `${note} ${read.unreadable} saved role${read.unreadable === 1 ? '' : 's'} had no readable dates.`;
  }
  return { factor: clamp(factor), note: note.trim() };
}

function scoreLocation(profile: MatchProfile, job: MatchJob) {
  const remote = job.workplace === 'remote' || /^\s*remote\b/i.test(job.location);
  const openRemote = bareRemote(job.location);
  const matches =
    (profile.location.trim() && placeOverlaps(profile.location, job.location)) ||
    (profile.locationConstraints.trim() && placeOverlaps(profile.locationConstraints, job.location));
  const forbidsRemote = /\b(no remote|onsite only|on-site only)\b/i.test(profile.locationConstraints);
  const remoteOnly = /\b(remote only|only remote)\b/i.test(profile.locationConstraints);
  let factor = 0.4;
  let note = 'Your location is blank, so this place cannot be confirmed from your profile.';
  if (remote && openRemote && !forbidsRemote) {
    factor = 1;
    note = 'The role is remote without a country limit, and your profile does not rule remote work out.';
  } else if (remote && matches && !forbidsRemote) {
    factor = 1;
    note = `The role is remote and its location matches a place on your profile.`;
  } else if (remote && !forbidsRemote && job.location.trim()) {
    factor = profile.location.trim() ? 0.35 : 0.4;
    note = profile.location.trim()
      ? `The source calls this role remote, but it is limited to ${job.location}, which does not match ${profile.location}.`
      : `The source calls this role remote, but it is limited to ${job.location}, and your location is blank.`;
  } else if (remote && forbidsRemote) {
    factor = 0;
    note = 'The role is remote, and your location limits rule remote work out.';
  } else if (remoteOnly) {
    factor = 0;
    note = 'Your location limits say remote only, and this role is not remote.';
  } else if (profile.location.trim() && placeOverlaps(profile.location, job.location)) {
    factor = 1;
    note = `The posting location matches ${profile.location}.`;
  } else if (profile.location.trim()) {
    factor = 0.25;
    note = `The posting is in ${job.location || 'an unnamed place'}, which does not match ${profile.location}.`;
  }
  if (!remote && !remoteOnly && profile.locationConstraints.trim() && placeOverlaps(profile.locationConstraints, job.location)) {
    factor = 1;
    note = 'The posting location matches a place named in your location limits.';
  }
  const remoteNote = remote
    ? 'The source listed this role as remote.'
    : job.workplace === 'hybrid'
      ? 'The source listed this role as hybrid.'
      : 'The source did not list this role as remote.';
  return { factor, note, remoteNote };
}

function scoreRole(profile: MatchProfile, searches: MatchSearch[], title: string) {
  const haystack = [profile.headline, ...profile.experience.map((item) => item.title), ...searches.map((item) => item.titles)]
    .join(' ');
  const factor = titleOverlap(title, haystack);
  const note =
    haystack.trim().length === 0
      ? 'No headline or role titles are saved to compare with this title.'
      : factor >= 0.99
        ? 'The title overlaps your saved role titles.'
        : factor > 0
          ? 'The title partly overlaps your saved role titles.'
          : 'The title does not overlap your saved role titles.';
  return { factor, note };
}

function scorePreferences(searches: MatchSearch[], job: MatchJob) {
  if (searches.length === 0) {
    return { factor: 1, note: 'No search profile preferences were set.' };
  }
  const checks: number[] = [];
  const notes: string[] = [];
  const workplace = searches.map((item) => item.workplace.trim()).filter(Boolean);
  if (workplace.length > 0) {
    const ok = workplace.some((value) => value.toLowerCase().includes(job.workplace));
    checks.push(ok ? 1 : 0.2);
    if (!ok) notes.push(`Your search asks for ${workplace.join(' or ')}, and this role is ${job.workplace}.`);
  }
  const employment = searches.map((item) => item.employmentType.trim()).filter(Boolean);
  if (employment.length > 0) {
    const text = `${job.title} ${job.description}`.toLowerCase();
    const ok = employment.some((value) => text.includes(value.toLowerCase()));
    checks.push(ok ? 1 : 0.5);
    if (!ok) notes.push('The posting does not mention your employment-type preference.');
  }
  const seniority = searches.map((item) => item.seniority.trim()).filter(Boolean);
  if (seniority.length > 0) {
    const text = `${job.title} ${job.description}`.toLowerCase();
    const ok = seniority.some((value) => text.includes(value.toLowerCase()));
    checks.push(ok ? 1 : 0.5);
    if (!ok) notes.push('The posting does not mention your seniority preference.');
  }
  const excluded = excludedTerms(searches);
  const hit = excluded.find((term) => `${job.title} ${job.description}`.toLowerCase().includes(term));
  if (hit) {
    checks.push(0);
    notes.push(`The posting contains “${hit}”, which an enabled search profile excludes.`);
  }
  if (checks.length === 0) {
    return { factor: 1, note: 'No extra search preferences were set.' };
  }
  const factor = checks.reduce((sum, value) => sum + value, 0) / checks.length;
  return {
    factor,
    note: notes.length > 0 ? notes.join(' ') : 'The role fits the preferences on your search profiles.',
  };
}

function decideEligibility(
  profile: MatchProfile,
  searches: MatchSearch[],
  job: MatchJob,
  requirements: ExtractedRequirements,
) {
  const reasons: { level: 'ineligible' | 'uncertain'; text: string }[] = [];
  const excluded = excludedTerms(searches).find((term) =>
    `${job.title} ${job.description}`.toLowerCase().includes(term),
  );
  if (excluded) {
    reasons.push({
      level: 'ineligible',
      text: `An enabled search profile excludes “${excluded}”, and the posting contains it.`,
    });
  }
  const remoteOnly = /\b(remote only|only remote)\b/i.test(profile.locationConstraints);
  const onsite = job.workplace === 'onsite' && !/^\s*remote\b/i.test(job.location);
  if (remoteOnly && onsite) {
    reasons.push({
      level: 'ineligible',
      text: 'Your location limits say remote only, and this role is on-site.',
    });
  }
  const needsSponsorship = /\b(need|needs|require|requires|required)\b[\s\S]{0,40}\bsponsorship\b|\bsponsorship\b[\s\S]{0,40}\b(needed|required)\b/i.test(
    profile.workAuthorization,
  );
  if (requirements.sponsorship === 'blocked' && needsSponsorship) {
    reasons.push({
      level: 'ineligible',
      text: 'The posting says it will not sponsor a visa, and your profile says you need sponsorship.',
    });
  }
  const profileCountries = countryNames(profile.workAuthorization);
  const requiredCountries = requirements.workCountries;
  if (
    requiredCountries.length > 0 &&
    profileCountries.length > 0 &&
    !requiredCountries.some((country) => profileCountries.includes(country))
  ) {
    reasons.push({
      level: 'ineligible',
      text: `The posting limits work to ${requiredCountries.join(' or ')}, which your work authorization does not name.`,
    });
  } else if (requiredCountries.length > 0 && profile.workAuthorization.trim() && profileCountries.length === 0) {
    reasons.push({
      level: 'uncertain',
      text: `The posting limits work to ${requiredCountries.join(' or ')}, and your work authorization does not name a country.`,
    });
  } else if (requirements.sponsorship === 'blocked' && !profile.workAuthorization.trim()) {
    reasons.push({
      level: 'uncertain',
      text: 'The posting limits who can work there, and work authorization is blank.',
    });
  }
  const alreadyExplainsAuthorization = reasons.some((reason) =>
    /authorization|sponsor|citizen|work to/i.test(reason.text),
  );
  if (!profile.workAuthorization.trim() && !reasons.some((reason) => reason.level === 'ineligible') && !alreadyExplainsAuthorization) {
    reasons.push({
      level: 'uncertain',
      text: 'Work authorization is blank, so eligibility is not confirmed.',
    });
  }
  if (
    (job.workplace === 'remote' || /^\s*remote\b/i.test(job.location)) &&
    !bareRemote(job.location) &&
    profile.location.trim() &&
    !placeOverlaps(profile.location, job.location) &&
    !placeOverlaps(profile.locationConstraints, job.location)
  ) {
    reasons.push({
      level: 'uncertain',
      text: `The posting limits this remote role to ${job.location}, which your saved location does not name.`,
    });
  }
  if (!profile.location.trim() && onsite && !reasons.some((reason) => reason.level === 'ineligible')) {
    reasons.push({
      level: 'uncertain',
      text: 'Your location is blank, so this on-site role cannot be confirmed.',
    });
  }
  const ineligible = reasons.filter((reason) => reason.level === 'ineligible');
  const uncertain = reasons.filter((reason) => reason.level === 'uncertain');
  const authorizationNote = authorizationText(profile, requirements, ineligible, uncertain);
  if (ineligible.length > 0) {
    return { level: 'ineligible' as const, authorizationNote, problem: ineligible.map((item) => item.text).join(' ') };
  }
  if (uncertain.length > 0) {
    return { level: 'uncertain' as const, authorizationNote, problem: uncertain.map((item) => item.text).join(' ') };
  }
  return {
    level: 'eligible' as const,
    authorizationNote,
    problem: '',
  };
}

function authorizationText(
  profile: MatchProfile,
  requirements: ExtractedRequirements,
  ineligible: { text: string }[],
  uncertain: { text: string }[],
) {
  const aboutWork = [...ineligible, ...uncertain]
    .map((item) => item.text)
    .filter((text) => /sponsor|authorization|citizen|work to/i.test(text));
  if (aboutWork.length > 0) return aboutWork.join(' ');
  if (!profile.workAuthorization.trim()) {
    return 'Work authorization is blank, so eligibility is not confirmed.';
  }
  if (requirements.sponsorship === 'offered') {
    return 'The posting says sponsorship is available. Your saved work authorization does not conflict with it.';
  }
  return 'Nothing in the posting conflicts with the work authorization saved on your profile.';
}

function recommend(level: MatchResult['eligibility'], score: number): MatchResult['recommendation'] {
  if (level === 'ineligible') return 'skip';
  if (level === 'uncertain') return 'review';
  if (score >= 75) return 'apply';
  if (score >= 45) return 'review';
  return 'skip';
}

function reason(
  eligibility: { level: MatchResult['eligibility']; problem: string },
  score: number,
  recommendation: MatchResult['recommendation'],
) {
  if (eligibility.level === 'ineligible') {
    return `${eligibility.problem} The score is ${score}/100 and does not make this role eligible.`;
  }
  if (eligibility.level === 'uncertain') {
    return `${eligibility.problem} The score is ${score}/100. Review it before treating the role as a fit.`;
  }
  if (recommendation === 'skip') {
    return `The score is ${score}/100. This is a weak match, not an eligibility block.`;
  }
  if (recommendation === 'review') {
    return `The score is ${score}/100. No eligibility problem was found, and the match is only partial.`;
  }
  return `The score is ${score}/100. No eligibility problem was found.`;
}

function excludedTerms(searches: MatchSearch[]) {
  return searches
    .flatMap((item) => item.excluded.split(/[,/|\n]+/))
    .map((term) => term.trim().toLowerCase())
    .filter((term) => term.length > 2);
}

function titleOverlap(title: string, haystack: string) {
  const words = title
    .toLowerCase()
    .split(/[^a-z0-9+#]+/)
    .filter((word) => word.length > 2 && !STOP.has(word));
  if (words.length === 0) return 0.5;
  const text = haystack.toLowerCase();
  const hits = words.filter((word) => text.includes(word));
  return hits.length / words.length;
}

function bareRemote(location: string) {
  return (
    /^\s*remote(\s+job)?\s*$/i.test(location) ||
    /\b(worldwide|anywhere|global)\b/i.test(location)
  );
}

function placeOverlaps(profilePlace: string, jobPlace: string) {
  const tokens = profilePlace
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((token) => token.length > 2 && !['remote', 'hybrid', 'onsite', 'only', 'and', 'the'].includes(token));
  const haystack = jobPlace.toLowerCase();
  return tokens.some((token) => haystack.includes(token));
}

function experienceYears(roles: { dates: string }[], now: Date) {
  const intervals: Array<[number, number]> = [];
  let unreadable = 0;
  for (const role of roles) {
    const interval = parseInterval(role.dates, now);
    if (!interval) unreadable += 1;
    else intervals.push(interval);
  }
  if (intervals.length === 0) return { years: roles.length === 0 ? 0 : null, unreadable };
  intervals.sort((a, b) => a[0] - b[0]);
  let total = 0;
  let [start, end] = intervals[0];
  for (const [nextStart, nextEnd] of intervals.slice(1)) {
    if (nextStart <= end) end = Math.max(end, nextEnd);
    else {
      total += end - start;
      start = nextStart;
      end = nextEnd;
    }
  }
  total += end - start;
  return { years: Math.round((total / (365.25 * 24 * 60 * 60 * 1000)) * 10) / 10, unreadable };
}

const MONTHS: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

function parseInterval(value: string, now: Date): [number, number] | null {
  const text = value.trim();
  if (!text) return null;
  const month =
    /([a-z]+)\s+(\d{4})\s*(?:-|–|—|to)\s*(present|current|now|[a-z]+)(?:\s+(\d{4}))?/i.exec(text);
  if (month && MONTHS[month[1].toLowerCase()] !== undefined) {
    const start = Date.UTC(Number(month[2]), MONTHS[month[1].toLowerCase()], 1);
    const endWord = month[3].toLowerCase();
    const end = /present|current|now/.test(endWord)
      ? now.getTime()
      : MONTHS[endWord] === undefined
        ? NaN
        : Date.UTC(Number(month[4] ?? month[2]), MONTHS[endWord] + 1, 0);
    if (!Number.isNaN(end) && end >= start) return [start, end];
  }
  const years = /(\d{4})\s*(?:-|–|—|to)\s*(\d{4}|present|current|now)/i.exec(text);
  if (!years) return null;
  const start = Date.UTC(Number(years[1]), 0, 1);
  const end = /present|current|now/i.test(years[2])
    ? now.getTime()
    : Date.UTC(Number(years[2]), 11, 31);
  return end >= start ? [start, end] : null;
}

function allocate(parts: Array<[string, number, number]>) {
  const exact = parts.map(([label, weight, factor]) => ({
    label,
    weight,
    exact: 100 * weight * clamp(factor),
    points: 0,
  }));
  const total = Math.round(exact.reduce((sum, part) => sum + part.exact, 0));
  for (const part of exact) part.points = Math.floor(part.exact);
  let used = exact.reduce((sum, part) => sum + part.points, 0);
  const order = [...exact].sort((a, b) => b.exact - b.points - (a.exact - a.points));
  let index = 0;
  while (used < total && order.length > 0) {
    order[index % order.length].points += 1;
    used += 1;
    index += 1;
  }
  return {
    total,
    lines: exact.map((part) => `${part.label} ${part.points}/${Math.round(part.weight * 100)}`),
  };
}

function clamp(value: number) {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}
