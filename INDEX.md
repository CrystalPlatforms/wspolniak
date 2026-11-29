# INDEX.md — Project Map for AI Agents

> Generated: 2026-11-29 by /index-md. If older than 14 days, suggest running /index-md again.
> Read THIS file instead of scanning the repo. Never read files listed in § Secrets map.

## 1. Overview

**Wspólniak** is a private, self-hosted family photo-sharing service on Cloudflare (one family = one instance = one admin), AGPL-3.0-or-later, Polish UI. Login is passwordless via admin-distributed magic links (long-lived cookie); members install it as a PWA and get Web Push notifications. Production features: chronological feed with infinite scroll; posts with images (HEIC auto-converted via Cloudflare Images), polls, locations, R2 post-file attachments; comments; emoji reactions with who-reacted dialogs; albums (editable by creator/admin, ZIP download); bookmarks; pinned posts; family calendar with a daily cron posting D-7/D-0 reminder posts; stats/leaderboard; keyword search across posts+comments+albums; YouTube video tab (resumable upload, OAuth-connected channel); admin panel (members, share codes, maintenance mode, YouTube connection); public share links; in-app `/docs` knowledge base. **Removed — do not reintroduce:** chat + Durable Object `ChatRoom` (#245; `/app/chat` is a redirect stub), the AI assistant "AL" on Groq (replaced by `/app/search`; DB columns `users.ai_opt_in`/`ai_blocked` are dead), self-hosted video library (videos live on YouTube), album videos, and the "Wspólniak Glass" UI (v9, enforced by a test). A large refactor landed 2026-11-28/29 (commits 9f0cf61..8f1ee36): central error boundary, typed API client, feature-folder components, PGlite-backed query tests — this index reflects that tree.

## 2. Tech stack

| Layer | Technology |
|---|---|
| Framework | TanStack Start (SSR + Router + Query + Form), React 19 |
| API | Hono on Cloudflare Workers (custom entry `src/server.ts`) |
| DB | Neon PostgreSQL serverless (neon-http driver) + Drizzle ORM 0.45 |
| Storage | Cloudflare Images (HEIC→variants), R2 bucket `POST_FILES` (private) |
| Video | YouTube Data API resumable upload, OAuth refresh token encrypted at rest |
| Push | Web Push VAPID |
| Styling | Tailwind CSS v4 + Shadcn/UI (new-york/zinc), Tabler icons, motion, shiki |
| Testing | Vitest 4 (jsdom default) + Testing Library + PGlite for real-SQL DB tests |
| Lint/format | Biome 2.4.4 (tabs, double quotes, 100 cols) |
| Release | semantic-release (angular preset) on GitHub Actions |
| Package mgr | pnpm 12 (workspace file hoists `@tanstack/*` for workerd) |
| Language | TypeScript strict, path alias `@/*` → `src/*` |

## 3. Directory map

| Path | Purpose |
|---|---|
| `src/server.ts` | CF Workers entry (fetch + scheduled) — see §4 |
| `src/start.tsx`, `src/router.tsx` | TanStack Start instance / router with Query integration |
| `src/routes/` | File-based routes; `app/*` (feed, post.$id, albums, calendar, search, stats, video, settings, admin, chat-redirect), `auth/error`, `setup`, `share`, `shared-post.$id`, public docs pages (`bugs.$slug`, `product.$slug`, `technical.$slug`, `credits`) |
| `src/components/app/` | Feature folders: `admin`, `albums`, `comments`, `composer`, `feed`, `posts`, `reactions`, `shared`, `shell` (nav/boot/search-results/calendar-grid) |
| `src/components/` (rest) | `auth`, `docs`, `landing`, `maintenance`, `pwa`, `setup`, `share`, `theme`, `video`, `ui` (Shadcn — do not hand-edit) |
| `src/api/` | Client API layer: `client.ts` (`api`, `apiRequest`, `ApiError`) + one typed module per domain + `serialized.ts`. No raw `fetch` outside it |
| `src/core/` | Server-only services: `errors.ts`, `notify.ts`, `push.ts`/`web-push.ts`, `session.ts`, `feed.ts`, `authorization.ts`, `album-downloads.ts`, `post-files.ts`, `functions/` (TanStack server fns), `youtube/` (connection/oauth/upload/videos/crypto) |
| `src/hono/` | `api.ts` (mounts all endpoints under `/api`), `factory.ts`, `http.ts`, `api/*.ts` (one module per domain), `middleware/` (auth, admin, rate-limit) |
| `src/db/` | Domain modules (below) + `setup.ts`, `rows.ts`, `schema.ts` (aggregate), `migrations/{dev,production}` |
| `src/db/{domain}` | 16 domains: albums, bookmarks, calendar, comments, health, identity (users/sessions/magic-links/crypto), instance (config + YouTube token), mentions, pinned-posts, post-files, post-reactions, posts (+polls, search), push-delivery-events, push-subscriptions, stats, video-uploads. Leaf `table.ts`/`queries.ts`/`schema.ts`/extras + `index.ts` barrel `export *` |
| `src/lib/` | Framework-free helpers: crypto, encoding, time, search, network, reorder, content-disposition, download-image, android-bridge, waiting-room, seo, use-copied, use-in-view, utils (`cn`) |
| `src/images/` | Client image pipeline: compress (+worker), shrink, upload, Cloudflare/Images clients, schema |
| `src/pwa/` | SW detect, head-links, install-prompt, online-status, push-subscription, sw-update-reload hooks |
| `src/calendar/` | `job.ts` (cron orchestration), `timezone.ts` (Poland calendar math) |
| `src/docs/` | In-app docs system: `content/{bugs(6),product(10),technical(12)}/*.md`, registry/host/highlight/manifest, `coverage-matrix.md`, `zero-secrets.test.ts` |
| `src/test/` | Test infra: `db.ts` (PGlite), `api-session.ts`, `setup.ts`, `post-fixture.ts`, `fake-xhr.ts`, `cloudflare-workers-stub.ts`, `intersection-observer-stub.ts` |
| `src/integrations/tanstack-query/` | Query client + root provider |
| `scripts/` | `inject-sw-version.mjs`, `regenerate-admin-token.ts`, `trigger-calendar-job.ts` |
| `public/` | `sw.js`, `manifest.webmanifest`, icons/logos, `emoji/`, `robots.txt` |
| `android/` | Android WebView wrapper (Gradle/Kotlin-less project: `app/`, `build.gradle.kts`; `gradle.properties` ⚠️ secrets map) |
| `plans/` | Historical PRDs/plans (see §8; untracked) |
| `.claude/` | `CLAUDE.md` (symlink→AGENTS.md), `rules/` (15 files, scoped `paths:` frontmatter), `agents/` (dd-i, dd-w, mvp-e), `commands/` (implement, verify-dd), `settings.json` (hooks + denies) |
| `.github/` | `workflows/release.yml`, `ISSUE_TEMPLATE/tdd-vertical-slice.md` |

## 4. Key files & entry points

| File | One-liner |
|---|---|
| `src/server.ts` | Workers entry: `initDatabaseFromEnv(env)` per request; `/api/*` → `apiHono`; `/app/u/*` (MAGIC_LINK_PATH) → authHono; `/docs` canonicalization (301 to docs.* on prod host); else lazy-imported TanStack SSR handler (dynamic import works around HMR `createStartHandler` bug, TanStack#7285); `scheduled` → calendar job |
| `src/scheduled.ts` | `runScheduled()` → `runCalendarJob(new Date(), env, ctx)`; the only cron trigger (06:00 UTC daily) |
| `src/router.tsx` | `createRouter(routeTree.gen)` + SSR-Query integration + pending skeleton |
| `src/hono/api.ts` | Mounts ~20 endpoint modules under `/api` (health, setup, share, auth/logout, app/images\|posts\|post-files\|albums\|bookmarks\|calendar\|push\|search\|app, admin, admin/calendar, video, public/posts) |
| `src/hono/factory.ts` | `createHono()` (public) / `createAuthedApi()` (applies `authMiddleware` once, types `c.get("user")`), central `onError` (AppError→`{error,details?}`, else log+500), `getOrigin()` |
| `src/hono/http.ts` | `parseJson(c, schema, opts?)`, `orNotFound()`, `forbidden()` |
| `src/db/setup.ts` | `initDatabaseFromEnv(env)` idempotent singleton (neon-http) + `getDb()` |
| `src/db/rows.ts` | `firstRow()` (null=missing) vs `requireRow()` (no row from RETURNING = `UnexpectedResultError`) |
| `src/api/client.ts` | Typed client: `api` object, `apiRequest`, `apiErrorFromResponse`, `ApiError` (status + `{error,details?}` body) |
| `src/core/errors.ts` | Exactly `AppError(message, status, details?)` + `UnexpectedResultError` — no `Result<T>`/`ErrorCode`/`isUniqueViolation` |
| `src/core/notify.ts` | Push orchestration for new post / new comment / mentions (fan-out, delivery events, dead-subscription cleanup) |
| `src/core/youtube/connection.ts` | `youtubeConfig(env)` (null = not configured), access-token cache (60 s margin), background delete; only module touching YouTube env+DB |
| `src/core/session.ts` | `getSessionUser(secret)` for server functions via `resolveSessionUser` (single session reader in `src/db/identity/queries.ts`) |
| `src/bundle-hygiene.test.ts` | Walks client dirs (api, components, routes, pwa, lib, images, docs, core/functions) and fails if any import chain reaches drizzle-orm/@neondatabase; also asserts zero Glass references |
| `src/test/db.ts` | PGlite harness: schema pushed from `@/db/schema`, tables truncated per test, `setupTestDb()` + `seedUser`/`seedPost` |
| `src/test/api-session.ts` | `mockSessionUser(user)` + `SESSION_COOKIE`; test must `vi.mock("@/db/identity/queries")` |
| `scripts/inject-sw-version.mjs` | Post-build: replaces `__BUILD_ID__` in `dist/client/sw.js` with 8-char git SHA; fails hard if placeholder missing |
| `scripts/regenerate-admin-token.ts` | CLI (dev/prod vars) regenerating the admin magic link |
| `scripts/trigger-calendar-job.ts` | Runs `runCalendarJob` locally against DEV DB with optional `JOB_DATE` — `pnpm dev` never fires the cron |
| `src/lib/crypto.ts` / `encoding.ts` / `time.ts` / `search.ts` | Web Crypto helpers / base64url+hex codecs / day math (`utcDayStart`) / query tokenization+ranking shared by posts/comments/albums search |
| `src/styles.css` | Tailwind v4 entry + Shadcn zinc theme (CSS vars) |
| `public/sw.js` | SW: push handling, precache, cache-first for same-origin GET (skipped on localhost), per-build `CACHE_NAME` from `__BUILD_ID__` |

## 5. Commands (package.json)

| Command | Purpose |
|---|---|
| `pnpm dev` | Vite dev server :3000 (does NOT run cron/scheduled) |
| `pnpm build` / `build:production` | Vite build + inject-sw-version; prod adds `DEPLOY_ENV=production --mode production` |
| `pnpm deploy` / `deploy:production` | build + `wrangler deploy` (prod uses `--env=''` against baked `dist/server/wrangler.json`) |
| `pnpm serve` | Preview production build |
| `pnpm test` / `test:watch` / `test:coverage` | Vitest run / watch / v8 coverage |
| `pnpm types` | `tsc --noEmit` |
| `pnpm lint` / `lint:fix` / `lint:ci` | Biome check / --write / ci |
| `pnpm knip` | Unused files/deps/exports (zero findings expected) |
| `pnpm cf-typegen` | `wrangler types` → regenerates worker-configuration.d.ts |
| `pnpm db:dev:generate\|migrate\|pull\|studio` | Drizzle Kit via `.dev.vars` → `src/db/migrations/dev` |
| `pnpm db:production:generate\|migrate\|pull` | Drizzle Kit via `.production.vars` → `src/db/migrations/production` |
| `pnpm admin:dev:regenerate` / `admin:production:regenerate` | Regenerate admin magic link |
| `pnpm calendar:dev:trigger` | Manual calendar cron run (optional `JOB_DATE=`) |
| `pnpm release` / `release:dry` | semantic-release |
| `pnpm deps` / `deps:update` / `deps:major*` | taze minor/major updates |

Note: `db:dev:seed` was **removed** — no seed script exists.

## 6. Tests

- Vitest 4, `globals: true` (never import describe/it/expect), default env **jsdom**, setup `src/test/setup.ts`, alias `@`→src and `cloudflare:workers`→`src/test/cloudflare-workers-stub.ts`.
- Include `src/**/*.test.{ts,tsx}`; **exclude `src/routes/**`** (route logic tested by importing `Route.options` directly, e.g. `legacy-chat-redirect.test.ts`).
- **207 test files, ~1690 test cases** (~1780 including parameterized).
- **PGlite harness** (real in-memory Postgres): file starts with SPDX header then **`// @vitest-environment node` on line 2**; `setupTestDb()` top-level; mock seam `vi.mock("@/db/setup", … { getDb: () => testDb() })`; seed inside tests (tables truncate per test). Doc-comment in `src/test/db.ts`.
- API endpoint tests: `mockSessionUser()` from `src/test/api-session.ts` + `vi.mock("@/db/identity/queries", { resolveSessionUser: vi.fn() })`, requests carry `Cookie: session=test-session`.
- Meta-tests enforce conventions: `src/bundle-hygiene.test.ts`, `spdx-headers.test.ts`, `styles.test.ts`, `src/docs/coverage.test.ts` + `zero-secrets.test.ts`.

## 7. CI/CD

`.github/workflows/release.yml` — on push to `main` only: pnpm → Node lts → `pnpm install --frozen-lockfile` → `lint:ci` → `types` → `test` → `npx semantic-release` (GIT_AUTHOR/COMMITTER = MrCrystal2). No deploy job — deploys are manual (`pnpm deploy[:production]`). `.releaserc.json`: angular preset (`feat`→minor, `fix`/`perf`/`revert`/`refactor`→patch, breaking→major), changelog → CHANGELOG.md, `@semantic-release/git` commits back as `chore(release): X [skip ci]`.

## 8. Docs & plans

| Path | Content |
|---|---|
| `README.md` | Product pitch, user guide, self-host quick start. Roadmap section is stale (features listed there are implemented) |
| `CLAUDE.md` | Agent conventions (architecture, error handling, testing, upload status, AL history, no-branch git) |
| `AGENTS.md` | Same content (`.claude/CLAUDE.md` symlinks to it) |
| `CHANGELOG.md` | Auto-generated by semantic-release |
| `LICENSE` | AGPL-3.0-or-later |
| `.claude/rules/` (15) | `api/{cloudflare-workers,hono}.md`, `db/{drizzle,neon,zod}.md`, `frontend/{form-patterns,react,shadcn-tweakcn,tanstack,ui}.md`, `atomic-imports.md`, `cloudflare-deployment.md`, `deep-modules.md`, `error-handling.md`, `general.md` — scoped `paths:` frontmatter |
| `.claude/agents/` + `commands/` | `dd-i`, `dd-w`, `mvp-e`; `/implement`, `/verify-dd` |
| `src/docs/content/bugs/` (6) | big-photo, magic-link-not-arriving, push-notifications-missing, slow-upload, stale-content-cache, youtube-video-problems |
| `src/docs/content/product/` (10) | albums, calendar, feed-and-posts, for-admins, library, logging-in, notifications-and-pwa, reactions-comments, uploading-photos, videos |
| `src/docs/content/technical/` (12) | architecture, database-and-domains, deploy-and-migrations, docs-under-the-hood, limits-and-performance, photo-upload-pipeline, push-under-the-hood, pwa-offline, security-and-privacy, stack, testing-strategy, video-pipeline |
| `src/docs/coverage-matrix.md` | Docs coverage tracking |
| `plans/` (7, untracked) | `chat-to-posts.md`, `chat-expansion.md` (historical), `wspolniak-android-wrapper-prd.md` (+` 2` dup), `wspolniak-glass.md` (removed feature, +` 2` dup), `wspolniak-contact-email.md` — historical PRDs |

## 9. Secrets map — ⚠️ DO NOT READ (detected by name/.gitignore only)

| Path | Likely type |
|---|---|
| `.env` | gitignored dotenv secrets |
| `.dev.vars` | local dev secrets (DATABASE_*, SESSION_SECRET, VAPID_*, CF Images, stale GROQ_API_KEY) |
| `.production.vars` | production secrets (same shape) |
| `.staging.vars` | gitignore pattern only — file absent on disk |
| `sync-secrets.sh` | script pushing `.production.vars` into Cloudflare |
| `android/gradle.properties` | Gradle props — may hold signing credentials |
| `scripts/regenerate-admin-token.ts` | matched `*token*` by name only — a CLI reading DB creds from env |
| `src/docs/zero-secrets.test.ts` | matched `*secret*` by name only — a test asserting no secrets in repo |
| `.wrangler/` | local Wrangler state |

`.example.vars` is the allowed template (names in §10). No `*.pem`/`*.key`/`id_rsa*`/`auth.json` found.

## 10. Env variables (names only)

| Var | Purpose |
|---|---|
| `APP_URL` | Base URL (dev `http://192.168.9.14:3000`, prod `https://wspolniak.com`) — auth callbacks, origins, YouTube redirect default |
| `DATABASE_HOST` / `DATABASE_USERNAME` / `DATABASE_PASSWORD` | Neon Postgres (HOST includes db name + sslmode/pooler) |
| `SESSION_SECRET` | Signs session cookies; reused as YouTube OAuth state secret |
| `CLOUDFLARE_ENV` | Environment marker (`dev`) |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare account |
| `CLOUDFLARE_IMAGES_API_TOKEN` / `CLOUDFLARE_IMAGES_ACCOUNT_HASH` | Cloudflare Images API + delivery hash |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT` | Web Push (optional — app detects "not configured") |
| `YOUTUBE_CLIENT_ID` / `YOUTUBE_CLIENT_SECRET` / `YOUTUBE_TOKEN_ENCRYPTION_KEY` / `YOUTUBE_REDIRECT_URI` | YouTube OAuth (optional; redirect defaults to `${APP_URL}/api/video/oauth/callback`) |
| `GROQ_API_KEY` | Legacy from the removed AI assistant — may linger in vars files; do not touch |
| `DEPLOY_ENV`, `JOB_DATE` | CLI-only: prod build selects wrangler.prod.jsonc; `JOB_DATE` for calendar trigger |

## 11. Gotchas

- **Error model (post-refactor):** throw `AppError(message, status, details?)`; mapping to HTTP is the central `onError` in `src/hono/factory.ts`. **No `Result<T>`, no `ErrorCode`, no `isUniqueViolation()`** — for pg errors read `error.cause.code` inline (Drizzle wraps into `DrizzleQueryError`; `error.message` is the SQL text).
- **Endpoint factories:** never `new Hono()` in API modules — `createAuthedApi()` (auth inside the factory; `c.get("user")` typed) or `createHono()` (public). Admin zone applies `adminMiddleware` once in `hono/api/admin.ts`. Validation: `parseJson(c, schema)` / `orNotFound()` / `forbidden()` from `src/hono/http.ts` with named Zod schemas from `@/db/{domain}`; `@hono/zod-validator` is NOT installed.
- **DB layer:** domain barrels are `export *`; server imports `@/db/{domain}`, but **client code imports only leaf schema files** (e.g. `@/db/posts/schema`) — a barrel import leaks drizzle into the browser and fails `src/bundle-hygiene.test.ts`. `src/db/index.ts` does not exist — import setup from `@/db/setup`. No relations schema → `db.query.*` unavailable; compose with joins. Row reads via `firstRow`/`requireRow` (`src/db/rows.ts`).
- **Session:** one reader — `resolveSessionUser` in `src/db/identity/queries.ts`, used by both `authMiddleware` and `src/core/session.ts`. DB init: `initDatabaseFromEnv(env)` per request/cron/script.
- **Client API:** all HTTP goes through `src/api/*` (typed modules, query-key factories) — no raw `fetch` in components; limits are named constants exported from `src/db/*/schema.ts` leaf files (single source for server AND client).
- **Tests:** PGlite files need `// @vitest-environment node` on **line 2** (line 1 = SPDX header); `setupTestDb()` top-level + `vi.mock("@/db/setup")`; `src/routes/**` excluded from vitest.
- **Biome PostToolUse hook hazard:** every Edit/Write runs `biome check --write --unsafe` — it can delete `console.*` calls without a `// biome-ignore lint/suspicious/noConsole:` line and rename momentarily-unused symbols to `_name` mid-edit. Make atomic edits (import + usage in one Edit); after edits grep `\b_[a-zA-Z]` for accidental renames.
- **Hard-blocked files:** PreToolUse hook rejects edits to `src/routeTree.gen.ts` and `worker-configuration.d.ts` (run `pnpm cf-typegen` after wrangler changes).
- **Deployment:** two standalone wrangler files, no `env:` blocks (vite plugin bakes only top-level config): `wrangler.jsonc`=dev (`wspolniak-dev`), `wrangler.prod.jsonc`=prod (`wspolniak`, wspolniak.com + docs.wspolniak.com). Production MUST go through `pnpm build:production`; verify with `wrangler deploy --env='' --dry-run` printing name `wspolniak`. Zone SSL Full; never use the CF "HTTP→HTTPS redirect rule" template (301 loops).
- **Git:** no branches, no PRs — commit + push straight to `main`; semantic-release tags from conventional commits. Never add Co-Authored-By / bot attribution (owner rule).
- **UI language is Polish** — all user-facing strings, error messages, docs content.
- **`pnpm dev` does not fire crons** — use `pnpm calendar:dev:trigger` (optionally `JOB_DATE='…'`).
- **Upload timeouts:** quick JSON requests have a 7 s client cap (`UPLOAD_TIMEOUT_MS`); file and video uploads deliberately have NO hard timeout (slow-link warning from ~100 KB/s; chunked video with own progress). In-flight ideas: oversized-image crop/compress, limit 15 MB→19 MB (CF Images ceiling 20 MB).
- **SW versioning chain:** `public/sw.js` `__BUILD_ID__` → `scripts/inject-sw-version.mjs` (last build step) replaces it with the git SHA → `CACHE_NAME` busts per deploy. Placeholder missing → build fails; the build script chain must keep the `&& node scripts/inject-sw-version.mjs`.
- **Deep modules (Ousterhout):** small interface, large implementation; test at boundaries; max **500 lines per source file**.
- **Dead DB columns:** `users.ai_opt_in` / `ai_blocked` — leftovers from the removed AI assistant, never use them.
- **Duplicate 0003 migration:** `src/db/migrations/production/` (and `dev/`) hold both `0003_blue_titania.sql` and `0003_good_vin_gonzales.sql` (issue #255) — check `meta/_journal.json` before touching anything; migrations are never hand-edited.
- **macOS " 2" duplicate files:** Finder/iCloud copies (`name 2.ext`) exist across `src/` and `plans/` — edit the canonical file, never the ` 2` copy; they pollute greps and can add lint noise.
- **Dev quirks:** HMR overlay disabled and `server-entry` dynamically re-imported in `server.ts` (TanStack#7285); `pnpm-workspace.yaml` must hoist `@tanstack/*` (workerd can't follow pnpm symlinks); `tsconfig` excludes `ai-demo` (separate private project — never commit or scan it); vitest stubs `cloudflare:workers`.
- **Stale docs:** README roadmap and `plans/*.md` are historical — trust the tree, `CLAUDE.md` and `.claude/rules/`.
