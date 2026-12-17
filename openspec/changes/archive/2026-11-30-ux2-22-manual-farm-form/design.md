## Context

At HEAD 55532e5 (earlier changes of the batch may have moved lines; find each spot by its symbol):

- `manualFarm/ManualFarmModal.tsx:134` `hasGeometry`; `:276-294` the footer's hint, only about
  the drawing (`missingGeometry` or `openRing.part|hole`); `:298-305` "Agregar"
  `disabled={!hasGeometry}`.
- `manualFarm/DrawingToolbar.tsx:105-115` "Cerrar polígono", disabled while the open ring has fewer
  than `MIN_POLYGON_VERTICES` (`utils/drawing.ts:57`, 3) vertices, with no hint.
- `manualFarm/ManualFarmFields.tsx:37-56` the `textField` helper (label inside the field); `:66-69`
  the date with `slotProps: { inputLabel: { shrink: true } }`; `:57`, `:70` the quantity as text
  with `inputMode: "decimal"`; `:71-72` unit and crop as plain text fields.
- `manualFarm/ManualFarmModalForm.ts:13-26` the values (strings); `:38-44` `MANDATORY_FIELDS`;
  `:160-216` `validateManualFarm` (required, number, positive; the row keeps
  `productionQuantityUnit` and `cropType` as trimmed strings).
- `manualFarm/ManualFarmModal.test.tsx:63-69` `fillMandatoryFields` types the unit as text; `:303-326`
  "marks the missing and invalid fields" presses "Agregar" with a blank crop.
- `locales/es/manualFarm.json`: `fields.*`, `actions.finish` "Cerrar polígono",
  `missingGeometry`, `openRing.*`.

## Goals / Non-Goals

**Goals:** the user sees what is missing before pressing anything; the vertex rule is stated;
quantity, unit and crop arrive in a consistent shape from the drawing form.

**Non-Goals:** the Excel and geo-file uploads; crop validation; the map's framing (ux2-23).

## Decisions

### 1. A live list of what is missing

`ManualFarmModalForm.ts` adds:

```ts
/** The mandatory fields still empty, in the form's order (a point also needs its area). */
export const missingFields = (values: ManualFarmValues, point: boolean): TextField[] =>
  [...MANDATORY_FIELDS, ...(point ? (["area"] as const) : [])].filter(
    (field) => !values[field].trim()
  );
```

The footer (`ManualFarmModal`) becomes a `role="status"` box with an id, holding the drawing hint
when there is no geometry (today's texts) and, when `missing.fields.length > 0 && (…)`, the line
"Faltan datos: {{fields}}." with the fields' labels joined by ", ". It updates on every keystroke.
"Agregar" keeps `disabled={!hasGeometry}` (pressing it with fields missing still marks them, as
the spec's "Missing data" scenario and `ManualFarmModal.test.tsx:303-326` require) and gets
`aria-describedby` to the footer while anything is missing. Rejected: disabling "Agregar" until
every field is filled (the user would lose the marks that say which field is wrong, and the
existing validation messages for a malformed number).

### 2. The vertex rule on "Cerrar polígono"

The button is wrapped in `<Tooltip title={…}><span>…</span></Tooltip>` (a disabled button gets no
pointer events) with
`t("manualFarm:actions:finishHint", { min: MIN_POLYGON_VERTICES, count: polygon.open.vertices.length })`
= "Un polígono necesita al menos {{min}} vértices ({{count}} de {{min}})", shown also when the
button is enabled.

### 3. Quantity: digits and separators only

The quantity field keeps `type="text"` with `inputMode: "decimal"` and filters its value on change:
`form.setField("productionQuantity", value.replace(/[^\d.,\s]/g, ""))`. Parsing stays
`parseLocaleNumber` (Spanish "1.200,5"). Rejected: `type="number"` (the browser's own parser
rejects "1.200,5", changes the value on wheel and shows spinners).

### 4. Unit: a list with "Otra"

`ManualFarmModalForm.ts` adds `export const QUANTITY_UNITS = ["kg", "t", "qq"] as const;` and
`export const unitChoiceOf = (unit: string) => unit === "" ? "" : (QUANTITY_UNITS as readonly string[]).includes(unit) ? unit : "other";`.
`ManualFarmFields` renders a select field (`TextField select`) labelled
`fields.productionQuantityUnit`, with the options "kg (kilogramos)", "t (toneladas)",
"qq (quintales)" and "Otra" (`fields.unitOptions.*`). Its choice lives in local state initialised
with `unitChoiceOf(values.productionQuantityUnit)`. Picking kg, t or qq stores that code; picking
"Otra" clears the value and shows `{unitChoice === "other" && (<TextField … "Otra unidad" />)}`,
whose text is stored. Editing a listed farm whose unit is "toneladas" opens with "Otra" and
"toneladas". The stored value is what the Excel would carry: a short string.

### 5. Crop: suggestions, free text

An MUI `Autocomplete` with `freeSolo`, `options={cropOptions}` where `cropOptions` are the
translated `manualFarm:crops.*` labels (cocoa, coffee, oilPalm, soy, rubber, wood, cattle: es
"Cacao", "Café", "Palma aceitera", "Soya", "Caucho", "Madera", "Ganado"; en "Cocoa", "Coffee",
"Oil palm", "Soy", "Rubber", "Wood", "Cattle"). `onInputChange` stores the text, so a typed value
outside the list is kept. Required and validated as today.

### 6. One label style

The `textField` helper always sets `slotProps.inputLabel.shrink: true` (merged with the field's
own `slotProps`), so every label sits above its field like the date's; the unit select, the
"Otra unidad" field and the crop autocomplete do the same.

## Data shape

`ManualFarmValues` and `FarmRow` keep their shapes. The unit choice is local component state.

## API contract

N/A: the row sent to the API (`InputFarmData`) keeps `productionQuantityUnit: string` and
`cropType: string`.

## Cross-stack wiring

N/A.

## Signal tracing

N/A: no signal.

## Failure modes

- A pasted quantity with letters: the letters are dropped; a malformed number ("1.2.3") is still
  caught on "Agregar" with today's message.
- "Otra" left empty: the unit is empty, listed as missing in the footer and marked on "Agregar".

## Risks / Trade-offs

- [Units differ from the Excel's free text] → the codes kg, t and qq are what users already type
  most; anything else goes through "Otra" unchanged.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `manualFarm/ManualFarmModal.tsx` | ux2-23 adds the map's framing and reference outlines in this file | ux2-23; `0744cb0`, `6e982f5d` |
| `manualFarm/ManualFarmModal.test.tsx` | `fillMandatoryFields` types the unit; it must pick from the select now, and every case using it must stay green; the file has a raised timeout | `ManualFarmModal.test.tsx:63-69`, `:107-111` |
| `manualFarm/ManualFarmFields.tsx` | the shared `FIELD` look applies through `sx` arrays | `ManualFarmFields.tsx:53-54`; `3974f4ec` |
| `manualFarm/ManualFarmModalForm.ts` | `validateManualFarm` is shared by the modal and its tests; the row's shape must not change | `ManualFarmModalForm.ts:160-216`; `32ff5fbb` |
| `manualFarm/ManualFarmModalForm.test.ts` | none known | — |
| `manualFarm/DrawingToolbar.tsx` | a tooltip on a disabled button needs a wrapper | MUI Tooltip docs; `DrawingToolbar.tsx:105-115` |
| `locales/{es,en}/manualFarm.json` | parity; `crops.*` and `fields.unitOptions.*` in both | `src/locales/locales.test.ts` |
