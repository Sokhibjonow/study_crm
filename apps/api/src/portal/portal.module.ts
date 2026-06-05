import { Controller, Get, Injectable, Module, UseGuards } from '@nestjs/common';
import { AttendanceStatus, AuthUser, UserRole } from '@edutrack/shared';
import { CurrentUser, Roles } from '../common/decorators';
import { RolesGuard } from '../auth/guards';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
class PortalService {
  constructor(private readonly prisma: PrismaService) {}

  private async getParent(userId: string) {
    return this.prisma.parent.findUnique({ where: { userId } });
  }

  // Сводка по каждому ребёнку родителя
  async overview(userId: string) {
    const parent = await this.getParent(userId);
    if (!parent) return { children: [] };

    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const todayWeekday = new Date().getDay();

    const students = await this.prisma.student.findMany({
      where: { parentId: parent.id },
      include: {
        group: {
          include: {
            course: true,
            schedules: { where: { weekday: todayWeekday } },
          },
        },
        payments: { orderBy: { dueDate: 'desc' }, take: 1 },
        testResults: { orderBy: { date: 'desc' }, take: 3 },
        attendances: {
          where: { lesson: { date: { gte: monthStart } } },
          include: { lesson: true },
        },
      },
    });

    const children = students.map((s) => {
      const total = s.attendances.length;
      const present = s.attendances.filter(
        (a) => a.status === AttendanceStatus.PRESENT || a.status === AttendanceStatus.LATE,
      ).length;
      return {
        id: s.id,
        fullName: s.fullName,
        courseName: s.group?.course.name ?? null,
        groupName: s.group?.name ?? null,
        todaySchedule: s.group?.schedules ?? [],
        attendanceRate: total > 0 ? Math.round((present / total) * 100) : null,
        attendanceThisMonth: { present, total },
        currentPayment: s.payments[0] ?? null,
        recentTests: s.testResults,
      };
    });

    const notifications = await this.prisma.notification.findMany({
      where: { parentId: parent.id },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    return { parent: { fullName: parent.fullName }, children, notifications };
  }
}

@Controller('portal')
@UseGuards(RolesGuard)
class PortalController {
  constructor(private readonly portal: PortalService) {}

  @Get('overview')
  @Roles(UserRole.PARENT)
  overview(@CurrentUser() user: AuthUser) {
    return this.portal.overview(user.id);
  }
}

@Module({ controllers: [PortalController], providers: [PortalService] })
export class PortalModule {}
