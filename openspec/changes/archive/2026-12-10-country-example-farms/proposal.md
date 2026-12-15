## Why

Card 1's Excel example and card 2's GeoJSON example always carry the same five farms in Costa Rica (Heredia and Alajuela), whatever country is selected. In Colombia or Ecuador, a user who uploads the example to try Monbo sees every farm flagged at validation as «Fuera del país declarado», and the region column names a Costa Rican province. The example is meant to show a clean run in the user's country.

## What Changes

- The coordinates and the region of card 1's Excel example and card 2's GeoJSON example depend on the selected country:
  - Colombia: Excel in Caldas (Chinchiná), GeoJSON in Risaralda.
  - Ecuador: Excel in Loja (Catacocha), GeoJSON in Zamora Chinchipe.
  - Costa Rica: unchanged (Heredia and Alajuela).
- Each country's farms keep today's shapes (four small polygons and a point), moved to a coffee-growing area of that country.
- A country with no example places of its own gets Costa Rica's, as today.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `farm-upload`: one added requirement, «Example farms are placed in the selected country».

## Impact

- Web only: `apps/web/src/utils/uploadExampleFarms.ts`, `apps/web/src/utils/countryFiles.ts`, `apps/web/src/utils/countryFiles.test.ts`.
- Costa Rica's files stay byte-for-byte the same, so the default fixtures (`src/test/fixtures/upload-examples/`) don't change.

## Non-goals

- Card 3's examples: the KML is a static file (`public/files/examples/*/ejemplo-fincas-por-id.kml`) with Costa Rica's geometries, and its Excel is joined to it by ID, so both stay as they are.
- The static Shapefile example of card 2 keeps Costa Rica's geometries.
- Producer names, dates and quantities don't change.
- No example places for countries other than CO, EC and CR.
