## Context

- `validateRows` (`apps/web/src/utils/excel.ts`, coordinates block at `:710-742`) pushes `common:parseFileError:invalidCoordinates` when the coordinates don't validate for their format and geometry type.
- GeoJSON polygons: `validateGeoJSONPolygonCoordinates` / `validateGeoJSONMultiPolygonCoordinates` (`excel.ts:134-171`) → `isValidLinearRings` → `isValidLinearRing` (`excel.ts:62-95`), which doesn't compare the first and last positions.
- WKT: `validateWKTCoordinates` (`excel.ts:104-110`) only tests `^(POINT|POLYGON|MULTIPOLYGON)\s*\(`.
- The API refuses an open ring in both formats (`apps/api/app/utils/farms.py:185-189` for GeoJSON; GEOS for WKT) and never closes it (`openspec/specs/polygon-validation/spec.md:215-217`).

## Decisions

1. **Detect, don't fix.** New exported helper in `excel.ts`, `hasOpenRing(coordinatesFormat: string, coordinates: string): boolean`:
   - GeoJSON: parse; collect the rings of a polygon (`[[[x,y],…]]`) or multipolygon (`[[[[x,y],…]]]`); true when any ring has positions and its first pair differs from its last (compare both numbers with `!==`). Unparseable input → false (left to `invalidCoordinates`).
   - WKT: when the text starts with `POLYGON` or `MULTIPOLYGON` (case-insensitive), take every innermost parenthesised group (`/\(([^()]+)\)/g`), split it on `,`, and read each position's first two numbers; true when any ring's first and last positions differ numerically. Anything else → false.
2. **Order of errors.** In the coordinates block, when the coordinates are valid for their format (the existing check passes) and `hasOpenRing` is true, push `common:parseFileError:openRing` with `{ row }` instead of nothing. When the existing check fails, keep `invalidCoordinates` only (one error per row for coordinates).
3. **Texts.** es `El polígono de la fila {{row}} no está cerrado: la última coordenada debe ser igual a la primera.`; en `The polygon in row {{row}} is not closed: its last coordinate must equal the first.`

### Rejected alternatives

- **Close the ring in the reader**: forbidden by `polygon-validation` (the API must not close it, and the reader must not change the farm's geometry silently).
- **Rely only on the API refusal**: the whole batch fails and the row isn't marked.

## API contract / data shape / wiring

N/A: reader-only; rows with this error aren't sent.

## Hazards (per touched file)

- `apps/web/src/utils/excel.ts`: the example row is dropped by position (#275); a ring check must run only on data rows, inside `validateRows` like the other checks. `isValidLinearRing` is also the base of the multipolygon check: don't change its meaning, add the open-ring check beside it.
- `apps/web/src/locales/{es,en}/common.json`: parity test.
- Template fixtures and examples (`src/test/fixtures/upload-*`): their polygons are closed; `uploadExamples.test.ts` would catch a false positive.

## Risks / Trade-offs

- WKT parsing by regex reads only simple numeric WKT (no `Z`/`M` handling beyond taking the first two numbers); anything stranger falls back to the API's refusal.

## Signal tracing

N/A: a new row error on the existing row-problems path, which already blocks the upload.
