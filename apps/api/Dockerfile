# syntax=docker/dockerfile:1
FROM node:20-bookworm
WORKDIR /app

# Install dependencies for the whole workspace (a stable lockfile is reused).
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN npm ci

# Application source.
COPY apps/api apps/api
COPY packages/shared packages/shared

# Make sure libssl is present for the Prisma engine, then generate the client.
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app/apps/api
RUN npx prisma generate
RUN npm run build

EXPOSE 4000

# Apply committed migrations, then start the server.
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/index.js"]
