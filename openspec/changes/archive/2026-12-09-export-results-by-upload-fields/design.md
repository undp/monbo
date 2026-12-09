## Context

CAMPOS-8 of the orchestration undp/monbo#236 (sub-issue #244). The country's upload fields
(`UploadField[]`, `apps/web/src/interfaces/UploadField.ts:8-11`) reach the web through
`DataContext.uploadFields` (`apps/web/src/context/DataContext.tsx:417`), which is null until they
arrive and after a failed `GET /fields` (`:418`), and through `useUploadFields()`
(`apps/web/src/hooks/useUploadFields.ts:10-23`).

Today:

- **Excel.** `farmToTemplateRow` writes the 19 fixed `TEMPLATE_COLUMNS`
  (`apps/web/src/utils/resultsExport.ts:57-87`, `apps/web/src/utils/excel.ts:530-550`), and
  `exportTemplateRows` writes their fixed headers, marks and examples from i18n
  (`resultsExport.ts:93-105`). Both builders put their own columns after them
  (`resultsExport.ts:107-179`, `:187-230`); the overlap merge column is computed as
  `TEMPLATE_COLUMNS.length + 1` (`:121`).
- **The country's template** is built by `templateColumns(fields, variant, t, language)`
  (`apps/web/src/utils/uploadTemplate.ts:58-118`): one `TemplateColumnSpec` (`:12-20`) per
  column of each enabled field, in the country's order, with the country's label for
  single-column fields and custom fields (`:76-88`, `:93-106`), the fixed i18n header for the
  multi-column ones (`:109-116`), and `key` = the `TemplateColumn` for core and builtin columns,
  the field's key for a custom one (`:13`).
- **The reader** maps headers with `headerMatcher(fields)` (`apps/web/src/utils/templateHeaders.ts:45-79`):
  the fixed es/en names always, the region and association labels, and a custom field's key and
  labels. It reads custom values with `readCustomValue` (`apps/web/src/utils/excel.ts:906-945`):
  a number cell as a number, a date through `readProductionDay`, and reports a required custom or
  builtin column that is missing (`excel.ts:1072-1080`).
- **GeoJSON.** `getRowCommonDataAsObject` (`apps/web/src/utils/download.ts:19-46`) writes the
  TRACES properties, the core properties, and `region` and `association` always. Every GeoJSON
  export goes through `generateGeoJsonFeature` (`apps/web/src/utils/geojson.ts:77-85`):
  `generateGeoJsonFarmsDataWithPolygonsValidation` (`:87-109`) and
  `generateGeoJsonFarmsDataWithLayerAnalysis` (`:116-152`), called by the stage 1 and stage 2
  download buttons, the report's GeoJSON download
  (`apps/web/src/components/page/reportGeneration/DownloadFormatModal.tsx:133-146`) and the
  report's per-farm link (`apps/web/src/utils/report/sections.tsx:465-473`).
- **The report's field plan.** `reportFieldPlan(fields, language)`
  (`apps/web/src/utils/report/farmFields.ts:58-78`) already answers "which configurable fields
  are in the report": `region` and `association` with `enabled && inReport` (a missing builtin
  counts as in, `:45-47`), and the enabled custom fields in the report, in order (`:73-76`);
  with null fields, region and association in and no custom field (`:62-68`).
- The API returns a number custom value as a float and a date as its ISO day
  (`apps/api/app/modules/farms/fields.py:98-126`), so `FarmData.attributes` holds numbers and
  `YYYY-MM-DD` strings.

## Goals / Non-Goals

**Goals:**

- The Excel exports write the country's generated template columns (every enabled field, D8),
  including custom values, and upload again with the same farms and attributes.
- The GeoJSON exports write the configurable fields that are in the report (D8), with the
  custom fields under their key, without touching the TRACES and core properties (D14).
- Default configuration and missing fields: both exports identical to today.

**Non-Goals:**

