import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Put,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  ApproveApplicationDto,
  AttemptDto,
  ConfirmSubmissionDto,
  UpdateApplicationDto,
  UpdateFollowUpDto,
} from './application.dto';
import { ApplicationsService } from './applications.service';

@Controller()
@UseGuards(JwtAuthGuard)
export class ApplicationsController {
  constructor(private readonly applications: ApplicationsService) {}

  @Get('applications')
  list(@CurrentUser() user: AuthUser) {
    return this.applications.list(user.id);
  }

  @Get('follow-ups')
  followUps(@CurrentUser() user: AuthUser) {
    return this.applications.followUps(user.id);
  }

  @Put('follow-ups/:id')
  async updateFollowUp(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: UpdateFollowUpDto,
  ) {
    const saved = await this.applications.updateFollowUp(user.id, id, body);
    if (!saved) throw new NotFoundException('Follow-up not found.');
    return saved;
  }

  @Get('applications/:id')
  async get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const found = await this.applications.get(user.id, id);
    if (!found) throw new NotFoundException('Application not found.');
    return found;
  }

  @Get('applications/:id/cv.pdf')
  async cvPdf(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.file(user.id, id, 'cv');
  }

  @Get('applications/:id/letter.pdf')
  async letterPdf(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.file(user.id, id, 'letter');
  }

  @Post('jobs/:jobId/application')
  async prepare(@CurrentUser() user: AuthUser, @Param('jobId') jobId: string) {
    const created = await this.applications.prepare(user.id, jobId);
    if (!created) throw new NotFoundException('Role not found.');
    return created;
  }

  @Put('applications/:id')
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: UpdateApplicationDto,
  ) {
    const saved = await this.applications.update(user.id, id, body);
    if (!saved) throw new NotFoundException('Application not found.');
    return saved;
  }

  @Post('applications/:id/approve')
  async approve(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: ApproveApplicationDto,
  ) {
    const saved = await this.applications.approve(user.id, id, body);
    if (!saved) throw new NotFoundException('Application not found.');
    return saved;
  }

  @Post('applications/:id/reject')
  async reject(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const saved = await this.applications.reject(user.id, id);
    if (!saved) throw new NotFoundException('Application not found.');
    return saved;
  }

  @Post('applications/:id/save')
  async save(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const saved = await this.applications.saveForLater(user.id, id);
    if (!saved) throw new NotFoundException('Application not found.');
    return saved;
  }

  @Post('applications/:id/reopen')
  async reopen(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const saved = await this.applications.reopen(user.id, id);
    if (!saved) throw new NotFoundException('Application not found.');
    return saved;
  }

  @Post('applications/:id/attempts')
  async attempt(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: AttemptDto,
  ) {
    const saved = await this.applications.attempt(user.id, id, body);
    if (!saved) throw new NotFoundException('Application not found.');
    return saved;
  }

  @Post('applications/:id/confirm')
  async confirm(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: ConfirmSubmissionDto,
  ) {
    const saved = await this.applications.confirm(user.id, id, body);
    if (!saved) throw new NotFoundException('Application not found.');
    return saved;
  }

  @Post('applications/:id/interview')
  async interview(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const saved = await this.applications.interview(user.id, id);
    if (!saved) throw new NotFoundException('Application not found.');
    return saved;
  }

  @Post('applications/:id/withdraw')
  async withdraw(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const saved = await this.applications.withdraw(user.id, id);
    if (!saved) throw new NotFoundException('Application not found.');
    return saved;
  }

  private async file(userId: string, id: string, kind: 'cv' | 'letter') {
    const file = await this.applications.document(userId, id, kind);
    if (!file) throw new NotFoundException('Application not found.');
    return new StreamableFile(file.bytes, {
      type: 'application/pdf',
      disposition: `attachment; filename="${file.filename}"`,
    });
  }
}
