import { extractProfile } from './cv-extract';

const sample = `
Ada Lovelace
Backend engineer
ada@example.com
+44 7700 900123
London, United Kingdom

Summary
Builds payment APIs and does not invent extra jobs.

Experience
Backend Engineer at Northshore
Jan 2022 - Present
Built billing APIs.

Support Engineer, Acme
2019 - 2021
Answered tickets.

Education
BSc Computer Science, University of Lagos, 2018

Skills
TypeScript, NestJS, PostgreSQL

Projects
Ledger
A small billing ledger.
`;

describe('extractProfile', () => {
  const profile = extractProfile(sample);

  it('reads contact details that are written in the file', () => {
    expect(profile.name).toBe('Ada Lovelace');
    expect(profile.email).toBe('ada@example.com');
    expect(profile.phone).toBe('+44 7700 900123');
    expect(profile.location).toBe('London, United Kingdom');
    expect(profile.headline).toBe('Backend engineer');
  });

  it('keeps roles, study, skills, and projects that are written down', () => {
    expect(profile.summary).toContain('payment APIs');
    expect(profile.skills).toEqual(['TypeScript', 'NestJS', 'PostgreSQL']);
    expect(profile.experience).toEqual([
      {
        title: 'Backend Engineer',
        company: 'Northshore',
        dates: 'Jan 2022 - Present',
        summary: 'Built billing APIs.',
      },
      {
        title: 'Support Engineer',
        company: 'Acme',
        dates: '2019 - 2021',
        summary: 'Answered tickets.',
      },
    ]);
    expect(profile.education).toEqual([
      {
        credential: 'BSc Computer Science',
        school: 'University of Lagos',
        year: '2018',
      },
    ]);
    expect(profile.projects).toEqual([
      { name: 'Ledger', summary: 'A small billing ledger.' },
    ]);
  });

  it('leaves fields blank when the file does not contain them', () => {
    const sparse = extractProfile('No headings here.');
    expect(sparse.name).toBe('');
    expect(sparse.email).toBe('');
    expect(sparse.skills).toEqual([]);
    expect(sparse.experience).toEqual([]);
  });

  it('reads a one-line role, a project sentence, and a degree range', () => {
    const compact = extractProfile(`
JANE DOE
Software Engineer
+1 202 555 0147
Full-Stack | React, Node.js | Open to remote
Austin, United States · jane@example.com · linkedin.com/in/jane

Summary
Ships products.

Skills
Advanced: Git (5/5)
Intermediate: TypeScript (4/5) · NestJS (3/5)

Experience
Northshore — Backend Engineer | May 2024 – Present
Built APIs.

Acme — Support Engineer | Jan 2019 – Dec 2021
Answered tickets.

Projects
Ledger — A small billing ledger for invoices.
Portal — Client billing.

Education
State University — M.Tech Software Engineering (2022–2024). Thesis: Search ranking.
`);
    expect(compact.name).toBe('JANE DOE');
    expect(compact.email).toBe('jane@example.com');
    expect(compact.phone).toBe('+1 202 555 0147');
    expect(compact.location).toBe('Austin, United States');
    expect(compact.headline).toBe('Software Engineer');
    expect(compact.skills).toEqual(['Git', 'TypeScript', 'NestJS']);
    expect(compact.experience).toEqual([
      {
        title: 'Backend Engineer',
        company: 'Northshore',
        dates: 'May 2024 – Present',
        summary: 'Built APIs.',
      },
      {
        title: 'Support Engineer',
        company: 'Acme',
        dates: 'Jan 2019 – Dec 2021',
        summary: 'Answered tickets.',
      },
    ]);
    expect(compact.projects).toEqual([
      { name: 'Ledger', summary: 'A small billing ledger for invoices.' },
      { name: 'Portal', summary: 'Client billing.' },
    ]);
    expect(compact.education).toEqual([
      {
        credential: 'M.Tech Software Engineering. Thesis: Search ranking.',
        school: 'State University',
        year: '2022–2024',
      },
    ]);
  });
});
