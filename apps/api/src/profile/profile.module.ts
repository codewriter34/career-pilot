import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DocumentsModule } from '../documents/documents.module';
import { ProfileController } from './profile.controller';
import { ProfileService } from './profile.service';

@Module({
  imports: [AuthModule, DocumentsModule],
  controllers: [ProfileController],
  providers: [ProfileService],
})
export class ProfileModule {}
