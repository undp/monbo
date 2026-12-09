## Context

- The stage 2 Excel is built by `buildLayerSheets(farmsData, results, maps, categories, t,
  language)` (`utils/resultsExport.ts:181`): each row is the template's cells then two cells per
  layer (`:197-203`); header row 2 is the template's headers then two per layer (`:210-216`).
- The GeoJSON exports use `generateGeoJsonFarmsDataWithLayerAnalysis(farmsData, results, maps,
  categories, t, language?)` (`utils/geojson.ts:116`), which merges the result properties into each
  feature (`:147`). It has three callers: the stage 2 download (`DownloadPageData.tsx:75`), the
  report's download modal (`DownloadFormatModal.tsx:137`) and the PDF sheet's link
  (`utils/report/sections.tsx:418`), which is then URL-encoded into
  `${DOWNLOAD_GEOJSON_URL}?content=…`, an API route (`apps/api/app/main.py:85`).
- The stage 2 download menu calls `buildLayerSheets` at `DownloadPageData.tsx:37`.

## Goals / Non-Goals

**Goals:**
- The comment in the Excel and both GeoJSON downloads, with no change to an export without
  comments.
- Never in the PDF link's URL.

**Non-Goals:**
- Stage 1 exports; reading comments from an upload.

## Decisions

### D1. An optional trailing argument, absent by default

Both builders take a last `comments: ResultComments = {}` (the GeoJSON one after `language`). With
the default, their output is byte-for-byte today's, which keeps every existing test and the
PDF sheet's link (which passes no comments) unchanged.

Alternative rejected: *a separate "with comments" export function.* It would duplicate the column
and property building and drift.

### D2. Excel: a trailing column only when needed

```ts
const withComments = farmsData.some(({ id }) => !!comments[id]);
```

Row 2 of the headers gets `...(withComments ? [t("common:layerResults:commentHeader")] : [])`
last; each row gets `...(withComments ? [comments[farm.id] ?? ""] : [])` last. Rows 1 and 3 stay as
they are (the template's "OBLIGATORIO" and example rows only span the template's columns).

### D3. GeoJSON: the property only on commented features

```ts
...(comments[farm.id] ? { [t("common:layerResults:commentHeader")]: comments[farm.id] } : {})
```

merged after the results in `properties`. TRACES accepts extra properties: the result properties
are already extra (`openspec/specs/results-export/spec.md`, "The GeoJSON export follows the TRACES
file format", lists only required ones).

### D4. Callers

`DownloadPageData` passes `resultComments` to both builders; `DownloadFormatModal` passes it to the
GeoJSON builder (only ticked farms are in `selectedFarms`, so others never appear). The PDF sheet's
call (`sections.tsx:418`) is left as is.

### D5. Texts

`common:layerResults.commentHeader`: "Comentario" / "Comment".

## Data shape

N/A beyond `ResultComments` from `add-result-comments`.

## API contract

N/A: no route or model change. The link to `GET /download-geojson` keeps today's content.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `utils/resultsExport.ts` | The Excel must stay uploadable: anything before or inside the template's columns breaks the reader | spec "Excel exports can be uploaded again"; test `resultsExport.test.ts:316` |
| `utils/resultsExport.ts` | Header rows are padded to 3 so the first farm starts on row 4 | `:207-217` |
| `utils/geojson.ts` | TRACES format: exact-case required properties, compact JSON, 25 MB warning (PR #216) | spec "The GeoJSON export follows the TRACES file format"; `geojson.test.ts:86` |
| `utils/geojson.ts` | Shared by the PDF link, which goes to the server in a URL | `sections.tsx:418-426`, `main.py:85` |
| `components/page/territorialAnalysis/DownloadPageData.tsx` | `useCallback` deps: a missing `resultComments` exports stale comments | `:58-68`, `:91-101` |
| `components/page/reportGeneration/DownloadFormatModal.tsx` | Same deps hazard | `:154-163` |
| `locales/*/common.json` | A key in one locale only fails `locales.test.ts` | `CLAUDE.md` Testing |

## Signal tracing

N/A: no pipeline signal.

## Risks / Trade-offs

- [A comment can hold personal data and now leaves Monbo in a file] → Only in files the user
  downloads on purpose; never in the server-bound link or in usage events.

## Open Questions

None.
