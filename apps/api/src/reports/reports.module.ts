import { Controller, Get, Module, Param, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import { UserRole } from '@edutrack/shared';
import { Roles } from '../common/decorators';
import { RolesGuard } from '../auth/guards';
import { ReportsService } from './reports.service';

@Controller('reports')
@UseGuards(RolesGuard)
class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('student/:id/pdf')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  async studentPdf(@Param('id') id: string, @Res() res: Response) {
    const buf = await this.reports.studentPdf(id);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="student-${id}.pdf"`,
      'Content-Length': buf.length,
    });
    res.end(buf);
  }

  @Get('student/:id/contract')
  @Roles(UserRole.ADMIN)
  async studentContract(@Param('id') id: string, @Res() res: Response) {
    const buf = await this.reports.studentContract(id);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="contract-${id}.pdf"`,
      'Content-Length': buf.length,
    });
    res.end(buf);
  }

  @Get('students/excel')
  @Roles(UserRole.ADMIN)
  async studentsExcel(@Res() res: Response) {
    const buf = await this.reports.studentsExcel();
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="students.xlsx"',
      'Content-Length': buf.length,
    });
    res.end(buf);
  }

  @Get('payments/excel')
  @Roles(UserRole.ADMIN)
  async paymentsExcel(@Res() res: Response) {
    const buf = await this.reports.paymentsExcel();
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="payments.xlsx"',
      'Content-Length': buf.length,
    });
    res.end(buf);
  }
}

@Module({ controllers: [ReportsController], providers: [ReportsService] })
export class ReportsModule {}
