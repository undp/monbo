## Why

The start page's step cards appear 3 to 6 s after load (design review H1) and the flow's stepper
shows as an empty box for seconds (A1). The root cause is not the animation: the root layout wraps
every page in `RuntimeConfigBoundary` (`app/[locale]/layout.tsx:75-78`), whose client gate renders a
loading screen until `GET /config` answers in the browser (`components/reusable/RuntimeConfigGate.tsx:18-20,
44, 73-77`). So the HTML the server sends holds no landing and no stepper at all; they appear only
after hydration plus a network round trip. The stage layouts also wrap the flow header in
`RequireCountry`, which renders nothing until the browser reads the country
(`components/reusable/RequireCountry.tsx:26`; `app/[locale]/polygons-validation/layout.tsx:8-10`).

Neither the start page nor the flow header reads a threshold: the config's consumers are the
formatting helpers, the methodology, the admin category pages and the report
(`utils/numbers.ts:1`, `utils/documentation.ts`, `components/page/admin/AdminCategoriesPageContent.tsx`,
`AdminCategoryEditorPageContent.tsx`, `utils/report/sections.tsx:27`).

## What Changes

- The root layout stops gating pages on `GET /config`. The start page renders on the server, with
  its step cards in the HTML.
- The gate moves to where the config is read: the body of every flow stage page (under the flow
  header), the methodology page (`/documentation`) and the admin (`/admin`, login included).
- In the stage layouts, `RequireCountry` moves under the flow header: the header (with its stepper)
  renders on the server, and only the page's body waits for the country and the config.
- The gate's navy band for the start page (it drew the hero's navy behind the transparent header
  while waiting) is removed: the start page no longer waits.

## Non-goals

- The entrance animations (`flow-entrance-animations`).
- Prefetching `GET /config` from the start page.
- Persisting the flow across reloads (a refresh still drops it, by design).
- `docs/` (the documenter updates `docs/onboarding.md` and `docs/architecture.md` over the batch).

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `product-configuration`: which pages wait for `GET /config`, and the start page's band goes away.
- `landing-page`: the start page is rendered on the server.
- `analysis-flow-stages`: the flow header is rendered on the server, before the country and the
  config are known.

## Impact

- Web: `src/app/[locale]/layout.tsx`, the three stage layouts, `src/app/[locale]/documentation/page.tsx`,
  `src/app/[locale]/admin/layout.tsx`, `src/components/page/flow/FlowLayout.tsx`,
  `src/components/reusable/RuntimeConfigGate.tsx` and tests.
- No API, contract, env var or numeric change. Thresholds are still never read before
  `GET /config` loads (`config/runtime.ts:22-29` keeps throwing).
