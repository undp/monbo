## Context

`layer-coverage-contract` adds `period_start`, `period_end`, `dataset_version` and `dataset_release_date` to
`AdminLayer` and to `LayerInput` (optional, `null` by default; a `PUT` replaces them). The form state lives in
`apps/web/src/components/page/admin/layerFormState.ts`: `LayerFormValues` (strings), `toFormValues`,
`toLayerInput` and `validators` mirroring the API rules (`:13-24`, `:37-58`, `:65-93`, `:137-153`). The
layout is `LayerForm.tsx`, whose "layer" section holds category, pixel size, years and references (`:238-347`),
built with `FormTextField` (`:89-115`). 422 responses are already shown through `describeValidationError`
(`adminErrors.ts:3-21`).

## Goals / Non-Goals

**Goals:** the admin can read, edit and clear the four fields; the form never drops them on save.

**Non-Goals:** list columns, public app, report; any API change.

## Decisions

### D1. A section of its own
A new `Section` "Cobertura y dataset" / "Coverage and dataset" between "Datos de la capa" and "Textos por
idioma", with a one-line help text: these fields are the evidence the report cites; leave a field empty when
the source doesn't publish it. Fields are shown for every category (D2 of the contract design: they don't
depend on `temporal`). Alternative rejected: inside the layer section, which already mixes analysis fields
(pixel size, years) that change results; these don't.

### D2. Values and conversion
`LayerFormValues` gains `period_start`, `period_end`, `dataset_version`, `dataset_release_date` (strings,
`""` when `null`). `toLayerInput` sends each trimmed value or `null` when empty, always (never omitted), so a
save never clears a stored value the admin didn't touch.

### D3. Inputs and validation
Dates: `FormTextField` with `type="date"` and `slotProps={{ inputLabel: { shrink: true } }}`; the browser yields
`yyyy-mm-dd`. Validators (translation keys, like the others):
- `validators.isoDate`: empty, or `^\d{4}-\d{2}-\d{2}$`, a real calendar date, year 1900–2100 →
  `admin:form:errors:date`;
- `validators.periodEnd(value, values)`: `isoDate` first, then when both dates are set and
  `values.period_start > value` (ISO strings compare in date order) → `admin:form:errors:periodStartAfterEnd`;
  `period_end` declares `deps={["period_start"]}`;
- `dataset_version`: `inputProps maxLength 100` and `validators.datasetVersion` (≤ 100 chars) →
  `admin:form:errors:datasetVersionLength`.
The API stays the authority; a 422 it still returns is shown by the existing error path.

### Data shape / API / cross-stack
N/A beyond D2: no new API, no contract change in this change.

### Signal tracing
N/A: no signal is introduced (plain form fields).

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `layerFormState.ts` | Omitting a field in `toLayerInput` clears it on every save (`PUT` replaces). | contract design, "Data shape" |
| `LayerForm.tsx` | A date input without a shrunk label overlaps the browser's placeholder. | MUI `type="date"` behaviour; no date input in the admin yet |
| `locales/{es,en}/admin.json` | A key in one locale only fails `src/locales/locales.test.ts`. | CLAUDE.md, Testing |
| `AdminLayerPages.test.tsx` | Tests mock `@/api/*`, never `fetch`. | CLAUDE.md, Testing |

## Risks / Trade-offs

- [Native date inputs render differently per browser] → accepted; the value is always ISO and the validator
  rechecks it.
