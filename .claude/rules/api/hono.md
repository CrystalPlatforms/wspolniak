---
paths:
  - "src/hono/**/*.ts"
---

# Hono Framework Rules

## Endpoint Apps

Never build `new Hono()` directly in API modules — use the factories from `src/hono/factory.ts`:

- `createAuthedApi()` — session required. It applies `authMiddleware` to every route registered on it (once, inside the factory — never per module). `c.get("user")` is typed (`SessionPayload`).
- `createHono()` — public endpoint (health, login, share, magic-link auth). `c.get("user")` may be undefined.

Both register the central `onError`: `AppError` → `{ error, details? }` with its status; anything else → logged + plain-text 500.

```ts
import { createAuthedApi } from '@/hono/factory'
import { orNotFound, parseJson } from '@/hono/http'
import { createPostSchema, createPost } from '@/db/posts'

const endpoint = createAuthedApi()

endpoint.post('/', async (c) => {
  const user = c.get('user')
  const data = await parseJson(c, createPostSchema)
  return c.json({ data: await createPost(user.userId, data) }, 201)
})
```

## Middleware

- Auth lives inside `createAuthedApi()` — do not re-apply `authMiddleware`
- Admin zone: the module creates its own `createAuthedApi()` and applies `adminMiddleware` once (see `src/hono/api/admin.ts`)
- Rate limiting per module where needed: `createRateLimiter({ windowMs, max })` from `src/hono/middleware/rate-limit` (e.g. access-code verify/login at 5/min/IP)
- There is no requestId/errorHandler/cors chain — error handling IS the factory's `onError`
- Access env via `c.env`, not `process.env`

## Route Structure

- One module per domain: `src/hono/api/{name}.ts`, mounted in `src/hono/api.ts` under `/api/...`
- Handlers are thin wrappers: HTTP concerns only; call query functions from `@/db/{domain}`

## Request Validation

Use `parseJson(c, schema, options?)` from `src/hono/http.ts` with named Zod schemas from `@/db/{domain}` — never inline `z.object()` in a handler. `@hono/zod-validator` is NOT installed; do not import it.

```ts
const data = await parseJson(c, updatePostSchema)                  // 400 + details on failure
const data = await parseJson(c, codeSchema, { error: 'Zły kod' })  // fixed message, no details
const data = await parseJson(c, formSchema, { firstIssue: true })  // first Zod issue as error
```

## Response Shapes

```ts
// Success
return c.json({ data: entity }, 201)
return c.json({ data: entities })

// Error — throw AppError (or use orNotFound/forbidden); onError shapes the body
{ error: 'Not found' }                        // 404
{ error: 'Validation failed', details: {…} }  // 400
```
