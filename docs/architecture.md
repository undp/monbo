# Architecture and infrastructure

How Monbo is deployed, how its pieces talk to each other, how the API reads the
deforestation rasters, and how each country administers its own layers, categories,
upload fields and report types. Step-by-step
procedures live elsewhere and are linked from each section:
[suggested_deployment.md](suggested_deployment.md) (deploying),
[maps.md](maps.md) (managing layers) and [onboarding.md](onboarding.md) (running it
locally).

## The big picture

Monbo has two applications and no database:

- **monbo-front** (Next.js) serves the pages. It holds the user's analysis in the
  browser only: nothing about farms is stored on the server.
- **monbo-api** (FastAPI) parses the farm files, validates polygons, runs the
  deforestation analysis, serves the map tiles and draws the report images.

The server-side state is two sets of files, and neither holds farm data:

- **The per-country configuration**, under `MAPS_ROOT`: the country registry and, for
  each country, its deforestation layers (rasters and metadata), its layer categories
  (`<CC>/categories.json`), its upload fields (`<CC>/fields.json`) and its report types
  (`<CC>/reports.json`). In Azure that is an Azure Files share; locally it is a folder.
- **The anonymous usage events**, one JSON line per step under `USAGE_DIR` (in Azure,
  `usage/` on the same share). An event carries a per-tab session ID, the country,
  counts and the report type's id when it is not EUDR, never farm data, file names or
  IPs (`docs/maps.md`, "Usage events").

```mermaid
flowchart LR
  browser([Browser])

  subgraph group["Resource group monbo-dev (prod: the group UNDP granted)"]
    subgraph env["Container Apps environment monbo-dev-env · apps stack"]
      front["monbo-front<br/>Next.js · port 3000"]
      api["monbo-api<br/>FastAPI · port 8000 · 1 replica"]
    end
    pull[Pull identity<br/>AcrPull, granted by an administrator]
    acr[(Container Registry<br/>platform stack)]
    logs[Log Analytics<br/>platform stack]
    share[("Azure Files share 'maps'<br/>mounted at /mnt/maps · platform stack")]
  end

  gmaps[Google Maps Platform]

  browser -- "pages and JS" --> front
  browser -- "REST calls and map tiles<br/>(NEXT_PUBLIC_API_URL)" --> api
  browser -- "base map" --> gmaps
  api -- "SMB mount: reads layers,<br/>admin writes" --> share
  api -- "satellite background<br/>of report images" --> gmaps
  acr -.->|images, via pull identity| front
  acr -.->|images, via pull identity| api
  env -.->|logs| logs
```

The browser calls the API directly: the frontend container only serves pages and
static files, it doesn't proxy API calls. That is why the API's URL is a
`NEXT_PUBLIC_` variable.

