import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { DiscoveryService } from './discovery/discovery.service';
import { PrismaService } from './prisma/prisma.service';

const hour = 60 * 60 * 1000;

function due(schedule: string, now: Date) {
  if (schedule === 'manual') return false;
  if (schedule === 'weekday-morning') {
    const day = now.getDay();
    return day >= 1 && day <= 5 && now.getHours() === 8;
  }
  return true;
}

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const discovery = app.get(DiscoveryService);
  const prisma = app.get(PrismaService);
  const tick = async () => {
    const users = await prisma.user.findMany({
      include: { agent: true },
    });
    const now = new Date();
    for (const user of users) {
      if (user.agent?.paused) continue;
      if (!due(user.agent?.schedule ?? 'six-hours', now)) continue;
      await discovery.run(user.id);
    }
  };
  await tick();
  setInterval(() => {
    void tick();
  }, 6 * hour);
}

void bootstrap();
