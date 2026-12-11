# [9.5.0](https://github.com/CrystalPlatforms/wspolniak/compare/v9.4.0...v9.5.0) (2026-12-11)


### Features

* **sessions:** expired-session cron cleanup, push bound to sessions with logout notification, docs ([#263](https://github.com/CrystalPlatforms/wspolniak/issues/263), [#264](https://github.com/CrystalPlatforms/wspolniak/issues/264), [#265](https://github.com/CrystalPlatforms/wspolniak/issues/265)) ([b13fbf0](https://github.com/CrystalPlatforms/wspolniak/commit/b13fbf02cc5126a4283e101e9a00d4a1b91bfcc6)), closes [#257](https://github.com/CrystalPlatforms/wspolniak/issues/257)

# [9.4.0](https://github.com/CrystalPlatforms/wspolniak/compare/v9.3.0...v9.4.0) (2026-12-11)


### Features

* **sessions:** sessions UI in member settings and admin member dialog ([#261](https://github.com/CrystalPlatforms/wspolniak/issues/261), [#262](https://github.com/CrystalPlatforms/wspolniak/issues/262)) ([aace9df](https://github.com/CrystalPlatforms/wspolniak/commit/aace9df635c3b8487405b48de55cd93e84f74561))

# [9.3.0](https://github.com/CrystalPlatforms/wspolniak/compare/v9.2.1...v9.3.0) (2026-12-11)


### Features

* **sessions:** session registry, member/admin APIs and refactor follow-ups ([f94e1c6](https://github.com/CrystalPlatforms/wspolniak/commit/f94e1c693afc1506da8692f390296dcbb8f7f825)), closes [#258](https://github.com/CrystalPlatforms/wspolniak/issues/258) [#259](https://github.com/CrystalPlatforms/wspolniak/issues/259) [#260](https://github.com/CrystalPlatforms/wspolniak/issues/260) [#254](https://github.com/CrystalPlatforms/wspolniak/issues/254) [#255](https://github.com/CrystalPlatforms/wspolniak/issues/255) [#256](https://github.com/CrystalPlatforms/wspolniak/issues/256)

## [9.2.1](https://github.com/CrystalPlatforms/wspolniak/compare/v9.2.0...v9.2.1) (2026-11-29)


### Bug Fixes

* review round — reminder retry, UTC day windows, error-copy follow-ups ([8f1ee36](https://github.com/CrystalPlatforms/wspolniak/commit/8f1ee36ca18b8d94fb7c1cbd3dcc18182ba55fdb))

# [9.2.0](https://github.com/CrystalPlatforms/wspolniak/compare/v9.1.1...v9.2.0) (2026-11-27)


### Features

* **ui:** edit post looks and behaves like the composer — toolbar, tile grid, submit button ([#251](https://github.com/CrystalPlatforms/wspolniak/issues/251)) ([e87e4c6](https://github.com/CrystalPlatforms/wspolniak/commit/e87e4c6b23ea3dcba7478cf4157c05a7ad95d299))

## [9.1.1](https://github.com/CrystalPlatforms/wspolniak/compare/v9.1.0...v9.1.1) (2026-11-27)


### Bug Fixes

* **ui:** post view header above reaction trigger, stable bottom bar labels, Home → Feed ([142dc42](https://github.com/CrystalPlatforms/wspolniak/commit/142dc424b89283f9e6258eb310a9ac20441e3cc0))

# [9.1.0](https://github.com/CrystalPlatforms/wspolniak/compare/v9.0.3...v9.1.0) (2026-11-27)


### Features

* **ui:** reaction count chips on feed post cards — top 3 desktop / 2 mobile, click opens who-reacted dialog ([fe8fc05](https://github.com/CrystalPlatforms/wspolniak/commit/fe8fc05b0ccfe4ebb6932d873907e312d0f1ed8e))

## [9.0.3](https://github.com/CrystalPlatforms/wspolniak/compare/v9.0.2...v9.0.3) (2026-11-25)


### Performance Improvements

* **ui:** lazy loading — self-hosted fonts, mount-on-open video dialog, visibility-gated fetches, fine-grained Shiki ([#247](https://github.com/CrystalPlatforms/wspolniak/issues/247)) ([b3e991f](https://github.com/CrystalPlatforms/wspolniak/commit/b3e991ff02278a8d99ae2210699bc69fdef60341))

## [9.0.2](https://github.com/CrystalPlatforms/wspolniak/compare/v9.0.1...v9.0.2) (2026-11-25)


### Bug Fixes

* **ui:** WebP logos, shared field template, plain 10-media limit ([#248](https://github.com/CrystalPlatforms/wspolniak/issues/248), [#249](https://github.com/CrystalPlatforms/wspolniak/issues/249), [#250](https://github.com/CrystalPlatforms/wspolniak/issues/250)) ([cc822d2](https://github.com/CrystalPlatforms/wspolniak/commit/cc822d222040c9783a71d250b87302177088e0d5))


### Reverts

* **android:** drop file chooser additions — not actively developed for now ([5933a4a](https://github.com/CrystalPlatforms/wspolniak/commit/5933a4a5a94dbfc6209354ab67d5e599fae8cd73))

## [9.0.1](https://github.com/CrystalPlatforms/wspolniak/compare/v9.0.0...v9.0.1) (2026-11-23)


### Bug Fixes

* **deploy:** drop ChatRoom DO class via explicit wrangler migrations ([#245](https://github.com/CrystalPlatforms/wspolniak/issues/245)) ([700842b](https://github.com/CrystalPlatforms/wspolniak/commit/700842b1a3f7353b6cfde20ae55a96665cf756f8))

# [9.0.0](https://github.com/CrystalPlatforms/wspolniak/compare/v8.1.0...v9.0.0) (2026-11-22)


* feat(posts)!: combine elements + extend search, remove chat and On/Off flags ([9a718d1](https://github.com/CrystalPlatforms/wspolniak/commit/9a718d1bba7e1e272372794d95ff1eae229b2bf6)), closes [#244](https://github.com/CrystalPlatforms/wspolniak/issues/244) [#245](https://github.com/CrystalPlatforms/wspolniak/issues/245) [#244](https://github.com/CrystalPlatforms/wspolniak/issues/244) [#245](https://github.com/CrystalPlatforms/wspolniak/issues/245)


### BREAKING CHANGES

* chat is removed and /app/chat redirects to /app. Feature flags
are gone (everything is always on) and their instance_config columns are dropped
by migration. Chat tables are dropped by migration without data export.

# [8.1.0](https://github.com/CrystalPlatforms/wspolniak/compare/v8.0.1...v8.1.0) (2026-11-21)


### Features

* **posts:** rich posts — polls, locations & R2 file attachments ([#241](https://github.com/CrystalPlatforms/wspolniak/issues/241), [#242](https://github.com/CrystalPlatforms/wspolniak/issues/242), [#243](https://github.com/CrystalPlatforms/wspolniak/issues/243)) ([b01946b](https://github.com/CrystalPlatforms/wspolniak/commit/b01946bead248a0fb371af4d7beabab592bc5320))

## [8.0.1](https://github.com/CrystalPlatforms/wspolniak/compare/v8.0.0...v8.0.1) (2026-11-19)


### Performance Improvements

* **bundle:** remove Wspólniak Glass and lazy-load heavy deps ([#239](https://github.com/CrystalPlatforms/wspolniak/issues/239)) ([63336be](https://github.com/CrystalPlatforms/wspolniak/commit/63336be70a1bcc85096249560e794da5697d11a1))

# [8.0.0](https://github.com/CrystalPlatforms/wspolniak/compare/v7.1.0...v8.0.0) (2026-11-19)


* chore!: remove AL assistant (breaking) ([02a0547](https://github.com/CrystalPlatforms/wspolniak/commit/02a054784607f2b4d02069f633461549fae305b4))


### BREAKING CHANGES

* czat AL (/app/ai), endpointy /api/ai/* i flaga ai zostały
usunięte z aplikacji. Zastąpione klasyczną wyszukiwarką /app/search
(posty, komentarze i albumy).

# [7.1.0](https://github.com/CrystalPlatforms/wspolniak/compare/v7.0.0...v7.1.0) (2026-11-19)


### Features

* **search:** replace AL assistant with full-archive /app/search ([9e60503](https://github.com/CrystalPlatforms/wspolniak/commit/9e6050332bf65bd8590de5af4ebb06769bbcc8e9))

# [5.24.0](https://github.com/CrystalPlatforms/wspolniak/compare/v5.23.0...v5.24.0) (2026-11-18)


### Features

* **ui:** glass surfaces, skeleton loading states and zero artificial boot delays ([2e0880e](https://github.com/CrystalPlatforms/wspolniak/commit/2e0880ed725cfcfae33ad9604f2822edd3ce9fb0)), closes [234/#235](https://github.com/CrystalPlatforms/wspolniak/issues/235)

# [5.23.0](https://github.com/CrystalPlatforms/wspolniak/compare/v5.22.0...v5.23.0) (2026-11-05)


### Features

* **chat:** render message reactions as shadcn BubbleReactions pill ([#231](https://github.com/CrystalPlatforms/wspolniak/issues/231)) ([1f4f04b](https://github.com/CrystalPlatforms/wspolniak/commit/1f4f04bc407e2d2e99f2d4dc58f3b200addea366))

# [5.22.0](https://github.com/CrystalPlatforms/wspolniak/compare/v5.21.0...v5.22.0) (2026-10-31)


### Bug Fixes

* **posts:** mark pinned posts in single-post response ([#227](https://github.com/CrystalPlatforms/wspolniak/issues/227)) ([3250eb2](https://github.com/CrystalPlatforms/wspolniak/commit/3250eb259d21fa4f9a4225dadfcda512f9e27122))
* **pwa:** network-first for all /app navigations + auto-reload on new SW ([#226](https://github.com/CrystalPlatforms/wspolniak/issues/226)) ([7c6de80](https://github.com/CrystalPlatforms/wspolniak/commit/7c6de80917d806ba97040dc975d03856c6d7e281))
* **pwa:** no service worker in the Android shell — self-heals stale cache ([#225](https://github.com/CrystalPlatforms/wspolniak/issues/225)) ([d3921d8](https://github.com/CrystalPlatforms/wspolniak/commit/d3921d8fc8199cc5ae176bda372074d12fcaeac6))
* **pwa:** versioned apple-touch-icon URLs to bust iOS icon cache ([#228](https://github.com/CrystalPlatforms/wspolniak/issues/228)) ([01bfabf](https://github.com/CrystalPlatforms/wspolniak/commit/01bfabf251f975a9c42fc1467abfa71a73ac40cd))


### Features

* **android:** file downloads via DownloadManager + attachment route ([#225](https://github.com/CrystalPlatforms/wspolniak/issues/225)) ([ea3900c](https://github.com/CrystalPlatforms/wspolniak/commit/ea3900c06f149d1f56bf882bfd785daffd574d07))
* **android:** native long-press image save + harden download paths ([#225](https://github.com/CrystalPlatforms/wspolniak/issues/225)) ([2b9d862](https://github.com/CrystalPlatforms/wspolniak/commit/2b9d8626192b15015ecc9d61c69e3584d8007630))
* **android:** save downloads through the JS bridge — no navigation, lightbox stays ([#225](https://github.com/CrystalPlatforms/wspolniak/issues/225)) ([98fbfa9](https://github.com/CrystalPlatforms/wspolniak/commit/98fbfa98bd0d2f2563bd622acaed0e4ad59026f0))
* **android:** share intake — gallery media flies into a new post ([#222](https://github.com/CrystalPlatforms/wspolniak/issues/222)) ([503a223](https://github.com/CrystalPlatforms/wspolniak/commit/503a22329d610f3b48df3adb100546f8e93c6eab))

# [5.21.0](https://github.com/CrystalPlatforms/wspolniak/compare/v5.20.0...v5.21.0) (2026-10-22)


### Features

* **nav:** replace refresh button with chat tab in mobile bottom bar ([9c3c7cc](https://github.com/CrystalPlatforms/wspolniak/commit/9c3c7cc13876dcc0857dc301a81237e493cf6ecd))

# [5.20.0](https://github.com/CrystalPlatforms/wspolniak/compare/v5.19.2...v5.20.0) (2026-10-22)


### Features

* **android:** WebView shell skeleton with full-domain link capture ([#221](https://github.com/CrystalPlatforms/wspolniak/issues/221)) ([b443d1c](https://github.com/CrystalPlatforms/wspolniak/commit/b443d1cad13e6c62fc38ac504bd3778b69a06b34))

## [5.19.2](https://github.com/CrystalPlatforms/wspolniak/compare/v5.19.1...v5.19.2) (2026-10-22)


### Bug Fixes

* **styles:** block iOS auto-zoom to focused inputs ([#224](https://github.com/CrystalPlatforms/wspolniak/issues/224)) ([81e4db0](https://github.com/CrystalPlatforms/wspolniak/commit/81e4db00dc8de8fc5e87410f9a8a72c08f9fd5e5))

## [5.19.1](https://github.com/CrystalPlatforms/wspolniak/compare/v5.19.0...v5.19.1) (2026-10-21)


### Bug Fixes

* **landing:** point repo links at CrystalPlatforms/wspolniak ([#223](https://github.com/CrystalPlatforms/wspolniak/issues/223)) ([5a545a6](https://github.com/CrystalPlatforms/wspolniak/commit/5a545a6d72a84c33860efefda6cb0fe108c8964a))

# [5.19.0](https://github.com/CrystalPlatforms/wspolniak/compare/v5.18.0...v5.19.0) (2026-10-18)


### Features

* **composer:** waiting room for pending files — Android Wrapper F1 ([#220](https://github.com/CrystalPlatforms/wspolniak/issues/220)) ([d9ef8d1](https://github.com/CrystalPlatforms/wspolniak/commit/d9ef8d1cdc373a54ebc19c39dd8fc7e170db7a29))

# [5.18.0](https://github.com/CrystalPlatforms/wspolniak/compare/v5.17.0...v5.18.0) (2026-10-15)


### Features

* **chat:** attachments via R2, share post to chat & calendar bridge ([#217](https://github.com/CrystalPlatforms/wspolniak/issues/217), [#218](https://github.com/CrystalPlatforms/wspolniak/issues/218), [#219](https://github.com/CrystalPlatforms/wspolniak/issues/219)) ([5bd380f](https://github.com/CrystalPlatforms/wspolniak/commit/5bd380f053e2752f74c9ced35b978f2eca056ad9)), closes [#200](https://github.com/CrystalPlatforms/wspolniak/issues/200)
* **chat:** rich message kinds — /ankieta polls ([#215](https://github.com/CrystalPlatforms/wspolniak/issues/215)) + /polozenie location ([#216](https://github.com/CrystalPlatforms/wspolniak/issues/216)) ([4894cb4](https://github.com/CrystalPlatforms/wspolniak/commit/4894cb4d4e500e154dffe0907c19f364263c20f6))

# [5.17.0](https://github.com/CrystalPlatforms/wspolniak/compare/v5.16.0...v5.17.0) (2026-10-05)


### Features

* **docs:** full technical & bugs coverage — 11 technical + 7 bugs articles ([#213](https://github.com/CrystalPlatforms/wspolniak/issues/213)) ([2d96bae](https://github.com/CrystalPlatforms/wspolniak/commit/2d96baec061d7d13327c6717f16c35b26953a779))

# [5.16.0](https://github.com/CrystalPlatforms/wspolniak/compare/v5.15.1...v5.16.0) (2026-10-04)


### Features

* **chat:** composer command bar — @ button, / command picker, /link tokens ([#214](https://github.com/CrystalPlatforms/wspolniak/issues/214)) ([8d4bae6](https://github.com/CrystalPlatforms/wspolniak/commit/8d4bae67a990b2629ddcfed88b6923d0d0f0cecd))

## [5.15.1](https://github.com/CrystalPlatforms/wspolniak/compare/v5.15.0...v5.15.1) (2026-10-03)


### Bug Fixes

* **app:** isomorphic hostname in index route — unblocks production build ([a371d59](https://github.com/CrystalPlatforms/wspolniak/commit/a371d59958e8f96cc9a5e2f5a48b693c69c04a97))

# [5.15.0](https://github.com/CrystalPlatforms/wspolniak/compare/v5.14.0...v5.15.0) (2026-10-03)


### Features

* **docs:** AL RAG-lite doc citations + full content coverage, 12 product articles ([#210](https://github.com/CrystalPlatforms/wspolniak/issues/210) [#211](https://github.com/CrystalPlatforms/wspolniak/issues/211)) ([2226e87](https://github.com/CrystalPlatforms/wspolniak/commit/2226e8754cdae932bd03a6643676c7bbb3bdb861)), closes [#202](https://github.com/CrystalPlatforms/wspolniak/issues/202)

# [5.14.0](https://github.com/CrystalPlatforms/wspolniak/compare/v5.13.0...v5.14.0) (2026-10-02)


### Features

* **docs:** bugs department + legacy /docs/* redirects, BranchedMenu sidebar, credits page ([#207](https://github.com/CrystalPlatforms/wspolniak/issues/207) [#208](https://github.com/CrystalPlatforms/wspolniak/issues/208) [#209](https://github.com/CrystalPlatforms/wspolniak/issues/209)) ([b22e161](https://github.com/CrystalPlatforms/wspolniak/commit/b22e161078649c1f144c299f71aaca332dbdc83d))

# [5.13.0](https://github.com/CrystalPlatforms/wspolniak/compare/v5.12.1...v5.13.0) (2026-10-02)


### Bug Fixes

* **app:** hydration mismatch from boot singleton state initializers ([c3af7bf](https://github.com/CrystalPlatforms/wspolniak/commit/c3af7bf1cd4958444b6400f4a26f8cf7771a9ba0))
* **upload:** no hard file timeout, real-byte progress, concurrency 2 ([#203](https://github.com/CrystalPlatforms/wspolniak/issues/203)) ([5d11e76](https://github.com/CrystalPlatforms/wspolniak/commit/5d11e76ec3c85b6103ec07fdde2d48cc676ebfa8))
* **upload:** restore imageProgress state wiped by formatter hook ([#212](https://github.com/CrystalPlatforms/wspolniak/issues/212)) ([eade4ec](https://github.com/CrystalPlatforms/wspolniak/commit/eade4ecae2b6d1fadccb51e6cf6fed16579803ce))


### Features

* **docs:** docs subdomain — registry, landing, product + technical departments, rich markdown, lazy Shiki ([#204](https://github.com/CrystalPlatforms/wspolniak/issues/204) [#205](https://github.com/CrystalPlatforms/wspolniak/issues/205) [#206](https://github.com/CrystalPlatforms/wspolniak/issues/206)) ([b6fe300](https://github.com/CrystalPlatforms/wspolniak/commit/b6fe300a717fcf32ad290439616e48274046ad04)), closes [#202](https://github.com/CrystalPlatforms/wspolniak/issues/202)

## [5.12.1](https://github.com/CrystalPlatforms/wspolniak/compare/v5.12.0...v5.12.1) (2026-09-21)


### Bug Fixes

* **chat:** concise empty state — "Brak wiadomości" text and MessageSquareOff icon ([cb27f13](https://github.com/CrystalPlatforms/wspolniak/commit/cb27f134be44074a93797eeb3c0425074c26a5dd))

# [5.12.0](https://github.com/CrystalPlatforms/wspolniak/compare/v5.11.0...v5.12.0) (2026-09-20)


### Features

* **ui:** AL v2 revamps — always-on WYSIWYG with mentions, album pages, splash ([#187](https://github.com/CrystalPlatforms/wspolniak/issues/187)) ([4b70bbc](https://github.com/CrystalPlatforms/wspolniak/commit/4b70bbc2ed0ad6bf13f3765e47a935c015b0f6b8))

# [5.11.0](https://github.com/CrystalPlatforms/wspolniak/compare/v5.10.0...v5.11.0) (2026-09-20)


### Features

* **ai:** improve on comments + AI album titles — AL v2 F4-F6 ([#191](https://github.com/CrystalPlatforms/wspolniak/issues/191) [#192](https://github.com/CrystalPlatforms/wspolniak/issues/192) [#193](https://github.com/CrystalPlatforms/wspolniak/issues/193)) ([9b6b484](https://github.com/CrystalPlatforms/wspolniak/commit/9b6b484f65d9a0505c67df2d645cff2ffe776f42))

# [5.10.0](https://github.com/CrystalPlatforms/wspolniak/compare/v5.9.0...v5.10.0) (2026-09-20)


### Bug Fixes

* **dev:** align TanStack family versions — silence dev-only hydration mismatch ([8522bc2](https://github.com/CrystalPlatforms/wspolniak/commit/8522bc2dfd956b704e9b93be0828da91e0c3fdd5))


### Features

* **ai:** propose description from photo — vision pipeline ([#190](https://github.com/CrystalPlatforms/wspolniak/issues/190)) ([42a2af2](https://github.com/CrystalPlatforms/wspolniak/commit/42a2af27d97aaa5533ba04409c680a10886445e7))

# [5.9.0](https://github.com/CrystalPlatforms/wspolniak/compare/v5.8.0...v5.9.0) (2026-09-16)


### Bug Fixes

* **ui:** sidebar logo paths after asset move to public/logos ([70a0b2a](https://github.com/CrystalPlatforms/wspolniak/commit/70a0b2ad3d8ffdc7ae8d48cc2f1726cf895c1ee9))


### Features

* **ai:** generation limit from Groq only — drop app-level window ([#189](https://github.com/CrystalPlatforms/wspolniak/issues/189)) ([38fb45f](https://github.com/CrystalPlatforms/wspolniak/commit/38fb45f02e31b6c824625947e4d2ff1574d63904))
* **ai:** gradient AI button — improve description on posts ([#189](https://github.com/CrystalPlatforms/wspolniak/issues/189)) ([64286b3](https://github.com/CrystalPlatforms/wspolniak/commit/64286b3ab6cdd131670d1b901f5be1c8ad8bdb6b))

# [5.8.0](https://github.com/CrystalPlatforms/wspolniak/compare/v5.7.0...v5.8.0) (2026-09-15)


### Features

* **ai:** generation endpoint — one-shot engine, improve mode ([#188](https://github.com/CrystalPlatforms/wspolniak/issues/188)) ([c38f8e7](https://github.com/CrystalPlatforms/wspolniak/commit/c38f8e7627664c3a2a55f1ab6630a714f7064815))

# [5.7.0](https://github.com/CrystalPlatforms/wspolniak/compare/v5.6.3...v5.7.0) (2026-09-14)


### Features

* **docs:** public documentation section — /docs index + oversized-photo guide ([deba1c9](https://github.com/CrystalPlatforms/wspolniak/commit/deba1c9494e1ab60aca45cc8fe24c37c1aa05c17))

## [5.6.3](https://github.com/CrystalPlatforms/wspolniak/compare/v5.6.2...v5.6.3) (2026-09-14)


### Bug Fixes

* **upload:** oversized-image flag with shrink dialog + 19 MB limit ([#200](https://github.com/CrystalPlatforms/wspolniak/issues/200)) ([8852031](https://github.com/CrystalPlatforms/wspolniak/commit/8852031df2f5ec022dee12fcbb616cca015f2e7a))

## [5.6.2](https://github.com/CrystalPlatforms/wspolniak/compare/v5.6.1...v5.6.2) (2026-09-13)


### Bug Fixes

* **upload:** per-file 20s timeout + slow-connection warning after 7s ([#199](https://github.com/CrystalPlatforms/wspolniak/issues/199)) ([77230dc](https://github.com/CrystalPlatforms/wspolniak/commit/77230dc14cd69b4e6afa581cd5809cbc65c57fcb))

## [5.6.1](https://github.com/CrystalPlatforms/wspolniak/compare/v5.6.0...v5.6.1) (2026-09-08)


### Bug Fixes

* **video:** player polish — dialog playback everywhere, hybrid fullscreen, last-frame freeze ([#198](https://github.com/CrystalPlatforms/wspolniak/issues/198)) ([093abe9](https://github.com/CrystalPlatforms/wspolniak/commit/093abe9631f925f9bc249b9e7f36b1072c3a7abf)), closes [#0c275f](https://github.com/CrystalPlatforms/wspolniak/issues/0c275f)

# [5.6.0](https://github.com/CrystalPlatforms/wspolniak/compare/v5.5.0...v5.6.0) (2026-09-07)


### Features

* **video:** Video v2 F3+F4 — edit & delete flows, custom player ([#197](https://github.com/CrystalPlatforms/wspolniak/issues/197), [#198](https://github.com/CrystalPlatforms/wspolniak/issues/198)) ([f232b3d](https://github.com/CrystalPlatforms/wspolniak/commit/f232b3d90081d1387a48c31bf3d4cd5dc943add2))

# [5.5.0](https://github.com/CrystalPlatforms/wspolniak/compare/v5.4.1...v5.5.0) (2026-09-07)


### Features

* **video:** Video v2 F1+F2 — JSONB videos on posts, library removal, composer-native upload ([#195](https://github.com/CrystalPlatforms/wspolniak/issues/195), [#196](https://github.com/CrystalPlatforms/wspolniak/issues/196)) ([08c3b18](https://github.com/CrystalPlatforms/wspolniak/commit/08c3b18ce711fd5400a96f3ba32e360b124d0b76))

## [5.4.1](https://github.com/CrystalPlatforms/wspolniak/compare/v5.4.0...v5.4.1) (2026-09-05)


### Bug Fixes

* **ai:** AL search quality — date-intent ranking, author match, 6/min search budget, feed AL fallback ([3f69bb0](https://github.com/CrystalPlatforms/wspolniak/commit/3f69bb0f96f42e778bf1a00cdd2b483afbd19adb))

# [5.4.0](https://github.com/CrystalPlatforms/wspolniak/compare/v5.3.0...v5.4.0) (2026-09-02)


### Features

* **ai:** F7 — feed search bar (live filter, beam freeze, auto-send) ([#185](https://github.com/CrystalPlatforms/wspolniak/issues/185)) ([4dc25a7](https://github.com/CrystalPlatforms/wspolniak/commit/4dc25a7d2d9936c91d771495ea9f70a18b55f519))

# [5.3.0](https://github.com/CrystalPlatforms/wspolniak/compare/v5.2.1...v5.3.0) (2026-09-01)


### Features

* **ai:** F6 — AL entrances (sidebar, feed header), offline hint ([#184](https://github.com/CrystalPlatforms/wspolniak/issues/184)) ([6bcc67d](https://github.com/CrystalPlatforms/wspolniak/commit/6bcc67d67bc6d9582da856defc5260ec78ce054e))

## [5.2.1](https://github.com/CrystalPlatforms/wspolniak/compare/v5.2.0...v5.2.1) (2026-09-01)


### Bug Fixes

* **ai:** hard search triggers, honest search-limit reply, tables banned ([#182](https://github.com/CrystalPlatforms/wspolniak/issues/182), [#183](https://github.com/CrystalPlatforms/wspolniak/issues/183)) ([e760b95](https://github.com/CrystalPlatforms/wspolniak/commit/e760b9556f53108c24784da1c245982187209695))

# [5.2.0](https://github.com/CrystalPlatforms/wspolniak/compare/v5.1.0...v5.2.0) (2026-09-01)


### Features

* **ai:** F4+F5 — model picker, per-model limits, post knowledge ([#182](https://github.com/CrystalPlatforms/wspolniak/issues/182), [#183](https://github.com/CrystalPlatforms/wspolniak/issues/183)) ([96422f5](https://github.com/CrystalPlatforms/wspolniak/commit/96422f5b2669c5f19811c82bf0461b37e54d5a92))

# [5.1.0](https://github.com/CrystalPlatforms/wspolniak/compare/v5.0.0...v5.1.0) (2026-09-01)


### Features

* **ai:** AL assistant core — gating, Groq streaming, chat page ([#179](https://github.com/CrystalPlatforms/wspolniak/issues/179), [#180](https://github.com/CrystalPlatforms/wspolniak/issues/180), [#181](https://github.com/CrystalPlatforms/wspolniak/issues/181)) ([d012a4d](https://github.com/CrystalPlatforms/wspolniak/commit/d012a4dbf5f1663c677ac7c7777cb2ef8b761d0f))

# [5.0.0](https://github.com/CrystalPlatforms/wspolniak/compare/v4.3.0...v5.0.0) (2026-08-28)


### Chores

* remove shipped plan docs and env templates, ignore ai-demo ([8b5053d](https://github.com/CrystalPlatforms/wspolniak/commit/8b5053d02cbd4c43474c4148890fdde3b6dabddd))

# [4.3.0](https://github.com/CrystalPlatforms/wspolniak/compare/v4.2.0...v4.3.0) (2026-08-28)


### Features

* **albums:** add F6+F7 — downloads, feature flag and new dot ([#175](https://github.com/CrystalPlatforms/wspolniak/issues/175), [#176](https://github.com/CrystalPlatforms/wspolniak/issues/176)) ([ffbca57](https://github.com/CrystalPlatforms/wspolniak/commit/ffbca571943934d7ce0aaf0dcd2fd12b79a04b94))

# [4.2.0](https://github.com/CrystalPlatforms/wspolniak/compare/v4.1.0...v4.2.0) (2026-08-28)


### Features

* **albums:** add F4+F5 — management, permissions and cascades ([#173](https://github.com/CrystalPlatforms/wspolniak/issues/173), [#174](https://github.com/CrystalPlatforms/wspolniak/issues/174)) ([9fbf665](https://github.com/CrystalPlatforms/wspolniak/commit/9fbf665e6d7cf5a6b982139f14a5156f9de33f09))

# [4.1.0](https://github.com/CrystalPlatforms/wspolniak/compare/v4.0.0...v4.1.0) (2026-08-28)


### Features

* **albums:** add F2+F3 — borrow photos and videos into albums ([#171](https://github.com/CrystalPlatforms/wspolniak/issues/171), [#172](https://github.com/CrystalPlatforms/wspolniak/issues/172)) ([b2f5a64](https://github.com/CrystalPlatforms/wspolniak/commit/b2f5a641eb7a3b123db22422b4ff7d8a0305c6d4))

# [4.0.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.31.0...v4.0.0) (2026-08-27)


### Features

* **ui:** enlarge header icon actions and reaction picker ([781791f](https://github.com/CrystalPlatforms/wspolniak/commit/781791f25147e2d4d380a1e85af5a3566190846a))

# [3.31.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.30.0...v3.31.0) (2026-08-27)


### Features

* **albums:** add F1 — create, list and view albums ([#170](https://github.com/CrystalPlatforms/wspolniak/issues/170)) ([9092a6c](https://github.com/CrystalPlatforms/wspolniak/commit/9092a6c765912e41b86d8c2df05f8129efea6e42))

# [3.30.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.29.0...v3.30.0) (2026-08-27)


### Features

* **chat:** add [@mentions](https://github.com/mentions) with member autocomplete ([#168](https://github.com/CrystalPlatforms/wspolniak/issues/168)) ([6ecc7d7](https://github.com/CrystalPlatforms/wspolniak/commit/6ecc7d786a026ffbb142f060d1422faaaa135942))

# [3.29.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.28.0...v3.29.0) (2026-08-24)


### Bug Fixes

* **test:** simulate full click for outside-dismiss and make PointerEvent stub browser-faithful ([#167](https://github.com/CrystalPlatforms/wspolniak/issues/167)) ([86ef426](https://github.com/CrystalPlatforms/wspolniak/commit/86ef426aa5ad480ce5c361f3655d8b16697888d6))


### Features

* **calendar:** open to all members with tile grid and date proposals ([#163](https://github.com/CrystalPlatforms/wspolniak/issues/163)) ([ddfdc12](https://github.com/CrystalPlatforms/wspolniak/commit/ddfdc1290c7ce381e100d78bb0f46a4facc3fb90))
* **reactions:** emoji picker with burst animation, 5 reactions, chat redesign ([#161](https://github.com/CrystalPlatforms/wspolniak/issues/161)) ([79a5dcb](https://github.com/CrystalPlatforms/wspolniak/commit/79a5dcb290dbf240fcafb978dfbba2a04d4f7a0e))

# [3.28.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.27.0...v3.28.0) (2026-08-24)


### Features

* **share:** restore /share access-code login with rate limiting ([#166](https://github.com/CrystalPlatforms/wspolniak/issues/166)) ([d21d4f9](https://github.com/CrystalPlatforms/wspolniak/commit/d21d4f909d42664a5e5aaa1bf2c5b313b73c547b))

# [3.27.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.26.0...v3.27.0) (2026-08-24)


### Bug Fixes

* **app:** client-side navigation between feed and post view - no boot splash replay ([#164](https://github.com/CrystalPlatforms/wspolniak/issues/164)) ([03ac725](https://github.com/CrystalPlatforms/wspolniak/commit/03ac725537c38f1e89ceebfff31aaef0dc549a05))
* **mentions:** clamp dropdown to viewport - flip above caret near bottom edge ([#162](https://github.com/CrystalPlatforms/wspolniak/issues/162)) ([dbd6169](https://github.com/CrystalPlatforms/wspolniak/commit/dbd61696b6b1e4d9d22caba06ed67e440b854f58))


### Features

* **chat:** glow quoted original blue for 7s on reply-quote click ([#165](https://github.com/CrystalPlatforms/wspolniak/issues/165)) ([34ba4b4](https://github.com/CrystalPlatforms/wspolniak/commit/34ba4b432c14427f0324e1ef65bda6c14d6396e8))

# [3.26.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.25.0...v3.26.0) (2026-08-24)


### Features

* **chat:** feature flag, navigation, offline handling and settings note ([#159](https://github.com/CrystalPlatforms/wspolniak/issues/159)) ([b4341a5](https://github.com/CrystalPlatforms/wspolniak/commit/b4341a5f7d4305c1a4ddc35ccfcba39f9a7cf120))

# [3.25.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.24.0...v3.25.0) (2026-08-24)


### Features

* **chat:** hourly expiry cron and push notifications for new messages ([#158](https://github.com/CrystalPlatforms/wspolniak/issues/158)) ([ef847be](https://github.com/CrystalPlatforms/wspolniak/commit/ef847beecbb0948f9f40b639ac9cc3293eab35ea))

# [3.24.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.23.0...v3.24.0) (2026-08-23)


### Features

* **chat:** context menu (reply/copy/info/reactions) and delete for everyone ([#156](https://github.com/CrystalPlatforms/wspolniak/issues/156), [#157](https://github.com/CrystalPlatforms/wspolniak/issues/157)) ([ec02b73](https://github.com/CrystalPlatforms/wspolniak/commit/ec02b73a3004c50a5e7799ae917992cda10fe305))

# [3.23.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.22.0...v3.23.0) (2026-08-22)


### Features

* **chat:** typing indicator and message reactions ([#154](https://github.com/CrystalPlatforms/wspolniak/issues/154), [#155](https://github.com/CrystalPlatforms/wspolniak/issues/155)) ([9dd4622](https://github.com/CrystalPlatforms/wspolniak/commit/9dd46228bf1990bd25e8564fb0b1467f4235877f))

# [3.22.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.21.0...v3.22.0) (2026-08-22)


### Bug Fixes

* **app:** remove redundant back button from /calendar ([0119bf9](https://github.com/CrystalPlatforms/wspolniak/commit/0119bf9801cbd346fc4981f9bd8356a5763f8fbc))


### Features

* **chat:** real-time delivery — ChatRoom Durable Object, WebSocket, rate limit ([#153](https://github.com/CrystalPlatforms/wspolniak/issues/153)) ([26dbf34](https://github.com/CrystalPlatforms/wspolniak/commit/26dbf34c3c5a914a00ae7dbfe92e62fa3fa56177))

# [3.21.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.20.0...v3.21.0) (2026-08-22)


### Bug Fixes

* **editor:** keep formatting toggle visible on tablets and small desktop windows ([eda206d](https://github.com/CrystalPlatforms/wspolniak/commit/eda206da5b8a12aef52ee4cdb545a8d3f6ed054e))


### Features

* **chat:** messaging core — DB domain, API and /app/chat view ([#152](https://github.com/CrystalPlatforms/wspolniak/issues/152)) ([dec2951](https://github.com/CrystalPlatforms/wspolniak/commit/dec2951f65b0de020f48d70ac506ac1de718dae2))

# [3.20.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.19.0...v3.20.0) (2026-08-21)


### Features

* **pwa:** offline fast-path — cached /app shell and instant boot reveal ([#148](https://github.com/CrystalPlatforms/wspolniak/issues/148)) ([aaa81d1](https://github.com/CrystalPlatforms/wspolniak/commit/aaa81d1033db02e23ccfce06f4b24aee3a2149eb))

# [3.19.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.18.0...v3.19.0) (2026-08-21)


### Features

* **app:** stage post view, video and library loading ([#147](https://github.com/CrystalPlatforms/wspolniak/issues/147)) ([3cdd135](https://github.com/CrystalPlatforms/wspolniak/commit/3cdd13557e967e1ca7d079f522925b2c5b87ab8b))

# [3.18.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.17.0...v3.18.0) (2026-08-21)


### Features

* **ui:** lazy fade-in images with gray placeholders ([#146](https://github.com/CrystalPlatforms/wspolniak/issues/146)) ([3a84424](https://github.com/CrystalPlatforms/wspolniak/commit/3a84424fcacc5685a816fd9e8b09295345ec453a))

# [3.17.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.16.0...v3.17.0) (2026-08-21)


### Features

* **app:** staged feed reveal with boot sequencer and skeleton cards ([#145](https://github.com/CrystalPlatforms/wspolniak/issues/145)) ([2a4c527](https://github.com/CrystalPlatforms/wspolniak/commit/2a4c527066410325fbfd7adb5a9239c2a1990b20))

# [3.16.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.15.0...v3.16.0) (2026-08-21)


### Features

* **ui:** static cold-start splash with min-600ms rule and nav reveal ([#144](https://github.com/CrystalPlatforms/wspolniak/issues/144)) ([8b7331a](https://github.com/CrystalPlatforms/wspolniak/commit/8b7331a517ed56d303e4ee423d1d50b72d5d0fd6))

# [3.15.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.14.0...v3.15.0) (2026-08-21)


### Features

* **app:** non-blocking /app navigation via bootstrap query cache ([#143](https://github.com/CrystalPlatforms/wspolniak/issues/143)) ([9989e58](https://github.com/CrystalPlatforms/wspolniak/commit/9989e5865ebfefe0b0a1f27dbe95ab7fa9bcdc78))
* **ui:** move theme toggle from sidebars to settings ([bcb6602](https://github.com/CrystalPlatforms/wspolniak/commit/bcb660217d4b92dbcf9f88a6a3e315cc4233fa84))

# [3.14.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.13.1...v3.14.0) (2026-08-17)


### Features

* **ui:** replace all spinners with TailChase loader and add instant route pending ([#138](https://github.com/CrystalPlatforms/wspolniak/issues/138)) ([03dd129](https://github.com/CrystalPlatforms/wspolniak/commit/03dd1292b8fdd24efbffbd07ff367253b5fcf426)), closes [#167c51](https://github.com/CrystalPlatforms/wspolniak/issues/167c51)

## [3.13.1](https://github.com/CrystalPlatforms/wspolniak/compare/v3.13.0...v3.13.1) (2026-08-17)


### Bug Fixes

* **upload:** clear upload errors, 7s timeout, manual retry and failed-uploads panel ([#135](https://github.com/CrystalPlatforms/wspolniak/issues/135)) ([2901d17](https://github.com/CrystalPlatforms/wspolniak/commit/2901d173843632268e1cf14324346b5adfdfdbc0))

# [3.13.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.12.0...v3.13.0) (2026-08-15)


### Features

* **ui:** blur page behind dialogs and alerts ([#139](https://github.com/CrystalPlatforms/wspolniak/issues/139)) ([a3ba5a0](https://github.com/CrystalPlatforms/wspolniak/commit/a3ba5a031497c4a9d19faee4c13e31d584c86380))
* **video:** close post video picker dialog after first pick ([#140](https://github.com/CrystalPlatforms/wspolniak/issues/140)) ([a3fc6a1](https://github.com/CrystalPlatforms/wspolniak/commit/a3fc6a1a388db2d2c3446e05ea808ae678ac1de1))

# [3.12.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.11.0...v3.12.0) (2026-08-15)


### Features

* **lightbox:** deep 10x zoom, pan clamping and pinch swipe fix ([#137](https://github.com/CrystalPlatforms/wspolniak/issues/137)) ([d378fc6](https://github.com/CrystalPlatforms/wspolniak/commit/d378fc6192b36f3070658a1c1a04aaf7d602ee09))

# [3.11.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.10.0...v3.11.0) (2026-08-15)


### Features

* **reactions:** remove reaction by clicking it again ([#136](https://github.com/CrystalPlatforms/wspolniak/issues/136)) ([a278e26](https://github.com/CrystalPlatforms/wspolniak/commit/a278e2655c4854bd8d0d822df819543aefcd026a))

# [3.10.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.9.1...v3.10.0) (2026-08-10)


### Features

* **bookmarks:** przełącznik on/off Biblioteki ([8bd895b](https://github.com/CrystalPlatforms/wspolniak/commit/8bd895bba0a701d258cc4a1cd9281a4d569006e8))

## [3.9.1](https://github.com/CrystalPlatforms/wspolniak/compare/v3.9.0...v3.9.1) (2026-08-10)

# [3.9.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.8.0...v3.9.0) (2026-08-08)


### Features

* **bookmarks:** rebrand trasy /biblioteka → /lib ([#134](https://github.com/CrystalPlatforms/wspolniak/issues/134)) ([9d8396f](https://github.com/CrystalPlatforms/wspolniak/commit/9d8396fb83fb4c7a5bf55d21e9dcc5709a366113))

# [3.8.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.7.0...v3.8.0) (2026-08-08)


### Features

* **bookmarks:** faza 4 biblioteki — kaskada usuwania, autoryzacja, toast błędów ([#131](https://github.com/CrystalPlatforms/wspolniak/issues/131) [#132](https://github.com/CrystalPlatforms/wspolniak/issues/132) [#133](https://github.com/CrystalPlatforms/wspolniak/issues/133)) ([3a3560a](https://github.com/CrystalPlatforms/wspolniak/commit/3a3560a1e79b0772957841ac970d951662f74912)), closes [#126](https://github.com/CrystalPlatforms/wspolniak/issues/126)

# [3.7.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.6.0...v3.7.0) (2026-08-08)


### Bug Fixes

* **dev:** obejście błędu HMR createStartHandler + wyłączona nakładka ([614b561](https://github.com/CrystalPlatforms/wspolniak/commit/614b5611de025f0be123f402e48932b88de3ea7f)), closes [TanStack/router#7285](https://github.com/TanStack/router/issues/7285)


### Features

* **bookmarks:** faza 2-3 biblioteki — optymistyczny zapis, wspólny PostCard, ikona w poście, menu i pusty stan ([#126](https://github.com/CrystalPlatforms/wspolniak/issues/126) [#127](https://github.com/CrystalPlatforms/wspolniak/issues/127) [#128](https://github.com/CrystalPlatforms/wspolniak/issues/128) [#129](https://github.com/CrystalPlatforms/wspolniak/issues/129) [#130](https://github.com/CrystalPlatforms/wspolniak/issues/130)) ([64eb789](https://github.com/CrystalPlatforms/wspolniak/commit/64eb789dab66a28f0006bf775cbb85d35b514542))

# [3.6.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.5.0...v3.6.0) (2026-08-07)


### Features

* **bookmarks:** animacja przejścia ikony zakładki ([#125](https://github.com/CrystalPlatforms/wspolniak/issues/125)) ([10813e4](https://github.com/CrystalPlatforms/wspolniak/commit/10813e491d48ffe33f8828cb0e7e596db0aeb0d4)), closes [#fcc740](https://github.com/CrystalPlatforms/wspolniak/issues/fcc740)

# [3.5.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.4.0...v3.5.0) (2026-08-07)


### Features

* **bookmarks:** ikona zakładki w nagłówku + żółte wypełnienie (#fcc740) ([bd6ce5a](https://github.com/CrystalPlatforms/wspolniak/commit/bd6ce5ac0188392af9d4f9da4f45662e4d7f1643)), closes [#fcc740](https://github.com/CrystalPlatforms/wspolniak/issues/fcc740) [#fcc740](https://github.com/CrystalPlatforms/wspolniak/issues/fcc740)

# [3.4.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.3.0...v3.4.0) (2026-08-07)


### Features

* **bookmarks:** przycisk zapisu w feedzie + strona /biblioteka ([b915831](https://github.com/CrystalPlatforms/wspolniak/commit/b915831d49874b314aa4727402cd08f338a783cb)), closes [#123](https://github.com/CrystalPlatforms/wspolniak/issues/123) [#124](https://github.com/CrystalPlatforms/wspolniak/issues/124)

# [3.3.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.2.0...v3.3.0) (2026-08-07)


### Features

* **bookmarks:** backend Biblioteki — domena + API (POST/DELETE/GET) ([a1ad7ca](https://github.com/CrystalPlatforms/wspolniak/commit/a1ad7ca37e6b715628c0f78e80783aa8bf865144)), closes [#119](https://github.com/CrystalPlatforms/wspolniak/issues/119) [#120](https://github.com/CrystalPlatforms/wspolniak/issues/120) [#121](https://github.com/CrystalPlatforms/wspolniak/issues/121) [#122](https://github.com/CrystalPlatforms/wspolniak/issues/122)

# [3.2.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.1.0...v3.2.0) (2026-08-07)


### Features

* **editor:** edytor WYSIWYG Markdown + strona Ustawienia ([fbc0b1c](https://github.com/CrystalPlatforms/wspolniak/commit/fbc0b1caae7d2376a7bf82cc01c25bfcdb33d408))
* **video:** animowany postęp wgrywania wideo ([79592af](https://github.com/CrystalPlatforms/wspolniak/commit/79592afa1be9d46ceb29fb5fb19c36cad72f43ce))

# [3.1.0](https://github.com/CrystalPlatforms/wspolniak/compare/v3.0.0...v3.1.0) (2026-08-06)


### Features

* **video:** komunikat o przetwarzaniu filmu po uploadie ([0368b2e](https://github.com/CrystalPlatforms/wspolniak/commit/0368b2e17d83d15a8e529c306e4d3c43a9f8a501)), closes [#117](https://github.com/CrystalPlatforms/wspolniak/issues/117)

# [3.0.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.74.0...v3.0.0) (2026-08-05)


### Features

* **instance:** master switch Wideo + Edytor — Wspólniak On/Off [#115](https://github.com/CrystalPlatforms/wspolniak/issues/115) ([663188f](https://github.com/CrystalPlatforms/wspolniak/commit/663188f))

# [1.74.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.73.0...v1.74.0) (2026-07-29)


### Features

* **posts:** podgląd Markdown w kompozytorze + edycja + style bloków — F4 [[#113](https://github.com/CrystalPlatforms/wspolniak/issues/113)] ([451601d](https://github.com/CrystalPlatforms/wspolniak/commit/451601d1ab3b749f515fd68c38b32729d383252b))

# [1.73.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.72.0...v1.73.0) (2026-07-29)


### Features

* **posts:** block formatting + linki w kompozytorze — F3 [[#112](https://github.com/CrystalPlatforms/wspolniak/issues/112)] ([de8bd58](https://github.com/CrystalPlatforms/wspolniak/commit/de8bd588e53ed3e994b8013d28e89d5218c55168))

# [1.72.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.71.0...v1.72.0) (2026-07-29)


### Features

* **posts:** toolbar formatowania inline (B/I/S) w kompozytorze — F2 [[#111](https://github.com/CrystalPlatforms/wspolniak/issues/111)] ([85bc2b9](https://github.com/CrystalPlatforms/wspolniak/commit/85bc2b9c89a4b8515f3e1a7885d63572b67b6f03))

# [1.71.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.70.0...v1.71.0) (2026-07-28)


### Features

* **posts:** bezpieczny renderer Markdown w postach — F1 read path [[#110](https://github.com/CrystalPlatforms/wspolniak/issues/110)] ([4d8ecaa](https://github.com/CrystalPlatforms/wspolniak/commit/4d8ecaa416eb8edd032adb7de496d301c2eeb712))

# [1.70.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.69.0...v1.70.0) (2026-07-28)


### Features

* **video:** dołączanie wideo do postów + kolejność dodawania (F5) [[#107](https://github.com/CrystalPlatforms/wspolniak/issues/107)] ([1f85cd8](https://github.com/CrystalPlatforms/wspolniak/commit/1f85cd8c241b19ccf39a93c30ad407073ae6ffd7))

# [1.69.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.68.0...v1.69.0) (2026-07-28)


### Features

* **video:** usuwanie wideo — autor/admin, atomowo YouTube→Neon (F4) [[#106](https://github.com/CrystalPlatforms/wspolniak/issues/106)] ([f0241fe](https://github.com/CrystalPlatforms/wspolniak/commit/f0241fef5b96579b93df06af8355ede492bd79d9))

# [1.68.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.67.0...v1.68.0) (2026-07-27)


### Features

* **video:** feed /video — browse + play + paginacja + przycisk dodaj wideo (F3) [[#105](https://github.com/CrystalPlatforms/wspolniak/issues/105)] ([e2092ed](https://github.com/CrystalPlatforms/wspolniak/commit/e2092ed787eb1970af208136a72e6c854178de60))

# [1.67.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.66.0...v1.67.0) (2026-07-27)


### Features

* **video:** chunkowany upload do YouTube + dzienny limit 3/dzień UTC (F2) [[#104](https://github.com/CrystalPlatforms/wspolniak/issues/104)] ([0da02f3](https://github.com/CrystalPlatforms/wspolniak/commit/0da02f39ca7f7a82e080416b3904185df4bf13d7))

# [1.66.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.65.0...v1.66.0) (2026-07-23)


### Features

* **video:** połączenie YouTube — OAuth, szyfrowany refresh token, panel admina (F1) [[#103](https://github.com/CrystalPlatforms/wspolniak/issues/103)] ([f2376cf](https://github.com/CrystalPlatforms/wspolniak/commit/f2376cfae0ebc67115f658d555f1e1eea9b74c38)), closes [#102](https://github.com/CrystalPlatforms/wspolniak/issues/102)

# [1.65.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.64.0...v1.65.0) (2026-07-15)


### Features

* **calendar:** triggers.crons w env production (F6) [[#87](https://github.com/CrystalPlatforms/wspolniak/issues/87)] ([79f1035](https://github.com/CrystalPlatforms/wspolniak/commit/79f1035cb3d0cc3e69442438306553ba3101dd4b))

# [1.64.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.63.0...v1.64.0) (2026-07-15)


### Features

* **calendar:** powiadomienia PUSH dla postów kalendarza (F5) [[#86](https://github.com/CrystalPlatforms/wspolniak/issues/86)] ([5c61d45](https://github.com/CrystalPlatforms/wspolniak/commit/5c61d453684074d2660d2e948db5f9fbd6ab8d06))

# [1.63.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.62.0...v1.63.0) (2026-07-15)


### Features

* **calendar:** koszyk D-7 "Za tydzień" + przełom roku (F4) [[#85](https://github.com/CrystalPlatforms/wspolniak/issues/85)] ([5ebaea7](https://github.com/CrystalPlatforms/wspolniak/commit/5ebaea7ae3d847886cdb1040c549d8552c2427be))

# [1.62.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.61.0...v1.62.0) (2026-07-14)


### Features

* **calendar:** cron D-0 — post "Dzisiaj" od admina (F3) [[#84](https://github.com/CrystalPlatforms/wspolniak/issues/84)] ([b8e347b](https://github.com/CrystalPlatforms/wspolniak/commit/b8e347bb073690ea9efa0da49629ed96afb0d1cc))

# [1.61.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.60.0...v1.61.0) (2026-07-14)


### Features

* **calendar:** edycja i usuwanie wydarzeń (F2) [[#83](https://github.com/CrystalPlatforms/wspolniak/issues/83)] ([673d1f9](https://github.com/CrystalPlatforms/wspolniak/commit/673d1f9ee05fe676455c75cd731f0e6ac3e4e1ec))

# [1.60.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.57.1...v1.60.0) (2026-07-14)


### Bug Fixes

* **mentions:** okienko mentionów przewija tylko dropdown, nie stronę [[#96](https://github.com/CrystalPlatforms/wspolniak/issues/96)] ([070aea2](https://github.com/CrystalPlatforms/wspolniak/commit/070aea23dd856e79f86e7d3fd057bd4c7d7f09b1))

## [1.57.1](https://github.com/CrystalPlatforms/wspolniak/compare/v1.57.0...v1.57.1) (2026-07-14)


### Bug Fixes

* **mentions:** okienko mentionów przewija tylko dropdown, nie stronę [[#96](https://github.com/CrystalPlatforms/wspolniak/issues/96)] ([070aea2](https://github.com/CrystalPlatforms/wspolniak/commit/070aea23dd856e79f86e7d3fd057bd4c7d7f09b1))

# [1.57.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.56.0...v1.57.0) (2026-07-14)


### Features

* **publishing:** kompresja w Web Workerze + batch upload URLs [[#95](https://github.com/CrystalPlatforms/wspolniak/issues/95)] ([08daf3f](https://github.com/CrystalPlatforms/wspolniak/commit/08daf3fd018c70c70a9eea60684092a4c1861f44))

# [1.56.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.55.0...v1.56.0) (2026-07-13)


### Features

* **admin:** zmiana imienia członka [[#94](https://github.com/CrystalPlatforms/wspolniak/issues/94)] ([0f41517](https://github.com/CrystalPlatforms/wspolniak/commit/0f41517474fd0ed46e0518e1de9f123a433e7954))

# [1.55.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.54.0...v1.55.0) (2026-07-13)


### Features

* **stats:** publiczne rankingi top-3 + rename /info → /stats [[#93](https://github.com/CrystalPlatforms/wspolniak/issues/93)] ([bc7e1c9](https://github.com/CrystalPlatforms/wspolniak/commit/bc7e1c9f8a006cf162172543f0a54cf5e190c419))

# [1.54.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.53.0...v1.54.0) (2026-07-12)


### Features

* **publish:** blokujący flow + pasek postępu, usunięcie optimistic UI [[#92](https://github.com/CrystalPlatforms/wspolniak/issues/92)] ([3792e78](https://github.com/CrystalPlatforms/wspolniak/commit/3792e78bf0c238dd36e3fdf74fecc952531296ba))

# [1.53.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.52.0...v1.53.0) (2026-07-12)


### Features

* **lightbox:** pinch-to-zoom dwoma palcami (1–4×) [[#91](https://github.com/CrystalPlatforms/wspolniak/issues/91)] ([f506a82](https://github.com/CrystalPlatforms/wspolniak/commit/f506a8235e10f06ab446605f5afb248f8eeb474f))

# [1.52.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.51.0...v1.52.0) (2026-07-12)


### Features

* **mentions:** scroll-follow, zielony feed, myślnik w nazwach [[#90](https://github.com/CrystalPlatforms/wspolniak/issues/90)] ([5cad8e6](https://github.com/CrystalPlatforms/wspolniak/commit/5cad8e67ee84675562314cb7d546eea1206d7e3f))

# [1.51.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.50.2...v1.51.0) (2026-07-09)


### Features

* **calendar:** F1 — dodawanie i lista wydarzeń (foundation) ([1c97ddc](https://github.com/CrystalPlatforms/wspolniak/commit/1c97ddc1fc4a4d2d7db6104b2d9a0a53c528eca0)), closes [#82](https://github.com/CrystalPlatforms/wspolniak/issues/82)

## [1.50.2](https://github.com/CrystalPlatforms/wspolniak/compare/v1.50.1...v1.50.2) (2026-07-08)


### Bug Fixes

* **reactions:** skip legacy reaction types in ReactionUsers ([#88](https://github.com/CrystalPlatforms/wspolniak/issues/88)) ([29f8644](https://github.com/CrystalPlatforms/wspolniak/commit/29f8644e6be35096e9b8fe75d539ce25e415e699))

# [1.50.1](https://github.com/CrystalPlatforms/wspolniak/compare/v1.50.0...v1.50.1) (2026-07-07)


### Bug Fixes

* **changelog:** odśwież liczbę linii kodu (Project Metrics) po wydaniu 1.5

# [1.50.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.49.0...v1.50.0) (2026-07-07)


### Features

* Wielka aktualizacja 1.5 — statystyki admina, mobilny sidebar, push tracking, porządki ([cd2f8a0](https://github.com/CrystalPlatforms/wspolniak/commit/cd2f8a070a3045eb10b18a9868f42e15a843cacf)), closes [#27](https://github.com/CrystalPlatforms/wspolniak/issues/27) [#29](https://github.com/CrystalPlatforms/wspolniak/issues/29) [#30](https://github.com/CrystalPlatforms/wspolniak/issues/30) [#31](https://github.com/CrystalPlatforms/wspolniak/issues/31)

## Project Metrics

- Current application codebase size: **67,133 lines of code** as measured on 2026-10-05 (67,618 total minus 485 SQL migrations).
- Documentation content (docs Markdown under `src/docs/content/`): **1,028 lines** as measured on 2026-10-05.
- Scope: `src/` and `scripts/` source files, excluding generated files, SQL migrations, build artifacts, and dependencies.
- This metric must be recalculated and kept current whenever the codebase changes in a way that materially affects line count.

# [1.49.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.48.0...v1.49.0) (2026-07-06)


### Features

* **perf:** SSR feed preload + optimistic post creation [#78](https://github.com/CrystalPlatforms/wspolniak/issues/78) ([28ed064](https://github.com/CrystalPlatforms/wspolniak/commit/28ed0646ffc92bf7cfca9bbeed6fbc4be9c6b017))

# [1.48.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.47.0...v1.48.0) (2026-07-06)


### Features

* **lightbox:** add photo zoom and pan [#80](https://github.com/CrystalPlatforms/wspolniak/issues/80) ([88a5d3a](https://github.com/CrystalPlatforms/wspolniak/commit/88a5d3aeacb31817ef26f64f0e9203bab330bc22))

# [1.47.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.46.0...v1.47.0) (2026-07-06)


### Features

* **pinned:** add pinned posts (F7) [#76](https://github.com/CrystalPlatforms/wspolniak/issues/76) ([c97dac9](https://github.com/CrystalPlatforms/wspolniak/commit/c97dac92c95d8a6e20576e4492eefd22bcc74834))

# [1.46.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.45.0...v1.46.0) (2026-07-06)


### Features

* **mentions:** add [@mentions](https://github.com/mentions) with dropdown + push notifications ([#75](https://github.com/CrystalPlatforms/wspolniak/issues/75)) ([2cffbb5](https://github.com/CrystalPlatforms/wspolniak/commit/2cffbb55b1bfde96d4d554210cdf382525df9db0))

# [1.45.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.44.0...v1.45.0) (2026-07-05)


### Features

* **comments:** add replies to comments ([#74](https://github.com/CrystalPlatforms/wspolniak/issues/74)) ([3ebf625](https://github.com/CrystalPlatforms/wspolniak/commit/3ebf62594e3fe5e73009eb5a9586459435d30093))

# [1.44.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.43.0...v1.44.0) (2026-07-05)


### Features

* **maintenance:** add configurable maintenance mode (tryb awaryjny) ([db3b812](https://github.com/CrystalPlatforms/wspolniak/commit/db3b812e2e01236860a8945f9efb5abd06b3a150)), closes [#73](https://github.com/CrystalPlatforms/wspolniak/issues/73)

# [1.43.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.42.0...v1.43.0) (2026-07-05)


### Features

* **reactions:** redesign to heart/laugh/flame + reactions in comments ([303220e](https://github.com/CrystalPlatforms/wspolniak/commit/303220e2ea1a2b4606718fea8c546116036defd5)), closes [#72](https://github.com/CrystalPlatforms/wspolniak/issues/72)

# [1.42.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.41.0...v1.42.0) (2026-07-04)


### Features

* **reactions:** allow all users to see who reacted ([1864956](https://github.com/CrystalPlatforms/wspolniak/commit/1864956e864c0633f04ff788d749e05081f97eb6)), closes [#71](https://github.com/CrystalPlatforms/wspolniak/issues/71)

# [1.41.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.40.0...v1.41.0) (2026-07-04)


### Features

* **nav:** replace Feedback with Home in mobile bottom bar ([#70](https://github.com/CrystalPlatforms/wspolniak/issues/70)) ([61c4408](https://github.com/CrystalPlatforms/wspolniak/commit/61c4408264f0cc33a6299eacf6045c82c6142018))

# [1.40.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.39.1...v1.40.0) (2026-05-23)


### Features

* remove user bans and admin notes functionality ([bcff68b](https://github.com/CrystalPlatforms/wspolniak/commit/bcff68b92797bd52526030438055751035991f1f))

## [1.39.1](https://github.com/CrystalPlatforms/wspolniak/compare/v1.39.0...v1.39.1) (2026-05-20)


### Bug Fixes

* **pwa:** bump SW cache name per build to evict stale bundles ([c971a4d](https://github.com/CrystalPlatforms/wspolniak/commit/c971a4d4298556a1a5dae697015b8e8b864b201c)), closes [#62](https://github.com/CrystalPlatforms/wspolniak/issues/62)

# [1.39.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.38.0...v1.39.0) (2026-05-20)


### Features

* remove video functionality entirely ([891169f](https://github.com/CrystalPlatforms/wspolniak/commit/891169fe6df1aab181ac3124d09c7eb359b78739))

# [1.38.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.37.0...v1.38.0) (2026-05-19)


### Features

* admin reactions viewer, user bans, reaction UI overhaul & fixes ([1992ac7](https://github.com/CrystalPlatforms/wspolniak/commit/1992ac7e61d3fd76de8f2766cc602eb03dd2646d))

# [1.37.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.36.0...v1.37.0) (2026-05-13)


### Features

* **videos:** Phase 5 - management, limits & full integration ([26534a1](https://github.com/CrystalPlatforms/wspolniak/commit/26534a1040cb4137563704fed398445c199a0275))

# [1.36.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.35.0...v1.36.0) (2026-05-13)


### Features

* **videos:** adaptive autoplay & playback (Phase 4) ([274ae80](https://github.com/CrystalPlatforms/wspolniak/commit/274ae80dc3f957e9d88ec9e2e9b3e63082184cd4))
* **videos:** add Cloudflare Stream integration for video uploads ([9cd4ed1](https://github.com/CrystalPlatforms/wspolniak/commit/9cd4ed1c6e7fc84b4225a16c836a56daf3b56c84))
* **videos:** support multiple videos per post (Phase 3) ([8b82409](https://github.com/CrystalPlatforms/wspolniak/commit/8b824094e9f5fb51648a14b4e4acf473fe07dca4)), closes [#59](https://github.com/CrystalPlatforms/wspolniak/issues/59)

# [1.35.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.34.0...v1.35.0) (2026-05-13)


### Features

* **posts:** improve post layout, pagination & lightbox ([52c9d9a](https://github.com/CrystalPlatforms/wspolniak/commit/52c9d9aa360d0716044a3874f9782a52d3a35579))

# [1.34.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.33.0...v1.34.0) (2026-05-12)


### Features

* **videos:** add single video upload to feed (phase 1) ([fcb59ee](https://github.com/CrystalPlatforms/wspolniak/commit/fcb59ee526dc745a6d0a30427ca3531ab4c1e0a0)), closes [#57](https://github.com/CrystalPlatforms/wspolniak/issues/57)

# [1.33.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.32.0...v1.33.0) (2026-05-11)


### Features

* **reactions:** add states, error handling & accessibility ([f06ad00](https://github.com/CrystalPlatforms/wspolniak/commit/f06ad00d16bc5265bc9fc031ad9ca9d7c331c6ff)), closes [#54](https://github.com/CrystalPlatforms/wspolniak/issues/54)

# [1.32.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.31.0...v1.32.0) (2026-05-11)


### Features

* **reactions:** add desktop per-emoji reaction counts ([c52bee9](https://github.com/CrystalPlatforms/wspolniak/commit/c52bee94b498d22bb81a0f36dde8e2b61de3cce8)), closes [#53](https://github.com/CrystalPlatforms/wspolniak/issues/53)

# [1.31.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.30.0...v1.31.0) (2026-05-11)


### Features

* **reactions:** add mobile bottom sheet picker for reactions ([645f936](https://github.com/CrystalPlatforms/wspolniak/commit/645f936f191ce450aed7eda4458fac3995c792a6)), closes [#52](https://github.com/CrystalPlatforms/wspolniak/issues/52)

# [1.30.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.29.0...v1.30.0) (2026-05-11)


### Features

* **reactions:** add reaction button with picker UI ([9ead312](https://github.com/CrystalPlatforms/wspolniak/commit/9ead31236913b2bc4a37ac4b2597760ba2ac5bb9)), closes [#51](https://github.com/CrystalPlatforms/wspolniak/issues/51)

# [1.29.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.28.0...v1.29.0) (2026-05-10)


### Features

* **reactions:** add post reactions DB layer and API endpoints ([33ce657](https://github.com/CrystalPlatforms/wspolniak/commit/33ce657b037e94eaf298b71821599688c0bc5163)), closes [#49](https://github.com/CrystalPlatforms/wspolniak/issues/49)

# [1.28.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.27.0...v1.28.0) (2026-05-10)


### Features

* **network:** improve offline and poor connectivity UX ([7a7d238](https://github.com/CrystalPlatforms/wspolniak/commit/7a7d2387b4299d39667d92ea96381ebba84b0c8b)), closes [#48](https://github.com/CrystalPlatforms/wspolniak/issues/48)

# [1.27.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.26.2...v1.27.0) (2026-05-10)


### Features

* **images:** add client-side compression before upload ([c315b8a](https://github.com/CrystalPlatforms/wspolniak/commit/c315b8a9abec85c5656815f59d4f1319a4b9f7c0)), closes [#47](https://github.com/CrystalPlatforms/wspolniak/issues/47)

## [1.26.2](https://github.com/CrystalPlatforms/wspolniak/compare/v1.26.1...v1.26.2) (2026-05-10)


### Bug Fixes

* remove artificial 1.5s delay from all loading states ([e69d813](https://github.com/CrystalPlatforms/wspolniak/commit/e69d81391ca529ea2d7073b98320f142759360da)), closes [#46](https://github.com/CrystalPlatforms/wspolniak/issues/46)

## [1.26.1](https://github.com/CrystalPlatforms/wspolniak/compare/v1.26.0...v1.26.1) (2026-05-10)


### Bug Fixes

* paginate posts by ID, not by joined rows, to fix infinite scroll ([0e4857b](https://github.com/CrystalPlatforms/wspolniak/commit/0e4857bfc3c795266fa59d424cc2017d6669de9a)), closes [#45](https://github.com/CrystalPlatforms/wspolniak/issues/45)

# [1.26.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.25.1...v1.26.0) (2026-05-09)


### Features

* **ui:** add desktop sidebar navigation and enlarge mobile tap targets ([3c76497](https://github.com/CrystalPlatforms/wspolniak/commit/3c76497229b38a5f176491ae2b045ce3a23c3f0a))

## [1.25.1](https://github.com/CrystalPlatforms/wspolniak/compare/v1.25.0...v1.25.1) (2026-05-09)


### Bug Fixes

* resolve QR share crash, lightbox download, and feed image ordering ([cc706a9](https://github.com/CrystalPlatforms/wspolniak/commit/cc706a9bd1f9185d4969144470af3d48110896d0)), closes [#42](https://github.com/CrystalPlatforms/wspolniak/issues/42)

# [1.25.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.24.0...v1.25.0) (2026-05-08)


### Features

* **ui:** move QR + print to share dialog, enlarge action buttons ([5a3b0f1](https://github.com/CrystalPlatforms/wspolniak/commit/5a3b0f1becad243a8d1fd7c72fd3068e1b431067))

# [1.24.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.23.0...v1.24.0) (2026-05-08)


### Features

* **ui:** add full post editing with image management ([e9501f1](https://github.com/CrystalPlatforms/wspolniak/commit/e9501f1ca5fbf198852a0f595c277f65e1ae75eb)), closes [#41](https://github.com/CrystalPlatforms/wspolniak/issues/41)

# [1.23.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.22.0...v1.23.0) (2026-05-08)


### Features

* **ui:** add drag-and-drop image reordering in new post form ([1108e03](https://github.com/CrystalPlatforms/wspolniak/commit/1108e03dd5fe64c5a3c94c76259540c5a672f397)), closes [#40](https://github.com/CrystalPlatforms/wspolniak/issues/40)

# [1.22.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.21.0...v1.22.0) (2026-05-08)


### Features

* **ui:** limit feed images to 2 with "+N więcej" overlay ([0a43dc3](https://github.com/CrystalPlatforms/wspolniak/commit/0a43dc3bf26f784099e94b72e0d5d75bc46ae8b9)), closes [#39](https://github.com/CrystalPlatforms/wspolniak/issues/39)

# [1.21.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.20.0...v1.21.0) (2026-05-08)


### Features

* **ui:** add image lightbox with swipe, keyboard nav and download ([4ef598d](https://github.com/CrystalPlatforms/wspolniak/commit/4ef598dc1a959cec2938782c7e4e9c5abfe24269))

# [1.20.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.19.1...v1.20.0) (2026-05-07)


### Features

* **ui:** fix bottom bar overlap and add image download button ([d2ef08d](https://github.com/CrystalPlatforms/wspolniak/commit/d2ef08d96baf5b90587925c43ce2b5e55b57ebd0)), closes [#36](https://github.com/CrystalPlatforms/wspolniak/issues/36) [#37](https://github.com/CrystalPlatforms/wspolniak/issues/37)

## [1.19.1](https://github.com/CrystalPlatforms/wspolniak/compare/v1.19.0...v1.19.1) (2026-05-06)


### Bug Fixes

* **ui:** mobile enter key newline and dropdown menu positioning ([883c105](https://github.com/CrystalPlatforms/wspolniak/commit/883c105a0fe3f19e92633f6bf101e1801d130601))

# [1.19.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.18.1...v1.19.0) (2026-05-01)


### Features

* **pwa:** add dark/tinted apple-touch-icons and update PWA assets ([dceb9ee](https://github.com/CrystalPlatforms/wspolniak/commit/dceb9eeb9f5766777d5786d1639f08d0e77f5234))

## [1.18.1](https://github.com/CrystalPlatforms/wspolniak/compare/v1.18.0...v1.18.1) (2026-04-30)


### Bug Fixes

* **ui:** preserve line breaks in text and auto-focus confirm buttons ([6f36fb0](https://github.com/CrystalPlatforms/wspolniak/commit/6f36fb09fc4221de88091dde6e0da316dbbdfc6a))

# [1.18.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.17.2...v1.18.0) (2026-04-29)


### Features

* **ui:** add Spinner and LoaderIcon with 1.5s minimum display time ([4cb6735](https://github.com/CrystalPlatforms/wspolniak/commit/4cb67355836274c74bca4643e9bc470ee5506b49))

## [1.17.2](https://github.com/CrystalPlatforms/wspolniak/compare/v1.17.1...v1.17.2) (2026-04-28)


### Bug Fixes

* **qr:** constrain left column width and prevent QR code squishing ([dfe41ef](https://github.com/CrystalPlatforms/wspolniak/commit/dfe41ef1b10bf6bb6ae3474dcedfc6c3724bd79d))

## [1.17.1](https://github.com/CrystalPlatforms/wspolniak/compare/v1.17.0...v1.17.1) (2026-04-28)


### Bug Fixes

* **qr:** align print logo to left ([36eb8ad](https://github.com/CrystalPlatforms/wspolniak/commit/36eb8addcf6c93a4d8d73186533065e9127f8095))

# [1.17.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.16.4...v1.17.0) (2026-04-28)


### Features

* **qr:** add centered logo overlay on QR code in dialog and print ([783af99](https://github.com/CrystalPlatforms/wspolniak/commit/783af99886b9cd4b5eece2ab728a76f0147a2b9e))

## [1.16.4](https://github.com/CrystalPlatforms/wspolniak/compare/v1.16.3...v1.16.4) (2026-04-28)


### Bug Fixes

* **qr:** enlarge logo and darken instruction text in print template ([99e6490](https://github.com/CrystalPlatforms/wspolniak/commit/99e6490491aa9048563f30c7f07da1ca254cd997))

## [1.16.3](https://github.com/CrystalPlatforms/wspolniak/compare/v1.16.2...v1.16.3) (2026-04-28)


### Bug Fixes

* **qr:** hide TanStack devtools in print view ([3afab0f](https://github.com/CrystalPlatforms/wspolniak/commit/3afab0fd8ab8906944b315e144f5b1d54e5e3121))

## [1.16.2](https://github.com/CrystalPlatforms/wspolniak/compare/v1.16.1...v1.16.2) (2026-04-28)


### Bug Fixes

* **qr:** light logo left of QR, URL below logo, restore instructions ([0927ec0](https://github.com/CrystalPlatforms/wspolniak/commit/0927ec0a6b703dad0d9fec8ebc896f6d1712c979))

## [1.16.1](https://github.com/CrystalPlatforms/wspolniak/compare/v1.16.0...v1.16.1) (2026-04-28)


### Bug Fixes

* **qr:** add URL below QR code in print and switch to A5 paper ([debc3d6](https://github.com/CrystalPlatforms/wspolniak/commit/debc3d686241a9f596061bceb7b52b24322fd533))

# [1.16.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.15.1...v1.16.0) (2026-04-28)


### Features

* **qr:** add custom print template with logo and instructions ([e3e2d2a](https://github.com/CrystalPlatforms/wspolniak/commit/e3e2d2a9f4dc63e7f06fef47c8f510978880709c))

## [1.15.1](https://github.com/CrystalPlatforms/wspolniak/compare/v1.15.0...v1.15.1) (2026-04-28)


### Bug Fixes

* **ui:** improve buttons, loaders, and admin panel UX ([33ef93a](https://github.com/CrystalPlatforms/wspolniak/commit/33ef93a6a4e023d5836e4d634b8c2ade5aa29388))

# [1.15.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.14.0...v1.15.0) (2026-04-28)


### Features

* **admin:** add member notes, update nav icons and back button ([78d6b73](https://github.com/CrystalPlatforms/wspolniak/commit/78d6b73aa26bb65e6379a30d5321f30a791817ad))

# [1.14.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.13.0...v1.14.0) (2026-04-28)


### Features

* **share:** add per-member QR codes with deep-link auto-prefill ([09910f4](https://github.com/CrystalPlatforms/wspolniak/commit/09910f4ab7b8e6accb205ec6d495d1d1255a2f5e))

# [1.13.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.12.12...v1.13.0) (2026-04-27)


### Features

* **app:** add mobile navbar, feedback system, and UX improvements ([5644563](https://github.com/CrystalPlatforms/wspolniak/commit/5644563207e89d88a54eee252c0537b0e11ee680)), closes [#comments](https://github.com/CrystalPlatforms/wspolniak/issues/comments)
* **share:** add share page with QR code login flow and admin management ([7d88353](https://github.com/CrystalPlatforms/wspolniak/commit/7d883533263181fd56c239108cefdf214fa41eaf))
* **ui:** enhance mobile UX and add post navigation ([c24b071](https://github.com/CrystalPlatforms/wspolniak/commit/c24b071c5cdb3cbdfe7e110cba45eea4fec085e3))
* **ui:** move mobile nav to layout, add share/add dialogs in admin ([a2c55f6](https://github.com/CrystalPlatforms/wspolniak/commit/a2c55f6c6eec889f7c818e6aff0ce5f2ac3e80a4))

## [1.12.12](https://github.com/CrystalPlatforms/wspolniak/compare/v1.12.11...v1.12.12) (2026-04-25)


### Bug Fixes

* **pwa:** add dismiss button to push prompt banner ([#26](https://github.com/CrystalPlatforms/wspolniak/issues/26)) ([fd0b497](https://github.com/CrystalPlatforms/wspolniak/commit/fd0b497ebaba4c5aa8100f1ab9c0ba229a74781d)), closes [#19](https://github.com/CrystalPlatforms/wspolniak/issues/19)

## [1.12.11](https://github.com/CrystalPlatforms/wspolniak/compare/v1.12.10...v1.12.11) (2026-04-25)


### Bug Fixes

* **pwa:** add dismiss to install banner, prevent bottom blocking ([#19](https://github.com/CrystalPlatforms/wspolniak/issues/19)) ([594d849](https://github.com/CrystalPlatforms/wspolniak/commit/594d8499cd99bfc3bcedfb87c384ccfb22e3a883))

## [1.12.10](https://github.com/CrystalPlatforms/wspolniak/compare/v1.12.9...v1.12.10) (2026-04-25)


### Bug Fixes

* **pwa:** regenerate icons with opaque background, add iOS meta tags ([#18](https://github.com/CrystalPlatforms/wspolniak/issues/18)) ([853531b](https://github.com/CrystalPlatforms/wspolniak/commit/853531b2ba7d3f30540f38bfbfd7bc984e5c537b))

## [1.12.9](https://github.com/CrystalPlatforms/wspolniak/compare/v1.12.8...v1.12.9) (2026-04-25)


### Bug Fixes

* **push:** one subscription per user, drop stale endpoints on save ([#25](https://github.com/CrystalPlatforms/wspolniak/issues/25)) ([ee92a79](https://github.com/CrystalPlatforms/wspolniak/commit/ee92a7964fc9141084e5ac96cd77747953f5270d))

## [1.12.8](https://github.com/CrystalPlatforms/wspolniak/compare/v1.12.7...v1.12.8) (2026-04-25)


### Bug Fixes

* **push:** correct deep-link URL from /app/posts/ to /app/post/ ([#24](https://github.com/CrystalPlatforms/wspolniak/issues/24)) ([8a1ce08](https://github.com/CrystalPlatforms/wspolniak/commit/8a1ce082069d20bc8cdf86ba1b7c7497ac7012d7))

## [1.12.7](https://github.com/CrystalPlatforms/wspolniak/compare/v1.12.6...v1.12.7) (2026-04-25)


### Bug Fixes

* **push:** stop double-prefixing VAPID subject with mailto: ([#23](https://github.com/CrystalPlatforms/wspolniak/issues/23)) ([dcbef23](https://github.com/CrystalPlatforms/wspolniak/commit/dcbef23c6522c7840db46b3992b86b934c1a1e31))

## [1.12.6](https://github.com/CrystalPlatforms/wspolniak/compare/v1.12.5...v1.12.6) (2026-04-25)


### Bug Fixes

* **push:** accept raw 32-byte VAPID private key alongside PKCS8 ([#22](https://github.com/CrystalPlatforms/wspolniak/issues/22)) ([07f9e57](https://github.com/CrystalPlatforms/wspolniak/commit/07f9e57f1f9ffbcf819a7ed800af1a3028067a2a))

## [1.12.5](https://github.com/CrystalPlatforms/wspolniak/compare/v1.12.4...v1.12.5) (2026-04-25)


### Bug Fixes

* **push:** correct icon path + log delivery failures ([#21](https://github.com/CrystalPlatforms/wspolniak/issues/21)) ([8158542](https://github.com/CrystalPlatforms/wspolniak/commit/8158542bcd60beb42c13f0bf15f75bb6c59ac370)), closes [#20](https://github.com/CrystalPlatforms/wspolniak/issues/20)

## [1.12.4](https://github.com/CrystalPlatforms/wspolniak/compare/v1.12.3...v1.12.4) (2026-04-25)


### Bug Fixes

* register service worker manually so push notifications actually fire ([#21](https://github.com/CrystalPlatforms/wspolniak/issues/21)) ([5cebde0](https://github.com/CrystalPlatforms/wspolniak/commit/5cebde0f43b897158c6d95e465ca711c0ec9c5a4)), closes [vite-pwa/vite-plugin-pwa#902](https://github.com/vite-pwa/vite-plugin-pwa/issues/902)

## [1.12.3](https://github.com/CrystalPlatforms/wspolniak/compare/v1.12.2...v1.12.3) (2026-04-23)


### Bug Fixes

* add error handling to push subscribe flow ([#20](https://github.com/CrystalPlatforms/wspolniak/issues/20)) ([88dfef6](https://github.com/CrystalPlatforms/wspolniak/commit/88dfef65894d37d95b5a4f47c34bf2bd2ddd00f3))

## [1.12.2](https://github.com/CrystalPlatforms/wspolniak/compare/v1.12.1...v1.12.2) (2026-04-23)


### Bug Fixes

* route ordering blocks vapid-key endpoint, fix push icon path ([#20](https://github.com/CrystalPlatforms/wspolniak/issues/20)) ([e8260f3](https://github.com/CrystalPlatforms/wspolniak/commit/e8260f3b5402b214a6ba0be2507f3e26f935f7a3))

## [1.12.1](https://github.com/CrystalPlatforms/wspolniak/compare/v1.12.0...v1.12.1) (2026-04-23)


### Bug Fixes

* correct production deploy flow and sync-secrets script ([04112d9](https://github.com/CrystalPlatforms/wspolniak/commit/04112d9c7f608664b005df3a2ce026e71cac7c24))

# [1.12.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.11.1...v1.12.0) (2026-04-23)


### Features

* add CLI script to regenerate admin magic link ([8099d25](https://github.com/CrystalPlatforms/wspolniak/commit/8099d257b7c25086e84867c96d0023aa218bd231))

## [1.11.1](https://github.com/CrystalPlatforms/wspolniak/compare/v1.11.0...v1.11.1) (2026-04-23)


### Bug Fixes

* use pg driver for drizzle-kit migrations and add production migration ([3b28d13](https://github.com/CrystalPlatforms/wspolniak/commit/3b28d13706e98b141f753458269876f38d98303b))

# [1.11.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.10.0...v1.11.0) (2026-04-23)


### Features

* configure production deployment for wspolniak.com ([b4b76e7](https://github.com/CrystalPlatforms/wspolniak/commit/b4b76e72e07cf5c8150ed7703b0006536e995038))

# [1.10.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.9.0...v1.10.0) (2026-04-23)


### Bug Fixes

* validate session against database and fix secure cookie on localhost ([0f4df52](https://github.com/CrystalPlatforms/wspolniak/commit/0f4df5205310732539eab0e8e660363a50fef218))


### Features

* add ThemeToggle to app pages, clean up knip config, polish UI labels ([dc91c29](https://github.com/CrystalPlatforms/wspolniak/commit/dc91c29acd0744b3a2f53dadf17cebaf699dfadc))

# [1.9.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.8.0...v1.9.0) (2026-04-14)


### Features

* add comments with authorization and feed count ([#7](https://github.com/CrystalPlatforms/wspolniak/issues/7)) ([b93db7c](https://github.com/CrystalPlatforms/wspolniak/commit/b93db7cdc5b0680a065d866c0d5f194795f75bac))
* add push notifications and admin member management ([#9](https://github.com/CrystalPlatforms/wspolniak/issues/9)) ([1bd1119](https://github.com/CrystalPlatforms/wspolniak/commit/1bd1119d0e85bb232063cac22d6aceb4c662b842))
* add SPDX headers, fix license to AGPL-3.0, add apple-touch icon ([#10](https://github.com/CrystalPlatforms/wspolniak/issues/10)) ([4bf1069](https://github.com/CrystalPlatforms/wspolniak/commit/4bf1069d3d8d2da3f603006a8939b52ce0595037))
* PWA shell with offline support and install prompts ([#8](https://github.com/CrystalPlatforms/wspolniak/issues/8)) ([9fbba7f](https://github.com/CrystalPlatforms/wspolniak/commit/9fbba7f431726229aa4f2fe4c3984697dfc3eaed))

# [1.8.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.7.0...v1.8.0) (2026-04-14)


### Features

* edit & delete posts with authorization ([#6](https://github.com/CrystalPlatforms/wspolniak/issues/6)) ([192df36](https://github.com/CrystalPlatforms/wspolniak/commit/192df360d1b3ca165c097492d295f0472d886508))

# [1.7.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.6.1...v1.7.0) (2026-04-14)


### Features

* cursor-based feed pagination with infinite scroll ([#5](https://github.com/CrystalPlatforms/wspolniak/issues/5)) ([c3f1997](https://github.com/CrystalPlatforms/wspolniak/commit/c3f199756a3579974b2628d4bf2adf5f59be1ded))

## [1.6.1](https://github.com/CrystalPlatforms/wspolniak/compare/v1.6.0...v1.6.1) (2026-04-12)


### Bug Fixes

* remove deprecated baseUrl from tsconfig ([6bb2aeb](https://github.com/CrystalPlatforms/wspolniak/commit/6bb2aebe8696a1c39b42eb63a5b67863aa6ebefb))

# [1.6.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.5.0...v1.6.0) (2026-04-12)


### Features

* posts with image upload — create, feed, single post view ([#4](https://github.com/CrystalPlatforms/wspolniak/issues/4)) ([da2c312](https://github.com/CrystalPlatforms/wspolniak/commit/da2c3124084cffd6f1b05fd1d29af87e18514670))

# [1.5.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.4.1...v1.5.0) (2026-04-12)


### Features

* member management API — create, list, regenerate, soft-delete ([#3](https://github.com/CrystalPlatforms/wspolniak/issues/3)) ([34f77b9](https://github.com/CrystalPlatforms/wspolniak/commit/34f77b91b2d11c15467e71ff2107e211de46acbb))

## [1.4.1](https://github.com/CrystalPlatforms/wspolniak/compare/v1.4.0...v1.4.1) (2026-04-12)


### Bug Fixes

* redirect authenticated users from / to /app server-side ([4a21cf1](https://github.com/CrystalPlatforms/wspolniak/commit/4a21cf1e6148e9289954a1cfcce32fa025d3c9ba))

# [1.4.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.3.0...v1.4.0) (2026-04-11)


### Features

* UI routes — landing, setup, auth error, app shell ([#15](https://github.com/CrystalPlatforms/wspolniak/issues/15)) ([65c852e](https://github.com/CrystalPlatforms/wspolniak/commit/65c852e24f5e80152c61bbb5cc50030ea036d5d0))

# [1.3.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.2.0...v1.3.0) (2026-04-11)


### Features

* session middleware + route protection ([#14](https://github.com/CrystalPlatforms/wspolniak/issues/14)) ([bd0d6d7](https://github.com/CrystalPlatforms/wspolniak/commit/bd0d6d7a99af867c11a8389b2fdd67476243d348))

# [1.2.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.1.0...v1.2.0) (2026-04-11)


### Features

* GET /app/u/:token magic link verification + session cookie ([#13](https://github.com/CrystalPlatforms/wspolniak/issues/13)) ([21051e9](https://github.com/CrystalPlatforms/wspolniak/commit/21051e98ed6965818fca0c59cebe0311ce775aee))

# [1.1.0](https://github.com/CrystalPlatforms/wspolniak/compare/v1.0.0...v1.1.0) (2026-04-11)


### Features

* POST /api/setup endpoint for instance bootstrap ([#12](https://github.com/CrystalPlatforms/wspolniak/issues/12)) ([43a5425](https://github.com/CrystalPlatforms/wspolniak/commit/43a5425c8ef67bff2cf4dcd2188b0ef3418d9a4b))

# 1.0.0 (2026-04-11)


### Features

* add users and instance_config schema, remove scaffolding client domain ([#11](https://github.com/CrystalPlatforms/wspolniak/issues/11)) ([311393d](https://github.com/CrystalPlatforms/wspolniak/commit/311393d6ab34780d4aed12402b0cc2b1c6410918))

# [1.1.0](https://github.com/auditmos/tstack-on-cf/compare/v1.0.0...v1.1.0) (2026-04-09)


### Features

* add claude rules, agents, error infra, remove demo endpoint ([136b6a9](https://github.com/auditmos/tstack-on-cf/commit/136b6a90dda0c5ef70aa585161756803af0d70da))
* add clients CRUD UI, hooks, initial migration ([cc0e826](https://github.com/auditmos/tstack-on-cf/commit/cc0e8269163c5ef7ea82ed97cff4035b4444f7d7))
* add Neon PostgreSQL + Drizzle ORM database layer ([6de059a](https://github.com/auditmos/tstack-on-cf/commit/6de059a5483ade15f356ef6155e6967a5a20e376))

# 1.0.0 (2026-03-16)


### Bug Fixes

* specify packageManager for pnpm action-setup ([03ce86c](https://github.com/auditmos/tstack-on-cf/commit/03ce86ce7c313943d5bda304d036b8252d7ce08f))
