## Context

- **The Área column.** It renders `formatArea(farm.polygon.area, i18n.language)` for every farm, and
  sorts by `knownArea(farm.polygon.area) ?? -1` (`ValidationResultsTable.tsx:320-328`). `formatArea`
  shows m² up to 5000 m² and hectares above (`utils/polygons.ts:38-…`).
- **The farm type.** It is the generated one: `FarmData["polygon"]` is a union discriminated by `type`.
  After `ux2-15`, the point member has `areaEstimated: boolean`, required.
- **Fixtures that build a point literal typed as `FarmData`:**
  - `test/factories.ts` (the default `makeFarm` polygon);
  - `utils/resultsExport.test.ts` (two);
  - `utils/validationResults.test.ts` (one);
  - `ValidationResultsTable.test.tsx` (CO-008, which becomes the estimated case);
  - `PolygonsValidationUploadDataPageContent.test.tsx` (one).

  `api/usageHeaders.test.ts` casts with `as unknown as FarmData` and needs nothing. The
  `type: "point"` objects in `utils/drawing.test.ts` and the manual-farm tests are drawings, not
  summaries.
- **The table's tooltips.** `ValidManuallyChip.tsx` already uses MUI's `Tooltip` in stage 1.

This change assumes `ux2-15` (the field and the regenerated `schema.d.ts`) and `ux2-12` to `ux2-14`
(the same file's other edits) have landed.

## Goals / Non-Goals

**Goals:** MB-29's mark and tooltip, and a web that compiles against the new contract.

**Non-Goals:** see the proposal.

## Decisions

### 1. The cell

```tsx
render: ({ farm }) => {
  const area = formatArea(farm.polygon.area, i18n.language);
  if (farm.polygon.type !== "point" || farm.polygon.areaEstimated !== true) return area;
  return (
    <Tooltip describeChild title={t("polygonValidation:results:estimatedAreaRule", { area })}>
      <Box component="span" tabIndex={0} sx={{ borderBottom: `1px dotted ${FLOW_COLORS.muted}`, cursor: "help" }}>
        {t("polygonValidation:results:estimatedArea", { area })}
      </Box>
    </Tooltip>
  );
},
```

`areaEstimated !== true` also covers farms kept from before the field existed, whose flag is
`undefined`. The keys, es / en:
- `results.estimatedArea`: "{{area}} (estimado)" / "{{area}} (estimated)";
- `results.estimatedAreaRule`: "El archivo no trae la superficie de este punto: se usa {{area}} por
  defecto." / "The file gives no area for this point: {{area}} is used by default."

The rule names the farm's own area, not a constant. The web never hard-codes the API's default.

- *Rejected: a separate "Estimada" column or an icon only.* The audit asks for "1 ha (estimado)" in
  place, and an icon alone would need its own name.

### 2. Fixtures

Each point literal listed in Context gains `areaEstimated: false`, except where a test needs `true`.
No assertion of those files changes.

## Data shape / API contract / cross-stack wiring

The web reads `PointSummary.areaEstimated` (added in `ux2-15`) from `FarmData["polygon"]`. No request
changes, and nothing is stored beyond the existing flow state.

## Signal tracing

The consumer link of `ux2-15`'s signal:
- **Emitter:** `/farms/parse` (`ux2-15`).
- **Consumer:** this cell, which renders the mark and the tooltip.
- **State change:** none.
- **External record:** the user sees it in the results table.

## Failure modes

- **A flow kept from before the field existed.** `areaEstimated` is `undefined`, so no mark shows.
- **An estimated point whose area failed.** It can't happen: a point's area is always the default or
  the given number (`PointSummary.area: float`, never null).

## Risks / Trade-offs

- [A focusable span in every estimated row adds tab stops] → Only points without area get one, and
  the tooltip is its only content.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx` | The Área cell's "—" for unknown areas and the m²/ha switch are tested. | `ValidationResultsTable.test.tsx:241-255`; `validation-results` "The results table lists the selected tab's farms". |
| `apps/web/src/test/factories.ts` | Shared by every web test: a wrong default flips many assertions. | 8cf336d, 5a36d99, 07b912f. |
| `apps/web/src/utils/resultsExport.test.ts`, `utils/validationResults.test.ts`, `PolygonsValidationUploadDataPageContent.test.tsx`, `ValidationResultsTable.test.tsx` | Fixture-only edits: no assertion may change. | Literals listed in Context. |
| `apps/web/src/locales/{es,en}/polygonValidation.json` | Parity and used-keys tests. | `src/locales/locales.test.ts`. |
