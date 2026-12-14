## Context

Last of five changes. It follows:

- `layer-texts-contract`: `MapData` has no `resolution`, `contentDate` or `publishDate`.
- `layer-label-from-period`: `layerLabel` composes "<alias> <years>", `coveragePeriod` has no
  content kind, and `resolutionText(pixelSize, language)` exists.
- `admin-layer-form-single-period`.

User decisions:

- 5: the same period in each farm sheet and the layer sheet; empty fields hidden instead of "N/D".
- 8: hide the empty rows of the layer sheet and the farm sheet's period line, and use "—" in the
  layers table. Keep "No informado" for the dataset version and release date, and "no informado
  por la fuente" for a temporal layer's period. Apply the same rule to the stage-2 "Detalles de las
  capas" modal.

Code as it is today:

- `report/sections.tsx`:
  - `LayerResultRow` (`:363-385`) prints `layerLabel(layer.map)` and, under it,
    `coveragePeriodText(..., "standalone") ?? t("common:na")` (`:380-382`);
  - the methodology's layers table (`:918-945`) prints `map.source ?? t("common:na")`, the period
    `?? t("common:na")` and `map.resolution ?? t("common:na")` (`:938-940`), with `layerWidths` at
    `:826`;
  - `SCOPE_ATTRIBUTES` (`:953-963`) includes `resolution` and `contentDate`;
  - the scope page (`:966-1093`) prints `t("common:na")` for empty references (`:1044`), period
    (`:1049`), other attributes (`:1060`) and considerations (`:1086`), and
    `traceability:notReported` for the dataset fields (`:1050-1057`); the first and last rows get
    border styles by index (`:1003-1008`).
- `MapsDetailsModal.tsx`:
  - attributes at `:38-47`, including `resolution`, `contentDate` and `publishDate`;
  - `t("common:na")` for empty values (`:174`, `:202`, `:205`);
  - `useTranslation(["territorialAnalysis"])` (`:30`).
- Shared helpers: `formatReportDate(date, language)` (`src/utils/dates.ts:16`); the keys
  `territorialAnalysis:mapsInfoModal.*` (es/en `:55-64`), `common:coveragePeriod:title` and
  `reportGeneration:traceability:{datasetVersion,datasetReleaseDate,notReported}`.
- Tests:
  - `report.test.tsx`: fixtures `runap`/`upra` with `contentDate` (`:85-102`); the period test
    (`:1049-1081`, which expects "Global Forest Watch \(GFW\) 2021–2023"); the dataset tests
    (`:1481-1538`, which use `publishDate`);
  - `reportAcceptance.test.tsx`: aliases "GFW 2020-2023", "TMF 2020-2023" and "IDEAM 2020-2023"
    (`:61-63`), and expectations at `:265-280`.

## Goals / Non-Goals

**Goals:**

- One rule, in one helper, for which layer fields are shown in the report's layer page and the
  modal.
- No "N/D" for a layer field.
- The farm sheet's label and period read the same years.

**Non-Goals:** farm-level "N/D" (area, producer, crop type); the report's layout beyond removing
rows.

## Decisions

### 1. `src/utils/layerDetails.ts`

```ts
export type LayerDetailKey =
  | "coverage" | "source" | "resolution" | "coveragePeriod"
  | "updateFrequency" | "datasetVersion" | "datasetReleaseDate";

export interface LayerDetail { key: LayerDetailKey; label: string; value: string }

/**
 * A layer's details for the report's scope page and the details modal, in order. An unknown
 * coverage, source, resolution, period or update frequency is left out (never "N/D"); the
 * dataset version and release date say the source doesn't report them.
 */
export const layerDetails = (
  map: Pick<MapData, "coverage" | "source" | "pixelSize" | "periodStart" | "periodEnd" | "baseline" | "comparedAgainst" | "updateFrequency" | "datasetVersion" | "datasetReleaseDate">,
  t: TFunction,
  language: string
): LayerDetail[] =>
  [ /* the seven, in order, with value string | null */ ]
    .filter((detail): detail is LayerDetail => detail.value !== null);
```

The `.filter(...)` line is exact. Labels:

- coverage, source, resolution and updateFrequency: `t("territorialAnalysis:mapsInfoModal:<key>")`;
- coveragePeriod: `t("common:coveragePeriod:title")`;
- the dataset fields: `t("reportGeneration:traceability:<key>")`.

Values:

- a text is `value?.trim() || null`;
- resolution is `resolutionText(map.pixelSize, language)`;
- period is `coveragePeriodText(coveragePeriod(map), t, "cell")`;
- version is `value: map.datasetVersion ?? t("reportGeneration:traceability:notReported"),` (exact);
- release date is `formatReportDate(...)` or the same `notReported`.

