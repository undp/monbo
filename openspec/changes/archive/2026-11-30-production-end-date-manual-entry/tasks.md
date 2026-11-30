## 1. Form

Files: apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts, apps/web/src/components/page/uploadData/manualFarm/ManualFarmFields.tsx, apps/web/src/locales/es/manualFarm.json, apps/web/src/locales/en/manualFarm.json

- [x] 1.1 `ManualFarmModalForm.ts`: decisions 1–3 of design.md (literal `if (end && start && end < start) fieldErrors.productionDateEnd = "beforeStart";` and `readProductionDay(row.productionDate) ?? ""` in `rowToValues`). Delete `dateInputToIso` and `isoToDateInput`.
- [x] 1.2 `ManualFarmFields.tsx`: the end date input after the start date (decision 4).
- [x] 1.3 `manualFarm.json` es/en: the labels and `fieldErrors.beforeStart` of decision 4.

## 2. Tests

Files: apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.test.ts, apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.test.tsx

Groups 1 and 2 write disjoint files.

- [x] 2.1 `ManualFarmModalForm.test.ts`, in the `TIME_ZONES` describe, three tests:
  - The start `2025-01-15` gives `row.productionDate === "2025-01-15"` and `productionDateEnd === null`. **Fix tripwire**: pre-change the row holds an ISO instant.
  - The start `2024-01-01` with the end `2024-06-30` gives both days.
  - The start `2024-06-30` with the end `2024-01-01` gives `fieldErrors.productionDateEnd === "beforeStart"` and `row === null`. **Fix tripwire**. Mutant `--file apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts --find "end < start" --replace "false" --test src/components/page/uploadData/manualFarm/ManualFarmModalForm.test.ts` → red.
- [x] 2.2 Same file, `TIME_ZONES`: `rowToValues` of a row with `productionDate` `2025-01-15` and `productionDateEnd` `2025-03-01` gives exactly those values, and a row with `new Date(2024, 4, 1).toISOString()` gives `2024-05-01`. **Fix tripwire**: pre-change `isoToDateInput` gives `2025-01-14` in `America/Bogota`. Mutant `--find "readProductionDay(row.productionDate) ?? \"\"" --replace "row.productionDate ?? \"\""` → red for the ISO-instant case.
- [x] 2.3 `ManualFarmModal.test.tsx`:
  - Update the field-order list (`:880`) with `productionDateEnd`.
  - Add one test: picking both dates and pressing "Agregar" adds a farm whose row has both days.
  - Update assertions that expected an ISO instant in the added row.
- [x] 2.4 From `apps/web`, `pnpm exec vitest run src/components/page/uploadData/manualFarm src/locales` passes.
