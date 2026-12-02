import { Injectable } from '@nestjs/common';
import { MatchingService } from '../matching/matching.service';
import type { MatchResult } from '../matching/score';
import { PrismaService } from '../prisma/prisma.service';
import {
  canonicalUrl,
  freshSince,
  isDuplicate,
  isRecentPosting,
  locationMatches,
  searchLocationTokens,
  looseFingerprint,
  searchTerms,
  type RawJob,
  type Workplace,
} from './discovery-policy';
import { sourceCatalog } from './sources';

@Injectable()
export class DiscoveryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly matching: MatchingService,
  ) {}

  async listJobs(userId: string) {
    const [jobs, context] = await Promise.all([
      this.prisma.job.findMany({
        where: { userId, discoveredAt: { gte: freshSince() } },
        orderBy: { discoveredAt: 'desc' },
      }),
      this.matching.context(userId),
    ]);
    return jobs.map((job) => this.toView(job, this.matching.evaluate(context, job)));
  }

  async getJob(userId: string, id: string) {
    const job = await this.prisma.job.findFirst({ where: { id, userId } });
    if (!job) return null;
    const context = await this.matching.context(userId);
    return this.toView(job, this.matching.evaluate(context, job));
  }

  async sources(userId: string) {
    const saved = await this.prisma.jobSourceSetting.findMany({ where: { userId } });
    const enabled = new Map(saved.map((item) => [item.key, item.enabled]));
    return sourceCatalog.map((source) => ({
      id: source.key,
      name: source.name,
      detail: source.detail,
      enabled: enabled.get(source.key) ?? true,
    }));
  }

  async setSource(userId: string, key: string, enabled: boolean) {
    const known = sourceCatalog.find((source) => source.key === key);
    if (!known) return null;
    await this.prisma.jobSourceSetting.upsert({
      where: { userId_key: { userId, key } },
      create: { userId, key, enabled },
      update: { enabled },
    });
    return this.sources(userId);
  }

  async agent(userId: string) {
    const setting = await this.prisma.agentSetting.upsert({
      where: { userId },
      create: { userId },
      update: {},
    });
    return { paused: setting.paused, schedule: setting.schedule };
  }

  async updateAgent(userId: string, input: { paused?: boolean; schedule?: string }) {
    const setting = await this.prisma.agentSetting.upsert({
      where: { userId },
      create: {
        userId,
        paused: input.paused ?? false,
        schedule: input.schedule ?? 'six-hours',
      },
      update: {
        ...(input.paused === undefined ? {} : { paused: input.paused }),
        ...(input.schedule === undefined ? {} : { schedule: input.schedule }),
      },
    });
    return { paused: setting.paused, schedule: setting.schedule };
  }

  async activity(userId: string) {
    const events = await this.prisma.activityEvent.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
    return events.map((event) => ({
      id: event.id,
      at: event.createdAt.toISOString(),
      title: event.title,
      detail: event.detail,
      outcome: event.outcome,
    }));
  }

  async dashboard(userId: string) {
    const [profile, jobs, activity, applicationCount, followUpCount] = await Promise.all([
      this.prisma.candidateProfile.findUnique({ where: { userId } }),
      this.prisma.job.groupBy({
        by: ['sourceName'],
        where: { userId, discoveredAt: { gte: freshSince() } },
        _count: { _all: true },
      }),
      this.activity(userId),
      this.prisma.application.count({ where: { userId } }),
      this.prisma.followUp.count({ where: { userId, completedAt: null } }),
    ]);
    const counts = Object.fromEntries(
      jobs.map((row) => [row.sourceName, row._count._all]),
    );
    return {
      name: profile?.name ?? '',
      jobCount: jobs.reduce((sum, row) => sum + row._count._all, 0),
      sources: counts,
      applicationCount,
      followUpCount,
      latest: activity[0] ?? null,
    };
  }

  async run(userId: string) {
    const agent = await this.agent(userId);
    if (agent.paused) {
      return { added: 0, found: 0, message: 'Discovery is paused.' };
    }
    const profiles = await this.prisma.searchProfile.findMany({
      where: { userId, enabled: true },
    });
    if (profiles.length === 0) {
      return {
        added: 0,
        found: 0,
        message: 'Add an enabled search profile before discovering roles.',
      };
    }
    const settings = await this.sources(userId);
    const active = sourceCatalog.filter((source) =>
      settings.some((item) => item.id === source.key && item.enabled),
    );
    const existing = await this.prisma.job.findMany({
      where: { userId },
      select: { url: true, company: true, title: true },
    });
    const seenUrls = new Set(existing.map((job) => canonicalUrl(job.url)));
    const seenRoles = new Set(
      existing.map((job) => looseFingerprint(job.company, job.title)),
    );

    let found = 0;
    let added = 0;
    const notes: string[] = [];

    for (const profile of profiles) {
      const hasQuery = [profile.titles, profile.keywords, profile.locations, profile.workplace].some(
        (value) => value.trim().length > 0,
      );
      if (!hasQuery) {
        notes.push(`${profile.name}: skipped until it has titles or a place`);
        continue;
      }
      const terms = searchTerms(profile.titles, profile.keywords);
      const places = searchLocationTokens(profile.locations, profile.workplace);
      for (const source of active) {
        try {
          const jobs = await source.search(terms);
          const fitting = jobs.filter(
            (job) =>
              isRecentPosting(job.discoveredAt) &&
              locationMatches(job.location, job.workplace, places),
          );
          found += fitting.length;
          for (const job of fitting) {
            if (isDuplicate(job, seenUrls, seenRoles)) continue;
            try {
              await this.prisma.job.create({
                data: {
                  userId,
                  sourceKey: job.sourceKey,
                  sourceName: job.sourceName,
                  externalId: job.externalId,
                  company: job.company,
                  title: job.title,
                  location: job.location,
                  workplace: job.workplace,
                  url: job.url,
                  description: job.description,
                  discoveredAt: this.when(job.discoveredAt),
                  fingerprint: looseFingerprint(job.company, job.title),
                },
              });
              added += 1;
            } catch {
              // Another run stored this posting first.
            }
          }
          notes.push(`${source.name}: ${fitting.length} matching roles`);
        } catch (error) {
          const message = error instanceof Error ? error.message : 'request failed';
          notes.push(`${source.name} failed: ${message}`);
        }
      }
    }

    const detail =
      notes.join('. ') || 'No enabled sources ran.';
    await this.prisma.activityEvent.create({
      data: {
        userId,
        title: added > 0 ? `Found ${added} new roles` : 'Discovery finished',
        detail: `${detail}. ${added} new, ${found} matched the search.`,
        outcome: notes.some((note) => note.includes('failed')) ? 'attention' : 'completed',
      },
    });
    return { added, found, message: detail };
  }

  private when(value: string) {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  }

  private toView(
    job: {
      id: string;
      company: string;
      title: string;
      location: string;
      workplace: string;
      sourceName: string;
      discoveredAt: Date;
      url: string;
      description: string;
    },
    match: MatchResult,
  ) {
    const workplace = (['remote', 'hybrid', 'onsite'].includes(job.workplace)
      ? job.workplace
      : 'onsite') as Workplace;
    return {
      id: job.id,
      company: job.company,
      title: job.title,
      location: job.location,
      workplace,
      source: job.sourceName,
      discoveredAt: job.discoveredAt.toISOString(),
      url: job.url,
      score: match.score,
      band: match.band,
      eligibility: match.eligibility,
      summary: match.summary,
      matchedSkills: match.matchedSkills,
      missingSkills: match.missingSkills,
      locationNote: match.locationNote,
      remoteNote: match.remoteNote,
      authorizationNote: match.authorizationNote,
      recommendation: match.recommendation,
      recommendationReason: match.recommendationReason,
      description: job.description || 'The source did not include a description.',
    };
  }
}
