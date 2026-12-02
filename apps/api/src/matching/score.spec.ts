import { TextRequirementProvider } from './requirements';
import { scoreJob, type MatchJob, type MatchProfile, type MatchSearch } from './score';

const provider = new TextRequirementProvider();
const now = new Date('2026-01-01T00:00:00Z');

const profile: MatchProfile = {
  location: 'Buea, Cameroon',
  headline: 'Backend engineer',
  workAuthorization: 'Cameroonian citizen. No sponsorship needed in Cameroon.',
  locationConstraints: 'Remote or Cameroon.',
  skills: ['TypeScript', 'NestJS', 'PostgreSQL', 'React'],
  experience: [{ title: 'Backend Engineer', dates: 'Jan 2022 - Present' }],
};

const search: MatchSearch = {
  titles: 'Backend engineer',
  keywords: '',
  locations: 'Remote',
  workplace: '',
  employmentType: '',
  seniority: '',
  salary: '',
  excluded: '',
};

function evaluate(job: MatchJob, facts: MatchProfile = profile, searches: MatchSearch[] = [search]) {
  return scoreJob(facts, searches, job, provider.extract(`${job.title}\n${job.description}`), now);
}

describe('scoreJob', () => {
  const role: MatchJob = {
    title: 'Backend Engineer',
    location: 'Remote',
    workplace: 'remote',
    description:
      'Build APIs with TypeScript, NestJS, and PostgreSQL. 3 years of backend work. The team is remote.',
  };

  it('scores saved skills, dates, and a remote role when nothing blocks eligibility', () => {
    const result = evaluate(role);
    expect(result.score).toBe(100);
    expect(result.band).toBe('strong');
    expect(result.eligibility).toBe('eligible');
    expect(result.recommendation).toBe('apply');
    expect([...result.matchedSkills].sort()).toEqual(['NestJS', 'PostgreSQL', 'TypeScript']);
    expect(result.missingSkills).toEqual([]);
    expect(result.summary).toContain('Skills 35/35');
    expect(result.summary).toContain('Experience 25/25');
    expect(result.recommendationReason).toContain('No eligibility problem');
  });

  it('keeps a high score visible when the posting conflicts with work authorization', () => {
    const result = evaluate({
      ...role,
      description:
        'Build APIs with TypeScript, NestJS, and PostgreSQL. 3 years. U.S. citizens only. No visa sponsorship.',
    }, {
      ...profile,
      workAuthorization: 'Cameroonian citizen. Sponsorship is required for the United States.',
    });
    expect(result.score).toBeGreaterThanOrEqual(75);
    expect(result.eligibility).toBe('ineligible');
    expect(result.recommendation).toBe('skip');
    expect(result.summary.startsWith('Ineligible.')).toBe(true);
    expect(result.recommendationReason).toContain('does not make this role eligible');
    expect(result.recommendationReason).toContain(`${result.score}/100`);
  });

  it('does not treat a blank work authorization as eligible', () => {
    const result = evaluate(role, { ...profile, workAuthorization: '' });
    expect(result.eligibility).toBe('uncertain');
    expect(result.recommendation).toBe('review');
    expect(result.authorizationNote).toContain('Work authorization is blank');
    expect(result.score).toBe(100);
  });

  it('marks an excluded word ineligible without dropping the score', () => {
    const result = evaluate(role, profile, [{ ...search, excluded: 'blockchain' }]);
    const blocked = evaluate(
      { ...role, description: `${role.description} This team builds on blockchain.` },
      profile,
      [{ ...search, excluded: 'blockchain' }],
    );
    expect(result.eligibility).toBe('eligible');
    expect(blocked.eligibility).toBe('ineligible');
    expect(blocked.score).toBeGreaterThan(0);
    expect(blocked.recommendationReason).toContain('blockchain');
  });

  it('does not invent skills the posting never names', () => {
    const result = evaluate({
      ...role,
      description: 'A backend role on a remote team. 3 years.',
    });
    expect(result.matchedSkills).toEqual([]);
    expect(result.missingSkills).toEqual([]);
    expect(result.summary).toContain('did not name skills');
    expect(result.summary).toContain('Skills 14/35');
  });

  it('does not treat a country-limited remote role as an open location match', () => {
    const result = evaluate({ ...role, location: 'Brazil' });
    expect(result.summary).toContain('limited to Brazil');
    expect(result.summary).not.toContain('Location 20/20');
    expect(result.eligibility).toBe('uncertain');
    expect(result.recommendation).toBe('review');
    expect(result.recommendationReason).toContain('does not name');
  });

  it('lowers experience when the saved dates are shorter than the posting asks', () => {
    const result = evaluate(
      { ...role, description: 'TypeScript and NestJS. 8 years of backend work. Remote.' },
      { ...profile, experience: [{ title: 'Backend Engineer', dates: 'Jan 2025 - Present' }] },
    );
    expect(result.summary).toContain('The posting asks for 8.');
    expect(result.summary).not.toContain('Experience 25/25');
  });
});
