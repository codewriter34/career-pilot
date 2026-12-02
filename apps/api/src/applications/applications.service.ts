import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';
import { DiscoveryService } from '../discovery/discovery.service';
import { MatchingService } from '../matching/matching.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  ApproveApplicationDto,
  AttemptDto,
  ConfirmSubmissionDto,
  UpdateApplicationDto,
  UpdateFollowUpDto,
} from './application.dto';
import { FactualDraftProvider, type DraftAnswer } from './draft';
import { cvFileName, letterFileName, renderResumePdf, renderTextPdf, skillsForPosting } from './text-pdf';
import {
  approve,
  canEditText,
  confirmSubmission,
  followUpDue,
  markInterview,
  recordAttempt,
  reject,
  reopen,
  saveForLater,
  withdraw,
  type Eligibility,
} from './workflow';

const applicationInclude = {
  job: true,
  events: { orderBy: { createdAt: 'asc' as const } },
  submissions: { orderBy: { createdAt: 'asc' as const } },
  followUps: {
    where: { completedAt: null },
    orderBy: { createdAt: 'desc' as const },
    take: 1,
  },
} satisfies Prisma.ApplicationInclude;

type LoadedApplication = Prisma.ApplicationGetPayload<{ include: typeof applicationInclude }>;

type Tx = {
  application: PrismaClient['application'];
  applicationEvent: PrismaClient['applicationEvent'];
  submission: PrismaClient['submission'];
  followUp: PrismaClient['followUp'];
  activityEvent: PrismaClient['activityEvent'];
};

@Injectable()
export class ApplicationsService {
  private readonly drafts = new FactualDraftProvider();

  constructor(
    private readonly prisma: PrismaService,
    private readonly discovery: DiscoveryService,
    private readonly matching: MatchingService,
  ) {}

