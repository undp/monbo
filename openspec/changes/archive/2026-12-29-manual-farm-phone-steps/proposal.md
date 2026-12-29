## Why

On a phone the drawing dialog is one long column: the toolbar, a map half the screen tall, the tip,
the coordinates and, at the very bottom, the farm's fields. Users draw the farm, see "Agregar" off
and "Faltan 5 datos." in the footer, and don't realise the fields are further down. Splitting the
dialog into "draw" and "fill in the data" makes the second part impossible to miss.

## What Changes

- Below 600 px the drawing dialog has two steps, each with a visible label:
  - **Paso 1 de 2 · Dibuja:** toolbar, map, "Mi ubicación", tip, notices and coordinates. The
    footer has "Cancelar" and the primary "Continuar", off until the farm is drawn (and, for a
    point, until it has an area). The footer only says what the drawing still lacks.
  - **Paso 2 de 2 · Datos:** the farm's fields. The footer has "Volver al mapa" and the primary
    "Agregar" ("Guardar" when editing), with the one-line "Faltan N datos." count.
- A point's area moves to step 1, under the map, because it sets the circle drawn on the map.
- Going back to the map keeps the drawing and every value typed.
- Editing a farm whose drawing can be edited opens on step 2. Editing one whose geometry can't be
  edited, and adding a new farm, opens on step 1.
- Changing step moves the focus to the new step's label and scrolls the dialog to the top.
- From 600 px up the dialog is unchanged: the map and the fields side by side, one "Agregar".

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `manual-farm-entry`: the layout sentence of "A farm can be added manually" (fields "under the map
  on a phone") and "On a phone the drawing map is taller and the missing data is one line" change;
  a new requirement describes the two steps on a phone.

## Non-goals

- No change from 600 px up, nor on tablets above 600 px.
- No change to the drawing tools, the validation rules, the fields or what is sent.
- No step indicator beyond the label (no progress bar, no swipe between steps).
- The area of a polygon farm is not asked for (it stays computed), as today.

## Impact

- Web only: `components/page/uploadData/manualFarm/ManualFarmModal.tsx`, `ManualFarmFields.tsx`,
  `ManualFarmModalForm.ts`, `useManualFarmForm.ts`, their tests, and `locales/{es,en}/manualFarm.json`.
- No API, contract, environment variable or dependency change.
