import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { PrismaModule } from './prisma/prisma.module';
import { NotificationsModule } from './notifications/notifications.module';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './auth/guards';
import { CoursesModule } from './courses/courses.module';
import { TeachersModule } from './teachers/teachers.module';
import { GroupsModule } from './groups/groups.module';
import { ParentsModule } from './parents/parents.module';
import { StudentsModule } from './students/students.module';
import { AttendanceModule } from './attendance/attendance.module';
import { PaymentsModule } from './payments/payments.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { PortalModule } from './portal/portal.module';
import { InternalModule } from './internal/internal.module';
import { GradesModule } from './grades/grades.module';
import { AnnouncementsModule } from './announcements/announcements.module';
import { SchedulesModule } from './schedules/schedules.module';
import { ReportsModule } from './reports/reports.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    PrismaModule,
    NotificationsModule,
    AuthModule,
    CoursesModule,
    TeachersModule,
    GroupsModule,
    ParentsModule,
    StudentsModule,
    AttendanceModule,
    PaymentsModule,
    AnalyticsModule,
    PortalModule,
    InternalModule,
    GradesModule,
    AnnouncementsModule,
    SchedulesModule,
    ReportsModule,
  ],
  providers: [
    // Глобальная JWT-защита: все маршруты закрыты, кроме помеченных @Public()
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AppModule {}
