# Development

## Setup

```bash
npm run setup        # or manual; see GETTING-STARTED
npm run dev          # api :4000 + web :5173
```

Node 18+; Postgres 16 + Redis 7 (`npm run db:up`). `apps/api/.env`. 

## Repo conventions

- **TypeScript strict** both apps + shared. No `any`-heavy new code (server uses `any` in handlers today). 
- api `"type":"module"`, **`.js` import suffixes**, `moduleResolution Bundler`, `ESNext`, output `dist`. 
- web Vite + `@vitejs/plugin-react`, `tsc -b`. 
- Tailwind + `index.css`; reuse `.panel`,`.btn-*`,`badge-*`. 
- `import type` for types. 
- No source product references. Clean-room. 
- `.gitignore`. 

## Scripts

Root `setup|dev|dev:api|dev:web|build|start|db:up|db:down|db:migrate|db:seed`. api `dev|build|start|typecheck|db:migrate|db:seed|db:generate`. web `dev|build|preview|typecheck`. 

```bash
npm --workspace apps/api run typecheck
npm --workspace apps/web run typecheck
npm run build
npx tsc --noEmit                 # per workspace
```

## Typecheck / build

```bash
npm --workspace apps/api run typecheck && npm --workspace apps/web run typecheck
npm run build                    # api tsc ; web tsc -b && vite build
npm --workspace apps/web run preview   # serve dist :4173 (SPA)
```

Prisma: `npx prisma generate` (stop dev procs on Windows first). 

## Smoke test

```bash
node scripts/smoke.mjs            # API_URL env; SMOKE_EMAIL; expects seeded db
```
46 checks; reseed `npx tsx apps/api/prisma/seed.ts` (api) for clean run. **Mutates** db. 

## Adding a realtime command

1. `register("area verb", async (ctx,p)=>{ … })` in `apps/api/src/socket.ts`. 
2. Auth checks (`ctx.userId`,`isVip`,owner). 
3. Prisma. Return DTO. `throw new Error("...")`. 
4. `ioInstance?.to(...).emit("event …", …)`. 
5. Web `request("area verb", payload)`. 
6. Update `docs/SOCKET-API.md`. 

## Adding a page

`apps/web/src/pages/X.tsx`; `<Route element={<X/>}>` in `App.tsx`; nav in `Shell.tsx`; i18n keys `i18n.tsx`; types `lib/types.ts`. 

## Adding a Prisma model

edit `schema.prisma`; `npx prisma migrate dev --name …`; `npx prisma generate`; `tsc`. Update `docs/DATA-MODEL.md`. 

## Testing guidance

No framework shipped. Verify: `tsc`, `vite build`, `scripts/smoke.mjs`, manual `npm run dev`. Suggested `vitest`/`Playwright`. **Never weaken a check.** Report skipped/failed honestly. 

## Reset local

```bash
npm run db:down; docker compose up -d postgres redis
npm run db:migrate; npm run db:seed
```
or `docker compose down -v` + `npm run db:up`. Stop api before `prisma generate`. 

## Known local gotchas

Windows Prisma `EPERM`; `npx prisma db seed` not wired; `@wolf/shared` workspace; no hooks; `VITE_API_URL` build-time; CORS. See DEPLOYMENT §16. 

## Honesty rules for contributors

Don’t claim “done” without running; don’t fake voice/payments/admin; keep demo labels; update docs; no source references; no secrets. 
