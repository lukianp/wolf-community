import Fastify from "fastify";
import cors from "@fastify/cors";
import { createServer } from "http";
import { env } from "./env.js";
import { prisma } from "./db.js";
import { attachSocket } from "./socket.js";

async function main() {
  const app = Fastify({ logger: true });
  await app.register(cors, { origin: env.corsOrigin, credentials: true });

  app.get("/health", async () => ({ ok: true }));

  const httpServer = createServer(app.server as any);
  // fastify uses its own server; bridge: use app.server
  attachSocket(app.server as any);

  await app.listen({ port: env.port, host: "0.0.0.0" });
  console.log(`API listening on http://localhost:${env.port}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
