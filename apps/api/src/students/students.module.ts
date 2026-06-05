import {
  Body,
  Controller,
  Delete,
  Get,
  Module,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import { StudentStatus, UserRole } from '@edutrack/shared';
import { Roles } from '../common/decorators';
import { RolesGuard } from '../auth/guards';
import { CreateStudentDto, UpdateStudentDto } from './dto';
import { StudentsService } from './students.service';

@Controller('students')
@UseGuards(RolesGuard)
class StudentsController {
  constructor(private readonly students: StudentsService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  findAll(@Query('groupId') groupId?: string, @Query('status') status?: StudentStatus) {
    return this.students.findAll({ groupId, status });
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  findOne(@Param('id') id: string) {
    return this.students.findOne(id);
  }

  @Get(':id/tg-qr')
  @Roles(UserRole.ADMIN)
  async tgQr(@Param('id') id: string, @Res() res: Response) {
    const buf = await this.students.tgLinkQr(id);
    res.set({ 'Content-Type': 'image/png', 'Content-Length': buf.length });
    res.end(buf);
  }

  @Post()
  @Roles(UserRole.ADMIN)
  create(@Body() dto: CreateStudentDto) {
    return this.students.create(dto);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  update(@Param('id') id: string, @Body() dto: UpdateStudentDto) {
    return this.students.update(id, dto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  remove(@Param('id') id: string) {
    return this.students.remove(id);
  }
}

@Module({
  controllers: [StudentsController],
  providers: [StudentsService],
})
export class StudentsModule {}
