## Why

Stage 1's results use three names for the polygons with problems (design review V1): the summary
cards say "se superponen" and "con error de geometría" (`locales/es/polygonValidation.json:70-74`),
but the table's tabs say "Polígonos válidos" and "Polígonos inconsistentes" (`:83-86`), and the
manual-validation notices "pasó a Polígonos válidos" / "volvió a Polígonos inconsistentes"
(`:31-32`). The user has to translate between them.

## What Changes

- The two tabs become three that copy the cards, in their order: "Listos (N)", "Superpuestos (N)",
  "Con error de geometría (N)" (en "Ready (N)", "Overlapping (N)", "With a geometry error (N)").
  Each tab lists exactly the farms its card counts, so a polygon with both an overlap and a
  geometry error appears in both tabs, as it already counts in both cards.
- The tab in the URL becomes `?status=ready|overlap|error`; without one (or with the former
  `valid`/`inconsistent`) the page opens "Superpuestos" if it has farms, else "Con error de
  geometría" if it has farms, else "Listos".
- The empty-tab texts and the manual-validation notices use the new names ("pasó a Listos",
  "volvió a Superpuestos").
- The subset banner's "Validarlos ahora" opens the results on their default tab instead of
  `?status=inconsistent`.
- **Breaking (URLs only):** a bookmarked `?status=valid` or `?status=inconsistent` opens the default
  tab.

## Non-goals

- The Excel export's sheets ("Polígonos válidos" / "Polígonos inconsistentes"): unchanged, as the
  user decided.
- The summary cards, the statuses and their actions, the footer's counts.
- Persisting the tab across reloads beyond the URL.
- `docs/` (the documenter updates `docs/onboarding.md`, which names the tabs).

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `validation-results`: three tabs that repeat the cards replace the two tabs; the notices, empty
  states and scenarios that named the old tabs.
- `analysis-flow-stages`: the tab names in "A stage page opens at its top".
- `territorial-analysis`: where the subset banner's "Validarlos ahora" leads.

## Impact

- Web: `src/utils/validationResults.ts`, `src/hooks/useValidationTab.ts`,
  `src/components/page/polygonsValidation/{ValidationResultsTable,FarmOverlapsModal,PolygonsValidationUploadDataPageContent}.tsx`,
  `src/components/page/territorialAnalysis/SubsetBanner.tsx`, `locales/{es,en}/polygonValidation.json`
  and tests.
- No API or contract change: validation statuses and inconsistencies are read as today.