  async list(userId: string) {
    const rows = await this.prisma.application.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      include: { job: { select: { title: true, company: true } } },
    });
    return rows.map((row) => ({
      id: row.id,
      jobId: row.jobId,
      status: row.status,
      company: row.job.company,
      title: row.job.title,
      updatedAt: row.updatedAt.toISOString(),
    }));
  }

  async get(userId: string, id: string) {
    const row = await this.load(userId, id);
    if (!row) return null;
    return this.toDetail(row);
  }

  async prepare(userId: string, jobId: string) {
    const existing = await this.prisma.application.findUnique({
      where: { userId_jobId: { userId, jobId } },
    });
    if (existing) return this.get(userId, existing.id);
    const job = await this.prisma.job.findFirst({ where: { id: jobId, userId } });
    if (!job) return null;
    const profile = await this.prisma.candidateProfile.findUnique({
      where: { userId },
      include: {
        experience: { orderBy: { sortOrder: 'asc' } },
        education: { orderBy: { sortOrder: 'asc' } },
        projects: { orderBy: { sortOrder: 'asc' } },
      },
    });
    const context = await this.matching.context(userId);
    const match = this.matching.evaluate(context, job);
    const draft = this.drafts.draft(
      {
        name: profile?.name ?? '',
        email: profile?.email ?? '',
        phone: profile?.phone ?? '',
        location: profile?.location ?? '',
        headline: profile?.headline ?? '',
        summary: profile?.summary ?? '',
        workAuthorization: profile?.workAuthorization ?? '',
        locationConstraints: profile?.locationConstraints ?? '',
        skills: profile?.skills ?? [],
        experience: profile?.experience ?? [],
        education: profile?.education ?? [],
        projects: profile?.projects ?? [],
      },
      { title: job.title, company: job.company, location: job.location },
      {
        matchedSkills: match.matchedSkills,
        missingSkills: match.missingSkills,
        eligibility: match.eligibility,
        recommendationReason: match.recommendationReason,
      },
    );
    const created = await this.prisma.application.create({
      data: {
        userId,
        jobId,
        cv: draft.cv,
        coverLetter: draft.coverLetter,
        answers: draft.answers as unknown as Prisma.InputJsonValue,
        missing: draft.missing,
      },
    });
    await this.prisma.activityEvent.create({
      data: {
        userId,
        title: `Prepared a package for ${job.title}`,
        detail: `${job.company}. The draft uses saved profile facts only. Nothing was submitted.`,
        outcome: 'completed',
      },
    });
    return this.get(userId, created.id);
  }

  async update(userId: string, id: string, input: UpdateApplicationDto) {
    const existing = await this.load(userId, id);
    if (!existing) return null;
    if (!canEditText(existing.status)) {
      throw new BadRequestException('This package is locked. The saved text stays as the record.');
    }
    await this.prisma.application.update({
      where: { id: existing.id },
      data: {
        cv: input.cv,
        coverLetter: input.coverLetter,
        answers: input.answers as unknown as Prisma.InputJsonValue,
      },
    });
    return this.get(userId, id);
  }

  async approve(userId: string, id: string, input: ApproveApplicationDto) {
    const existing = await this.load(userId, id);
    if (!existing) return null;
    const decision = approve(
      existing.status,
      await this.eligibility(userId, existing.job),
      input.acknowledgeUncertain === true,
    );
    this.ensure(decision);
    await this.transaction(async (tx) => {
      await tx.application.update({ where: { id }, data: { status: decision.status } });
      await this.record(tx, {
        userId,
        applicationId: id,
        kind: 'approved',
        title: `Approved ${existing.job.title}`,
        detail: `${existing.job.company}. Approved for a manual handoff. Nothing was sent.`,
        outcome: 'completed',
      });
    });
    return this.get(userId, id);
  }

  async reject(userId: string, id: string) {
    const existing = await this.load(userId, id);
    if (!existing) return null;
    const decision = reject(existing.status);
    this.ensure(decision);
    await this.transaction(async (tx) => {
      await tx.application.update({ where: { id }, data: { status: decision.status } });
      await this.record(tx, {
        userId,
        applicationId: id,
        kind: 'rejected',
        title: `Rejected ${existing.job.title}`,
        detail: `${existing.job.company}. The draft was rejected. Nothing was sent.`,
        outcome: 'attention',
      });
    });
    return this.get(userId, id);
  }

  async saveForLater(userId: string, id: string) {
    const existing = await this.load(userId, id);
    if (!existing) return null;
    const decision = saveForLater(existing.status);
    this.ensure(decision);
    await this.transaction(async (tx) => {
      await tx.application.update({ where: { id }, data: { status: decision.status } });
      await this.record(tx, {
        userId,
        applicationId: id,
        kind: 'saved',
        title: `Saved ${existing.job.title} for later`,
        detail: `${existing.job.company}. The draft is parked. Nothing was sent.`,
        outcome: 'waiting',
      });
    });
    return this.get(userId, id);
  }

  async reopen(userId: string, id: string) {
    const existing = await this.load(userId, id);
    if (!existing) return null;
    const decision = reopen(existing.status);
    this.ensure(decision);
    await this.transaction(async (tx) => {
      await tx.application.update({ where: { id }, data: { status: decision.status } });
      await this.record(tx, {
        userId,
        applicationId: id,
        kind: 'reopened',
        title: `Reopened ${existing.job.title}`,
        detail: `${existing.job.company}. The draft is editable again. Nothing was sent.`,
        outcome: 'completed',
      });
    });
    return this.get(userId, id);
  }

  async attempt(userId: string, id: string, input: AttemptDto) {
    const existing = await this.load(userId, id);
    if (!existing) return null;
    const decision = recordAttempt(existing.status, input.result, input.note);
    this.ensure(decision);
    const failed = input.result === 'failed';
    await this.transaction(async (tx) => {
      await tx.submission.create({
        data: {
          applicationId: id,
          outcome: input.result,
          note: input.note.trim(),
          cv: existing.cv,
          coverLetter: existing.coverLetter,
          answers: existing.answers as Prisma.InputJsonValue,
        },
      });
      await tx.application.update({ where: { id }, data: { status: decision.status } });
      await this.record(tx, {
        userId,
        applicationId: id,
        kind: failed ? 'failed' : 'attempted',
        title: failed
          ? `Recorded a failed handoff for ${existing.job.title}`
          : `Recorded a handoff for ${existing.job.title}`,
        detail: failed
          ? `${existing.job.company}. ${input.note.trim()} The application was not marked submitted.`
          : `${existing.job.company}. ${input.note.trim()} This is not a confirmed submission.`,
        outcome: failed ? 'attention' : 'waiting',
      });
    });
    return this.get(userId, id);
  }

  async confirm(userId: string, id: string, input: ConfirmSubmissionDto) {
    const existing = await this.load(userId, id);
    if (!existing) return null;
    const latest = existing.submissions.at(-1);
    const latestOutcome =
      latest?.outcome === 'attempted' || latest?.outcome === 'failed' || latest?.outcome === 'confirmed'
        ? latest.outcome
        : null;
    const decision = confirmSubmission(existing.status, input.evidence, latestOutcome);
    this.ensure(decision);
    if (decision.status !== 'submitted') {
      throw new BadRequestException('A failed attempt cannot be marked submitted.');
    }
    const due = followUpDue(new Date());
    await this.transaction(async (tx) => {
      await tx.submission.create({
        data: {
          applicationId: id,
          outcome: 'confirmed',
          note: latest?.note ?? '',
          evidence: input.evidence.trim(),
          cv: existing.cv,
          coverLetter: existing.coverLetter,
          answers: existing.answers as Prisma.InputJsonValue,
        },
      });
      await tx.followUp.create({
        data: {
          userId,
          applicationId: id,
          title: `Follow up with ${existing.job.company}`,
          note: `Check whether ${existing.job.company} received the application for ${existing.job.title}.`,
          dueOn: due,
        },
      });
      await tx.application.update({ where: { id }, data: { status: 'submitted' } });
      await this.record(tx, {
        userId,
        applicationId: id,
        kind: 'confirmed',
        title: `Confirmed ${existing.job.title} was submitted`,
        detail: `${existing.job.company}. Evidence: ${input.evidence.trim()} A follow-up is due ${due}.`,
        outcome: 'completed',
      });
    });
    return this.get(userId, id);
  }

  async interview(userId: string, id: string) {
    const existing = await this.load(userId, id);
    if (!existing) return null;
    const decision = markInterview(existing.status);
    this.ensure(decision);
    await this.transaction(async (tx) => {
      await tx.application.update({ where: { id }, data: { status: decision.status } });
      await this.record(tx, {
        userId,
        applicationId: id,
        kind: 'interview',
        title: `Recorded an interview for ${existing.job.title}`,
        detail: `${existing.job.company}. The interview was recorded after a confirmed submission.`,
        outcome: 'completed',
      });
    });
    return this.get(userId, id);
  }

  async withdraw(userId: string, id: string) {
    const existing = await this.load(userId, id);
    if (!existing) return null;
    const decision = withdraw(existing.status);
    this.ensure(decision);
    await this.transaction(async (tx) => {
      await tx.application.update({ where: { id }, data: { status: decision.status } });
      await this.record(tx, {
        userId,
        applicationId: id,
        kind: 'withdrawn',
        title: `Withdrew ${existing.job.title}`,
        detail: `${existing.job.company}. The application was withdrawn. Earlier records stay in the history.`,
        outcome: 'attention',
      });
    });
    return this.get(userId, id);
  }

  async document(userId: string, id: string, kind: 'cv' | 'letter') {
    const row = await this.prisma.application.findFirst({
      where: { id, userId },
      include: { job: { select: { company: true, title: true, description: true } } },
    });
    if (!row) return null;
    const profile = await this.prisma.candidateProfile.findUnique({
      where: { userId },
      include: {
        experience: { orderBy: { sortOrder: 'asc' } },
        education: { orderBy: { sortOrder: 'asc' } },
        projects: { orderBy: { sortOrder: 'asc' } },
      },
    });
    if (kind === 'letter') {
      return {
        bytes: renderTextPdf({
          heading: profile?.name.trim() || 'Cover letter',
          subtitle: `${row.job.company} - ${row.job.title}`,
          body: row.coverLetter,
        }),
        filename: letterFileName(profile?.name ?? ''),
      };
    }
    const posting = `${row.job.title}\n${row.job.description}`;
    return {
      bytes: renderResumePdf({
        name: profile?.name ?? '',
        headline: profile?.headline ?? '',
        email: profile?.email ?? '',
        phone: profile?.phone ?? '',
        location: profile?.location ?? '',
        summary: profile?.summary ?? '',
        skills: skillsForPosting(profile?.skills ?? [], posting),
        experience: (profile?.experience ?? []).map((role) => ({
          title: role.title,
          company: role.company,
          dates: role.dates,
          summary: role.summary,
        })),
        education: (profile?.education ?? []).map((item) => ({
          credential: item.credential,
          school: item.school,
          year: item.year,
        })),
        projects: (profile?.projects ?? []).map((item) => ({
          name: item.name,
          summary: item.summary,
        })),
        workAuthorization: profile?.workAuthorization ?? '',
        locationConstraints: profile?.locationConstraints ?? '',
      }),
      filename: cvFileName(profile?.name ?? ''),
    };
  }

  async followUps(userId: string) {
    const rows = await this.prisma.followUp.findMany({
      where: { userId, completedAt: null },
      orderBy: { dueOn: 'asc' },
      include: { application: { include: { job: { select: { title: true, company: true } } } } },
    });
    return rows.map((row) => ({
      id: row.id,
      applicationId: row.applicationId,
      title: row.title,
      due: row.dueOn,
      note: row.note,
      company: row.application.job.company,
      role: row.application.job.title,
    }));
  }

  async updateFollowUp(userId: string, id: string, input: UpdateFollowUpDto) {
    const existing = await this.prisma.followUp.findFirst({ where: { id, userId } });
    if (!existing) return null;
    if (input.due !== undefined && !this.isCalendarDate(input.due)) {
      throw new BadRequestException('Use a real calendar date for the reminder.');
    }
    const saved = await this.prisma.followUp.update({
      where: { id: existing.id },
      data: {
        ...(input.note === undefined ? {} : { note: input.note }),
        ...(input.due === undefined ? {} : { dueOn: input.due }),
        ...(input.completed === undefined
          ? {}
          : { completedAt: input.completed ? new Date() : null }),
      },
      include: { application: { include: { job: { select: { title: true, company: true } } } } },
    });
    return {
      id: saved.id,
      applicationId: saved.applicationId,
      title: saved.title,
      due: saved.dueOn,
      note: saved.note,
      company: saved.application.job.company,
      role: saved.application.job.title,
      completedAt: saved.completedAt?.toISOString() ?? null,
    };
  }

  private async load(userId: string, id: string) {
    return this.prisma.application.findFirst({
      where: { id, userId },
      include: applicationInclude,
    });
  }

  private async eligibility(
    userId: string,
    job: LoadedApplication['job'],
  ): Promise<Eligibility> {
    const context = await this.matching.context(userId);
    return this.matching.evaluate(context, job).eligibility;
  }

  private ensure(decision: { ok: true; status: string } | { ok: false; error: string }): asserts decision is {
    ok: true;
    status: 'preparing' | 'approved' | 'saved' | 'submission_attempted' | 'submitted' | 'interview' | 'rejected' | 'withdrawn';
  } {
    if (!decision.ok) throw new BadRequestException(decision.error);
  }

  private transaction<T>(work: (tx: Tx) => Promise<T>) {
    return this.prisma.$transaction((tx) => work(tx as unknown as Tx));
  }

  private async record(
    tx: Tx,
    input: {
      userId: string;
      applicationId: string;
      kind: string;
      title: string;
      detail: string;
      outcome: string;
    },
  ) {
    await tx.applicationEvent.create({
      data: {
        applicationId: input.applicationId,
        kind: input.kind,
        detail: input.detail,
      },
    });
    await tx.activityEvent.create({
      data: {
        userId: input.userId,
        title: input.title,
        detail: input.detail,
        outcome: input.outcome,
      },
    });
  }

  private isCalendarDate(value: string) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return false;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  }

  private async toDetail(row: LoadedApplication) {
    const job = await this.discovery.getJob(row.userId, row.jobId);
    const followUp = row.followUps[0];
    return {
      id: row.id,
      jobId: row.jobId,
      status: row.status,
      cv: row.cv,
      coverLetter: row.coverLetter,
      answers: (Array.isArray(row.answers) ? row.answers : []) as DraftAnswer[],
      missingInformation: row.missing,
      job,
      history: row.events.map((event) => ({
        id: event.id,
        kind: event.kind,
        detail: event.detail,
        at: event.createdAt.toISOString(),
      })),
      submissions: row.submissions.map((item) => ({
        id: item.id,
        outcome: item.outcome,
        note: item.note,
        evidence: item.evidence,
        at: item.createdAt.toISOString(),
      })),
      followUp: followUp
        ? {
            id: followUp.id,
            applicationId: followUp.applicationId,
            title: followUp.title,
            due: followUp.dueOn,
            note: followUp.note,
          }
        : null,
    };
  }
}
