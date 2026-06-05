import { Controller, Get, Module, Param, UseGuards } from '@nestjs/common';
import { AuthUser, UserRole } from '@edutrack/shared';
import { CurrentUser, Roles } from '../common/decorators';
import { RolesGuard } from '../auth/guards';
import { PrismaService } from '../prisma/prisma.service';

@Controller('teachers')
@UseGuards(RolesGuard)
class TeachersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Roles(UserRole.ADMIN)
  findAll() {
    return this.prisma.teacher.findMany({
      include: { user: { select: { id: true, fullName: true, email: true, phone: true } } },
    });
  }

  // Группы текущего преподавателя
  @Get('me/groups')
  @Roles(UserRole.TEACHER)
  async myGroups(@CurrentUser() user: AuthUser) {
    const teacher = await this.prisma.teacher.findUnique({ where: { userId: user.id } });
    if (!teacher) return [];
    return this.prisma.group.findMany({
      where: { teacherId: teacher.id },
      include: {
        course: true,
        _count: { select: { students: true } },
      },
    });
  }

  @Get(':id')
  @Roles(UserRole.ADMIN)
  findOne(@Param('id') id: string) {
    return this.prisma.teacher.findUnique({
      where: { id },
      include: { user: true, groups: true },
    });
  }
}

@Module({ controllers: [TeachersController] })
export class TeachersModule {}
