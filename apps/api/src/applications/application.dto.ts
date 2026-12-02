import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class AnswerDto {
  @IsString()
  id!: string;

  @IsString()
  question!: string;

  @IsString()
  answer!: string;

  @IsOptional()
  @IsBoolean()
  needsReview?: boolean;
}

export class UpdateApplicationDto {
  @IsString()
  cv!: string;

  @IsString()
  coverLetter!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AnswerDto)
  answers!: AnswerDto[];
}

export class ApproveApplicationDto {
  @IsOptional()
  @IsBoolean()
  acknowledgeUncertain?: boolean;
}

export class AttemptDto {
  @IsIn(['attempted', 'failed'])
  result!: 'attempted' | 'failed';

  @IsString()
  @MinLength(1)
  note!: string;
}

export class ConfirmSubmissionDto {
  @IsString()
  @MinLength(1)
  evidence!: string;
}

export class UpdateFollowUpDto {
  @IsOptional()
  @IsString()
  note?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  due?: string;

  @IsOptional()
  @IsBoolean()
  completed?: boolean;
}
