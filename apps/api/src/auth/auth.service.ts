import {
  ConflictException,
  Injectable,
  Logger,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { CookieOptions } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { hashPassword, verifyPassword } from './password';

export const TOKEN_COOKIE = 'careerpilot_token';

type TokenPayload = { sub: string };

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async onModuleInit() {
    const email = process.env.SEED_EMAIL?.trim().toLowerCase();
    const password = process.env.SEED_PASSWORD;
    if (!email || !password) {
      this.logger.warn(
        'SEED_EMAIL and SEED_PASSWORD are unset, so no local account was created.',
      );
      return;
    }
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) return;
    await this.prisma.user.create({
      data: {
        email,
        passwordHash: await hashPassword(password),
        profile: { create: {} },
      },
    });
    this.logger.log(`Created the local account ${email}.`);
  }

  async register(input: {
    email: string;
    password: string;
    name: string;
    location: string;
    titles: string;
    skills: string;
    workplace: string;
    workAuthorization: string;
    locations?: string;
    excluded?: string;
  }) {
    const email = input.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('An account with that email already exists.');
    }
    const skills = splitList(input.skills);
    const titles = input.titles.trim();
    const headline = splitList(titles)[0] ?? '';
    const places = input.locations?.trim() ?? '';
    const searchLocations =
      input.workplace === 'remote'
        ? ['Remote', places].filter(Boolean).join(', ')
        : places || input.location.trim();
    const user = await this.prisma.user.create({
      data: {
        email,
        passwordHash: await hashPassword(input.password),
        profile: {
          create: {
            name: input.name.trim(),
            email,
            location: input.location.trim(),
            headline,
            skills,
            workAuthorization: input.workAuthorization.trim(),
            locationConstraints: places,
          },
        },
        searchProfiles: {
          create: {
            name: 'My search',
            titles,
            keywords: skills.join(', '),
            locations: searchLocations,
            workplace: input.workplace,
            excluded: input.excluded?.trim() ?? '',
            enabled: true,
          },
        },
      },
    });
    const token = await this.jwt.signAsync({ sub: user.id } satisfies TokenPayload);
    return { token, id: user.id, email: user.email };
  }

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    const valid = user
      ? await verifyPassword(password, user.passwordHash)
      : false;
    if (!user || !valid) {
      throw new UnauthorizedException('Email or password is wrong.');
    }
    const token = await this.jwt.signAsync({ sub: user.id } satisfies TokenPayload);
    return { token, id: user.id, email: user.email };
  }

  async userFromToken(token: string | undefined) {
    if (!token) return null;
    try {
      const payload = await this.jwt.verifyAsync<TokenPayload>(token);
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        select: { id: true, email: true },
      });
      return user;
    } catch {
      return null;
    }
  }

  cookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    };
  }
}

function splitList(value: string) {
  return [
    ...new Set(
      value
        .split(/[,;\n|/]+/)
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];
}
