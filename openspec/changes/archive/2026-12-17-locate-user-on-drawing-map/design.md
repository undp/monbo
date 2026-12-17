## Context

- The drawing modal (`apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.tsx`) owns the drawing; `DrawingMap.tsx` draws it with Maps JavaScript API overlays and moves the map when `focus.key` changes (`DrawingMap.tsx:46-47,131-135`).
- The map opens on the farm being edited, else the listed farms, else the country (`ManualFarmModal.tsx:174-183`).
- The upload step keeps its methods in a constant array and starts on "excel" (`FarmsUploadStep.tsx:71-76,182`). The array's order is also the arrow keys' order and the index used to focus a method (`:285-287,444-447,467`).
- The app has no use of `navigator.geolocation`, and no `Permissions-Policy` header that would block it (searched in `apps/` and `infra/`).
- "A phone" already means under the theme's `sm` breakpoint in this modal: it goes full screen there (`ManualFarmModal.tsx:78`).

Paths below are relative to `apps/web/src/components/page/uploadData/` unless they start with `apps/` or `src/` (`apps/web/src/`).

## Goals / Non-Goals

**Goals:** reach the farm with one press when standing on it; say how exact the position is; never let the position become farm data; keep the map usable when it fails.

**Non-Goals:** those of the proposal. Also no new dependency.

## Decisions

### 1. A hook with one state, next to the modal

New `manualFarm/useMyLocation.ts`:

```ts
export type MyLocation = { center: Coordinates; accuracy: number };
export type MyLocationState =
  | { status: "idle" }
  | { status: "locating" }
  | { status: "found"; location: MyLocation }
  | { status: "failed"; reason: "denied" | "unavailable" };
export const useMyLocation: () => {
  state: MyLocationState;
  locate: (onFound: (location: MyLocation) => void) => void;
};
```

`locate` sets `locating` and calls `navigator.geolocation.getCurrentPosition` with `{ enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 }`. `PERMISSION_DENIED` (code 1) is `denied`; code 2, code 3 and a browser without `navigator.geolocation` are `unavailable`. A new press clears the previous position, so an old mark never stays next to an error. It sits beside `useFarmDrawing.ts`, the modal's other hook, because nothing else uses it.

Rejected: `watchPosition` (it would keep the GPS on and move the mark while the user draws); caching the position with `maximumAge` (a press means "where am I now").

### 2. The map moves by a box, not by a zoom

`focus` becomes a union: `{ key; center; keepZoom? } | { key; bounds }`. With `bounds`, `DrawingMap` calls `map.fitBounds(bounds)`. The modal builds the box with the existing `drawingBounds({ type: "point", center }, Math.max(accuracy, 150))` (`src/utils/drawing.ts:684`): the accuracy circle fits whole, and a good fix doesn't zoom closer than 300 m across, about today's "Go" zoom.

Rejected: "Go"'s fixed zoom 17 for every position. A computer's position can be off by kilometres, and the circle would cover the whole map without showing its edge.

### 3. The mark is not part of the drawing

`DrawingMap` gets `location: MyLocation | null` and draws a `google.maps.Circle` (radius = accuracy, `clickable: false`, `zIndex: 0`) and an `AdvancedMarker` with a blue `Dot` (`clickable={false}`), as the map's other non-interactive overlays. `Dot` takes a colour, the drawing's yellow by default. The blue is a new `MAP_LOCATION_COLOR = "#1a73e8"` in `src/config/mapStyles.ts`, where map colours live; the dot keeps its white border.

### 4. The button and its line

New `manualFarm/MyLocation.tsx` exports two small components:

- `MyLocationButton`: `MyLocationIcon` and the text, white with a hairline (`SECONDARY_BUTTON`), 14 px, over the map's top right corner. The map has no control there: only the zoom shows (`DrawingMap.tsx:70-71`). It renders with the map (`mapReady`), as a sibling of `DrawingMap`.
- `MyLocationNotice`: under the map, before the instructions, so the map doesn't move. `locating` and `found` are 14 px text in a `role="status"` container that is always in the page, so a screen reader announces each change. `failed` is an MUI `Alert severity="warning"`, as the drawing errors.

