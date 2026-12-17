## Context

- `app/[locale]/layout.tsx:72-79`: `<Header>` then `<main><HeaderSpacer /><RuntimeConfigBoundary
  locale={locale}>{children}</RuntimeConfigBoundary></main>`; the pages are prerendered per locale
  (`generateStaticParams`, `:49-51`).
- `components/reusable/RuntimeConfigBoundary.tsx:7-25`: async server component that loads `common`
  and renders `<RuntimeConfigGate>`.
- `components/reusable/RuntimeConfigGate.tsx:18-20`: state `"loading"` unless
  `isRuntimeConfigLoaded()` (module state, never true on the server); `:44` renders children only
  when ready; `:46-51` draws a navy band on the start page (`useIsStartPage`) above the loading and
  error states; `:73-77` the loading screen. Tests: `RuntimeConfigGate.test.tsx:40-80` (the band).
- `config/runtime.ts:22-29`: reading a threshold before the config loads throws.
- `components/reusable/RequireCountry.tsx:16-27`: returns null until `countryHydrated` and a
  `selectedCountry`, and redirects to `/` when hydrated without one.
- Stage layouts (`app/[locale]/{polygons-validation,territorial-analysis,report-generation}/layout.tsx:5-12`):
  `<RequireCountry><FlowLayout locale={locale}>{children}</FlowLayout></RequireCountry>`.
- `components/page/flow/FlowLayout.tsx:23-35`: async; `<TranslationsProvider …><FlowHeader /></TranslationsProvider>`,
  `<FlowRouteEffects />`, `{children}`. Its namespaces include `common` (`:9-15`).
- `FlowHeader` and `FlowStepper` read only `DataContext` flow state and the pathname
  (`hooks/useFlowStages.ts:16-34`, `FlowStepper.tsx:98-103`), never the runtime config or the
  country. `FlowHeader.test.tsx:20-34` renders it with a country; nothing tests it without one.
- `app/[locale]/documentation/page.tsx:8-22`: `TranslationsProvider` + `MethodologyDocument`, no
  `RequireCountry` on purpose. The methodology reads thresholds (`utils/documentation.ts`).
- `app/[locale]/admin/layout.tsx:13-26`: `TranslationsProvider` with `common` and `admin`. The
  category pages read thresholds (`AdminCategoriesPageContent.tsx`, `AdminCategoryEditorPageContent.tsx`).
- The start page reads no threshold: `renderLanding` (`test/renderLanding.tsx`) never sets the
  runtime config, and `test/setup.ts:34` resets it after every test, so the existing landing tests
  already render it without one.
- Server components are tested by calling them (`app/[locale]/admin/(signed-in)/categories/[id]/page.test.tsx:11-25`).

## Goals / Non-Goals

**Goals:** the start page's HTML and every stage page's flow header come from the server; a
threshold is still never read before `GET /config`.

**Non-Goals:** animations, prefetching the config, persisting state.

## Decisions

### 1. Gate where the config is read

- Root layout: `<main><HeaderSpacer />{children}</main>`, and the `RuntimeConfigBoundary` import goes.
- `FlowLayout` returns:
  ```tsx
  <>
    <TranslationsProvider locale={locale} namespaces={namespaces} resources={resources}>
      <FlowHeader />
    </TranslationsProvider>
    <RequireCountry>
      <FlowRouteEffects />
      <RuntimeConfigBoundary locale={locale}>{children}</RuntimeConfigBoundary>
    </RequireCountry>
  </>
  ```
  (the boundary on one line). `FlowRouteEffects` stays under `RequireCountry`, as today.
- Stage layouts: `return <FlowLayout locale={locale}>{children}</FlowLayout>;` (no `RequireCountry`).
- Documentation page: `const body = <MethodologyDocument content={content} />;` then, inside its
  `TranslationsProvider`, `<RuntimeConfigBoundary locale={locale}>{body}</RuntimeConfigBoundary>`
  (one line).
- Admin layout: inside its `TranslationsProvider`,
  `<RuntimeConfigBoundary locale={locale}>{children}</RuntimeConfigBoundary>` (one line). The login
  page waits too, as the user chose ("el admin").

**Rejected:** gating per component (every formatter call site would need its own guard);
rendering with default thresholds (the spec forbids it: a silent default mislabels findings).

### 2. Drop the start-page band

With no gate on the start page, `RuntimeConfigGate`'s `headerBand` and its `useIsStartPage` import
are dead code: delete them and the four band tests (`RuntimeConfigGate.test.tsx:40-80`). The
loading and error states keep rendering under `HeaderSpacer` on every gated page.

### 3. Structural tests over the element tree

A test helper `src/test/elementTree.ts` walks a React element tree: it calls and awaits async
function components (server components: `FlowLayout`, `RuntimeConfigBoundary`), recurses into
`props.children` of every other element without calling it (client components keep their hooks
unrun), and returns the chain of element types from the root to the first element matching a
predicate (`pathTo(tree, match)`). Tests assert which wrappers sit above the flow header and above
a page. A rendered test covers the behaviour that matters most: `FlowHeader` shows the stepper with
no country and no config.

The root layout imports `next/font/google`; its test mocks it
(`vi.mock("next/font/google", () => ({ Roboto: () => ({ variable: "r" }), Plus_Jakarta_Sans: () => ({ variable: "p" }) }))`).

### 4. Manual check on the built HTML

`pnpm run build` prerenders the pages; the coder greps the generated HTML under `.next/server/app/`
for the start page's step titles and for the stepper's label on a stage page. Hydration mismatches
are checked by opening both pages with `pnpm start` and reading the browser console.

## Data shape / API contract / cross-stack wiring

N/A: no route, model, env var or contract changes; `GET /config` is called as before, from fewer
pages.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `src/app/[locale]/layout.tsx` | A page left ungated that reads a threshold throws "Runtime config read before GET /config loaded" | `config/runtime.ts:22-29`; consumers listed in Context |
| `src/components/page/flow/FlowLayout.tsx` | Moving `RequireCountry` under the header must keep the redirect to `/` without a country and keep the body hidden until hydrated | `RequireCountry.tsx:20-26` |
| `src/app/[locale]/{polygons-validation,territorial-analysis,report-generation}/layout.tsx` | Three copies: one left with `RequireCountry` around `FlowLayout` hides that stage's header again | `polygons-validation/layout.tsx:8-10` and siblings |
| `src/app/[locale]/documentation/page.tsx` | Must stay without `RequireCountry` (read before choosing a country) | `documentation/page.tsx:7` |
| `src/app/[locale]/admin/layout.tsx` | Category pages read the global threshold | spec `layer-administration` (categories page shows the global threshold) |
| `src/components/reusable/RuntimeConfigGate.tsx` | The band was added for the start page's transparent header (264c514d); removing it is safe only because the start page is no longer gated | `RuntimeConfigGate.tsx:46-51` |
| Hydration | Server HTML of the stepper must equal the client's first render: it derives from in-memory flow state (empty on a full load) and the pathname, not from storage | `useFlowStages.ts:16-34`; `RequireCountry` uses the server snapshot until hydrated (`context/DataContext.tsx:428-432`, notes run 1) |
| `src/test/elementTree.ts` (new) | Calling a client component outside React runs hooks and throws: only async functions may be called | — |

## Risks / Trade-offs

- [The first stage page opened now shows the loading card under the header while `GET /config`
  answers] → expected; the header is already there, which is the point.
- [Opening a stage page with no country flashes the server-rendered header before the redirect to
  `/`] → acceptable: the redirect still happens on hydration.

## Signal tracing

N/A: no signal is introduced.
