## Why

`simplify-territorial-results-summary` left the stage 2 results footer with only its two buttons.
When the product owner reviewed it (2026-12-07), they asked the footer to keep saying what the
layers page footer said before the analysis: how many polygons were analysed and how many layers
in how many categories. The user keeps that context in view at the bottom of the page while
reading the results, and it involves no combined verdict that could be misread.

## What Changes

- The stage 2 results step footer shows two counters, with the same icons and texts as the layers
  page footer: "6 polígonos" (pentagon icon) and "3 capas en 1 categoría" (layers icon).
  - **Polygons:** the analysed farms on screen, the same number as the head's subtitle.
  - **Layers:** the analysed layers with results.
  - **Categories:** the distinct categories of those layers.
- The two footers share one component, so their texts cannot drift apart.
- No count of farms by result (sin observaciones, con observaciones, sin dato) comes back.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `territorial-analysis`: the results page's step footer counts the analysed polygons and the
  layers and categories of the analysis.

## Impact

- Web only:
  - a new shared component under `components/page/territorialAnalysis/`;
  - `PageFooter.tsx`;
  - `TerritorialAnalysisLayersPageContent.tsx`, which switches to the shared component with no
    visible change;
  - `PageFooters.test.tsx`.
- No new i18n keys: the change reuses `uploadDataPage.polygonsLabel`, `layersInLabel` and
  `categoriesLabel`.
- `docs/onboarding.md` (the footer table) is updated by the `documenter`.
