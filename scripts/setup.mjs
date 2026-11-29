#!/usr/bin/env node
/**
 * One-command setup for local development.
 *
 *   node scripts/setup.mjs        (or: npm run setup)
 *
 * Steps:
 *   1. verify Node >= 18
 *   2. npm ci (install all workspaces)
 *   3. create apps/api/.env from apps/api/.env.example if missing (random JWT secret)
 *   4. start Postgres + Redis via Docker Compose (if Docker is available)
 *   5. generate the Prisma client
 *   6. apply committed migrations (prisma migrate deploy)
 *   7. seed demo data (npm run db:seed)
 *   8. print next steps
 *
 * This script is cross-platform. It does NOT start the dev servers; run
 * `npm run dev` afterwards.
 */
import { execFileSync, execSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, copyFileSync, mkdirSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(fileURLToPath(new URL(".", import.meta.url)), "..");
const apiDir = path.join(root, "apps", "api");
const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
const npxCmd = process.platform === "win32" ? "npx.cmd" : "npx";

function log(msg) {
  console.log(`\n[setup] ${msg}`);
}

function run(cmd, args, opts = {}) {
  log(`$ ${cmd} ${args.join(" ")}`);
  execFileSync(cmd, args, { stdio: "inherit", shell: process.platform === "win32", ...opts });
}

function commandExists(cmd) {
  try {
    execSync(process.platform === "win32" ? `where ${cmd}` : `command -v ${cmd}`, { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  // 1. Node version
  const major = Number(process.versions.node.split(".")[0]);
  if (Number.isNaN(major) || major < 18) {
    console.error(`[setup] Node >= 18 required, found ${process.versions.node}`);
    process.exit(1);
  }
  log(`Node ${process.versions.node}`);

  // 2. Install workspaces
  run(npmCmd, ["ci"], { cwd: root });

  // 3. apps/api/.env
  const envPath = path.join(apiDir, ".env");
  const examplePath = path.join(apiDir, ".env.example");
  if (!existsSync(envPath)) {
    if (existsSync(examplePath)) copyFileSync(examplePath, envPath);
    else {
      mkdirSync(apiDir, { recursive: true });
      writeFileSync(
        envPath,
        [
          "PORT=4000",
          "DATABASE_URL=postgresql://wolf:wolf@localhost:5433/wolf",
          "REDIS_URL=redis://localhost:6380",
          "JWT_SECRET=dev-secret-change-me",
          "CORS_ORIGIN=http://localhost:5173",
          "",
        ].join("\n"),
      );
    }
    // Replace the placeholder secret with a random one for local dev.
    let content = readFileSync(envPath, "utf8");
    content = content.replace(
      /JWT_SECRET=.*/,
      `JWT_SECRET=${randomBytes(32).toString("hex")}`,
    );
    writeFileSync(envPath, content);
    log("Created apps/api/.env with a random JWT_SECRET.");
  } else {
    log("apps/api/.env already exists; leaving it untouched.");
  }

  // 4. Postgres + Redis via Docker
  const hasDocker = commandExists("docker");
  if (hasDocker) {
    try {
      run("docker", ["compose", "up", "-d", "postgres", "redis"], { cwd: root });
      log("Waiting for Postgres/Redis to be ready...");
      await sleep(5000);
    } catch (e) {
      console.warn("[setup] docker compose failed; ensure Postgres (5433) + Redis (6380) are running manually.", e.message);
    }
  } else {
    console.warn(
      "[setup] Docker not found. Start Postgres on localhost:5433 (user/pass/db 'wolf') and Redis on localhost:6380 yourself, then re-run.",
    );
  }

  // 5. Prisma client
  run(npxCmd, ["prisma", "generate"], { cwd: apiDir });

  // 6. Migrations (with a short retry loop for slow-starting Postgres)
  let migrated = false;
  for (let attempt = 1; attempt <= 5 && !migrated; attempt++) {
    try {
      run(npxCmd, ["prisma", "migrate", "deploy"], { cwd: apiDir });
      migrated = true;
    } catch (e) {
      console.warn(`[setup] migrate deploy attempt ${attempt} failed; retrying...`, e.message);
      await sleep(3000);
    }
  }
  if (!migrated) {
    console.warn("[setup] Could not apply migrations. Ensure DATABASE_URL in apps/api/.env is reachable.");
  }

  // 7. Seed demo data
  try {
    run(npmCmd, ["run", "db:seed"], { cwd: root });
  } catch (e) {
    console.warn("[setup] seeding failed (non-fatal). Re-run `npm run db:seed`.", e.message);
  }

  // 8. Next steps
  console.log(`
[setup] Done.

  Start the app:      npm run dev
  Web app:            http://localhost:5173
  API:                http://localhost:4000  (Socket.IO at /socket.io; GET /health -> {"ok":true})
  Smoke test:         node scripts/smoke.mjs

  Demo logins (password: password123):
    alice@wolf.local       free
    vip@wolf.local         vip
    premium@wolf.local     premium

  Docs: README.md  docs/GETTING-STARTED.md  docs/DEPLOYMENT.md
`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
