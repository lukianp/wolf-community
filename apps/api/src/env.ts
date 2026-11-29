import "dotenv/config";

export const env = {
  port: Number(process.env.PORT ?? 4000),
  databaseUrl: process.env.DATABASE_URL ?? "postgresql://wolf:wolf@localhost:5433/wolf",
  redisUrl: process.env.REDIS_URL ?? "redis://localhost:6380",
  jwtSecret: process.env.JWT_SECRET ?? "dev-secret-change-me",
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
};
process.env.DATABASE_URL = env.databaseUrl;
