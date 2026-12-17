## Context

Unit EUDR-4 of the EUDR report orchestration (undp/monbo#192, sub-issue #196), built on two merged units
of `feat/eudr-report`:

- EUDR-1 (#210) gives every layer `periodEnd: string | null`, an ISO `yyyy-mm-dd` day
  (`apps/api/app/models/maps.py:38`, `apps/web/src/api/schema.d.ts:860`). A stored value that isn't a
  valid day hides the layer, so a public layer's `periodEnd` is a valid day or null. The Git index sets
  GFW and TMF to `2023-12-31`; national layers are null (Q2 of #192).
- EUDR-3 (#211) makes `productionPeriod: { start, end }` required on every farm
  (`apps/api/app/models/farms.py:56-71`, `schema.d.ts:1128`, `:1666-1677`); a single date has
  `end === start`.

The farm sheet prints each layer in `LayerResultRow` (`apps/web/src/utils/report/sections.tsx:343-369`):
name and `layerPeriod` (`:89-92`) on the left, the finding, then the result chip. `MapPage` reuses
`LayerResultRow` (`:604`). `FarmSheetPage` builds each row's result with `layerResult`
(`:388-395`). Categories carry `temporal` (`schema.d.ts:942`; `makeCategory` sets it true,
`apps/web/src/test/factories.ts:167`, the protected-areas fixture false,
`apps/web/src/utils/report.test.tsx:57`).

Decisions approved by the user at Gate 1 (2026-12-01, as recommended): the mark is apart from the verdict;
the "no production date" case is dropped; only temporal layers; the gap is calendar months, at least 1;
the note also shows on map pages; nothing is printed when covered.

## Goals / Non-Goals

**Goals:**
- One pure function that decides, per farm and layer, "incomplete (n months)", "unknown" or nothing.
- The decision printed under the layer's row on the farm sheet and the map page, in es and en.

**Non-Goals:**
- Any change to `layerResult`, `classifyFarmInCategory`, chips or thresholds (EUDR-5).
- `layerPeriod` and its "no informado" text (EUDR-2).
- Stage 2 screens, Excel and GeoJSON exports.
- `docs/` (the `documenter` stage decides).

## Decisions

### D1. A pure helper in `apps/web/src/utils/productionCoverage.ts`

```ts
import type { TFunction } from "i18next";
import type { LayerCategory } from "@/interfaces/LayerCategory";
import { shortFormatDateByLanguage } from "./dates";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** How a layer's coverage compares with a farm's production period. */
export type ProductionCoverage =
  | { kind: "incomplete"; months: number; coverageEnd: string; productionEnd: string }
  | { kind: "unknown" };

/** A day's month as a running count, read from the text (never through Date). */
const monthIndex = (day: string) =>
  Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7));

/**
 * null when the layer covers the production period, or when the comparison doesn't
 * apply (a non-temporal or unknown category).
 */
export const productionCoverage = (
  periodEnd: string | null,
  productionEnd: string,
  category: LayerCategory | null
): ProductionCoverage | null => {
  if (!category?.temporal) return null;
  if (periodEnd === null || !ISO_DAY.test(periodEnd)) return { kind: "unknown" };
  if (productionEnd <= periodEnd) return null;
  const months = monthIndex(productionEnd) - monthIndex(periodEnd);
  return { kind: "incomplete", months: Math.max(1, months), coverageEnd: periodEnd, productionEnd };
};

/** The line the report prints for a coverage result. */
export const productionCoverageText = (
  coverage: ProductionCoverage,
  t: TFunction,
  language: string
): string => …
```

- Days are compared as `yyyy-mm-dd` strings (lexical order is day order) and months are read from the
  text. Never `new Date(day)`: it reads UTC midnight, the day before west of UTC (the bug EUDR-3 fixed,
  `apps/web/src/utils/dates.ts:5-12`).
- `periodEnd` failing `ISO_DAY` is treated as unknown: defensive only, the API hides such layers.
- `productionCoverageText` formats the days with `shortFormatDateByLanguage` (`dates.ts:14-22`,
  `dd-MM-yyyy` es, `yyyy-MM-dd` en, as the production date already prints) and passes `count: months`
  for the plural.
- Alternative rejected: `date-fns` `differenceInMonths` counts whole months, so 2023-12-31 → 2025-06-15
  is 17, not the 18 the sub-issue's acceptance expects, and it needs `Date` objects.
- Alternative rejected: computing it inside `layerResult` (`utils/layerCategories.ts:37-61`), which the
  Excel and GeoJSON exports share; this stays report-only.

### D2. Gap rule: calendar months, at least 1

`months = monthIndex(productionEnd) - monthIndex(periodEnd)`, floored at 1 because any day after the
coverage is incomplete. 2023-12-31 → 2025-06-15 is 18; 2023-12-31 → 2024-01-01 is 1; 2023-12-15 →
2023-12-20 is 1.

### D3. Only temporal categories

A non-temporal category (protected areas, agricultural frontier) maps a state, not changes over a
period, so comparing it with a production date has no meaning. A layer with an unknown category is
already "Sin dato" (`layerCategories.ts:43-51`) and adds nothing.

### D4. Apart from the verdict

The line is information under the row. `layerResult`, `classifyFarmInCategory` and the
"x de n categorías sin observaciones" count are untouched. Alternative rejected: making an incomplete
layer "unknown" or "flagged", which would collide with EUDR-5's verdict rule (#197, open) and would
re-label a measured result as unmeasured.

### D5. Rendering

- `LayerResultRow` takes an optional `coverage: ProductionCoverage | null` and `language`. It becomes an
  outer `View` (`wrap={false}`, the `layerResultRow` border) holding the existing row, plus, when
  `coverage` is set, one `Text` below it, full width. The line goes **after** the chip in reading
  order, so the existing text assertions (`report.test.tsx:316`, `"2020–2023 SIN DATO"`) still hold.
- Styles in `styles.ts`: `coverageNote` (`fontSize: 9`, `marginTop: 3`) for both, with a darker
  amber colour (`#8A5300`) and `fontWeight: 500` for "incomplete", and the existing
  `smallLightText` look for "unknown". The report is outside `typeScale.test.ts` (CLAUDE.md).
- `FarmSheetPage` and `MapPage` compute
  `productionCoverage(layer.map.periodEnd, farm.productionPeriod.end, layer.category)` per layer and
  pass it.

### D6. Texts, in their own block

`reportGeneration.json`, new top-level block `productionCoverage` (es / en):

| Key | es | en |
|---|---|---|
| `incomplete_one` | `Cobertura incompleta: la capa cubre hasta el {{coverageEnd}}, {{count}} mes antes del fin de la producción ({{productionEnd}}).` | `Incomplete coverage: the layer covers up to {{coverageEnd}}, {{count}} month before production ended ({{productionEnd}}).` |
| `incomplete_other` | `… {{count}} meses antes …` | `… {{count}} months before …` |
| `unknown` | `Cobertura de la capa no informada por la fuente: no se puede comparar con la fecha de producción.` | `Layer coverage not reported by the source: it can't be compared with the production date.` |

### Data shape, API contract, cross-stack wiring

N/A: reads two fields the web already has (`MapData.periodEnd`, `FarmData.productionPeriod`); no
request, response or model changes.

### Signal tracing

The coverage line is a signal to the report's reader.
- Emitter: `productionCoverage` / `productionCoverageText`, rendered by `LayerResultRow`.
- Consumer: the human reading the PDF (operator, auditor), who knows the result doesn't reach the
  production date. No code consumes it (D4 keeps it out of the verdict).
- State change: N/A, it changes no class, count or gate on purpose (D4).
- External record: the PDF itself, on the farm sheet and the map page.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/utils/report/sections.tsx` | Hot file: EUDR-2, 5, 6, 7 edit it too; `LayerResultRow` is shared by the sheet and the map page, so a change meant for one shows in both. | #192 "Conflictos"; `sections.tsx:343-369`, `:604` |
| `apps/web/src/utils/report.test.tsx` | Regex assertions read the sheet as one string in print order (`2020–2023 SIN DATO`, `/SIN DATO/g` count of 7); a line placed before the chip, or containing "SIN DATO", breaks them. Every default fixture layer has `periodEnd: null`, so GFW/TMF rows now print the "unknown" line. | `report.test.tsx:316`, `:325`; `factories.ts:112` |
| `apps/web/src/utils/productionCoverage.ts` (new) | Reading a day with `new Date` shifts it a day west of UTC. | `dates.ts:5-12`, #211 |
| `apps/web/src/locales/{es,en}/reportGeneration.json` | Parity test fails on a key in one locale; other units add keys at the same time. | `src/locales/locales.test.ts`; #192 "Conflictos" |
| `apps/web/src/utils/report/styles.ts` | No known hazard: the report is excluded from the type-scale check. | CLAUDE.md "Web" |

## Risks / Trade-offs

- [Dev and prod shares have no `period_end` until EUDR-1's manual admin edit] → every temporal layer
  reads "no informada" there; the acceptance check in dev needs that edit first. Stated in the PR.
- [Rebase conflicts in `sections.tsx` with EUDR-2/5/6/7] → the change stays inside `LayerResultRow`,
  `FarmSheetPage`'s per-layer mapping and `MapPage`; whoever merges second rebases.
- [Longer sheets] → one 9 pt line per temporal layer; a sheet with many national layers may spill to a
  second page, which react-pdf already handles (`wrap={false}` per row).

## Migration Plan

None: web-only, deploys with the integration branch. Rollback is reverting the PR.

## Open Questions

None: the Gate 1 decisions listed in Context were approved on 2026-12-01.
