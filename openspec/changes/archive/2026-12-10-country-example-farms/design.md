## Context

`apps/web/src/utils/uploadExampleFarms.ts` defines the example farms once, for Costa Rica: `EXAMPLE_REGION = "Heredia"` (`:20`), the card 1 coordinates `COORDINATES` (`:53-72`, four polygons and a point around -84.12, 10.04) behind `OPTION_1_FARMS` (`:76-83`), and `GEOJSON_REGION = "Alajuela"` (`:95`) with `GEOJSON_COORDINATES` (`:98-104`, around -84.38, 10.09) behind `GEOJSON_FARMS` (`:107-116`). `OPTION_3_FARMS` (`:86-89`) has no coordinates: card 3's geometries come from the static KML.

`apps/web/src/utils/countryFiles.ts` builds the files: `buildCountryFile(file, { fields, country, t, language })` (`:232-260`) already receives the selected country, but uses `GEOJSON_FARMS` (`:239`) and `EXAMPLE_FARMS[file]` (`:41-44`, `:257`) regardless of it. Validation in module 1 flags a polygon outside the declared country («Fuera del país declarado», `locales/es/polygonValidation.json:11`).

## Goals / Non-Goals

**Goals:** card 1's and card 2's examples inside the selected country for CO, EC and CR; CR unchanged.

**Non-Goals:** card 3, the static Shapefile, other countries.

## Decisions

1. **Places as an offset of today's shapes.** `uploadExampleFarms.ts` keeps today's CR literals and adds `EXAMPLE_PLACES: Record<string, { region: string; geojsonRegion: string; offset: [number, number]; geojsonOffset: [number, number] }>` for `CO` and `EC`. A place's coordinates are today's CR coordinates plus its offset, rounded to 4 decimals (about 11 m), for both the GeoJSON-text and the WKT cells of card 1 and the GeoJSON geometries. Offsets move the CR anchors (card 1: -84.126, 10.042; card 2: -84.39, 10.095) to:
   - CO card 1: -75.610, 4.985 (Chinchiná, Caldas), region «Caldas»; CO card 2: -75.640, 4.880, region «Risaralda».
   - EC card 1: -79.640, -4.050 (Catacocha, Loja), region «Loja»; EC card 2: -78.960, -4.070, region «Zamora Chinchipe».
   - *Rejected — new hand-drawn polygons per country:* more literals to keep valid; the shifted shapes are already valid, closed rings of about 1 ha.
2. **Functions instead of constants.** `option1Farms(country: string | null)` and `geojsonFarms(country: string | null)` return the farms for a country, falling back to CR (today's constants) for null or an unknown code. `OPTION_1_FARMS` and `GEOJSON_FARMS` stay exported as the CR values, so existing imports and fixture tests keep working. `countryFiles.ts` calls the functions with `country`.
3. **Card 3 untouched.** `OPTION_3_FARMS` keeps «Heredia»: its KML is Costa Rica's, and a region from another country would contradict the joined geometries.

Data shape, API contract, cross-stack wiring: N/A — web-only generation of example files.

Signal tracing: N/A — no signal.

## Hazards (Step 2b)

- `apps/web/src/utils/uploadExampleFarms.ts` — the CR literals are pinned by the default fixtures (`farm-upload`, «with the default configuration, the farms SHALL be read with the same values as the default example fixtures»); CR must be byte-identical. Evidence: `countryFiles.test.ts:60` («fills the default option 1 example like the static one»), `uploadExamples.test.ts:334-347`.
- `apps/web/src/utils/countryFiles.ts` — `exampleRows` is shared by card 1 and card 3 (`EXAMPLE_FARMS`); only card 1 changes. Evidence: `countryFiles.ts:41-44`.
- `apps/web/src/utils/countryFiles.test.ts` — tests use `CR` (`uploadExamples.test.ts:53`); new tests add CO, EC and an unknown code. No other known hazard.
- Rounding: offsets in floating point produce long decimals (`-75.61800000000001`); round to 4 decimals or the cells differ from what a person would write.

## Risks / Trade-offs

- [A shifted polygon could fall outside the country's boundary used by validation] → The anchors are well inside each country (more than 30 km from any border); a manual check on `dev` validates each country's example once (task 3.2).
