## [Unreleased]

## [2.1.3] - 2026-12-30

The geo-file import is more robust: it checks that a file's contents are the format its name declares, and the geospatial reader is limited to the formats the app uses. No calculation changes.

### Fixed

- A GeoJSON, KML, KMZ or zipped Shapefile whose contents are not that format is refused with the code `malformed_file` (400) before it is read
- The geospatial reader is restricted to the formats the app uses

## [2.1.2] - 2026-12-22

A refused farm upload now says which farm failed and why, and numbers that used to load wrong without a warning are refused (#304, #305). The start page's country dialog now picks the country and carries on with what the user pressed (#307). No calculation changes. Read the entry marked **Contract** if a script calls `POST /farms/parse` and reads its 400s.

### Changed

- Without a country, the dialog "Primero elige el país de producción" lists the countries as the start page's pills and asks to confirm with "Continuar en {país}" ("Continue in {country}"). It then sets the country and carries on with what opened it: stage 1 or 2's upload page, the page behind "Análisis", the template download, or the flow page a direct link asked for. "Cancelar", Escape, ✕ and a click outside only close it (#307). Before, the dialog only explained, and the user had to pick in "¿Dónde produces?" and press again
- A text number that doesn't follow the page language's rule (in Spanish a comma for decimals, `3,5` or `1.234,5`; in English a point, `3.5` or `1,234.5`) is an error of its Excel row that says how to write it, in the area and the production quantity too. The Spanish template's example row shows `48,5` and `5,57` (#304)
- A row of the upload list without errors says "Cargada" ("Loaded") instead of "Válida", because the polygons aren't validated yet, and the summary says "V de N cargadas" ("V of N loaded") (#304)
- The manual farm form says «Debe ser un número positivo y finito» ("Must be a positive, finite number") instead of «Debe ser mayor que 0» for a production quantity or area that is 0, negative or infinite (#305)
- The upload guide explains how to write numbers, that a polygon must end on its first coordinate, and what "Con error", "Excluida" and "Cargada" mean (#304, #305)

### Fixed

- **Contract:** a refused upload says which farm failed and why, in the page language, instead of "No se pudieron procesar los datos de las parcelas". Every 400 of `POST /farms/parse` answers `detail` as an object `{code, message, params}` (`ParseRefusal`) instead of a text, and the web translates each code (#304). Adds the codes `area_out_of_range` and `production_quantity_out_of_range` (#305)
- A number whose first group of thousands starts with zero is refused as a number in the wrong format: in Spanish `"0.500"` was read as 500 ha (#305)
- A negative or infinite area or production quantity is refused and marked in its row before validating. Before, an infinite value (a text of more than 308 digits) loaded with an empty area or quantity, and a negative area failed with a generic error. Zero keeps its meaning: an area of 0 takes the default 4 ha (#305)
- A polygon whose last coordinate differs from the first is an error of its Excel row, instead of a refusal at validation (#304)
- A refusal with coordinates out of range no longer leaves the upload page loading, and a text built from API params can no longer be broken by a param named like an i18next option, such as `lng` (#304, #305)

## [2.1.1] - 2026-12-18

Read **Downloads** before deploying if anyone reads Monbo's Excel or GeoJSON downloads with a script: a column and a property change name. No API route, model or calculation changes.

### Added

- The start page no longer preselects a country: "Empezar", the stage cards and "Descargar plantilla" ask for the country of production first, in a dialog that leads to "¿Dónde produces?" (#290). A direct link to a stage without a country also explains why it goes back to the start page, and the header's country selector no longer shows on the start page
- A "Mi ubicación" button on the map for drawing a farm centers it where the person is and shows how precise that position is; it never adds a vertex (#293). On a phone, "Dibujar en el mapa" is the first upload method and comes selected
- The totals row of the analysis results counts the farms without findings (green), with findings (red) and, when there are any, without data (gray); the map's layer selector shows the same counts (#294)

### Changed

- **Downloads:** the text the user writes about a result is called "Justificación" ("Justification" in English) instead of "Comentario" ("Comment"), on the screens, in the PDF report, in the Excel column and in the GeoJSON property (#294). The admin reserves the new names for upload fields, and the old ones are free
- The validation results table drops the "Origen" column (#294). `POST /farms/parse` still returns `origin`
- The upload templates, the upload examples and the Excel downloads share one look in Monbo's colors, with the same blue first row in every column and every column wide enough for its title (#294)
- The admin says what each locked thing means and what to do: a builtin field shows its state instead of three disabled switches, a category names its published and hidden layers and its locks link to the layers page, warning before unsaved changes are lost, and the usage page defines sessions, analyses and downloaded reports (#291)
- The territorial analysis map's legend shows the layer's opacity as a percentage (#291)
- The methodology page explains the percentage with a simpler worked example and a drawing of the whole farm, compares the two kinds of category in a table, writes the rule for a 0% threshold as "0%", and dates the consolidated text of Regulation (EU) 2023/1115 its EUDR articles were checked against (#292)
- The web app requires Node 24.15 or later (`engines`), which jsdom 31 needs; a test fails when a direct dependency needs a newer Node 24 than the floor (#298)
- Update `i18next` to 27 and `react-i18next` to 18. A date or any value with a `/` interpolated in a text now shows as written (#297)
- Update `jsdom`, the web tests' DOM, to 31 (#297)
- Update Next.js to 16.5.1 and other web dependencies (#279), FastAPI to 0.168.1, uvicorn to 0.57.0, httpx to 0.29.0 and geopandas to 1.2.1 (#284), `earthengine-api` and `geemap` in the offline raster job (#135), `concurrently` (#112), the CI actions (#251) and the Terraform `azurerm` provider to 5.16.0, with no infrastructure changes (#146)

### Security

- Update vulnerable transitive development dependencies of the web app: `vite` (under `vitest`) to 8.3.8 and `cross-spawn` (under `eslint`) to 7.1.2 (#296)
- Update `minimatch`, under `exceljs`, in the web app (#279)
- Update `opentelemetry-api` in the API to 1.45.2 (#110) and `tornado` in the offline raster job to 6.6.1 (#111)

## [2.1.0] - 2026-12-15

It changes things that 2.0.1 users or API callers may depend on: the analysis routes move to `/layer_analysis` without aliases, the stage 2 pages change URL, `GET /maps` drops two fields and the deforestation threshold goes from 2 % to 0 %. It brings per-country layer categories, the EUDR report (undp/monbo#192), per-country upload fields (undp/monbo#236) and the design review of December 2026.

Read the entries marked **Breaking**, **Numbers** and **Contract** before deploying. In the EUDR entries, the unit (EUDR-1 to EUDR-14) is named. On each environment's layer share, run `tools/layers-ops/layers-ops.sh <env> texts` **before** the deploy and `periods` after it (`docs/suggested_deployment.md`)

### Added

- Group each country's layers into categories (`<CC>/categories.json`): Deforestation, Protected areas, Agricultural frontier or any other the country's admin creates. A category has a name, a description, an icon and color, a polarity (`avoid`: being inside the layer is the finding; `required`: being outside it is), a threshold and its own result wording, and says whether its layers compare two years (`temporal`). `GET /categories` lists the selected country's categories, and every layer names its `categoryId` (required in `GET /maps`; a layer without one is a Deforestation layer). A layer whose category is missing or disabled is hidden from the public app
- Layers that mark what is allowed (`required` categories, such as an agricultural frontier) are painted green, and their percentage is always the part of the farm inside the layer, on the screens, in the report and in the downloads ("% dentro de la capa" / "% inside the layer") (#286)
- The admin manages its country's categories at `/admin/categories` (`GET`/`POST /admin/categories`, `PUT`/`PATCH /admin/categories/{category_id}`), with a live preview of how a result will read. A category's polarity and `temporal` can't change while it has published layers, and the reserved ids (`deforestation`, `new`) can't be taken. Each layer picks its category in the layer form, and a published layer can't be moved to another one. `AdminLayer` adds `category_id`, `category_enabled`, `category_issue` and `layer_issue`, so the admin says why a layer isn't shown to the public
- Layers of a category that doesn't compare years (`temporal: false`) are created without `baseline` and `compared_against`
- Every farm carries its `origin` (the upload method and, for a file, its name) from the upload to the results, so the stage 1 table says where each polygon came from. The API only echoes it back: it is never stored nor written to the usage events
- The methodology page explains every category of the selected country and lists its layers, which the start page no longer does
- **Contract, EUDR-1 (#193):** every layer reports the period of loss it covers (`periodStart`, `periodEnd`), its dataset version (`datasetVersion`) and its release date (`datasetReleaseDate`), each `null` when the source doesn't say. `GET /maps` returns them in camelCase, `index.json` stores them as `period_start`, `period_end`, `dataset_version` and `dataset_release_date`, and the admin validates, stores and edits them. `GET /config` adds `monboVersion`, the deployed version. After deploying, edit GFW (id 0) and TMF (id 1) of each country in the admin: period `2021-01-01` to `2023-12-31`, versions `GFC-2023-v1.11` and `TMF v1_2023`
- **Contract, EUDR-3 (#195, closes #188):** a farm's production date is a validated day or a range, as the due diligence statement asks (art. 9(1)(d)). `POST /farms/parse` takes an optional `productionDateEnd` and accepts `yyyy-mm-dd` and `dd/mm/yyyy` (always day first); any other text, or an end before the start, answers 400 with the farm's ID. `FarmData.productionPeriod` (`start`, `end`) replaces `productionDate`. The upload templates add an optional "Fecha fin producción" column, the geo files add `productionDateEnd` (`FECHA_FIN`), and the manual form adds an end date. The report and the exports write the date or the range
- Compare each temporal layer's coverage with the production period (EUDR-4, #196): the farm sheet and the layer's map page add "Cobertura incompleta" with the gap in months when the production ends after the layer's `periodEnd`, and say so when the layer doesn't report one. The line is informative: it doesn't change a result
- The report's methodology says that the report gives a technical finding and that the conclusion about the risk belongs to the operator (EUDR-5, #197)
- Mark a farm smaller than one pixel of a layer as "No evaluable a N m" in that layer (EUDR-6, #198), whatever its ratio, for instance 40 m² on 30 m pixels. The API's ratio doesn't change: the web reads it as a kind of "No data", so it never counts as "Sin pérdida detectada", and a category whose only layers without data are smaller than a pixel reads "No evaluable". The report, stage 2 and the exports show the label, and the report prints areas below 5,000 m² in m²
- Give every successful analysis a run ID (EUDR-7, #199), generated in the browser and kept only in `DataContext`. The report prints it on the cover ("ID de análisis") with the analysis date, time and UTC offset and the Monbo version, in every page's footer and in the PDF metadata and the ZIP comment. Each layer's scope page shows the dataset version and release date instead of "Fecha de publicación: N/D", and satellite maps say the image is Google's and its capture date isn't available
- **Contract, EUDR-8 (#200):** `POST /polygons_validation/validate` adds the `polygon_with_holes` inconsistency (with `data.holes`) to the discriminated union, and the farm is `NOT_VALID`, because TRACES rejects holes. A farm with a geometry error (self-intersection, empty polygon, holes) never enters the territorial analysis, which used to return "Sin dato" for it with "Todos". Stage 2 hides the farms left out and the report doesn't list them; the analysis keeps `excludedFarms` in `territorialAnalysisParams`
- **Contract, EUDR-11 (#203):** `POST /polygons_validation/validate` takes an optional `country` per farm and returns `countryAlerts` (`outside_declared_country` or `crosses_border`), comparing the farm with the boundaries of every country (Natural Earth admin-0 1:50m, public domain, `apps/api/app/data/country_boundaries.geojson`, regenerated by `apps/web/scripts/generate-country-bounds.py`). The alert shows in the stage 1 table and on the farm's sheet in the report; it doesn't block or change `NOT_VALID`. Changing the country after validating discards the stage 1 validation
- Add two targets to the offline job `tools/update-gfw-tmf` (EUDR-12, #204): GFW and TMF masked with the 2020 forest of JRC GFC2020 V4, which count loss only where there was forest at the end of 2020 (a pixel counts if any part of it is forest). Monbo doesn't generate or publish those layers: each country's admins do, as new layers. Layers 0 and 1 and the ratio don't change
- Test the ten EUDR regression farms as acceptance cases (EUDR-13, #205): an API test states per farm what the API must answer (loss, smaller than a pixel, the 4 ha of the points, each country alert, F10's self-intersection) and a web test renders the whole PDF report for them. The "Casos" sheet of `regression_farms.xlsx` is rewritten to match
- Add an EUDR block to the scope and limits section of `/documentation`, in Spanish and English, that says what the report gives and doesn't give as evidence, citing Regulation (EU) 2023/1115 by article (EUDR-13, #205)
- Each country's admin configures its upload fields at `/admin/fields` (#271): turn on, require, order and label (Spanish and English) the region, association and documents, and add custom fields (text, number, date or link). They apply to the Excel template, the geo files, the manual form, the farm details, the report and the exports. They are stored in `<CC>/fields.json`; a country without that file keeps today's fields
- **Contract, upload fields (#271):** add `GET /fields` and `GET`/`POST`/`PUT`/`PATCH /admin/fields`. `POST /farms/parse` checks each farm against its country's fields, and custom values travel in `attributes`
- Delete custom upload fields, categories without layers (never `deforestation`) and hidden layers in the admin, after a confirmation (#271): `DELETE /admin/fields/{key}`, `/admin/categories/{id}` and `/admin/layers/{id}`. A deleted entry keeps its ID reserved forever, and deleting a layer removes its rasters and metadata
- Comment each polygon's result in stage 2 (#249). The comments appear in the PDF report and in the Excel and GeoJSON downloads, and never leave the browser otherwise
- The PDF report adds a summary page when it has two or more polygons, also as `00-resumen.pdf` in the ZIP files (#283)
- The category editor, the raster section and the methodology say which pixels (the 1s or the 0s) make a finding, and the editor shows it on a grid of pixels (#234)
- The admin's usage page filters by country and exports the events as CSV and the page as a PDF (#222)

### Changed

- Stage 2 ("Análisis territorial") moves from `/deforestation-analysis` to `/territorial-analysis` (and `/territorial-analysis/upload-data`). The old URLs answer a permanent redirect (308) to the new ones, keeping the language prefix, the sub-path and the query string, so bookmarks and shared links keep working. The web's i18n namespace `deforestationAnalysis` becomes `territorialAnalysis`, and the generic components, hooks and state lose the deforestation name (`LayerResultsTable`, `useVisibleDataForAnalysisPage`, `territorialAnalysisResults` in `DataContext`, …). Usage events keep the `deforestation-analysis` module value
- **Breaking:** the analysis routes move from `/deforestation_analysis` to `/layer_analysis`: `POST /layer_analysis/analyze` (it was `/deforestation_analysis/analize`), `POST /layer_analysis/generate-image` and `GET /layer_analysis/tiles/{country}/{map_id}/dynamic/{z}/{x}/{y}.png`. The old routes are removed without aliases and answer 404. The schemas are renamed `AnalyzeBody`, `LayerResults` and `FarmLayerResult` (they were `AnalizeBody`, `MapData` and `FarmDeforestation`), with the same fields, so the JSON is unchanged. The frontend's build-time overrides are now `NEXT_PUBLIC_LAYER_ANALYSIS_URL`, `NEXT_PUBLIC_LAYER_ANALYSIS_TILES_URL` and `NEXT_PUBLIC_LAYER_ANALYSIS_IMAGE_GENERATION_URL`; the `NEXT_PUBLIC_DEFORESTATION_ANALYSIS_*_URL` names are no longer read
- The web is redesigned after the v2 mockup:
  - one start page (`/`) that asks for the country and shows the three steps; `/home` redirects to it;
  - the flow runs as three stages under one header with a stepper. Stage 1 shows one table with a status per polygon and lets the user add polygons after a validation. Stage 2 picks the subset of polygons and the layers on one page, starts nothing until "Analizar", and shows the results by category. Stage 3 chooses the farms and layers and previews the report on one page;
  - buttons, modals, notices, the loading screens, the download menu, the map controls, the admin login, the admin (with a left sidebar) and the methodology page share the new look. Icon-only buttons have an accessible name.
- The web classifies every result in one place, by the layer's category: a `required` layer's finding is `1 − value`, a `null` result (or an unknown category) reads "No data", never a pass. The results table, its counters, the map, the PDF report and the Excel and GeoJSON exports all use it
- The PDF report and the Excel and GeoJSON exports speak of each layer's category instead of deforestation: one page per farm and layer with the category's wording, and a cover without results
- **Breaking:** raster ingestion no longer assumes a forest-loss mask: its messages speak of the layer's pixels (value 1), and the ingestion codes `nodata_is_loss` and `no_loss_pixels` are renamed `nodata_is_positive` and `no_positive_pixels`
- The web's Spanish copy is neutral Spanish with `tú`, for Colombia and Ecuador
- **Layers (EUDR-2, #194):** the report and the screens label each layer with the period its raster measures (`periodStart`–`periodEnd`) instead of its `baseline`–`comparedAgainst` years: GFW and TMF go from "2020–2023" to "2021–2023". A layer with years and no coverage dates, such as the national ones, reads "Período de cobertura: no informado por la fuente".
- **Numbers, EUDR-5 (#197):** the deforestation threshold goes from 2 % to 0 % in dev and prod (`DEFORESTATION_THRESHOLD_PERCENTAGE`, `infra/terraform/apps`, `apps/api/.env.template`): any loss above 0 in any layer reads "Requiere verificación". The default category's result wording goes from "Libre de deforestación" / "Con deforestación" to "Sin pérdida detectada" / "Requiere verificación". Countries that already store the category keep their wording: change the labels in `/admin`. A category without its own threshold inherits the global one
- **Numbers and contract, EUDR-10 (#202):** a point without an area, or with area 0, is analysed as 4 ha, the value TRACES assigns, instead of 1 ha. `POST /farms/parse` marks it `areaEstimated` and the report says "Área supuesta: 4 ha, no declarada"; the Excel and GeoJSON exports leave it out. A point of more than 4 ha is a geometry error (`point_area_over_limit` in `POST /polygons_validation/validate`). `POST /layer_analysis/generate-image` takes `pointRadiusMeters` (above 0 and up to 10,000 m, required for a point, ignored for a polygon) and draws the analysed radius instead of a fixed 50 m
- The GeoJSON export follows the TRACES file format (EUDR-9, #201): every farm carries `ProductionPlace` (its ID), coordinates are rounded to 6 decimals without duplicate vertices, rings stay closed, the file is compact and the textual `coordinates` property is gone. The app warns when a file goes over the 25 MB TRACES accepts per statement. TRACES was not available to test: the acceptance is the unit tests against its published rules and a manual review of an exported file
- The manual drawing no longer adds holes (EUDR-14, #214): "Agregar hueco" and "Borrar hueco" are gone, the help and its animation don't mention them, and `/documentation` says that a polygon with holes is a geometry error. Farms from files can still bring holes, and the map shows them
- The PDF report is redesigned (#231): the cover shows an aerial photo without polygons, the Monbo and UNDP logos, "ID de análisis" with the run ID, the title, the categories it includes and a row with the association, country, analysis date and Monbo version, without a table of contents, a count of polygons or results. Every other page carries the logos in its header and only the page number and the run ID in its footer. The table of layers used is never split across two pages, and numbers and dates follow one format per language ("960,5 kg", "14 feb 2025")
- `/documentation`: an invalid geometry is left out of the analysis instead of being shown as "N/D", and every link to the validation section reads "Validación de polígonos" (EUDR-13, #205)
- **Breaking, contract (#281):** `GET /maps` no longer returns `contentDate` and `publishDate`, and the admin refuses (422) an alias with a year. The web composes the name from the alias and the coverage period ("GFW 2021–2023"). Empty layer texts are hidden instead of reading "N/D"
- A farm has no findings in a category when no layer flags it and at least one clears it, even if another layer has no data; it reads "Sin dato" only when no layer has a result (#246)
- In Spanish the app says "parcela" instead of "finca", as Regulation (EU) 2023/1115 does (#278). The template's column is "Coordenadas parcela", and files with "Coordenadas finca" are still read
- The upload step lists one block per file, with its state, its farms and an errors panel (#282), and asks before an upload discards an analysis (#280)
- The upload templates and the Excel and GeoJSON examples are generated in the browser for the selected country (#271, #274)
- The report preview is generated on entering stage 3, and the download dialog is a single list of formats (#283). "Reports requested" in the usage page now counts those previews
- The validation and results tables, the footers, the maps and the drawing form follow the design review (#208, #280), and the app has one keyboard focus ring and one set of color roles (#285)
- The report downloads are named `monbo-report.pdf` and `monbo-reports.zip` (#181)
- The header and the report use UNDP's official logo (#222)

### Fixed

- An Excel that can't be read is listed with its reason (#287): a damaged or password-protected file left the upload on "Leyendo…" forever, and a blank one disappeared. An Excel whose first sheet is blank says that only the first sheet is read
- An Excel with an empty example row (row 3) no longer loses its first farm, and IDs repeated within a file are marked on their rows (#275)
- An ambiguous number written as text in a GeoJSON ("1.200") is an error instead of reading as 1.2, and an attribute spelled with different capitals keeps its value (#271, #277)
- A percentage below 100% is never shown as "100%" (#174)
- The production date no longer shows one day early in the report west of UTC (#175)
- The exports write the farm's area as a number and the production date as a day, as the EUDR system expects (#187)
- A layer whose index entry has an invalid type is hidden, with its reason in the admin, instead of answering 500 for the whole country (#176, #187)
- Layer texts follow the language chosen after an analysis, and in-app links keep the chosen language (#177, #233)
- Deleting a row in stage 1 also clears its errors from the file (#179)
- The results page survives a missing or rejected Google Maps key (#178)
- The sample reports' GeoJSON links point to production (#182)
- The analysis map no longer lists a farm with no result (N/A: invalid polygon, outside the layer's coverage, unreadable layer) as deforestation-free: it goes to its own "No data" tab, shown when there is one. Every view now decides "deforestation-free" with one rule (a result at or below the deforestation threshold), so a farm with `0 < value ≤ threshold` is deforestation-free in the results table, its counter, the map and the PDF. The table cell and its counter used `value === 0` and the PDF used `value > 0`, so the free counter now includes those farms and they read "Def. Free" instead of "< 2% Def."
- The testing-environment notice is shown in the flow header and on the start page, instead of the bottom bars, which the redesign removed
- `POST /farms/parse` answers 400 for a GeoJSON ring whose last point differs from its first, as it already did for WKT (EUDR-8, #200)
- The report writes the pixel size of a layer that can't be assessed the same way in the layer's chip and its note (EUDR-13, #205)

## [2.0.1] - 2026-11-26

### Fixed

- `GET /health` reports the API's version (it always said `0.1.0`). It reads the FastAPI app's version, which every release bumps with the version files

### Changed

- Production pulls its images with its managed identity (`monbo-prod-pull`, which holds AcrPull on `monboprodacr`): `registry_admin_enabled` is off in `prod`, so the registry's admin user is turned off

## [2.0.0] - 2026-11-25

### Added

- Add a layers admin at `/admin` to create and edit deforestation layers, upload their rasters and publish or hide them, protected by a long passkey per country. The `/admin` API routes only exist when `ADMIN_SESSION_SECRET` is set and `MAPS_ROOT` has the per-country layout (see below)
- Guide the admin's raster upload in steps (select the file, upload and validate, and publish the layer when it isn't published yet), showing the progress of each phase, with a Cancel button. Ingestion jobs report their `phase` and validation `progress`, and `DELETE /admin/jobs/{jobId}` cancels a job before its raster is activated
- Validate uploaded rasters (one integer band, a CRS, only 0/1/nodata values, with a hint when the values look like loss years), convert them to Cloud Optimized GeoTIFFs, verify the conversion pixel by pixel and store them under versioned filenames (`<stem>-v<version>.tif`) without overwriting previous ones
- Add the `enabled` and `version` fields to the layers index. `GET /maps` lists only enabled layers and returns each layer's `version`, which the frontend adds to tile URLs. A layer created in the admin starts at version 0, so its first raster is `v1`
- Add the `MAPS_ROOT` environment variable to the API to read the layers from another directory (by default the Git-tracked `app/maps`), and report it in `/health`
- Add a seed command (`uv run python -m app.modules.layers.seed`) that prepares a layers root from the Git-tracked layers
- Add a 10-farm regression suite and a parity script (`uv run python -m tests.regression.parity`) that compares the results of two deployed APIs
- Add a landing page to choose the analysis country first: one card per country with layers, with its silhouette, and a "Your country could be next" card that opens `NEXT_PUBLIC_CONTACT_URL` (hidden when unset)
- Add a country selector to the header. The country can change until a deforestation analysis exists; after that, changing it asks to start over
- Give each country its own layers and its own admin. Layers live in one folder per country under `MAPS_ROOT`, with a country registry (`countries.json`) holding each country's passkey hash. Manage countries with `uv run python -m app.modules.admin.countries add|list|rotate|disable|enable` (in Azure, `./azure/deploy.sh countries …`); changes apply without a restart
- Add `GET /countries` (the countries with at least one published layer) and a `country` filter to `GET /maps`. The landing page and the header selector use them
- Add a migration command (`uv run python -m app.modules.layers.migrate_countries`) that builds the per-country layout from the flat one, copying GFW and TMF into each country, and `tests.regression.parity --mapping` to compare both layouts
- Add unit tests to the web (Vitest, `pnpm test` in `apps/web`, also run by the root `pnpm test`): the formatting and domain helpers, upload validation against the real upload templates, en/es translation parity and the hooks that read the analysis data. CI runs them in the frontend job, renamed `Tests, type-check, lint, build` (it was `Type-check, lint, build`; the `dev` and `main` rulesets require the new name, see `docs/branch_protection.md`)
- Cover the web's context providers with unit tests: the analysis data (layer polling, analysis invalidation, the stored country, the flow kept across a language change), the admin session, and the report preview and downloads with their PDF worker client
- Accept farms with holes and farms of several parts (MultiPolygons), in WKT and GeoJSON. A MultiPolygon is one farm, with one ID and one declared production. Its area and deforestation ratio cover all its parts, and holes count for neither: loss inside a hole doesn't count, and a farm inside another's hole doesn't overlap it. The geometry type is read from the coordinates, so `Polygon` and `MultiPolygon` are interchangeable in the upload template. The maps draw every part with its holes empty, the vertex tables name each vertex's part and ring, each report image holds all of a farm's parts, and the GeoJSON and Excel downloads write a farm of several parts as a `MultiPolygon`. An Excel download reports a farm whose coordinates don't fit a cell, instead of cutting them
- Add a documentation page at `/documentation`, opened from a book button beside the language selector in the header, on every page. It explains to the app's users, in Spanish and English, how polygons are validated, how a farm's area is measured and how the deforestation percentage is calculated. It states the overlap and deforestation thresholds loaded from `GET /config`. Its text is Markdown in `apps/web/src/content/documentation/`. `docs/polygon_area_calculation.md` now explains the area calculation
- Add three more ways to give Monbo the farms, next to the Excel template: a geo file (GeoJSON, KML, KMZ or a Shapefile in a `.zip`) whose features' attributes carry each farm's data under fixed names (the EUDR ones, those of Monbo's own GeoJSON download, short Shapefile names or the template's headers; a help panel lists them); a geo file joined by ID to the production Excel, for files that only place the farms, like a Google Earth KMZ (an Excel with coordinates is rejected there, so a farm is never placed twice); and farms added one by one, drawn on the map (a polygon, with holes and several parts, or a point with its area) with their data filled in a form. The upload step shows the four ways as cards, without numbers since any of them can be used, each one saying when to use it and how. Each card has its own upload control and example files that upload as they are, and option 3 has its own Excel template without coordinate columns. A short animation in the manual entry shows how to draw. Below the map, it lists the latitude and longitude of each vertex as it is drawn. Vertices, or the point, can also be added at known coordinates with "Add point". All of them mix in one list of farms to upload, which says how many polygons and points it holds and, for each problem, what to do about it. The API reads geo files at the new `POST /farms/import`, reprojected to WGS84, with holes and MultiPolygons kept

### Changed

- The documentation page is shorter and adds a first section, "Farm upload" (`/documentation#upload`): the four ways to upload farms and when to use each, the accepted formats and geometries, and where a point farm's area comes from. Each section starts with an "In short" box and keeps worked computations and edge cases in collapsible "More detail" blocks. The deforestation section explains that both areas of the percentage are measured with Gauss's area formula (the shoelace formula), with diagrams and the 300 m² piece of its example worked out. The area section says that the hectares are measured on the ellipsoid, not with that formula. The web adds `remark-directive` for the summary and details blocks
- The frontend's API types are generated from the API's OpenAPI instead of written by hand. The API commits its contract as `apps/api/openapi.json` (admin routes included), the frontend generates `src/api/schema.d.ts` from it with `openapi-typescript`, and `pnpm contracts` regenerates both; CI fails when either is stale. The contract now matches the responses: the ingestion job routes declare their models, a farm's `polygon` and the polygon validation's inconsistencies are unions discriminated by `type` (including the `empty_polygon` kind the frontend didn't know), and fields every response includes are required. The JSON the API returns doesn't change
- The overlap and deforestation thresholds are configured only on the API (`OVERLAP_THRESHOLD_PERCENTAGE`, new `DEFORESTATION_THRESHOLD_PERCENTAGE`) and published at the new `GET /config`; the frontend loads them at startup instead of reading its own `NEXT_PUBLIC_OVERLAP_THRESHOLD_PERCENTAGE` / `NEXT_PUBLIC_DEFORESTATION_THRESHOLD_PERCENTAGE`, which are removed
- In Azure, the API reads its layers from an Azure Files share mounted at `/mnt/maps`, in its own resource group with a delete lock, share soft delete and daily backups. `azure/deploy.sh storage` creates it, and the API app is rendered by `azure/render_api_app.py` instead of `azure/monbo-api-app.yml`
- The API image runs as uid/gid 10001
- The module cards move from `/` to `/home` ("Home" and the logo in the header go to the landing page), and the module pages send the user to the landing page when no country is selected
- The layers admin needs the per-country layout and uses one passkey per country (`ADMIN_PASSKEY_HASH`, from earlier builds of this release, is ignored), and each admin only sees and edits their country's layers. Each country numbers its layers from 0, so `POST /deforestation_analysis/analize` and `POST /deforestation_analysis/generate-image` take a `country` in the body, and tiles move to `/deforestation_analysis/tiles/{country}/{id}/…` (the country is optional in the body with a flat root). The admin form no longer asks for countries. A flat root (like the Git-tracked `app/maps`) is still served, read-only
- In Azure the share holds the per-country layout at `/mnt/maps`. `./azure/deploy.sh seed` fills it from the Git-tracked layers (emptying it first after a confirmation), for a new environment or to start one over
- The deforestation modal and the deforestation upload page no longer have a country selector: they list the selected country's layers
- The upload templates no longer have a country column; every farm gets the selected country. An older file's country column must be empty or name the selected country; a file with farms in another country is rejected
- The API's production image shrinks from 1.69 GB to 647 MB: it no longer installs the system GDAL and compilers it never used (rasterio and pyogrio bundle their own GDAL), only `libexpat1`; dependencies install from prebuilt wheels only (`uv sync --no-build`). The dev image drops them too (2.48 GB → 1.4 GB)
- Merging into `dev` deploys the `dev` environment in Azure (`.github/workflows/deploy.yml`), as a managed identity trusted only for GitHub's `dev` environment (no stored Azure credentials), with automatic rollback of failed deploys
- Add a `prod` environment, deployed from `main`: merging a release or a hotfix into `main` deploys `prod` with the same workflow, once the repository variable `DEPLOY_PROD` is `true` (until then the job is skipped). `prod` has its own Terraform files (`envs/prod.*`), GitHub Environment (limited to `main`), deploy identity and Terraform state account (`monboprodtfstate`), so it can live in another subscription. It runs in East US (`eastus`). Each environment now names its state account in its tfvars. `docs/suggested_deployment.md#production` lists what the Azure access must allow and the setup procedure
- Each environment lives in one resource group, with nothing that needs more than Contributor on it: production in the group UNDP granted (East US), and `dev`, its test environment, in the same layout in `monbo-dev` (moved from `eastus2` to `eastus`). Terraform reads the group (`TF_VAR_resource_group_name`, set per environment like the subscription and not committed) and no longer creates resource groups, the data group's delete lock or role assignments: an administrator grants Contributor on the group to the deploy identity and AcrPull on the registry to the pull identity, and the apps pull with the registry's admin user until then (`registry_admin_enabled`). The daily share backup is optional and off (`share_backup_enabled`). The Terraform state is in each environment's group (`monbodevtfstate`, `monboprodtfstate`) and is read with its account key, which `infra/lib.sh` exports; `infra/bootstrap.sh <group> <state-account> [location]` creates the group only when it is missing. `dev` is rebuilt from nothing (its layers are seeded again, with new passkeys). `docs/suggested_deployment.md` has the procedure, the grants, what the layers lose without the lock and the backup, and how the old `dev` was removed
- The Azure environment is declared in Terraform (`infra/terraform/`, stacks `platform` and `apps`, one `envs/<env>.tfvars` per environment) and deployed with `infra/deploy.sh <env>`. `azure/deploy.sh`, `render_api_app.py` and `deploy.env` are removed: seeding the share and managing countries move to `tools/layers-ops/layers-ops.sh <env> seed|countries`. The container registry's admin user is off (the apps pull with a managed identity), logs go to a declared Log Analytics workspace, and the development environment is rebuilt as `dev` under new names (`monbo-dev-*`), so its URLs change. The Azure subscription is no longer in any repository file (`ARM_SUBSCRIPTION_ID`)
- The repository moves to `apps/` and `tools/`: `monbo-api/` is now `apps/api/`, `monbo-front/` is `apps/web/`, and `scripts/update-gfw-tmf/` is `tools/update-gfw-tmf/`. Package, image, Container App and CI job names don't change
- The PDF report renders in a Web Worker, so the page no longer freezes while it is generated. The report page fetches its images once and shares them between the preview and both downloads, and pre-renders the complete report once the preview is shown, so "Download" saves it at once. On the reference report (50 farms × 3 layers, production build): preview 34.3 s → 8.7 s, complete download 43.7 s → 0.04 s, separated download (ZIP) 395 s → 7.5 s
- `POST /deforestation_analysis/generate-image` returns a JPEG (about 5× smaller than the previous PNG), so the complete PDF goes from 42 MB to 17 MB. The API fetches each farm's satellite image from Google Static Maps once for all layers (an in-memory cache of 10 minutes), keeps rasters open between requests and draws the images in threads: a report makes one Google call per farm instead of one per farm and layer
- The report's fonts (Roboto, Apache 2.0) are served by the frontend instead of `fonts.gstatic.com`, and the cover image is lighter
- `NEXT_PUBLIC_MAX_REQUESTS_FOR_SATELLITE_BACKGROUND_AT_DEFORESTATION_IMAGE_GENERATION` counts distinct farms, which is what costs Google calls, instead of farm × layer pairs
- The deforestation analysis table no longer shows the "EU Official" chip in the first layer's header; the column keeps its light blue background
- The overlap percentage in the polygon validation is the overlap's area divided by the smaller farm's area, instead of by the two farms' union. A farm inside another, or nearly inside, now scores close to 100% and is flagged HIGH; before, a small farm inside a large one could stay valid. Overlap percentages shown in the table and the Excel download go up for the same data. The threshold (`OVERLAP_THRESHOLD_PERCENTAGE`) and the HIGH cut (above 80%) don't change
- Reports of more than 1000 farm pages (selected farms × layers with a result) are delivered only as a ZIP with one PDF per farm, built farm by farm while a card centered on the page shows the percentage and the farms done, with a Cancel button. Their preview shows the first farm. Before, the preview of a report of about 3500 pages (500 farms × 7 layers, or 1000 × 4) ran the tab out of memory and nothing could be downloaded; 1000 farms × 5 layers now download in about 3 minutes (~245 MB)
- Selecting farms for the report stays responsive with 1000 farms (a click blocked the page for 300–430 ms), and the result tables no longer re-render every row on each change or mouse move
- An upload with many invalid rows shows its first 5 errors and one notice with the count of the rest, instead of one notice per row
- The report preview says when the report is above the satellite background limit (`NEXT_PUBLIC_MAX_REQUESTS_FOR_SATELLITE_BACKGROUND_AT_DEFORESTATION_IMAGE_GENERATION`, 90 farms on `dev`) and its maps go without the satellite image, instead of showing them on the solid green background without explanation
- The deforestation percentage of a farm is the share of its area on loss pixels: each loss pixel counts by the part of it inside the farm, measured in the raster's CRS. Before, every loss pixel the farm touched counted whole (`pixels × pixel_size² / area`, capped at 100%), which over-estimated small farms and those with loss along their edge. For example, a farm of 2.73 ha with 66.7% of its area on loss showed 100%, and in a 500-farm upload 3 to 6 farms per layer were flagged above the 2% threshold by a loss pixel that only grazed their edge. In the 500-farm upload used to check the change (GFW, TMF and both MAATE layers) every percentage stayed equal or went down; a percentage can go up where a layer's real cells are larger than its nominal `pixel_size` (IDEAM's are 929.6 m², not 900), since the layer's `pixel_size` no longer enters the calculation. `/analize` is not slower. The method is documented in `docs/deforestation_calculation.md`
- A polygon farm's `details.path` (one ring) is replaced by `parts`, a list of `{exterior, holes}`, in `/farms/parse`'s response and in what `/polygons_validation/validate` and `/deforestation_analysis/analize` receive; an overlap's `paths` is replaced by `parts` too. The API returns exteriors counter-clockwise and holes clockwise, and a farm's `center` is now a point inside it (its centroid when that lies inside, as for every farm before). The web and the API must be deployed together
- The upload step no longer starts the validation or the analysis when a file is dropped: files and manual farms are added to a list, which the user reviews and sends with the step's button. The template download moves into the cards that use it, so polygon validation has one step and the deforestation analysis two (layers, then farms)

### Fixed

- The buttons that continue the flow (Analyze deforestation, Prepare report, Generate report, Download) stay on the right of the bottom bar in every environment. Without the testing-environment banner, as in production, they moved to the left
- The map's deforestation layers and the report's maps draw each loss pixel where the raster puts it. They were off by up to one pixel (about 13 m up and to the left around a test farm in Ecuador), because the raster was resampled twice: first onto a Web Mercator grid of its own, then onto the tile or image. They are now reprojected in one step onto the tile's or image's grid, using the raster's overviews at low zoom. The deforestation percentages didn't change: they never used that drawing. Tiles are also faster at every zoom (a z6 tile of a raster without overviews: 2.8 s → 0.4 s). Browsers may keep showing cached tiles for up to a day
- In the report's maps, the farm's outline is drawn above the deforestation (it was hidden under it where the loss crosses the farm's edge), as on the web map
- The report's maps no longer cut off tall farms at the top and bottom: `POST /deforestation_analysis/generate-image` returns 640×420 images (they were 500×500), in the aspect ratio of the map box on the farm page, which shows them whole
- A farm with an invalid polygon (for example, one that crosses itself) got a negative deforestation ratio, which the web showed as deforestation-free. Its ratio is now empty (N/A), as is that of an empty polygon
- The polygon validation no longer fails with a 500 when two farms overlap and also share an edge, when two tiny farms only touch, or when a polygon has a single vertex. Farms that only share an edge or a vertex are not an overlap, and a single-vertex polygon is reported as an invalid geometry
- A GeoJSON polygon with holes was read as one self-intersecting ring, and a WKT polygon with holes was analysed as its outer ring, with a deforestation ratio that was too low. Polygons with holes are now read with their holes, in both formats (see Added)
- Show layer names, aliases and considerations in the page's language (they were always in English)
- Keep retained farms and report selections aligned with the analysis country, and ignore analysis responses from an earlier country or layer selection
- Accept only `https:` and `mailto:` links for the landing page contact button
- The separated reports download no longer fetches every image again (it made up to 300 image requests and took minutes), and the report preview no longer regenerates itself when the page's state changes
- The report's satellite background no longer turns off from 34 farms with 3 layers
- Show an error with a "Retry" button when the report preview can't be generated, instead of a blank page
- With a 1% overlap or deforestation threshold, percentages above it lost their decimal (1.4% showed as "1%", 10.5% as "10%"). Values above a threshold now show as many decimals as the threshold has, and at least one, in the tables, the map and the Excel and GeoJSON downloads
- The "below the threshold" label follows the page's language ("< 0,5%" in Spanish, not "< 0.5%")
- An admin session configured to last more than about 24.8 days (`ADMIN_SESSION_TTL_MINUTES` above ~35,790) no longer ends right after logging in: the browser fires a longer timer at once, so the sign-out now waits in steps until the real expiry
- The Excel downloads of the polygon validation and the deforestation analysis put most values under the wrong headers. From the sixth column on, each value sat one header off: the country under "Region", the region under "Coordinates format", and so on, and the overlap percentage was merged in a document link column. The rows follow the upload template's columns again:
  - the coordinates are written as GeoJSON, with their format and geometry type;
  - the country column the template no longer has is dropped;
  - quantity and area are numbers.

  A download can now be uploaded again: the deforestation download kept only 2 of the template's 3 header rows, so its first farm was read as the example row, and a decimal quantity like 1200.5 was rejected in Spanish
- A layer an admin enabled took up to five minutes to show up for users who already had the app open (the web only fetched the countries and layers on load and every five minutes). The web now fetches them again when the user returns to the tab or the window, and the deforestation modal and the deforestation upload page fetch the layers when they open, at most once every 30 seconds per list
- A farm of more than about 20 ha crossing the equator with opposite latitudes (for example −0.008° to +0.008°) blocked the whole upload with a projection error, made the polygon validation fail with a 500 (it was enough for two farms to overlap that way) and got no deforestation ratio. Farm areas are now measured on the WGS84 ellipsoid (geodesic area) instead of through Albers projections. Areas stay the same: over 1,000 random farms from 0.1 to 1,000 ha, the largest difference is 0.91 m² (0.0007%). A coordinate outside WGS84 (a latitude beyond ±90° or a longitude beyond ±180°), which Shapely accepts but has no area on the ellipsoid, is now rejected on upload with a 400 naming the range, instead of giving a farm with no area that the validation accepted

### Security

- Read uploaded Excel files with SheetJS 0.20.3, installed from SheetJS's CDN, instead of `xlsx` 0.18.5 from npm, which is vulnerable to prototype pollution and ReDoS and has no fixed version on npm. Date cells no longer carry a spurious 45-second offset
- Update vulnerable transitive dependencies (`brace-expansion`, `tmp`, `yaml`, `@babel/runtime`, `mdast-util-to-hast`, `source-map-js`, `@humanfs/node`), override `uuid` (under `exceljs`), whose parent pins a vulnerable version, and update the root's `concurrently` to 10.0.6, which brings a patched `shell-quote`
- Stop logging the Google Maps API key and request signature: the satellite image's debug line logged the full request URL, and an HTTP error from Google logged its message, which contains that URL. Both now log only the request's parameters or the status code
- Turn on secret scanning with push protection and CodeQL code scanning for the repository (`docs/branch_protection.md`)
- Update Next.js to 16.4.5, fixing two unauthenticated remote code execution advisories and a Server Actions denial of service, and `undici` (under `jsdom`, tests only) to 8.12.4
- Update the API's Pillow to 13.0.0, fixing its image decoder advisories (the API's rendered images are unchanged), and `certifi`, `dnspython` and `black` to their patched versions. The previous `certifi` trusted emSign root certificates whose intermediate keys were compromised
- Update the vulnerable transitive dependencies of the GFW/TMF update script (`pillow`, `certifi`, `pyasn1`, `tornado`, `msgpack`)

### Other

- Remove Next.js build output that was committed by mistake under `monbo-front/monbo-front/.next/`
- Document how layers are managed (`docs/maps.md`), the Azure deployment (`docs/suggested_deployment.md`) and trying the admin locally (`docs/onboarding.md`)

## [1.5.1] - 2025-05-12

### Added

- Create decorator for measuring method times at API

### Changed

- Improve performance of generating random IDs for farms
- Improve performance of parsing farm coordinates string
- Improve performance when calculating polygons areas
- Move farms generation to a helper method
- Move GeometryCalculator helper class to another folder

### Fixed

- Show "testing environment" warning on all pages and use the enviromental variable in all cases
- Make region attribute optional when parsing farms data at API
- Make area column optional when uploading excel file

### Other

- Add new enviromental variables to azure container apps YML template file

## [1.5.0] - 2025-05-07

### Added

- Add new `NEXT_PUBLIC_SHOW_TESTING_ENVIRONMENT_WARNING` enviromental variable to frontend for customize showing the "testing environment" warning at homepage
- Add new `NEXT_PUBLIC_MAX_REQUESTS_FOR_SATELLITE_BACKGROUND_AT_DEFORESTATION_IMAGE_GENERATION` enviromental variable to frontend for customize the max number of images that can be requested to include a satellite background at generated images for deforestation PDF report. The goal was avoid the performance degradattion.

### Changed

- Make `area` column optional in excel file uploading. If not provided for point type farms the system will assume a default area of 1 hectare.
- Hide toolbar when previewing the deforestation PDF report with `react-pdf/renderer` library
- Handle both languages (English and Spanish) when uploading and downloading excel files and templates. Also parse it's content (float values) based on the language selected at the frontend.
- Refactored frontend code to move page components to appropiate folders
- Simplified the route for generating deforestation images for PDF report. The previous route was `/deforestation_analysis/map_generation/generate-for-polygon`. The new route is `/deforestation_analysis/generate-image`

### Fixed

- Exclude invalid shapely polygons for overlap detection to avoid shapely errors
- Hide links from PDF previewer to avoid the user navigating away from the app
- Solve duplicated component keys react error

### Other

- Updated packages versions at frontend
