export type ExtractedRole = {
  title: string;
  company: string;
  dates: string;
  summary: string;
};

export type ExtractedStudy = {
  credential: string;
  school: string;
  year: string;
};

export type ExtractedProject = {
  name: string;
  summary: string;
};

export type ExtractedProfile = {
  name: string;
  email: string;
  phone: string;
  location: string;
  headline: string;
  summary: string;
  skills: string[];
  experience: ExtractedRole[];
  education: ExtractedStudy[];
  projects: ExtractedProject[];
};

const SECTION_NAMES: Record<string, keyof ExtractedProfile | 'header'> = {
  summary: 'summary',
  'professional summary': 'summary',
  profile: 'summary',
  about: 'summary',
  experience: 'experience',
  'work experience': 'experience',
  'professional experience': 'experience',
  employment: 'experience',
  education: 'education',
  skills: 'skills',
  'technical skills': 'skills',
  'core skills': 'skills',
  projects: 'projects',
  'selected projects': 'projects',
  'personal projects': 'projects',
};

const DATE_RANGE =
  /((?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{4}|\d{4})\s*(?:-|–|—|to)\s*(present|current|now|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{4}|\d{4})/i;

const DEGREE =
  /\b(ph\.?d|m\.?sc|b\.?sc|b\.?eng|m\.?eng|b\.?a|m\.?a|mba|m\.?tech|b\.?tech|bachelor|master|diploma|associate)\b/i;

const ROLE_WORD =
  /\b(engineer|developer|intern|lead|manager|founder|designer|analyst|consultant|director|architect|specialist|officer|volunteer|programmer)\b/i;

export function extractProfile(raw: string): ExtractedProfile {
  const lines = raw
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line, index, all) => line.length > 0 || (index > 0 && all[index - 1].length > 0));

  const sections = splitSections(lines);
  const header = sections.header ?? [];
  const email = findEmail(lines.join('\n'));
  const phone = findPhone(lines.join('\n'));
  const identity = readHeader(header, email, phone);

  return {
    name: identity.name,
    email,
    phone,
    location: identity.location,
    headline: identity.headline,
    summary: paragraph(sections.summary ?? []),
    skills: readSkills(sections.skills ?? []),
    experience: readExperience(sections.experience ?? []),
    education: readEducation(sections.education ?? []),
    projects: readProjects(sections.projects ?? []),
  };
}

function splitSections(lines: string[]) {
  const sections: Partial<Record<keyof ExtractedProfile | 'header', string[]>> = {
    header: [],
  };
  let current: keyof ExtractedProfile | 'header' = 'header';
  for (const line of lines) {
    const heading = SECTION_NAMES[line.replace(/:$/, '').toLowerCase()];
    if (heading && heading !== 'header') {
      current = heading;
      sections[current] = [];
      continue;
    }
    const bucket = sections[current] ?? [];
    bucket.push(line);
    sections[current] = bucket;
  }
  return sections;
}

function findEmail(text: string) {
  return text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] ?? '';
}

function findPhone(text: string) {
  const match = text.match(/\+?\d[\d\s().-]{8,}\d/);
  if (!match) return '';
  const value = match[0].trim();
  if (DATE_RANGE.test(value) || /^\d{4}$/.test(value)) return '';
  const digits = value.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15 ? value : '';
}

