FROM node:20.19.5-alpine3.21 AS development

WORKDIR /app

RUN apk add --no-cache python3 make g++ openssl
COPY apps/api/package*.json ./
COPY apps/api/prisma ./prisma/
RUN npm ci && npx prisma generate
COPY apps/api/ .
RUN chown -R node:node /app

USER node
EXPOSE 3001
CMD ["npm", "run", "start:dev"]

FROM node:20.19.5-alpine3.21 AS build

WORKDIR /app

RUN apk add --no-cache python3 make g++ openssl
COPY apps/api/package*.json ./
COPY apps/api/prisma ./prisma/
RUN npm ci && npx prisma generate
COPY apps/api/ .
RUN npm run build

FROM node:20.19.5-alpine3.21 AS production

WORKDIR /app

RUN apk add --no-cache dumb-init openssl
COPY apps/api/package*.json ./
RUN npm ci --omit=dev
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/dist ./dist

USER 1001:1001
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD node -e "require('http').get('http://127.0.0.1:3001/api/health',r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "dist/main.js"]
