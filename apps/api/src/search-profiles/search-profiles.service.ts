import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateSearchProfileDto,
  UpdateSearchProfileDto,
} from './search-profile.dto';

const select = {
  id: true,
  name: true,
  titles: true,
  keywords: true,
  locations: true,
  workplace: true,
  employmentType: true,
  seniority: true,
  salary: true,
  sponsorship: true,
  excluded: true,
  enabled: true,
} as const;

@Injectable()
export class SearchProfilesService {
  constructor(private readonly prisma: PrismaService) {}

  list(userId: string) {
    return this.prisma.searchProfile.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      select,
    });
  }

  create(userId: string, input: CreateSearchProfileDto) {
    const name = input.name?.trim() || 'New search profile';
    return this.prisma.searchProfile.create({
      data: { userId, name },
      select,
    });
  }

  async update(userId: string, id: string, input: UpdateSearchProfileDto) {
    const result = await this.prisma.searchProfile.updateMany({
      where: { id, userId },
      data: {
        name: input.name.trim() || 'Untitled search',
        titles: input.titles,
        keywords: input.keywords,
        locations: input.locations,
        workplace: input.workplace,
        employmentType: input.employmentType,
        seniority: input.seniority,
        salary: input.salary,
        sponsorship: input.sponsorship,
        excluded: input.excluded,
        enabled: input.enabled,
      },
    });
    if (result.count === 0) throw new NotFoundException('Search profile not found.');
    return this.prisma.searchProfile.findFirstOrThrow({
      where: { id, userId },
      select,
    });
  }
}
