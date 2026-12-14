Groups 1 and 2 write disjoint files; group 3 writes only tests and a test helper (disjoint from both). Group 4 writes nothing. All paths under `apps/web/`. Run commands from `apps/web`.

## 1. Move the gate off the root layout

Files: apps/web/src/app/[locale]/layout.tsx, apps/web/src/components/page/flow/FlowLayout.tsx, apps/web/src/app/[locale]/polygons-validation/layout.tsx, apps/web/src/app/[locale]/territorial-analysis/layout.tsx, apps/web/src/app/[locale]/report-generation/layout.tsx, apps/web/src/app/[locale]/documentation/page.tsx, apps/web/src/app/[locale]/admin/layout.tsx

- [x] 1.1 `app/[locale]/layout.tsx:73-79`: `<main>` holds `<HeaderSpacer />` and `{children}` only; delete the `RuntimeConfigBoundary` import and the comment above it. Add a one-line comment saying which layouts gate on `GET /config` (flow body, methodology, admin) and why the start page doesn't.
- [x] 1.2 `FlowLayout.tsx`: render the header in its `TranslationsProvider`, then `<RequireCountry>` holding `<FlowRouteEffects />` and, on one line, `<RuntimeConfigBoundary locale={locale}>{children}</RuntimeConfigBoundary>` (design, Decision 1). Update its doc comment.
- [x] 1.3 The three stage layouts: `return <FlowLayout locale={locale}>{children}</FlowLayout>;` and drop the `RequireCountry` import.
- [x] 1.4 `documentation/page.tsx`: `const body = <MethodologyDocument content={content} />;` and, inside the `TranslationsProvider`, the one line `<RuntimeConfigBoundary locale={locale}>{body}</RuntimeConfigBoundary>`. Keep the "No RequireCountry" comment.
- [x] 1.5 `admin/layout.tsx`: inside the `TranslationsProvider`, the one line `<RuntimeConfigBoundary locale={locale}>{children}</RuntimeConfigBoundary>`.

## 2. Drop the start page's band from the gate

Files: apps/web/src/components/reusable/RuntimeConfigGate.tsx, apps/web/src/components/reusable/RuntimeConfigGate.test.tsx

- [x] 2.1 `RuntimeConfigGate.tsx`: delete `headerBand` (`:46-51`), its uses (`:56`, `:75`), the `useIsStartPage` import and `Toolbar` if unused. Update the doc comment.
- [x] 2.2 `RuntimeConfigGate.test.tsx`: delete the four band tests (`:40-80` and the `BAND` constant); keep or add the tests that the loading state, the error with "Retry" and the ready state still render.

## 3. Tests

Files: apps/web/src/test/elementTree.ts, apps/web/src/app/[locale]/layout.test.tsx, apps/web/src/components/page/flow/FlowLayout.test.tsx, apps/web/src/components/page/flow/FlowHeader.test.tsx

- [x] 3.1 New `src/test/elementTree.ts` (design, Decision 3): `pathTo(node, match)` resolves async function components by calling and awaiting them (detect with `type.constructor.name === "AsyncFunction"`), never calls other function components, recurses into arrays, fragments and `props.children`, and returns the element types from the root to the first match (excluded), or `null`. Also `findElement(node, match)`.
- [x] 3.2 **Fix tripwire** (`app/[locale]/layout.test.tsx`, new; mock `next/font/google` as in the design): `const tree = await MainLayout({ children: <p data-testid="page" />, params: Promise.resolve({ locale: "es" }) })`; the `main` element's second child (`Children.toArray`) is the `p` with `data-testid="page"`. Red before 1.1 (it's the boundary).
  Mutant: `falsify.mjs --file 'apps/web/src/app/[locale]/layout.tsx' --find '{children}' --replace '<>{children}</>' --test 'apps/web/src/app/[locale]/layout.test.tsx'`
