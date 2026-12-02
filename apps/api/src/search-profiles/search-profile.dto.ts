import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class CreateSearchProfileDto {
  @IsOptional()
  @IsString()
  name?: string;
}

export class UpdateSearchProfileDto {
  @IsOptional()
  @IsString()
  id?: string;

  @IsString()
  name!: string;

  @IsString()
  titles!: string;

  @IsString()
  keywords!: string;

  @IsString()
  locations!: string;

  @IsString()
  workplace!: string;

  @IsString()
  employmentType!: string;

  @IsString()
  seniority!: string;

  @IsString()
  salary!: string;

  @IsString()
  sponsorship!: string;

  @IsString()
  excluded!: string;

  @IsBoolean()
  enabled!: boolean;
}
