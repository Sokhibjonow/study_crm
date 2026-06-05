# EduTrack API — NestJS + Prisma. Контекст сборки = корень монорепозитория.
FROM node:20-alpine AS builder
WORKDIR /app
# Манифесты воркспейсов — для кэширования npm install
COPY package.json package-lock.json* ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
RUN npm install
# Исходники
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN npm run build -w @edutrack/shared \
 && npx prisma generate --schema apps/api/prisma/schema.prisma \
 && npm run build -w @edutrack/api

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
# Тянем готовый билд + node_modules (вкл. сгенерированный Prisma Client) из builder
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/packages/shared/package.json packages/shared/package.json
COPY --from=builder /app/packages/shared/dist packages/shared/dist
COPY --from=builder /app/apps/api/package.json apps/api/package.json
COPY --from=builder /app/apps/api/dist apps/api/dist
COPY --from=builder /app/apps/api/prisma apps/api/prisma
WORKDIR /app/apps/api
EXPOSE 4000
# Применяем миграции и запускаем сервер
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]
