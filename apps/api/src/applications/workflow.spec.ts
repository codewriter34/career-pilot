import {
  approve,
  confirmSubmission,
  followUpDue,
  markInterview,
  recordAttempt,
  reject,
} from './workflow';

describe('approval workflow', () => {
  it('approves an eligible draft and blocks an ineligible one', () => {
    expect(approve('preparing', 'eligible', false)).toEqual({ ok: true, status: 'approved' });
    const blocked = approve('preparing', 'ineligible', true);
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.error).toMatch(/ineligible/i);
  });

  it('requires an explicit acknowledgement when eligibility is uncertain', () => {
    expect(approve('preparing', 'uncertain', false).ok).toBe(false);
    expect(approve('saved', 'uncertain', true)).toEqual({ ok: true, status: 'approved' });
  });

  it('keeps a failed handoff off submitted', () => {
    const failed = recordAttempt('approved', 'failed', 'The form rejected the file.');
    expect(failed).toEqual({ ok: true, status: 'submission_attempted' });
    const confirmed = confirmSubmission('submission_attempted', 'Confirmation email received.', 'failed');
    expect(confirmed.ok).toBe(false);
    if (!confirmed.ok) expect(confirmed.error).toMatch(/never marked submitted/i);
  });

  it('confirms only after an open attempt and written evidence', () => {
    expect(confirmSubmission('approved', 'I have a receipt.', null).ok).toBe(false);
    expect(confirmSubmission('submission_attempted', '   ', 'attempted').ok).toBe(false);
    expect(confirmSubmission('submission_attempted', 'Confirmation number 4412.', 'attempted')).toEqual({
      ok: true,
      status: 'submitted',
    });
  });

  it('rejects before a handoff and records an interview only after submission', () => {
    expect(reject('approved')).toEqual({ ok: true, status: 'rejected' });
    expect(markInterview('submission_attempted').ok).toBe(false);
    expect(markInterview('submitted')).toEqual({ ok: true, status: 'interview' });
  });

  it('schedules the follow-up seven days after the confirmation date', () => {
    expect(followUpDue(new Date('2026-01-28T23:30:00.000Z'))).toBe('2026-02-04');
  });
});
