## Why

The person most likely to use Monbo on a phone is standing on the farm and draws one parcel (user, 22 Dec 2026). At 375×812 the drawing dialog is full screen, but its map is only 300 px tall, and its footer lists every missing field ("Faltan datos: Nombre productor, Fecha producción (inicio), Cantidad producción, Unidad cantidad producción, Tipo de cultivo.") in about 180 px. The instructions say "Haz clic" and "haz clic derecho" on a touch screen, where there is no click or right-click (measured on `dev`, 22 Dec 2026).

## What Changes

- Below 600 px the drawing map takes half of the screen's height, never less than 300 px.
- Below 600 px the footer says how many fields are missing in one line ("Faltan 5 datos."); the full list stays in the footer's status for screen readers and as the button's description.
- On a touch screen (no hover, coarse pointer) the drawing instructions, the "Cómo dibujar" steps and the coordinates hint say "Toca" instead of "Haz clic", and deleting a vertex is explained with "Borrar vértice" instead of a right-click.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `manual-farm-entry`: on a phone the map is taller and the missing data is one line; touch screens get touch wording.

## Impact

- `apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.tsx`, `HowToDraw.tsx`, `DrawingCoordinates.tsx`, a new `hooks/useTouchScreen.ts`, `locales/{es,en}/manualFarm.json`, `src/test/viewport.ts` and tests.
- Desktop is unchanged.
- No API, contract or environment change.
