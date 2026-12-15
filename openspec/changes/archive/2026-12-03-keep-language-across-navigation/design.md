## Context

The web routes every page under `app/[locale]`, and `proxy.tsx` hands every request to
`next-i18n-router` (`apps/web/src/proxy.tsx:49`, `return i18nRouter(request, i18nConfig)`).
`i18nConfig` sets only `locales`, `defaultLocale: "es"` and a `localeDetector` that always answers
`es` (`apps/web/src/i18nConfig.ts:1-8`), so the router runs with its defaults:
`prefixDefault = false` and `serverSetCookie = 'always'`
(`node_modules/next-i18n-router/dist/i18nRouter.js`, the destructuring at the top of
`i18nRouter`).

With those defaults:

- A path **without** a locale prefix takes its language from the `NEXT_LOCALE` cookie. `es`
  (or no cookie) is rewritten to `/es/...`; `en` is redirected (307) to `/en/...`.
- A path **with** a prefix whose locale differs from the cookie rewrites the cookie to that
  locale (`serverSetCookie === 'always'` → `setCookie()`). Checked with curl against the dev
  server: `GET /en` with `Cookie: NEXT_LOCALE=es` answers `set-cookie: NEXT_LOCALE=en`.

The language menu writes `NEXT_LOCALE=<locale>` with `document.cookie`, then calls
`router.push(localizedPath(path, locale) + query)` and `router.refresh()`
(`apps/web/src/components/reusable/LanguageMenu.tsx:40`, `:51-53`). `localizedPath` returns the
bare path for Spanish and `/en/...` for English (`apps/web/src/utils/languageChange.ts:59-62`).

**Root cause, reproduced against a local production build (`next build && next start`) with a
headless Chromium:** after choosing "Español" on `/en`, the still-mounted English page's
`<Link>` prefetches (`/en`, `/en/documentation`, `/en/polygons-validation/upload-data`) reached the
server with the cookie already `es`; each answered `set-cookie: NEXT_LOCALE=en`. The page showed
Spanish, but the cookie read `en`. "Empezar en Colombia" then pushed
`/polygons-validation/upload-data` (`apps/web/src/hooks/useModuleRouter.tsx:21`), which the
router redirected to `/en/polygons-validation/upload-data`. A prefetch of the Spanish
`/documentation` link also looped (307 → `/en/documentation` → prefetch again). `next dev` does
not prefetch links in the viewport, so the dev server never showed the bug.

Navigations that go to a bare internal path and therefore depend on the cookie today:

| Where | What |
|---|---|
| `hooks/useModuleRouter.tsx:17`, `:21` | `router.push(path)` / `` `${path}/upload-data` `` (start button, step cards, "same data") |
| `hooks/useStageEntry.ts:63` | `` router.push(`${path}/upload-data`) `` ("upload new data") |
| `components/reusable/RequireCountry.tsx:18` | `router.replace("/")` |
| `components/reusable/NavigateHomepageWhenEmptyData.tsx:13` | `router.push("/")` |
| `components/reusable/AnalysisOutdatedGuard.tsx:23` | `` router.replace(`/${locale}/territorial-analysis/layers`) `` (correct language, but `/es/...` costs a redirect) |
| `hooks/useCountryChange.ts:112` | `router.push("/")` (restart after a country change) |
| `components/page/polygonsValidation/ValidationResultsTable.tsx:443` | `router.push("/polygons-validation/upload-data")` ("add more") |
| `components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx:93` | `router.push("/polygons-validation")` (after validating) |

Every other navigation already uses `localizedPath(..., i18n.language)` (for example
`components/page/polygonsValidation/PageFooter.tsx:60-73`, `components/page/flow/FlowStepper.tsx:108-110`,
`components/reusable/Header/MainNavigation.tsx:79-104`).

## Goals / Non-Goals

**Goals:**

- After choosing a language, every later in-app navigation stays in it.
- Only the language menu changes the saved language.
- A regression guard that keeps new navigations from going to a bare literal path.

**Non-Goals:**

- No `/es` prefix (`prefixDefault` stays `false`), no new URLs.
- No change to `router.refresh()` in the language menu, nor to how unsaved input survives a
  language change (`utils/languageChange.ts`).

## Decisions

### 1. `serverSetCookie: "if-empty"` in `i18nConfig`

