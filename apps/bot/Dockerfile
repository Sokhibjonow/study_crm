# EduTrack Telegram-бот. Контекст сборки = корень монорепозитория.
FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json* ./
COPY apps/bot/package.json apps/bot/
RUN npm install
COPY apps/bot apps/bot
RUN npm run build -w @edutrack/bot

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json* ./
COPY apps/bot/package.json apps/bot/
RUN npm install --omit=dev -w @edutrack/bot
COPY --from=builder /app/apps/bot/dist apps/bot/dist
WORKDIR /app/apps/bot
CMD ["node", "dist/index.js"]
