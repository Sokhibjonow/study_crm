import { Body, Controller, Delete, Get, Module, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { IsOptional, IsString } from 'class-validator';
import { UserRole } from '@edutrack/shared';
import { Roles } from '../common/decorators';
import { RolesGuard } from '../auth/guards';
import { PrismaService } from '../prisma/prisma.service';

class CreateParentDto {
  @IsString() fullName!: string;
  @IsString() phone!: string;
  @IsOptional() @IsString() additionalPhone?: string;
  @IsOptional() @IsString() telegramId?: string;
}

class UpdateParentDto {
  @IsOptional() @IsString() fullName?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() additionalPhone?: string;
  @IsOptional() @IsString() telegramId?: string;
}

@Controller('parents')
@UseGuards(RolesGuard)
class ParentsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Roles(UserRole.ADMIN)
  findAll() {
    return this.prisma.parent.findMany({
      include: { students: { select: { id: true, fullName: true } } },
      orderBy: { fullName: 'asc' },
    });
  }

  @Get(':id')
  @Roles(UserRole.ADMIN)
  findOne(@Param('id') id: string) {
    return this.prisma.parent.findUnique({ where: { id }, include: { students: true } });
  }

  @Post()
  @Roles(UserRole.ADMIN)
  create(@Body() dto: CreateParentDto) {
    return this.prisma.parent.create({ data: dto });
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  update(@Param('id') id: string, @Body() dto: UpdateParentDto) {
    return this.prisma.parent.update({ where: { id }, data: dto });
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  remove(@Param('id') id: string) {
    return this.prisma.parent.delete({ where: { id } });
  }
}

@Module({ controllers: [ParentsController] })
export class ParentsModule {}