The router then sets the cookie only when the request carries none (the `else if (!cookieLocale)`
branch of `i18nRouter`). Any other value than `'always'` also enables the router's
cookie-over-prefix branch: a prefixed path whose locale differs from the saved cookie is
redirected to the same path in the cookie's locale (`if (cookieLocale && cookieLocale !==
pathLocale) { if (serverSetCookie !== 'always') { … redirect … } }`), without touching the
cookie. So a late prefetch of `/en/...` after the menu wrote `es` answers a redirect to the
Spanish page instead of rewriting the cookie, and a shared `/en/...` link opens in the reader's
saved language. A first visit (no cookie) still shows the URL's language and saves it.

The planner first assumed `"if-empty"` would leave a prefixed page in its own language; the
`coder` found the redirect branch above (PLAN CONFLICT). The user then chose to keep
`"if-empty"` and accept that the saved language wins over the URL prefix.

- *Keep `'always'` and strip the router's `Set-Cookie` in `proxy.tsx` when the request already
  has a valid cookie* — keeps a shared `/en` link in English without overwriting the saved
  language, but wraps library behaviour in custom header surgery. Offered; the user chose the
  simpler `"if-empty"`.
- *Keep `'always'` and only localize the navigations* — rejected: Spanish URLs are bare, so they
  still read the cookie a stale prefetch rewrote; every Spanish navigation would still flip to
  English.
- *`prefixDefault: true` (`/es/...` everywhere)* — changes every Spanish URL, `proxy.tsx`'s
  `/es/home` handling, specs and many tests. Out of proportion.
- *Drop `router.refresh()` from the menu* — a prefetch already in flight or another tab can still
  rewrite the cookie.
- *`'never'`* — a first visit to `/en` would not save English.

`proxy.tsx`'s comment above `OLD_STAGE_2` says the locale router "stores `es` in its cookie, so
the language never changes"; it becomes false and is reworded (comment only).

### 2. Every in-app navigation goes through `localizedPath`

Each site in the table above builds its target with `localizedPath(path, locale)`, so a page
never depends on the cookie (which can differ from the page's language, e.g. in another tab or
after opening a shared `/en` link).

- Components rendered inside a `TranslationsProvider` use `i18n.language` from
  `useTranslation()`, as the existing navigations do.
- `RequireCountry` is rendered by the flow layouts **outside** any `TranslationsProvider`
  (`app/[locale]/polygons-validation/layout.tsx:8`), so it reads the locale from
  `useParams()`, as `context/ReportContext.tsx:219-220` does. `NavigateHomepageWhenEmptyData`
  does the same, so it does not depend on where it is mounted.
- `AnalysisOutdatedGuard` keeps its `locale` prop and passes it to `localizedPath`.
- `useCountryChange`'s `requestCountryChange(code, { navigateTo })` (`hooks/useCountryChange.ts:47-49`)
  takes a caller-built path and has no caller passing it today; it stays as is.

### 3. Regression guard: no bare literal path in a navigation

A source sweep, like `config/typeScale.test.ts`, fails when a non-test file under `src/` calls
`router.push(` or `router.replace(` with a string or template literal that starts with `/`.
`localizedPath(...)` calls, variables and `${pathname}?…` (query-only changes in
`components/reusable/Tabs.tsx:51`, `SearchParamButton.tsx:25`) don't match. A second case proves
the matcher flags a synthetic offender, so the sweep can't pass vacuously.

## Risks / Trade-offs

- [A user with a saved `es` opens a shared `/en/...` link] → They are redirected to the Spanish
  page. Accepted by the user; the language menu switches it in one click.
- [An old `/es/deforestation-analysis` bookmark with a saved `en`] → Ends at
  `/en/territorial-analysis`; `web-routes` is updated to say the saved language wins.
- [A future navigation built from a variable bypasses the guard] → The guard catches literals
  only; `useModuleRouter` (the variable case) gets its own test in English.
- [Existing tests assert bare paths with Spanish i18n] → Unchanged: `localizedPath(path, "es")`
  is the bare path, so Spanish assertions stay valid; English cases are added.

## Hazards (per touched file)

- `apps/web/src/proxy.tsx` — the retired-route redirects run before the locale router and are
  covered by `proxy.test.ts`; only a comment changes. Evidence: PR #144.
- `apps/web/src/i18nConfig.ts` — shared by `proxy.tsx`, the layout's `generateStaticParams` and
  `utils/i18n.ts`; a wrong key would break routing for every page. Evidence:
  `apps/web/src/proxy.tsx:49`. `proxy.test.ts` covers the router's redirects/rewrites.
- `apps/web/src/hooks/useModuleRouter.tsx` — reads `farmsData` through a ref so a callback
  created before farms load still sees them (`useModuleRouter.test.tsx`, "uses the farms loaded
  after the first render"); the locale must not reintroduce a stale closure. Evidence: PR #134.
- `apps/web/src/hooks/useStageEntry.ts` — "upload new data" resets the analysis before
  navigating (`useStageEntry.ts:61-63`); order must stay. Evidence: PR #134.
- `apps/web/src/hooks/useCountryChange.ts` — country changes drop validation results and route
  to stage 1's upload (PR #227); only the restart's `router.push("/")` changes.
- `apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx` —
  drops validation responses that arrive after a country change or a restart (PR #232); the
  navigation after storing the response is the only line that changes.
- `apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx` — no known
  hazard for the "add more" button.
- `apps/web/src/components/reusable/RequireCountry.tsx`, `NavigateHomepageWhenEmptyData.tsx` —
  rendered outside `TranslationsProvider` (RequireCountry), so `useTranslation` would not give the
  page's locale. Evidence: `app/[locale]/polygons-validation/layout.tsx:8`.
- `apps/web/src/components/reusable/AnalysisOutdatedGuard.tsx` — no known hazard; PR #148 added
  the redirect to the layers page.

## API contract / data shape / cross-stack wiring

N/A — web-only routing change; no API route, model, environment variable or infrastructure.

## Signal tracing

N/A — the change introduces no new signal; the `NEXT_LOCALE` cookie already exists and only its
writer policy changes.
