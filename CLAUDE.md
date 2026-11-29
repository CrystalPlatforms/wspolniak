# CLAUDE.md

Ten plik dostarcza wskazówek Claude Code (claude.ai/code) przy pracy z kodem w tym repozytorium.

## O projekcie

**Wspólniak** to prywatny rodzinny serwis do dzielenia się zdjęciami — self-hostowany na Cloudflare. Jedna rodzina = jedna instancja = jeden admin. Bez haseł, z magic links, PWA i push notifications.

Stack technologiczny:
- **Frontend**: TanStack Start (SSR + Router + Query) + React 19
- **Backend**: Hono na Cloudflare Workers  
- **Baza danych**: Neon PostgreSQL + Drizzle ORM (serverless)
- **Storage**: Cloudflare Images (automatyczna konwersja HEIC → warianty)
- **Styling**: Tailwind CSS v4 + Shadcn/UI
- **Język**: TypeScript strict, polskie UI
- **Testing**: Vitest + Testing Library
- **Package manager**: pnpm

## INDEX.md — mapa projektu (czytaj PRZED szukaniem)

W root jest `INDEX.md` — wygenerowana mapa projektu dla agentów AI. **Za każdym razem, gdy chcesz czegoś znaleźć lub zeskanować repo, najpierw przeczytaj `INDEX.md`** (mapa katalogów, kluczowe pliki, komendy, gotchas) — oszczędzasz tokeny i skanowanie. Sekcji "Secrets map" nie pomijaj: ścieżki z niej są ZAKAZANE do czytania — wykrywaj je tylko po nazwie. Jeśli data generacji w nagłówku ma więcej niż 14 dni, zaproponuj regenerację przez `/index-md`.

## Komendy

### Development
```bash
pnpm dev                  # dev server (port 3000)
pnpm types                # type-check (tsc --noEmit)
pnpm test                 # run all tests
pnpm test:watch           # watch mode
pnpm lint                 # biome check
pnpm lint:fix             # biome auto-fix
```

### Build & Deploy
```bash
pnpm build                # production build (dev environment)
pnpm build:production     # production build (production environment)
pnpm deploy               # build + wrangler deploy (dev)
pnpm deploy:production    # build + deploy to production
```

### Database (środowisko-specific)
```bash
# Dev
pnpm db:dev:generate      # generate dev migrations
pnpm db:dev:migrate       # run dev migrations
pnpm db:dev:pull          # pull schema from dev DB
pnpm db:dev:studio        # Drizzle Studio (dev)

# Production
pnpm db:production:generate   # generate production migrations
pnpm db:production:migrate    # run production migrations
pnpm db:production:pull       # pull schema from production DB
```

### Admin utilities
```bash
pnpm admin:dev:regenerate         # regenerate admin magic link (dev)
pnpm admin:production:regenerate  # regenerate admin magic link (prod)
```

## Architektura High-Level

### Hybrydowy routing (CF Workers Entry)

`src/server.ts` to custom entry point dla Cloudflare Workers:
- `/api/*` → Hono API backend
- `/app/u/*` → Hono auth middleware  
- Reszta → TanStack Start SSR frontend

Każdy request inicjalizuje singleton DB connection przez `initDatabaseFromEnv(env)` (`src/db/setup.ts`).

### Domain-based architecture

```
src/db/{domain}/
├── table.ts        # Drizzle schema (pgTable)
├── queries.ts      # DB operations dla tej domeny (na getDb())
├── schema.ts       # Zod schemas (named schemas, np. createPostSchema)
└── index.ts        # barrel `export *` z plików liściastych
```

Pliki liściaste zależą od domeny (np. `posts/` ma też `polls.ts` i `search.ts`, `identity/` ma `crypto.ts`, `magic-link.ts`, `session.ts`).

