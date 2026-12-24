## Context

Change 6 of the variant B batch (order in `report-types-api-read`, design "Context"). After `report-types-web-data`, `uploadFields` is the chosen report's fields, one array per response.

**Today:**
- `ManualSource` is `{kind, key, row}` (`apps/web/src/utils/uploadSources.ts:107-110`). Files carry `readFor` and `readWith` (`uploadSources.ts:54-57`).
- `rereadSources` returns a manual source unchanged (`uploadSources.ts:355-397`, the `case "manual"` at `:369`).
- `sourceErrors` returns `[]` for a manual source (`uploadSources.ts:563-586`).
- `rowMark` gives a drawn farm no mark (`uploadSources.ts:457-475`).
- `isReadForCountry` is always true for a manual source (`uploadSources.ts:603-615`).
- The re-read effect (`apps/web/src/components/page/uploadData/useUploadSources.ts:173-220`) re-reads every source for which `isReadForCountry` is false, once the fields stop loading. `saveManual` (`useUploadSources.ts:237-245`) builds the manual source.
- The form's mandatory check is `missingFields(values, point, fields)` (`apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts:200-214`). `rowToValues(row, language)` (`ManualFarmModalForm.ts:272-301`) turns a listed row back into form values for edit mode. `fieldLabel` (`:217-235`) names a field.
- A geo feature's missing attribute is one message per column in `RowProblems.errors`, with the column in `missing` (`apps/web/src/utils/geoFile.ts:392-409`). `rowMark` calls the row "warn" when its errors are exactly its missing data (`uploadSources.ts:465-473`).

## Goals / Non-Goals

**Goals:**
- Flag a drawn farm that lacks a mandatory datum of the current fields, the way a file's row is flagged.
- Reuse the form's rules, so the form and the list never disagree.

**Non-Goals:**
- The report selector (`report-types-web-upload`).
- Checking a drawn farm's values other than presence (formats and ranges were checked when it was saved, and they don't depend on the report).
- Changing the farm's data: values of fields out of the new report stay in the row; the API drops them (`report-types-api-parse`).

## Decisions

### D1. A drawn farm carries `readWith` and `problems`

`ManualSource` gains:
- `readWith: UploadField[] | null`: the fields it was last checked with;
- `problems: RowProblems` (`apps/web/src/utils/rowProblems.ts`): `otherCountry: null`, one `errors` message per missing field, and the missing `FieldName`s in `missing`.

Both are required, so every place that builds a manual source must set them: `saveManual`, and the tests' fixtures.

- *Rejected:* optional fields with `undefined` as "never checked". Every reader would need a fallback, and a forgotten one would hide a problem.

### D2. The check is the form's, through a pure helper

`ManualFarmModalForm.ts` gets `manualRowMissing(row, fields, language): FieldName[]`:
- `missingFields(rowToValues(row, language), row.geometryType === "Point", fields)`.

`uploadSources.ts` gets `checkManualSource(source, context): ManualSource`:
- `readWith = context.fields`;
- `problems` from `manualRowMissing`, each name labelled with `fieldLabel(name, context.fields, context.t, context.language)`;
- each message is `t("common:farmsUpload:manualFieldMissing", { field, ...AS_TEXT })`.

`rereadSources`'s `case "manual"` returns `checkManualSource(source, context)`.

`utils/` importing from `components/page/uploadData/manualFarm/` has a precedent (`apps/web/src/utils/dataTable.ts:2` imports from `components/reusable`). `ManualFarmModalForm.ts` imports nothing from `uploadSources.ts`, so there is no cycle.

- *Rejected:* a second copy of the mandatory rules in `uploadSources.ts`. Two copies drift.

### D3. A drawn farm is "read" when its `readWith` is the current fields

`isReadForCountry` becomes, for a manual source, `fieldsLoading || source.readWith === fields`. The country is not checked (a drawn farm has no country column).

Write the manual branch exactly as `source.kind === "manual" ? fieldsLoading || source.readWith === fields :` so the mutant in task 4.2 can target it.

The existing effect then re-checks stale drawn farms with no change of its own. The `reading` flag (`useUploadSources.ts:251-258`) already skips manual sources while the fields load, so a drawn farm doesn't hold the list then.

### D4. Problems feed the existing marks

- `sourceErrors`'s `case "manual"` returns `problemMessages([source.problems])`.
- `rowMark` uses `source.problems` for a manual source. Its "warn" rule (`errors.length === missing.length`) then holds, so the row gets the warning icon and tint.
- `saveManual` sets `readWith: fields` and `problems: NO_ROW_PROBLEMS`, where `fields` is the hook's current fields: the form just checked the farm against them.

### D5. Texts

New key `common:farmsUpload:manualFieldMissing`:
- es «Falta «{{field}}» en esta parcela dibujada. Edítala para completarlo.»
- en "This drawn farm lacks “{{field}}”. Edit it to add it."

## Data shape, API contract, cross-stack wiring

- **Data shape:** browser state only (`ManualSource`). Nothing is stored or sent.
- **API contract:** none.
- **Cross-stack wiring:** none.

## Hazards

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/utils/uploadSources.ts` | A new `problems` array built on every render for an unchanged farm would make the effect loop. The check runs only when `readWith !== fields`, and sets `readWith` to that very array. | `uploadSources.ts:603-615`; `useUploadSources.ts:173-220` |
| `apps/web/src/utils/uploadSources.ts` | Comparing by deep equality instead of identity would skip a re-check when two reports happen to have equal fields arrays from different responses. That is harmless; identity is kept for consistency with files. | `uploadSources.ts:603-615` |
| `apps/web/src/components/page/uploadData/useUploadSources.ts` | A farm saved while its re-check is in flight must keep the saved version. The effect only replaces the exact object it read (`stale.indexOf(item)`). | `useUploadSources.ts:202` |
| `apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts` | `rowToValues` formats numbers for the language; a presence check doesn't care about the format, but must use the same language as the form so a `0`/empty decision matches. | `ManualFarmModalForm.ts:272-301` |
| `apps/web/src/locales/es/common.json`, `apps/web/src/locales/en/common.json` | A key in one locale only fails `locales.test.ts`. The `{{field}}` must not be HTML-escaped (`AS_TEXT`). | CLAUDE.md, "Translation parity"; `geoFile.ts:398-403` |
| `apps/web/src/components/page/uploadData/SourceBlock.test.tsx`, `FarmRowsTable.test.tsx`, `FarmsUploadStep.test.tsx` | Typed `ManualSource` literals stop compiling without the new required keys. | `SourceBlock.test.tsx:66`, `FarmRowsTable.test.tsx:46`, `:117`, `FarmsUploadStep.test.tsx:82` |

## Risks / Trade-offs

- [A country change now flags a drawn farm that lacks the new country's mandatory custom data] → Intended: the API would refuse it anyway. Before, the user learned it only from the API's refusal.
- [A value of a field out of the new report stays in the row] → The API drops it (`report-types-api-parse`). Going back to the earlier report keeps the value.

## Migration Plan

None (browser state).

## Signal tracing

N/A: no signal crosses stages.
