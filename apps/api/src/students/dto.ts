import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { StudentStatus } from '@edutrack/shared';

export class InlineParentDto {
  @IsString() fullName!: string;
  @IsString() phone!: string;
  @IsOptional() @IsString() additionalPhone?: string;
  @IsOptional() @IsString() telegramId?: string;
}

export class CreateStudentDto {
  @IsString() fullName!: string;
  @IsOptional() @IsDateString() birthDate?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() groupId?: string;
  @IsOptional() @IsDateString() startDate?: string;
  @IsOptional() @IsEnum(StudentStatus) status?: StudentStatus;

  // привязать существующего родителя…
  @IsOptional() @IsString() parentId?: string;
  // …или создать нового
  @IsOptional() @ValidateNested() @Type(() => InlineParentDto) parent?: InlineParentDto;
}

export class UpdateStudentDto {
  @IsOptional() @IsString() fullName?: string;
  @IsOptional() @IsDateString() birthDate?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() groupId?: string;
  @IsOptional() @IsString() parentId?: string;
  @IsOptional() @IsDateString() startDate?: string;
  @IsOptional() @IsEnum(StudentStatus) status?: StudentStatus;
}
