export type Sponsorship = 'blocked' | 'offered' | 'unspecified';

export type ExtractedRequirements = {
  skills: string[];
  years: number | null;
  sponsorship: Sponsorship;
  workCountries: string[];
};

export interface RequirementProvider {
  extract(text: string): ExtractedRequirements;
}

const SKILLS = [
  'React Native',
  'Next.js',
  'Node.js',
  'Socket.IO',
  'TypeScript',
  'JavaScript',
  'PostgreSQL',
  'Kubernetes',
  'Elasticsearch',
  'Tailwind',
  'GraphQL',
  'MongoDB',
  'Terraform',
  'Playwright',
  'FastAPI',
  'Express',
  'NestJS',
  'Prisma',
  'Firebase',
  'Docker',
  'Python',
  'Django',
  'Flask',
  'Spring',
  'Angular',
  'Cypress',
  'Linux',
  'Azure',
  'React',
  'Redis',
  'Kafka',
  'Swift',
  'Kotlin',
  'Flutter',
  'Laravel',
  'Rails',
  'Ruby',
  'Rust',
  'Scala',
  'Elixir',
  'Vue',
  'HTML',
  'CSS',
  'SQL',
  'AWS',
  'GCP',
  'Git',
  'Golang',
  'PHP',
  'Java',
  'Jest',
];

const COUNTRY_PATTERNS: { name: string; pattern: RegExp }[] = [
  { name: 'United States', pattern: /\b(united states|usa|u\.s\.a\.|u\.s\.)(?!\w)/i },
  { name: 'United Kingdom', pattern: /\b(united kingdom|uk|u\.k\.)(?!\w)/i },
  { name: 'Canada', pattern: /\b(canada|canadian)\b/i },
  { name: 'Germany', pattern: /\b(germany|german)\b/i },
  { name: 'France', pattern: /\b(france|french)\b/i },
  { name: 'Nigeria', pattern: /\b(nigeria|nigerian)\b/i },
  { name: 'Cameroon', pattern: /\b(cameroon|cameroonian)\b/i },
  { name: 'India', pattern: /\b(india|indian)\b/i },
  { name: 'European Union', pattern: /\b(european union|eu citizen|eu work)\b/i },
];

export class TextRequirementProvider implements RequirementProvider {
  extract(text: string): ExtractedRequirements {
    const source = text.replace(/\s+/g, ' ');
    const years = source.match(/\b(\d{1,2})\s*\+?\s*(?:years|yrs)\b/i);
    return {
      skills: mentionedSkills(source),
      years: years ? Number(years[1]) : null,
      sponsorship: sponsorship(source),
      workCountries: workCountries(source),
    };
  }
}

export function mentionedSkills(text: string) {
  const lower = text.toLowerCase();
  const found: string[] = [];
  const covered: Array<[number, number]> = [];
  const ordered = [...SKILLS].sort((a, b) => b.length - a.length);
  for (const phrase of ordered) {
    const needle = phrase.toLowerCase();
    let from = 0;
    while (from < lower.length) {
      const at = lower.indexOf(needle, from);
      if (at < 0) break;
      const end = at + needle.length;
      const before = at === 0 || !/[a-z0-9]/i.test(lower[at - 1] ?? '');
      const after = end === lower.length || !/[a-z0-9]/i.test(lower[end] ?? '');
      const inside = covered.some(([start, stop]) => at >= start && end <= stop);
      const shortWord = phrase.length < 3 && !isStandalone(lower, at, end);
      if (before && after && !inside && !shortWord) {
        covered.push([at, end]);
        if (!found.includes(phrase)) found.push(phrase);
      }
      from = end;
    }
  }
  return found;
}

function isStandalone(text: string, start: number, end: number) {
  const before = start === 0 || /\s/.test(text[start - 1] ?? '');
  const after = end === text.length || /\s|[.,;:]/.test(text[end] ?? '');
  return before && after;
}

function sponsorship(text: string): Sponsorship {
  if (
    /\b(no (?:visa )?sponsorship|cannot sponsor|can(?:not|'t) sponsor|will not sponsor|unable to sponsor|without (?:visa )?sponsorship|not able to sponsor)\b/i.test(
      text,
    )
  ) {
    return 'blocked';
  }
  if (/\b(visa sponsorship available|will sponsor|sponsorship (?:is )?provided|we sponsor)\b/i.test(text)) {
    return 'offered';
  }
  return 'unspecified';
}

export function workCountries(text: string) {
  const named = COUNTRY_PATTERNS.filter((country) => country.pattern.test(text)).map(
    (country) => country.name,
  );
  const citizen = /\bcitizens?\b/i.test(text) || /\bauthorized to work\b/i.test(text) || /\bright to work\b/i.test(text);
  return citizen ? named : [];
}

export function countryNames(text: string) {
  return COUNTRY_PATTERNS.filter((country) => country.pattern.test(text)).map((country) => country.name);
}
