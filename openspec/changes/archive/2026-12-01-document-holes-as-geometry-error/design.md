## Context

The `/documentation` page renders one Markdown file per section and language from `apps/web/src/content/documentation/<lang>/` (`apps/web/src/utils/documentationContent.ts:10-24`). Today:

- `upload.md:22` (es and en): «**Polígonos**, con o sin **huecos** (una laguna, por ejemplo), de una o **varias partes**.»
- `validation.md:30-40` lists the invalid geometries (empty, too few points, self-intersection, hole outside its part, overlapping parts), without a polygon with holes.
- `calculation.md:88`: «Si la finca tiene huecos, lo que la capa marca dentro de un hueco no cuenta.»
- `area.md:13`: «Se **restan los huecos** y se **suman las partes**…», about how the area is computed.

Since EUDR-8 the API flags every polygon with holes (`apps/api/app/modules/polygons_validation/helpers.py:143-151`, `:193-197`) and the web shows it as «Polígono con huecos» (`apps/web/src/locales/es/polygonValidation.json:7`), excluded from the analysis.

## Goals / Non-Goals

**Goals:** the in-app help no longer says a farm with holes is accepted, and lists it as an invalid geometry, in both languages.

**Non-Goals:** rewriting the area or calculation explanations of holes beyond the one line that implies a farm with holes is analysed; the "N/A" wording of invalid farms in `validation.md:61` (EUDR-8 behaviour, owned by EUDR-13).

## Decisions

1. **Use the validation's own words.** The new bullet is named «Polígono con huecos» / «Polygon with holes», as the stage-1 error (`polygonValidation.json:7`), and says why: TRACES rejects polygons with holes.
2. **Keep `area.md` as is.** It explains the area computation, still true for any polygon; whether a farm with holes is analysed is stated in validation and upload. Alternative rejected: remove holes from the area section — it would hide how the area of an uploaded farm with holes is shown.
3. **`calculation.md:88`**: replace only the hole sentence with a pointer to validation; the rest of the line (several parts) stays.

## Data shape / API contract / cross-stack wiring

N/A — content-only change in Markdown rendered by the existing page.

## Signal tracing

N/A — no signal introduced.

## Hazards (per touched file)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/content/documentation/es/*.md` | The Spanish page has a 1,400-word cap with every detail closed; a new bullet can break it. | `apps/web/src/utils/documentation.test.ts:134` |
| `apps/web/src/content/documentation/{es,en}/*.md` | Sections must stay in step across languages (same sections, same placeholders, only `summary`/`details` blocks). | `documentation.test.ts:102-126`, `:206-207` |
| `apps/web/src/utils/documentation.test.ts` | No known hazard beyond the above. | — |
| `openspec/changes/document-holes-as-geometry-error/specs/methodology-documentation/spec.md` | No known hazard. | — |
