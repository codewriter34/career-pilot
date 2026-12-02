import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { inspectUpload } from '../documents/document-policy';
import { DocumentsService } from '../documents/documents.service';
import { UpdateProfileDto } from './profile.dto';
import { ProfileService } from './profile.service';

type UploadFile = {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
};

@Controller('profile')
@UseGuards(JwtAuthGuard)
export class ProfileController {
  constructor(
    private readonly profiles: ProfileService,
    private readonly documents: DocumentsService,
  ) {}

  @Get()
  get(@CurrentUser() user: AuthUser) {
    return this.profiles.get(user.id);
  }

  @Put()
  update(@CurrentUser() user: AuthUser, @Body() body: UpdateProfileDto) {
    return this.profiles.update(user.id, body);
  }

  @Post('import')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  async importUpload(@CurrentUser() user: AuthUser, @UploadedFile() file?: UploadFile) {
    if (!file) throw new BadRequestException('Choose a PDF or DOCX file.');
    const inspected = inspectUpload(file);
    if (!inspected.ok) throw new BadRequestException(inspected.message);
    const document = await this.documents.add(user.id, file);
    const imported = await this.profiles.importText(user.id, file.buffer, inspected.format);
    return { document, ...imported };
  }

  @Post('import/:id')
  async importStored(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const file = await this.documents.read(user.id, id);
    return this.profiles.importText(user.id, file.buffer, file.format);
  }
}
