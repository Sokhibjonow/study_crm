import {
  Body,
  Controller,
  Get,
  Injectable,
  Module,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { IsOptional, IsString } from 'class-validator';
import { AuthUser, NotificationType, UserRole } from '@edutrack/shared';
import { CurrentUser, Roles } from '../common/decorators';
import { RolesGuard } from '../auth/guards';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

class CreateAnnouncementDto {
  // Пусто → рассылка по всем группам центра
  @IsOptional() @IsString() groupId?: string;
  @IsString() title!: string;
  @IsString() body!: string;
}

@Injectable()
class AnnouncementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  list(groupId?: string) {
    return this.prisma.announcement.findMany({
      where: { groupId },
      include: { group: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  // Объявления для групп детей конкретного родителя
  async forParent(userId: string) {
    const parent = await this.prisma.parent.findUnique({ where: { userId } });
    if (!parent) return [];
    const students = await this.prisma.student.findMany({
      where: { parentId: parent.id, groupId: { not: null } },
      select: { groupId: true },
    });
    const groupIds = [...new Set(students.map((s) => s.groupId as string))];
    return this.prisma.announcement.findMany({
      where: { groupId: { in: groupIds } },
      include: { group: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async create(dto: CreateAnnouncementDto) {
    const groupIds = dto.groupId
      ? [dto.groupId]
      : (await this.prisma.group.findMany({ select: { id: true } })).map((g) => g.id);

    await this.prisma.announcement.createMany({
      data: groupIds.map((groupId) => ({ groupId, title: dto.title, body: dto.body })),
    });

    // Рассылка всем родителям учеников затронутых групп (без дублей)
    const students = await this.prisma.student.findMany({
      where: { groupId: { in: groupIds }, parentId: { not: null } },
      select: { parentId: true },
    });
    const parentIds = [...new Set(students.map((s) => s.parentId as string))];
    for (const parentId of parentIds) {
      await this.notifications.notifyParent({
        parentId,
        type: NotificationType.ANNOUNCEMENT,
        message: `${dto.title}\n\n${dto.body}`,
      });
    }
    return { groups: groupIds.length, notified: parentIds.length };
  }
}

@Controller('announcements')
@UseGuards(RolesGuard)
class AnnouncementsController {
  constructor(private readonly announcements: AnnouncementsService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  list(@Query('groupId') groupId?: string) {
    return this.announcements.list(groupId);
  }

  @Get('for-parent')
  @Roles(UserRole.PARENT)
  forParent(@CurrentUser() user: AuthUser) {
    return this.announcements.forParent(user.id);
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  create(@Body() dto: CreateAnnouncementDto) {
    return this.announcements.create(dto);
  }
}

@Module({ controllers: [AnnouncementsController], providers: [AnnouncementsService] })
export class AnnouncementsModule {}