Server importuje z beczki `@/db/{domain}`; kod klienta importuje TYLKO pliki liściaste bez dostępu do bazy (egzekwuje `src/bundle-hygiene.test.ts`). Query funkcje domen są testowane na prawdziwym Postgresie w pamięci (PGlite) przez `src/test/db.ts`.

Przykłady domen: `posts`, `comments`, `post-reactions`, `identity`, `instance`, `push-subscriptions`.

Każda domena eksportuje:
- Tabelę Drizzle (np. `users`)
- Typy: `User` (select), `NewUser` (insert)
- Zod schema: `userSchema` dla walidacji
- Query functions: `getUserById()`, `createUser()` itp.

### Frontend routing (TanStack Start)

- `src/routes/__root.tsx` — główny layout
- `src/routes/app/*` — trasy aplikacji (feed, posty, admin)
- `src/routes/auth/*` — setup i landing
- File-based routing: `post.$id.tsx` → dynamiczny segment
- Auto-generated `routeTree.gen.ts` — NIGDY nie edytować ręcznie

### API layer (Hono)

- `src/hono/api/` — endpointy Hono
- `src/hono/factory.ts` — `createAuthedApi()` (sesja wymagana, `c.get("user")` typowane — `authMiddleware` siedzi w środku fabryki) i `createHono()` (publiczne)
- Middleware admina (`adminMiddleware`) doklejany w module strefy admina; walidacja przez `parseJson(c, schema)` z `src/hono/http.ts` (plain Zod schemas z domen); rate limiting per moduł (`createRateLimiter`), np. weryfikacja/logowanie kodem dostępu — 5 prób/min/IP
- Handlers call query functions from `@/db/{domain}` (thin wrappers); błędy mapuje centralnie `onError` w factory (`AppError` → `{ error, details? }` z jego statusem, reszta → log + 500)

### PWA & Push

- `src/pwa/` — service worker, install prompt, online status
- Push notifications via Web Push VAPID
- Offline cache dla ostatnio załadowanego feedu

## Environment-specific configs

### Dwie konfiguracje Drizzle

- `drizzle-dev.config.ts` — development (`.dev.vars`)
- `drizzle-production.config.ts` — production (`.production.vars`)

Każdy ma własny folder migrations:
- `src/db/migrations/dev/` — dev migrations
- `src/db/migrations/production/` — production migrations

### Dwa environmenty w Cloudflare

Dwa osobne pliki (bez bloków `env:` — vite plugin piecze do builda tylko top-level config):
- `wrangler.jsonc` — dev (`wspolniak-dev`)
- `wrangler.prod.jsonc` — produkcja (`wspolniak`, wspolniak.com)

Deploy:
- `pnpm deploy` → dev (`wrangler.jsonc`)
- `pnpm deploy:production` → produkcja; musi iść przez `pnpm build:production` (`DEPLOY_ENV=production` przełącza `vite.config.ts` na `wrangler.prod.jsonc`) — szczegóły w `.claude/rules/cloudflare-deployment.md`

### Sekrety i env vars

- `.dev.vars` (gitignored) — local dev secrets
- `.production.vars` (gitignored) — production secrets
- Cloudflare dashboard — remote secrets (production)
- `APP_URL` — critical dla auth callback URLs

## Quality gates (przed PR)

Zawsze uruchom przed zakończeniem pracy:
```bash
pnpm types && pnpm test && pnpm lint
```

## Ważne konwencje

### Deep modules (Ousterhout)

Preferuj głębokie moduły (mały interface, duża implementacja):
- Eksportuj tylko to, co caller potrzebuje
- Testuj na granicach modułów, nie internów
- Unikaj shallow modules (wiele małych plików robiących mało)

### Error handling

- `AppError(message, status, details?)` z `@/core/errors` dla znanych błędów — mapowanie na HTTP jest centralne: `onError` w `src/hono/factory.ts` (`AppError` → `{ error, details? }` z jego statusem; reszta → log + 500)
- `orNotFound()`, `forbidden()`, `parseJson()` z `src/hono/http.ts` dla typowych przypadków
- Nie łap unexpected errors — niech propagate do global handler

