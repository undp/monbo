## Context

- `validatePolygons` (`apps/web/src/api/polygonValidation.ts:8-33`) throws
  `new Error("Error validating polygons")` when `!response.ok`.
- The parse already has the pattern this change copies: `ParseFarmsRequestError`,
  `isParseRefusal` (`apps/web/src/api/farms.ts:15-28`) and `parseRefusalMessage`
  (`apps/web/src/utils/parseRefusalMessage.ts`).
- Both pages' tests replace the whole module: `vi.mock("@/api/polygonValidation", () =>
  ({ validatePolygons: vi.fn() }))`
  (`PolygonsValidationUploadDataPageContent.test.tsx:31`,
  `TerritorialAnalysisLayersPageContent.test.tsx:37`), so anything else exported from
  that module would be `undefined` there.

## Decisions

### D1. The error and the message live in `utils/validationRefusal.ts`

Because the pages' tests mock the whole `@/api/polygonValidation`, the new module
`apps/web/src/utils/validationRefusal.ts` holds:

- `ValidatePolygonsRequestError extends Error` with `readonly refusal: ValidationRefusal`
  (the generated type, re-exported from `interfaces/PolygonValidation`);
- `isValidationRefusal(value)`, a shape check like `isParseRefusal`;
- `VALIDATION_REFUSAL_CODES = { too_many_overlaps: true } satisfies
  Record<ValidationRefusal["code"], true>`, so a new API code fails `tsc` until it has
  a text;
- `validationRefusalMessage(error, t)`: the translated
  `common:validationRefusals:<code>` (through `apiParamsOptions` and `AS_TEXT`, like
  `parseRefusalMessage`) for a known refusal, and
  `common:snackbarAlerts:performingAnalysisError` otherwise, including when the
  translation throws.

`validatePolygons` reads the body of a non-OK answer and throws
`ValidatePolygonsRequestError` when `detail` is a refusal; otherwise it throws the same
plain error as today. A body that is not JSON keeps the plain error.

### D2. Both pages use it

The two `catch` blocks replace the generic `t(...)` with
`validationRefusalMessage(error, t)`. In `TerritorialAnalysisLayersPageContent.tsx` the
`catch` gets its `error` binding. Nothing else in their flow changes.

## API contract / Data shape

N/A: consumed from `bound-overlap-check` (`ValidationRefusalResponse`).

## Hazards

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/api/polygonValidation.ts` | Reading the body of a non-JSON error throws a different error than today. Catch it and keep the plain error. | `polygonValidation.ts:28-30` |
| Both page components | Exporting the error from the mocked api module makes it `undefined` in their tests. | `…UploadDataPageContent.test.tsx:31`, `…LayersPageContent.test.tsx:37` |
| `apps/web/src/locales/{es,en}/common.json` | A key in only one locale fails translation parity. | `locales.test.ts` |

## Signal tracing

N/A: consumes the `too_many_overlaps` signal traced in `bound-overlap-check`.

## Risks / Trade-offs

None beyond the copy.

## Migration

None.
