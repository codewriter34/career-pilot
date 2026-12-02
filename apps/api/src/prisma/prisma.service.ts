import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  async onModuleInit() {
    await this.$connect();
  }
}

// Inherited Prisma getters are missing on the subclass type. Merging the client
// interface puts application and the other models back on PrismaService.
export interface PrismaService extends PrismaClient {}
