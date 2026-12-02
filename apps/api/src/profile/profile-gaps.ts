import type { ExtractedProfile } from './cv-extract';

export type ProfileFacts = {
  name: string;
  email: string;
  phone: string;
  location: string;
  headline: string;
  summary: string;
  workAuthorization: string;
  locationConstraints: string;
  skills: string[];
  experience: { title: string; company: string; dates: string; summary: string }[];
  education: { credential: string; school: string; year: string }[];
  projects: { name: string; summary: string }[];
};

export type ProfileQuestion = {
  field: string;
  prompt: string;
};

const SCALAR_KEYS = [
  'name',
  'email',
  'phone',
  'location',
  'headline',
  'summary',
] as const;

const QUESTIONS: Record<string, string> = {
  name: 'What is your name? The CV did not include one that could be read.',
  email: 'What email should employers use?',
  phone: 'What phone number should employers use?',
  location: 'Which city or country are you based in?',
  headline: 'What role title should your profile use?',
  summary: 'Write a short summary. The CV did not include one.',
  skills: 'List the skills you want on record. None could be read from the CV.',
  experience: 'Add at least one role. None could be read from the CV.',
  education: 'Add education if you want it on record. None could be read from the CV.',
  projects: 'Add a project if you want one on record. None could be read from the CV.',
  workAuthorization: 'Where are you authorized to work? A CV does not establish this.',
  locationConstraints: 'Any limits on city, relocation, time zone, or remote work?',
};

export function mergeExtracted(current: ProfileFacts, extracted: ExtractedProfile) {
  const next: ProfileFacts = {
    ...current,
    skills: [...current.skills],
    experience: current.experience.map((item) => ({ ...item })),
    education: current.education.map((item) => ({ ...item })),
    projects: current.projects.map((item) => ({ ...item })),
  };
  const filled: string[] = [];

  for (const key of SCALAR_KEYS) {
    if (extracted[key].trim()) {
      next[key] = extracted[key].trim();
      filled.push(key);
    }
  }
  if (extracted.skills.length > 0) {
    next.skills = extracted.skills;
    filled.push('skills');
  }
  if (extracted.experience.length > 0) {
    next.experience = extracted.experience.map((item, index) => ({
      ...item,
      id: `cv-role-${index + 1}`,
    }));
    filled.push('experience');
  }
  if (extracted.education.length > 0) {
    next.education = extracted.education.map((item, index) => ({
      ...item,
      id: `cv-study-${index + 1}`,
    }));
    filled.push('education');
  }
  if (extracted.projects.length > 0) {
    next.projects = extracted.projects.map((item, index) => ({
      ...item,
      id: `cv-project-${index + 1}`,
    }));
    filled.push('projects');
  }

  return { profile: next, filled, missing: profileQuestions(next) };
}

export function profileQuestions(profile: ProfileFacts): ProfileQuestion[] {
  const missing: ProfileQuestion[] = [];
  for (const key of [...SCALAR_KEYS, 'workAuthorization', 'locationConstraints'] as const) {
    if (!profile[key].trim()) missing.push({ field: key, prompt: QUESTIONS[key] });
  }
  if (profile.skills.length === 0) missing.push({ field: 'skills', prompt: QUESTIONS.skills });
  if (profile.experience.length === 0) {
    missing.push({ field: 'experience', prompt: QUESTIONS.experience });
  } else {
    for (const role of profile.experience) {
      if (!role.company.trim()) {
        missing.push({
          field: 'experience',
          prompt: `Who employed you as ${role.title || 'this role'}? The CV did not say.`,
        });
      }
    }
  }
  if (profile.education.length === 0) {
    missing.push({ field: 'education', prompt: QUESTIONS.education });
  }
  return missing;
}
