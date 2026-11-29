---
paths:
  - "src/db/**/*.ts"
---

# Neon Database Rules

## Connection Setup

- Singleton pattern: `initDatabaseFromEnv(env)` once in the Worker entry (idempotent), `getDb()` everywhere else
- Connection string built internally from `DATABASE_HOST` / `DATABASE_USERNAME` / `DATABASE_PASSWORD`
- Uses `drizzle-orm/neon-http` adapter (Neon HTTP driver implicit)

```ts
// src/db/setup.ts
import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'

let db: ReturnType<typeof drizzle>

export function initDatabaseFromEnv(env: {
  DATABASE_HOST: string
  DATABASE_USERNAME: string
  DATABASE_PASSWORD: string
}) {
  if (db) return db
  const connectionString = `postgres://${env.DATABASE_USERNAME}:${env.DATABASE_PASSWORD}@${env.DATABASE_HOST}`
  db = drizzle(neon(connectionString))
  return db
}

export function getDb() {
  if (!db) throw new Error('Database not initialized. Call initDatabaseFromEnv() first.')
  return db
}
```

## Initialization

- Call `initDatabaseFromEnv(env)` in `src/server.ts` fetch handler (and in cron/scripts via `process.env`)
- Import it from `@/db/setup` — `src/db/index.ts` does not exist
- DB env vars set via `.dev.vars` (local) or Cloudflare dashboard (remote)

## Environment Variables

```bash
DATABASE_HOST="ep-xxx.region.aws.neon.tech/neondb?sslmode=require"
DATABASE_USERNAME="neondb_owner"
DATABASE_PASSWORD="npg_xxx"
```

- HOST includes DB name, SSL params, and pooler config

## Query Layer

- All queries call `getDb()` — never accept DB as parameter
- Use `.returning()` for mutations
- Use `Promise.all()` for independent parallel queries

## Serverless Patterns

- Neon pooler endpoint in HOST — no manual pool config
- Singleton `db` cached per Worker isolate lifetime
- Stateless per-request query execution at edge
- Avoid long-running transactions in serverless
- Use `.onConflictDoNothing()` for idempotent inserts
