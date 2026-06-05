import 'dotenv/config';
import { Markup, Telegraf } from 'telegraf';
import { botApi } from './api';

const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) {
  // eslint-disable-next-line no-console
  console.error('TELEGRAM_BOT_TOKEN не задан в .env — бот не запущен.');
  process.exit(1);
}

const bot = new Telegraf(token);

const statusRu: Record<string, string> = {
  PRESENT: 'Присутствовал',
  LATE: 'Опоздал',
  ABSENT: 'Отсутствовал',
  PAID: 'Оплачено',
  PENDING: 'Ожидает',
  OVERDUE: 'Задолженность',
};

bot.start(async (ctx) => {
  const tgId = String(ctx.from.id);

  // Привязка по deep-link t.me/<bot>?start=<token> из QR-кода админки
  const payload = ctx.startPayload;
  if (payload) {
    const res = await botApi.linkByToken(tgId, payload);
    if (res?.linked) {
      await ctx.reply(`Готово, ${res.fullName}! Аккаунт привязан. ✅\n\nКоманды:\n/profile /attendance /payment /schedule /help`);
      return;
    }
    await ctx.reply('Ссылка привязки недействительна или устарела. Попробуйте отправить номер телефона.');
  }

  const profile = await botApi.profile(tgId);
  if (profile) {
    await ctx.reply(
      `Здравствуйте, ${profile.fullName}! Вы уже привязаны.\n\nКоманды:\n/profile /attendance /payment /schedule /help`,
    );
    return;
  }
  await ctx.reply(
    'Добро пожаловать в EduTrack! 👋\nЧтобы привязать аккаунт, отправьте свой номер телефона кнопкой ниже.',
    Markup.keyboard([Markup.button.contactRequest('📱 Отправить номер')]).oneTime().resize(),
  );
});

bot.on('contact', async (ctx) => {
  const tgId = String(ctx.from.id);
  const phone = ctx.message.contact.phone_number.startsWith('+')
    ? ctx.message.contact.phone_number
    : `+${ctx.message.contact.phone_number}`;
  const res = await botApi.link(tgId, phone);
  if (res?.linked) {
    await ctx.reply(`Готово, ${res.fullName}! Аккаунт привязан. ✅`, Markup.removeKeyboard());
  } else {
    await ctx.reply(
      'Номер не найден в системе. Обратитесь к администрации, чтобы добавить его в ваш профиль.',
      Markup.removeKeyboard(),
    );
  }
});

bot.command('profile', async (ctx) => {
  const data = await botApi.profile(String(ctx.from.id));
  if (!data) return ctx.reply('Аккаунт не привязан. Отправьте /start.');
  const kids = data.children
    .map((c: any) => `• ${c.fullName} — ${c.course ?? '—'} (${c.group ?? '—'})`)
    .join('\n');
  return ctx.reply(`👤 ${data.fullName}\n📞 ${data.phone}\n\nДети:\n${kids || '—'}`);
});

bot.command('attendance', async (ctx) => {
  const data = await botApi.attendance(String(ctx.from.id));
  if (!data) return ctx.reply('Аккаунт не привязан. Отправьте /start.');
  const text = data
    .map((s: any) => {
      const recent = s.recent
        .map((r: any) => `   ${new Date(r.date).toLocaleDateString()} — ${statusRu[r.status] ?? r.status}`)
        .join('\n');
      return `📚 ${s.fullName}: ${s.present}/${s.total} за месяц\n${recent}`;
    })
    .join('\n\n');
  return ctx.reply(text || '—');
});

bot.command('payment', async (ctx) => {
  const data = await botApi.payment(String(ctx.from.id));
  if (!data) return ctx.reply('Аккаунт не привязан. Отправьте /start.');
  const text = data
    .map((s: any) => {
      const pays = s.payments
        .map(
          (p: any) =>
            `   ${p.period}: ${p.amount.toLocaleString()} — ${statusRu[p.status] ?? p.status} (до ${new Date(p.dueDate).toLocaleDateString()})`,
        )
        .join('\n');
      return `💳 ${s.fullName}:\n${pays || '   —'}`;
    })
    .join('\n\n');
  return ctx.reply(text || '—');
});

bot.command('schedule', async (ctx) => {
  const data = await botApi.schedule(String(ctx.from.id));
  if (!data) return ctx.reply('Аккаунт не привязан. Отправьте /start.');
  const days = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  const text = data
    .map((s: any) => {
      const sch = s.schedule
        .map((x: any) => `   ${days[x.weekday]} ${x.startTime}–${x.endTime}${x.room ? ` · каб. ${x.room}` : ''}`)
        .join('\n');
      return `🗓 ${s.fullName} (${s.course ?? '—'}):\n${sch || '   —'}`;
    })
    .join('\n\n');
  return ctx.reply(text || '—');
});

bot.command('help', (ctx) =>
  ctx.reply(
    'Команды EduTrack:\n/start — привязать аккаунт\n/profile — профиль\n/attendance — посещаемость\n/payment — оплаты\n/schedule — расписание\n/help — помощь',
  ),
);

// Логируем ошибки обработчиков, но не роняем процесс
bot.catch((err, ctx) => {
  // eslint-disable-next-line no-console
  console.error(`Ошибка бота (update ${ctx.update.update_id}):`, err);
});

async function main() {
  try {
    // Меню команд в интерфейсе Telegram
    await bot.telegram.setMyCommands([
      { command: 'start', description: 'Привязать аккаунт' },
      { command: 'profile', description: 'Профиль' },
      { command: 'attendance', description: 'Посещаемость' },
      { command: 'payment', description: 'Оплаты' },
      { command: 'schedule', description: 'Расписание' },
      { command: 'help', description: 'Помощь' },
    ]);
    const me = await bot.telegram.getMe();
    // eslint-disable-next-line no-console
    console.log(`EduTrack Telegram-бот запущен: @${me.username}`);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Бот запущен, но не удалось задать меню команд:', err);
  }
}

// dropPendingUpdates — игнорируем апдейты, накопившиеся пока бот был офлайн
bot.launch({ dropPendingUpdates: true }, main).catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Не удалось запустить бота:', err);
  process.exit(1);
});

process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
