import { PrismaClient, UserRole, StudentStatus, PaymentStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const password = await bcrypt.hash('password123', 10);

  // Администратор
  const admin = await prisma.user.upsert({
    where: { email: 'admin@edutrack.local' },
    update: {},
    create: {
      email: 'admin@edutrack.local',
      password,
      fullName: 'Администратор Системы',
      role: UserRole.ADMIN,
    },
  });

  // Преподаватель
  const teacherUser = await prisma.user.upsert({
    where: { email: 'teacher@edutrack.local' },
    update: {},
    create: {
      email: 'teacher@edutrack.local',
      password,
      fullName: 'Иван Преподавателев',
      role: UserRole.TEACHER,
    },
  });
  const teacher = await prisma.teacher.upsert({
    where: { userId: teacherUser.id },
    update: {},
    create: { userId: teacherUser.id, bio: 'Frontend-разработчик, 5 лет опыта' },
  });

  // Родитель (с личным кабинетом)
  const parentUser = await prisma.user.upsert({
    where: { email: 'parent@edutrack.local' },
    update: {},
    create: {
      email: 'parent@edutrack.local',
      password,
      fullName: 'Мария Родителева',
      role: UserRole.PARENT,
      phone: '+998901112233',
    },
  });
  const parent = await prisma.parent.upsert({
    where: { userId: parentUser.id },
    update: {},
    create: {
      userId: parentUser.id,
      fullName: 'Мария Родителева',
      phone: '+998901112233',
      telegramId: null,
    },
  });

  // Курс и группа
  const course = await prisma.course.create({
    data: { name: 'Frontend Development', description: 'React, Next.js, TypeScript', monthlyFee: 800000 },
  });
  const group = await prisma.group.create({
    data: { name: 'FE-101', courseId: course.id, teacherId: teacher.id },
  });
  await prisma.schedule.createMany({
    data: [
      { groupId: group.id, weekday: 1, startTime: '15:00', endTime: '16:30', room: '201' },
      { groupId: group.id, weekday: 3, startTime: '15:00', endTime: '16:30', room: '201' },
      { groupId: group.id, weekday: 5, startTime: '15:00', endTime: '16:30', room: '201' },
    ],
  });

  // Ученик
  const student = await prisma.student.create({
    data: {
      fullName: 'Алиса Родителева',
      birthDate: new Date('2010-05-12'),
      groupId: group.id,
      parentId: parent.id,
      status: StudentStatus.ACTIVE,
    },
  });

  // Платёж (предстоящий)
  const due = new Date();
  due.setDate(due.getDate() + 2);
  await prisma.payment.create({
    data: {
      studentId: student.id,
      amount: 800000,
      dueDate: due,
      period: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`,
      status: PaymentStatus.PENDING,
    },
  });

  // Результат теста
  await prisma.testResult.create({
    data: { studentId: student.id, title: 'JavaScript Basics', score: 87, maxScore: 100 },
  });

  // eslint-disable-next-line no-console
  console.log('Seed готов. Логины (пароль password123):');
  console.log('  admin@edutrack.local');
  console.log('  teacher@edutrack.local');
  console.log('  parent@edutrack.local');
  console.log({ adminId: admin.id });
}

main()
  .catch((e) => {
    // eslint-disable-next-line no-console
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
