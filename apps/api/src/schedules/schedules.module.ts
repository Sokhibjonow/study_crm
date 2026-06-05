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
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { NotificationType, UserRole } from '@edutrack/shared';
import { Roles } from '../common/decorators';
import { RolesGuard } from '../auth/guards';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

class CreateScheduleDto {
  @IsString() groupId!: string;
  @Type(() => Number) @IsInt() @Min(0) @Max(6) weekday!: number;
  @IsString() startTime!: string;
  @IsString() endTime!: string;
  @IsOptional() @IsString() room?: string;
}

@Injectable()
class SchedulesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  list(groupId?: string) {
    return this.prisma.schedule.findMany({
      where: { groupId },
      include: { group: { select: { name: true } } },
      orderBy: [{ groupId: 'asc' }, { weekday: 'asc' }],
    });
  }

  async create(dto: CreateScheduleDto) {
    const schedule = await this.prisma.schedule.create({ data: dto });
    await this.notifyGroupParents(dto.groupId);
    return schedule;
  }

  async remove(id: string) {
    const schedule = await this.prisma.schedule.delete({ where: { id } });
    await this.notifyGroupParents(schedule.groupId);
    return schedule;
  }

  private async notifyGroupParents(groupId: string) {
    const students = await this.prisma.student.findMany({
      where: { groupId, parentId: { not: null } },
      select: { parentId: true },
    });
    const parentIds = [...new Set(students.map((s) => s.parentId as string))];
    for (const parentId of parentIds) {
      await this.notifications.notifyParent({
        parentId,
        type: NotificationType.SCHEDULE_CHANGED,
      });
    }
  }
}

@Controller('schedules')
@UseGuards(RolesGuard)
class SchedulesController {
  constructor(private readonly schedules: SchedulesService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  list(@Query('groupId') groupId?: string) {
    return this.schedules.list(groupId);
  }

  @Post()
  @Roles(UserRole.ADMIN)
  create(@Body() dto: CreateScheduleDto) {
    return this.schedules.create(dto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  remove(@Param('id') id: string) {
    return this.schedules.remove(id);
  }
}

@Module({ controllers: [SchedulesController], providers: [SchedulesService] })
export class SchedulesModule {}
