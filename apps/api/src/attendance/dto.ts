import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { AttendanceStatus } from '@edutrack/shared';

export class OpenLessonDto {
  @IsString() groupId!: string;
  @IsOptional() @IsString() topic?: string;
  @IsOptional() @IsString() startTime?: string;
}

export class MarkAttendanceDto {
  @IsString() studentId!: string;
  @IsEnum(AttendanceStatus) status!: AttendanceStatus;
  @IsOptional() @IsInt() @Min(0) lateMinutes?: number;
  @IsOptional() @IsString() comment?: string;
}

export class MarkBatchDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => MarkAttendanceDto)
  marks!: MarkAttendanceDto[];
}
