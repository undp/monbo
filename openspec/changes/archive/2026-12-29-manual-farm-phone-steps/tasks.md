Groups 1–4 write disjoint file sets. Mutants run with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <path> --find <literal> --replace <literal> --test <test path>`
from `apps/web`; write the code with the exact literals named below so each `--find` matches once.
Every new-behaviour test is a **fix tripwire** (red before the change: no step exists); the
`positiveNumberError` test is a **regression guard** (the rule already holds inside
`validateManualFarm`).

## 1. One rule for a positive number, and an area-only check

Files: apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts, apps/web/src/components/page/uploadData/manualFarm/useManualFarmForm.ts, apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.test.ts

- [x] 1.1 Extract from `positiveNumber` in `validateManualFarm` an exported pure
  `positiveNumberError(text: string, language: string): "required" | "number" | "positive" | null`
  (empty after trim → `required`; unreadable by `parseTextNumber` → `number`; not finite or
  `value <= 0` → `positive`), and make `positiveNumber` use it. Keep the literal
  `!Number.isFinite(value) || value <= 0`. Done when every existing `validateManualFarm` test passes.
- [x] 1.2 Add `validateArea(): boolean` to `useManualFarmForm`: it sets or clears **only** the
  `area` error (through `setFieldErrors(current => …)`) from `positiveNumberError(values.area, i18n.language)`,
  and returns whether the area is valid. Done when it leaves other errors untouched (1.3).
- [x] 1.3 Test (regression guard) in `ManualFarmModalForm.test.ts`: `positiveNumberError` returns
  `required` for `"  "`, `number` for `"abc"`, `positive` for `"0"` and `"-3"`, and `null` for
  `"2,5"` in `es` and `"2.5"` in `en`. Mutant: `--file src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts --find '!Number.isFinite(value) || value <= 0' --replace '!Number.isFinite(value) || value < 0' --test src/components/page/uploadData/manualFarm/ManualFarmModalForm.test.ts`.

## 2. The fields render a part of the form

Files: apps/web/src/components/page/uploadData/manualFarm/ManualFarmFields.tsx

- [x] 2.1 Add `part?: "all" | "area" | "data"` (default `"all"`). `"data"` builds the layout with
  the literal `formLayout(fields, showArea && part !== "data")`; `"area"` renders only the area
  field (`renderCore("area", true)`) without section headings, and nothing when `showArea` is
  false; `"all"` is unchanged. Row errors stay in `"all"` and `"data"`. Done when the desktop
  dialog renders as before (existing tests green) — covered by 4.5 and 4.6.

## 3. Two steps on a phone

Files: apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.tsx, apps/web/src/locales/es/manualFarm.json, apps/web/src/locales/en/manualFarm.json

- [x] 3.1 In `ManualFarmModalContent`: `const phoneSteps = fullScreen;` (that literal) and
  `const [step, setStep] = useState<"draw" | "data">(() => (initial.drawing ? "data" : "draw"));`
  (keep the literal `initial.drawing ? "data" : "draw"`). With `phoneSteps` false everything renders
  as today.
- [x] 3.2 Hide the panel not shown with `sx` `display: "none"` (never unmount it). Mount the map
  through a latch: `drawShown` becomes true in an effect once `mapReady && (!phoneSteps || step === "draw")`,
  and the map and "Mi ubicación" render on `showMap`, declared once with the literal
  `const showMap = mapReady && drawShown;`.
- [x] 3.3 Drawing step on a phone: the label (3.5), the drawing column as today, then
  `<ManualFarmFields … part="area" />` under the coordinates for a point. Footer: the geometry line
  as today, or, with a geometry but an empty area on a point, `manualFarm:missingFields` with the
  area's label; "Cancelar" and "Continuar" with `disabled={!canContinue}` (that literal), where
  `canContinue = hasGeometry && (farm.mode !== "point" || !!form.values.area.trim())`.
  `onContinue`: `if (farm.mode === "point" && !form.validateArea()) return;` then `setStep("data")`.
- [x] 3.4 Data step on a phone: the label, then `<ManualFarmFields … part="data" />`. Footer: the
  missing-fields count and its screen-reader list as today, "Volver al mapa" (`TEXT_BUTTON`, back
  arrow icon) and "Agregar"/"Guardar". In `submit`, after a refused row:
  `if (!row && phoneSteps && farm.mode === "point" && positiveNumberError(form.values.area, language)) setStep("draw");`
  (keep the literal `positiveNumberError(form.values.area, language)) setStep("draw")`).
- [x] 3.5 Step label: `<Box component="h3" tabIndex={-1} ref={stepLabelRef}>` with
  `manualFarm:steps:draw` / `manualFarm:steps:data`, styled with the theme's sizes
  (`config/typeScale.ts`), no `outline`. An effect that skips the first render scrolls the
  `DialogContent` to the top and runs `stepLabelRef.current?.focus();` (that literal) when `step`
  changes.
- [x] 3.6 Add `steps.draw`, `steps.data`, `actions.continue`, `actions.backToMap` to both locales
  with the texts of `design.md` D5. Done when `src/locales/locales.test.ts` passes.

## 4. Tests of the two steps

Files: apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.test.tsx

- [x] 4.1 Give `renderModal` a way not to wait for the map (e.g. an option `waitForMap: false`
  that awaits the dialog instead), and count the map stub's mounts (a `useEffect(() => { mounts += 1 }, [])`
  in the `DrawingMap` mock, reset in `renderModal`).
- [x] 4.2 Update the "ManualFarmModal on a phone" tests: press "Continuar" after drawing before
  typing or reading the count ("Faltan 5 datos.", the add button's description). The 1440 px test
  stays as is.
- [x] 4.3 At 375 px, a new farm: "Paso 1 de 2 · Dibuja" and "Continuar" are shown and no
  `textbox` named "Nombre productor" is accessible; with two vertices "Continuar" is disabled and
  the footer reads the geometry line. Mutant: `--file src/components/page/uploadData/manualFarm/ManualFarmModal.tsx --find 'disabled={!canContinue}' --replace 'disabled={false}' --test src/components/page/uploadData/manualFarm/ManualFarmModal.test.tsx`.
- [x] 4.4 At 375 px, close the square and press "Continuar": "Paso 2 de 2 · Datos", the fields,
  "Volver al mapa" and "Agregar" are shown, the map is not accessible, and
  `document.activeElement` is the step label. Mutant: `--find 'stepLabelRef.current?.focus();' --replace ';'` (same file and test).
- [x] 4.5 At 375 px, type the producer's name on the data step, press "Volver al mapa", then
  "Continuar": the coordinates list still has the square, the map stub mounted once, and the name
  is kept; then fill the fields and "Agregar" saves the polygon row. Mutant:
  `--find 'const showMap = mapReady && drawShown;' --replace 'const showMap = mapReady && (!phoneSteps || step === "draw");'`.
- [x] 4.6 At 375 px in point mode: place a point; the area field is on the drawing step,
  "Continuar" is off until it's typed, the data step has no area field. Mutant:
  `--file src/components/page/uploadData/manualFarm/ManualFarmFields.tsx --find 'showArea && part !== "data"' --replace 'showArea' --test src/components/page/uploadData/manualFarm/ManualFarmModal.test.tsx`.
- [x] 4.7 At 375 px, a point with area "abc" and "Continuar": still "Paso 1 de 2 · Dibuja" and the
  area says it needs a number; the data step's fields show no error afterwards. Mutant:
  `--find '!form.validateArea()' --replace 'false'`.
- [x] 4.8 At 375 px, editing a listed polygon farm: opens on "Paso 2 de 2 · Datos" with its values
  and the map stub not mounted; "Volver al mapa" mounts it with the farm's drawing. Mutants:
  `--find 'initial.drawing ? "data" : "draw"' --replace '"draw"'` and
  `--find 'const showMap = mapReady && drawShown;' --replace 'const showMap = mapReady;'`.
- [x] 4.9 At 375 px, editing a listed farm whose geometry can't be edited opens on
  "Paso 1 de 2 · Dibuja"; editing a listed point whose area is `"abc"` opens on the data step and
  "Agregar" goes back to the drawing step with the area marked. Mutant:
  `--find 'positiveNumberError(form.values.area, language)) setStep("draw")' --replace 'false) setStep("draw")'`.
- [x] 4.10 At 1440 px: no step label, no "Continuar", map and fields together, one "Agregar";
  resizing from 375 px on the data step to 1440 px shows the map and the fields together. Mutant:
  `--find 'const phoneSteps = fullScreen;' --replace 'const phoneSteps = true;'`.

## 5. Manual check (not automatable)

- [ ] 5.1 Not automatable: jsdom has no Google Maps. On a real phone (or 375 px device emulation
  with the real map), draw a polygon, continue, go back: the map keeps its position and size and
  the drawing; edit a listed farm: "Volver al mapa" opens the map framed on the farm. Record the
  result in the PR.