**Rejected:** two copies of the rule (one in the PDF, one in the modal). The review found exactly
that kind of drift.

### 2. PDF

- `LayerResultRow`: `const period = coveragePeriodText(coveragePeriod(layer.map), t, "standalone");`
  and `{period && <Text style={styles.smallLightText}>{period}</Text>}` (exact).
- Layers table: `const MISSING = "—";` at module level. The cells are `map.source ?? MISSING`
  (exact), `coveragePeriodText(coveragePeriod(map), t, "cell") ?? MISSING` and
  `resolutionText(map.pixelSize, language) ?? MISSING`. The resolution header stays
  `territorialAnalysis:mapsInfoModal:resolution`.
- Scope page: `SCOPE_ATTRIBUTES` goes. The rows are `layerDetails(map, t, language)` plus, when
  `map.references.length > 0 &&` (exact substring), a references row (the existing
  `referenceLines` and links). First/last border styles are by index over the rows actually shown.
  The considerations block renders only under `{map.considerations && (` (exact substring), with
  its title; with no considerations, nothing is printed. Keep the presence anchor that stops the
  title from ending a page alone (`:1066-1073`).

### 3. Modal

`useTranslation(["territorialAnalysis", "common", "reportGeneration"])`; `language` is
`i18n.language`. The rows are `layerDetails(selectedMap, t, i18n.language)` rendered by
`DetailItem`, then the references under `{selectedMap.references.length > 0 && (` (exact) and the
considerations under `{selectedMap.considerations && (`. Remove `common:na`. In both
`territorialAnalysis.json` delete `mapsInfoModal.contentDate` and `mapsInfoModal.publishDate`.
`DetailItem`'s comment that names "Fecha del contenido" is updated.

### 4. Tests that pin texts

`reportAcceptance.test.tsx` changes its fixtures' aliases to "GFW", "TMF" and "IDEAM". Its
expectations become "Global Forest Watch (GFW 2021–2023) 2021–2023", "Tropical Moist Forest (TMF
2021–2023) 2021–2023" and "(IDEAM) Período de cobertura: no informado por la fuente". The cases'
meaning (which layer covers what, which farm requires verification) is unchanged. No `generate`
run is needed and `regressionResults.json` doesn't change.

### 5. Sample reports

The two sample PDFs show layer pages with the old aliases, resolution and N/D rows, so the
orchestrator regenerates them in a browser (task group 4). The local API serves the Git-tracked
flat layout, already clean after `layer-texts-migration`.

## Data shape / API contract

N/A: no contract change here.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `src/utils/report/sections.tsx` | react-pdf page breaks: the layers table must stay whole on one page with its heading, and a considerations title never ends a page alone; removing rows must keep `wrap={false}` blocks and the presence anchor | `report.test.tsx:995-1034`; `:1066-1086`; #231, #280 |
| `src/utils/report/sections.tsx` | References print exactly as the URL, in lines react-pdf never breaks | `report.test.tsx:1135-1210`; `referenceLines` |
| `src/utils/layerDetails.ts` | `traceability:notReported` is feminine ("No informada"): it reads after "Fecha de publicación del dataset", as today | `reportGeneration.json` es `traceability` |
| `src/components/page/territorialAnalysis/MapsDetailsModal.tsx` | Its chips follow the UI language without a click; rows must read the refreshed layer | `MapsDetailsModal.test.tsx:35-55`; spec "Analysed layer texts follow the UI language" |
| `src/locales/{es,en}/territorialAnalysis.json` | Parity; `mapsInfoModal.resolution`/`source`/`coverage` are reused by the PDF | `locales.test.ts`; `sections.tsx:925-927`, `:1018` |
| `src/utils/reportAcceptance.test.tsx` | EUDR acceptance: update texts only, never a case's meaning; `test_acceptance.py` compares `regressionResults.json`, which must not change | CLAUDE.md "EUDR acceptance" |
| `public/files/examples/{es,en}/*.pdf` | Must be generated without the satellite background and with a public GeoJSON link | `public/files/examples/README.md:16-40` |

## Risks / Trade-offs

- [A layer page with few fields looks short] → intended: it shows only what is known.
- [The farm sheet repeats the years ("GFW 2021–2023" above "2021–2023")] → accepted. The line under
  the label also carries "no informado por la fuente" and the coverage-gap note, and both now agree
  (PDF4).

## Signal tracing

N/A: no signal is introduced.