- The PDF content (CAMPOS-7), the farm details (CAMPOS-6), the geo reader and manual form
  (CAMPOS-5), the API and its contract.
- Result comments (#249, only on `dev`): not added, not moved.
- Documents in the GeoJSON.

## Decisions

### 1. The Excel export reuses `templateColumns(fields, "coordinates", …)`

A new `exportColumns(fields, t, language)` in `resultsExport.ts` returns `TemplateColumnSpec[]`:

```ts
fields ? templateColumns(fields, "coordinates", t, lang) : FIXED_COLUMNS
```

where `lang` is `language === "en" ? "en" : "es"` and the fixed path maps `TEMPLATE_COLUMNS` to
specs with today's i18n header and example and `mandatoryCoreColumns("coordinates")` — exactly
what `exportTemplateRows` writes today. `exportTemplateRows(columns, t, language)` writes the 3
rows from the specs (mark, `header`, `example`), and `farmToTemplateRow(farm, columns)` writes one
cell per spec: today's value record for a `TemplateColumn` key, and
`farm.attributes[column.key] ?? ""` otherwise. The two builders take `fields` as their last
parameter (`readonly UploadField[] | null`) and size their own columns and the overlap merge from
`columns.length`.

- *Why reuse:* "the same columns as the country's generated template" is then true by
  construction, the headers are the ones `headerMatcher` reads, and D16's guarantee
  (the template follows the saved config) extends to the exports.
- *Key ambiguity:* a custom key matches `^[a-z][a-z0-9_]{0,9}$` and can't be `id`, `area`,
  `region` or another core/builtin id (`apps/api/app/modules/layers/fields.py:36-50`); every other
  `TemplateColumn` has an upper-case letter or more than 10 characters, so "is it a
  `TemplateColumn`" decides the kind without ambiguity.
- *Alternative rejected:* a second column list in the export, kept in sync with the template by
  a test. Duplicates the rule the template already owns.
- *Alternative rejected:* adding a `kind` to `TemplateColumnSpec`. Touches CAMPOS-4's type for no
  behaviour the key check doesn't already give.

### 2. The GeoJSON reuses `reportFieldPlan`

`getRowCommonDataAsObject(farm, fields = null)` builds `reportFieldPlan(fields, …)` and writes
`region` / `association` only when `plan.<field>.inReport`, then one property per
`plan.custom` field, `[field.id]: farm.attributes[field.id] ?? ""`. The TRACES and core properties
stay where and as they are. `generateGeoJsonFeature(farm, fields = null)` passes it on, and the
two generators take `fields` (stage 1: last parameter; stage 2: after `language`, before any later
addition). The export-only properties (`status`, the layer results) are spread after the farm's,
so they win over a custom field of the same name, as today's spread order already does
(`geojson.ts:98-104`, `:147`).

- *Why `reportFieldPlan`:* D8 says "in report" rules the report and the GeoJSON alike; one rule,
  one function. Its null branch is today's GeoJSON (region and association in, no custom), so the
  fallback needs no code of its own. Its `language` only picks labels, which the GeoJSON doesn't
  use.
- *`""` for a missing value:* consistent with `region` and `association` today
  (`download.ts:39-41`), so every feature has the same property set; the geo reader reads `""`
  as empty.
- *Documents stay out:* today's GeoJSON has none (`download.ts:42-44`), the geo reader has no
  documents attribute (`apps/web/src/utils/excel.ts:554-565`), and adding them would break "the
  default configuration is identical".
- *Layer images untouched:* `layerImages.ts` sends `generateGeoJsonFeature(farm)` to the API
  (`apps/web/src/utils/layerImages.ts:123`, `:176`). Its call keeps no `fields`, so image
  requests don't change and custom values don't reach the image endpoint.

### 3. Wiring

The stage 1 and stage 2 `DownloadPageData` and `DownloadFormatModal` read `useUploadFields().fields`
and pass it to both exports (and their `useCallback` dependencies). `FarmSheetPage` already has
`uploadFields` (`sections.tsx:438-452`) and passes it to the per-farm link's generator.

### Data shape / API contract / cross-stack wiring

- Data shape: N/A — `FarmData.attributes` already exists (CAMPOS-2); nothing new is stored.
- API contract: N/A — no route, model, `openapi.json` or `schema.d.ts` change.
- Cross-stack: N/A — web only. `NEXT_PUBLIC_*`: none. i18n: no new key (headers come from the
  field labels and the existing `uploadTemplate` keys).

### Signal tracing

N/A — the change introduces no marker, state or verdict that one stage emits for another.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/utils/resultsExport.ts` | The overlap merge and the export-only columns assume 19 template columns; with a different column count the percentage lands under the wrong header. `#249` on `dev` also edits `buildLayerSheets` (comment column after the layer columns): the integration PR must keep the comment column after the template's columns. | `resultsExport.ts:121`; `git show 8a40c4d7 -- apps/web/src/utils/resultsExport.ts` |
| `apps/web/src/utils/download.ts` | The TRACES property names and case, `Area`'s rule and `ProductionPlace` are pinned by the spec and tests; any reorder must keep them. | `openspec/specs/results-export/spec.md:142-165`; `utils/geojson.test.ts:62-101` |
| `apps/web/src/utils/geojson.ts` | `#249` on `dev` adds a `comments` parameter to `generateGeoJsonFarmsDataWithLayerAnalysis`; the per-farm link must never carry comments (guard test on `dev`). Adding `fields` here conflicts at integration. | `git show 8a40c4d7 -- apps/web/src/utils/geojson.ts` |
| `apps/web/src/utils/report/sections.tsx` | The per-farm link is the GeoJSON URL-encoded into the PDF (`sections.tsx:473`): custom values lengthen it. `reportAcceptance.test.tsx` pins the PDF of the 10 EUDR farms with the default fields: must stay green without regenerating. | `sections.tsx:465-473`; `CLAUDE.md` § Testing |
| `apps/web/src/components/page/polygonsValidation/DownloadPageData.tsx` | `useCallback` dependencies: a missing `fields` dependency exports a stale configuration. | `DownloadPageData.tsx:53-62`, `:80-87` |
| `apps/web/src/components/page/territorialAnalysis/DownloadPageData.tsx` | Same as above. | `DownloadPageData.tsx:58-68`, `:91-101` |
| `apps/web/src/components/page/reportGeneration/DownloadFormatModal.tsx` | Same as above; `#249` adds `resultComments` to this callback on `dev` (integration conflict). | `DownloadFormatModal.tsx:133-161` |
| Test files (`utils/resultsExport.test.ts`, `utils/geojson.test.ts`, `utils/reportFields.test.tsx`, component tests) | No known hazard. | — |

## Risks / Trade-offs

- [A required field kept out of the report is not in the GeoJSON, so that GeoJSON can't be
  uploaded again by method 2 without it] → D8 rules the GeoJSON by "in report"; the Excel is the
  round-trip format and always carries every enabled field. Stated in the spec and asked at
  Puerta 1.
- [Integration conflict with `#249` (result comments) in `resultsExport.ts`, `geojson.ts` and the
  three download components] → `fields` goes before any `comments` parameter in the
  layer-analysis generators and as the last parameter of the Excel builders; the PR body names the
  conflict so the integration PR resolves it keeping the comment column/property after the
  template's columns and never in the per-farm link.
- [A custom key equal to an export-only property (`status`) is overwritten in the stage 1
  GeoJSON] → export properties win, as stated in the spec; rare and visible.
- [The per-farm link's URL grows with each custom value] → values are capped by the API
  (`VALUE_MAX_LENGTH`, `TEXT_MAX_LENGTH`) and at most 10 custom fields exist (`CUSTOM_FIELDS_MAX`,
  `apps/api/app/modules/layers/fields.py:51`).

## Migration Plan

None: web only, no stored data. With no `fields.json` the exports are identical to today's.
