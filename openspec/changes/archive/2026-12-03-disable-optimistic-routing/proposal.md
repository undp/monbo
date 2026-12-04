## Why

After a language change from English to Spanish, the browser repeats the prefetch of
`/documentation` without stopping (about 800–1,750 requests every 3 seconds, measured against a
local production build; already present before `keep-language-across-navigation`). In
production that is real load on the web server for every user who switches language.

The cause is Next.js 16's client "optimistic routing" (`experimental.optimisticRouting`, on by
default; `node_modules/next/dist/server/config-shared.js:212`). It learns route patterns from the
URLs it has fetched and predicts the route tree of other URLs without asking the server
(`node_modules/next/dist/client/components/segment-cache/optimistic-routes.js`). On `/en` it learns
`/en` → `/[locale]` (no rewrite, so the pattern is kept), then predicts that the Spanish link
`/documentation` is the start page with `locale = "documentation"`. It prefetches the start page's
segments for that URL (`/$d$locale/__PAGE__` answers 404) and the `[locale]` layout segment, which
the server answers for `es`; the answer never matches the prediction and the prefetch is retried
forever. A fresh load of `/` doesn't trigger it, because `/` is rewritten to `/es` and Next does
not learn patterns from rewritten URLs.

## What Changes

- `apps/web/next.config.ts` sets `experimental: { optimisticRouting: false }`, so the client
  always asks the server for a URL's route tree. The default locale has no URL prefix, so any
  one-segment Spanish path (`/documentation`, `/polygons-validation`, …) is ambiguous with
  `/[locale]` and cannot be predicted from the URL alone.
- A test pins the setting, with the reason.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `site-navigation`: a new requirement that prefetching stays bounded after a language change.

## Impact

- Web only: `apps/web/next.config.ts` and one test. The client loses one optimisation (skipping
  the route-tree request for URLs it could predict); each new link costs one small `/_tree`
  prefetch, as it did before Next 16.
- No API, contract, environment variable or infrastructure change.

## Non-goals

- Upgrading Next.js or changing the URL scheme.
- Changing any other `experimental` flag.
