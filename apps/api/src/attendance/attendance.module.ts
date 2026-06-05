import { Body, Controller, Get, Module, Param, Post, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import { IsString } from 'class-validator';
import { UserRole } from '@edutrack/shared';
import { Public, Roles } from '../common/decorators';
import { RolesGuard } from '../auth/guards';
import { AttendanceService } from './attendance.service';
import { MarkBatchDto, OpenLessonDto } from './dto';

class CheckinDto {
  @IsString() code!: string;
}

@Controller('attendance')
@UseGuards(RolesGuard)
class AttendanceController {
  constructor(private readonly attendance: AttendanceService) {}

  @Get('qr/:studentId')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  async qr(@Param('studentId') studentId: string, @Res() res: Response) {
    const buf = await this.attendance.qrPng(studentId);
    res.set({ 'Content-Type': 'image/png', 'Content-Length': buf.length });
    res.end(buf);
  }

  @Post('checkin')
  @Public()
  checkin(@Body() dto: CheckinDto) {
    return this.attendance.checkin(dto.code);
  }

  @Post('lessons')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  openLesson(@Body() dto: OpenLessonDto) {
    return this.attendance.openLesson(dto.groupId, dto.topic, dto.startTime);
  }

  @Get('lessons/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  getLesson(@Param('id') id: string) {
    return this.attendance.getLesson(id);
  }

  @Post('lessons/:id/mark')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  mark(@Param('id') id: string, @Body() dto: MarkBatchDto) {
    return this.attendance.mark(id, dto.marks);
  }

  @Get('students/:studentId')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT)
  history(@Param('studentId') studentId: string) {
    return this.attendance.studentHistory(studentId);
  }
}

@Module({ controllers: [AttendanceController], providers: [AttendanceService] })
export class AttendanceModule {}
