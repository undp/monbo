## Why

On a phone, the most likely user is the owner standing on the farm, who wants to mark it (finding 14 of the December 2026 QA round). The drawing map opens on the whole country or on the listed farms, and the only ways to reach the farm are to drag the map or to type a latitude and longitude. On a phone, drawing is also the last of the four upload methods, under three that need files.

## What Changes

- The drawing map gets a "Mi ubicación" / "My location" button, on every screen size. It asks the browser for the position only when pressed, centres the map there and marks it in blue with a circle of the position's accuracy.
- While it searches, a line says what the position is used for. Then it shows the accuracy ("± 12 m"). If the permission is denied or there is no position, a message says what to do, and the map keeps working as today.
- The position only centres the map: it never adds a vertex, places the point or changes the farm. It stays in the page's memory while the modal is open.
- On a phone (under 600 px wide), "Dibujar en el mapa" is the first upload method and the selected one. The three file methods stay available after it.
- The first step of "How to draw?" mentions the button.

## Non-goals

- Hiding the file methods on a phone, as QA proposed: people also receive an Excel or a KML by chat or email.
- Adding a vertex or the point at the user's position. An error of 10 m per vertex distorts a small farm and changes its percentage.
- Following the user as they walk (`watchPosition`).
- Recording the "How to draw?" animations again. They show the map without the new button, and the steps they teach don't change.
- A place search on the map.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `manual-farm-entry`: the drawing map can go to the user's position.
- `farm-upload`: on a phone, drawing is the first method and the selected one.

## Impact

- `apps/web` only: the manual farm modal and its map, the upload step, `manualFarm.json` in both languages, `utils/numbers.ts` and `config/mapStyles.ts`.
- No API, contract, dependency, environment variable or calculation changes.
- The browser gives the position only over HTTPS or on `localhost`. The web's ingress already refuses insecure connections (`infra/terraform/apps/web.tf:56`).