function readHeader(lines: string[], email: string, phone: string) {
  const segments = lines.flatMap((line) => line.split(/\s*[·•]\s*|\s+\|\s+/));
  const usable = segments.map((segment) => segment.trim()).filter((line) => {
    if (!line || (email && line.includes(email)) || (phone && line.includes(phone))) return false;
    if (/^https?:\/\//i.test(line) || /linkedin\.com|github\.com/i.test(line) || line.includes('@')) return false;
    return true;
  });
  const labeledLocation = usable.find((line) => /^location\s*:/i.test(line));
  const name = usable.find((line) => isName(line)) ?? '';
  const location =
    labeledLocation?.replace(/^location\s*:/i, '').trim() ||
    usable.find((line) => line !== name && looksLikePlace(line)) ||
    '';
  const headline =
    usable.find(
      (line) => line !== name && line !== location && !/^location\s*:/i.test(line) && line.length <= 80,
    ) ?? '';
  return { name, headline, location };
}

function isName(line: string) {
  const words = line.split(' ');
  return (
    words.length >= 2 &&
    words.length <= 4 &&
    words.every((word) => /^[A-Z][a-zA-Z'.-]+$/.test(word)) &&
    !DEGREE.test(line)
  );
}

function looksLikePlace(line: string) {
  return (
    line.length <= 60 &&
    /^[A-Z][a-zA-Z '’-]+,\s*[A-Z][a-zA-Z '’-]+$/.test(line) &&
    !/[./\d]/.test(line)
  );
}

function paragraph(lines: string[]) {
  return lines
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 2000);
}

function readSkills(lines: string[]) {
  const skills = lines
    .flatMap((line) => line.split(/[,;|•·]|\s+\/\s+/))
    .map((skill) =>
      skill
        .replace(/^[-*]\s*/, '')
        .replace(/^(advanced|intermediate|beginner|expert|proficient)\s*:\s*/i, '')
        .replace(/\(\s*\d\s*\/\s*\d\s*\)/g, '')
        .trim(),
    )
    .filter((skill) => skill.length >= 2 && skill.length <= 40 && !skill.endsWith('.'));
  return [...new Set(skills)].slice(0, 40);
}

function readExperience(lines: string[]): ExtractedRole[] {
  const roles: ExtractedRole[] = [];
  const nonempty = lines.filter((line) => line.length > 0);
  let current: ExtractedRole | null = null;
  let pending = '';

  for (let index = 0; index < nonempty.length; index += 1) {
    const line = nonempty[index];
    const dates = line.match(DATE_RANGE)?.[0] ?? '';
    const next = nonempty[index + 1] ?? '';
    const nextDates = next.match(DATE_RANGE)?.[0] ?? '';
    const nextIsDateOnly = Boolean(nextDates) && cleanHeading(next.replace(nextDates, '')).length === 0;
    if (dates) {
      if (current) roles.push(current);
      const inline = cleanHeading(line.replace(dates, ''));
      current = { ...splitRole(inline || pending), dates, summary: '' };
      pending = '';
      continue;
    }
    if (nextIsDateOnly && line.length <= 120) {
      pending = line;
      continue;
    }
    if (!current) {
      pending = line;
      continue;
    }
    current.summary = [current.summary, line].filter(Boolean).join(' ').slice(0, 2000);
  }
  if (current) roles.push(current);
  return roles.filter((role) => role.title).slice(0, 12);
}

function cleanHeading(value: string) {
  return value
    .replace(/\s*[|–—-]\s*$/g, '')
    .replace(/^\s*[|–—-]\s*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitRole(line: string) {
  const cleaned = cleanHeading(line);
  const at = cleaned.split(/\s+at\s+/i);
  if (at.length === 2) return { title: at[0].trim(), company: at[1].trim() };
  const dashed = cleaned.split(/\s+[—–]\s+|\s+-\s+/);
  if (dashed.length >= 2) {
    const left = dashed[0].trim();
    const right = dashed.slice(1).join(' - ').trim();
    if (ROLE_WORD.test(right) && !ROLE_WORD.test(left)) return { title: right, company: left };
    if (ROLE_WORD.test(left) && !ROLE_WORD.test(right)) return { title: left, company: right };
    return { title: left, company: right };
  }
  const parts = cleaned.split(/\s+\|\s+|,\s+(?=[A-Z])/);
  if (parts.length >= 2) {
    return { title: parts[0].trim(), company: parts.slice(1).join(', ').trim() };
  }
  return { title: cleaned, company: '' };
}

function readEducation(lines: string[]): ExtractedStudy[] {
  const studies: ExtractedStudy[] = [];
  const nonempty = lines.filter((line) => line.length > 0);
  for (let index = 0; index < nonempty.length; index += 1) {
    const line = nonempty[index];
    const ranged = line.match(/\b((?:19|20)\d{2})\s*[–—-]\s*((?:19|20)\d{2})\b/);
    const year = ranged ? `${ranged[1]}–${ranged[2]}` : line.match(/\b(19|20)\d{2}\b/)?.[0] ?? '';
    const dashed = line.split(/\s+[—–]\s+/);
    if (dashed.length >= 2 && (year || DEGREE.test(line))) {
      const school = dashed[0].trim();
      const credential = dashed
        .slice(1)
        .join(' — ')
        .replace(/\(\s*(?:19|20)\d{2}\s*[–—-]\s*(?:19|20)\d{2}\s*\)/, '')
        .replace(/\s+,/g, ',')
        .replace(/\s+\./g, '.')
        .replace(/\s{2,}/g, ' ')
        .trim();
      if (school && credential) {
        studies.push({ credential: credential.slice(0, 240), school, year });
        continue;
      }
    }
    if (!DEGREE.test(line)) {
      const previous = studies.at(-1);
      if (previous && !/[.!?]$/.test(previous.credential)) {
        previous.credential = `${previous.credential} ${line}`.replace(/\s{2,}/g, ' ').slice(0, 240);
      }
      continue;
    }
    const schoolOnLine = line.split(',').map((part) => part.trim());
    const credential = schoolOnLine[0]?.replace(/\b(19|20)\d{2}\b/, '').replace(/[,|–-]\s*$/, '').trim() ?? '';
    const next = nonempty[index + 1] ?? '';
    const school =
      schoolOnLine.slice(1).filter((part) => !/^(19|20)\d{2}$/.test(part)).join(', ') ||
      (next && !DEGREE.test(next) && !/^\d{4}$/.test(next) ? next : '');
    if (credential) studies.push({ credential, school, year });
  }
  return studies.slice(0, 8);
}

function readProjects(lines: string[]): ExtractedProject[] {
  const projects: ExtractedProject[] = [];
  let current: ExtractedProject | null = null;
  const flush = () => {
    if (!current) return;
    projects.push({ ...current, summary: current.summary.slice(0, 1000) });
    current = null;
  };
  for (const line of lines) {
    if (!line) continue;
    const headed = line.match(/^(.{2,60}?)\s+[—–-]\s+(.+)$/);
    if (headed && !DATE_RANGE.test(line)) {
      flush();
      current = { name: headed[1].trim(), summary: headed[2].trim() };
      continue;
    }
    const sentence = /[.!?]$/.test(line);
    if (!current) {
      if (!sentence && line.length <= 80) current = { name: line, summary: '' };
      continue;
    }
    if (!sentence && line.length <= 80 && current.summary) {
      flush();
      current = { name: line, summary: '' };
      continue;
    }
    current.summary = [current.summary, line].filter(Boolean).join(' ');
  }
  flush();
  return projects.filter((project) => project.name).slice(0, 8);
}
