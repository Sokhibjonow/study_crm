import { Injectable, NotFoundException } from '@nestjs/common';
import { existsSync } from 'fs';
import { join } from 'path';
import PDFDocument from 'pdfkit';
import ExcelJS from 'exceljs';
import { AttendanceStatus } from '@edutrack/shared';
import { PrismaService } from '../prisma/prisma.service';

const STATUS_RU: Record<string, string> = {
  PRESENT: 'Присутствовал',
  LATE: 'Опоздал',
  ABSENT: 'Отсутствовал',
  PAID: 'Оплачено',
  PENDING: 'Ожидает',
  OVERDUE: 'Задолженность',
  ACTIVE: 'Активен',
  INACTIVE: 'Неактивен',
  GRADUATED: 'Выпускник',
};

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  private fontPath(): string | null {
    const candidates = [
      join(process.cwd(), 'assets/fonts/DejaVuSans.ttf'),
      join(process.cwd(), 'apps/api/assets/fonts/DejaVuSans.ttf'),
      join(__dirname, '../../assets/fonts/DejaVuSans.ttf'),
    ];
    return candidates.find((p) => existsSync(p)) ?? null;
  }

  // ── PDF-отчёт по ученику ──────────────────────────────
  async studentPdf(studentId: string): Promise<Buffer> {
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: {
        group: { include: { course: true } },
        parent: true,
        payments: { orderBy: { dueDate: 'desc' } },
        testResults: { orderBy: { date: 'desc' } },
        attendances: {
          where: { lesson: { date: { gte: monthStart } } },
          include: { lesson: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!student) throw new NotFoundException('Ученик не найден');

    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const font = this.fontPath();
    if (font) {
      doc.registerFont('body', font);
      doc.font('body');
    }

    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c as Buffer));
    const done = new Promise<Buffer>((resolve) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
    });

    const h = (text: string) => doc.fontSize(14).fillColor('#264aa3').text(text).moveDown(0.3);
    const p = (text: string) => doc.fontSize(11).fillColor('#222').text(text);

    doc.fontSize(20).fillColor('#3b6fed').text('EduTrack — отчёт по ученику', { align: 'center' });
    doc.moveDown();

    h('Профиль');
    p(`ФИО: ${student.fullName}`);
    p(`Статус: ${STATUS_RU[student.status] ?? student.status}`);
    p(`Группа: ${student.group?.name ?? '—'}`);
    p(`Курс: ${student.group?.course.name ?? '—'}`);
    p(`Родитель: ${student.parent?.fullName ?? '—'} (${student.parent?.phone ?? '—'})`);
    doc.moveDown();

    const total = student.attendances.length;
    const present = student.attendances.filter(
      (a) => a.status === AttendanceStatus.PRESENT || a.status === AttendanceStatus.LATE,
    ).length;
    const rate = total ? Math.round((present / total) * 100) : 0;
    h('Посещаемость за месяц');
    p(`Посещено: ${present} из ${total} (${rate}%)`);
    student.attendances.slice(0, 15).forEach((a) => {
      p(`  ${new Date(a.lesson.date).toLocaleDateString('ru-RU')} — ${STATUS_RU[a.status] ?? a.status}`);
    });
    doc.moveDown();

    h('Оплаты');
    if (student.payments.length === 0) p('—');
    student.payments.forEach((pay) => {
      p(`  ${pay.period}: ${Number(pay.amount).toLocaleString('ru-RU')} — ${STATUS_RU[pay.status] ?? pay.status} (до ${new Date(pay.dueDate).toLocaleDateString('ru-RU')})`);
    });
    doc.moveDown();

    h('Оценки и тесты');
    if (student.testResults.length === 0) p('—');
    student.testResults.forEach((t) => {
      p(`  ${t.title}: ${t.score}/${t.maxScore}${t.comment ? ` — ${t.comment}` : ''}`);
    });

    doc.moveDown(2);
    doc.fontSize(9).fillColor('#888').text(
      `Сформировано ${new Date().toLocaleString('ru-RU')}`,
      { align: 'right' },
    );

    doc.end();
    return done;
  }

  // ── PDF-договор на обучение ───────────────────────────
  async studentContract(studentId: string): Promise<Buffer> {
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: { group: { include: { course: true } }, parent: true },
    });
    if (!student) throw new NotFoundException('Ученик не найден');

    const center = process.env.CENTER_NAME ?? 'Учебный центр EduTrack';
    const fee = student.group?.course.monthlyFee;
    const doc = new PDFDocument({ size: 'A4', margin: 60 });
    const font = this.fontPath();
    if (font) {
      doc.registerFont('body', font);
      doc.font('body');
    }

    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c as Buffer));
    const done = new Promise<Buffer>((resolve) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
    });

    const number = `${new Date().getFullYear()}-${student.id.slice(-6).toUpperCase()}`;
    const p = (text: string, opts?: PDFKit.Mixins.TextOptions) =>
      doc.fontSize(11).fillColor('#222').text(text, opts);
    const h = (text: string) => doc.moveDown(0.4).fontSize(12).fillColor('#1f2d57').text(text).moveDown(0.2);

    doc.fontSize(16).fillColor('#1f2d57').text(`Договор об оказании образовательных услуг № ${number}`, {
      align: 'center',
    });
    doc.moveDown(0.3);
    doc.fontSize(10).fillColor('#666').text(`г. ___________   «__» __________ ${new Date().getFullYear()} г.`, {
      align: 'center',
    });
    doc.moveDown(1);

    p(`${center} (далее — «Исполнитель») с одной стороны и ${student.parent?.fullName ?? '____________________'} ` +
      `(далее — «Заказчик»), родитель/законный представитель обучающегося ${student.fullName}, ` +
      `с другой стороны, заключили настоящий Договор о нижеследующем.`);
    doc.moveDown(0.4);

    h('1. Предмет договора');
    p(`1.1. Исполнитель оказывает обучающемуся образовательные услуги по программе «${student.group?.course.name ?? '—'}».`);
    p(`1.2. Группа: ${student.group?.name ?? '—'}. Дата начала обучения: ${new Date(student.startDate).toLocaleDateString('ru-RU')}.`);

    h('2. Стоимость и порядок оплаты');
    p(`2.1. Стоимость обучения составляет ${fee ? Number(fee).toLocaleString('ru-RU') : '__________'} сум в месяц.`);
    p('2.2. Оплата вносится ежемесячно не позднее установленного срока. Допускается онлайн-оплата (Payme/Click).');

    h('3. Права и обязанности сторон');
    p('3.1. Исполнитель обязуется обеспечить качественное проведение занятий согласно расписанию и информировать Заказчика о посещаемости, оплатах и успеваемости обучающегося.');
    p('3.2. Заказчик обязуется своевременно вносить оплату и обеспечивать посещение занятий обучающимся.');

    h('4. Срок действия и прочие условия');
    p('4.1. Договор вступает в силу с момента подписания и действует до окончания обучения.');
    p('4.2. Уведомления направляются Заказчику через Telegram/SMS/Email по контактным данным, указанным в системе.');

    doc.moveDown(2);
    doc.fontSize(11).fillColor('#222');
    const y = doc.y;
    doc.text('Исполнитель:', 60, y);
    doc.text('Заказчик:', 320, y);
    doc.text('_____________ / ____________', 60, y + 30);
    doc.text(`_____________ / ${student.parent?.fullName ?? '____________'}`, 320, y + 30);
    doc.text(`Тел.: ${student.parent?.phone ?? '____________'}`, 320, y + 50);

    doc.end();
    return done;
  }

  // ── Excel: список учеников ────────────────────────────
  async studentsExcel(): Promise<Buffer> {
    const students = await this.prisma.student.findMany({
      include: { group: { include: { course: true } }, parent: true },
      orderBy: { fullName: 'asc' },
    });

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Ученики');
    ws.columns = [
      { header: 'ФИО', key: 'fullName', width: 28 },
      { header: 'Статус', key: 'status', width: 14 },
      { header: 'Группа', key: 'group', width: 16 },
      { header: 'Курс', key: 'course', width: 24 },
      { header: 'Телефон', key: 'phone', width: 18 },
      { header: 'Родитель', key: 'parent', width: 26 },
      { header: 'Телефон родителя', key: 'parentPhone', width: 18 },
      { header: 'Дата начала', key: 'startDate', width: 14 },
    ];
    ws.getRow(1).font = { bold: true };
    students.forEach((s) => {
      ws.addRow({
        fullName: s.fullName,
        status: STATUS_RU[s.status] ?? s.status,
        group: s.group?.name ?? '—',
        course: s.group?.course.name ?? '—',
        phone: s.phone ?? '—',
        parent: s.parent?.fullName ?? '—',
        parentPhone: s.parent?.phone ?? '—',
        startDate: new Date(s.startDate).toLocaleDateString('ru-RU'),
      });
    });

    return Buffer.from(await wb.xlsx.writeBuffer());
  }

  // ── Excel: платежи ────────────────────────────────────
  async paymentsExcel(): Promise<Buffer> {
    const payments = await this.prisma.payment.findMany({
      include: { student: { select: { fullName: true } } },
      orderBy: { dueDate: 'desc' },
    });

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Оплаты');
    ws.columns = [
      { header: 'Ученик', key: 'student', width: 28 },
      { header: 'Период', key: 'period', width: 12 },
      { header: 'Сумма', key: 'amount', width: 14 },
      { header: 'Статус', key: 'status', width: 16 },
      { header: 'Срок', key: 'dueDate', width: 14 },
      { header: 'Оплачено', key: 'paidAt', width: 16 },
    ];
    ws.getRow(1).font = { bold: true };
    payments.forEach((p) => {
      ws.addRow({
        student: p.student.fullName,
        period: p.period,
        amount: Number(p.amount),
        status: STATUS_RU[p.status] ?? p.status,
        dueDate: new Date(p.dueDate).toLocaleDateString('ru-RU'),
        paidAt: p.paidAt ? new Date(p.paidAt).toLocaleString('ru-RU') : '—',
      });
    });
    ws.getColumn('amount').numFmt = '#,##0';

    return Buffer.from(await wb.xlsx.writeBuffer());
  }
}
