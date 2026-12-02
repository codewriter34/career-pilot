import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  CreateSearchProfileDto,
  UpdateSearchProfileDto,
} from './search-profile.dto';
import { SearchProfilesService } from './search-profiles.service';

@Controller('search-profiles')
@UseGuards(JwtAuthGuard)
export class SearchProfilesController {
  constructor(private readonly searches: SearchProfilesService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.searches.list(user.id);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() body: CreateSearchProfileDto) {
    return this.searches.create(user.id, body);
  }

  @Put(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: UpdateSearchProfileDto,
  ) {
    return this.searches.update(user.id, id, body);
  }
}
