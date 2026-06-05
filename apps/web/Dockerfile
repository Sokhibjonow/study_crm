# EduTrack Web — Next.js (standalone). Контекст сборки = корень монорепозитория.
FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json* ./
COPY packages/shared/package.json packages/shared/
COPY apps/web/package.json apps/web/
RUN npm install
COPY packages/shared packages/shared
COPY apps/web apps/web
# NEXT_PUBLIC_* вшивается в бандл на этапе сборки
ARG NEXT_PUBLIC_API_URL=http://localhost:4000
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
RUN npm run build -w @edutrack/shared \
 && npm run build -w @edutrack/web

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
# Standalone-вывод Next содержит минимальный node_modules и server.js
COPY --from=builder /app/apps/web/.next/standalone ./
COPY --from=builder /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder /app/apps/web/public ./apps/web/public
EXPOSE 3000
ENV PORT=3000 HOSTNAME=0.0.0.0
CMD ["node", "apps/web/server.js"]