### Testing

- Testy obok source: `*.test.ts` / `*.test.tsx`
- Vitest z globals — nie importuj `describe`/`it`/`expect`
- Path alias `@/` resolves to `src/`
- Route files (`src/routes/**`) excluded z test discovery

### Atomic imports

PostToolUse hooks (biome, eslint) mogą auto-deletować "unused" imports między edytami. Zawsze łącz dodanie importu z jego użyciem w jednym Edit call.

### Maksymalna wielkość pliku

Max 500 linii per source file — split gdy exceeding.

## Historyczne decyzje

- **Asystent AL (listopad 2026, usunięty):** Wspólniak miał czat AI „AL" na Groq
  (`/app/ai`, opt-in per user, flaga admina, generowanie opisów zdjęć). Został
  zastąpiony klasyczną wyszukiwarką `/app/search` (posty + komentarze + albumy,
  keyword search w `src/db/posts/search.ts`, `src/db/comments/search.ts`,
  `src/db/albums/search.ts`, endpoint `GET /api/app/search`). Kolumny DB po AL
  (`users.ai_opt_in`, `users.ai_blocked`) zostały w bazie (bez migracji) — martwe,
  nie używać; `instance_config.ai_enabled` usunęła migracja. `GROQ_API_KEY` może jeszcze
  leżeć w `.dev.vars`/`.production.vars` (sekrety, nie ruszać).

## Dokumentacja biznesowa

- `/docs` — single source of truth dla business requirements
- `plans/` — PRD i plany fazowania dla przyszłych funkcji
- Apply review notes/status updates directly w corresponding design doc

## Git workflow

Bez branchy — commit + push bezpośrednio na main. Bez PR, pytań o approval.

## Statusy projektów w toku

Zobacz lokalną pamięć projektu Claude Code (`MEMORY.md`) dla aktualnych statusów migracji i implementacji.

Pamięć jest lokalna dla każdego dewelopera — jej ścieżka wynika ze ścieżki repo na danej
maszynie, więc nie wpisuj tu ścieżek bezwzględnych. Statusy istotne dla obu deweloperów
trzymaj w `/docs` lub `plans/`.

### Upload zdjęć — w toku (wrzesień 2026, issue #199 + follow-up)

Upload (issue #199 + #203): szybkie requesty JSON mają timeout 7 s (`UPLOAD_TIMEOUT_MS`),
a upload samego pliku **nie ma twardego limitu** (celowo — licznik przerywał transfery,
które by się dokończyły). Ostrzeżenie „wolne łącze" (`onSlowLink`) wychodzi z mierzonej
przepustowości (~100 KB/s), pokazuje się raz na plik, bez przerywania uploadu. Wideo nie
ma twardego limitu (chunked upload z własnym progresem %).

Dwie funkcje do wdrożenia (TDD Vertical Slice — issue na GitHubie):
1. **Za duże zdjęcie — detekcja przed publikacją:** podgląd zdjęcia robi się czerwony
   z wykrzyknikiem na środku; kliknięcie otwiera dialog z błędem.
2. **Crop/kompresja w dialogu błędu:** opcja obcięcia zdjęcia, która realnie zmniejsza
   rozmiar pliku. Szczegóły UX do zaprojektowania w trakcie implementacji.
3. **Limit pliku 15 MB → 19 MB:** twardy sufit Cloudflare Images to 20 MB na obraz,
   więc 19 MB zostaje bezpiecznie pod nim.

## Reguły specyficzne dla technologii

Szczegółowe reguły w `.claude/rules/` z scoped `paths:` frontmatter:
- TanStack Start/Router/Query patterns
- Cloudflare Workers deployment  
- Hono framework
- Drizzle ORM
- Zod validation
- Error handling
- TypeScript best practices
- Testing patterns
- Deployment rules

Reguły aktywują się automatycznie gdy dotykasz odpowiednich plików.