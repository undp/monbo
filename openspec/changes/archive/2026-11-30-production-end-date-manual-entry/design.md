## Context

Third of the four changes of EUDR-3. The batch and the user's decisions are in
`validate-production-period-api/design.md`. For this change, the user chose an optional
"Fecha de producción (fin)" field under the current one, which becomes "(inicio)".

Current state (opened 2026-11-27):

- `ManualFarmModalForm.ts`
  - `:13-26` `ManualFarmValues`, where `productionDate` is the `yyyy-MM-dd` a date input gives.
  - `:33` `FieldError = "required" | "number" | "positive" | "url"`.
  - `:38-44` `MANDATORY_FIELDS`.
  - `:65-76` `emptyValues`.
  - `:111-114` `dateInputToIso` writes `new Date(y, m-1, d).toISOString()`.
  - `:116-119` `isoToDateInput` reads `new Date(value)`. This reads a `yyyy-MM-dd` day as UTC midnight, the previous day west of UTC. Manual rows will now hold days, so this becomes a bug in this batch.
  - `:136-138` `rowToValues`.
  - `:212` returns early when there are field errors, before `validateData` (`:230`).
  - `:219` `row.productionDate`.
- `ManualFarmFields.tsx`
  - `:55-58` `errorText` maps a `FieldError` to `manualFarm:fieldErrors:<error>`.
  - `:96` the date input (`textField("productionDate", { type: "date" })`).
- `locales/{es,en}/manualFarm.json:88-116`: `fields` and `fieldErrors`.

## Goals / Non-Goals

**Goals:** the end date in the form; days sent unchanged; edit mode without a day shift; an end before the start blocked on the field.

**Non-Goals:** the readers of files (change 2); display and exports (change 4).

## Decisions

1. **Values.**
   - `ManualFarmValues.productionDateEnd: string` (`""` when empty), added to `emptyValues`.
   - It is a `TextField` but not in `MANDATORY_FIELDS`.
   - `FieldError` gains `"beforeStart"`.
2. **Row.**
   - `productionDate: trimmed("productionDate")` and `productionDateEnd: optional("productionDateEnd")`. The input already gives `yyyy-MM-dd`.
   - `dateInputToIso` is deleted.
   - In `validateManualFarm`, after the mandatory checks: `if (end && start && end < start) fieldErrors.productionDateEnd = "beforeStart";`. The early return keeps `validateData`'s range message out of `rowErrors`.
3. **Edit mode.** `rowToValues` reads both dates with `readProductionDay(row.x) ?? ""`, the reader from change 2. That handles `yyyy-MM-dd` and the ISO instants older manual rows and tests use. `isoToDateInput` is deleted, along with the `format` import if nothing else uses it.
4. **Field.**
   - `textField("productionDateEnd", { type: "date" })`, with the same props as the start date (`ManualFarmFields.tsx:96`), goes right after `productionDate`, in the same group. That group is "Datos de producción", and the field stays not required.
   - Labels:
     - es: `productionDate`: "Fecha producción (inicio)"; `productionDateEnd`: "Fecha producción (fin, solo si es un rango)"; `fieldErrors.beforeStart`: "No puede ser anterior a la fecha de inicio".
     - en: "Production date (start)"; "Production date (end, only for a range)"; "Can't be before the start date".
   - Rejected: a "range" switch (the user chose option a).

API contract: N/A (the row matches `InputFarmData` from change 1). Data shape: `DataContext` rows only.

## Hazards (Step 2b)

- `ManualFarmModalForm.ts`: the day shift west of UTC. 31a4dc1 introduced `dateInputToIso` to avoid it. Days are now sent as is, and edit mode must not parse them with `new Date`. Test in `TIME_ZONES`.
- `ManualFarmFields.tsx`: no known hazard. MUI date input already used (`:96`).
- `ManualFarmModal.test.tsx:223,414,757,806`: fixtures use `new Date(2024, 4, 1).toISOString()` rows. `readProductionDay` reads them as their local day, so they keep working. `:880` lists form fields in order and must include the new field.
- `manualFarm.json` es/en: locale parity (`src/locales/locales.test.ts`).

## Signal tracing

N/A: no new signal. The `beforeStart` field error uses the form's existing error display.

## Risks / Trade-offs

- [The label grows long on a phone] → the side panel is full width under the map on a phone (spec `manual-farm-entry`); the label wraps.
