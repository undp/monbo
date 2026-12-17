## Context

Unit EUDR-2 of the EUDR report orchestration (undp/monbo#192, sub-issue #194). EUDR-1 (#210) added
`periodStart`, `periodEnd`, `datasetVersion` and `datasetReleaseDate` to `GET /maps`
(`apps/api/app/models/maps.py:32-55`), always present and `null` when unknown. The Git index fills the
period of GFW and TMF (`2021-01-01` to `2023-12-31`) and leaves the national layers `null`
(`apps/api/app/maps/index.json:10-11,27-28`; national layers at `:42-43,57-58,75-76,90-91`). EUDR-1's design records the decision this change
applies: a layer without period dates is labelled "Período de cobertura: no informado por la fuente",
never falling back to the years (`openspec/changes/archive/2026-11-30-layer-coverage-contract/design.md:20-22`).

Where a layer's period is shown today, always from `baseline` / `comparedAgainst`:

| Place | Code | Today |
|---|---|---|
| Report, farm sheet row (under the layer name) | `apps/web/src/utils/report/sections.tsx:89-92`, used at `:355` | "2020–2023", else `contentDate`, else "N/D" |
| Report, methodology layers table, period column | `sections.tsx:806` (same helper) | same |
| Report, layer scope page | `sections.tsx:819-827` (`SCOPE_ATTRIBUTES`) | no period row; `contentDate` row |
| Stage 2 picker, layer card | `components/page/territorialAnalysis/LayerCategoryPicker.tsx:192-195` | "2020 → 2023", else nothing |
| Map legend | `components/page/territorialAnalysis/MapView.tsx:272-279`, key `territorialAnalysis:mapFooter` (`locales/es/territorialAnalysis.json:3`) | "Línea base de 2020 comparada con datos de 2023" |
| Methodology page, layers table | `utils/layerCatalog.ts:44-52` (`layerPeriod`), used only by `components/page/documentation/LayerTable.tsx:4,30` | "2020 → 2023" with `contentDate` below |

`MapView` reads the selected layer through `useSelectedMap` (`hooks/useSelectedMapName.tsx:5-26`), which
returns only `id`, `name`, `alias`, `baseline`, `comparedAgainst` and `version`.

## Goals / Non-Goals

**Goals:**
- One rule, one helper, for a layer's coverage period in the report and in every public screen.
- No year is ever invented: unknown coverage reads "no informado por la fuente".

**Non-Goals:** see `proposal.md` (admin list, details modal, aliases, EUDR-4 and EUDR-7 content).

## Decisions

### D1. One pure helper in `utils/layerCatalog.ts`

`layerCatalog.ts` already holds the catalog's period helper and is imported by both the screens and
nothing in the report; the report's own copy in `sections.tsx:89-92` is deleted and the report imports
the shared one. Shape (the `coder` writes it like this; the mutants in `tasks.md` target these lines):

```ts
export type CoveragePeriod =
  | { kind: "range"; start: string; end: string }
  | { kind: "from"; start: string }
  | { kind: "until"; end: string }
  | { kind: "unreported" }
  | { kind: "content"; text: string }
  | { kind: "none" };

const yearOf = (date: string | null): string | null =>
  date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date.slice(0, 4) : null;

export const coveragePeriod = (
  map: Pick<MapData, "periodStart" | "periodEnd" | "baseline" | "comparedAgainst" | "contentDate">
): CoveragePeriod => {
  const start = yearOf(map.periodStart);
  const end = yearOf(map.periodEnd);
  if (start && end) return { kind: "range", start, end };
  if (start) return { kind: "from", start };
  if (end) return { kind: "until", end };
  if (map.baseline !== null || map.comparedAgainst !== null) return { kind: "unreported" };
  return map.contentDate ? { kind: "content", text: map.contentDate } : { kind: "none" };
};

export type CoveragePeriodForm = "cell" | "standalone" | "labelled";

export const coveragePeriodText = (
  period: CoveragePeriod,
  t: TFunction,
  form: CoveragePeriodForm
): string | null => { /* see D2 */ };
```

- Years only, from the ISO date's first four characters: the API already rejects a stored date that
  is not a real ISO date (EUDR-1 hides that layer), so `yearOf` is a guard, not a parser. A value that
  doesn't match reads as unknown, never as a guessed year.
- "Temporal" is read from the layer's years, not from its category: the API hides a layer whose years
  don't fit its category's `temporal` (`years_mismatch`, `apps/web/src/api/schema.d.ts:772`), so a
  public layer has years exactly when its category is temporal. No category lookup is needed in the
  report or the legend.
- The existing `layerPeriod` (`layerCatalog.ts:44-52`) is replaced: `LayerTable` calls
  `coveragePeriodText(coveragePeriod(map), t, "cell")` for the main text and keeps `contentDate` as the
  detail below it only when the main text is not the `contentDate` itself.

Alternative rejected: keep `baseline–comparedAgainst` as a fallback when the dates are null. Rejected
by the EUDR-1 decision and because "2020–2023" is exactly the label this unit exists to remove.

### D2. Three text forms

| Form | Known period | Unknown (temporal) | Non-temporal | Used by |
|---|---|---|---|---|
| `cell` | "2021–2023" | "No informado por la fuente" | `contentDate` or `null` | report layers table, scope-page row, methodology page table |
| `standalone` | "2021–2023" | "Período de cobertura: no informado por la fuente" | same | report farm-sheet row, picker card |
| `labelled` | "Período de cobertura: 2021–2023" | "Período de cobertura: no informado por la fuente" | same | map legend |

`range` with `start === end` reads one year ("2021"). `from` / `until` read "Desde 2021" / "Hasta 2023".
The `cell` form drops the prefix because the column or row already says "Período". Callers render
nothing for `null` except where a missing value already prints "N/D" (`common:na`) or "—" today.

### D3. i18n: a `coveragePeriod` block in `common.json`

The text is shared by the report, the stage 2 and 3 screens and the methodology page, so it lives in
`locales/{es,en}/common.json` under its own `coveragePeriod` block, and no key is added to
`reportGeneration.json` (the hot file of #192's parallel units stays untouched):

| Key | es | en |
|---|---|---|
| `title` | Período de cobertura | Coverage period |
| `range` | {{start}}–{{end}} | {{start}}–{{end}} |
| `from` | Desde {{start}} | From {{start}} |
| `until` | Hasta {{end}} | Until {{end}} |
| `unreported` | No informado por la fuente | Not reported by the source |
| `labelled` | Período de cobertura: {{period}} | Coverage period: {{period}} |
| `unreportedLabelled` | Período de cobertura: no informado por la fuente | Coverage period: not reported by the source |

`territorialAnalysis:mapFooter` is removed from both locales (its only use is `MapView.tsx:274`).

### D4. Report placement

- Farm sheet row (`sections.tsx:355`): `standalone`.
- Methodology layers table (`sections.tsx:806`): `cell`, "N/D" when `null`.
- Scope page: a `coveragePeriod` entry is added to `SCOPE_ATTRIBUTES` right after `"resolution"`,
  labelled `common:coveragePeriod.title` instead of a `territorialAnalysis:mapsInfoModal:*` key, value
  in the `cell` form, "N/D" when `null`. `contentDate` keeps its own row.

### D5. Legend

`useSelectedMap` also returns `periodStart`, `periodEnd` and `contentDate`. `MapView` keeps its
condition (a line only when the layer has years) and prints
`coveragePeriodText(coveragePeriod(selected), t, "labelled")`.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/utils/report/sections.tsx` | Hot file: EUDR-5, 6 and 7 also edit it; a wide reformat would turn their rebases into conflicts. Keep the diff to the helper call sites and `SCOPE_ATTRIBUTES`. | #192 "Conflictos en sections.tsx" (EUDR-2 merges before EUDR-5) |
| `apps/web/src/utils/report.test.tsx` | Pins the old label: "Tropical Moist Forest (TMF) 2020–2023 SIN DATO". It must change, not be deleted. | `report.test.tsx:316` |
| `apps/web/src/utils/layerCatalog.ts` | `layerPeriod` is consumed by `LayerTable` only; removing it without updating that caller breaks `tsc`. | `LayerTable.tsx:4,30` |
| `apps/web/src/components/page/documentation/LayerTable.tsx` | Cards and table share one DOM; the detail line must not duplicate the main text for a non-temporal layer. | `LayerTable.tsx:28-31`, `MethodologyDocument.test.tsx:290-294,330-340` |
| `apps/web/src/components/page/territorialAnalysis/LayerCategoryPicker.tsx` | None known beyond the period line. | `LayerCategoryPicker.tsx:192-195` |
| `apps/web/src/components/page/territorialAnalysis/MapView.tsx` | The legend folds; the period line is inside the folded body and must stay there. | `MapView.tsx:270-279`, spec "The legend folds…" |
| `apps/web/src/hooks/useSelectedMapName.tsx` | Its test uses `toMatchObject`, so new fields don't break it; `DataContext` compares `baseline` / `comparedAgainst` for cache invalidation and is not touched. | `useSelectedMapName.test.tsx:23`, `DataContext.tsx:475-476` |
| `apps/web/src/locales/{es,en}/{common,territorialAnalysis}.json` | Parity test fails on a key in one locale only. | `src/locales/locales.test.ts`, CLAUDE.md Testing |

## Data shape / API contract / cross-stack wiring

N/A: the change reads fields `GET /maps` already serves; no contract, route or environment change.

## Signal tracing

N/A: the change introduces no signal between stages; it changes display text only.

## Risks / Trade-offs

- [Dev shows "no informado" for GFW and TMF until EUDR-1's manual step fills their period on the dev
  share] → stated in the PR's manual steps; the label is the honest one meanwhile.
- [A non-temporal layer now shows its `contentDate` on the picker card, where it showed nothing] →
  accepted: one rule everywhere; the card already shows the source and resolution.
- [The prefix "Período de cobertura:" appears only for unknown periods in the farm sheet] → the
  standalone known value "2021–2023" under the layer name reads as before; the prefix explains the
  unknown case, which otherwise reads as a free sentence.

## Migration Plan

Web-only; ships with the next deploy. Rollback is a revert.
