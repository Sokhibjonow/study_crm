import { Body, Controller, Delete, Get, Module, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { UserRole } from '@edutrack/shared';
import { Roles } from '../common/decorators';
import { RolesGuard } from '../auth/guards';
import { PrismaService } from '../prisma/prisma.service';

class UpsertCourseDto {
  @IsString() name!: string;
  @IsOptional() @IsString() description?: string;
  @Type(() => Number) @IsNumber() @Min(0) monthlyFee!: number;
}

@Controller('courses')
@UseGuards(RolesGuard)
class CoursesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  findAll() {
    return this.prisma.course.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { groups: true } } },
    });
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.prisma.course.findUnique({ where: { id }, include: { groups: true } });
  }

  @Post()
  @Roles(UserRole.ADMIN)
  create(@Body() dto: UpsertCourseDto) {
    return this.prisma.course.create({ data: dto });
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  update(@Param('id') id: string, @Body() dto: UpsertCourseDto) {
    return this.prisma.course.update({ where: { id }, data: dto });
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  remove(@Param('id') id: string) {
    return this.prisma.course.delete({ where: { id } });
  }
}

@Module({ controllers: [CoursesController] })
export class CoursesModule {}
