## Context

After `eudr-flag-api`, `CoreUploadField`, `BuiltinUploadField` and `CustomUploadField` (re-exported by `apps/web/src/interfaces/UploadField.ts:5-11` from the generated schema) require `eudr`.

- The manual form builds its `null`-fields fallback from two literal helpers, `core` and `builtin` (`apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts:75-92`), listed in `DEFAULT_FORM_FIELDS` (`ManualFarmModalForm.ts:95-107`). They lack `eudr` and stop compiling.
- Several tests build typed `UploadField` literals without a cast: `makeCustomField` (`apps/web/src/test/factories.ts:278-290`) and local builders in eight test files (tasks 2.1 and 2.2). Those cast with `as UploadField` (`utils/countryFiles.test.ts:13-27`, `utils/uploadTemplate.test.ts:26-37`, `utils/uploadExamples.test.ts:365-377`, `components/page/uploadData/FarmsUploadStep.test.tsx:236-246`) keep compiling.
- `utils/uploadFields.ts` already holds the field-to-column map shared by the template, the readers and the form (`uploadFields.ts:9-31`) and imports nothing heavy (`uploadFields.ts:1-6`).
- `utils/uploadFields.test.ts:13-38` pins the API's default fixture to the template constants; the fixture is loaded as `defaultFields as UploadField[]` (`uploadFields.test.ts:11`).

## Goals / Non-Goals

**Goals:** one helper for "the EUDR fields", with the `null` fallback pinned to the API's default; a web tree that type-checks against the new contract.

**Non-Goals:** any visible change.

## Decisions

### D1. `eudrFieldIds` trusts the effective flag

```ts
/** The default configuration's EUDR fields, for while a country's fields are null. */
export const DEFAULT_EUDR_FIELD_IDS: ReadonlySet<string> = new Set([
  "producer", "coordinates", "productionDate", "production", "cropType",
]);

/** The ids of the fields marked as needed for the EUDR. `eudr` is effective: false when disabled. */
export const eudrFieldIds = (fields: readonly UploadField[] | null): ReadonlySet<string> =>
  fields ? new Set(fields.filter((field) => field.eudr).map((field) => field.id)) : DEFAULT_EUDR_FIELD_IDS;
```

- *Rejected:* re-checking `enabled` in the browser. The API already returns `eudr: false` for a disabled field and for the end date without its start date (`eudr-flag-api` D1). A second rule could drift.
- *Rejected:* importing the JSON fixture as the fallback. Production code never imports test fixtures; a parity test pins the constant instead, as `TEMPLATE_COLUMNS` is pinned.

### D2. Literals get `eudr` from the same constant

`core` and `builtin` in `ManualFarmModalForm.ts` set `eudr: DEFAULT_EUDR_FIELD_IDS.has(id)`, so the form's fallback says the same as the helper. Test builders get `eudr: false` (a custom field's default) unless a test needs `true`.

### Data shape, API contract, cross-stack wiring

N/A: the change consumes the contract `eudr-flag-api` generated; it adds no route or type.

## Hazards (Step 2b), one entry per touched file

| File | Failure mode | Evidence |
|---|---|---|
| `utils/uploadFields.ts` | It must stay free of `xlsx`/`exceljs`, because the template, the readers, the form and the PDF worker path import it. | `uploadFields.ts:1-6`; PRs #255/#256 (b7c51a86, 83dabeeb) |
| `manualFarm/ManualFarmModalForm.ts` | Its fallback must equal the API's default configuration, or the form asks for other data while the fields are `null`. | `ManualFarmModalForm.ts:94-107`; `openspec/specs/upload-fields/spec.md`, "Default configuration" |
| `test/factories.ts` and the test builders | Loosening a type with a cast would hide a later contract change. Add the property instead. | CLAUDE.md, "Never write an API shape by hand" |
| `utils/uploadFields.test.ts` | The parity tests are the proof that the default didn't move; they stay unchanged and gain one case. | `uploadFields.test.ts:13-38` |

## Risks / Trade-offs

- [A test builder missed by the list in task 2.2.] → Task 2.3 runs `pnpm exec tsc --noEmit` and fixes whatever it flags the same way.

## Signal tracing

N/A: no signal between pipeline stages.
