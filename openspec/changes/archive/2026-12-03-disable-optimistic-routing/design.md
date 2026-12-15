## Context

See `proposal.md` for the observed loop and its cause. Evidence gathered with a headless
Chromium against `next build && next start` on the branch of PR #233:

- Request headers of the looping call: `GET /documentation?_rsc=…` with
  `next-router-segment-prefetch: /$d$locale` and `next-url: /es`, answered 200 with
  `x-nextjs-rewritten-path: /es/documentation`, repeated ~800–1,750 times in 3 s.
- One `GET /documentation` with `next-router-segment-prefetch: /$d$locale/__PAGE__` answered 404:
  the start page's segment path, so the client had predicted `/documentation` = `/[locale]`.
- No `/_tree` request for `/documentation` after the switch (the tree was predicted), while a
  fresh load of `/` does fetch `/_tree` for it and shows no loop.
- Removing `router.refresh()` from the language menu did not stop the loop (it got worse), so the
  stale English prefetches are not the cause.
- With `experimental: { optimisticRouting: false }` the same run sends 16 RSC requests in 3 s
  (English → Spanish) and 22 (Spanish → English), and the language scenarios A/B/C of
  `keep-language-across-navigation` still end in the right language.

The flag is typed in `node_modules/next/dist/server/config-shared.d.ts:437`
(`optimisticRouting?: boolean`) and defaults to `true` (`config-shared.js:212`).

## Goals / Non-Goals

**Goals:** no endless prefetch after a language change; keep the URL scheme.

**Non-Goals:** upgrading Next, changing other experimental flags.

## Decisions

### Disable `experimental.optimisticRouting`

The app's root segment is a dynamic `[locale]` whose default value has no URL prefix, so the
client cannot tell `/documentation` (a page under `es`) from `/[locale]` with
`locale = "documentation"`. Prediction is unsound for this routing, so it is turned off.

Alternatives rejected:

- `prefetch={false}` on the documentation links — hides this one symptom; every one-segment
  Spanish path is equally ambiguous (`/polygons-validation`, `/territorial-analysis`,
  `/report-generation`, `/admin`).
- `dynamicParams = false` on the `[locale]` layout — not verified to stop the client predictor
  (it learns patterns from fetched route trees, not from the params list), and it changes the
  server's behaviour for unknown locales.
- `prefixDefault: true` — rejected for the language change already (URL scheme change).
- Removing `router.refresh()` from the language menu — tested, the loop remains.

## Risks / Trade-offs

- [One extra `/_tree` prefetch per new link] → small, cached; it is what Next did before 16.
- [A future Next upgrade renames or removes the flag] → the pinning test reads the config, and
  `pnpm exec tsc --noEmit` fails on an unknown key in `NextConfig`.

## Hazards (per touched file)

- `apps/web/next.config.ts` — also sets `output: "standalone"`, `outputFileTracingIncludes` and
  `turbopack.root` (the standalone server and the documentation Markdown depend on them); the
  edit must add the key without changing those. Evidence: `apps/web/next.config.ts:3-17`.
- `apps/web/src/config/nextConfig.test.ts` (new) — imports `next.config.ts` from outside
  `src/`; vitest resolves it, and `tsconfig.json` already type-checks the root config file.

## API contract / data shape / cross-stack wiring

N/A — client router configuration only.

## Signal tracing

N/A — no signal introduced.
