export type DraftAnswer = {
  id: string;
  question: string;
  answer: string;
  needsReview: boolean;
};

export type DraftPackage = {
  cv: string;
  coverLetter: string;
  answers: DraftAnswer[];
  missing: string[];
};

export type DraftProfile = {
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

export type DraftJob = {
  title: string;
  company: string;
  location: string;
};

export type DraftMatch = {
  matchedSkills: string[];
  missingSkills: string[];
  eligibility: 'eligible' | 'ineligible' | 'uncertain';
  recommendationReason: string;
};

export interface ApplicationDraftProvider {
  draft(profile: DraftProfile, job: DraftJob, match: DraftMatch): DraftPackage;
}

export class FactualDraftProvider implements ApplicationDraftProvider {
  draft(profile: DraftProfile, job: DraftJob, match: DraftMatch): DraftPackage {
    const missing: string[] = [];
    if (!profile.name.trim()) missing.push('Your name is blank.');
    if (!profile.email.trim()) missing.push('Your email is blank.');
    if (profile.experience.length === 0) missing.push('No roles are saved on your profile.');
    if (!profile.workAuthorization.trim()) {
      missing.push('Work authorization is blank, so it was not copied into the draft.');
    }
    if (match.eligibility !== 'eligible') missing.push(match.recommendationReason);
    const owned = new Set(match.matchedSkills.map((skill) => skill.toLowerCase()));
    const rest = profile.skills.filter((skill) => !owned.has(skill.toLowerCase()));
    return {
      cv: cvText(profile, match.matchedSkills, rest),
      coverLetter: letterText(profile, job, match),
      answers: answers(profile, job, match),
      missing,
    };
  }
}

function cvText(profile: DraftProfile, matched: string[], rest: string[]) {
  const lines = [
    profile.name || 'Name not saved',
    profile.headline,
    [profile.email, profile.phone, profile.location].filter((item) => item.trim()).join(' · '),
    '',
  ];
  if (profile.summary.trim()) lines.push('Summary', profile.summary.trim(), '');
  if (matched.length > 0) lines.push('Skills also named in this posting', matched.join(', '), '');
  if (rest.length > 0) lines.push('Other skills on record', rest.join(', '), '');
  if (profile.experience.length > 0) {
    lines.push('Experience');
    for (const role of profile.experience) {
      lines.push([role.title, role.company].filter(Boolean).join(' — '));
      if (role.dates.trim()) lines.push(role.dates.trim());
      if (role.summary.trim()) lines.push(role.summary.trim());
      lines.push('');
    }
  }
  if (profile.education.length > 0) {
    lines.push('Education');
    for (const study of profile.education) {
      lines.push([study.credential, study.school, study.year].filter(Boolean).join(' — '));
    }
    lines.push('');
  }
  if (profile.projects.length > 0) {
    lines.push('Projects');
    for (const project of profile.projects) {
      lines.push(project.name);
      if (project.summary.trim()) lines.push(project.summary.trim());
    }
    lines.push('');
  }
  return lines.join('\n').trim();
}

function letterText(profile: DraftProfile, job: DraftJob, match: DraftMatch) {
  const lines = [`Dear ${job.company || 'hiring'} team,`, ''];
  lines.push(`I am applying for the ${job.title} role at ${job.company}.`);
  if (profile.headline.trim()) lines.push(`My saved headline is ${profile.headline.trim()}.`);
  if (match.matchedSkills.length > 0) {
    lines.push(
      `The posting names ${match.matchedSkills.join(', ')}, and those skills are already on my profile.`,
    );
  } else {
    lines.push('The posting did not share a skill with the skills saved on my profile.');
  }
  if (match.missingSkills.length > 0) {
    lines.push(
      `The posting also names ${match.missingSkills.join(', ')}. Those are not on my profile, so I am not claiming them.`,
    );
  }
  const role = profile.experience[0];
  if (role) {
    const place = role.company.trim() ? ` at ${role.company.trim()}` : '';
    const dates = role.dates.trim() ? ` (${role.dates.trim()})` : '';
    lines.push(`One saved role is ${role.title}${place}${dates}.`);
    if (role.summary.trim()) lines.push(role.summary.trim());
  }
  lines.push('', profile.name, profile.email, profile.phone);
  return lines.filter((line) => line !== undefined).join('\n').trim();
}

function answers(profile: DraftProfile, job: DraftJob, match: DraftMatch): DraftAnswer[] {
  const shared =
    match.matchedSkills.length > 0
      ? `Shared skills on my profile: ${match.matchedSkills.join(', ')}.`
      : 'No skill saved on my profile was named in the posting.';
  const role = profile.experience[0];
  return [
    {
      id: 'interest',
      question: `Why are you interested in ${job.title} at ${job.company}?`,
      answer: [
        `This posting is for ${job.title} at ${job.company}.`,
        profile.headline.trim() ? `My saved headline is ${profile.headline.trim()}.` : '',
        shared,
        'Interest itself is not a saved fact, so this answer needs your confirmation.',
      ]
        .filter(Boolean)
        .join(' '),
      needsReview: true,
    },
    {
      id: 'experience',
      question: 'Describe relevant experience.',
      answer: role
        ? [role.title, role.company, role.dates, role.summary].filter((item) => item.trim()).join('. ')
        : '',
      needsReview: !role,
    },
    {
      id: 'authorization',
      question: 'What is your work authorization?',
      answer: profile.workAuthorization.trim(),
      needsReview: !profile.workAuthorization.trim(),
    },
    {
      id: 'location',
      question: 'Where can you work?',
      answer: [profile.location.trim(), profile.locationConstraints.trim()].filter(Boolean).join('. '),
      needsReview: !profile.location.trim() && !profile.locationConstraints.trim(),
    },
  ];
}