- [x] 3.3 **Fix tripwire** (same file, `it.each` over the three stage layouts): `(await Layout({ children, params })).type` is `FlowLayout`. Red before 1.3 (it's `RequireCountry`).
  Mutant: `--file 'apps/web/src/app/[locale]/polygons-validation/layout.tsx' --find '<FlowLayout locale={locale}>{children}</FlowLayout>' --replace '<><FlowLayout locale={locale}>{children}</FlowLayout></>'`
- [x] 3.4 **Fix tripwire** (same file; `vi.mock("@/utils/documentationContent", …)` returning a minimal content): `pathTo(await DocumentationPage({ params }), (el) => el.type === MethodologyDocument)` contains `RuntimeConfigBoundary` and not `RequireCountry`. Red before 1.4.
  Mutant: `--file 'apps/web/src/app/[locale]/documentation/page.tsx' --find '<RuntimeConfigBoundary locale={locale}>{body}</RuntimeConfigBoundary>' --replace '{body}'`
- [x] 3.5 **Fix tripwire** (same file): the admin layout's path to its page contains `RuntimeConfigBoundary`. Red before 1.5.
  Mutant: `--file 'apps/web/src/app/[locale]/admin/layout.tsx' --find '<RuntimeConfigBoundary locale={locale}>{children}</RuntimeConfigBoundary>' --replace '{children}'`
- [x] 3.6 **Fix tripwire** (`FlowLayout.test.tsx`, new): the path from `FlowLayout({ locale: "es", children: page })` to the page contains `RequireCountry` and `RuntimeConfigBoundary`. Red before 1.2.
  Mutant: `--file apps/web/src/components/page/flow/FlowLayout.tsx --find '<RuntimeConfigBoundary locale={locale}>{children}</RuntimeConfigBoundary>' --replace '{children}'`
- [x] 3.7 **Regression guard** (`FlowLayout.test.tsx`): the path to `FlowHeader` contains neither `RequireCountry` nor `RuntimeConfigBoundary`. Green before and after (before, `RequireCountry` lived in the stage layouts).
  Mutant: `--file apps/web/src/components/page/flow/FlowLayout.tsx --find '<FlowHeader />' --replace '<RequireCountry><FlowHeader /></RequireCountry>'`
- [x] 3.8 **Regression guard** (`FlowHeader.test.tsx`, "shows the stepper before a country and the config are known"): render `FlowHeader` with `makeDataContext({ selectedCountry: null, countryHydrated: false })` and no runtime config; the "Etapas del análisis" navigation lists the three stages.
  Mutant: `--file apps/web/src/components/page/flow/FlowStepper.tsx --find 'const farmsLoaded = !!farmsData;' --replace 'const farmsLoaded = !!farmsData; if (!useContext(DataContext).selectedCountry) return null;'`
- [x] 3.9 Run `pnpm exec vitest run src/app src/components/page/flow src/components/reusable src/components/page/landing`, then `pnpm exec tsc --noEmit` and `pnpm run lint`.

## 4. Built HTML (manual, by the coder)

Not testable in Vitest: server prerendering only happens in `next build`.

- [x] 4.1 `pnpm run build`. Then `grep -c "Valida tus polígonos" .next/server/app/es.html` is ≥ 1 and `grep -c "Cargando la configuración" .next/server/app/es.html` is 0; `grep -c "Etapas del análisis" .next/server/app/es/polygons-validation/upload-data.html` is ≥ 1 (list `.next/server/app/` first if a path differs, and report the paths used).
- [ ] 4.2 `pnpm start`, open `/` and `/polygons-validation/upload-data` (with a country chosen) in a browser and check the console has no hydration warning. Report the result.

## Must not

- Leave any page that reads a threshold outside a `RuntimeConfigBoundary` (`config/runtime.ts:22-29`).
- Add `RequireCountry` to the documentation page.
- Call `GET /config` from the start page.
- Touch `docs/`.