The API owns the contract between the two: its OpenAPI document, committed as
`apps/api/openapi.json`. The frontend's types for every request and response are
generated from it into `apps/web/src/api/schema.d.ts` (`pnpm contracts` regenerates
both), and CI fails when either file is out of date. Product settings both sides need,
such as the overlap and deforestation thresholds, are set on the API too, and the
frontend reads them from `GET /config` (`config/runtime.ts`, which throws if a threshold
is read before they load). Only the pages that read them wait for it:
`RuntimeConfigBoundary`, a server wrapper around the client `RuntimeConfigGate`, shows a
loading screen, or an error with a retry, in place of the body of every flow page
(below the flow header), the methodology page (`/documentation`) and the whole admin
(`/admin`, its login included). The root layout doesn't wait, so the start page and the
flow header render on the server. In the flow, `FlowLayout.tsx` renders the header
first, then `RequireCountry`, then the boundary around the page. The boundary gives its
own loading and error states a `TranslationsProvider` that loads only `common`, so on
`/documentation` and `/admin` it wraps the page's own `TranslationsProvider` and never
sits inside it: the provider nearest the page must be the page's, with its namespaces.
That response also carries
`monboVersion`, the deployed Monbo version: the same value as `FastAPI(version=...)`
and `GET /health`, so a release bumps it in the usual places and nothing else. The PDF
report prints it on its cover and as the PDF's creator. Settings that depend on the
country are read when a country is selected: its report types, each with its upload
fields, come from `GET /reports?country=CC`. The chosen report's fields drive the upload
template, the readers and the examples, and the fields of the report the farms were
parsed with drive the farm details, the report and the exports (`docs/maps.md`, "Upload
fields" and "Report types"). `GET /fields` only serves tabs opened before report types.

## Azure resources

Everything is declared in Terraform under `infra/terraform/`, in two stacks per
environment ([infra/README.md](../infra/README.md) explains the code,
[suggested_deployment.md](suggested_deployment.md) the procedures): `platform` (the
layers, the registry and the logs; applied by hand) and `apps` (the Container Apps;
applied by `infra/deploy.sh` on every deploy). Each environment is a pair of
`envs/<env>.tfvars` and `envs/<env>.backend.hcl` files per stack.

**One resource group per environment.** Production runs in the one existing group UNDP
granted, where the operators only hold Contributor: they
can't create groups, assign roles or create locks. `dev` is prod's test environment, so
it has the same layout in its own group, `monbo-dev`: what `dev` deploys is what `prod`
runs. In both, Terraform creates no group, lock or role assignment; an administrator
grants the identities their roles once
([suggested_deployment.md](suggested_deployment.md#the-administrators-grants)).

The names below are `dev`'s (`prod` replaces `dev` with `prod`). The storage account
and the registry can't have hyphens: Azure only allows lowercase letters and digits in
those globally unique names. Both environments run in East US (`eastus`).

| Resource | Stack | What it does |
|---|---|---|
| Storage account `monbodevtfstate` | `infra/bootstrap.sh` | The Terraform state of both stacks. Read with its account key (operators may not get a data role on it); versioning and 30-day soft delete. |
| Storage account `monbodevdata` and share `maps` | platform | 10 GiB SMB share, TLS 1.2+, soft delete for 14 days, `prevent_destroy`. Holds the per-country layout ([maps.md](maps.md#per-country-layout)). |
| Container Registry `monbodevacr` (Basic) | platform | Holds the `monbo-api` and `monbo-front` images, tagged with the Git commit. Its admin user is off in both environments (`registry_admin_enabled = false`). It is turned on only while the pull identity lacks AcrPull, for example after the `apps` stack is recreated. |
| Log Analytics workspace `monbo-dev-logs` | platform | The apps' logs, kept 30 days. |
| Managed identity `monbo-dev-deploy` | platform | What GitHub Actions deploys as (OIDC, no secret). Contributor on the group, granted by an administrator. |
| Container Apps environment `monbo-dev-env` | apps | Shared network for both apps; sends their logs to Log Analytics. It also registers the share as environment storage `maps`, which the API's volume refers to. |
| Managed identity `monbo-dev-pull` | apps | Both apps pull their images with it. It holds AcrPull on the registry, granted once by an administrator. |
| Container App `monbo-api` | apps | 1 CPU / 2 GiB, external HTTPS ingress to port 8000, **exactly one replica**. Startup and readiness probes on `/health`, liveness on `/health/live`. Mounts the share at `/mnt/maps` and sets `MAPS_ROOT` to it. |
| Container App `monbo-front` | apps | 0.5 CPU / 1 GiB, external HTTPS ingress to port 3000, one replica, startup probe on `/api/health`. |

Both apps are defined in `infra/terraform/apps/api.tf` and `web.tf`. Terraform owns
them entirely: a setting changed in the portal shows up in the next plan and is
reverted by the next deploy.

**What protects the layers.** There is no delete lock and no Azure Backup, because both
need more than Contributor. The storage account and the share carry Terraform's
`prevent_destroy`, deleted shares can be undeleted for 14 days, and `seed` takes a
snapshot before it empties the share. The layers in Git can always be seeded again; the
admin's edits and the usage events since the last snapshot can't. A UNDP administrator
can add a lock on the storage account and the role that allows the daily backup
(`share_backup_enabled`); see
[suggested_deployment.md](suggested_deployment.md#the-administrators-grants).

**Configuration and secrets.**

- **API:**
  - Container App secrets: the Google Maps key and signature secret, and
    `ADMIN_SESSION_SECRET`. They come from `TF_VAR_*` variables (never from the
    repository) and are referenced by environment variables.
  - `ADMIN_ALLOWED_ORIGIN` is set to the frontend's URL.
- **Frontend:**
  - It is built once with placeholders (`__NEXT_PUBLIC_API_URL__`…).
  - At start, `apps/web/entrypoint.sh` replaces them with the container's
    environment variables, so the same image runs in any environment.
  - Its Google Maps key is exposed to the browser by design.

The share is mounted with `uid=10001,gid=10001`: the API image runs as that user,
and `chmod` isn't possible on Azure Files. Details, first-time setup and rollback are
in [suggested_deployment.md](suggested_deployment.md).

### Why the API runs as a single replica

Several things live in the API process's memory:

- the lock that serializes writes to the share;
- the cached registry and indexes;
- the login rate limit;
- the single raster ingestion slot.

A second replica would have its own copies and could corrupt the share or run two
ingestions at once. Don't scale the API out while the admin is enabled.

### What survives what

| Event | Effect |
|---|---|
| New revision or restart of the API | Layers, admin edits and ingestion job history are on the share and stay. An ingestion that was running is marked failed ("interrupted by restart") and its staging file is deleted. |
| `terraform destroy` of the apps stack | Deletes the apps. The share and the registry stay. |
| Someone deletes a file on the share | Restore it from a share snapshot (`seed`'s, or one taken by hand), or seed the Git layers again. With `share_backup_enabled`, from the vault's daily snapshot. |
| Someone deletes the share | Undelete it within 14 days (soft delete). |

## How farms come in

The upload step of "Polygon validation" and "Deforestation analysis" shows one card
per way to add farms (`FarmsUploadStep`). The cards build one list of farms, and the
user sends it with the step's button. When the country publishes more than one report
type, a section of its own above the cards, «¿Qué tipo de informe quieres generar?»
(`ReportTypeSection`), holds the «Tipo de informe» select (`ReportTypeSelect`).
The upload templates are generated in the
browser from the chosen report's upload fields (`utils/uploadTemplate.ts`, see
"In the template and the Excel reader" in `docs/maps.md`); none is served. So are
the Excel examples (methods 1 and 3) and the GeoJSON example (method 2)
(`utils/countryFiles.ts`, see "In the upload examples" in `docs/maps.md`). Only the KML and the
zipped Shapefile are static, in `public/files/examples/` with the sample reports, and
card 2 offers the Shapefile only when it uploads under the chosen report's fields. The
default templates (the ones before per-country fields) are test fixtures in
`src/test/fixtures/upload-templates/`: the generated default must equal them in rows 1
to 3, and the API's regression suite reads the Spanish one. The examples made with
the default fields are test fixtures too, in `src/test/fixtures/upload-examples/`.
`scripts/generate-upload-examples.py` reads the main template fixture, writes the
option 3 template next to it, the Excel and GeoJSON examples to the examples fixtures,
and the KML and Shapefile to `public/files/examples/`; the tests upload every example.
The script is out of step with the template today (it places the coordinate columns
one column too far left; undp/monbo#276), so don't run it until that is fixed: recent
changes edited the fixtures and the examples by hand.
A test (`utils/publicFiles.test.ts`) fails if an upload template is put back in
`public/files/`, or an `.xlsx` or `.geojson` in `public/files/examples/`. The list
lives in the page (`useUploadSources`), so it survives the loading screen. Each source
yields the rows
`/farms/parse` takes (`FarmRow`, the Excel template's keys):

| Source | How its rows are made |
|---|---|
| **Excel template** | `loadExcelFileFarmsData`: coordinates as WKT or GeoJSON in a cell; columns, required columns and custom values follow the chosen report's fields |
| **Geo file** (GeoJSON, KML, KMZ, zipped Shapefile) | `POST /farms/import` reads it, then `geoFeaturesToFarmRows` reads each feature's attributes by the chosen report's upload fields (`geoAttributeColumns` in `utils/geoAttributes.ts`): the producer, area, documents and enabled production fields by fixed names (`geoAttributeMappings`: EUDR, Monbo's own GeoJSON download, short Shapefile names, the template's headers), the enabled region and association, and each enabled custom field by its key or labels, into `attributes` (see "In the geo file reader" in `docs/maps.md`) |
| **Geo file + Excel** | The Excel, joined to the features by ID (`joinRowsWithGeoFeatures`); an Excel with coordinates is rejected, so a farm is never placed twice; a KML placemark's name is its ID when it has none |
| **Manual farm** | Drawn in `ManualFarmModal` on Google Maps, with our own drawing tool (Google's Drawing Library is gone), and its fields filled in. It can have several parts but no holes: the toolbar offers "Agregar parte" and "Borrar parte", never a hole, because a farm with holes is a geometry error (`polygon_with_holes`) left out of the analysis. The ring being drawn is always a new part. `utils/drawing.ts` checks every edit against the API's rules (no ring touches another, parts apart) and orients the rings as it closes them. Its model still carries holes (`Part.holes`), because the listed farms it shows as references can bring them. The form's fields are the country's upload fields, custom ones into `attributes` (see "In the manual farm form" in `docs/maps.md`) |

`utils/uploadSources.ts` keeps each source's rows and errors. It sends every row
together, in list order, and rejects an ID found in two sources, naming both. An ID
repeated inside one file is caught earlier, in the list: an Excel with coordinates and
a geo file read from its attributes mark each listed row that shares its ID with
another listed row of the same file (`repeatedIds`), and a geo file joined to an Excel
has its join's own check. `/farms/parse` keeps its check of repeated IDs as a
backstop.

A source's errors (`sourceErrors`) are its whole-file problems plus the problems of
the rows still listed. An Excel (option 1) and a geo file read from its attributes
(option 2) keep each row's problems apart, in the same order as their rows
(`RowProblems`, `utils/rowProblems.ts`): its validation errors, a feature's API
issues and the mandatory attributes it lacks, and the other-country message when it
names a country other than the selected one (one message per country). Deleting a
row (`removedRows`) drops its problems, so deleting the rows with problems clears the
file's error and lets it upload, also after the file is read again. A repeated ID
inside the file is not stored with the rows' problems: `rowMark` and `sourceErrors`
compute it from the rows still listed, so deleting all but one of the rows that share
an ID clears the others' marks. A geo file's
missing data counts only its listed features (`sourceMissing`). Whole-file problems
(a geo file the API rejected, an Excel with coordinates joined to a geo file) and a
geo file joined to an Excel (option 3, whose join lists no row when anything fails)
stay until the file is removed or fixed.

**An Excel without coordinates on option 1 is never listed.** When no row of an Excel
dropped on option 1 has coordinates, the reader returns one file error naming it
instead of a missing coordinate per row (`withoutCoordinates` on the source), and
`useUploadSources().addExcelFiles` leaves it out: it resolves to
`{ added, withoutCoordinates }`, the listed keys and the files it left out
(`addGeoFiles` and `addGeoFileWithExcel` resolve to the listed keys). A short error
notice, "fincas.xlsx no tiene coordenadas", closes by itself after 6 seconds, and the
step shows, under option 1's drop zone, one warning line per such file with a button
"Usarlo en «Archivo geográfico + Excel»". The button selects option 3, focuses it and
puts the file in its Excel zone: it waits there for the geo file, or is joined at
once when option 3 already has one. The lines belong to option 1's last drop and show
only while option 1 is selected; "Quitar todos" and a change of country remove them. Such an Excel is almost always option 3's production
data, so the step takes it there instead of rejecting it.

**A file with any error uploads none of its farms.** The list keeps that rule and
shows it (`utils/uploadSources.ts`):

- `rowState` gives each listed row its state: `valid` when its file can be uploaded,
  `error` when it has problems of its own (`rowMark`), `excluded` when it has none but
  its file can't be uploaded. A drawn farm is always valid.
- `rowCounts` gives a set of sources' listed farms and their valid ones (those of the
  uploadable sources). The method cards' pill and the drop summary use it: "5
  cargadas" in the success colour, or "0 de 5 cargadas" in the warning colour when a
  file of that method can't be uploaded. The step's summary counts only valid farms.
- `sourceProblemLines` gives a source's problems in `sourceErrors`' order (the
  file's own first, then its rows' in order), each marked with the template that fixes
  it when it is a required column the file lacks (`missingColumnErrors`: the
  coordinates template for option 1, the one without coordinates for an Excel joined
  to a geo file).

The list is one block per file (`SourceBlock`), in the order the files were added,
and one "Dibujo" block for the drawn farms, after the files. A block's header names
the file and its farms or its first problem, carries the file's actions ("Ver errores
(N)", attach or remove the Excel, remove the file) and its non-blocking notices (a
farm on the template's example row 3) in the warning colour. "Ver errores (N)" opens
and closes the file's errors panel (`UploadErrorsPanel`) inside the block: one line
per problem, up to 100 (`MAX_PANEL_LINES`), then "Y N problemas más". A missing column
reads "Falta la columna obligatoria «X»." followed by a "Descargar plantilla" link that
downloads the chosen report's generated template, in the header and in the panel.
Adding a file with errors (or attaching an Excel that leaves the source with errors)
opens one notice, "N errores en <archivo>", which closes by itself after 6 seconds
(the `autoClose` option of `openSnackbar`); a file without errors, a geo file whose
only problem is missing data (`isOnlyMissingData`) and a re-read after a country
change open none. Only the step's button keeps the old summary: an upload it refuses
(an ID in two sources) shows at most 5 error notices plus a count of the rest.

When a drop has been read, the method's drop zone summarizes it under its call to
action ("03_fincas.xlsx · 5 parcelas" or "3 archivos · 12 parcelas" with a check, or
"… · 0 de 5 cargadas" in the warning colour), until those files leave the list or the next drop
replaces it, and the page scrolls to the block of the first file the drop listed
(`revealElement` in `utils/scroll.ts`: smooth, or a jump under reduced motion; the
block's scroll margin keeps it clear of the sticky header). Opening the page with a
list already there neither summarizes nor scrolls. "Quitar todos" asks first, in
`DropAnalysisModal`'s warning style, when the list has more than one source (files or
drawn farms); with one it removes it at once.

Each block's table (`FarmRowsTable`) has the columns ID, Productor, Cultivo,
Producción, Tipo and Estado ("Cargada", "Con error" or "Excluida"; "Cargada" is a
`valid` row, not called "Válida" because the farm is only validated in step 3); the
upload list has no origin column, since the block names the file, and neither has the results table. Cultivo
and Producción show only when at least one listed farm has a value for them, and a
farm without one reads "—" (see "Farms without production data" in `docs/maps.md`). It marks
each row that has problems of its own with an icon in its ID cell and a tint: the
warning icon and background when the row only lacks mandatory data, the error ones
otherwise (a repeated ID is always an error). An "Excluida" row is drawn in the muted
text colour. The icon's tooltip
lists the row's problems, and it is focusable, with an accessible name that says the
farm and its problems. A drawn farm and the rows of an Excel joined to a geo file get
no icon: the joined Excel's problems belong to the whole file.

**The user's position.** The drawing map's "Mi ubicación" button asks the browser for
the position once per press, never when the modal opens (`useMyLocation.ts` in
`components/page/uploadData/manualFarm/`). The position only moves the map and draws a
blue mark with its accuracy circle, which lets clicks through:

- **It is never farm data.** It adds no vertex, places no point and fills in no field:
  a GPS error of 10 m per vertex distorts a small farm and changes its percentage.
- **Monbo doesn't receive it.** It lives in the modal's state, so closing the modal
  forgets it; no API call or usage event carries it. Google gets the map area on
  screen, now centred on the position, as when the user moves the map there by hand.
  The text shown while searching promises this in both languages, so a change that
  sends or stores the position changes that text too.
- **The map frames the accuracy circle**, at least 300 m across, instead of using a
  fixed zoom: a computer's position can be off by kilometres.
- **There are two time limits.** The browser gives up after 15 seconds (`timeout`), but
  that doesn't count the time its permission prompt is open, and some browsers never
  answer when the prompt is ignored. So after 30 seconds (`GIVE_UP_AFTER`) the app shows
  the "no position" message and the button works again. A late answer to the last press
  still moves the map; an answer to an earlier press is ignored.

**Production dates.** A farm has a production date and, only for a range, an end
date, when the chosen report type has them enabled (both are configurable upload
fields: the start is always required in the EUDR report and configurable in the others,
the end optional by default, and the end is off whenever the start is; see "Upload
fields" in `docs/maps.md`). The end date is the templates' optional "Fecha fin producción" / "Production end date" column,
right after "Fecha producción" (the reader knows no other Spanish name for it); `productionDateEnd` · `FECHA_FIN` in a geo file; the
manual form's optional end field. Every source reads both into a `yyyy-MM-dd` day
with one reader, `readProductionDay` in `utils/productionDate.ts`:

- text must be `yyyy-mm-dd` or `dd/mm/yyyy`, always **day first**, in every language
  (`05/03/2024` is 5 March); anything else is never guessed;
- an Excel date cell is the day it shows, in any browser time zone;
- a date-time without a zone (how `POST /farms/import` returns a geo file's date
  field) is its date part;
- a date-time with a zone (`Z`, `+01:00`, as Monbo's exports wrote it before November
  2026) is the UTC day of its nearest UTC midnight, the instant plus 12 hours. So a
  local-midnight instant exported anywhere between UTC-11 and UTC+11 reads as the
  exporter's day in every browser.

A date that can't be read, or an end before the start, is a problem of its row or
feature: the message quotes the value and both formats, and the file can't be
uploaded. A missing end column or attribute, or an empty end, means a single date, so
older templates and files still work. The generated template formats every date
column as text (`@`) from row 3 to row 940: the production date, the end date and
each custom field of type `date`. So a spreadsheet in a month-first locale doesn't
turn `05/03/2024` into 3 May before Monbo reads it (`utils/uploadTemplate.test.ts`
checks every date column, and no other). The four fixtures keep columns C and D as
text from row 4, with column D in column C's style; `utils/excelTemplates.test.ts`
reads them with ExcelJS and fails when they differ.

A fixed header is matched by its text, ignoring case, surrounding spaces and repeated
inner spaces (`normalizeHeader` in `utils/templateHeaders.ts`). The reader always
recognizes these fixed es/en names, plus the legacy names a column had before, so a
template downloaded before still uploads. Each entry of `headerKeywordsMappings` is
`[es, en, ...legacy]`: the template writes only the first two, and the reader accepts
all of them. Today the only legacy name is the coordinates column's "coordenadas finca"
(its Spanish header is "Coordenadas parcela" since December 2026). Renaming a header
means keeping the old name as a legacy entry, so filled files keep uploading, and
renaming it in:

- `headerKeywordsMappings` (`utils/templateHeaders.ts`), the reader's names;
- the `common:uploadTemplate:columns` keys, the generated template's headers (a test
  maps each one back to its own column);
- `src/test/fixtures/readerHeaderNames.json` and `READER_HEADER_NAMES` in
  `apps/api/app/modules/admin/fields.py`, which the field admin refuses as labels (a
  web test and an API test check both against the fixture);
- the regression pipeline's `HEADER_KEYWORDS` (`apps/api/tests/regression/pipeline.py`)
  and row 2 of `regression_farms.xlsx`; `test_regression.py` checks those two against
  the Spanish fixture.

`utils/templateHeaders.ts` imports neither `xlsx` nor `exceljs`, so the PDF report can
use it without pulling them into its worker (`utils/templateHeaders.test.ts` walks
both import graphs).

`/farms/parse` checks the same two formats again (`validate_production_period` in
`app/modules/farms/validations.py`) and refuses an invalid date or an end before the
start, naming the farm (`invalid_production_date`, `invalid_production_date_end`,
`production_end_before_start`; see "When `/farms/parse` refuses" below). It returns
`FarmData.productionPeriod` as `{start, end}` days; a single date has `end` equal to
`start`, and there is no `productionDate` in `FarmData` any more. `productionPeriod` is
`null` when the farm has no production date or its country disabled the field; an
end date without a start date is `field_required`. The PDF's farm sheet shows the day, or
"start a end" / "start to end" for a range (`formatProductionPeriod` in
`utils/dates.ts`), only the start when the country keeps the end date out of the
report, and "N/D" without a period; the downloads write both days (see "A farm's
geometry"). The sheet and the summary page also compare `productionPeriod.end` with
each temporal layer's `periodEnd`, as days read from the text and never through `Date`
(`utils/productionCoverage.ts`; see `docs/maps.md`, `period_start` / `period_end`).
They compare the real end even when the end date is out of the report, and nothing at
all, with no coverage line, for a farm without a period or a country that keeps the
production date out of the report: a missing date never counts as covered.

**Text numbers follow the language.** `/farms/parse?locale=` reads a production
quantity, an area or a custom `number` sent as text in that locale's format, and the
web sends the page language: `es` reads `1.234,5` (decimal comma, optional `.`
between thousands), `en` reads `1,234.5` (decimal point, optional `,`). The first
group of thousands never starts with zero: `"0.500"` in Spanish and `"0,500"` in
English are refused as a wrong format, while `"0,5"` (es), `"0.5"` (en) and `"0500"`
are read. Until December 2026 both were read as 500. A JSON number
is taken as it is. Anything else is refused, and the English `message` ends with the
locale's rule (`NUMBER_FORMATS` and `NUMBER_FORMAT_HINTS` in `app/utils/numbers.py`).
Once read, an area or a production quantity must be finite and not negative, text or
JSON number alike (`validate_area` and `validate_production_quantity` in
`app/modules/farms/validations.py`): `-3` or a text of more than 308 digits, which
`float` reads as infinity, is refused with `area_out_of_range` or
`production_quantity_out_of_range`. Zero keeps its meaning: an area of 0 is "not
given" (the point gets the default area), and a production quantity of 0 is accepted.
Before December 2026 an infinite value was answered with 200 and came out as `null`,
the "could not be computed" sentinel; a negative area failed as
`polygon_generation_error`, and a negative quantity was accepted. A custom `number`
follows the same format but may be negative (see "Upload fields" in `docs/maps.md`).
The browser's readers check the same formats first (`NUMBER_FORMATS` in
`utils/fieldValues.ts`, which must stay identical), so a number in the wrong format
for the page, such as `3.50` in Spanish, is an error of its row or feature before
anything is sent. Before December 2026 only a custom number was checked there, and a
core quantity or area in the wrong format came back from the API as the generic
notice. See "In the template and the Excel reader" in `docs/maps.md` for the reader's
rules, the ambiguity check (`1.200`) included.

**When `/farms/parse` refuses.** Every 400 of the route answers `detail` as a coded
refusal, in the shape of the geo import's `ImportIssue` and the field admin's
`FieldRefusal`: `code` names the rule, `message` is the English sentence (it names the
farm, and is the fallback for logs and other clients), and `params` carries what the
user needs to fix it (`ParseRefusal` in `app/models/farms.py`, built by `refuse` in
`app/utils/refusals.py`; the route declares the 400 as `ParseRefusalResponse`). The
route stops at the first problem of the batch: the locale, the number of farms and the
IDs first, then each farm in order (coordinates, area, country, fields, dates,
quantity, documents), then the polygons and their size limits (see
[The limits of a public request](#the-limits-of-a-public-request)).
An echoed value is cut to 40 characters.

| `code` | Refused when | `params` |
|---|---|---|
| `invalid_locale` | `locale` is not `es` or `en` | `locale` |
| `duplicate_ids` | two farms share an ID | `ids` (joined with ", ") |
| `too_many_farms` | more than 5,000 farms in one request, checked before anything else | `max` |
| `too_many_farms_without_id` | more than 10,000 farms need a generated ID (no longer reachable: `too_many_farms` refuses first; kept so the contract doesn't change) | `max` |
| `invalid_production_date` / `invalid_production_date_end` | the date isn't `yyyy-mm-dd` or `dd/mm/yyyy`, or names no real day | `farmId`, `value` |
| `production_end_before_start` | the end date is before the start date | `farmId`, `start`, `end` (ISO days) |
| `invalid_production_quantity` / `invalid_area` | a text number not in the locale's format | `farmId`, `value` |
| `production_quantity_out_of_range` / `area_out_of_range` | the number, text or JSON, is negative or not finite | `farmId`, `value` |
| `invalid_country` | not an ISO 3166-1 alpha-2 code | `farmId`, `value` |
| `open_ring` | a ring's last position differs from its first (WKT or GeoJSON) | `farmId` |
| `coordinates_out_of_range` | a longitude outside ±180 or a latitude outside ±90 | `farmId`, `lng`, `lat` |
| `geometry_type_mismatch` | the declared geometry type disagrees with the coordinates | `farmId`, `declared`, `actual` |
| `invalid_coordinates` | any other unreadable coordinates, empty ones included | `farmId` |
| `invalid_document_url` | a document link isn't an `http` or `https` URL | `farmId`, `url` |
| `field_required` | a field the country made required is empty, a production quantity has no unit (`key` `production`), or an end date has no start date (`key` `productionDate`) | `farmId`, `key`, `field` (its label in the request's locale) |
| `field_invalid_number` / `field_invalid_date` / `field_invalid_link` / `field_invalid_text` | a custom value doesn't match its type | `farmId`, `key`, `field` |
| `field_too_long` | a value is over its cap (500 characters of text, 2048 for any string) | `farmId`, `key`, `field`, `max` |
| `too_many_attributes` | `attributes` has more than 10 entries | `farmId`, `count`, `max` |
| `unknown_attribute` | a key that no report of the country has or had as a custom field (another report's key, live or deleted, is dropped instead) | `farmId`, `key` |
| `unknown_report` | the farm's country has no published, valid report type with the requested `report` id (unknown, unpublished, deleted or rejected) | `farmId`, `report`, `country` |
| `polygon_generation_error` | the farm's polygon or circle could not be built | `farmId` |
| `too_many_vertices` | the farm has more than 50,000 vertices, summed over every ring, hole and part | `farmId`, `maxVertices` |
| `extent_over_limit` | a polygon farm's bounding box is longer than 50 km on either side | `farmId`, `maxKm` |
| `area_over_limit` | the farm's area is over 10,000 ha (a polygon's geodesic area, a point's declared area) | `farmId`, `maxHa` |

```json
{"detail": {"code": "invalid_area",
            "message": "Farm F-001: area must be a valid number: Invalid number format for locale 'es': 3.50. In Spanish, write decimals with a comma and, optionally, a point between thousands (1.234,5)",
            "params": {"farmId": "F-001", "value": "3.50"}}}
```

The coordinate reasons come from `CoordinatesError` (a `ValueError` with a `reason`
and `params`) in `app/utils/farms.py`. An open WKT ring fails inside GEOS, so it is
recognised by GEOS's "closed linestring" text; a test pins that wording. A failed
polygon logs a warning with only the exception's type, never the farm's coordinates.
A 422 (wrong JSON types) keeps FastAPI's shape.

The web reads the refusal in `generateFarmsData` (`api/farms.ts`), which throws a
`ParseFarmsRequestError` carrying it, and both upload pages show
`parseRefusalMessage(error, t)` (`utils/parseRefusalMessage.ts`) in the error notice,
which stays until closed: the key `common:parseRefusals:<code>` with the `params`,
such as «La superficie de la parcela F-001 (3.50) no es un número válido: en español
los decimales se escriben con coma y, si quieres, los miles con punto (1.234,5).» The
number texts state the page language's rule, since the page sends its language as the
locale. A network error, a 5xx, a 422 or a body that isn't a refusal keeps the generic
«No se pudieron procesar los datos de las parcelas». `PARSE_REFUSAL_CODES` lists every
code with `satisfies Record<ParseRefusal["code"], true>`, so a code added to the API's
`ParseRefusalCode` fails `tsc` until it has a text in both locales. The notice names
the farm by the ID the user wrote; it doesn't mark the row, since most of these
problems are already caught per row by the readers.

The `params` reach the text through i18next's `replace` option, never spread as
options of `t`: a param named like one of i18next's own options (`lng`, `ns`,
`context`, `defaultValue`) would be taken as that option. Only `count` is passed as
an option too, for the plural form. `apiParamsOptions(params, rename?)`
(`utils/apiParams.ts`) builds those options, and every text built from an API's params
uses it: the parse refusals, the geo import's issues (`geoIssueText`), the field
admin's refusals (`fieldRefusalMessage`) and the raster issues of the layer editor
(`RasterUploadSection`, `AdminLayerEditorPageContent`). A caller adds its own options
next to it (`AS_TEXT`, a `defaultValue`). The API names the coordinates of
`coordinates_out_of_range` `lng` and `lat`, so the web renames them `longitude` and
`latitude`, the placeholders of `common:parseRefusals:coordinates_out_of_range`
(`PLACEHOLDER_NAME` in `utils/parseRefusalMessage.ts`, passed as `rename`). Until December 2026 the
params were spread: i18next read the numeric `lng` as the language, threw, and the
page stayed on «Cargando los datos». `parseRefusalMessage` never throws: if the
translation fails, it logs the error and shows the generic notice, so the page always
leaves its loading state.

The user-facing explanation of the four ways, the accepted formats and geometries,
and a point's area is the documentation page (`/documentation#upload`). Its text is
in `apps/web/src/content/documentation/{es,en}/upload.md`: update it whenever the
upload changes.

`POST /farms/import` (`app/modules/farms/geo_import.py`) does the following:
- checks that the file's contents match the format its name declares, before reading
  it: a GeoJSON must parse as JSON with a GeoJSON top value, a KML must have a `kml`
  root, and a KMZ or zipped Shapefile must be a zip whose geographic members are valid
  files of that family. A mismatch is refused with the code `malformed_file` (400).
  Extra, legitimate members of an archive (ArcGIS sidecars, a KMZ's icons or overlays,
  `readme.txt`, `.DS_Store`, `__MACOSX/`) are tolerated and never read as a dataset; the
  same rule chooses the members to check and the members to read, so none is read
  unchecked (`_is_member_of_kind`);
- reads the file with GDAL, without extracting a `.zip` or `.kmz` to disk;
- reads every `.shp` in a zip and every KML layer;
- reprojects to EPSG:4326 and drops Z. A Shapefile without `.prj` is rejected;
- returns an attribute whose values mix JSON types across features (numbers in some,
  text in others) as the text written in the file, in every feature. GDAL types such a
  GeoJSON column as text with the `OFSTJSON` subtype and pyogrio runs `json.loads` on
  each value, which turned `"1.200"` into 1.2. `_with_raw_json_text` reads those
  columns' raw text again (`pyogrio.raw.read`, without geometry) and puts it back; a
  value that parses to a list or an object keeps its parsed form, joined with ", ". A
  column of one type is read as before. The overlay relies on pyogrio's internal JSON
  parsing (pyogrio comes with `geopandas`, locked in `uv.lock`):
  `tests/modules/farms/test_geo_import.py` fails if a pyogrio upgrade changes it;
- returns `{format, features}`. Each feature has its attributes and its geometry as
  WKT (Point, Polygon with holes, or MultiPolygon).

Problems come back as `snake_case` codes, which the web translates. The upload is
limited to 20 MB, or 200 MB uncompressed. A request body over 21 MB (the file plus
room for the multipart envelope) is refused with the same `file_too_large` before the
file is read (see [The limits of a public request](#the-limits-of-a-public-request)). In a KML, the placemark's XML `id` (an
exporting tool's id like `fincas.1`) is dropped, so the farm's ID is its
ExtendedData `id` or, failing that, its name.

The geospatial reader is restricted to the formats the app uses: the drivers and
virtual file systems it does not need are not registered, once at process start
(`app/config/gdal.py`, imported from `app/__init__.py` before pyogrio, geopandas or
rasterio), so the restriction also covers the raster upload in
`app/modules/admin/ingestion.py`.

## The limits of a public request

The public routes have no authentication, so each request is bounded. The limits are
safety bounds on the work of one request, not product rules: they sit far above any
real farm, and the regression, numeric-baseline and EUDR acceptance farms are all well
within them, with unchanged results. Inside the limits, every validation, ratio and
image is exactly what it was before December 2026, when they were added.

| Limit | Value | Where it is refused |
|---|---|---|
| Farms per request | 5,000 | `/farms/parse`, `/polygons_validation/validate`, `/layer_analysis/analyze` |
| Area of one farm | 10,000 ha | the same three, and `/layer_analysis/generate-image` |
| Vertices of one farm | 50,000 | the same four |
| Extent of one farm | 50 km on either side of its bounding box | the same four, polygons only |
| Pairs of farms the overlap check compares | 50,000 pairs whose bounding boxes touch | `/polygons_validation/validate` |
| Layers per analysis | 100 layer ids in `maps` | `/layer_analysis/analyze` |
| JSON request body | 32 MB | `/farms/parse`, `/polygons_validation/validate`, `/layer_analysis/analyze`, `/layer_analysis/generate-image` |
| Imported geo file | 20 MB (21 MB of request body) | `/farms/import` |
| Usage event body | 2 KB | `/events` (see "Usage events" in `docs/maps.md`) |

The values live in `RequestLimits` (`app/config/constants.py`), and the farm checks in
`app/utils/farm_limits.py`, so every route applies the same rule. The pair count is
made in `detect_overlaps` (`app/modules/polygons_validation/helpers.py`). Changing a
limit is changing one constant (and its statement in the specs and in this table): the
web's texts read the limit from the refusal's `params`, so they need no change.

**How a farm is measured.**

- **Vertices** are the positions of every exterior ring, hole and part of the farm. A
  point counts as one.
- **Area** is a polygon's geodesic area, the one `/farms/parse` returns, and a point's
  declared area (the area of its circle). A polygon that is invalid (area −1) or empty
  (area 0) is never refused by area: it keeps its own outcome.
- **Extent** is the longer side of the polygon's bounding box, in meters on the
  ellipsoid: the width along the parallel of the box nearest the equator (where the box
  is widest), the height along a meridian. A box more than 180 degrees wide, or one with
  a latitude outside ±90, counts as over the limit. The extent bounds what the farm
  encloses, not only what it covers, so a MultiPolygon of two 1 ha squares 80 km apart
  is refused, while a strip 40 km long and 0.5 km wide is accepted. A point is not
  checked by extent: its area bounds its radius.
- The checks run in that order: vertices, extent, then area. The first one broken is
  the one reported.

**`/farms/parse`** refuses with coded refusals, like the rest of its 400s (see "When
`/farms/parse` refuses" above): `too_many_farms` (`max`) before any farm is validated
or given an ID, and then, per farm, `too_many_vertices` (`farmId`, `maxVertices`),
`extent_over_limit` (`farmId`, `maxKm`) and `area_over_limit` (`farmId`, `maxHa`),
once the farm's geometry has been built. The usage event of the upload is recorded as
`invalid_input`.

**The other routes are a second barrier**, for a caller that sends farms straight to
them without going through `/farms/parse`. Farms the parse accepted are within the
limits, so the web doesn't meet it in its flow.

- `/polygons_validation/validate` and `/layer_analysis/analyze` answer FastAPI's 422
  to more than 5,000 farms, before any work (the OpenAPI schema states the bound as
  `maxItems`).
- Both answer 400, with a plain-text `detail` naming the farm and the limit, to a
  polygon farm over the vertex, extent or area limit, before any validation runs or
  any raster is opened. (The OpenAPI schema documents the 400 of `/validate` as
  `ValidationRefusalResponse`: its `detail` is either such a text or the coded
  refusal of the overlap check below.) A farm whose geometry can't be built doesn't
  fail the request: it keeps its per-farm outcome (`value: null` in the analysis).
- `/layer_analysis/analyze` also refuses a point whose radius is over 5,641.9 m, the
  radius `/farms/parse` gives a point of exactly 10,000 ha, rounded the same way. A
  point is compared by its radius, without building its circle, so a point the parse
  accepted is never refused here.
- `/polygons_validation/validate` keeps its own handling of points: a point over 4 ha
  is the `point_area_over_limit` finding, and the request succeeds (see
  [polygon_area_calculation.md](polygon_area_calculation.md#points-over-4-ha)).
- `/layer_analysis/generate-image` answers 400 to a polygon feature over the vertex,
  extent or area limit, before drawing. A point keeps its `pointRadiusMeters` bound
  (see "4. Report images" below).

**Two limits belong to their own route**, because no other route can check them first.

- **The overlap check of `/polygons_validation/validate`** compares only the pairs of
  farms whose bounding boxes touch (the candidates an `STRtree` returns), each pair
  once. When a request has more than 50,000 candidate pairs, the route answers 400
  with a coded refusal, before any overlap is measured:
  `{"detail": {"code": "too_many_overlaps", "message": "…", "params": {"max": 50000}}}`
  (`ValidationRefusal`, `app/modules/polygons_validation/models.py`). `message` is the
  English fallback; the web translates the refusal by `code`. Real uploads stay far
  below the limit: a dense grid of 5,000 neighbouring farms has about 19,000 pairs, and
  the same 5,000 farms uploaded twice have 5,000. Below it, the overlaps found, their
  percentages and their order are unchanged. `/farms/parse` doesn't compare farms with
  each other, so this is the one limit the web can meet in its own flow. The usage
  event of the validation is recorded as `invalid_input`.
- **`/layer_analysis/analyze`** answers FastAPI's 422 to more than 100 layer ids in
  `maps`, before any work (`maxItems` in the OpenAPI schema). A country has far fewer
  layers, so the web never sends that many.

**Request bodies.** The usage middleware (`BODY_CAPS` in
`app/modules/usage/tracking.py`) answers 413 to a POST body over its route's cap,
before the route parses it: at once when `Content-Length` is over the cap, and as soon
as a body sent without `Content-Length` goes over it while being read. The JSON routes
answer `{"detail": "Body over <cap> bytes"}`. `/farms/import` answers the
`file_too_large` issue (`maxMb` 20), the same body the route answers for a file over
20 MB, so the web shows the same text. The cap runs inside the usage tracking, so a
refused upload, validation or analysis is still recorded, as `invalid_input`.

**What the user sees.** The upload pages show the four parse refusals in the page's
language, naming the farm by the ID the user wrote, and the two pages that call the
validation (the upload page of module 1, and the layers page on a direct entry) show
the overlap refusal (`validationRefusalMessage` in `utils/validationRefusal.ts`):

| `code` | Spanish | English |
|---|---|---|
| `too_many_farms` | «Puedes subir hasta 5.000 parcelas a la vez. Sube las parcelas en partes.» | "You can upload up to 5,000 farms at a time. Upload the farms in parts." |
| `area_over_limit` | «La parcela F08 supera el máximo de 10.000 ha.» | "Farm F08 is over the 10,000 ha limit." |
| `too_many_vertices` | «El polígono de la parcela F08 tiene más de 50.000 vértices.» | "The polygon of farm F08 has more than 50,000 vertices." |
| `extent_over_limit` | «La parcela F08 se extiende más de 50 km de lado a lado.» | "Farm F08 spans more than 50 km across." |
| `too_many_overlaps` | «Hay demasiadas parcelas encimadas en un mismo lugar. Revisa si hay parcelas repetidas o si subiste el mismo archivo varias veces.» | "Too many farms are stacked on the same place. Check for repeated farms, or whether you uploaded the same file several times." |

The limits are written with their thousands grouped as the page's language writes
them, through i18next's formatter (`{{maxHa, number(useGrouping: always)}}` in
`common:parseRefusals`). `useGrouping: always` is needed because plain `es` doesn't
group a four-digit number ("5000"). An imported file over 20 MB reads «El archivo pesa
más de 20 MB». A 413 on the JSON routes, and a 400 of the second barrier, are not
coded refusals: the page shows its generic error. So does a validation refusal whose
`code` the web doesn't know, and a new code fails `tsc` until it has a text
(`VALIDATION_REFUSAL_CODES`).

## The web app's security headers

monbo-front sends the same security headers on every response, pages and static
assets alike, as defence in depth. They are declared in `headers()` in
`apps/web/next.config.ts`, on `source: "/:path*"`, and not in `src/proxy.tsx`, whose
matcher skips static files and `_next`. `poweredByHeader: false` drops `X-Powered-By`.
The values are fixed when the image is built and read no environment variable.
`src/config/nextConfig.test.ts` pins each one.

| Header | Value | What it does |
|---|---|---|
| `X-Frame-Options` | `DENY` | No other site can frame Monbo, for browsers that only understand this header |
| `Content-Security-Policy` (enforced) | `frame-ancestors 'self'` | The modern framing control, which browsers that support it use instead of `X-Frame-Options`: no other site can frame any page, `/admin` included, while Monbo can frame its own documents, such as the PDF preview of the report step |
| `X-Content-Type-Options` | `nosniff` | The browser uses the declared content type |
| `Strict-Transport-Security` | `max-age=31536000` | One year of HTTPS-only. No `includeSubDomains` and no `preload`, because the hosts are subdomains of a shared Azure domain. Browsers ignore it over plain HTTP, so local `next dev` is unaffected |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Paths and query strings stay out of cross-origin referrers |
| `Content-Security-Policy-Report-Only` | see below | Blocks nothing; reports violations in the browser console |

**The report-only policy is the step before enforcing one.** It states the policy the
app is expected to meet, and the browser reports in its console whatever breaks it,
without blocking anything, so a missed origin can't break the map or the PDF. There
is no reporting endpoint. Its directives are an array in `next.config.ts`:

- `default-src 'self'`, `object-src 'none'`, `base-uri 'self'` and
  `form-action 'self'`;
- `script-src 'self' 'unsafe-inline'` plus the Google Maps JavaScript API origins
  (`https://*.googleapis.com`, `https://*.gstatic.com`, `https://*.google.com`);
- `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com` and
  `font-src 'self' data: https://fonts.gstatic.com`;
- `img-src 'self' data: blob: https:`, `connect-src 'self' https:` and
  `worker-src 'self' blob:` (the PDF worker).

Two directives are wider than an enforced policy would be. `connect-src` allows any
HTTPS origin because the API's URL is only known when the container starts
(`entrypoint.sh` writes it into the built files), after `headers()` was evaluated.
`script-src` allows inline scripts because Next's bootstrap scripts carry no nonce.
The change that enforces the policy narrows both, after checking the console on the
upload, map, analysis and PDF flows. `frame-ancestors` lives only in the enforced
header, because browsers ignore it in a report-only policy. A new origin the browser
loads (a script, font, image or API host) goes into this list, so the enforcing change
starts from a complete policy.

## A farm's geometry

Nothing is stored, so a farm travels between the web and the API on every call
(validation, analysis, report images), and the API rebuilds its geometry each time.
A point farm is a `center` and a `radius`. A polygon farm is a list of `parts`, each
an `exterior` ring and its `holes`:

- **One part** for a Polygon; **one part per polygon** for a MultiPolygon, which is
  still one farm (one ID, one producer, one declared production), as the EUDR treats
  it as one production place.
- **Holes** are excluded from the farm's area, from its deforestation ratio (loss
  inside a hole doesn't count) and from overlaps (a farm inside another's hole
  doesn't overlap it). TRACES rejects polygons with holes, so validation reports a
  farm with at least one hole as `polygon_with_holes`, a geometry error: the farm is
  `NOT_VALID`, can't be validated manually and is never sent to the analysis. Its
  holes are still kept, drawn and subtracted from its area.
- **Rings are oriented by the API**: exteriors counter-clockwise, holes clockwise.
  Google Maps only draws a hole empty when it winds opposite to its exterior, so the
  web draws the rings as they come. The manual entry's drawing tool orients the
  rings it draws the same way.
- **`center`** is the farm's centroid when it lies inside the farm, and otherwise a
  point Shapely guarantees inside it (a hole over the centroid, or parts apart).

Uploads accept WKT and GeoJSON coordinates for Polygons and MultiPolygons, with or
without holes: a farm with holes is parsed and listed, and validation flags it as
above. Every ring must be closed (its last position equal to its first) in both
formats; `/farms/parse` refuses an open ring with the code `open_ring` and never
closes it. The Excel reader (methods 1 and 3) checks it first: a polygon or
multipolygon whose coordinates are otherwise valid and that has an open ring is an
error of its row, «El polígono de la fila N no está cerrado: la última coordenada debe
ser igual a la primera.» (`hasOpenRing` in `utils/excel.ts`,
`common:parseFileError:openRing`). The WKT check reads only plain numeric positions;
anything stranger, and a geo file's geometry, is left to the API's refusal. The geometry type is read from the coordinates, so `Polygon` and
`MultiPolygon` are interchangeable in the template's geometry type column.

`app/utils/polygons.py` is the only crossing between Shapely and the contract:
`geometry_to_parts` (Shapely to parts, oriented) and `parts_to_geometry` (parts to a
`Polygon` or `MultiPolygon`). `build_farm_geometry` in `app/utils/farms.py` builds a
farm's geometry from what the web sends back. The web exports a farm with one part
as a GeoJSON `Polygon` and one with several as a `MultiPolygon`, in the GeoJSON
download and in the Excel downloads' coordinates column.

The GeoJSON download follows the EUDR Information System's GeoJSON file description,
which reads a feature's `Area` as the hectares of a `Point` (4 ha when it is missing)
and only as a number: a string such as `"3"` is read as 0. So the download writes
`Area` as a number, the farm's area in hectares, not rounded, for points and polygons,
and leaves it out when the API couldn't compute the area (`null` or `-1`) and for a
point whose area was assumed (`areaEstimated`): TRACES then gives that point its own
4 ha default, the same area Monbo analysed. The Excel downloads write the same value
in their area column, empty in those cases (`areaHectares` in `utils/download.ts`).
Both write the farm's `productionPeriod` (see "Production dates" above):
`productionDate` is its `start` day and `productionDateEnd` its `end` day, both
`yyyy-MM-dd`. For a single date the GeoJSON leaves `productionDateEnd` out and the
Excel leaves its column empty, so a download uploads again as the same period. A farm
without a period leaves both Excel cells empty and has neither GeoJSON property. A
GeoJSON downloaded before November 2026 has `"Area": "0"` on every
feature, and uploading it still works: an area of 0 reads as a missing one (a point
then gets the default 4 ha, with `areaEstimated: true`; a polygon's area is always
computed). A point over 4 ha is flagged by the validation as `point_area_over_limit`:
see [polygon_area_calculation.md](polygon_area_calculation.md#points-over-4-ha).

The rest of the GeoJSON download follows the same TRACES description. It applies to the
three downloads (stage 1 `step1-results.geojson`, stage 2 `step2-results.geojson`, the
report's `report.geojson`) and to the per-farm GeoJSON that each PDF farm sheet links
through `GET /download-geojson`:

- **`ProductionPlace`** is the farm's ID. Every farm has one, because the API assigns an
  ID when the file has none, and it is the ID the report and the Excel show, so an
  auditor can match each geometry in the due-diligence statement (DDS) to its Monbo
  result. TRACES reads it as the production place's name; an upload doesn't read it back.
- **Coordinates are rounded to 6 decimals.** TRACES truncates coordinates to 6 decimals
  before it stores them, and rejects a ring whose consecutive positions are equal after
  that (its error 7). So the download rounds each coordinate to 6 decimals (at most
  0.055 m), drops a vertex that becomes equal to the previous one, and keeps every ring
  closed (`toTracesGeometry` in `utils/geojson.ts`). TRACES' truncation then leaves the
  values unchanged. Only the GeoJSON files are rounded: the Excel coordinates column and
  the geometry sent to `POST /layer_analysis/generate-image` keep full precision
  (`generateGeoJsonFeature`). A ring under about 0.1 m across can collapse below 4
  positions; module 1 flags such geometries and rounding doesn't fix them.
- **The file is compact**: no indentation, and no `coordinates` text property (it
  repeated the geometry as text; TRACES ignores it and an upload reads the geometry).
- **TRACES accepts 25 MB per DDS**, all its GeoJSON files included (its error 16). When a
  saved file is larger than 25,000,000 bytes, `useGeoJsonDownload` still saves it and then
  shows a warning with its size, telling the user to split the farms across several
  statements. The check is per file: several smaller files attached to one DDS don't
  trigger it.
- **The upload fields of the farms' report type add properties, never change these.** The production
  properties (`productionDate`, `productionDateEnd`, `production`,
  `productionQuantityUnit`, `cropType`), `region` and `association` are written only
  when their field is in the report (the production ones also only when the farm has
  the value), and each custom field in the report is one more property under its key;
  the Excel downloads carry every enabled field in that report's template columns. See
  "In the exports" in `docs/maps.md`.

**Justifications in the downloads.** The justification a user writes on a polygon's
stage 2 results (`resultComments` in the code, see `docs/onboarding.md` §2.2, step 5)
goes with the results when they leave Monbo, headed "Justificación" / "Justification" in
the user's language (`common:layerResults:commentHeader`):

- **Stage 2 Excel** (`step2-results.xlsx`, `buildLayerSheets` in `utils/resultsExport.ts`):
  one last column, after the template's and the results' columns, empty for a farm
  without a justification. It is there only when at least one exported farm has one, so
  an export without justifications is unchanged. An upload reads only the template's
  columns, so the file still uploads as a farms file and the justifications are not read
  back: the field admin never gives a custom field a label equal to the column's header
  (see "Managing fields in the admin" in `docs/maps.md`).
- **Stage 2 and report GeoJSON** (`step2-results.geojson`, `report.geojson`,
  `generateGeoJsonFarmsDataWithLayerAnalysis` in `utils/geojson.ts`): one more property
  on each feature whose farm has a justification, after the layer results; a feature without
  one has no such property. For the same reason, a re-upload doesn't read it back.
- **Never in** stage 1's downloads (justifications are written after the analysis) nor in
  the per-farm GeoJSON that each PDF farm sheet links through `GET /download-geojson`:
  that link sends the farm to the API inside a URL, and justifications never reach the
  API. The sheet prints the justification itself (`utils/report.test.tsx` guards the
  link).

## A farm's declared country

Every farm carries the country selected on the start page as its declared country of
production (`FarmData.country`). `POST /polygons_validation/validate` takes it per farm
(`FarmToValidate`, its own model: the analysis's `FarmPolygonDetailData` doesn't carry
it) and returns `countryAlerts` next to `farmResults` and `inconsistencies`
(`app/modules/polygons_validation/country.py`):

- `outside_declared_country`: no part of the farm lies in the declared country.
  `detectedCountry` is the country holding most of it, any country in the world, not
  only the ones Monbo offers; `null` when it lies in none (at sea, or with latitude and
  longitude swapped).
- `crosses_border`: part of the farm lies in the declared country and part in
  `otherCountries`, largest share first.

A farm without a country, with an empty or invalid polygon (it already has a geometry
error) or whose country isn't in the boundaries gets no alert. An alert is a warning
only: it is not a `PolygonInconsistency`, never makes a farm `NOT_VALID` and never
keeps it out of the analysis. The web shows it under the farm's status in module 1
and as a note under the place cell ("País / Región", or "País" when the country keeps
region out of the report) on the PDF's farm sheet (see
[onboarding.md](onboarding.md), §2.2).

The boundaries are every country's admin-0 border from Natural Earth at 1:50m, in
`apps/api/app/data/country_boundaries.geojson` (one feature per ISO 3166-1 alpha-2
code, coordinates rounded to 1e-4°, about 2 MB). The API loads the file once, at the
first validation, into an `STRtree`.

- **It is a plain Git file, not LFS and not on the share**, so module 1 works without
  `git lfs pull` and the file ships in the API image with `app/`. A missing file makes
  the validation fail with a 500 on purpose: it is a broken build, and skipping the
  check would hide it.
- **It is regenerated with the web's country boxes**, by the same script and the same
  download: `uv run --directory apps/api python -I ../web/scripts/generate-country-bounds.py`
  from the repo root. It only changes when Natural Earth does.
- **The borders are approximate.** Between Natural Earth's 1:50m and 1:10m the borders
  of Colombia, Costa Rica and Ecuador with their neighbours move by a median of
  0.5–0.9 km and up to 5.6 km, so a
  farm within a kilometre or two of a border can be misjudged; every text that shows
  an alert says the border is approximate. There is no tolerance on purpose: any real
  part of the farm in another country counts (`NOISE_SHARE` only drops floating-point
  slivers). The shares are compared in planar degrees, never shown as areas.

The alerts were computed for one declared country, so changing the country before an
analysis drops the validation results and module 1 has to validate again
(`hooks/useCountryChange.ts`). A validation still in flight when the country changes is
dropped when it answers, never stored (`PolygonsValidationUploadDataPageContent.tsx`).
An analysis keeps the alerts of the farms it analysed
(`territorialAnalysisParams.countryAlerts`), from the validation it used, so the
report shows what that validation said.

## Where the API reads layers from

`MAPS_ROOT` decides it. At startup, the API detects the layout:

| Layout | Where | What works |
|---|---|---|
| Per country: `countries.json` plus one folder per country | Azure (`/mnt/maps`); locally `.local-maps` | Everything, including the admin |
| Flat (legacy): one `index.json` at the root | Locally the default (`app/maps`, tracked in Git with LFS). The API image carries no layers | Public app only, read-only; the admin routes are not registered |

A root holding both layouts is refused at startup, and so is one holding neither (an
empty or missing `MAPS_ROOT`). `GET /health` reports the API's version, the root in
use and whether it is writable.

All file access goes through `app/modules/layers/store.py`:

- `LayerStore` handles one folder (a country, or the flat root);
- `LayersRoot` handles the whole root, the registry, and finding a layer by country
  and id.

## How the app reads a layer's raster

A layer is identified by **its country and its id**: each country numbers its layers
from 0, so `CO/2` and `EC/2` are different layers. Every request that touches a
raster carries the country (the frontend sends the one selected on the landing page).

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as monbo-api
  participant S as MAPS_ROOT (share)

  B->>A: GET /countries
  A->>S: countries.json, each country's index.json and categories.json (cached)
  A->>S: stat the raster of every layer otherwise public (has_raster, not cached)
  A-->>B: countries with a published layer
  B->>A: GET /maps?country=CO&language=es
  A->>S: countries.json, each country's index.json and categories.json (cached)
  A->>S: stat the raster of each CO layer otherwise public (has_raster, not cached)
  A->>S: read CO/metadata/... of each listed layer (not cached)
  A-->>B: published layers: id, version, pixel size, names, considerations
  B->>A: POST /layer_analysis/analyze {country, maps, farms}
  A->>S: open CO/layers/rasters/<raster_filename>, read the farms' windows
  A-->>B: deforestation ratio per farm and layer
  B->>A: GET /layer_analysis/tiles/CO/2/dynamic/z/x/y.png?v=<version>
  A->>S: read one window (overviews at low zoom)
  A-->>B: 256×256 PNG
```

### 1. Finding the layers

- **`GET /countries`**: the enabled countries with at least one enabled layer. The
  start page shows one country pill per country from it.
- **`GET /maps?country=CO&language=es`**: Colombia's enabled layers, with their
  metadata in the requested language and their `version`.
  Once an analysis has results, the web also asks for the other UI language once
  (at most one extra call per language and country), so the analysed layers' texts
  can follow a language change even for a layer hidden afterwards
  (`docs/onboarding.md` §2.1).

The registry and each index are parsed once and **cached while the file's
modification time and size don't change**, so most requests don't open them. An
unreadable registry keeps the last valid copy, so a bad edit doesn't take the app
down. Each country's `categories.json`, `fields.json` and `reports.json` are cached the
same way, except that a broken `fields.json` gives the default upload fields rather than
the last valid copy, and a broken `reports.json` gives only the EUDR report
(`docs/maps.md`, "Upload fields" and "Report types"). The metadata files are not cached:
`GET /maps` reads the attributes and considerations of each layer it lists.

**Whether each layer's raster exists is not cached.** Both listings decide what to
offer with `LayersRoot.is_public`: a layer must be enabled, its category must resolve
and be enabled, its years must fit it and its index fields must be valid. Only for a
layer that passes all of that, `is_public` then checks the raster file on the share
(`LayerStore.has_raster`), on every request, so a
raster deleted by hand, or lost in a snapshot restore, stops being listed on the next
request even though its index didn't change. A cache keyed on the index would keep
listing that layer, and every farm would then come back as `value: null`. Measured on
dev in November 2026, the share work of `GET /countries` was about 45 ms at the median,
of which the raster checks were at most about 20 ms (about 2 ms per uncached `stat`,
one per layer). The Linux SMB client already serves a `stat` repeated within a second
from its own cache. Reopen the question with new numbers if the layer count grows a
lot; any cache must still pass
`test_a_raster_removed_after_a_listing_is_hidden_on_the_next_one`
(`apps/api/tests/modules/layers/test_countries_layout.py`).

### 2. The analysis

`POST /layer_analysis/analyze` with the country, the layer ids and the farms.
For each requested layer of that country:

1. Its raster is resolved as `<MAPS_ROOT>/<CC>/layers/rasters/<raster_filename>`
   (from the index entry) and opened once with rasterio.
2. For each farm, its polygon (or a circle of the farm's radius around its point) is
   reprojected to the raster's CRS, and `rasterio.mask(crop=True, all_touched=True)`
   reads only the pixels inside it.
3. The ratio is the share of the farm's area on loss pixels (`1`): each loss pixel
   counts by the area of its intersection with the polygon, both measured in the
   raster's CRS (`get_loss_area_fraction`). A pixel the farm only grazes adds that
   sliver, not a whole pixel, so the ratio is between 0 and 1 by construction.
   The full method is in [`deforestation_calculation.md`](deforestation_calculation.md).

Rasters are Cloud Optimized GeoTIFFs (512×512 tiles, DEFLATE compression), so only
the tiles that cover a farm are read from the share, not the whole file.

### 3. Map tiles

`GET /layer_analysis/tiles/{country}/{id}/dynamic/{z}/{x}/{y}.png`:

- The API reprojects the raster in one step, with nearest neighbour, onto the
  tile's own 256×256 grid in Web Mercator (`render_loss_mask` in
  `app/utils/image_generation/loss_mask.py`). Each tile pixel shows the source pixel
  under its centre, so a loss pixel's edges are drawn where the raster puts them.
- At low zoom it reads the coarsest of the COG's overviews whose pixel is still
  finer than a tile pixel, instead of the full resolution.
- It paints the layer's `1` pixels on a transparent PNG: **green** when the layer's
  category is enabled and marks what is allowed (polarity `required`, such as an
  agricultural frontier), **red** in any other case, also when the category is
  disabled or doesn't resolve. The color comes from the stored category
  (`category_polarity`, an internal tag `LayersRoot` sets on each layer and no
  response carries), never from the request, and changes neither which pixels are
  painted nor the ratio. A tile outside the raster is an empty PNG.
- The rasters stay open between requests, shared with the report images (see
  below).

Until October 2026 the tiles and report images were read from a `WarpedVRT` of the
whole raster, whose own Web Mercator grid doesn't line up with the raster's pixels.
Resampling twice drew the loss pixels up to one pixel (about 13 m around a test farm
in Ecuador) away from where they are.

Tiles are cached by the browser for a day. The frontend adds the layer's `version`
to the URL (`?v=<version>`), so a new raster isn't hidden behind cached tiles. For a
layer of a `required` category it also adds `&p=required`, so a browser that cached the
layer's red tiles asks for the green ones. The API ignores both: they only change the
cache key.

### 4. Report images

`POST /layer_analysis/generate-image` (feature, layer id, country, and for a point
`pointRadiusMeters`) draws the raster around a farm on top of a Google Maps satellite image (Static Maps API, with
the API's key and signature secret), for the PDF report. The farm is drawn last, so
its outline stays visible over the layer. It returns a 640×420 JPEG (quality 85, no
chroma subsampling), the aspect ratio of the map box on the PDF's map pages, which
the report embeds as is.

- **A point is drawn as the circle that was analysed.** The web sends the farm's
  `polygon.details.radius` as `pointRadiusMeters` (more than 0 and at most 10,000 m,
  a bound on the raster window a public request can ask for). A point without it is
  a 400, a value out of range a 422; a polygon ignores it. A polygon over the vertex,
  extent or area limit is a 400 (see
  [The limits of a public request](#the-limits-of-a-public-request)).
- **Drawn like the tiles.** The loss comes from `render_loss_mask` on the image's
  own 640×420 grid, with the same overview rule: a farm more than about 10 km across
  (zoom 11 or lower for a 30 m layer) is drawn from an overview, so its painted share is
  an approximation of the ratio `/layer_analysis/analyze` computes from the native pixels.
- **One satellite call per farm.** The satellite image depends only on the farm's
  center and zoom, not on the layer, so the API caches it in memory: bounded (256
  images), for 10 minutes, and shared by concurrent requests. A report's images for
  several layers make one Google call per farm. Failed calls aren't cached.
- **The loss is drawn as on the map tiles.** It is reprojected in one step onto the
  image's grid (the satellite image's), with `render_loss_mask`. It takes the same
  color as the tiles, green or red by the layer's category (`MapColors.ALLOWED` and
  `MapColors.DEFORESTATION`), and the caption under each of the PDF's maps names it.
- **Rasters stay open.** The rasters, and the overviews read so far, are kept open
  between requests for the tiles and the report images (an LRU of 16,
  keyed by the versioned filename and checked against the file's mtime and size, so
  a raster rewritten in place, as by a seed, is reopened), with one reader at a time
  per raster: GDAL handles aren't thread-safe.
- **The event loop isn't blocked.** Drawing the overlay, compositing and encoding run
  in threads, so tiles and other requests keep being served while a report's images
  are generated.

The PDF itself is rendered by the frontend in a Web Worker (see
[the frontend's README](../apps/web/README.md#pdf-report)). A large report (more than
1000 farm pages) is a ZIP with one PDF per farm, whose images are requested farm by
farm while it's built: for 1000 farms × 5 layers, about 5000 requests over a few
minutes, from one browser.

The report page renders its preview on its own when it opens, so **every visit to it
requests images**, not only the visits that download: one per farm and layer with a
result, or only the first farm's for a large report.

### Raster versions and concurrency

- Each raster upload is stored under a new name, `<stem>-v<version>.tif`.
- Activating it is one atomic write of the country's `index.json`
  (`raster_filename`, `version`). Requests read the index again on their next call
  and open the new file.
- A request that already opened the old file keeps reading it: the old versions are
  never overwritten, and only deleting the layer removes them.
- That is why raster reads take no lock. Because they don't, a layer deletion may
  find one of its rasters still open: when the share refuses to remove it, the file
  is left behind and logged, and the deletion succeeds (`docs/maps.md`, "Deleting a
  layer").

A layer created in the admin starts at version 0 and has no raster, so it can't be
published until its first raster (v1) is uploaded.

## How the per-country admin works

Each country administers its own layers, layer categories, report types and upload fields at
`https://<frontend>/admin`, with its own passkey. There are no user accounts: one
passkey per country, shared by that country's admins.

### The country registry

`MAPS_ROOT/countries.json` lists each country's ISO 3166-1 alpha-2 `code`, the
**SHA-256 of its passkey** (never the passkey) and whether it is `enabled`.

- It is managed only with the countries command:
  - locally, `uv run python -m app.modules.admin.countries add|list|rotate|disable|enable`;
  - in Azure, `tools/layers-ops/layers-ops.sh <env> countries …`, which edits the registry on the share
    under a file lease and an ETag check, so two operators can't overwrite each
    other.
- `add` creates the country's empty folder and prints its passkey **once**.
- The running API picks up any change on its next request (the cache is keyed on
  the file), with no redeploy or restart.

| Action | Effect |
|---|---|
| `add PE` | New country with an empty folder. It appears on the landing page once its admin publishes a layer. |
| `rotate CR` | New passkey for Costa Rica; its admins are signed out at once. Other countries are untouched. |
| `disable EC` | Ecuador disappears from the public app and its admin is locked out. Its data stays, and its layers still resolve for analyses already open. |
| Rotating `ADMIN_SESSION_SECRET` | Every admin of every country is signed out. |

### Logging in and the session

```mermaid
sequenceDiagram
  participant B as Admin's browser
  participant A as monbo-api
  participant S as countries.json

  B->>A: POST /admin/session {passkey}
  A->>S: enabled countries and their passkey hashes
  A->>A: SHA-256(passkey), compared with every hash in constant time
  A-->>B: token (country, kid, expiry), signed HMAC-SHA256
  B->>A: GET /admin/layers (Authorization: Bearer token)
  A->>S: country still enabled? kid still its passkey's?
  A-->>B: that country's layers only
```

- **Login.**
  - The API hashes the passkey and compares it with every enabled country's hash,
    without stopping early. The passkey alone tells which country it is.
  - Failed logins are limited to 5 per client IP per 15 minutes.
- **Token.**
  - It carries the country, `kid` (the first 16 characters of that country's
    passkey hash) and an expiry (`ADMIN_SESSION_TTL_MINUTES`, 60 by default).
  - It is signed with `ADMIN_SESSION_SECRET`.
- **Every admin call** checks:
  - the signature and the expiry;
  - that the country is still registered and enabled;
  - that `kid` still matches its passkey hash.

  That is what makes `rotate` and `disable` take effect immediately.
- **Origin.** With `ADMIN_ALLOWED_ORIGIN` set, admin calls from another origin are
  rejected (403). CORS stays open for the public routes, without credentials.
- **Opt-in.** The admin only exists when `ADMIN_SESSION_SECRET` is set and the root
  has the per-country layout. Otherwise the `/admin` API routes aren't registered.

In the frontend:

- the login form shows an error where it can be fixed. An empty passkey (checked
  without calling the API) or a rejected one (401, or 422 when it is too long) shows
  under the field, which takes the focus. Too many attempts (429), an admin that isn't
  enabled (404), an origin that isn't allowed (403) or no answer shows as an alert above
  the button, because the problem isn't what was typed;
- the passkey can be shown while typing. It is hidden again when the form is sent, so
  the browser doesn't keep it as form history, and the field asks for no spell check, so
  a shown passkey doesn't reach a spelling service. It is never stored or logged;
- the token lives in `sessionStorage` (closing the tab signs out), and it is checked
  again with `GET /admin/session` when the page loads;
- any 401 goes back to the login;
- a sidebar on every signed-in page shows the administered country, the sections
  (Layers, Categories, Reports, Usage) and "Log out"; below 900 px they move into the
  header's menu. On every admin page, the login included, the header itself shows only
  "Back to home", "Methodology" and the language. "Back to home" opens the start page
  without ending the session.

### What an admin can touch

Every admin route works on **the session's country only**:

- **Layers:** listing, creating (the next id in that country, deleted ones counted),
  editing fields and metadata, publishing or hiding, and deleting a hidden layer
  (`DELETE /admin/layers/{id}`; 409 while it is published or a raster is being
  uploaded for it). They all use `<CC>/index.json` and `<CC>/metadata/`. A deleted
  layer's entry becomes a tombstone that keeps its id reserved forever, and its
  raster versions and es/en metadata are removed from `<CC>/layers/rasters/` and
  `<CC>/metadata/`, except a file another layer names (`docs/maps.md`, "Deleting a
  layer").
- **Categories:** listing, creating, editing, enabling or disabling and deleting
  (`/admin/categories`), in `<CC>/categories.json`. A published layer never changes
  meaning in place: its category can't be disabled nor change polarity, and the layer
  can't change category, until it is hidden. A category can be deleted only when it
  has no layers and is not `deforestation`: its entry becomes a tombstone that keeps
  its id reserved forever (`docs/maps.md`, "Managing categories in the admin" and
  "Deleting a category").
- **Report types:** listing, creating, renaming, publishing or unpublishing and
  deleting (`/admin/reports`), in `<CC>/reports.json`, up to 10 with the built-in EUDR
  report, which is always published and can't be deleted. A deleted report's entry
  becomes a tombstone that keeps its id reserved forever, and its `field_keys` keep
  the keys of the fields deleted with it reserved too (`docs/maps.md`, "Managing
  report types in the admin").
- **Upload fields:** listing, adding, creating, editing, activating or deactivating,
  reordering and deleting or taking out, per report (`/admin/reports/{report}/fields`;
  there is no `/admin/fields` any more). Each report owns its fields: the EUDR
  report's are `<CC>/fields.json`, and each other report's, its custom fields'
  definitions and its labels of region and association included, are in its own
  `reports.json` entry, so every write touches one file and a broken `fields.json`
  affects only EUDR. A field's key and type never change, a core field (producer, ID,
  coordinates, area, documents) only moves, a builtin field (the production date, end
  date, production, crop type, region and association) is disabled or taken out of a
  report and added back (in `fields.json`, as `"removed": true`; the EUDR minimum
  stays), and a custom field belongs to one report and can be deleted from it: its
  entry becomes a tombstone in that report that keeps its key reserved in the whole
  country forever. Keys are unique in the country; the cap of 10 custom fields and the
  label rules are per report. A file that is broken is never overwritten
  (`docs/maps.md`, "Managing fields in the admin" and "Deleting a field").
- **Rasters:** uploads go to that country's folder.
- **Other countries:** an id or a job of another country answers 404, as if it
  didn't exist.

The exception is usage, by design: `GET /admin/usage` (the Usage page's figures) and
`GET /admin/usage/events` (the raw events as CSV) answer any admin with every
country's usage, whatever the session's country. Both take an optional `country`
filter; see `docs/maps.md`, "Usage events".

**Deleting never frees an id.** An admin deletion replaces the entry, in place, by a
tombstone, `{"id": <id>, "deleted": true}`, and the id stays reserved: keys and ids
are what saved templates, exports and reports refer to, and a key is generated from a
label, so reusing it would make old data read as a new item. Upload fields
(`fields.json`, and each report's `fields` in `reports.json`), categories
(`categories.json`), report types (`reports.json`) and layers (`index.json`) follow
it:

- the storage module's validated read is the only code that knows tombstones: it
  leaves them out of every public route, admin listing, lookup by id and limit (for
  layers, `LayerStore.read_index()`; writers use `read_index_entries()`, and
  `write_index` refuses a list that drops a tombstone);
- an entry is a tombstone if and only if it has a `deleted` key, and a reader ignores
  any other key on it;
- every id the API generates or assigns counts them as taken;
- every write is a read-modify-write of the raw entries, so it keeps them as stored
  (rebuilding a file from the validated read would drop them and free their ids);
- `deleted` is strictly `true`, an id appears once per file, live or deleted, and no
  route undoes a deletion;
- `tools/layers-ops/layers-ops.sh <env> seed` rebuilds the share from Git, which has
  no tombstones, so a reseed forgets the reservations;
- in `categories.json` and `index.json`, a rollback to the release before that file's
  tombstones is safe: that release rejects each tombstone as one invalid entry and
  keeps hiding it, and a test pins it against that release's reader.

The `admin-deletion` spec states the convention. In the admin, deletion is a trash
icon that opens a confirmation (`ConfirmDeleteModal`), and editing a pencil icon
(`AdminIconButtons.tsx`), both in `components/page/admin/` and shared by the report
editor, the report types, categories and layers pages, which all delete. An off icon says why, or what to
do, as visible text, except a published layer's trash and an upload field's pencil,
which say why in their tooltip and as their accessible description (the `disabledReason` of
`AdminIconButtons.tsx`). The report editor goes further: no row shows a lock reason as
text, and its locked switches carry the reason the same way. A core field has no
switches: its row says its fixed state as text (see "Managing fields in the admin" in
`docs/maps.md`).

Writes to the share hold one process-wide lock. Each file is written to a temporary
name and renamed into place, retrying when the SMB mount refuses the rename because
another handle has the file open. Metadata is written before the index, so the index
never points at a missing file.

### Raster uploads

```mermaid
flowchart LR
  B[Admin's browser] -- "PUT /admin/layers/{id}/raster<br/>raw body, progress" --> L["Container's local disk<br/>/tmp/monbo-staging"]
  L -- "validate every pixel,<br/>convert to COG, verify" --> L
  L -- "copy" --> ST["share: .staging/"]
  ST -- "rename" --> R["share: CC/layers/rasters/&lt;stem&gt;-v&lt;n&gt;.tif"]
  R -- "atomic write" --> I["share: CC/index.json<br/>raster_filename, version"]
```

1. The browser sends the file as the raw request body. The API streams it to the
   container's **local disk** (`ADMIN_STAGING_DIR`), up to `ADMIN_MAX_UPLOAD_MB`
   (500 MB).
2. A background job validates it on that disk, much faster than over SMB:
   - one integer band and a CRS;
   - at most 50,000,000,000 pixels, read from the header before any pixel is scanned
     (`too_many_pixels`), so one oversized raster can't hold the single ingestion slot;
   - only 0, 1 and nodata, every pixel checked;
   - a pixel size matching the layer's.

   It then converts the raster to a COG and checks the conversion pixel by pixel.
   Every open of the upload and of the COG names the `GTiff` driver.
3. Only the verified COG is copied to the share and renamed to its versioned name.
   The index is then updated in one write.
4. The job's state is kept in `.jobs/` on the share:
   - its status, its phase (validating, converting) and its validation progress;
   - an error or warnings, if any.

   The admin UI polls it and can cancel it until the raster is activated.
5. **Only one ingestion runs at a time, across every country**; another upload gets
   409.

The rules and what each check means are in [maps.md](maps.md#raster-requirements).

### Adding a country

1. `tools/layers-ops/layers-ops.sh dev countries add PE`, and give the printed passkey to Peru's
   admin through a password manager.
2. Peru's admin logs in, creates its layers and uploads their rasters (the current
   GFW and TMF rasters only cover Ecuador, Colombia and Costa Rica).
3. Once a layer is published, Peru appears on the landing page.

Until Peru's admin saves its upload fields (a report's editor, from the **Reports**
page), Peru has no `fields.json` and its EUDR report uses the default configuration: the
same template, required data and report fields as before per-country fields. Until the
admin creates another report type, Peru has no `reports.json` and only the EUDR report. No code change or redeploy is needed.

## Local development

The same API runs locally with `MAPS_ROOT` pointing at a folder:

- the Git-tracked `app/maps` (flat, read-only, no admin) by default;
- or a per-country copy in `.local-maps` to try the admin.

The frontend calls the API at `NEXT_PUBLIC_API_URL`. See
[onboarding.md](onboarding.md#48-trying-the-layers-admin-locally).
