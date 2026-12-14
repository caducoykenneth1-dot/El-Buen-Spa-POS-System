FROM node:20.19.5-alpine3.21 AS development

WORKDIR /app

COPY apps/web/package*.json ./
RUN npm ci
COPY apps/web/ .
RUN chown -R node:node /app

USER node
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]

FROM node:20.19.5-alpine3.21 AS builder

WORKDIR /app

COPY apps/web/package*.json ./
RUN npm ci
COPY apps/web/ .
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.28-alpine AS production

COPY --from=builder /app/dist /usr/share/nginx/html
COPY infra/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 8080 8443
CMD ["nginx", "-g", "daemon off;"]
