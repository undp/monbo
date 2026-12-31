## Why

`bound-overlap-check` makes `POST /polygons_validation/validate` refuse an upload with
too many overlapping farms, with the coded refusal `too_many_overlaps` (`max`). Today
the web's `validatePolygons` (`apps/web/src/api/polygonValidation.ts:8-33`) throws a
plain `Error` on any non-OK answer, and both callers show the generic "No se pudo hacer
el análisis" (`PolygonsValidationUploadDataPageContent.tsx:132-137`,
`TerritorialAnalysisLayersPageContent.tsx:346-351`). The user would not know what to
fix.

## What Changes

- `validatePolygons` throws a `ValidatePolygonsRequestError` carrying the refusal when
  the API answers a coded refusal, and the plain error otherwise.
- Both pages show the refusal's text in the page's language instead of the generic
  one:
  - `too_many_overlaps`: «Hay demasiadas parcelas encimadas en un mismo lugar. Revisa
    si hay parcelas repetidas o si subiste el mismo archivo varias veces.» / "Too many
    farms are stacked on the same place. Check for repeated farms, or whether you
    uploaded the same file several times."
- Any other error keeps the generic text.

## Non-goals

- Any API change (`bound-overlap-check`).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `validation-results`: a validation refused for too many overlaps says why.

## Impact

- Web: `apps/web/src/api/polygonValidation.ts`, a new
  `apps/web/src/utils/validationRefusal.ts` and its test, both page components and
  their tests, `apps/web/src/locales/{es,en}/common.json`.
