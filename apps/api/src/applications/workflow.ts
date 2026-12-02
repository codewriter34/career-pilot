export type Eligibility = 'eligible' | 'ineligible' | 'uncertain';

export type ApplicationStatus =
  | 'preparing'
  | 'pending_review'
  | 'approved'
  | 'saved'
  | 'submission_attempted'
  | 'submitted'
  | 'interview'
  | 'rejected'
  | 'withdrawn';

export type AttemptResult = 'attempted' | 'failed';

export type Decision = { ok: true; status: ApplicationStatus } | { ok: false; error: string };

const editable = new Set<ApplicationStatus>([
  'preparing',
  'pending_review',
  'saved',
  'approved',
  'submission_attempted',
]);

export function canEditText(status: string): boolean {
  return editable.has(status as ApplicationStatus);
}

export function approve(
  status: string,
  eligibility: Eligibility,
  acknowledgeUncertain: boolean,
): Decision {
  if (status !== 'preparing' && status !== 'pending_review' && status !== 'saved') {
    return { ok: false, error: 'Only a draft can be approved.' };
  }
  if (eligibility === 'ineligible') {
    return {
      ok: false,
      error: 'This role is ineligible. Approval is blocked, and nothing was submitted.',
    };
  }
  if (eligibility === 'uncertain' && !acknowledgeUncertain) {
    return {
      ok: false,
      error: 'Eligibility is uncertain. Confirm that you have read the warning before approving.',
    };
  }
  return { ok: true, status: 'approved' };
}

export function reject(status: string): Decision {
  if (
    status !== 'preparing' &&
    status !== 'pending_review' &&
    status !== 'saved' &&
    status !== 'approved'
  ) {
    return {
      ok: false,
      error: 'This package can no longer be rejected. Withdraw it if you want to stop.',
    };
  }
  return { ok: true, status: 'rejected' };
}

export function saveForLater(status: string): Decision {
  if (status !== 'preparing' && status !== 'pending_review' && status !== 'approved') {
    return { ok: false, error: 'This package cannot be saved for later from its current state.' };
  }
  return { ok: true, status: 'saved' };
}

export function reopen(status: string): Decision {
  if (status !== 'saved' && status !== 'rejected') {
    return { ok: false, error: 'Only a saved or rejected draft can be reopened.' };
  }
  return { ok: true, status: 'preparing' };
}

export function recordAttempt(status: string, result: string, note: string): Decision {
  if (status !== 'approved' && status !== 'submission_attempted') {
    return { ok: false, error: 'Approve the package before recording a handoff.' };
  }
  if (result !== 'attempted' && result !== 'failed') {
    return { ok: false, error: 'An attempt is either made or failed. It is not a confirmed submission.' };
  }
  if (!note.trim()) {
    return { ok: false, error: 'Describe what you did. A blank attempt is not recorded.' };
  }
  return { ok: true, status: 'submission_attempted' };
}

export function confirmSubmission(
  status: string,
  evidence: string,
  latestOutcome: 'attempted' | 'failed' | 'confirmed' | null,
): Decision {
  if (status === 'submitted' || status === 'interview') {
    return { ok: false, error: 'This application is already marked submitted.' };
  }
  if (status !== 'submission_attempted' || latestOutcome === null) {
    return { ok: false, error: 'Record a handoff attempt before confirming a submission.' };
  }
  if (latestOutcome !== 'attempted') {
    return {
      ok: false,
      error: 'The latest attempt failed or is already closed. A failed attempt is never marked submitted.',
    };
  }
  if (!evidence.trim()) {
    return {
      ok: false,
      error: 'Add evidence of the submission. Without it, the application stays unconfirmed.',
    };
  }
  return { ok: true, status: 'submitted' };
}

export function markInterview(status: string): Decision {
  if (status !== 'submitted') {
    return { ok: false, error: 'An interview can be recorded only after a confirmed submission.' };
  }
  return { ok: true, status: 'interview' };
}

export function withdraw(status: string): Decision {
  if (
    status !== 'approved' &&
    status !== 'submission_attempted' &&
    status !== 'submitted' &&
    status !== 'interview'
  ) {
    return { ok: false, error: 'This package cannot be withdrawn from its current state.' };
  }
  return { ok: true, status: 'withdrawn' };
}

export function followUpDue(from: Date): string {
  const next = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate() + 7));
  return next.toISOString().slice(0, 10);
}
