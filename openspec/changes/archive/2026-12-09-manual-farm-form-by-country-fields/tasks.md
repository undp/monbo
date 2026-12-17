Second change of the batch (CAMPOS-5, undp/monbo#241). Needs `readCustomValue` exported from `apps/web/src/utils/fieldValues.ts` (first change, `read-geo-files-by-country-fields`). Group 1 and group 2 write disjoint files; group 3 only runs commands. Run `pnpm exec vitest run <path>` from `apps/web`. Test fields: `defaultUploadFields` (`src/test/uploadFields.ts`), `makeCustomField` (`src/test/factories.ts:284`); CO's test config = default + custom text `cert_rfa` "Certificación RFA" / "RFA certification". Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`.

## 1. Form logic

Files: apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts, apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.test.ts, apps/web/src/components/page/uploadData/manualFarm/useManualFarmForm.ts, apps/web/src/locales/es/manualFarm.json, apps/web/src/locales/en/manualFarm.json

- [x] 1.1 i18n (es and en): `fieldErrors.tooLong`, `fieldErrors.date`, `fieldErrors.documentsRequired`.
- [x] 1.2 `ManualFarmValues.attributes`, `FieldName`/`FieldError` additions, `formLayout`, `fieldLabel`, `missingFields(values, point, fields)` (design decisions 1–2).
- [x] 1.3 `validateManualFarm` with `fields` and `rowToValues` with attributes (design decision 3).
- [x] 1.4 `useManualFarmForm(initial, fields)`: `setAttribute`, documents error clearing, `validate` with `fields` (design decision 4).
- [x] 1.5 Test (regression guard): with `defaultUploadFields` and with `null`, `formLayout` gives today's order (mandatory: producerName, productionDate, productionDateEnd, productionQuantity, productionQuantityUnit, cropType; optional: id, region, association, documents; area last for a point), and `validateManualFarm` gives the same row as before, without `attributes`. Mutant: put `documents` in config position instead of last.
- [x] 1.6 Test (fix tripwire): CO requires `cert_rfa`; empty → `fieldErrors["attr.cert_rfa"] === "required"`, no row, `missingFields` ends with `attr.cert_rfa`; `"RFA-123"` → `row.attributes` `{ cert_rfa: "RFA-123" }`. Mutant: skip required customs in validation.
- [x] 1.7 Test: optional number custom: `"1.234,5"` in es → `1234.5` (a number); `"abc"` → `"number"`; link `"javascript:alert(1)"` → `"url"`; text of 501 characters → `"tooLong"`; an optional empty one → no `attributes`. Mutant: send the number as the typed text.
- [x] 1.8 Test: `region` required and empty → `"required"`; `association` disabled with a value → `row.association === null`; `documents` required with none → `fieldErrors.documents`, with one link → valid; `documents` disabled → `documents: []`. Mutant: ignore `enabled` for builtins.
- [x] 1.9 Test: `rowToValues` of a row with `attributes { cert_rfa: "RFA-123", arboles: 1234.5 }` in es → `{ cert_rfa: "RFA-123", arboles: "1234,5" }`, and validating those values gives back the same `attributes`. Mutant: drop `attributes` in `rowToValues`.
- [x] 1.10 Test: the custom field placed by CO's order before `cropType` comes before it in the mandatory section; `fieldLabel("attr.cert_rfa")` is "RFA certification" in en.

## 2. Components

Files: apps/web/src/components/page/uploadData/manualFarm/ManualFarmFields.tsx, apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.tsx, apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.test.tsx

- [x] 2.1 `ManualFarmFields` renders `formLayout` with the typed custom controls and the documents error (design decision 4).
- [x] 2.2 `ManualFarmModal` reads `useUploadFields()`, passes `fields` to the hook, fields and footer; footer labels via `fieldLabel`.
- [x] 2.3 Test `ManualFarmModal.test.tsx` (fix tripwire, fields through a DataContext from `makeDataContext`, `src/test/renderWithData.tsx:12`): CO requires `cert_rfa` → "Certificación RFA" input is required in "Datos de producción", the footer lists it, "Add" doesn't save; typing "RFA-123" and "Add" saves a row with `attributes`. Mutant: render only the core fields.
- [x] 2.4 Test: a `date` custom renders `type="date"`, a `link` custom has `inputmode="url"`; disabled `association` isn't rendered; relabelled `region` ("Departamento") shows that label. Mutant: always render `type="text"`.
- [x] 2.5 Test: editing a row with `attributes { cert_rfa: "RFA-123" }` shows the value, and saving after changing the producer keeps the `attributes`. Mutant: drop `attributes` from the saved row.
- [x] 2.6 Test (regression guard): the existing modal tests keep passing with the default fields and with no DataContext fields (null). Mutant: hide `region` when `fields` is null.

## 3. Checks

Files: (none: commands only)

- [ ] 3.1 From `apps/web`: `pnpm test`, `pnpm exec tsc --noEmit`, `pnpm run lint`.
