Groups 1 to 3 are mutually disjoint in files; group 3 uses the helpers of group 1. Mutant commands
run from the repository root with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`; each
`--find` literal is the code design.md prescribes. If the final code spells it differently, use
the equivalent single-site edit and record it in your report. Tests are written first; a fix
tripwire is observed red against the tree before its fix. New text sizes use only `FONT_SIZE`
values (`config/typeScale.ts`).

## 1. Form helpers

Files: apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts, apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.test.ts

- [x] 1.1 `ManualFarmModalForm.test.ts`, fix tripwires (red pre-change: no helpers):
      `missingFields(emptyValues(), false)` is the five mandatory fields in order;
      with `area` empty and `point` true it ends with `"area"`; a field of spaces counts as
      missing; `unitChoiceOf("")` is `""`, `unitChoiceOf("kg")` `"kg"`, `unitChoiceOf("toneladas")`
      `"other"`. Mutants:
      `--file apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts --find '(field) => !values[field].trim()' --replace '(field) => !values[field]' --test apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.test.ts`;
      `--file apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts --find '...(point ? (["area"] as const) : [])' --replace '' --test apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.test.ts`.
- [x] 1.2 `ManualFarmModalForm.ts`: `missingFields`, `QUANTITY_UNITS`, `unitChoiceOf` (Decisions 1
      and 4). `validateManualFarm` unchanged.

## 2. Texts

Files: apps/web/src/locales/es/manualFarm.json, apps/web/src/locales/en/manualFarm.json

- [x] 2.1 Add to both: `missingFields` "Faltan datos: {{fields}}." / "Missing: {{fields}}.";
      `actions.finishHint` "Un polígono necesita al menos {{min}} vértices ({{count}} de {{min}})"
      / "A polygon needs at least {{min}} vertices ({{count}} of {{min}})";
      `fields.unitOptions.kg` "kg (kilogramos)" / "kg (kilograms)", `t` "t (toneladas)" /
      "t (tonnes)", `qq` "qq (quintales)" / "qq (quintals)", `other` "Otra" / "Other";
      `fields.otherUnit` "Otra unidad" / "Other unit"; `crops.cocoa|coffee|oilPalm|soy|rubber|wood|cattle`
      per design.md Decision 5.

## 3. The modal: live footer, vertex hint, structured fields, labels

Files: apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.tsx, apps/web/src/components/page/uploadData/manualFarm/ManualFarmFields.tsx, apps/web/src/components/page/uploadData/manualFarm/DrawingToolbar.tsx, apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.test.tsx

- [x] 3.1 `ManualFarmModal.test.tsx`: change `fillMandatoryFields` to pick "kg (kilogramos)" from
      the unit select (open it with `mouseDown` on its combobox, click the option) and to type the
      crop in the autocomplete's input; every existing case stays green.
      a) fix tripwire (red pre-change: only the drawing hint): after drawing the square and
         typing the producer, the `status` footer contains "Faltan datos: Fecha producción,
         Cantidad producción, Unidad cantidad producción, Tipo de cultivo."; after typing the date
         "Fecha producción" is gone from it. Mutant:
         `--file apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.tsx --find 'missing.fields.length > 0 && (' --replace 'false && (' --test apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.test.tsx`.
      b) fix tripwire (red pre-change: no tooltip): with an open ring of 2 vertices, hovering the
         wrapper of "Cerrar polígono" shows a `tooltip` "Un polígono necesita al menos 3 vértices
         (2 de 3)". Mutant:
         `--file apps/web/src/components/page/uploadData/manualFarm/DrawingToolbar.tsx --find 'count: polygon.open.vertices.length' --replace 'count: 0' --test apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.test.tsx`.
      c) fix tripwire (red pre-change: free text): typing "12a,5" in "Cantidad producción" leaves
         "12,5". Mutant:
         `--file apps/web/src/components/page/uploadData/manualFarm/ManualFarmFields.tsx --find 'value.replace(/[^\d.,\s]/g, "")' --replace 'value' --test apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.test.tsx`.
      d) fix tripwire (red pre-change: no select): picking "Otra" shows "Otra unidad"; typing
         "sacos" and adding saves a row with `productionQuantityUnit: "sacos"`; picking
         "t (toneladas)" saves `"t"`. Editing a listed row whose unit is "toneladas" opens with
         "Otra" and "toneladas". Mutant:
         `--file apps/web/src/components/page/uploadData/manualFarm/ManualFarmFields.tsx --find 'unitChoice === "other" && (' --replace 'false && (' --test apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.test.tsx`.
      e) fix tripwire (red pre-change: plain text field): typing "caf" in "Tipo de cultivo" lists
         the option "Café"; choosing it saves "Café"; typing "Quinua" and adding saves "Quinua".
         Mutant:
         `--file apps/web/src/components/page/uploadData/manualFarm/ManualFarmFields.tsx --find 'options={cropOptions}' --replace 'options={[]}' --test apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.test.tsx`.
      f) fix tripwire (red pre-change: only the date): on opening, the labels of "Nombre
         productor", "Cantidad producción" and "Región" have the class `MuiInputLabel-shrink`.
         Mutant:
         `--file apps/web/src/components/page/uploadData/manualFarm/ManualFarmFields.tsx --find 'inputLabel: { shrink: true },' --replace 'inputLabel: {},' --test apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.test.tsx`.
      g) regression guard: "marks the missing and invalid fields" (`:303-326`) stays green with
         "Agregar" enabled by the drawing alone. Mutant:
         `--file apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.tsx --find 'disabled={!hasGeometry}' --replace 'disabled={!hasGeometry || missing.fields.length > 0}' --test apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.test.tsx`.
- [x] 3.2 Decisions 1 (footer, `aria-describedby`), 2 (`DrawingToolbar`), 3, 4, 5 and 6
      (`ManualFarmFields`; the shrink flag lives once in the `textField` helper's `slotProps`).

## 4. Check

- [ ] 4.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass.
- [x] 4.2 `openspec validate ux2-22-manual-farm-form --strict` passes.
