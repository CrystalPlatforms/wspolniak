---
paths:
  - "src/db/**/*.ts"
---

# Drizzle ORM Rules

## Schema Definition

- Use `pgTable()` with explicit column types
- Define tables in `{domain}/table.ts`
- No relations schema — nested data is composed with SQL-like joins in query functions
- Never edit auto-generated files

```ts
export const users = pgTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})
```

## Type Inference

- Use `InferSelectModel<typeof table>` for select types
- Use `InferInsertModel<typeof table>` for insert types
- Export types alongside tables

```ts
export type User = InferSelectModel<typeof users>
export type NewUser = InferInsertModel<typeof users>
```

## Query Patterns

- Use the SQL-like API (`db.select()…`, joins) — no relations are defined, so `db.query.*` is unavailable
- Always use `eq()`, `and()`, `or()` helpers
- Drizzle outputs exactly 1 SQL query—leverage for serverless

```ts
const result = await db.select().from(users)
  .leftJoin(posts, eq(posts.authorId, users.id))
  .where(eq(users.id, userId))
```

## Migrations

- Never manually edit generated migration files
- Run `pnpm db:dev:generate` then `pnpm db:dev:migrate` (or `db:production:generate` / `db:production:migrate`)
- Test migrations on dev/staging before production

## Domain Module Pattern

Leaf files per domain; `index.ts` is a bare barrel (`export *` from every leaf):

```
src/db/{domain}/
├── table.ts      # pgTable definition
├── queries.ts    # DB operations (on getDb())
├── schema.ts     # Named Zod schemas (createPostSchema, …)
└── index.ts      # export * from every leaf file
```

Leaves vary per domain (`posts/` also has `polls.ts`, `search.ts`; `identity/` has `crypto.ts`, `magic-link.ts`, `session.ts`).

Server code imports the barrel `@/db/{domain}`; client code imports ONLY leaf files without DB access — a barrel import would leak drizzle into the browser bundle (enforced by `src/bundle-hygiene.test.ts`). Query functions are tested against in-memory Postgres (PGlite) via `@/test/db`.

## Query Layer

- All queries call `getDb()` — never accept DB as parameter
- Return typed results
- Use `.returning()` on mutations to avoid extra round trips
