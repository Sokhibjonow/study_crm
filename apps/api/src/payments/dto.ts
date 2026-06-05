import { Type } from 'class-transformer';
import { IsDateString, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CreatePaymentDto {
  @IsString() studentId!: string;
  @Type(() => Number) @IsNumber() @Min(0) amount!: number;
  @IsDateString() dueDate!: string;
  @IsString() period!: string; // "2026-06"
}

export class MarkPaidDto {
  @IsOptional() @IsString() method?: string;
}
