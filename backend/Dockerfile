

FROM node:24 AS Builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-slim AS Production
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=Builder ./app/dist ./dist

ENV NODE_ENV=prod
ENV PORT=9000

EXPOSE 9000

CMD ["npm", "run", "start:prod"]