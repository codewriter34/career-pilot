import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TextRequirementProvider } from './requirements';
import { scoreJob, type MatchJob, type MatchProfile, type MatchSearch } from './score';

@Injectable()
export class MatchingService {
  private readonly requirements = new TextRequirementProvider();

  constructor(private readonly prisma: PrismaService) {}

  async context(userId: string) {
    const [profile, searches] = await Promise.all([
      this.prisma.candidateProfile.findUnique({
        where: { userId },
        include: { experience: { orderBy: { sortOrder: 'asc' } } },
      }),
      this.prisma.searchProfile.findMany({ where: { userId, enabled: true } }),
    ]);
    return {
      profile: this.profileFrom(profile),
      searches: searches.map((item) => this.searchFrom(item)),
    };
  }

  evaluate(
    context: { profile: MatchProfile; searches: MatchSearch[] },
    job: MatchJob,
  ) {
    return scoreJob(
      context.profile,
      context.searches,
      job,
      this.requirements.extract(`${job.title}\n${job.description}`),
    );
  }

  private profileFrom(
    profile: {
      location: string;
      headline: string;
      workAuthorization: string;
      locationConstraints: string;
      skills: string[];
      experience: { title: string; dates: string }[];
    } | null,
  ): MatchProfile {
    return {
      location: profile?.location ?? '',
      headline: profile?.headline ?? '',
      workAuthorization: profile?.workAuthorization ?? '',
      locationConstraints: profile?.locationConstraints ?? '',
      skills: profile?.skills ?? [],
      experience: (profile?.experience ?? []).map((item) => ({
        title: item.title,
        dates: item.dates,
      })),
    };
  }

  private searchFrom(item: {
    titles: string;
    keywords: string;
    locations: string;
    workplace: string;
    employmentType: string;
    seniority: string;
    salary: string;
    excluded: string;
  }): MatchSearch {
    return {
      titles: item.titles,
      keywords: item.keywords,
      locations: item.locations,
      workplace: item.workplace,
      employmentType: item.employmentType,
      seniority: item.seniority,
      salary: item.salary,
      excluded: item.excluded,
    };
  }
}
