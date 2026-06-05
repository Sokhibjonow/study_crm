import { NotificationType } from '@edutrack/shared';

interface TemplateVars {
  childName?: string;
  courseName?: string;
  time?: string;
  lateMinutes?: number;
  days?: number;
  amount?: string;
  title?: string;
  score?: string;
}

export function renderTemplate(type: NotificationType, v: TemplateVars): string {
  switch (type) {
    case NotificationType.ATTENDANCE_ABSENT:
      return `Здравствуйте. Ваш ребёнок сегодня отсутствовал на занятии по курсу ${v.courseName ?? '—'}. Время занятия: ${v.time ?? '—'}.`;
    case NotificationType.ATTENDANCE_LATE:
      return `Ваш ребёнок сегодня опоздал на занятие на ${v.lateMinutes ?? 0} минут.`;
    case NotificationType.PAYMENT_RECEIVED:
      return `Оплата за обучение успешно получена. Спасибо.`;
    case NotificationType.PAYMENT_REMINDER:
      return `Напоминаем, что срок оплаты обучения истекает через ${v.days ?? 3} дня.`;
    case NotificationType.PAYMENT_OVERDUE:
      return `У вашего ребёнка имеется задолженность по оплате обучения.`;
    case NotificationType.SCHEDULE_CHANGED:
      return `Расписание занятий группы было изменено. Проверьте актуальное расписание в личном кабинете.`;
    case NotificationType.TEST_RESULT:
      return `Результат теста «${v.title ?? ''}»: ${v.score ?? ''}.`;
    case NotificationType.ANNOUNCEMENT:
      return v.title ?? 'Новое объявление от учебного центра.';
    default:
      return '';
  }
}
