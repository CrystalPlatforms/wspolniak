---
paths:
  - src/db/**
  - src/hono/**
  - src/core/errors.ts
---

# Error Handling

## Layered Approach

| Layer | Pattern | Location |
|-------|---------|----------|
| DB | Drizzle wraps pg errors in `DrizzleQueryError` | `src/db/` |
| API | Throw `AppError`; central `onError` maps it to HTTP | `src/hono/factory.ts` |
| Frontend | Handle the `{ error, details? }` response in mutations | `src/routes/`, `src/components/` |

## Error Infrastructure

`src/core/errors.ts` exports exactly two classes:

- `AppError(message, status, details?)` — known, expected error (validation, missing resource, forbidden, limit). `status` is a `ContentfulStatusCode`; `details` goes into the response body unchanged.
- `UnexpectedResultError` — a result violates code assumptions (e.g. `INSERT … RETURNING` without a row). Not a user error: it propagates to the global handler, which logs the cause and answers a generic 500.

There is no `Result<T>`, no `ErrorCode` union and no `isUniqueViolation()` — known errors are thrown as `AppError`.

## Central HTTP Mapping

`createHono()` / `createAuthedApi()` (`src/hono/factory.ts`) register `onError` once, so every endpoint shares it:

- `AppError` → `c.json({ error, details? }, status)` with the error's own status
- anything else → `console.error` + plain-text `Internal Server Error` 500

Handlers never register their own error middleware. Typical helpers from `src/hono/http.ts`:

- `orNotFound(value)` — resolves the value; `null`/`undefined` throws a 404 `AppError`
- `forbidden(message?)` — a 403 `AppError`
- `parseJson(c, schema, options?)` — Zod-validates the request body; invalid body or broken JSON throws a 400 `AppError` (`details: error.flatten()` by default; `{ error }` fixes the message; `{ firstIssue: true }` uses the first Zod issue message)

## Drizzle Error Unwrapping

`error.cause` holds original Postgres error, NOT `error.message`.
`error.message` = `"Failed query: <SQL>\nparams: <values>"` — never contains constraint info.
Check `error.cause.code` for pg codes (e.g. `23505` = unique violation) — inline, there is no helper for it.

## Response Consistency

```ts
// Success
return c.json({ data: entity })
return c.json({ data: entities, meta: { total, page } })

// Error — thrown as AppError, mapped by the central onError
{ error: 'Not found' }                         // 404
{ error: 'Validation failed', details: {…} }   // 400
```
