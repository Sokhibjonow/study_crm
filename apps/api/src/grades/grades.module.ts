import {
  Body,
  Controller,
  Delete,
  Get,
  Injectable,
  Module,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { NotificationType, UserRole } from '@edutrack/shared';
import { Roles } from '../common/decorators';
import { RolesGuard } from '../auth/guards';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

class CreateGradeDto {
  @IsString() studentId!: string;
  @IsString() title!: string;
  @Type(() => Number) @IsNumber() @Min(0) score!: number;
  @Type(() => Number) @IsNumber() @Min(1) @IsOptional() maxScore?: number;
  @IsOptional() @IsString() comment?: string;
}

@Injectable()
class GradesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  list(studentId?: string) {
    return this.prisma.testResult.findMany({
      where: { studentId },
      include: { student: { select: { fullName: true } } },
      orderBy: { date: 'desc' },
    });
  }

  async create(dto: CreateGradeDto) {
    const grade = await this.prisma.testResult.create({
      data: {
        studentId: dto.studentId,
        title: dto.title,
        score: dto.score,
        maxScore: dto.maxScore ?? 100,
        comment: dto.comment,
      },
    });

    const student = await this.prisma.student.findUnique({
      where: { id: dto.studentId },
      select: { parentId: true },
    });
    if (student?.parentId) {
      await this.notifications.notifyParent({
        parentId: student.parentId,
        type: NotificationType.TEST_RESULT,
        vars: { title: dto.title, score: `${dto.score}/${dto.maxScore ?? 100}` },
      });
    }
    return grade;
  }

  remove(id: string) {
    return this.prisma.testResult.delete({ where: { id } });
  }
}

@Controller('grades')
@UseGuards(RolesGuard)
class GradesController {
  constructor(private readonly grades: GradesService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT)
  list(@Query('studentId') studentId?: string) {
    return this.grades.list(studentId);
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  create(@Body() dto: CreateGradeDto) {
    return this.grades.create(dto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  remove(@Param('id') id: string) {
    return this.grades.remove(id);
  }
}

@Module({ controllers: [GradesController], providers: [GradesService] })
export class GradesModule {}
