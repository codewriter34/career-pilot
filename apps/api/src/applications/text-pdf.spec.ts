import { cvFileName, renderResumePdf, renderTextPdf, skillsForPosting } from './text-pdf';

describe('renderTextPdf', () => {
  it('writes only the supplied text into a PDF document', () => {
    const pdf = renderTextPdf({
      heading: 'Tailored CV',
      subtitle: 'Northshore — Backend Engineer',
      body: 'Built billing APIs.\nTypeScript (Node.js)',
    });
    const text = pdf.toString('latin1');
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('Built billing APIs.');
    expect(text).toContain('TypeScript \\(Node.js\\)');
    expect(text).toContain('Northshore - Backend Engineer');
    expect(text).not.toContain('Elasticsearch');
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
  });

  it('lays a saved profile out in the SEEK sections and does not add skills', () => {
    const pdf = renderResumePdf({
      name: 'Ada Lovelace',
      headline: 'Backend engineer',
      email: 'ada@example.com',
      phone: '',
      location: 'London',
      summary: 'Builds payment APIs.',
      skills: skillsForPosting(['Git', 'NestJS'], 'The team uses NestJS daily.'),
      experience: [
        {
          title: 'Backend Engineer',
          company: 'Northshore',
          dates: '2022 - Present',
          summary: 'Built billing APIs.',
        },
      ],
      education: [{ credential: 'BSc Computer Science', school: 'Example University', year: '2018' }],
      projects: [],
      workAuthorization: 'Authorized to work in Cameroon.',
      locationConstraints: 'Authorized to work in Cameroon.',
    });
    const text = pdf.toString('latin1');
    expect(cvFileName('Ada Lovelace')).toBe('Ada-Lovelace.pdf');
    expect(text).toContain('Ada Lovelace');
    expect(text).toContain('Key skills');
    expect(text).toContain('Career history');
    expect(text).toContain('Summary');
    expect(text).toContain('Education');
    expect(text).toContain('Backend Engineer at Northshore');
    expect(text).toContain('0.043 0.294 0.576');
    expect(text.indexOf('NestJS')).toBeGreaterThan(-1);
    expect(text.indexOf('NestJS')).toBeLessThan(text.indexOf('Git'));
    expect(text).toContain('Built billing APIs.');
    expect(text).toContain('/BaseFont /Helvetica-Bold');
    expect(text).not.toContain('Elasticsearch');
    expect(text).not.toContain('AUTHORIZATION');
    expect(text).not.toContain('Cameroon');
  });

  it('continues a long draft onto a second page', () => {
    const body = Array.from({ length: 60 }, (_, index) => `Line ${index + 1}`).join('\n');
    const text = renderTextPdf({ heading: 'Cover letter', subtitle: 'Rain', body }).toString('latin1');
    expect(text).toContain('/Count 2');
    expect(text).toContain('Line 60');
  });
});
