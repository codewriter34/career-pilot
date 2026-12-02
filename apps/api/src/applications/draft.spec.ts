import { FactualDraftProvider, type DraftJob, type DraftMatch, type DraftProfile } from './draft';

const provider = new FactualDraftProvider();

const profile: DraftProfile = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  phone: '+44 7700 900123',
  location: 'London',
  headline: 'Backend engineer',
  summary: 'Builds payment APIs.',
  workAuthorization: 'Allowed to work in the United Kingdom.',
  locationConstraints: 'Remote.',
  skills: ['TypeScript', 'NestJS'],
  experience: [
    {
      title: 'Backend Engineer',
      company: 'Northshore',
      dates: 'Jan 2022 - Present',
      summary: 'Built billing APIs.',
    },
  ],
  education: [{ credential: 'BSc Computer Science', school: 'Example University', year: '2018' }],
  projects: [{ name: 'Ledger', summary: 'A small billing ledger.' }],
};

const job: DraftJob = { title: 'Backend Engineer', company: 'Rain', location: 'Remote' };

const match: DraftMatch = {
  matchedSkills: ['TypeScript'],
  missingSkills: ['Elasticsearch'],
  eligibility: 'eligible',
  recommendationReason: 'The score is 70/100. No eligibility problem was found.',
};

describe('FactualDraftProvider', () => {
  const draft = provider.draft(profile, job, match);

  it('copies saved roles and does not claim a skill that is only in the posting', () => {
    expect(draft.cv).toContain('Backend Engineer — Northshore');
    expect(draft.cv).toContain('Built billing APIs.');
    expect(draft.cv).toContain('TypeScript');
    expect(draft.cv).not.toContain('Elasticsearch');
    expect(draft.cv).not.toContain('Allowed to work');
    expect(draft.coverLetter).not.toContain('Allowed to work');
    expect(draft.coverLetter).toContain('not on my profile');
    expect(draft.coverLetter).toContain('Elasticsearch');
    expect(draft.coverLetter).not.toContain('I have Elasticsearch');
  });

  it('leaves work authorization out when it was never saved', () => {
    const sparse = provider.draft(
      { ...profile, workAuthorization: '', experience: [] },
      job,
      { ...match, eligibility: 'uncertain', recommendationReason: 'Work authorization is blank.' },
    );
    expect(sparse.cv).not.toContain('Work authorization');
    expect(sparse.missing.join(' ')).toContain('Work authorization is blank');
    expect(sparse.answers.find((item) => item.id === 'authorization')?.needsReview).toBe(true);
    expect(sparse.answers.find((item) => item.id === 'experience')?.answer).toBe('');
  });
});
