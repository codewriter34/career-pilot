import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { extractProfile } from './cv-extract';
import { textFromCv } from './cv-text';
import { mergeExtracted, profileQuestions, type ProfileFacts } from './profile-gaps';
import { UpdateProfileDto } from './profile.dto';

const include = {
  experience: { orderBy: { sortOrder: 'asc' as const } },
  education: { orderBy: { sortOrder: 'asc' as const } },
  projects: { orderBy: { sortOrder: 'asc' as const } },
};

@Injectable()
export class ProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async get(userId: string) {
    const profile = await this.prisma.candidateProfile.upsert({
      where: { userId },
      create: { userId },
      update: {},
      include,
    });
    return this.toCandidate(profile);
  }

  async importText(userId: string, buffer: Buffer, format: 'PDF' | 'DOCX') {
    let text = '';
    try {
      text = await textFromCv(buffer, format);
    } catch {
      throw new BadRequestException('The file could not be read. Use a text PDF or DOCX.');
    }
    const current = await this.get(userId);
    if (!text.trim()) {
      return {
        profile: current,
        filled: [] as string[],
        missing: profileQuestions(current),
        readable: false,
      };
    }
    const merged = mergeExtracted(current, extractProfile(text));
    const profile =
      merged.filled.length === 0 ? current : await this.update(userId, this.toDto(merged.profile));
    return {
      profile,
      filled: merged.filled,
      missing: profileQuestions(profile),
      readable: true,
    };
  }

  async update(userId: string, input: UpdateProfileDto) {
    return this.prisma.$transaction(async (tx) => {
      const profile = await tx.candidateProfile.upsert({
        where: { userId },
        create: { userId, ...this.scalars(input) },
        update: this.scalars(input),
      });
      await tx.experience.deleteMany({ where: { profileId: profile.id } });
      await tx.education.deleteMany({ where: { profileId: profile.id } });
      await tx.project.deleteMany({ where: { profileId: profile.id } });
      if (input.experience.length) {
        await tx.experience.createMany({
          data: input.experience.map((item, index) => ({
            profileId: profile.id,
            title: item.title,
            company: item.company,
            dates: item.dates,
            summary: item.summary,
            sortOrder: index,
          })),
        });
      }
      if (input.education.length) {
        await tx.education.createMany({
          data: input.education.map((item, index) => ({
            profileId: profile.id,
            credential: item.credential,
            school: item.school,
            year: item.year,
            sortOrder: index,
          })),
        });
      }
      if (input.projects.length) {
        await tx.project.createMany({
          data: input.projects.map((item, index) => ({
            profileId: profile.id,
            name: item.name,
            summary: item.summary,
            sortOrder: index,
          })),
        });
      }
      const saved = await tx.candidateProfile.findUniqueOrThrow({
        where: { id: profile.id },
        include,
      });
      return this.toCandidate(saved);
    });
  }

  private toDto(profile: ProfileFacts): UpdateProfileDto {
    return {
      name: profile.name,
      email: profile.email,
      phone: profile.phone,
      location: profile.location,
      headline: profile.headline,
      summary: profile.summary,
      workAuthorization: profile.workAuthorization,
      locationConstraints: profile.locationConstraints,
      skills: profile.skills,
      experience: profile.experience.map((item) => ({
        title: item.title,
        company: item.company,
        dates: item.dates,
        summary: item.summary,
      })),
      education: profile.education.map((item) => ({
        credential: item.credential,
        school: item.school,
        year: item.year,
      })),
      projects: profile.projects.map((item) => ({
        name: item.name,
        summary: item.summary,
      })),
    };
  }

  private scalars(input: UpdateProfileDto) {
    return {
      name: input.name,
      email: input.email,
      phone: input.phone,
      location: input.location,
      headline: input.headline,
      summary: input.summary,
      workAuthorization: input.workAuthorization,
      locationConstraints: input.locationConstraints,
      skills: input.skills.map((skill) => skill.trim()).filter(Boolean),
    };
  }

  private toCandidate(profile: {
    name: string;
    email: string;
    phone: string;
    location: string;
    headline: string;
    summary: string;
    workAuthorization: string;
    locationConstraints: string;
    skills: string[];
    experience: {
      id: string;
      title: string;
      company: string;
      dates: string;
      summary: string;
    }[];
    education: {
      id: string;
      credential: string;
      school: string;
      year: string;
    }[];
    projects: { id: string; name: string; summary: string }[];
  }) {
    return {
      name: profile.name,
      email: profile.email,
      phone: profile.phone,
      location: profile.location,
      headline: profile.headline,
      summary: profile.summary,
      workAuthorization: profile.workAuthorization,
      locationConstraints: profile.locationConstraints,
      skills: profile.skills,
      experience: profile.experience.map((item) => ({
        id: item.id,
        title: item.title,
        company: item.company,
        dates: item.dates,
        summary: item.summary,
      })),
      education: profile.education.map((item) => ({
        id: item.id,
        credential: item.credential,
        school: item.school,
        year: item.year,
      })),
      projects: profile.projects.map((item) => ({
        id: item.id,
        name: item.name,
        summary: item.summary,
      })),
    };
  }
}
