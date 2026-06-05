import { Controller, Get, Injectable, Module, Param, UseGuards } from '@nestjs/common';
import { AttendanceStatus, DashboardStats, PaymentStatus, StudentStatus, UserRole } from '@edutrack/shared';
import { Roles } from '../common/decorators';
import { RolesGuard } from '../auth/guards';
import { PrismaService } from '../prisma/prisma.service';

interface RatingRow {
  rank: number;
  studentId: string;
  fullName: string;
  groupName: string | null;
  attendanceRate: number;
  avgScore: number;
  rating: number;
}

@Injectable()
class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Рейтинг активных учеников: 50% посещаемость + 50% средний балл. */
  async rating(): Promise<RatingRow[]> {
    const students = await this.prisma.student.findMany({
      where: { status: StudentStatus.ACTIVE },
      include: {
        group: { select: { name: true } },
        attendances: { select: { status: true } },
        testResults: { select: { score: true, maxScore: true } },
      },
    });

    const rows = students.map((s) => {
      const total = s.attendances.length;
      const present = s.attendances.filter(
        (a) => a.status === AttendanceStatus.PRESENT || a.status === AttendanceStatus.LATE,
      ).length;
      const attendanceRate = total ? Math.round((present / total) * 100) : 0;

      const scores = s.testResults
        .filter((t) => t.maxScore > 0)
        .map((t) => (t.score / t.maxScore) * 100);
      const avgScore = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;

      const rating = Math.round(attendanceRate * 0.5 + avgScore * 0.5);
      return {
        studentId: s.id,
        fullName: s.fullName,
        groupName: s.group?.name ?? null,
        attendanceRate,
        avgScore,
        rating,
      };
    });

    rows.sort((a, b) => b.rating - a.rating || a.fullName.localeCompare(b.fullName));
    return rows.map((r, i) => ({ rank: i + 1, ...r }));
  }

  async studentRank(studentId: string) {
    const all = await this.rating();
    const row = all.find((r) => r.studentId === studentId);
    if (!row) return null;
    return { ...row, total: all.length };
  }

  /** Тренды за последние 6 месяцев: выручка и посещаемость по месяцам. */
  async trends() {
    const now = new Date();
    const from = new Date(now.getFullYear(), now.getMonth() - 5, 1);
    const monthLabels = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

    const buckets: { key: string; label: string; revenue: number; present: number; total: number }[] = [];
    for (let i = 0; i < 6; i++) {
      const d = new Date(from.getFullYear(), from.getMonth() + i, 1);
      buckets.push({
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
        label: monthLabels[d.getMonth()],
        revenue: 0,
        present: 0,
        total: 0,
      });
    }
    const bucketOf = (date: Date) =>
      buckets.find((b) => b.key === `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`);

    const [payments, attendances] = await Promise.all([
      this.prisma.payment.findMany({
        where: { status: PaymentStatus.PAID, paidAt: { gte: from } },
        select: { amount: true, paidAt: true },
      }),
      this.prisma.attendance.findMany({
        where: { lesson: { date: { gte: from } } },
        select: { status: true, lesson: { select: { date: true } } },
      }),
    ]);

    for (const p of payments) {
      if (!p.paidAt) continue;
      const b = bucketOf(p.paidAt);
      if (b) b.revenue += Number(p.amount);
    }
    for (const a of attendances) {
      const b = bucketOf(a.lesson.date);
      if (!b) continue;
      b.total += 1;
      if (a.status === AttendanceStatus.PRESENT || a.status === AttendanceStatus.LATE) b.present += 1;
    }

    return buckets.map((b) => ({
      month: b.label,
      revenue: b.revenue,
      attendanceRate: b.total ? Math.round((b.present / b.total) * 100) : 0,
    }));
  }

  async dashboard(): Promise<DashboardStats> {
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);

    const [totalStudents, activeStudents, debtors, attendanceAgg, absences, paidThisMonth, courses] =
      await Promise.all([
        this.prisma.student.count(),
        this.prisma.student.count({ where: { status: StudentStatus.ACTIVE } }),
        this.prisma.payment
          .findMany({ where: { status: PaymentStatus.OVERDUE }, select: { studentId: true }, distinct: ['studentId'] })
          .then((r) => r.length),
        this.prisma.attendance.groupBy({
          by: ['status'],
          where: { lesson: { date: { gte: monthStart } } },
          _count: { _all: true },
        }),
        this.prisma.attendance.count({
          where: { status: AttendanceStatus.ABSENT, lesson: { date: { gte: monthStart } } },
        }),
        this.prisma.payment.findMany({
          where: { status: PaymentStatus.PAID, paidAt: { gte: monthStart } },
          select: { amount: true },
        }),
        this.prisma.course.findMany({
          include: { groups: { include: { _count: { select: { students: true } } } } },
        }),
      ]);

    const totalMarks = attendanceAgg.reduce((s, a) => s + a._count._all, 0);
    const presentMarks = attendanceAgg
      .filter((a) => a.status === AttendanceStatus.PRESENT || a.status === AttendanceStatus.LATE)
      .reduce((s, a) => s + a._count._all, 0);
    const attendanceRate = totalMarks > 0 ? Math.round((presentMarks / totalMarks) * 100) : 0;

    const monthlyRevenue = paidThisMonth.reduce((s, p) => s + Number(p.amount), 0);

    const popularCourses = courses
      .map((c) => ({
        courseId: c.id,
        courseName: c.name,
        studentCount: c.groups.reduce((s, g) => s + g._count.students, 0),
      }))
      .sort((a, b) => b.studentCount - a.studentCount)
      .slice(0, 5);

    return {
      totalStudents,
      activeStudents,
      debtors,
      attendanceRate,
      monthlyRevenue,
      monthlyAbsences: absences,
      popularCourses,
    };
  }
}

@Controller('analytics')
@UseGuards(RolesGuard)
class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get('dashboard')
  @Roles(UserRole.ADMIN)
  dashboard() {
    return this.analytics.dashboard();
  }

  @Get('trends')
  @Roles(UserRole.ADMIN)
  trends() {
    return this.analytics.trends();
  }

  @Get('rating')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  rating() {
    return this.analytics.rating();
  }

  @Get('rating/:studentId')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT)
  studentRank(@Param('studentId') studentId: string) {
    return this.analytics.studentRank(studentId);
  }
}

@Module({ controllers: [AnalyticsController], providers: [AnalyticsService] })
export class AnalyticsModule {}
