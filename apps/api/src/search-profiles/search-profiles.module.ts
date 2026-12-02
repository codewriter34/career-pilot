import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { SearchProfilesController } from './search-profiles.controller';
import { SearchProfilesService } from './search-profiles.service';

@Module({
  imports: [AuthModule],
  controllers: [SearchProfilesController],
  providers: [SearchProfilesService],
})
export class SearchProfilesModule {}
