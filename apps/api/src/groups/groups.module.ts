import { Body, Controller, Delete, Get, Module, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { IsOptional, IsString } from 'class-validator';
import { UserRole } from '@edutrack/shared';
import { Roles } from '../common/decorators';
import { RolesGuard } from '../auth/guards';
import { PrismaService } from '../prisma/prisma.service';

class CreateGroupDto {
  @IsString() name!: string;
  @IsString() courseId!: string;
  @IsOptional() @IsString() teacherId?: string;
}

class UpdateGroupDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() courseId?: string;
  @IsOptional() @IsString() teacherId?: string;
}

@Controller('groups')
@UseGuards(RolesGuard)
class GroupsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  findAll() {
    return this.prisma.group.findMany({
      include: {
        course: true,
        teacher: { include: { user: { select: { fullName: true } } } },
        _count: { select: { students: true } },
      },
      orderBy: { name: 'asc' },
    });
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.prisma.group.findUnique({
      where: { id },
      include: {
        course: true,
        teacher: { include: { user: true } },
        students: true,
        schedules: true,
      },
    });
  }

  @Post()
  @Roles(UserRole.ADMIN)
  create(@Body() dto: CreateGroupDto) {
    return this.prisma.group.create({ data: dto });
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  update(@Param('id') id: string, @Body() dto: UpdateGroupDto) {
    return this.prisma.group.update({ where: { id }, data: dto });
  }

  // Назначить преподавателя группе
  @Patch(':id/assign-teacher/:teacherId')
  @Roles(UserRole.ADMIN)
  assignTeacher(@Param('id') id: string, @Param('teacherId') teacherId: string) {
    return this.prisma.group.update({ where: { id }, data: { teacherId } });
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  remove(@Param('id') id: string) {
    return this.prisma.group.delete({ where: { id } });
  }
}

@Module({ controllers: [GroupsController] })
export class GroupsModule {}
