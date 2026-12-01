## Context

TRACES validates the GeoJSON the operator attaches to a DDS against its GeoJSON File Description
(updated 2026-08-17). The rules this change acts on, read from that page:

- Optional properties `ProducerName`, `ProducerCountry`, `ProductionPlace` ("used to describe the
  production place name") and `Area` (hectares, a JSON number). A misspelled name is error 9
  (`productionplace` instead of `ProductionPlace`). Other properties are ignored.
- "The information system will truncate coordinate points to 6 decimal places before storing."
  Error 7: duplicate coordinates after that rounding.
- Error 4: rings must be closed. Error 16: 25 MB per DDS, all GeoJSON files included.
- A point without `Area` gets 4 ha.

Current state:

- `getRowCommonDataAsObject` (`apps/web/src/utils/download.ts:35-61`) writes `id`, `ProducerName`,
  `ProducerCountry`, `Area` (omitted for an assumed point, `download.ts:23-28`, from EUDR-10 #206)
  and Monbo's own properties, including `coordinates`, the geometry again as text
  (`download.ts:54`, built by `getCoordinates`, `download.ts:3-17`). No `ProductionPlace`.
- `getFarmGeoJsonGeometry` (`apps/web/src/utils/geojson.ts:24-36`) writes `[lng, lat]` at full
  precision (`geojson.ts:14`). `generateGeoJsonFeature` (`geojson.ts:38-46`) is shared by the two
  file exports (`geojson.ts:48-69`, `geojson.ts:76-111`) and by the layer images
  (`apps/web/src/utils/layerImages.ts:123` and `:176`, sent to the API as `farmGeoJson`).
- The Excel export takes its coordinates from `getFarmGeoJsonGeometry`
  (`apps/web/src/utils/resultsExport.ts:43`).
- `useGeoJsonDownload` (`apps/web/src/hooks/useGeoJsonDownload.tsx:25-41`) serialises with
  2-space indentation (`:28`) and saves with `file-saver`. Its callers: stage 1
  (`components/page/polygonsValidation/DownloadPageData.tsx:68`), stage 2
  (`components/page/territorialAnalysis/DownloadPageData.tsx:75`) and the report modal
  (`components/page/reportGeneration/DownloadFormatModal.tsx:137`). The PDF report links a
  per-farm GeoJSON built by `generateGeoJsonFarmsDataWithLayerAnalysis`
  (`apps/web/src/utils/report/sections.tsx:401-409`), served by `GET /download-geojson`
  (`apps/api/app/main.py:85`).
- A farm always has an ID: the API keeps the file's IDs and assigns sequential or random ones
  otherwise (`apps/api/app/modules/farms/validations.py:67-104`). `region` is optional
  (`apps/web/src/api/schema.d.ts`, `FarmData.region: string | null`).

## Goals / Non-Goals

**Goals:** the four TRACES properties with their exact names; no coordinate with more than 6
decimals and no duplicate vertex after rounding, with closed rings; a smaller file; a visible
warning past 25 MB.

**Non-Goals:** see the proposal. In particular, the image geometry and the Excel coordinates stay
at full precision, and other TRACES errors (self-intersection, holes) remain module 1's job.

## Decisions

1. **`ProductionPlace` is the farm's ID.** It is always present, unique in the file, and the ID
   the report and the Excel show, so an auditor can match each DDS geometry to its Monbo result.
   Rejected: `region` (optional, often empty, and repeated across farms, so it names an area, not
   a production place); `"<id> · <region>"` (a format TRACES does not define, and harder to match
   back). Confirmed by the user on 2026-12-01.
2. **Round, don't truncate.** `Math.round(x * 10 ** 6) / 10 ** 6`. Rounding moves a vertex at
   most 0.055 m instead of 0.11 m, and `Math.trunc(x * 1e6)` misbehaves on binary fractions
   (`0.29 * 1e6 = 289999.99999999994`). A rounded value has at most 6 decimals, so TRACES'
   truncation leaves it unchanged and stores exactly what Monbo wrote.
3. **Drop consecutive duplicates after rounding, then make sure the ring is closed.** For every
   ring: round each position, keep a position only if it differs from the previous kept one, and
   append the first position if the last kept one differs from it. The first and last original
   positions are equal, so they round equal and closure is kept in the normal case; the append
   is a guard.
4. **Apply the TRACES geometry only in the two file builders.** A new `toTracesGeometry` in
   `geojson.ts` is applied by `generateGeoJsonFarmsDataWithPolygonsValidation` and
   `generateGeoJsonFarmsDataWithLayerAnalysis` to each feature. `generateGeoJsonFeature` and
   `getFarmGeoJsonGeometry` stay at full precision, so the images and the Excel are unchanged.
   Rejected: rounding inside `generateGeoJsonFeature` (would change the image request body for no
   gain).
5. **Smaller file.** `JSON.stringify(data)` without indentation, and no `coordinates` property
   (TRACES ignores it; the import reads the geometry, `apps/web/src/utils/geoFile.test.ts:62-96`
   round-trips without it). `getCoordinates` becomes unused and is removed. Confirmed by the user on 2026-12-01.
6. **Size warning after saving, in `useGeoJsonDownload`.** `TRACES_MAX_FILE_BYTES = 25_000_000`
   (TRACES writes "25 Mb"; the decimal reading warns earlier than 25 MiB, the safe side). When
   `blob.size` exceeds it, `openSnackbar({ type: "warning", message })` with the size in MB at
   one decimal; the file is saved anyway (the user may split the farms across several DDS).
   One place covers the three downloads. New key `common:snackbarAlerts:geoJsonOverTracesLimit`
   in `es` and `en`.

## Data shape / API contract / cross-stack wiring

- Data shape: a GeoJSON export feature gains `ProductionPlace: string` and loses `coordinates`.
  No server data.
- API contract: N/A, no route or model changes (the image endpoint still receives
  `generateGeoJsonFeature`, whose properties gain `ProductionPlace` and lose `coordinates`; the
  API reads only the geometry from it).
- Cross-stack wiring: N/A, web only.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/utils/download.ts` | Breaking the `Area` rule (number in ha; absent for an assumed point or `-1`) that #187 and #206 set. | `download.ts:19-28`, `geojson.test.ts:85-111`, spec `results-export` "writes each farm's area" |
| `apps/web/src/utils/download.ts` | Renaming an exported property breaks re-upload of Monbo's own GeoJSON. | `apps/web/src/utils/excel.ts:672-677`, `geoFile.test.ts:62-96` |
| `apps/web/src/utils/geojson.ts` | Rounding in the shared `generateGeoJsonFeature` would change the image body (`layerImages.ts:123`, `:176`). | Decision 4 |
| `apps/web/src/utils/geojson.ts` | A ring that collapses below 4 positions (a polygon under ~0.1 m across) stays degenerate. Module 1 already rejects such geometries; documented, not handled. | TRACES "Definitions": a polygon has at least 4 positions |
| `apps/web/src/hooks/useGeoJsonDownload.tsx` | No known hazard. Its callers' tests mock the hook (`DownloadFormatModal.test.tsx:16`, `territorialAnalysis/DownloadPageData.test.tsx:20`), so it needs its own test. | — |
| `apps/web/src/locales/{es,en}/common.json` | A key in only one locale fails `locales.test.ts`. | `CLAUDE.md` Testing |

## Signal tracing

The size warning is a user-facing message, not a stage signal. Emitter: `useGeoJsonDownload`.
Consumer: the user, who splits the farms across several DDS. State change: none. External record:
none (no usage event).

## Risks / Trade-offs

- [Rounding creates a self-intersection in a sliver polygon] → only for features under ~0.1 m;
  module 1 already flags them, and TRACES would truncate the same way anyway.
- [Dropping `coordinates` breaks someone reading it downstream] → TRACES ignores it and Monbo's
  import does not read it; the geometry carries the same data.
- [25 MB is per DDS, not per file] → the warning says "per due-diligence statement", so a user
  with several files is told the limit is shared.
