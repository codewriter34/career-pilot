import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { IsBoolean, IsIn, IsOptional } from 'class-validator';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DiscoveryService } from './discovery.service';

class SourceDto {
  @IsBoolean()
  enabled!: boolean;
}

class AgentDto {
  @IsOptional()
  @IsBoolean()
  paused?: boolean;

  @IsOptional()
  @IsIn(['six-hours', 'weekday-morning', 'manual'])
  schedule?: string;
}

@Controller()
@UseGuards(JwtAuthGuard)
export class DiscoveryController {
  constructor(private readonly discovery: DiscoveryService) {}

  @Get('jobs')
  jobs(@CurrentUser() user: AuthUser) {
    return this.discovery.listJobs(user.id);
  }

  @Get('jobs/:id')
  async job(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const job = await this.discovery.getJob(user.id, id);
    if (!job) throw new NotFoundException('Job not found.');
    return job;
  }

  @Post('discovery/run')
  run(@CurrentUser() user: AuthUser) {
    return this.discovery.run(user.id);
  }

  @Get('sources')
  sources(@CurrentUser() user: AuthUser) {
    return this.discovery.sources(user.id);
  }

  @Put('sources/:key')
  async setSource(
    @CurrentUser() user: AuthUser,
    @Param('key') key: string,
    @Body() body: SourceDto,
  ) {
    const sources = await this.discovery.setSource(user.id, key, body.enabled);
    if (!sources) throw new NotFoundException('Source not found.');
    return sources;
  }

  @Get('activity')
  activity(@CurrentUser() user: AuthUser) {
    return this.discovery.activity(user.id);
  }

  @Get('dashboard')
  dashboard(@CurrentUser() user: AuthUser) {
    return this.discovery.dashboard(user.id);
  }

  @Get('agent')
  agent(@CurrentUser() user: AuthUser) {
    return this.discovery.agent(user.id);
  }

  @Put('agent')
  updateAgent(@CurrentUser() user: AuthUser, @Body() body: AgentDto) {
    return this.discovery.updateAgent(user.id, body);
  }
}
