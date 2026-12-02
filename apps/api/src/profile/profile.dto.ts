import { Type } from 'class-transformer';
import {
  IsArray,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

export class ExperienceDto {
  @IsOptional()
  @IsString()
  id?: string;

  @IsString()
  title!: string;

  @IsString()
  company!: string;

  @IsString()
  dates!: string;

  @IsString()
  summary!: string;
}

export class EducationDto {
  @IsOptional()
  @IsString()
  id?: string;

  @IsString()
  credential!: string;

  @IsString()
  school!: string;

  @IsString()
  year!: string;
}

export class ProjectDto {
  @IsOptional()
  @IsString()
  id?: string;

  @IsString()
  name!: string;

  @IsString()
  summary!: string;
}

export class UpdateProfileDto {
  @IsString()
  name!: string;

  @IsString()
  email!: string;

  @IsString()
  phone!: string;

  @IsString()
  location!: string;

  @IsString()
  headline!: string;

  @IsString()
  summary!: string;

  @IsString()
  workAuthorization!: string;

  @IsString()
  locationConstraints!: string;

  @IsArray()
  @IsString({ each: true })
  skills!: string[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ExperienceDto)
  experience!: ExperienceDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EducationDto)
  education!: EducationDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProjectDto)
  projects!: ProjectDto[];
}