Exact copy (`manualFarm.json`, `myLocation`):

| key | es | en |
| --- | --- | --- |
| `button` | Mi ubicación | My location |
| `locating` | Buscando tu ubicación… Si el navegador te pide permiso, acéptalo: se usa solo para centrar el mapa. Monbo no la recibe ni la guarda. | Finding your location… If your browser asks for permission, allow it: it is only used to center the map. Monbo neither receives nor stores it. |
| `found` | Estás cerca de la marca azul (precisión ± {{accuracy}}). La marca no es parte de la parcela: dibújala sobre la imagen. | You are near the blue mark (accuracy ± {{accuracy}}). The mark is not part of the farm: draw it on the image. |
| `denied` | El navegador no tiene permiso para usar tu ubicación. Actívalo en la configuración del navegador o del teléfono y prueba de nuevo, o mueve el mapa hasta tu parcela. | Your browser doesn't have permission to use your location. Allow it in your browser's or phone's settings and try again, or move the map to your farm. |
| `unavailable` | No pudimos obtener tu ubicación. Prueba de nuevo al aire libre, o mueve el mapa hasta tu parcela. | We couldn't get your location. Try again outdoors, or move the map to your farm. |

`howTo.steps.1`:
- es: "Presiona «Mi ubicación» si estás en la parcela, escribe su latitud y longitud y presiona «Ir», o mueve el mapa hasta ella."
- en: "Press “My location” if you are on the farm, type its latitude and longitude and press “Go”, or move the map to it."

`formatAccuracy(meters, language)` in `src/utils/numbers.ts` gives "12 m" or "2,4 km": metres rounded up with `Math.ceil` (at least 1), and from 1,000 m kilometres with one decimal, also rounded up, so the text never claims more than the browser gave.

Rejected: a dialog before the browser's own prompt. It is one more press each time, and the line shows at the same moment as the prompt.

### 5. The methods' order on a phone

`FarmsUploadStep` derives both from `useMediaQuery(theme.breakpoints.down("sm"))`:

- `methods`: `METHODS`, or with "manual" moved to the front on a phone. Every use of the array's order (`:287,432,444-447,467`) reads `methods`.
- the chosen method is `useState<Method | null>(null)`, and `method = chosen ?? methods[0].key`. A choice therefore survives a change of width, and the server's render (never a phone) fixes itself on hydration.

Rejected: hiding the file methods (proposal), and CSS `order`, which would leave the arrow keys in another order than the screen.

### Data, API and wiring

N/A: nothing leaves the browser. The position lives in the modal's state, which unmounts on close. The usage events are untouched. As today, Google serves the imagery of wherever the map is.

### Signal trace

N/A: no signal between stages or units.

## Hazards

- `manualFarm/DrawingMap.tsx`: listeners added once per overlay read the latest props through a ref (`:103-107`); the new overlay has no listeners. It has no tests today, so a small one with a fake map is added.
- `manualFarm/ManualFarmModal.tsx`: the map must not move as the content around it changes (comment at `:91`, `DrawingToolbar.tsx:48`). The notice goes under the map.
- `FarmsUploadStep.tsx`: `moveToGeoExcel` focuses a radio by its index in `METHODS` (`:285-287`). With another order on screen it would focus the wrong method: covered by a test on a phone.
- `manualFarm.json`: both languages must have the same keys (`src/locales/locales.test.ts`).
- `ManualFarmModal.test.tsx`: the map is a stub that records its props (`:20-26`), so the modal's tests check `focus` and `location`, and `DrawingMap.test.tsx` checks what the map does with them.
- `src/config/mapStyles.ts`, `src/utils/numbers.ts`: no known hazard; only additions.

## Risks / Trade-offs

- A position that arrives while the user is drawing moves the map under the pointer. They asked for it seconds before, and a misplaced vertex is visible and can be deleted.
- The browser may remember a denial and not ask again: the message points to the settings.
- The size of a phone held sideways is over 600 px: it gets the desktop order, with every method still there.
- The GPS can't be tested in jsdom or on this machine: the tests fake `navigator.geolocation`, and a check on a real phone after the deploy to dev stays as a manual step.
