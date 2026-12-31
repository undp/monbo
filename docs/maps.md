# Map layers

A layer is a binary GeoTIFF (`1` = inside the layer, `0` = outside it) plus its
metadata in English and Spanish. What "inside" means depends on the layer's
[category](#categories): for a `deforestation` layer, forest lost after the baseline
year; for a protected-areas layer, the protected areas. The API analyzes farms
against it, serves its map tiles and draws it into the report images.

Every layer belongs to one country and to one of that country's
[categories](#categories) (all of today's layers are in `deforestation`), and each
country has its own admin. Layers are managed with the **layers admin** (`/admin` in
the frontend). Editing the files by hand is only for local work.

## Where layers live

The API reads layers from `MAPS_ROOT`:

| Environment | `MAPS_ROOT` | What it is |
|---|---|---|
| Azure | `/mnt/maps` | The per-country layout on the `maps` Azure Files share, with soft delete and snapshots ([suggested_deployment.md](suggested_deployment.md#layer-storage)) |
| Local, default | `app/maps` | The layers tracked in Git (Git LFS), in the flat layout |
| Local, trying the admin | `.local-maps` | `app/maps` migrated to the per-country layout, ignored by Git ([onboarding.md](onboarding.md#48-trying-the-layers-admin-locally)) |

The layers in Git are the source the share was seeded from. Admin changes only
reach the share: they are never committed. The API image doesn't contain them: a
container needs the share or another layers folder mounted at `MAPS_ROOT`, and the
API refuses to start when that root holds neither layout.

### Per-country layout

What the admin needs. Inside `MAPS_ROOT`:

```
countries.json                                   # the country registry
CO/index.json                                    # Colombia's layers
CO/categories.json                               # Colombia's layer categories (optional)
CO/fields.json                                   # Colombia's upload fields (optional, see "Upload fields")
CO/reports.json                                  # Colombia's report types (optional, see "Report types")
CO/layers/rasters/<stem>-v<version>.tif          # one Cloud Optimized GeoTIFF per raster version
CO/metadata/attributes/<en|es>/<name>.json       # name, alias, source... per language
CO/metadata/considerations/<en|es>/<name>.md     # Markdown notes per language (optional)
EC/...  CR/...                                   # the same for every other country
.jobs/                                           # admin ingestion jobs (share only)
usage/                                           # usage events, not layers (see below)
```

`countries.json` lists each country's ISO 3166-1 alpha-2 `code`, the SHA-256 of its
admin passkey (`passkey_hash`, never the passkey) and whether it is `enabled`. It is
managed with the countries command (see [Countries](#countries)), never by hand.

#### Usage events

In Azure, `usage/` (the API's `USAGE_DIR`) holds the usage figures the admin's Usage
page shows. Countries come from `countries.json`, so the folder is never read as one.

```
usage/<YYYY-MM>/<replica>-<pid>.jsonl   # one JSON line per event, one file per API process
usage/rollups/<YYYY-MM>.json            # a closed month, summarized: a cache
```

- **What an event holds:** the time, the step (upload, validation, analysis, report
  requested, downloaded or shared), its outcome, an anonymous browser-tab session ID, the
  country, counts and, only for a report type other than the built-in EUDR one, that
  report's id (`report`; an event without it is EUDR, so an older release, which
  rejects a line with `report`, still counts every EUDR event after a rollback). Never
  farm data: no IDs, producers, coordinates,
  justifications of the results, file names or IP addresses.
- **What counts as a report requested:** the preview the report page renders on its
  own, once per visit with a polygon and a layer ticked, and each "Actualizar vista
  previa". So on the Usage page "Reportes pedidos" goes up just by opening the report
  page, and "Pidieron un reporte" means that the session reached the report. Until
  December 2026 the preview waited for a click: don't compare those two figures across
  that change. A report downloaded is a PDF or a ZIP, never the GeoJSON.
- **What counts as a report shared:** the complete PDF handed to a phone's share
  sheet from the report's "Formato" modal (`report_shared`, sent by the browser with
  the farm count and no `format`). A share is never a download: "Reportes
  descargados" keeps its value, donuts, funnel and charts, and only its detail line
  adds the shares ("3 en un PDF · 2 en un ZIP · 4 compartidos"), on the page and in
  the usage PDF. `GET /admin/usage` counts them in `reports.shared`, and the failures
  shown to the user in `reports.shareErrors`; closing the share sheet without sharing
  sends nothing. Months summarized before December 2026 hold no share, so their rollups
  read both counters as 0 (`ROLLUP_VERSION` didn't change). In the CSV a share is a row
  whose `type` is `report_shared`, with an empty `format`.
- **More analyses than sessions is not an error.** A session is a browser tab, counted
  once per week however much it does (the same person in two tabs counts twice), while
  every analysis that succeeds counts, and so does every report download. The Usage
  page's "Tendencia semanal" card defines its three figures this way above the chart,
  also when the chart has no data (`admin:usage:weekly:definitions`). The usage PDF
  doesn't carry them.
- **Backup:** it is on the share, so it is in the share's snapshots (and in the daily
  backup, where `share_backup_enabled` is on). The API also writes every event to
  stdout, so Log Analytics keeps a copy for its retention (30 days by default).
- **Deleting old months:** delete their `usage/<YYYY-MM>/` folders and their
  `usage/rollups/<YYYY-MM>.json`. Their figures disappear from the Usage page.
- **`layers-ops.sh <env> seed` deletes them** along with the layers: restore them
  from the snapshot it takes first if they are needed
  ([suggested_deployment.md](suggested_deployment.md#starting-an-environments-layers-over)).
- **The rollups** are rebuilt from the events whenever they are missing or out of
  date, so `usage/rollups/` can always be deleted.
- **Filtering and exporting:** the Usage page shows every country or one
  (`GET /admin/usage?country=<CC>`, `unknown` for events without a country).
  "Download events (CSV)" calls `GET /admin/usage/events` with the same `from`, `to`
  and `country`: one row per event, read from the event files (never the rollups),
  ordered by time, with the columns `at`, `type`, `outcome`, `source`, `session`,
  `country`, `module`, `farms`, `polygons`, `points`, `invalidFarms`, `maps`, `format`
  and `report` (empty for EUDR and for events from before report types). It holds
  exactly what the events hold, so no farm data either.
  "Download report (PDF)" is built in the browser from the figures already on the
  page and is not recorded as an event.

### Flat layout (legacy)

The Git-tracked `app/maps` keeps the layout from before countries had their own
folders: one `index.json` at the root, each layer listing its countries in
`available_countries_codes`. The API still serves it, read-only: the public app works
and the admin stays off.

## The index

Each country's `index.json` is a list with one entry per layer:

```json
{
  "id": 0,
  "raster_filename": "gfw-v1.tif",
  "attributes_filename": "gfw.json",
  "considerations_filename": "gfw.md",
  "enabled": true,
  "version": 1,
  "pixel_size": 30,
  "baseline": "2020",
  "compared_against": "2023",
  "period_start": "2021-01-01",
  "period_end": "2023-12-31",
  "dataset_version": "GFC-2023-v1.11",
  "dataset_release_date": null,
  "references": ["https://glad.earthengine.app/view/global-forest-change"],
  "category_id": "deforestation"
}
```

- **id**: Numbered within the country, from 0, and never reused, not even after the
  layer is deleted. New layers get the country's highest id plus one, deleted layers
  included. A layer is identified by its country and its id:
  analyses, tiles and report images send both (in the flat layout, ids are unique on
  their own).
- **raster_filename**: File in `layers/rasters/`. `null` for a new layer that has no
  raster yet.
- **attributes_filename** / **considerations_filename**: Files in the metadata
  folders, the same name for both languages. New layers use `layer-<id>.json` and
  `layer-<id>.md`.
- **enabled**: Whether the layer is published. `GET /maps` only lists enabled
  layers. A disabled layer still resolves by id, so analyses and tiles that
  reference it keep working (a deleted one doesn't). Missing means `true`.
- **version**: Goes up by one with every successful raster upload. The frontend adds
  it to tile URLs (`?v=<version>`), so a new raster isn't hidden behind cached tiles
  (see "Map tiles" in `docs/architecture.md`).
  If a version or calculation field changes during an open analysis, the browser
  discards the old results and recalculates them before showing the map or report.
  A layer created in the admin starts at `0`, before it has a raster. Missing means
  `1`.
- **pixel_size**: Pixel size in meters, the layer's declared resolution. When the
  layer's `resolution` text is empty, the web shows this size as the resolution
  ("30 × 30 m"; see [The index](#the-index)). The analysis doesn't use it: it measures
  each pixel from the raster's transform.
  Uploads and later edits must agree with the raster's measured pixel area within
  5% everywhere in the raster. For a geographic CRS (degrees) the cell area changes
  with latitude, so it is checked at the latitudes nearest to and farthest from the
  equator; a raster spanning too many latitudes is rejected (reproject it to an
  equal-area CRS or split it).
- **baseline** / **compared_against**: First and last year of the loss period. Layers
  of categories that are not `temporal` have none: both are `null`. Always write
  both keys, even as `null`: releases before categories fail on a missing key (see
  [Rolling back](#rolling-back-to-a-release-before-categories)).
- **period_start** / **period_end**: First and last day of the changes the layer
  counts, as ISO dates (`yyyy-mm-dd`). They describe what the raster measures, so they
  can differ from the years: GFW and TMF keep only loss after 2020, so their period
  starts on `2021-01-01` while `baseline` is `"2020"`. Each one is optional and
  independent of the other, in any category; when both are set, the start can't be
  later than the end. A layer with years gets the ones it lacks from them at every
  release (see [Filling coverage periods from the years](#filling-coverage-periods-from-the-years)).
- **dataset_version**: The source dataset's version as its provider names it
  (`"GFC-2023-v1.11"`, `"TMF v1_2023"`), 1 to 100 characters.
- **dataset_release_date**: When the provider published that dataset version, as an
  ISO date.
- **category_id**: The layer's [category](#categories) in its country. Missing means
  `deforestation`.
- **references**: http(s) links shown with the layer.
- **available_countries_codes**: only in the flat layout, the countries the layer
  covers. In the per-country layout the folder says it.

The list may also hold **tombstones**, `{"id": 4, "deleted": true}`, which the admin
leaves in place of a layer it deletes (see [Deleting a layer](#deleting-a-layer)). An
entry with a `deleted` key is a tombstone, never a layer: a valid one has `deleted`
equal to the JSON `true` and a non-negative integer `id`. An invalid one is logged as
an error naming its position, and its integer id, if any, is still taken. Other keys on
a tombstone are ignored, but the admin never writes any. No route lists or resolves a
tombstone, and a live entry that repeats a tombstone's id (a hand edit) is left out
and logged too: a deleted id never comes back.

The four coverage and dataset fields are the evidence the due-diligence report cites
for a layer, the same in every language. Each one is `null` when the source doesn't
publish it, and a missing key also means `null`, so entries written before these
fields keep working. Every date must be a real calendar date with a year from 1900 to
2100. `GET /maps` serves them in camelCase (`periodStart`, `periodEnd`,
`datasetVersion`, `datasetReleaseDate`), always present and `null` when unknown.
They don't take part in the analysis: changing them doesn't change any ratio, and an
open analysis isn't recalculated because of them. The report prints `datasetVersion`
and `datasetReleaseDate` on each layer's scope page ("No informada por la fuente" when
`null`), and a report already rendered in the browser is rendered again when an admin
edits them.

The web labels every layer with its **coverage period**, built from `periodStart` and
`periodEnd`, never from `baseline` / `compared_against`: the years read as if the
baseline year's loss were counted ("2020–2023"), while GFW and TMF count loss from
2021 only. One helper writes the label everywhere (`coveragePeriod` and
`coveragePeriodText` in `apps/web/src/utils/layerCatalog.ts`, texts in the
`coveragePeriod` block of `locales/{es,en}/common.json`):

| The layer has | Label |
|---|---|
| Both dates | The two years, "2021–2023", or one year when both fall in the same year |
| Only `periodStart` / only `periodEnd` | "Desde 2021" / "Hasta 2023" |
| Years (`baseline` or `compared_against`) but no usable date | "Período de cobertura: no informado por la fuente" |
| No years and no dates (a non-temporal category) | Nothing ("—" in a table) |

Only the year of each date is shown, and a date that isn't `yyyy-mm-dd` counts as
unknown. The label never falls back to the analysis years: a layer with years and no
dates reads "no informado por la fuente". That lasts until its admin fills the period
or the next release fills it from the years (see
[Filling coverage periods from the years](#filling-coverage-periods-from-the-years)),
so it is a layer created in the admin since the last release, or one the command left
untouched for an invalid value. Every layer of the Git-tracked index has a period. The
label appears in:

- the report: under the layer's name in each farm sheet, in the methodology's layers
  table, and as a "Período de cobertura" row in each layer's scope and limits page;
- the stage 2 layer picker, on each layer card. A label that isn't a year range
  ("no informado…") is cut to the card's width and shows in full in a tooltip;
- the map legend of the results, as "Período de cobertura: 2021–2023", shown only for
  a layer with years (it replaced "Línea base de 2020 comparada con datos de 2023");
- the layers table of the methodology page (`/documentation#layers`);
- the admin's layers list, which shows the same period as the public app, not the
  index years ("Vigente" / "Current" for a layer without years or dates in a
  non-temporal category, "—" when nothing tells it, as for a layer whose category
  doesn't resolve).

A column or row that already says "Período" drops the "Período de cobertura:" prefix.

**A layer's short name is its alias plus its coverage years.** The alias stored in
the attributes is the acronym alone ("GFW"), and the web composes the short name
"<alias> <start year>–<end year>" from `periodStart` and `periodEnd` ("GFW 2021–2023";
"GFW 2023" when both dates fall in the same year; the alias alone when either date is
missing; the name when there is no alias). One helper writes it (`layerLabel` in
`apps/web/src/utils/layerLabel.ts`, `"short"` style; the full style is
"<name> (<short name>)"), and every view that names a layer goes through it: the
results table, the map selector, the farm detail, the report, the Excel and GeoJSON
headers, the methodology page, the layer details modal and the admin (its layers
list and the delete confirmation). So the name and the period next to it can never
disagree. **An alias never holds a year**: the API answers 422 to an alias with a
four-digit year from 1900 to 2100 ("alias must not contain a year: the years come
from the period"), and the admin form refuses it first ("Escribe solo la sigla: los
años salen del período"). Aliases saved before this rule are cleaned by the
[layer texts command](#cleaning-layer-texts-alias-and-obsolete-keys).

The report also compares `period_end` with the production date. In each temporal
category, the farm sheet compares its layers' `period_end` with the last day of the
farm's production period and says it once, at the end of the category's card:
"Cobertura incompleta" with the layers and the gap in calendar months when production
ends later, or "Cobertura no informada por la fuente" with the layers whose
`period_end` is `null`. A farm without a production date, or a report whose country
keeps `productionDate` out of it, gets neither line (see
[In the report](#in-the-report)). The summary page says it once for the whole report, and the map
pages don't say it. A temporal layer without `period_end` on a share therefore shows
as "no informada" on every farm sheet and on the summary until its country's admin
fills it in the layer form or the next release fills it from the years. The notice
never changes a result or a verdict (see `docs/onboarding.md`, step 8).

The Git-tracked `index.json` fills them for GFW and TMF (period `2021-01-01` to
`2023-12-31`, versions `GFC-2023-v1.11` and `TMF v1_2023`, from the providers' own
pages). Neither provider gives a publication date, so `dataset_release_date` is `null`
for both rather than a guessed one. The national layers carry the period their years
give under [the rule below](#filling-coverage-periods-from-the-years), with
`dataset_version` and `dataset_release_date` `null`:

| Layer (flat id) | Years | Period | Short name |
|---|---|---|---|
| MAATE (2) | 2020, 2022 | `2020-01-01` to `2022-12-31` | MAATE 2020–2022 |
| IDEAM (3) | 2020, 2023 | `2020-01-01` to `2023-12-31` | IDEAM 2020–2023 |
| MAATE (4) | 2020, 2023 | `2020-01-01` to `2023-12-31` | MAATE 2020–2023 |
| MOCUPP (5) | 2021, 2022 | `2021-01-01` to `2022-12-31` | MOCUPP 2021–2022 |

These are an approximation from the years, not dates the sources published: a
country's admin can replace them in the layer form, and no later release overwrites
that. The file only [seeds new shares](#seeding-a-new-share): on an existing share,
each country's admin fills its own copies in the layer form, and every release fills
the periods they left empty.

The admin always writes these fields with the right types. A hand edit of the share
that doesn't (a `version` of `"3"`, `references` that aren't a list of strings, a
`period_start` that isn't an ISO date, a period whose start is after its end) hides
only that layer: see "What the public app offers" in
[Managing categories in the admin](#managing-categories-in-the-admin).

The attributes files hold `name` and `alias` (required) plus the optional
`coverage`, `source`, `resolution` and `updateFrequency`. Considerations are Markdown.
These are free text per language: the attributes' `coverage` is the geographic
coverage, not the period. **Each datum is stored once**, so the free texts that
repeated an index field are gone:

| Shown as | Comes from | No longer stored |
|---|---|---|
| Short name ("GFW 2021–2023") | `alias` (the acronym alone) + `period_start` / `period_end` | the years in the alias |
| Coverage period ("2021–2023") | `period_start` / `period_end` | `contentDate` |
| Dataset release date | `dataset_release_date` | `publishDate` |

`GET /maps` (`BaseMapData`) serves `resolution` (`null` when empty) and no
`contentDate` or `publishDate`. The admin's `LayerAttributes` accepts only `name`,
`alias`, `coverage`, `source`, `resolution` and `updateFrequency`, and answers 422 to
any other key; `StoredAttributes` ignores the two old keys when a file still holds
them. The [layer texts command](#cleaning-layer-texts-alias-and-obsolete-keys) deletes
them.

**The resolution is the admin's text, or else the pixel size.** `resolution` is the
admin's own wording, per language ("30 x 30 metros", "30 x 30 metros (correspondiente a
la resolución de Landsat)"), and every view shows it whole: the layer details modal,
the report's scope page and methodology table, and the methodology page
(`/documentation#layers`). Only when it is empty does the web build one from
`pixel_size`, "30 × 30 m" with the language's decimal separator ("0,5 × 0,5 m" in
Spanish). One helper decides (`layerResolution` in `utils/layerLabel.ts`). The stage 2
layer picker shows it as a short tag (`shortResolution`): a text with a size reads
"30 × 30 m" (or "km"), any other is cut at 24 characters, and a tag shorter than the
text shows the whole text in a tooltip; the text built from `pixel_size` has no
tooltip.

**A layer's details show only what is known.** The stage 2 "Detalles de las capas"
modal and each layer's scope and limits page in the report list the same rows, in
this order, from one helper (`layerDetails` in `apps/web/src/utils/layerDetails.ts`):
coverage, source, resolution, coverage period, update frequency, dataset version and
dataset release date. An unknown coverage, source, resolution, period or update
frequency is left out, never printed as "N/D". The dataset version and release date
always show, as "No informada por la fuente" / "Not reported by the source" when
`null`. Empty references and considerations are left out with their titles. The
report's farm sheet prints no period line under a layer without a period, and its
methodology's layers table prints "—" for an unknown source or period.

### Filling coverage periods from the years

One command derives each layer's missing coverage period from its years
(`app/modules/layers/coverage_periods.py`, on a share through `layers-ops.sh`). It
runs once per release, so no country's admin has to type the periods:

- **The rule.** `period_start` is 1 January of `baseline` and `period_end` is
  31 December of `compared_against`: IDEAM, 2020 and 2023, gets `2020-01-01` to
  `2023-12-31`.
- **GFW and TMF start a year later.** A layer whose `attributes_filename` is
  `gfw.json` or `tmf.json` starts on 1 January of the year **after** `baseline`
  (`2021-01-01` for 2020), because those rasters keep only the loss after the baseline
  year (`gt(baseline)` in `tools/update-gfw-tmf/run.py`). The file name identifies
  them because every country's copy keeps it and the admin never renames it.
- **Only `null` is filled.** A field that is `null` or missing gets its value; a field
  already set, by an admin or by the repository, never changes. Each field counts on
  its own: a layer with only `period_start` set gets only its `period_end`.
- **Layers without years are left alone** (a non-temporal category). So is a layer
  whose years or stored period are invalid, or whose result would start after it ends
  (GFW with both years 2020): the command prints a warning naming the layer, and its
  admin fixes it in the layer form.
- **It writes only what changed.** An index is written only when one of its entries
  changed, and an entry keeps every other key as stored (the defaults `GET /maps` adds
  are never written back). A second run changes nothing.
- **Dataset fields are not derived.** `dataset_version` and `dataset_release_date`
  stay a manual step in the layer form.
- **Deleted layers are kept as they are.** A tombstone is written back unchanged,
  without a warning, so the command never frees a deleted id.

```sh
# in apps/api, on a local layers root (flat or per-country)
uv run python -m app.modules.layers.coverage_periods --root <dir> --dry-run
uv run python -m app.modules.layers.coverage_periods --root <dir>

# on an environment's share, every registered country
tools/layers-ops/layers-ops.sh <env> periods --dry-run
tools/layers-ops/layers-ops.sh <env> periods
tools/layers-ops/layers-ops.sh <env> periods unlock CO   # only after an interrupted run
```

Each filled field is one line with the country, the layer id, the field, and the old
and new values (`CO 3 period_end: null -> 2023-12-31`; the flat layout shows `-` as the
country). `--dry-run` prints the same lines and writes nothing. On
`apps/api/app/maps` the local command reports no changes: the repository index is
already what the rule derives, and `tests/modules/layers/test_coverage_periods.py`
checks it. Edit that file by hand rather than with the command, which would rewrite
its formatting.

On a share, the command downloads each registered country's `<CC>/index.json` and
uploads only the ones that changed, each under a lease on that file and only if
nobody saved it since the download. When someone did (an admin saving a layer), or a
country's index can't be read, that country is reported and skipped, the others go
on, and the command fails: run it again, it is idempotent. While the lease is held, an
admin save to that country's layers fails and has to be retried. A run killed
mid-upload can leave the lease behind, blocking that country's saves: after checking
that no `periods` command is running, `periods unlock CC` breaks it. The API picks up
the new indexes on its next request, without a redeploy. The release procedure is in
[suggested_deployment.md](suggested_deployment.md#coverage-periods-at-every-release).

What this means for a country's admin:

- **An empty period field doesn't stay empty.** For a layer with years, a period
  field left empty in the layer form is filled at the next release. To keep a period
  that differs from the rule, type it in: it is then never overwritten.
- **A layer built from GFW or TMF in the admin** (a
  [forest-masked](#forest-masked-gfw-and-tmf-gfc2020) one, say) has a
  `layer-<id>.json` attributes file, so it gets the plain rule: a start on 1 January
  of the baseline year, one year too early. Set its period in the form before the
  next release.
- **A new raster year doesn't move the period.** A `period_end` already set is never
  overwritten, so after uploading a new GFW or TMF year, update the period end in the
  form as before (see [Managing layers in the admin](#managing-layers-in-the-admin)).

### Cleaning layer texts (alias and obsolete keys)

Layer texts saved before the [one-datum-once rule](#the-index) still hold an alias with
years ("GFW 2020-2023") and the free texts `contentDate` and `publishDate`. Left
there, the web would print "GFW 2020-2023 2021–2023", and the admin would refuse to save the layer until its alias loses its years. One idempotent
command cleans them (`app/modules/layers/layer_texts.py`, on a share through
`layers-ops.sh`):

- **The alias loses its trailing years**: "GFW 2020-2023" → "GFW", "MOCUPP 2021-2022"
  → "MOCUPP", also with a single year, an en or em dash, a slash or parentheses
  ("X (2020–2023)" → "X").
- **`contentDate` and `publishDate` are deleted.** The other keys stay, in their
  order; `resolution` is the admin's text and is never touched.
- **It warns and changes nothing** for an alias that is only years (it would become
  empty), that still holds a year elsewhere ("GFW 2020 v2"), or that isn't text. The
  layer's admin fixes those in `/admin`.
- **It touches only the attributes files**, in `es` and `en`, of every layer of the
  index (tombstones skipped). It never writes `index.json`. A second run changes
  nothing.

```sh
# in apps/api, on a local layers root (flat or per-country)
uv run python -m app.modules.layers.layer_texts --root <dir> --dry-run
uv run python -m app.modules.layers.layer_texts --root <dir>

# on an environment's share, every registered country
tools/layers-ops/layers-ops.sh <env> texts --dry-run
tools/layers-ops/layers-ops.sh <env> texts
tools/layers-ops/layers-ops.sh <env> texts unlock CO/metadata/attributes/es/gfw.json   # only after an interrupted run
```

Each change is one line with the country, the layer id, the language and the field
(`CO 0 es alias: 'GFW 2020-2023' -> 'GFW'`, `CO 0 es contentDate: removed (was '…')`;
the flat layout shows `-` as the country), and a warning starts with `Warning:`.
`--dry-run` prints the same lines and writes nothing. The Git-tracked files
(`apps/api/app/maps/metadata/attributes/{es,en}/*.json`) are already clean, and
`tests/modules/layers/test_layer_texts.py` keeps them so, so a new share seeded from
Git needs no run.

On a share, it uploads only the attributes files that changed, each under a lease and
only if nobody saved it since the download, like the
[coverage periods command](#filling-coverage-periods-from-the-years). A file an admin
saved meanwhile, or one still leased, is reported (`<path>: not uploaded. …`) and
skipped, the others go on, and the command fails: run it again. A run killed
mid-upload can leave a lease on one file: after checking that no `texts` command is
running, `texts unlock <path>` breaks it. When to run it is in
[suggested_deployment.md](suggested_deployment.md#layer-texts-before-the-deploy).

## Categories

A category groups a country's layers and says how a layer's result reads. The API
always returns the same `value` for a farm and a layer: the fraction of the farm inside
the layer's `1` pixels. The category tells the web what that means:

- **polarity**: `avoid` when coinciding with the layer is a finding (deforestation,
  protected areas): the finding is `value`, the part of the farm on `1` pixels.
  `required` when *not* coinciding is a finding (agricultural frontier): the finding
  is `1 - value`, the part of the farm on `0` pixels. The raster is painted the same
  way under both: `1` where the layer's subject is (the loss, the protected area, the
  area where production is allowed), `0` elsewhere. The polarity alone decides
  whether lying on the `1`s is good or bad. It also decides two things the user sees:
  - the **color** of the `1` pixels on the map, its legend and the report's images:
    green under `required`, red under `avoid`. The category's own `color` doesn't
    paint pixels;
  - the **name of the percentage** shown with a result. The percentage is always the
    part of the farm inside the layer, with findings or without them. Under `avoid`
    that part is the finding. Under `required` it is the part that complies, so it is
    named ("82% dentro" / "82% inside"; "Dentro de la capa" in the PDF), while the
    threshold still applies to the part outside, 18% here. The downloads carry the same
    part (see [In the exports](#in-the-exports)).
- **threshold**: a farm has findings when `100 × finding > threshold_percentage`.
  Under `required`, a `value` within 1e-10 of 1 counts as full coverage, with no
  finding (see "From the ratio to a result" in `docs/deforestation_calculation.md`).
  Without one, the global `DEFORESTATION_THRESHOLD_PERCENTAGE` applies. Dev and prod
  set it to 0 (`infra/terraform/apps/envs/*.tfvars`), so such a category flags any
  finding: give a category its own threshold when it should tolerate some, as CO's
  agricultural frontier should (it used to inherit the former global 2).
- **result labels**: the wording of a result without findings (`ok`) and with
  findings (`flagged`), in both languages. They are the category's data, edited in the
  admin, and a change applies at once, without recalculating. The `flagged` label reads
  next to the percentage, so under `required` word it to agree with the part inside:
  "58,9% dentro · Con área fuera de la frontera agrícola" is clear, while "58,9% dentro
  · Fuera de la frontera agrícola" reads as a contradiction.

**Nodata and the area outside the raster count as `0`.** The analysis counts only the
pixels equal to `1` (`get_loss_area_fraction` in
`apps/api/app/modules/layer_analysis/helpers.py`) and divides by the farm's whole
area, so a nodata pixel inside the farm, and the part of a farm beyond the raster's
edge, read as `0`. Under `avoid` they never add to the finding, so a gap in the data
can hide one. Under `required` they are part of the finding, so a gap in the data
creates one: a `required` raster must cover everything allowed with `1`. A farm
entirely outside the raster still gets `value: null` ("Sin dato"). This is the
intended behaviour, not a bug, and there is no third result for a farm partly on
nodata. Neither mistake raises an error: a category with the wrong polarity, or a
raster painted the wrong way round, gives every farm the opposite result. That is why
the admin and the methodology explain it (below, and the "More detail" block of
`apps/web/src/content/documentation/{es,en}/categories.md`).

A country's categories live in `<CC>/categories.json`, a list like this one:

```json
{
  "id": "protected_areas",
  "name": {"es": "Áreas protegidas", "en": "Protected areas"},
  "description": {"es": "…", "en": "…"},
  "icon": "shield",
  "color": "#1565c0",
  "polarity": "avoid",
  "threshold_percentage": 0,
  "result_labels": {
    "ok": {"es": "Fuera de áreas protegidas", "en": "Outside protected areas"},
    "flagged": {"es": "En área protegida", "en": "In a protected area"}
  },
  "temporal": false,
  "enabled": true
}
```

- **id**: lowercase letters, digits and `_`, starting with a letter. Never reused,
  not even after the category is deleted.
- **name** / **description**: both languages. **icon**: one of `forest`, `park`, `wetland`,
  `leaf`, `wildlife`, `shield`, `legal`, `community`, `map`, `global`, `water`, `coast`,
  `flood`, `agriculture`, `crop`, `coffee`, `pasture`, `mountain`, `volcano`, `landslide`,
  `fire`, `mining`, `infrastructure`, `settlement`, `industry`, `layers` (`CategoryIcon` in
  `apps/api/app/models/categories.py`). **color**: `#rrggbb`.
- **threshold_percentage**: 0 to 100, or `null` for the global threshold.
- **temporal**: whether the category's layers have `baseline` and
  `compared_against`.
- **enabled**: a disabled category hides its layers from the public app.

The list may also hold **tombstones**, `{"id": "frontier", "deleted": true}`, which
the admin leaves in place of a category it deletes (see
[Deleting a category](#deleting-a-category)). An entry with a `deleted` key is a
tombstone: `deleted` must be the JSON `true` and `id` a valid category id other than
`deforestation`, or the entry is rejected like a broken category. Other keys on a
tombstone are ignored, but the admin never writes any. A tombstone is not a category
and is not a problem: no route lists it, no layer resolves to it and no error names it.

Every country has a built-in **`deforestation`** category (`avoid`, `temporal`, the
global threshold), used when the file doesn't define one, so a country without
`categories.json` keeps working as before. A country that stores its own
`deforestation` replaces the built-in one. The flat layout has no categories file:
its only category is the built-in one.

The built-in labels state what the layers detected, not a risk conclusion, which
belongs to the operator: "Sin pérdida detectada" / "No loss detected" (`ok`) and
"Requiere verificación" / "Requires verification" (`flagged`), in `DEFAULT_CATEGORY`
(`apps/api/app/modules/layers/categories.py`). A stored `deforestation` keeps its own
labels when the built-in ones change: `migrate_countries` seeds each country with a
copy of the built-in category, and editing it in the admin stores it too. Before
December 2026 the built-in labels were "Libre de deforestación" / "Deforestation-free"
and "Con deforestación" / "With deforestation", so a country seeded or edited before
then shows them until its admin edits the category's texts.
`GET /categories?country=CC` shows which countries still do.

`GET /categories?country=CC` returns a country's enabled categories, with both
languages and the threshold already resolved. `GET /maps` gives each layer's
`categoryId`.

**When a category is broken.** Each category in the file is checked on its own. A
layer whose category doesn't resolve is hidden from the public app, the rest of the
country keeps working, and the API logs an error naming the country, the layer and the
category. Analyses and tiles that already use the layer still resolve it by id. The
storage module tags the layer with the reason (`category_issue`), so the admin can
show it:

| Code | Why |
|---|---|
| `unknown_category` | The country has no category with that id, or it was deleted. |
| `invalid_category` | The category is in the file but fails validation, or its id is repeated. |
| `unreadable_categories` | `categories.json` is not valid JSON or not a list, or can't be read: no category resolves, not even `deforestation`. A read error is retried on the next request. |

A stored `deforestation` that fails validation is not replaced by the built-in one: its
layers are hidden rather than judged with the global threshold instead of the
country's.

### Managing categories in the admin

The admin API manages the session's country's categories (`/admin/categories`), and
the admin's **Categories** page (`/[locale]/admin/categories`) uses it:

- `GET /admin/categories` lists them, enabled or not, with their own threshold (`null`:
  the global one) and how many layers, and published layers, each has. It also says
  whether `categories.json` can be read (`readable`) and lists the problems of its
  entries (`errors`). A rejected entry is not listed.
- `POST /admin/categories` creates one, enabled. The API makes its permanent `id` from
  the Spanish name ("Frontera agrícola" → `frontera_agricola`). An id already used in
  the country, even by a rejected entry or a deleted category, and the reserved `deforestation` and `new` (the
  admin's create page) get `_2`, `_3`... The response returns it.
- `PUT /admin/categories/{id}` replaces its fields. Editing the built-in
  `deforestation` stores it, first in the file. Editing a rejected entry repairs it.
- `PATCH /admin/categories/{id}` enables or disables it.
- `DELETE /admin/categories/{id}` deletes it (see
  [Deleting a category](#deleting-a-category)) and returns the country's categories,
  in the same shape as `GET /admin/categories`. An id the country doesn't have, or has
  already deleted, answers 404 to every route above.

**A published layer never changes meaning in place.** The admin answers 400, and the
message names the layers to hide first, when:

| Action | Refused when |
|---|---|
| Disable or enable a category | it has published layers |
| Change a category's polarity | it has published layers |
| Change whether a category is temporal | it has any layer |
| Repair a rejected category, or create one whose id layers already use | any of those layers is published, or their years don't fit its `temporal` |
| Publish a layer | its category is disabled or doesn't resolve, or the layer's years don't fit it |
| Move a layer to another category | the layer is published |

Years fit when a temporal category's layers have both years and the others have
none, each year is an integer from 1900 to 2100 and the baseline is not after the
comparison year (the same rules as creating a layer). Thresholds, texts, icon and
color can change at any time. A repair keeps the entry's `enabled`: only `PATCH`
publishes or hides a category.

**What the public app offers, whatever edited the share.** `GET /maps` and
`GET /countries` only offer a layer whose `enabled` is `true` (a string like
`"false"` doesn't count), whose category resolves and is enabled, whose years fit
that category, whose index fields have valid types and whose raster file exists. Any
other layer is hidden, logged once as an error naming the country, the layer and the
reason, and shown in the admin with `category_issue` or `layer_issue`. One bad layer
never takes down the listing of its country or of any other. Like any hidden layer,
it still resolves by id for analyses already open, with three exceptions: an entry
whose `id` isn't an integer is skipped by every lookup by id (analysis, tiles,
images and the admin; a boolean never counts as an id), so the rest of its country
keeps working; an analysis of a layer whose `version` is invalid answers 400
naming the layer and `version`; and the map tiles and report images
(`GET /layer_analysis/tiles/...`, `POST /layer_analysis/generate-image`) of a layer
whose `raster_filename` is present but neither `null` nor a string (`5`,
`["loss.tif"]`) answer 400 naming the layer and `raster_filename`, rather than a 500.
A layer without a raster (`raster_filename` missing, `null` or empty) still answers
404 "Map raster not found" there, and an analysis of either kind of layer still
answers 200 with `value: null` for every farm, the intended per-map failure.

| `layer_issue` | Why |
|---|---|
| `invalid_fields` | An index field has the wrong type, by the rules of creating a layer (below). Checked first. |
| `years_mismatch` | Its years don't fit its category's `temporal`. |
| `missing_raster` | Its raster file doesn't exist. |

The type check is strict, because other code does arithmetic on these values: `id`
is an integer; `version` an integer of at least 0 (`"3"` is not one); `pixel_size` a
finite number greater than 0 and at most 10000; `references` missing or a list of
strings; `raster_filename` missing, `null` or a string; `attributes_filename` and
`considerations_filename` strings. A boolean never counts as a number. It checks only
types: a `references` link that isn't http(s) is not caught here.

**The admin UI explains these rules before the admin hits them.** On the Categories
page and in the category editor (`/admin/categories/new` and
`/admin/categories/<id>`, a page of its own), a control that a rule blocks is locked,
with a text beside it:

- **On a category's card**, the enable switch and the trash icon. The card names each
  layer once, published and hidden apart ("2 capas publicadas: A, B · 1 capa oculta:
  C"; a group whose names didn't load shows only its count), so the locks' texts only
  say what to do: hide the published layers, or move or delete the category's layers.
  One "Ir a capas" link to the layers page follows them.
- **In the category editor**, the polarity and "layers compare two years". Both texts
  name the layers, because the editor lists them nowhere else. The polarity's also says
  what the change would do (a farm with findings today could come out without them, and
  the other way round) and has the "Ir a capas" link. With unsaved changes the link
  asks first ("¿Salir sin guardar?"), unless it is opened in another tab. No other way
  out of the editor asks: "Cancelar", the way back and the sidebar drop the changes.
- **In the layer form**, a published layer's category: hide the layer first.

The link is `AdminLayersLink.tsx`, and the texts are `admin:categories:locks`
(`describeLock` in `categoryRules.ts`). The link opens in the same tab because the
admin session lives in the tab's `sessionStorage`.

The polarity has no default: a new category can't be saved until the admin chooses it,
and the editor's preview, beside the form, classifies two example polygons with the app's own classifier, so it shows
which polygon gets the observation. The editor states the polarity, the threshold and
the result texts in terms of the raster: under `avoid` the finding is the farm's part
on `1` pixels, under `required` its part on `0` pixels, nodata and the area outside
the raster included (the help texts change with the chosen polarity, and before one
is chosen they name no pixels). The preview adds a 6×6 pixel grid
(`PixelGridPreview.tsx`, geometry in `pixelGridExample.ts`) with a farm outline over
it: the part that counts as a finding is hatched, with its percentage and the result
chip the classifier gives it under the form's threshold, and switching the polarity
moves the hatching from the `1`s to the `0`s. A chip with findings reads as a result
does in the app: under `required` it names the part inside the layer, while the
hatched part is what lies outside it. The Categories page's cards state each
polarity the same way. Below its generic "0 outside, 1 inside" text, a layer's Raster
section says, for the layer's saved category, what to paint with `1` and how nodata
counts under its polarity; when the category doesn't resolve, only the generic text
shows. The layer form shows the forest baseline and
last loss years only for a temporal category and sends them as `null` otherwise.
The layers list and the layer editor say why an enabled layer isn't public
(`category_issue`, a disabled category, `layer_issue`) and how to fix it. Rejected
entries of `categories.json` are reported on the Categories page but repaired on the
share, not from the UI.

Writes change one entry of `categories.json` and keep the others as they are stored,
rejected ones and tombstones included, so nothing the API can't validate (a hand edit, a file from a
later release) is lost. When the file can't be read at all, every category write
answers 409 and the file is left alone: fix it on the share (it is in the share's
daily snapshot).

### Deleting a category

A country's admin can delete a category it no longer needs. Each card on the
Categories page has a pencil icon, which opens the category editor, and a trash icon,
which deletes the category after a confirmation (`ConfirmDeleteModal`). Two
categories can't be deleted:

- **`deforestation`**, built-in or stored: every country has it. Its card has no
  trash icon, and the API answers 400.
- **A category with layers**, published or hidden. Its trash icon is off and the card
  says which layers use it (by alias) and what to do: move them to another category,
  or delete them, first. The API answers 409 naming the layers' ids. There is no
  cascade: deleting a category never touches a layer.

What a deletion does:

- **The entry becomes a tombstone**, in place: `{"id": "frontier", "deleted": true}`
  replaces the whole category, names, labels, threshold and polarity included. No
  route undoes it: to have the category again, create a new one.
- **The id stays reserved forever.** Ids come from the Spanish name, and a layer, a
  result or a report refers to its category by id, so a new "Frontier" after deleting
  `frontier` gets `frontier_2`. The admin doesn't list reserved ids.
- **Readers never see it.** `GET /categories`, `GET /admin/categories` and the lookups
  of every admin route leave it out (an edit, toggle or delete of a deleted id is a
  404). A layer that still points at the id (a hand edit of `index.json`) gets
  `unknown_category` and is hidden from the public app.
- **A rejected entry is not deleted.** A category that fails validation answers 400:
  repair it with `PUT` first, then delete it. A `categories.json` that can't be read
  answers 409, like every category write.

In the admin, a refusal shows the API's reason in a notice; a 404 (the category was
deleted in another tab) also reloads the list. The success notice names the deleted
category.

**A reseed forgets the reservations**, as for fields: the tombstones live only on the
share, and `tools/layers-ops/layers-ops.sh <env> seed` rebuilds it from Git, which has
none.

**Rolling back over a tombstone.** The release before category deletion rejects a
tombstone as one invalid entry: the deleted category stays hidden, the other
categories and their layers keep working, and its id is still counted as taken. Its
Categories page lists the tombstone among the file's problems. **Don't repair it with
`PUT`** under that release: that would bring the category back.

### Rolling back to a release before categories

Releases without categories ignore `category_id` and
`categories.json`: `GET /maps`, analyses, tiles and the admin keep working, and admin
edits keep each layer's `category_id`. Checked on 2026-11-16 by running that API
against a root with categories. What changes silently, and what to do **before
rolling back**:

- That release treats **every** layer as deforestation. A layer of a `required`
  category (agricultural frontier) would show inverted results. **Hide every layer
  whose category is not `deforestation`** in the admin.
- It only knows the global `DEFORESTATION_THRESHOLD_PERCENTAGE`. A country that stores
  its own `deforestation` with a `threshold_percentage` goes back to the global
  threshold, which applies to every country: **note it in the release notes**.
- It doesn't hide layers because of their category. Layers hidden today by a disabled
  or broken category (`category_issue`) are published again: **hide them in the admin
  first**.
- It answers 500 on `GET /maps` for a layer without a `baseline` or
  `compared_against` key, so the keys are always written (as `null` when empty).

## Upload fields

A country's upload fields are the columns its upload template, its report and its
exports carry, in order. They live next to the layers because they are per-country
configuration on the same share, read and written by the same storage module.

Since December 2026 a country has one field list per **report type** (see
[Report types](#report-types)): the built-in EUDR report, whose list is
`<CC>/fields.json`, and up to 9 more in `<CC>/reports.json`. **Each report owns its
fields**: its builtin fields and their flags, its labels of `region` and `association`,
its order and its custom fields, which no other report shares. `fields.json` is only
the EUDR report; no other report reads it (until late December 2026 it was also the
country's catalogue, from which every report drew its custom fields and labels). What
this section says about "the country's fields" holds for the EUDR report, and for every
other report with that report's own fields (see [Report types](#report-types)).

**Wired into: the API, the upload template, the upload examples, the Excel reader,
the geo file reader, the manual farm form, the farm details, the PDF report and the
Excel and GeoJSON exports.** Each country's admin edits them in each report's editor,
from the **Reports** page (see
[Managing fields in the admin](#managing-fields-in-the-admin)), the API serves them
with each report (`GET /reports`), the web loads them for the selected country, and
`POST /farms/parse` validates each farm against the chosen report's (see
[Validating uploaded farms](#validating-uploaded-farms)). The upload template is
generated from them and the Excel of methods 1 and 3 is read by them (see
[In the template and the Excel reader](#in-the-template-and-the-excel-reader)), and so
are the geo files of method 2 (see [In the geo file reader](#in-the-geo-file-reader))
and the farms drawn on the map (see
[In the manual farm form](#in-the-manual-farm-form)). The Excel and GeoJSON examples
of each upload card are generated from them too, so they upload without errors (see
[In the upload examples](#in-the-upload-examples)). The farm details on the
results map show a farm's enabled region, association and custom values, and its
documents (see [In the farm details](#in-the-farm-details)), and the PDF report
prints the ones in the report (see [In the report](#in-the-report)). The results Excel
exports write the country's template columns and the GeoJSON exports its fields in the
report (see [In the exports](#in-the-exports)). The upload step reads the fields of the
report chosen for the flow; the farm details, the report and the exports read the fields
of the report the loaded farms were parsed with. The tables (upload list, validation,
analysis) don't read the fields: their crop and production columns follow the farms'
values instead (see [Farms without production data](#farms-without-production-data)).
A `fields.json` or `reports.json` changes no other public screen or file.

### Kinds of field

Every field has an `id` and one of three kinds:

- **core**: `id`, `producer`, `coordinates` (format, geometry type and coordinates),
  `area` and `documents` (three document name/link pairs). They are fixed in code:
  always enabled, always in the report, with their default labels, required for
  `producer` and `coordinates` and optional for `id`, `area` and `documents`. A
  country only chooses their position.
- **builtin**: `productionDate`, `productionDateEnd`, `production` (quantity and
  unit), `cropType`, `region` and `association`. Each can be enabled, required and in
  the report. Only `region` and `association` can be relabelled: the four production
  fields keep their default labels. In the EUDR report, `productionDate`, `production`
  and `cropType` are the **EUDR minimum**: always enabled, required and in the report,
  whatever `fields.json` stores. Only the other report types can relax them. A builtin
  field may be taken out of a report and added back (see
  [Managing fields in the admin](#managing-fields-in-the-admin)); out of a report it is
  still listed, disabled, so every reader finds every builtin field.
- **custom**: up to 10 fields per report that a country's admin creates in that
  report, each with its own key, type and labels. A custom field belongs to one report
  only: EUDR's live in `fields.json`, another report's in its entry of `reports.json`.
  Its key is unique in the whole country (see
  [Managing fields in the admin](#managing-fields-in-the-admin)).

Until December 2026 the four production fields were core (always enabled and
required) and `documents` was builtin. They became configurable because a country
that analyses other categories than deforestation (agricultural frontier, protected
areas) may not have that data, and none of it feeds the analysis: the ratio and the
results never read it. `documents` became core, always present and optional, so a
country can no longer require nor hide them: a country that had disabled, required or
excluded them from the report gets them back enabled, optional and in the report, and
every farm's document links are checked again (spec `upload-fields`). With report
types, the EUDR report locked the production date, the production and the crop type
again (stored flags that relax them are ignored, without making the file invalid), and
a country that doesn't ask for them uses another report type.

### The fields file

The EUDR report's fields live in `<CC>/fields.json`, a JSON list whose order is the
order of that report's template, report and exports (another report type keeps its own
fields, in its own order, in `reports.json`, see [Report types](#report-types)). Its keys are snake_case, like the rest
of the share:

```json
[
  {"id": "producer"},
  {"id": "id"},
  {"id": "region", "enabled": true, "required": true, "in_report": true,
   "label": {"es": "Departamento", "en": "Department"}},
  {"id": "lote", "type": "text",
   "label": {"es": "N° de lote", "en": "Lot number"},
   "example": {"es": "L-204", "en": "L-204"},
   "enabled": true, "required": false, "in_report": true},
  {"id": "certificac", "deleted": true}
]
```

- **A core entry** (`{"id": "producer"}`) only places the field. Any other key on it
  (flags, `label`) is ignored, so a core field can't be disabled, made optional,
  relabelled or left out of the report. That includes a `documents` entry stored with
  flags or a label while it was builtin: the file stays valid and the flags are
  ignored.
- **A builtin entry** may set `enabled`, `required` and `in_report`. A missing flag
  takes the field's default: enabled and in the report for every builtin, required
  for `productionDate`, `production` and `cropType`, not required for
  `productionDateEnd`, `region` and `association`. So a bare `{"id": "cropType"}`, as
  the admin writes for every field the first time, keeps the crop type required.
  For the EUDR minimum (`productionDate`, `production`, `cropType`) the stored flags
  are kept in the file but ignored: those three are always enabled, required and in
  the report. `label` (`es` and `en`, 1 to 60 characters each) is accepted only on
  `region` and `association`: on a production field it is an error.
- **`removed: true` on a builtin entry** takes the field out of the EUDR report: it is
  served with `enabled`, `required` and `in_report` all `false` whatever its other
  flags, and the admin lists it under «Agregar campo» instead of as a row. The admin
  writes it as `{"id": "region", "enabled": false, "removed": true}`, in the entry's
  place and without its label, so a release that doesn't know `removed` (unknown keys
  are ignored) reads the field as disabled: it stays out either way. Absence can't mean
  "out", because a builtin the file doesn't list is appended enabled (below). `removed`
  is strict (`"yes"` makes the file invalid), and on the EUDR minimum it is ignored like
  any flag that relaxes it. Adding the field back replaces the entry and drops the flag.
- **Any other entry is a custom field:**
  - `id`, its key: lowercase letters, digits and `_`, starting with a letter, at most
    10 characters, and none of `id`, `area`, `country`, `croptype`, `documents`,
    `producer`, `production` or `region` (the web matches template headers
    case-insensitively, so a key can't collide with a core or builtin column). The
    file accepts any other key, but the admin never makes one equal to a name the geo
    file reader or the exports already use (`cultivo`, `status`: see
    [Managing fields in the admin](#managing-fields-in-the-admin));
  - `type`: `text`, `number`, `date` or `link`;
  - `label`: `es` and `en`, 1 to 60 characters each;
  - `example` (optional): `es` and `en`, 1 to 100 characters each;
  - `enabled`, `required` and `in_report`, defaulting to `true`, `false` and `true`.
    `enabled: false` is the «Activo» switch off: the field stays in the EUDR report's
    editor and asks for nothing. Another report's custom fields are never here.
- **An entry with a `deleted` key is a tombstone**, what the admin leaves in place of
  a custom field it deletes: `{"id": "<key>", "deleted": true}`. `deleted` must be the
  JSON `true` (`"true"`, `1` or `false` make the file invalid, so a hand edit can't
  half-delete a field), and `id` must be a valid custom key: a core or builtin id is
  an error ("a core or builtin field can't be deleted"). A tombstone is not a field:
  `GET /fields`, the admin and every reader leave it out, it doesn't count toward the
  10 custom fields, and its key stays reserved forever (see
  [Deleting a field](#deleting-a-field)). Other keys on it are ignored, but the admin
  never writes any.
- **Values are strict:** `"true"` or `1` is not a flag. Unknown keys are ignored, so a
  file written by a later release still loads.
- **Core and builtin fields the file doesn't list** are appended after the listed
  ones, in default order, with their default flags. That is not an error: a release
  that adds a builtin field doesn't invalidate any country's file.
- **A disabled field keeps its stored flags**, but its effective `required` and
  `in_report` are `false`: `GET /fields` returns them that way.
- **The end date follows the start date.** While `productionDate` is disabled,
  `productionDateEnd` is effectively disabled too (`enabled`, `required` and
  `in_report` all `false` in `GET /fields`, `GET /reports`,
  `GET /admin/reports/{report}/fields` and `POST /farms/parse`), whatever its stored
  flags. The same holds inside each report type, with that report's flags. The file stays valid and its stored
  entry is kept, so enabling the start date again brings the end date back as stored.
  The admin refuses the incoherent combinations (see
  [Managing fields in the admin](#managing-fields-in-the-admin)).

### The default configuration

The default is the template as it was before per-country fields: `id`, `producer`,
`productionDate`, `productionDateEnd`, `production`, `region`, `coordinates`, `area`,
`cropType`, `association` and `documents`, every field enabled and in the report,
`producer`, `coordinates`, `productionDate`, `production` and `cropType` required, and
the template's row-2 headers as labels
(`DEFAULT_FIELDS` in `apps/api/app/modules/layers/fields.py`). A country's EUDR report
gets it when:

- it has no `fields.json` (no problem is reported);
- its file is invalid or can't be read (see below);
- the root uses the flat layout;
- the country isn't registered or is disabled, even with a valid file.

The web gets a country's configuration only from `GET /reports`, never from anywhere
else. While a country's fields are `null` (not loaded yet, the request failed, or the
farms' report is no longer listed),
each part that reads them falls back on its behaviour from before per-country fields,
which equals the default configuration: the Excel and geo file readers, the manual
farm form (its own `DEFAULT_FORM_FIELDS`), the report and the exports (see each one's
"Without fields" below). The generated template and examples have no fallback: their
downloads stay off. Two parity tests pin the default instead of a shared copy: the
API's checks it against `apps/web/src/test/fixtures/defaultUploadFields.json`, and the
web's (`src/utils/uploadFields.test.ts`) checks that fixture against the template
constants (`TEMPLATE_COLUMNS` and `EXCEL_MANDATORY_HEADERS` in `src/utils/excel.ts`). A column
added to the template without changing the default, or the other way round, fails one
of them. After an intended change to the default, regenerate the fixture from
`apps/api` with `uv run python -m tests.modules.layers.fields_fixture` and commit it
with the change.

### When the file is broken

**Validation is all-or-nothing.** The file is invalid, and the country gets the whole
default configuration, when any of these holds:

- it is not valid JSON (or not UTF-8), or not a list;
- an entry breaks a rule above;
- an `id` appears more than once, tombstones included (a deleted key can't come back
  as a live field by hand either);
- it has more than 10 custom entries, disabled ones included and tombstones not.

Dropping only the bad entry would silently change the country's template, so one typo
resets the whole country, core fields included (they look the same either way). The
API logs one error per problem, naming the file and the entry (`Invalid fields at
'<path>': entry 3 ('lote'): type: …`), and keeps the problems, without the share's
path, for the admin's report editor to show. Fix the file on the share: it is in the
share's snapshots. The admin never overwrites a broken file (every write answers
409) and offers no way to repair or reset it. A broken `fields.json` affects only the
EUDR report: the other report types keep their own fields (see
[Report types](#report-types)).

The file is cached while its modification time and size don't change, like
`categories.json`, and each problem is logged once per version of the file. An I/O
error while reading is not cached: that request gets the default and the next one
retries. A persistent one is logged once.

### `GET /fields`

`GET /fields?country=CC` is public and returns the EUDR report's whole effective list
in order, core, builtin and custom fields alike, disabled ones included. It is the same
list as that report's `fields` in `GET /reports` (see [Report types](#report-types)),
and the web no longer calls it: it is kept so that a tab opened before report types
keeps working.

```json
[
  {"kind": "core", "id": "producer",
   "label": {"es": "Nombre productor", "en": "Producer name"},
   "enabled": true, "required": true, "inReport": true},
  {"kind": "builtin", "id": "region",
   "label": {"es": "Departamento", "en": "Department"},
   "enabled": true, "required": true, "inReport": true},
  {"kind": "custom", "id": "lote", "type": "text",
   "label": {"es": "N° de lote", "en": "Lot number"},
   "example": {"es": "L-204", "en": "L-204"},
   "enabled": true, "required": false, "inReport": true}
]
```

- The list is discriminated by `kind` (`CoreUploadField | BuiltinUploadField |
  CustomUploadField` in `apps/api/app/models/fields.py`). A custom field also carries
  `type` and `example` (`null` when it has none).
- `required` and `inReport` are the effective flags: `false` whenever the field is
  disabled.
- Labels come in both languages, so the response doesn't depend on the UI language.
- A malformed country code (`co`, `COL`) answers 422. A country's file never makes it
  answer 500: a broken file gives the default.

Every report in `GET /reports` carries its fields in this same shape. How the web
loads them is in [Report types](#report-types), "In the web".

**Rolling back** to a release without upload fields needs nothing: older releases
never read `fields.json`. An API older than the file it reads ignores keys it doesn't
know, but a `type` value it doesn't know makes the file invalid, so that country gets
the default until the file is fixed or the newer release is back. The same goes for a
tombstone read by an API from before field deletion: it reads as a custom entry
without `type` or `label`, the file is invalid and the country gets the default, never
the deleted field back.

### Report types

A report type («tipo de informe») is a named list of upload fields: which fields the
upload asks for, in what order, which are required and which go in the PDF. Every
country has the built-in **EUDR** report, and its admin can create others for data
EUDR doesn't need, or doesn't ask for, such as an organic certification. The user
chooses one in the upload step; the choice decides the template, how the files are
read, what `POST /farms/parse` validates and what the results print. Layers and
categories don't depend on it: any layer can be analysed with any report.

**The reports file.** A country's report types live in `<CC>/reports.json`, a JSON list
of entries and tombstones (snake_case, like the rest of the share):

```json
[
  {"id": "eudr", "name": {"es": "EUDR Colombia", "en": "EUDR Colombia"},
   "description": {"es": "", "en": ""}},
  {"id": "organico",
   "name": {"es": "Certificación orgánica", "en": "Organic certification"},
   "description": {"es": "Para certificación orgánica.", "en": "For organic certification."},
   "enabled": true,
   "fields": [
     {"id": "producer"}, {"id": "id"}, {"id": "coordinates"},
     {"id": "cropType", "enabled": true, "required": false, "in_report": true},
     {"id": "region", "required": true,
      "label": {"es": "Provincia", "en": "Province"}},
     {"id": "cert_org", "type": "link",
      "label": {"es": "Certificado", "en": "Certificate"},
      "enabled": true, "required": true, "in_report": true},
     {"id": "lote_org", "deleted": true},
     {"id": "area"}, {"id": "documents"}
   ]},
  {"id": "sello", "deleted": true, "field_keys": ["sello_num"]}
]
```

- `id`: lowercase letters, digits and `_`, starting with a letter, at most 50
  characters. `name` (`es` and `en`, 1 to 100 characters each) and `description` (`es`
  and `en`, up to 1000 characters each). `enabled` (default `true`) publishes it.
- `fields` holds the report's own fields, in its order; without it the report has only
  the five core fields. It never refers to `fields.json`. Each item is one of:
  - a core field, `{"id": "producer"}`: it only places the field, and any other key is
    ignored, as in `fields.json`;
  - a builtin field in the report: its `id`, the strict flags `enabled` (default
    `true`), `required` (default `false`) and `in_report` (default `true`) and, only on
    `region` and `association`, a `label` (`es` and `en`, 1 to 60 characters each).
    Without a label they keep their default label, whatever `fields.json` says;
  - a custom field of the report, with exactly the shape and rules of a custom entry
    of `fields.json` (see [The fields file](#the-fields-file)): key, `type`, `label`,
    optional `example` and flags;
  - the tombstone of a custom field the report deleted, `{"id": <key>, "deleted":
    true}`; a core or builtin id can't be one.

  A builtin field the report doesn't list is out of the report. There is no `removed`
  flag here: absence is enough, because a report's unlisted builtins are not appended
  enabled as `fields.json`'s are.
- **A deleted report's tombstone** also carries `field_keys`, the keys of its custom
  fields and of its own field tombstones when it was deleted. They stay taken in the
  country (see [Managing fields in the admin](#managing-fields-in-the-admin)), and an
  upload that still sends one drops it (see
  [Validating uploaded farms](#validating-uploaded-farms)). A tombstone written before
  `field_keys` existed has none.
- **No migration of `fields.json`.** It keeps its shape and meaning as the EUDR report,
  so a country without `reports.json` has exactly the configuration it had before, and
  a rollback to a release without report types loses only the other reports. The demo
  `reports.json` of the first report types iteration, whose items named `fields.json`
  fields by id only, is not migrated: such an item is an invalid custom field, and the
  report is rejected with an error naming it.

**Validation is per entry**, like `categories.json`, not all-or-nothing like
`fields.json`:

- an invalid entry, or an id repeated in the file (tombstones included), is rejected
  alone, with one error naming it, and the other reports are served;
- a report whose `fields` has an invalid item, repeats an id (tombstones included) or
  has more than 10 custom fields is rejected whole, with one error that names the
  report and the item (`entry 1 ('organico'): field 'color': type: Field required`):
  dropping the one item would silently change its template;
- a file that is not JSON, not a list or can't be read serves only the EUDR report;
- **a broken `fields.json` doesn't hide the other reports**: EUDR uses the default
  configuration, and every other report keeps its own fields, since none of them reads
  `fields.json`.

The file is cached on its modification time and size like `fields.json`, each problem
is logged once per version, and an I/O error is not cached. No cap on reports is
checked on read: a hand edit with more than 10 reports is served. Reports are validated
one by one, so a hand edit that gives two reports the same custom key is accepted;
only the admin keeps keys unique. The code is `apps/api/app/modules/layers/reports.py`
(`parse_reports`, `effective_reports`) and `parse_report_fields` in
`apps/api/app/modules/layers/fields.py`, which applies to a report's items the same
per-entry rules as `parse_fields`.

**The built-in EUDR report** (`BUILTIN_REPORT_ID`, `eudr`) is first in every list,
always published, and its fields are `fields.json`'s. Its name is «Debida diligencia
EUDR» / "EUDR due diligence" and its description says which data the regulation asks
for. A stored `eudr` entry overrides only its name and description (its `enabled` and
`fields` are ignored); an invalid one keeps the built-in texts, and a tombstone for it
is an error that doesn't remove it.

**A report's effective fields** are, in order: the items its `fields` lists (core
fields with their fixed flags; builtin fields with the report's flags and, for `region`
and `association`, the report's label or the default one; custom fields with their own
label, type, example and flags), then the core fields it doesn't list, in default
order, then the builtin fields it doesn't list, in default order, with their default
labels and `enabled`, `required` and `in_report` all `false`. It has no custom field
but its own: neither EUDR's nor another report's, and no tombstone. So a report's list
keeps the `GET /fields` shape, every core and builtin field appears exactly once, and
"not in the report" is simply a disabled builtin, which every reader already handles
(the PDF plan counts on a builtin never being missing). The end date follows the start
date inside each report.

**`GET /reports?country=CC`** is public and returns the country's published, valid
reports, EUDR first and then in file order, each with `id`, `builtin`, `name`,
`description` (both languages) and `fields` in the `GET /fields` shape (`UploadReport`
in `apps/api/app/models/reports.py`). A malformed country answers 422; an unregistered
or disabled country, and every country of the flat layout, gets only EUDR on the
default configuration. A country's files never make it answer 500. The web tells the
built-in report by `builtin: true` and keeps no copy of its id.

#### In the web

- **Loading.** `DataContext` loads `GET /reports` whenever a country is selected,
  including one restored on page load (`uploadReports`, `uploadReportsError`, read
  through `hooks/useUploadReports.ts`). It is fetched once per country: not polled,
  not again on a language change, and not cleared by starting a new analysis.
  Changing the country clears the previous country's reports at once and ignores a
  late response for it. A failed request leaves the reports and the fields `null` with
  the error flag set, and the layers and categories still load; changing the country
  or reloading retries. The URL is `GET_REPORTS_URL` (`config/env.ts`),
  `${NEXT_PUBLIC_API_URL}/reports` unless the build-time `NEXT_PUBLIC_GET_REPORTS_URL`
  overrides it (it replaced `NEXT_PUBLIC_GET_FIELDS_URL`, which nothing reads any
  more).
- **The chosen report** (`selectedReportId`) is the flow's choice, by id. It starts as
  the built-in report, falls back to it when the kept id is not among the selected
  country's reports (a country change), and is reset by "Empezar de nuevo" and a new
  analysis; a refresh drops it with the rest of the flow. Its fields are
  `uploadFields`, read through `hooks/useUploadFields.ts` by the template, the
  examples, the readers and the manual form.
- **The selector.** When the country publishes more than one report, the upload page
  of both stages shows a section of its own above «¿Cómo tienes tus polígonos o
  puntos?»: «¿Qué tipo de informe quieres generar?» / "Which type of report do you want
  to create?", with the subtitle «Define qué datos pide la plantilla y qué muestra el
  PDF.» (`ReportTypeSection`). It holds the «Tipo de informe» / "Report type" select
  (`ReportTypeSelect`), with the reports' names in the page language, EUDR first, and
  the chosen one's description as its helper text; the methods' card no longer holds
  it. With one report, or while the reports are `null`, there is neither section nor
  select, never an empty card. While the step is off the select is disabled and the
  section faded. Where the upload step is embedded in another card instead of a page,
  the select stays first in its column, above the methods. Choosing another report keeps the list, reads
  its files again with the new fields, checks the drawn farms again (see
  [In the manual farm form](#in-the-manual-farm-form)) and counts as a change of the
  upload list, so stage 2's "Elegir capas" parses it again, after the confirmation it
  asks before dropping an analysis.
- **The upload** sends the chosen report's id as `report` to `POST /farms/parse` (none
  while the reports are `null`, which the API reads as EUDR), the id chosen when the
  request starts. When the farms arrive, `farmsReportId` records it (none for no
  `report`, meaning the built-in report); a response that arrives after the user
  started over or left records nothing.
- **The results** read the fields of the farms' report, not the one chosen afterwards
  (`hooks/useFarmsReport.ts`): the farm details, the Excel and GeoJSON exports and
  every PDF. No recorded id means the built-in report; a recorded report that is no
  longer listed gives `null` fields, and each reader falls back to its default
  behaviour.
- **A report retired meanwhile.** When the admin unpublishes or deletes the chosen
  report after the page loaded, `POST /farms/parse` answers `unknown_report`. The page
  doesn't ask for a reload, which would drop the loaded files and drawn farms: it asks
  for `GET /reports` again, the chosen report falls back to EUDR (the selector no longer
  offers the retired one), the list is kept and counts as changed, and a notice names
  both reports: «El tipo de informe «Orgánico» ya no está disponible. Tus archivos y
  parcelas siguen cargados y se revisarán con «Debida diligencia EUDR»; si prefieres
  otro tipo de informe, elígelo y vuelve a continuar.» (`parseFailureNotice` in
  `utils/parseFailureNotice.ts`). If the new list can't be fetched, the page shows the
  refusal's own sentence, which doesn't ask for a reload either.
- **File names.** A template or example generated for a report other than EUDR adds
  `-<id>` after the country code: `m1-upload-file-template-co-organico-es.xlsx`,
  `ejemplo-parcelas-con-coordenadas-co-organico.xlsx`. EUDR's names don't change.
- **The PDF** names the farms' report: the cover's data row starts with «Tipo de
  informe» / "Report type" and its name (EUDR's included), and the PDF's title becomes
  "Reporte de análisis territorial — <name>". When the reports never loaded, neither
  shows.
- **Usage events** carry `report` only for a report other than EUDR: the upload event
  (recorded by the API from the request's `report`) and the browser's report events
  (from the farms' report). See [Usage events](#usage-events).

The start page no longer offers "Descargar plantilla" on step 1's card: the template
depends on the report, which is chosen in the upload step.

**Rolling back** to a release without report types needs nothing: it never reads
`reports.json`, and `fields.json` is still the EUDR report. The other reports, with
their own fields, disappear until the release is back. A builtin the admin took out of
the EUDR report (`removed: true`) reads as a disabled field there. An older web build
calls `GET /fields`, which still answers.

### Validating uploaded farms

`POST /farms/parse` checks each farm against the effective fields of the chosen report
in its `country`. The report is the optional query parameter `report` (a report id; a
malformed one is a 422), and without it the EUDR report, the same list `GET /fields`
returns, so a request without `report` to a country without `fields.json` (or with a
broken one, or in the flat layout) gets the default configuration and the same answers
as before per-country fields. The code is looked up in upper case: a farm sent with
`co` gets CO's fields. The fields are read once per country per request, so one request
can mix farms of several countries, each checked against its own. When a farm's country
has no published, valid report with that id (unknown, unpublished, deleted or
rejected; a broken `fields.json` no longer hides the other reports), the route answers 400
`unknown_report` (`params`: `farmId`, `report`, `country`) and returns nothing about the
other farms. The route stores the report id nowhere; only the upload's usage event
carries it (see [Usage events](#usage-events)). The logic is `validate_farm_fields` in
`apps/api/app/modules/farms/fields.py`, and the report lookup is in
`modules/farms/validations.py`.

**Custom values travel in `attributes`.** `InputFarmData.attributes` is an optional
object from a custom field's `id` to a string, a number or `null`; a boolean, a list
or an object is a contract error (422). Every `FarmData` carries `attributes`
(required in the OpenAPI) with only the non-empty values of the country's enabled
custom fields, in the country's order, normalized:

| `type` | Accepted | Returned as |
|---|---|---|
| `number` | a JSON number, or a string in the request's `locale` format (`es` `1.234,5`, `en` `1,234.5`), like the production quantity; it must be finite | a float |
| `date` | a string as `yyyy-mm-dd` or `dd/mm/yyyy` (day first) naming a day that exists, like the production date | a `yyyy-mm-dd` string |
| `link` | a string that is an `http` or `https` URL with a host | the trimmed string |
| `text` | a string of at most 500 characters once trimmed | the trimmed string |

A missing key, `null` and a blank string are empty and left out, so a farm with no
custom value has `attributes: {}`. Any string value longer than 2048 characters is
rejected before it is read.

**The route answers 400** with a coded refusal (see "When `/farms/parse` refuses" in
`docs/architecture.md`), naming the farm and the field (or the key), at the first of
these:

- `attributes` has more than 10 entries (the custom-field limit, `too_many_attributes`),
  or a key that no report of the country has or had (`unknown_attribute`). A key that
  is a custom field of another report of the country, live or deleted (EUDR included,
  published or not, and the `field_keys` of a deleted report), and not one of the
  chosen report's, is not unknown: its value is dropped like a disabled field's, so a
  farm drawn under one report still uploads after the user picks another;
- a builtin field the report makes required is empty: `productionDate`,
  `productionDateEnd`, `cropType`, `region` or `association` missing or blank, or
  `production` with its quantity or its unit missing or blank (`field_required`);
- an enabled `production` has a quantity and no unit (`field_required` on
  `production`), or an enabled `productionDateEnd` has a value and the start date is
  empty (`field_required` on `productionDate`), even when those fields aren't
  required. A unit without a quantity is not an error: both come back `null`;
- a required custom field is empty (`field_required`);
- a custom value doesn't match its type (`field_invalid_number`, `field_invalid_date`,
  `field_invalid_link`, `field_invalid_text`) or is longer than its cap
  (`field_too_long`).

Unknown and oversized entries are checked first, then each field in the country's
order. The English `message` names the field by its label in the request's locale and
its key (`Farm F01: the field 'Departamento' (region) is required.`), and `params`
carries the same as `farmId`, `field` and `key`; an unknown key is repeated truncated
to 40 characters (`Farm F03: unknown attribute 'color'.`), never the whole value.

**A disabled field is dropped, never an error**, whatever its value, before anything
parses it: a disabled `region`, `association` or `cropType` comes back `null`, a
disabled `production` comes back with `production` and `productionQuantityUnit`
`null`, a disabled `productionDate` makes `productionPeriod` `null` whatever the end
date, a disabled `productionDateEnd` makes the period a single date (`end` equal to
`start`), and a disabled custom key is left out of `attributes`. So an invalid date or
quantity in a disabled field is never refused. A template downloaded before an admin
disabled a field therefore still uploads, and the field can't reach the report.
`documents` can't be disabled: every farm's document links are checked
(`invalid_document_url`), whatever the stored flags.

**A deleted field is dropped the same way.** A key any report of the country deleted
(the tombstones of `fields.json` and of each report's `fields`, and the `field_keys` of
deleted reports) is left out of `attributes` without an error, so a tab opened before
the deletion, which still sends the field, still uploads. `LayersRoot.country_report`
returns the chosen report's fields and the keys to drop: every custom key, live or
deleted, of every report of the country, minus the chosen report's live ones. The web side needs nothing: a template column of a field the country
no longer has is a header nobody claims, and the reader ignores it (see
[In the template and the Excel reader](#in-the-template-and-the-excel-reader)).

**The production data is optional in the contract.** `InputFarmData.productionDate`,
`productionQuantity`, `productionQuantityUnit` and `cropType` may be left out, and
`FarmData.productionPeriod`, `production`, `productionQuantityUnit` and `cropType` are
`null` when the farm didn't declare them or the field is disabled. They stay required
properties of `FarmData` in the OpenAPI, as nullable ones. A date or a quantity that is
present is validated as before (see "When `/farms/parse` refuses" in
`docs/architecture.md`); a blank one in a required field is `field_required`, where it
used to be `invalid_production_date` or `invalid_production_quantity`. The order of the
checks is unchanged: coordinates, area, country, fields, then the period and the
quantity. `producerName` stays mandatory (a missing one is still a 422). Nothing about
the fields is stored or reaches the usage events (only the id of a report other than EUDR does). Every source of the web sends `attributes`: an Excel, a geo file and the
manual form. Each checks them first with the same rules (`readCustomValue` in
`utils/fieldValues.ts`, see
[In the template and the Excel reader](#in-the-template-and-the-excel-reader)), so a
bad value is a problem of its row or field before anything is sent. A 400 that still
gets through shows the code's own sentence in the page language, «Falta
«Departamento» en la parcela F01.» (`common:parseRefusals:<code>`), instead of the
generic error it showed before.

### In the template and the Excel reader

The upload template and the reader of an uploaded Excel (methods 1 and 3) follow the
fields of the report chosen in the upload step (see [Report types](#report-types)). Nothing reads a static template any more: the template is
built in the browser (`apps/web/src/utils/uploadTemplate.ts`) and the reader matches
headers with `utils/templateHeaders.ts` (`utils/excel.ts` reads the file).

**The template** has one sheet ("Plantilla" / "Template"), built for a variant and
the UI language: row 1 marks the required columns ("OBLIGATORIO" / "MANDATORY"), row
2 has the headers and row 3 an example, and the farms go from row 4.

- **Columns:** one per column of each enabled field, in the country's order. A
  disabled field has no column: a disabled `production` has neither the quantity nor
  the unit column, and a disabled `productionDate` has no end-date column either.
  Method 1's variant (`coordinates`) has the three coordinate columns; method 3's
  (`geo`) has none.
- **Headers:** a single-column field (`id`, `producer`, the two dates, `area`,
  `cropType`, `region`, `association` and every custom field) uses its label in that
  language. Production (quantity and unit), the coordinates (format, geometry type and
  coordinates) and the six document columns use fixed headers, the i18n keys
  `common:uploadTemplate:columns:*`.
- **Examples:** the core and builtin columns use fixed i18n examples
  (`common:uploadTemplate:examples:*`; method 3's ID has its own). The production
  quantity and the area say how the language writes decimals: «Decimales con coma»
  above `48,5` and `5,57` in Spanish, "Decimal point" above `48.5` and `5.57` in
  English. A custom field uses its `example` in that language or, without one, a hint
  for its type: "Texto" / "Text", «Número (decimales con coma: 1,5)» / "Number
  (decimal point: 1.5)", "dd/mm/aaaa" / "dd/mm/yyyy", "https://…".
- **Required marks:** the producer always; the three coordinate columns in method 1's
  template, the ID instead in method 3's (`CORE_MANDATORY_COLUMNS` and
  `mandatoryCoreColumns`). A builtin or custom field is marked when its `required` is
  true, both columns for a required `production`. The document columns are never
  marked. With the default configuration the marks are the ones before: producer,
  production date, quantity and unit, and crop type.
- **Look:** Monbo's, down to row 940. `styleSheetCell` in `utils/excelLook.ts` defines it
  once, with the colors of `config/colors.ts`, for the templates, the Excel examples and
  the Excel results downloads:

  | Row | Fill | Text |
  |---|---|---|
  | 1, the required marks | `blue`, over every column | `white`, italic |
  | 2, the headers | `blueTint` | `ink`, bold |
  | 3, the example | `pageBackground` | `muted`, italic |
  | 4 and below, the farms | none | `ink` |

  In a template, rows 2 and 3 wrap their text. Every cell is in Arial 12 with a thin `fieldLine` border. To change the look, edit
  that file: no other one sets a color, a font or a border.
- **Dates:** every date column (the production dates and each custom `date` field) is
  formatted as text, so a spreadsheet doesn't turn a typed date into a number or a
  month-first date.
- **File name:** `m1-upload-file-template-<cc>-<lang>.xlsx`, or
  `m1-upload-file-template-geo-<cc>-<lang>.xlsx` for method 3, the country in lower
  case. For a report other than EUDR, its id follows the country code
  (`m1-upload-file-template-co-organico-es.xlsx`).

With the default configuration the generated templates have, cell for cell, the text of
rows 1 to 3 of the four templates Monbo served before, now test fixtures in
`apps/web/src/test/fixtures/upload-templates/` (`utils/uploadTemplate.test.ts`). The
fixtures keep their old colors: the tests compare text, not the look. The
results Excel exports build their farm columns with the same function, so they read no
template file either (see [In the exports](#in-the-exports)).

**The download** (`hooks/useCountryFileDownload.ts` and
`components/reusable/CountryFileDownloadButton.tsx`, shared with the generated examples
of [In the upload examples](#in-the-upload-examples)) is offered in methods 1 and 3,
for the selected country and the chosen report. It is off, and marked busy, until the
tab's stored country has been read and while `GET /reports` loads. When the reports
fail to load it stays off and says so, one message per method for all its generated
files: "No pudimos cargar los campos de {{country}}. Recarga la página para descargar
estos archivos." No download falls back to a static file: a wrong template is worse
than none. Until December 2026 the start page's step 1 card also offered method 1's
template, and without a country it opened the country modal and resumed the download;
both are gone, because the template now depends on the report type.

**The reader** reads row 2's headers over the sheet's whole width (no longer
`A1:AA3`, which hid a 28th column). A header is recognized by, in this order, with the
first claim winning:

1. the fixed es/en names of every core and builtin column, and the old `country`
   column (`headerKeywordsMappings`). They are always accepted, so a template
   downloaded before still uploads;
2. the current es/en labels of `region` and `association`;
3. a custom field's key and its es/en labels, whose values go to the row's
   `attributes`.

Case, surrounding spaces and repeated inner spaces don't matter, and a header that
holds both languages, one per line, matches by either line. A header nobody claims,
the column of a disabled field and the column of a deleted one (a template
downloaded before the deletion) are ignored.

- **Row 3 is never read, by its position.** It is the template's example row, so the
  reader drops it whatever it holds: the example, nothing, or a farm. Every non-empty
  row from row 4 down is a farm, and empty rows are skipped only after row 3 is gone
  (`parseExcelData` in `utils/excel.ts`, through SheetJS's `__rowNum__`). Before
  December 2026 the reader skipped empty rows first and dropped the first row left, so
  an empty row 3 cost the farm on row 4. Every message about a farm names its real row
  in the file, empty rows above it counted (`rowNumbers`); the option 3 join
  (`joinRowsWithGeoFeatures`) uses the same numbers.
- **A farm on row 3 gets a warning.** When row 3's production date is a valid date
  (the template's example, "dd/mm/aaaa" and a sample date in one cell, never is) or, in
  a file without a production date column (a country that disabled it), when row 3's
  ID is filled and is none of the templates' ID examples in Spanish or English, of
  either method (compared as headers are), reading the
  file shows a warning that doesn't block it: "La fila 3 es la del ejemplo y no se lee.
  Si es una parcela, muévela a la fila 4 o más abajo." (`common:farmsUpload:exampleRowFarm`,
  the source's `notices`). It shows in the file's block, in the warning colour, also for
  the Excel of option 3, and never as a notice.
  A row 3 farm with an unreadable date gets no warning.
- **A repeated ID inside the file** is a problem of each row that has it, in an Excel
  with coordinates (option 1): "El ID {{id}} se repite en el Excel (filas {{rows}})",
  with the file rows of all of them. The file can't be uploaded while one remains. The
  marks are computed over the rows still listed, so deleting all but one of them
  clears the others' marks (see [In the geo file reader](#in-the-geo-file-reader) for
  geo files, and `docs/architecture.md`, "How farms come in"). IDs are compared as the
  upload compares them (`normalizeFarmId`), and a row without an ID is never marked.
- **Required columns** are the core ones the template marks for its variant plus the
  columns of each enabled builtin or custom field whose `required` is true (both
  columns of `production`). They are the old fixed lists for the default
  configuration.
- **A quantity needs its unit, and an end date a start date.** In a row, a production
  quantity without its unit is an error that names the unit column as missing, and an
  end date without a start date names the production date column, even when those
  fields aren't required (`pairedMissingColumns` in `utils/uploadFields.ts`). A unit
  without a quantity is not an error: the API reads it as no production.
- **An Excel filled from another template still uploads.** A column of a field the
  country disabled is a header nobody claims, so an Excel filled from the default
  template, with every production column, uploads under a country without production
  data, and its farms are sent without it.
- **A required column the file doesn't have** is one problem of the whole file, not
  one per row: "Falta la columna obligatoria «…»." followed by a "Descargar plantilla"
  link, in the file's block header and in its errors panel, that downloads the selected
  country's generated template (the one without coordinates for the Excel of option 3)
  without leaving the page (`missingColumnErrors` and `sourceProblemLines` in
  `utils/uploadSources.ts`). It names the column in the page's language, and the file
  can't be uploaded until it is fixed or removed. A method 1 Excel without any
  coordinates is not listed and gets no missing column: the step offers to use it in
  method 3 (see "How farms come in" in `docs/architecture.md`).
- **Custom values** go to `attributes` by key, only when not empty, so a row without
  any has no `attributes` and the default configuration's rows are the ones sent
  before. They are checked in the browser with the API's rules, so a bad value is a
  problem of its row that names the field's label and the row, instead of the generic
  error of a 400:
  - a required field left empty is a missing value, like a core column;
  - `number`: a number cell as it is, or text in the page language's format (the two
    patterns of `apps/api/app/utils/numbers.py`), sent as text for the API to read,
    unless it is ambiguous or in the wrong format (see below);
  - `date`: `dd/mm/aaaa` or `aaaa-mm-dd`, day first, or a date cell, sent as
    `yyyy-mm-dd` (`readProductionDay`, the production date's reader);
  - `link`: an `http` or `https` URL with a host (`isHttpUrl`, shared with the farm
    details);
  - `text` and `link`: a number cell becomes its text; text over 500 characters once
    trimmed, or any value over 2048, is too long.

  An invalid value is quoted, cut to 40 characters.
- **Ambiguous text numbers are errors.** A text cell in the production quantity, the
  area or a custom `number` field with a single separator, `.` or `,`, followed by
  exactly three digits, after one to three digits that don't start with 0 (`"1.200"`,
  `"12,500"`, `"-3.400"`), is 1200 for one reader and 1.2 for another: in the page's
  locale `"1.200"` is 1.2 in English and `"1,200"` is 1.2 in Spanish. It is not
  converted: its row gets an error that names the column, the value and the row and
  asks to write the number without a thousands separator (1200), and the file can't
  be uploaded until it is fixed (`isAmbiguousNumber` and `CORE_NUMBER_COLUMNS` in
  `utils/fieldValues.ts`). A number cell is never ambiguous, and a leading `0` group
  (`"0.500"`) is not: no group of thousands starts with zero, so it is a number in
  the wrong format (below). The manual farm form, where the user types in the page's own
  language, and `POST /farms/parse`, which reads text numbers in the request's locale,
  don't apply this rule: the browser's readers do.
- **Text numbers follow the page language.** Text in the production quantity, the
  area or a custom `number` field is read as the page language writes numbers: in
  Spanish a decimal comma and, optionally, `.` between thousands (`1.234,5`, `1200,5`),
  in English a decimal point and, optionally, `,` (`1,234.5`, `1200.5`)
  (`NUMBER_FORMATS`, `isTextNumber` and `parseTextNumber` in `utils/fieldValues.ts`,
  the API's two patterns). A text that is not ambiguous and not in that format, such
  as `3.50` or `1,234.5` on the Spanish page, is an error of its row that names the
  column, the value and the row and states the rule: ««Superficie [hectáreas]» (3.50)
  en la fila 7 no es un número válido: en español los decimales se escriben con coma
  y, si quieres, los miles con punto (1.234,5).» (`isInvalidCoreNumber`,
  `common:parseFileError:invalidNumber`; a custom number uses the same key instead of
  the generic invalid value). Before December 2026 the core columns were not checked,
  so such a value reached `POST /farms/parse` and came back as a generic error. A file
  written for the other language is not converted: the user fixes it or switches the
  page language. The first group of thousands never starts with zero, as in the API:
  `"0.500"` on the Spanish page and `"0,500"` on the English page get this error,
  while `"0,5"` (es) and `"0.5"` (en) are read. Before December 2026 they were read as
  500.
- **A negative or infinite production quantity or area is an error of its row.** A
  number cell, or a text in the page language's format, below zero or not finite (a
  text of more than 308 digits) gets ««Superficie [hectáreas]» (-3) en la fila 7 debe
  ser un número positivo y finito.» (`isOutOfRangeCoreNumber` in
  `utils/fieldValues.ts`, `common:parseFileError:outOfRangeNumber`), checked after the
  ambiguous and wrong-format tests, so a cell gets one message. Zero is accepted: an
  area of 0 means "not given". `POST /farms/parse` refuses the same values
  (`area_out_of_range`, `production_quantity_out_of_range`). A custom `number` may be
  negative. Before December 2026 such a row said «Cargada» and failed only on
  validation, or not at all for a negative quantity.
- **An open polygon ring is an error of its row.** A polygon or multipolygon, in
  GeoJSON or WKT, whose ring's last position differs from its first gets «El polígono
  de la fila N no está cerrado: la última coordenada debe ser igual a la primera.»
  (`hasOpenRing` in `utils/excel.ts`), only when its coordinates are otherwise valid:
  invalid ones keep the one "Coordenadas inválidas" error. The ring is never closed
  for the user (see "A farm's geometry" in `docs/architecture.md`).
- **Without fields** (`GET /reports` failed), the reader keeps the fixed names and the
  default configuration's required columns (producer, production date, quantity and
  unit, crop type, and the coordinates or the ID: `EXCEL_MANDATORY_HEADERS` and
  `GEO_FILE_EXCEL_MANDATORY_HEADERS`); region, association and documents are optional
  and custom columns are ignored. The API still checks every farm against the
  country's fields.
- **Changing the country** reads the listed files again with the new country's fields.
  Each source remembers the country and the fields it was read with (`readFor` and
  `readWith` in `utils/uploadSources.ts`). While the new fields load, the list counts
  as being read and can't be sent; once they arrive, or fail, every listed file not
  read with them is read again, its deleted rows kept out. Drawn farms aren't re-read.

### In the geo file reader

A geo file of method 2 (GeoJSON, KML, KMZ or zipped Shapefile, read by
`POST /farms/import`) gives each feature's attributes, and the browser reads them by
the selected country's fields, as the Excel reader reads columns.
`geoAttributeColumns(fields)` in `apps/web/src/utils/geoAttributes.ts` (no `xlsx` or
`exceljs`) builds the columns a feature is read into, with their accepted names in
priority order and whether each is required; `geoFeaturesToFarmRows` in
`utils/geoFile.ts` applies them. Names are matched ignoring case, surrounding spaces and
repeated inner spaces, Shapefiles included; when a feature has several accepted names,
the first one with a value wins. Two spellings of one name (`certificac` and
`CERTIFICAC`, across features or in one feature) are one attribute, and in each feature
the spelling with a value wins: `POST /farms/import` sends every column for every
feature, `null` where a feature lacks it, and an empty spelling never hides one with a
value, whatever their order (`cleanProperties`). Before, the last spelling won, so a
feature could lose a required value and the file was rejected.

- **Core attributes** (the producer and the area) keep their fixed names and
  mandatory flags (`geoAttributeMappings`): the geo name (`producerName`), the
  Shapefile name of at most 10 characters (`PRODUCTOR`), the EUDR and Monbo export
  names (`ProducerName`, `Area`) and the Excel template's es/en headers. The ID and
  `ProducerCountry` / `PAIS` are read as before.
- **The production attributes** (`productionDate`, `productionDateEnd`,
  `productionQuantity`, `productionQuantityUnit`, `cropType` and their Shapefile names
  `FECHA_PROD`, `FECHA_FIN`, `CANTIDAD`, `UNIDAD`, `CULTIVO`) keep their fixed names
  and follow their field: a disabled one is not read nor listed in the help panel, and
  a required one must have a value (both the quantity and the unit for `production`).
  A quantity without its unit lacks the unit, and an end date without a start date
  lacks the production date, even when those fields aren't required.
- **`region` and `association`** are also read by the country's current es/en labels.
  A disabled one is not read, and a required one must have a value.
- **Documents**: up to three, from `documentName1` / `documentUrl1` …
  `documentName3` / `documentUrl3`, the Shapefile names `DOC1_NOM` / `DOC1_URL` …
  `DOC3_URL`, or the template's headers. A pair counts only with its link. They are
  always read and never required.
- **Each enabled custom field** is read by its key (the help panel shows it, and in
  upper case for a Shapefile: keys have at most 10 characters) or by its es/en labels.
  Its value goes through `readCustomValue` (`utils/fieldValues.ts`), the Excel
  reader's check, and goes to the row's `attributes` by key. A plain machine decimal
  (`"1200.5"`) is read as a number, whatever the page language.
- **Ambiguous text numbers** in the production quantity, the area or a custom `number`
  attribute (`"1.200"`, `"1,200"`) are an error of their feature, naming the attribute
  (its geo and Shapefile names for the fixed ones, its label for a custom field), the
  value and the feature, with the Excel reader's rule (see
  [In the template and the Excel reader](#in-the-template-and-the-excel-reader)).
  Before, `"1.200"` was read as 1.2 without a warning. Any other text number not in
  the page language's format (`"1,5"` on the English page) is an error of its feature
  with the Excel reader's message (`common:geoFile:invalidNumber`); a plain machine
  decimal (`"1200.5"`) is sent as a number first, so it is never one. A negative or
  infinite production quantity or area, number or text, is an error of its feature
  with the Excel reader's rule (`common:geoFile:outOfRangeNumber`). A JSON number or
  a Shapefile numeric attribute is never ambiguous, except in a GeoJSON column that mixes numbers
  and text: `POST /farms/import` returns every value of such a column as the file's
  text (see "How farms come in" in `docs/architecture.md`), so `"1.200"` reaches the
  check and plain numbers (`1500` → `"1500"`) are read back as numbers. GDAL keeps no
  difference between a number and a text in that column, so a JSON number with exactly
  three decimals there (`"area": 1.234` next to a feature with `"area": "2.5"`) comes
  back as `"1.234"` and is rejected as ambiguous. That false rejection is accepted
  (spec `farm-upload`, "A geo file's mixed column keeps the ambiguity check"): it shows
  up, while reading the value as a number risked a silently wrong one. The fix for the
  user is to write the column with one type.
- **A fixed name always wins.** The ID, the country and the producer, area,
  production, region, association and document names are claimed first, disabled
  ones included, so a custom key or
  label equal to one of them (`cultivo`, `cantidad`) never takes that attribute. The
  field admin therefore refuses such a label and never makes such a key (see
  [Managing fields in the admin](#managing-fields-in-the-admin)); only a hand-written
  `fields.json`, or one saved before that rule, can still have one.

A required attribute a feature lacks, custom fields included, is missing data: the
row's warning icon and the file's "missing data" summary, which names the field by its
label in the page language. When at most 3 listed features miss data, the summary also
names each one as the feature errors do, by its position and its ID when it has one
("Faltan datos en 1 elemento (certificación rfa): elemento 3 (ID QA-G-103). …",
`missingDataNamed` in `common.json`; `MAX_NAMED_FEATURES` in
`utils/uploadSources.ts`); with more, it only counts them. Deleted rows are left out of
both. An invalid or too long custom value is an error of its
feature, naming the field's label and the value cut to 40 characters. Without fields
(`GET /reports` failed), the reader keeps the fixed names: region,
association and documents are optional and custom attributes are ignored. The API
still checks every farm against the country's fields.

A geo file read from its attributes (without an attached Excel) marks a repeated ID
like the Excel reader: each listed feature whose ID another listed feature has gets
"El ID {{id}} se repite en el archivo geográfico (elementos {{features}})", with
their 1-based positions in the file, and the file can't be uploaded until all but one
are deleted. A geo file joined to an Excel (option 3) keeps its join's own checks of
repeated IDs on both sides.

The method 2 help panel ("Nombres de atributos aceptados", `GeoFileFieldsHelp`) lists
the selected country's columns in the same order: disabled builtins are hidden,
required columns are starred, custom fields show their label, key and Shapefile name,
and a note says they are also recognized by their Spanish or English name.

### In the upload examples

Each upload card offers examples that upload without errors under the selected
country's fields (D17 in undp/monbo#236: no one downloads an example that doesn't
upload). The farms are five coffee plots, four polygons and a point. The generated
Excel of card 1 and GeoJSON of card 2 place them in a coffee-growing area of the
selected country, so module 1 doesn't flag them "Fuera del país declarado":

| Country | Card 1's Excel | Card 2's GeoJSON |
|---|---|---|
| CO | Caldas, around Chinchiná | Risaralda |
| EC | Loja, around Catacocha | Zamora Chinchipe |
| CR, and any other country | Heredia | Alajuela |

Card 3's examples and the Shapefile keep Costa Rica's farms in every country: the KML
and the Shapefile are static, and card 3's Excel keeps "Heredia" because its
geometries come from that KML. In another country, module 1 shows their country alert.

| Card | Example | How it is made |
|---|---|---|
| 1 (Excel template) | The template filled in, with coordinates | Generated in the browser |
| 2 (geo file) | GeoJSON with the farms' data | Generated in the browser |
| 2 (geo file) | Zipped Shapefile with the farms' data | Static, offered only when it uploads |
| 3 (geo file + Excel) | KML whose placemark names are the IDs | Static |
| 3 (geo file + Excel) | Excel with the data by ID | Generated in the browser |

- **The generated ones** (`buildCountryFile` in `utils/countryFiles.ts`, farms in
  `utils/uploadExampleFarms.ts`) use the download of the template (see
  [In the template and the Excel reader](#in-the-template-and-the-excel-reader)): off
  while the fields load and, with a message, when they fail.
  - The two Excel examples have exactly the country's template for their method in
    rows 1 to 3, and the farms from row 4.
  - The GeoJSON keeps the static example's farms and attribute names (`ProducerName`,
    `Area`, `productionQuantity` …), drops a disabled `productionDate`, `production`,
    `cropType`, `region` or `association`, and adds each enabled custom field under
    its `key`. It carries no documents.
  - A country's place is Costa Rica's shapes moved by a fixed offset (longitude,
    latitude), so every polygon stays a valid closed ring of about 1 ha. The offsets
    and regions are `EXAMPLE_PLACES` in `utils/uploadExampleFarms.ts`, and
    `option1Farms(country)` and `geojsonFarms(country)` fall back to Costa Rica's
    farms (`OPTION_1_FARMS`, `GEOJSON_FARMS`) for a country without an entry. Moved
    coordinates are rounded to 4 decimals (about 11 m), so no cell carries a
    floating point tail. Costa Rica's files are unchanged, so the default fixtures
    below keep matching. A new country gets its own place by adding an entry whose
    anchors are well inside its border.
  - Every farm has a value for every required field and every custom field: the
    association on every farm when it is required, `100` for a
    `number`, the production day for a `date` (`dd/mm/aaaa` in the Excel, ISO in the
    GeoJSON), `https://www.example.org/<id>` for a `link`, and for a `text` its
    `example` in that language or "Texto de ejemplo" / "Example text". The crop and
    the document's name are i18n keys (`common:uploadExamples:*`).
  - Names carry the country in lower case: `ejemplo-parcelas-con-coordenadas-<cc>.xlsx`,
    `ejemplo-parcelas-con-datos-<cc>.geojson` and
    `ejemplo-datos-produccion-por-id-<cc>.xlsx` (`example-farms-with-coordinates-<cc>`,
    `example-farms-with-data-<cc>` and `example-production-data-by-id-<cc>` in
    English; `exampleFileName` in `config/uploadExamples.ts`). For a report other than
    EUDR, its id follows the country code
    (`ejemplo-parcelas-con-coordenadas-co-organico.xlsx`).
- **The static ones** are in `apps/web/public/files/examples/{es,en}/`, with the sample
  reports (`config/uploadExamples.ts`, `public/files/examples/README.md`):
  `ejemplo-parcelas-con-datos-shapefile.zip` (layers `parcelas_poligonos` and
  `parcelas_puntos`) and `ejemplo-parcelas-por-id.kml` in Spanish,
  `example-farms-with-data-shapefile.zip` and `example-farms-by-id.kml` in English. The
  Spanish names said "fincas" before December 2026; those old URLs no longer serve a
  file, and the app links only the new ones. The KML
  carries only geometries and IDs, so it fits every country's fields. The Shapefile fills
  `producerName`, the production date, quantity and unit, `cropType` and `region` on
  every feature (`SHAPEFILE_EXAMPLE_ATTRIBUTES`), and card 2 offers it only when every
  required attribute of the country is one of those (`shapefileExampleUploads`).
  Otherwise, and while the fields load or after they failed, it is not offered; with
  the fields loaded, a note says "El ejemplo Shapefile no trae los campos
  obligatorios de {{country}}. Usa el ejemplo GeoJSON." No Shapefile is generated in
  the browser.
- **The default versions** of the generated examples are test fixtures in
  `apps/web/src/test/fixtures/upload-examples/{es,en}/`, with their old names: the
  frozen record of the examples with the default fields, which the generated ones must
  match. `apps/web/scripts/generate-upload-examples.py` writes them there and the KML
  and Shapefile to `public/` (it is out of step with the template today, so don't run
  it until undp/monbo#276 is fixed); the web's `utils/uploadExamples.test.ts` and the API's
  `tests/modules/farms/test_upload_examples.py` upload every example, and CI runs
  both jobs when the fixtures change. `utils/publicFiles.test.ts` fails if
  `public/files/examples/` serves an `.xlsx` or `.geojson` again, so an old URL can't
  hand out an example made for the default fields.

### In the manual farm form

The form of a farm drawn on the map (`components/page/uploadData/manualFarm/`,
`formLayout` and `validateManualFarm` in `ManualFarmModalForm.ts`) shows the selected
country's fields, in two sections: "Datos de producción" with the mandatory fields and
"Opcionales" with the rest, each in the country's order.

- **Core fields** keep their inputs, labels and mandatory flags. The producer is
  always mandatory, and a point's area closes the mandatory section. **Documents**
  close "Opcionales", up to three, and are never required.
- **The production fields** keep their inputs and labels (unit list, crop
  suggestions), are hidden when disabled, and are in "Datos de producción" when
  required and in "Opcionales" otherwise. The end date sits under the start date, in
  the start date's section, and shows only while the start date is enabled. A
  quantity without its unit marks the unit as mandatory, and an end date without a
  start date marks the start date, even when those fields aren't required; neither
  adds the farm. An optional field left empty is sent as `null`.
- **`region` and `association`** use the country's label, are hidden when disabled and
  are mandatory when required.
- **Each enabled custom field** gets a control for its type, labelled in the page
  language: text, number (decimal keyboard), date (date input) or link (URL keyboard).

Values are checked with the Excel reader's rules (`readCustomValue`; a `number` in the
page language's format, sent as a number), and each error shows under its field. The
production quantity, a point's area and a custom number are read with the readers'
parser (`parseTextNumber`), so the same text means the same number in the form and in
a file; a number that isn't one says how the language writes decimals: «Escribe los
decimales con coma, por ejemplo 1200,5» / "Write decimals with a point, e.g. 1200.5".
The production quantity and a point's area must be greater than zero and finite;
otherwise the field says «Debe ser un número positivo y finito» / "Must be a positive,
finite number" (before December 2026, «Debe ser mayor que 0», and an infinite value
was accepted). Unlike a file, the form refuses zero.
Editing a farm shows its numbers in the page language. The
footer's "missing data" line lists the empty mandatory fields, configurable ones
included. Custom values go to the row's `attributes`. Editing a drawn farm loads its
custom values, so saving keeps them. Without fields, the form shows the fields it had
before per-country fields (`DEFAULT_FORM_FIELDS`): production date, quantity, unit and
crop type mandatory, region, association and documents optional.

**A drawn farm is checked again when the fields change** (another report type chosen,
or another country selected). Each drawn farm remembers the fields it was last checked
with (`readWith` in `useUploadSources.ts`); when the current fields differ, the step
checks it against their mandatory data with the form's rules, without opening the form
or changing the farm. A missing datum is one problem per field, named by the form's
label: «Falta «Tipo de cultivo» en esta parcela dibujada. Edítala para completarlo.»
(`common:manualFieldMissing`). The row then reads "Con error" with the warning icon and
tint, the list can't be uploaded, and editing the farm or going back to a report that
doesn't ask for the datum clears it. While the new country's fields load, the farm
keeps its last check. Before report types a drawn farm was not checked again, and only
`POST /farms/parse` caught it on upload.

### In the farm details

The farm details on the results map (`FarmDetails` in
`components/page/territorialAnalysis/`, the side panel that opens when a farm is
clicked) are the one public screen that shows the configurable fields. Between the crop
type and the selected layer's result, they add one row per `region`, `association`,
`documents` or custom field that is enabled in the report the farms were parsed with
(`useFarmsReport`, see [Report types](#report-types)) and has a value on that farm, in
that report's order and labelled with its label in the UI language.
`documents` is core but always enabled, so a farm's documents always get their row,
whatever a country's stored flags say. The producer, ID and area keep their own fixed
rows and are never repeated. The crop type keeps its own row too, shown only when the
farm has one (never "null" or an empty value), and the production date, end date and
production get no row. Custom values reach the panel from every source: an Excel, a
geo file or the manual form.

- **What counts as a value.** `region` and `association` when not blank, `documents`
  when the list isn't empty, a custom field when `attributes` has its key with a
  non-blank value. The rows come from the configuration, not from `attributes`, so a
  key no enabled custom field names is never shown.
- **Formatting, by type** (`utils/fieldValues.ts`; the report formats with its own
  module, see [In the report](#in-the-report)):
  - `number`: the UI language's separators and every decimal it was uploaded with,
    never rounded (`formatDeclaredNumber`);
  - `date`: `d MMM yyyy` in the UI language (`formatReportDate`, which reads
    `yyyy-mm-dd` as a local day), or as written when it isn't a calendar day;
  - `link`: a link that opens in a new tab (`rel="noopener noreferrer"`) only when it
    is an `http` or `https` URL with a host (`isHttpUrl`), plain text otherwise;
  - `text`: as written.
- **Documents** stack one per line, each by its name or "Documento N" / "Document N"
  when it has none, linked under the same `http(s)` rule.
- **Before the fields arrive**, after `GET /reports` failed, or when the farms' report is no longer listed, the panel shows only its
  fixed rows: producer, ID, area, the crop type when the farm has one, and the layer
  result.
- **The panel scrolls on its own** within the sidebar (at most 60% of its height), so
  a farm with many fields never pushes the layer result or the farm list out of view.
- **On a phone** (below 600 px) the details fill the width under the map instead of the
  farm list (`layout="page"`): the layer result comes right after the ID and producer,
  then the fixed rows and these fields, each label over its value, and nothing scrolls
  on its own. The rows, their order among themselves and their formatting are the
  panel's. See step 6 in `docs/onboarding.md`.

The values are user-uploaded, so a link is never rendered from a value that fails
`isHttpUrl`: that check is what keeps a `javascript:` value from becoming a link. The
manual farm form uses the same `isHttpUrl` to accept a document link. `inReport` does
not apply here: it governs only the report and the GeoJSON exports. The tables (upload list,
validation, analysis) and the lists' secondary text don't read the fields (see
[Farms without production data](#farms-without-production-data)).

### Farms without production data

Since the production fields can be optional or disabled, a farm's
`productionPeriod`, `production`, `productionQuantityUnit` and `cropType` can be
`null`. No screen or file shows that `null` as a value: never "null", `0` or an empty
string. The tables don't read the country's fields, only the farms:

- **The upload list** (`FarmRowsTable`) and **the validation table**
  (`ValidationResultsTable`) show the Cultivo and Producción columns only when at least
  one farm of the list has a value for them. A country that disables both therefore
  gets the columns ID, Productor, Tipo and Estado in its upload list. In a column that
  is shown, a farm without a value reads "—".
- **The validation cards on a phone** leave the crop and the production out of the
  card's line when the farm has none: the line shows its type and area, with no "—"
  in their place.
- **Rows without a value sort last**, ascending and descending alike (`sortRows` in
  `utils/dataTable.ts`). It holds for every `FlowDataTable`, the analysis table
  included, where a farm whose layer result could not be computed or is not
  assessable (its sort value is `null`) goes after every farm with a finding ratio in
  both directions.

The farm details, the report and the exports have their own rules (see
[In the farm details](#in-the-farm-details), [In the report](#in-the-report) and
[In the exports](#in-the-exports)).

### In the report

The PDF report (built in the browser, see `docs/onboarding.md` §2.2, module 3) prints
the farm data that the fields of the farms' report type put in the report (the report
they were parsed with, through `useFarmsReport`, never the one chosen afterwards; see
[Report types](#report-types)): a field is in the report when it is enabled and its
`inReport` is true. What each page prints is decided
by one pure module, `apps/web/src/utils/report/farmFields.ts` (`reportFieldPlan` and
`customFieldValues`); `utils/report/sections.tsx` only places the cells.

- **Farm sheet, core data:** ID, producer with its ID, country and area keep today's
  cells, order, labels and formats, whatever the configuration says. Reordering fields
  in the admin doesn't move them on the sheet.
- **Crop, production and production date:** each keeps its cell, order, label and
  format, and is on the sheet only when its field (`cropType`, `production`,
  `productionDate`) is in the report. A farm without a value prints "N/D" / "N/A" in
  that cell, never 0 nor an empty cell. When `productionDateEnd` is out of the report,
  the date cell prints only the start day, even for a range (`printedPeriod` in
  `farmFields.ts`).
- **Coverage notices** (see [`period_start` / `period_end`](#the-index)) compare each
  temporal layer's `period_end` with the farm's real production end
  (`productionCoverageEnd`), even when the end date is out of the report: that field
  only decides what the sheet prints, never what is compared. A farm without a
  production period, or a country whose `productionDate` is out of the report, gets no
  coverage line at all, not even "Cobertura no informada por la fuente": a missing
  date is never compared as a default day, so it can't pass as a production within
  the coverage.
- **Region:** when `region` is in the report, the place cell reads "País / <region
  label>" / "Country / <region label>" with the country and the region (or the
  country alone when the farm has none). Otherwise it reads "País" / "Country" with
  the country alone. The country alert note stays under it either way.
- **Documents:** the field is core and always in the report, so the Documentation
  block shows whenever the farm has at least one document, whatever a country's stored
  flags say. A farm without documents gets no block.
- **Custom fields:** each custom field in the report for which the farm has a value is
  one more cell of the sheet's data, after "Superficie total" / "Total area", in the
  country's order and under its label in the report's language. A field the farm left
  empty is not printed. A value prints by its type:
  - `number` like the declared production (`formatDeclaredNumber`), every decimal
    kept;
  - `date` like every date of the report, "d MMM yyyy" (`formatReportDate`);
  - `link` as its URL, exactly as uploaded, printed in lines of 20 characters (the
    sheet's cell is a third of its width; `referenceLines` in
    `utils/report/wordBreaks.ts` cuts at the URL's separators and never adds a
    hyphen). Each line links to the URL when the PDF shows links, and is plain text
    in the preview, which shows none;
  - `text` as uploaded.
- **Cover:** the data row starts with «Tipo de informe» / "Report type" and the farms'
  report's name in the report's language, EUDR's included, and the PDF's title adds
  " — <name>" (`pdfTitle` in `utils/report.tsx`); neither shows when the reports never
  loaded. The association shows in the cover's data row only when `association` is
  in the report and a farm has one. Association never goes on the farm sheet, and no
  custom field goes on the cover.
- **Summary page:** the "Producción total" block and the table's production column
  are there only when `production` is in the report; without the column, the
  category columns share its width (`summaryTableLayout`). The coverage lines are
  there only when `productionDate` is in the report and at least one polygon has a
  production period, and a polygon without one counts neither as after nor as within
  a coverage end ("2 de 3 polígonos" when the third has no date).
- **Labels:** `region` and `association` print the country's label in the report's
  language, unless that label is the upload template's own header for the field (as
  in the default configuration). Then the report prints its own name: "Región" /
  "Region" and "Asociación" / "Association". The check is `getHeaderKey(label)`
  returning the field's own column, because `GET /reports` sends a label for every
  field and the web can't tell a stored one from the default. Without it, the default
  English cover would read "COOPERATIVE" (the template's header) instead of
  "ASSOCIATION". A country label equal to *another* template header prints as written.
  `documents` and the production fields can't be relabelled: they always print the
  report's own names ("Documentación" / "Documentation", "Tipo de cultivo" …).

**Without fields, the report is the one before per-country fields.** While
`GET /reports` hasn't answered, after it failed, or when the farms' report is no longer
listed (the fields are `null`), the report
stays available and prints the crop, the production, the production date or range, the
region, the Documentation block and the association as always, and no custom field. The default configuration prints the same pages too. The
ten EUDR cases (`src/utils/reportAcceptance.test.tsx`) render without fields and are
unchanged.

**Every PDF of a report uses the same fields.** `ReportProvider` takes the farms'
report (`useFarmsReport`), its fields and its name, into the selection it sends to the
PDF worker, for the preview, the
complete report, a large report's one-farm preview and the `start` command of the
per-farm ZIP, so each ZIP PDF equals the complete report for its farm. The fields are
part of the selection's key: a complete report pre-rendered for other fields is
rendered again before it is downloaded. They are not part of the images' key, so a
change of fields never fetches the layer images again.

Custom values reach the report from every source: an Excel, a geo file or the manual
form. `farmFields.ts` imports
`getHeaderKey` from `utils/templateHeaders.ts`, which imports neither `xlsx` nor
`exceljs`, so neither reaches the PDF worker's bundle
(`utils/templateHeaders.test.ts` walks its import graph).

### In the exports

The results downloads follow the fields of the report the farms were parsed with,
which their buttons read through `useFarmsReport()` (see [Report types](#report-types)). The Excel is the format
that uploads again, so it carries every enabled field. The GeoJSON is the file handed
to TRACES, so it follows `inReport`, like the report.

**The Excel exports** of "Polygon validation" (`step1-results.xlsx`, its valid and
inconsistent sheets) and "Deforestation analysis" (`step2-results.xlsx`) start with the
farm columns of the country's generated method 1 template: `exportColumns` in
`utils/resultsExport.ts` calls `templateColumns(fields, "coordinates", …)` (see
[In the template and the Excel reader](#in-the-template-and-the-excel-reader)).

- **Columns, order, headers, required marks and examples** are the template's, in the
  UI language. Every enabled field has its column, in the report or not; a disabled
  field has none.
- **A custom field's cell** is the farm's value from `attributes` under its key: a
  `number` as a number cell, a `date` as its `yyyy-mm-dd` day, `text` and `link` as
  uploaded, empty when the farm has none. The core and builtin cells are the ones
  written before per-country fields, and a farm without a production period, crop
  type, quantity or unit leaves those cells empty, never `0` or "null".
- **The columns only the export has** come after the template's, as before: the
  validation result, the inconsistency type and the overlap percentage (merged per
  inconsistency, its column counted from the template's width), and two columns per
  analysed layer, a percentage and the result. The percentage's header says what it
  measures: "<category> · <short name> — % hallazgo" ("… — % finding") for an `avoid`
  category, and "… — % dentro de la capa" ("… — % inside the layer") for a `required`
  one ("Deforestación · GFW 2021–2023 — % hallazgo", "Frontera agrícola · UPRA 2023 —
  % dentro de la capa"; the short name is the [alias with the coverage
  years](#the-index)). The result's header is "… — Resultado". The part inside the
  layer is written whether the farm complies or not, so the column means the same in
  every row: a farm 82% inside reads `82` beside its `flagged` label. Before December
  2026 that column was "% hallazgo" and held the part outside (`18`), so whoever reads
  it by name must update it. A layer whose category is no longer listed keeps
  "% hallazgo", with "Sin dato" in every row. When two layers would get the same
  header (the same category, acronym and period), each name ends with " #<layer id>"
  ("Deforestación · MAATE #2 — % hallazgo"), so no column repeats and no GeoJSON
  property is overwritten; the other layers' headers don't change
  (`layerResultColumns` in `utils/layerCategories.ts`).
- **The justification** (stage 2 only, see "Justifications in the downloads" in
  `docs/architecture.md`) is one last column of `step2-results.xlsx`, after the
  columns an upload reads and the layer columns, headed
  `common:layerResults:commentHeader` («Justificación» / «Justification») and empty for
  a farm without one. It is there only when at least one exported farm has one.
- **The look is the template's** (`generateExcel` in `utils/excel.ts` calls
  `styleSheetCell`, see
  [In the template and the Excel reader](#in-the-template-and-the-excel-reader)), over
  every column, the ones only the export has included. Every column is 37 wide, for
  the layers' long headers.
- **It uploads again** as method 1 with the same farms and the same custom values:
  the reader matches the country's labels, and the export writes every column the
  template marks as required. The justification and the validation columns are not read
  back, because the field admin keeps every custom field's key and labels off their
  headers (see [Managing fields in the admin](#managing-fields-in-the-admin)). A file exported before an admin added a required field
  doesn't have that column, so it gets the reader's missing-column problem.

**The GeoJSON exports** (stage 1's `step1-results.geojson`, stage 2's
`step2-results.geojson`, the report's `report.geojson` and the per-farm GeoJSON each
PDF farm sheet links) are built by `getRowCommonDataAsObject` in `utils/download.ts`,
through `generateGeoJsonFeature` in `utils/geojson.ts`, with the report's own rule
(`reportFieldPlan`, see [In the report](#in-the-report)):

- **The TRACES properties and `id` don't change** (see "A farm's geometry" in
  `docs/architecture.md`).
- **The production properties** are written only when their field is enabled and in
  the report and the farm has the value: `productionDate` (the period's start),
  `productionDateEnd` (only for a range, and only while `productionDate` is in the
  report too), `production` with `productionQuantityUnit`, and `cropType`. A missing
  value is no property, never `0`, `"null"` or `""`.
- **`region` and `association`** are written only when the field is enabled and in the
  report (`""` when the farm has none). Before per-country fields they were always
  written.
- **Each enabled custom field in the report** is one property under its key, with the
  farm's value or `""`, in the country's order. A custom field kept out of the report
  is not written, even when it is required, so such a GeoJSON can't carry it back;
  the Excel can.
- **Documents never go in the GeoJSON**, as before.
- **`production` is a JSON number**, never text: a quantity written as `"12.345"`
  would read back as an ambiguous text number (one separator and three digits), so
  the export writes `12.345` and the file uploads again.
- **The layer results** of the stage 2, report and per-farm GeoJSON are the Excel's two
  values per layer, under the same names, with the percentage as text ("18%", "< 2%",
  and for a `required` layer the part inside: "82%", "> 99,9%").
- **The justification** of a farm that has one is one more property of the stage 2
  and report GeoJSON (`generateGeoJsonFarmsDataWithLayerAnalysis`), after the layer
  results, named `common:layerResults:commentHeader` («Justificación» /
  «Justification»). A farm without one has no such property.
- **The export's own properties win.** Stage 1's `status`, stage 2's layer results and
  the justification are spread after the farm's, so a custom key equal to one of them is
  overwritten. The field admin never makes a key equal to `status`, `ProductionPlace`, a
  fixed property or the justification header, nor accepts a label equal to one, so a
  re-upload never reads the justification as a custom field. The layer result names come
  from the category and layer names, so no fixed list reserves them; a key (lowercase
  ASCII, at most 10 characters) can't plausibly equal one.

**A GeoJSON export uploads again** as method 2, with the custom values it carries:
the geo file reader reads a custom field by its key (see
[In the geo file reader](#in-the-geo-file-reader)), and `region` and `association` by
their names. It brings back only what it holds: no documents, no custom field kept out
of the report, and no production data, `region` or `association` when they are out of
the report. A
country that requires one of those gets the reader's missing-data warning for every
farm; the Excel export carries them all.

The GeoJSON that `utils/layerImages.ts` sends to `POST /layer_analysis/generate-image`
is built without fields, so custom values never reach the image endpoint and the image
requests don't change. The per-farm link is the GeoJSON URL-encoded into the PDF, so
each custom value lengthens it (at most 10 fields, each capped by the API).

**Without fields, the exports are the ones before per-country fields.** When
`GET /reports` hasn't answered or failed, or the farms' report is gone (the fields are `null`), the Excel writes the
fixed 19 template columns with their i18n headers and examples, and the GeoJSON writes
the production properties, `region` and `association` (a null production value left
out) and no custom property. The default configuration gives the same files.

### Managing report types in the admin

The admin API manages the session's country's report types (`/admin/reports`), and the
admin's **Reports** page (`/[locale]/admin/reports`, «Informes») uses it. It sits after
Categories in the admin sidebar and the header's admin menu, where «Campos» used to be.
No route takes a country: an id the country doesn't have, has deleted or whose entry was
rejected answers 404.

- `GET /admin/reports` lists every report, EUDR first and then in file order, published
  or not, each with `id`, `builtin`, `enabled`, `name`, `description` and its effective
  `fields`. It also says whether `reports.json` can be read (`readable`), its problems
  (`errors`, rejected reports included, without the share's path), the problems of
  `fields.json` (`catalogueErrors`; while there are any, EUDR is listed on the default
  configuration and every other report with its own fields) and the cap (`reportsMax`,
  10). A report rejected for its fields is not listed, and one of the `errors` names it
  and the item.
- `POST /admin/reports` creates a report from `name` and `description` (both
  languages): unpublished, with only the five core fields, at the end of the file (201).
  The permanent id is made from the Spanish name as category ids are
  (`apps/api/app/utils/slugs.py`: «Certificación orgánica» → `certificacion_organica`),
  with `_2`, `_3`… when it is taken by a report, a rejected entry or a tombstone, and
  never `eudr` or `new`.
- `PUT /admin/reports/{id}` changes the name or the description; what the body leaves
  out keeps its value. On `eudr` it stores, or replaces, the `eudr` entry's texts (at
  the start of the file when absent) and never touches EUDR's fields.
- `PATCH /admin/reports/{id}` with `{"enabled": <bool>}` publishes or unpublishes a
  report. An unpublished report is left out of `GET /reports` and refused by the upload
  (`unknown_report`). On `eudr` it answers 400: EUDR is always published.
- `DELETE /admin/reports/{id}` replaces the entry, in place, by the tombstone
  `{"id": <id>, "deleted": true, "field_keys": [...]}` and returns the list. The id
  stays reserved forever. The report's fields go with it, its custom fields included:
  no route lists them again. `field_keys` keeps their keys (live and deleted), so no
  new field in the country takes one and an upload that still sends one drops it.
  `fields.json` doesn't change, and a tab that uploads with the deleted report falls
  back to EUDR (see [Report types](#report-types), "In the web"). On `eudr` it answers
  400.

**Refusals.** Creating over the cap (10 reports, EUDR and unpublished ones included,
deleted ones not) answers 400 `reports_cap` (`params.max` 10), and a name equal, in
either language, to either language of another report's name (ignoring case,
surrounding spaces and repeated inner spaces) answers 400 `report_name_used`
(`params.report`, the other report's id); both are `ReportRefusal` objects, declared as
`ReportRefusalResponse`. A body that breaks a shape rule (an empty name, a name over 100
or a description over 1000 characters, an unknown property) answers 422.

**How a write touches the file.** Every write is one read-modify-write under the
store's lock that keeps every entry it doesn't touch exactly as stored: tombstones,
rejected entries and unknown keys. A `reports.json` that can't be read, isn't JSON or
isn't a list is never overwritten: every write answers 409 and says to fix it on the
share. The log line (`Admin created report <id> in <CC>`) names only the id and the
country. The code is `apps/api/app/modules/admin/reports.py`.

**The Reports page** (`AdminReportsPageContent`, one `ReportCard` per report):

- Each card shows the name and description in the admin's language, an «EUDR» chip on
  the built-in report, «Publicado» or «Sin publicar», and how many fields it asks for
  («Pide 8 campos», counting the fields in the report). It offers «Editar campos»,
  which opens the report's editor (`/[locale]/admin/reports/{id}`, see below), a
  pencil to edit the texts, a publish switch and a trash. EUDR's switch is on and
  locked, and it has no trash, both with «El informe EUDR siempre está publicado.» as
  the tooltip and accessible description.
- «Nuevo informe» opens a form (`ReportFormDialog`) with the names and descriptions in
  both languages, saying that the report starts unpublished with the fixed fields only
  and that its id comes from the Spanish name and can't change. Saving opens the new
  report's editor. The pencil opens the same form and sends only what changed. At the
  cap the button is off with «Llegaste al límite de 10 tipos de informe.», and
  `report_name_used` shows «Ya hay un informe con ese nombre.» under the name.
- The trash opens the shared confirmation modal, which names the report and says that
  a tab already open keeps using it until it validates or reloads and then switches to
  the EUDR report, that its fields are deleted with it («Sus
  campos se eliminan con él.»), that its id stays reserved and that it can't be
  undone.
- Under the list, a note says that the public app shows the report selector only when
  the country has more than one published report.
- When `reports.json` is unreadable or has errors, the page lists them, says to fix the
  file on the share and offers no create, edit, publish or delete. `catalogueErrors`
  show too, with «El archivo de campos de tu país tiene errores, así que el informe
  EUDR usa la configuración por defecto hasta que se corrija:». A 404 on any write (deleted in another tab) reloads the list.

### Managing fields in the admin

The admin API manages the fields of each report of the session's country
(`/admin/reports/{report}/fields`), and the report editor (`/[locale]/admin/reports/{id}`,
opened from the Reports page) uses it. Until report types the routes were
`/admin/fields` and the page was «Campos» (`/[locale]/admin/fields`); both are gone,
without aliases. No route takes a country: an admin only reaches its own country's
files, and a report or a key that is not of that country answers 404.

**Which file a write touches.** Every write touches exactly one file: `fields.json`
for `eudr`, as the old routes did, and the report's own entry in `reports.json` for any
other report, its membership, order, flags, labels, custom fields and their tombstones
included. No write touches both, so none can be left half done. A write of `eudr`
answers 409 while `fields.json` can't be read, isn't a JSON list or is invalid; a write
of another report answers 409 while `reports.json` can't be read, and doesn't depend on
`fields.json` at all. Creating a field is the one exception, from any report: the new
key must be unique in the country, so it also answers 409 while `reports.json` can't be
read, or while `fields.json` can't be read as a JSON list (an invalid but readable
`fields.json` still reserves its keys). Until late December 2026 another report's
writes also went to `fields.json`, the shared catalogue, in two steps.

In the list below, "the field" is a field in the report `{report}`; `{report}` is any
report of the country, published or not. A builtin out of the report, a deleted key
and another report's field are not fields of the report: every `PUT`, `PATCH` and
`DELETE` on one answers 404.

- `GET /admin/reports/{report}/fields` lists the fields in the report, in its order,
  enabled or not, in the same shape and with the same effective flags as that report
  has in `GET /reports` (for `eudr`, `GET /fields`); a builtin out of the report is not
  in `fields`. `availableBuiltins` lists the builtins out of the report, in default
  order, as `GET /reports` serves them (disabled): what «Agregar campo» offers. For
  `eudr` it also says whether the default applies (`isDefault`: no `fields.json`, or an
  invalid or unreadable one), whether `fields.json` can be read (`readable`) and its
  problems (`errors`, without the share's path); for another report `isDefault` is
  `false`, `readable` `true` and `errors` empty. `customFieldsMax` is the custom-field
  limit, 10 per report.
- `POST /admin/reports/{report}/fields` creates a custom field in this report only,
  from its `label` (`es` and `en`), `type` and an optional `example`: in `fields.json`
  for `eudr`, in the report's entry otherwise. It is enabled, not required, in the
  report, and last, and no other report gets it. The request takes no key. The API
  makes the permanent key from the Spanish label ("Certificación RFA" → `certificac`):
  lowercase ASCII, at most 10 characters, and `field` when the label has no letter to
  start one with. A key that is reserved, is a core or builtin id in any case, is
  already a key anywhere in the country (in `fields.json`, read raw so an invalid file
  still counts, and in every report's fields, enabled, disabled or deleted, and the
  `field_keys` of deleted reports), equals the Spanish or English label of another
  field of this report as the Excel reader compares headers, or equals one of the
  reserved geo and export names below, gets `_2`, `_3`..., with the base shortened to
  stay within 10 characters ("Cultivo." → `cultivo_2`, "Status:" → `status_2`; "Lote"
  in `organico` while EUDR has `lote` → `lote_2`). Keys are unique in the country
  because a drawn farm keeps its `attributes` when the user switches report: with a key
  shared by two reports, a value would be checked against the other report's type.
  The response (201) returns the field with its key.
- `POST /admin/reports/{report}/fields/builtin` with `{"id": <builtin id>}` adds a
  suggested field the report doesn't have: enabled, not required, in the report, last,
  and for `region` and `association` with the default label. For `eudr` the field's
  entry in `fields.json` is replaced by `{"id": <id>, "enabled": true, "required":
  false, "in_report": true}` at the end of the file, which clears `removed`; for
  another report that item is appended to its `fields`. It returns the report's fields,
  like the `GET`. It answers 400 when the field is already in the report and for
  `productionDateEnd` while the report's `productionDate` isn't enabled, and 422 for an
  id that isn't a builtin. The path doesn't collide with `…/fields/{key}`, because
  there is no `POST` on a key.
- `PUT /admin/reports/{report}/fields/{key}` is a partial update of a builtin or
  custom field of this report: its `required` and `inReport`, and its `label` and
  `example`, in this report only. Whatever the body leaves out keeps its stored value,
  and `required` or `inReport` sent as `null` is a 422. A custom field keeps a label
  (`label: null` is 400), and `example: null` removes its example. `region` and
  `association` take only a label, each report its own, and `label: null` restores the
  default one. `productionDate`, `productionDateEnd`, `production` and `cropType` take
  neither a label nor an example. `type` is accepted only to refuse a different one.
- `PATCH /admin/reports/{report}/fields/{key}` with `{"enabled": <bool>}` is the
  «Activo» switch of a field in the report. Its stored `required` and `in_report` stay,
  so enabling it again brings them back. It never adds a field to the report: that is
  `POST …/fields/builtin` or a creation.
- **The EUDR minimum can't be relaxed.** In `eudr`, disabling `productionDate`,
  `production` or `cropType`, making one optional, taking it out of the PDF or taking
  it out of the report answers 400 ("part of the EUDR minimum") and writes nothing.
  Other reports can do all of it.
- **The two production dates are kept coherent**, inside each report. Enabling or
  adding `productionDateEnd` while `productionDate` is disabled or out of the report,
  requiring `productionDateEnd` while `productionDate` is optional, and making
  `productionDate` optional while `productionDateEnd` is required all answer 400 and
  write nothing. Disabling or taking out `productionDate` doesn't touch the end date's
  entry: it is only effectively disabled (see [The fields file](#the-fields-file)).
- `PUT /admin/reports/{report}/fields` with `{"order": [...]}` stores this report's
  fields in that order, without changing any other report's. The list names every
  field in the report, core, builtin and custom, enabled or not, each exactly once; a
  builtin out of the report or a deleted key is unknown there. For `eudr` the order
  goes to `fields.json`, followed by the builtins out of the report (their `removed`
  entries) and then the tombstones, each as stored. For another report it goes to its
  entry, followed by its tombstones; a core field the entry didn't list is written as
  `{"id": <id>}`. The order lives on the collection, not on `…/fields/order`, because
  `order` is a valid custom key.
- `DELETE /admin/reports/{report}/fields/{key}` acts by kind and returns this report's
  fields, in the same shape as the `GET`. A **custom** field is deleted from this report
  for good: its entry becomes a tombstone in place, in `fields.json` for `eudr` or in
  the report's `fields` otherwise (see [Deleting a field](#deleting-a-field)). A
  **builtin** field is taken out of the report and can be added back: in `eudr` its
  entry becomes `{"id": <id>, "enabled": false, "removed": true}` in place, its label
  dropped; in another report its item is removed, flags and label included. A core
  field answers 400 ("only its position can change"), and so does the EUDR minimum in
  `eudr`. Taking out `productionDate` leaves `productionDateEnd` in the report,
  effectively disabled. No other report changes.

**A field never changes identity.** Its key and type are fixed at creation, and a
core field only moves: saved templates and reports refer to the keys. A builtin field
is disabled or taken out of a report, and added back with its default flags; a custom
field is disabled or deleted, and a deleted key is never given to another field in the
country. The API answers 400, with a message that names what is wrong, when:

| Action | Refused when |
|---|---|
| Edit, enable or disable | the field is core ("only its position can change") |
| Create | the report already has 10 custom fields, disabled ones included (deleted ones and other reports' don't count) |
| Add a builtin | it is already in the report; `productionDateEnd` while the report's `productionDate` isn't enabled |
| Delete | the field is core ("only its position can change"), or in `eudr` it is `productionDate`, `production` or `cropType` ("part of the EUDR minimum") |
| Create, or set or restore a label | the Spanish or English label has a line break ("A label can't have a line break") |
| Create, or set or restore a label | the label is one of the fixed headers the Excel reader always recognizes, unless it belongs to the field's own column (`region` may be "Región"). The message names the field that owns it |
| Create, or set or restore a label | the label equals the Spanish or English label of another field of the same report: core and builtin defaults and disabled fields count. The message names the other field. A field of another report may have the same label, since each report has its own template |
| Create, or set or restore a label | the label equals another custom field's key in the same report (a field may use its own). The message names that field |
| Create, or set or restore a label | the label is a name the geo file reader reads for a fixed column (its GeoJSON name, Shapefile name or alias: `productionDate`, `CANTIDAD`, `ProducerName`), unless it belongs to the field's own column (`association` may be "ASOCIACION"). The message names the field that owns it |
| Create, or set or restore a label | the label is a name the exports write on their own: a property of the GeoJSON export (`status`, `ProductionPlace`, the TRACES properties and the farm's fixed ones, production included), the justification header («Justificación», «Justification») or one of the three validation columns of the stage 1 Excel («Resultado Validación», «Tipo de Inconsistencia», «Porcentaje de Traslape» and their English names). The message names it |
| Edit | a `type` different from the stored one; a `label` on a production field (`productionDate`, `productionDateEnd`, `production`, `cropType`); a `type` or an `example` on a builtin field; `label: null` on a custom field |
| Edit | `required: true` on `productionDateEnd` while `productionDate` is optional, or `required: false` on `productionDate` while `productionDateEnd` is required |
| Enable | `productionDateEnd` while `productionDate` is disabled |
| Disable, or edit `required` or `inReport` | in `eudr`, a change that relaxes `productionDate`, `production` or `cropType` ("part of the EUDR minimum") |
| Reorder | the order misses a field, names an unknown, out-of-report or deleted one, or repeats one. The message lists them, so a stale order from another tab is refused |

A body that breaks a shape rule (an empty label, a label over 60 or an example over
100 characters, an unknown type or property) answers 422. Nothing is written on any
refusal.

**Coded refusals.** The refusals an admin meets in normal use, the label rules and the
cap of 10, answer 400 with `detail` an object instead of a string, in the shape of the
geo import's `ImportIssue`: `code` names the rule, `message` is the English sentence
above and `params` carries what the admin needs to understand it (`FieldRefusal` in
`apps/api/app/modules/admin/models.py`, made by `_refusal` in `fields.py`):

| `code` | Refused when | `params` |
|---|---|---|
| `label_line_break` | the label has a line break | none |
| `label_fixed_header` | the label is another field's fixed template header | `field` (its owner's key), `name` (the header as the reader spells it) |
| `label_geo_name` | the label is another field's geo file name | `field`, `name` (as the import spells it) |
| `label_export_name` | the label is a name the exports write on their own | `name` |
| `label_used` | the label is another field's label | `field` |
| `label_is_key` | the label is another custom field's key | `field` |
| `custom_fields_cap` | the report already has 10 custom fields | `max` (10) |

```json
{"detail": {"code": "label_geo_name",
            "message": "The label is a geo file attribute name of field 'production'",
            "params": {"field": "production", "name": "CANTIDAD"}}}
```

Every other 400 of the field routes (a core field, a type change, `label: null` on a
custom field, a reorder that misses a field …) keeps its string `detail`: the admin's
UI prevents most of them, and the page shows them with the API's reason. `POST /admin/reports/{report}/fields` and
`PUT /admin/reports/{report}/fields/{key}` declare the 400 as `FieldRefusalResponse` (`detail`: a
`FieldRefusal` or a string) in the OpenAPI. The checks run in a fixed order (line
break, fixed header, geo or export name, another label, another key), and that order
decides which code a label that breaks several rules gets. A new label rule added
without a code reaches the web as a string, which shows it as before (below).

**Why the label rules.** The Excel reader knows a column by its fixed names, by the
labels of `region` and `association` and by a custom field's key and labels, and the
first claim wins (see
[In the template and the Excel reader](#in-the-template-and-the-excel-reader)). A
label that collides with any of them would make the country's own template read a
column as another field: a required field then fails with "missing required column",
or an optional one silently overwrites another's value. So labels are compared as the
reader compares headers, ignoring case, surrounding spaces and repeated inner spaces
(`_normalized`). A line break is refused because the reader splits a header by lines.
The fixed headers are `READER_HEADER_NAMES` in `apps/api/app/modules/admin/fields.py`
(`column -> (es, en, *legacy)`, so a label equal to "Coordenadas parcela" or to the
legacy "Coordenadas finca" is refused alike), which must equal the web's
`headerKeywordsMappings`: an API test and a web test check
both against `apps/web/src/test/fixtures/readerHeaderNames.json`.

The geo file reader claims its fixed names first too (see
[In the geo file reader](#in-the-geo-file-reader)), so a custom field named like one is
never read from a geo file, and a required one fails every geo file. The exports write
their own properties and columns over or beside the farm's, so a custom field named
like the justification or a validation column would read it back when the export is
uploaded again. Those names are `GEO_ATTRIBUTE_NAMES`, `GEOJSON_EXPORT_PROPERTIES`,
`RESULT_COMMENT_HEADERS` and `VALIDATION_EXPORT_HEADERS` in the same file; an API test
and web tests check them, and the web's `geoAttributeMappings`, stage 1 GeoJSON
properties, `commentHeader` and validation headers, against
`apps/web/src/test/fixtures/geoReservedNames.json`. A name added on the web fails a
web test until the fixture changes, and then the API test until the API reserves it.
They are not in `RESERVED_CUSTOM_KEYS`, because that list also validates the stored
file.

The rules apply only to the admin's writes, and each report is checked on its own: a
label already stored, or a hand-written `fields.json` or `reports.json`, is not
rejected. An edit that sends the field's stored label again (both
languages equal as the reader compares) doesn't check it, so a saved field that now
conflicts can still change its flags or example; a label that differs in either
language is checked in full.

**How a write touches the files.** Every write is one read-modify-write under the
store's lock (`LayerStore.update_fields`, and `update_reports` for `reports.json`, in
`apps/api/app/modules/layers/store.py`):

- The entries the write doesn't touch, and the unknown keys of the one it does, stay
  exactly as stored. That includes every tombstone and every `removed` builtin: a write
  starts from the raw entries (`_read_fields_entries`, or the report's raw `fields`),
  never from the validated list, which has no tombstones, so no later create, edit,
  toggle or reorder frees a deleted key. A write of another report changes only that
  report's entry in `reports.json`.
- In `fields.json`, core and builtin fields the file doesn't list are written
  explicitly, in default order, where readers already put them. The first write to a
  country without a file therefore stores all eleven, and a new custom field lands
  after them. A report's entry lists only its fields: core ones it didn't list are
  written as `{"id": <id>}` on a reorder, and builtins out of it stay unlisted.
- A file that can't be read, isn't a JSON list or is invalid is never overwritten:
  the write answers 409 with the file's problems and says it must be fixed on the
  share.
- The store never writes a file its own validation would reject, and `GET /reports`
  returns the new configuration on the next call.
- The log line (`Admin created field <key> in <CC>, report <id>`, `Admin added field
  <key> …`, `Admin deleted field <key> …`) names only the key, the country and the
  report, never a label or an example.

**The report editor** (`AdminFieldsPageContent`, at `/[locale]/admin/reports/{id}`) is
titled with the report's name in the admin's language, from `GET /admin/reports`, and
offers a way back to «Informes»; an id the country doesn't have shows that the report
doesn't exist, with the same way back. Its subtitle ends «Cada informe tiene sus propios
campos.» / «Each report has its own fields.». It lists only the fields in the report
(the `fields` of the `GET`): a builtin out of the report has no row, and is offered
under «Agregar campo» instead. Every report, EUDR included, has the same design. Until
late December 2026 it listed every field of the country, with a red chip «No está en
este informe» on those out of the report and «En este informe» as the include switch:

- Under the page's note, a legend «Tipos de campo» says what each kind allows: «Fijo:
  siempre está en el informe; sólo puedes cambiar su posición.», «Sugerido: viene con
  Monbo; puedes agregarlo a este informe o quitarlo, activarlo, hacerlo obligatorio y
  mostrarlo en el PDF. Sólo Región y Asociación pueden cambiar de nombre.» and «Propio:
  lo creaste para este informe; puedes editarlo, desactivarlo o eliminarlo.» The kinds
  were named «Núcleo», «Predefinido» and «Nuevo» until December 2026 (`fieldRules.ts`).
  Fixed rows are the producer, ID, coordinates, area and documents; suggested rows are
  the production date, end date, production, crop type, region and association.
- One row per field in the report, in order: its label in the admin's language, its
  kind («Fijo», «Sugerido» or «Propio» / Fixed, Suggested or Custom, and a custom
  field's type and key), up and down arrows, the switches «Activo» / «Active»,
  «Obligatorio» / «Required» and «Sale en el PDF» / «In the PDF» (text on a fixed
  field, see below), a pencil icon to edit the field and a trash icon on every
  suggested and custom field's row, except, in the EUDR report, those of
  `productionDate`, `production` and `cropType`. An arrow moves the field one place
  and sends the whole order of the listed fields. Each icon is named, as its accessible
  name and its tooltip, by the action and the field ("Edit Certificación RFA", "Delete
  Certificación RFA"). No row says that a field is out of the report.
- A fixed (core) field has no switches and no trash, because its state never changes:
  its row says it as text, «Siempre activo · Obligatorio · Sale en el PDF» for the
  producer and the coordinates, or «Opcional» in the middle for the ID, the area and
  the documents. It reads the same when the fields file can't be read.
- In the EUDR report, the three switches of `productionDate`, `production` and
  `cropType` are on and locked with «El informe EUDR siempre pide este dato.» / «The
  EUDR report always asks for this data.», and their rows have no trash, which keeps
  the admin from meeting the API's 400 for the EUDR minimum. In the other reports they
  can be used and removed.
- A control that can't be used says why in its tooltip, never as text in the row, and
  the reason is also its accessible description (`aria-describedby` to a hidden
  span), so a screen reader hears it while the control keeps its name: a core field's
  pencil, `documents`' included («Este campo es fijo: sólo puedes cambiar su
  posición.»), the required and PDF switches of a field whose «Activo» is off («Activa
  el campo para cambiar esto.»), the pencil of the four production fields («Su nombre
  es fijo: no se puede editar.»), the «Activo» switch of the end date while the start
  date is off («Activa primero la fecha de producción.»), the end date's required switch
  while the start date is optional («Haz obligatoria primero la fecha de
  producción.») and the start date's required switch while the end date is required
  («Haz opcional primero la fecha de fin de producción.»). The three date locks keep
  the admin from meeting the API's 400s for those combinations. The pencil uses the `disabledReason` of
  `AdminIconButtons.tsx`; the switches do the same in `FieldSwitch` (`FieldRow.tsx`),
  and a switch without a lock renders without the tooltip wrapper. A control that is
  off only while a write runs has no reason.
- The header's main action is «Agregar campo» / «Add field» (`AddFieldMenu.tsx`; it
  was «Nuevo campo»), a menu with, under «Campos sugeridos» / «Suggested fields», each
  of `availableBuiltins` by its label in the admin's language, or «Este informe ya
  tiene todos los campos sugeridos.» when there is none, and then «Crear campo nuevo» /
  «Create a new field». A suggested field calls `POST …/fields/builtin`
  (`addAdminBuiltinField` in `api/adminFields.ts`), shows the returned list and says
  «Agregaste Región a este informe.». The end date is off in the menu, with the visible
  reason «Agrega y activa primero la fecha de producción.», while the start date is out
  of the report or off. «Crear campo nuevo» opens the field dialog; when the report has
  10 custom fields it is off with «Llegaste al límite de 10 campos propios en este
  informe.», which the page also shows under its header, while the suggested fields
  can still be added. The whole menu is off while the file can't be written or a write
  runs. An add refused with 400 or 404 (another tab changed the report) shows the
  refusal and reloads the list.
- The field dialog asks for the Spanish and English names, the type (each one
  explained) and an optional example, in both languages or neither. It says the key
  is made from the Spanish name and that the key and the type are permanent. The new
  field is created in this report only.
- The pencil offers a custom field's names and example, and shows its type and key as
  fixed. On `region` and `association` it offers only the names.
- When the API refuses to save the dialog with a coded refusal (see "Coded refusals"
  above), the dialog says «No se pudo guardar el campo.» followed by the code's own
  sentence in the admin's language (`admin:fields:refusals:<code>`), with no English:
  «No se pudo guardar el campo. «CANTIDAD» es el nombre con que la app lee
  «Producción» en los archivos geográficos. Elige otro nombre.» The `field` param is
  shown as that field's label in the admin's language, from the fields the page
  loaded (a key the page doesn't know, such as the old template's `country`, shows as
  it is); `name` shows as the API sent it. A string `detail`, or a code the web
  doesn't know, shows as before: the translated sentence and the API's reason. The
  translation is `fieldRefusalMessage` in `components/page/admin/fieldRefusals.ts`.
- The trash icon opens a confirmation that speaks per kind and names no other report.
  For a custom field: «¿Eliminar el campo Certificación RFA?», saying that it is
  deleted from this report, so its template, the upload, the PDF and the exports stop
  asking for and showing it, that its key stays reserved and that it can't be undone;
  then «Eliminaste el campo Certificación RFA.». For a suggested field: «¿Quitar Región
  de este informe?», saying that the report stops asking for and showing it and that
  it can be added again with «Agregar campo»; then «Quitaste Región de este informe.».
  Only "Delete" calls the API; "Cancel", Escape, the backdrop and the close button
  don't, and the focus starts on "Cancel". While the deletion runs both buttons are
  off and the dialog doesn't close. The page then shows the list the API returns, or
  the API's reason when it refuses; a field already deleted in another tab (404)
  reloads the list.
- Each switch sends only its own flag, and the dialog sends only the names and the
  example, a builtin's names only when they changed. Saving untouched therefore never
  stores a default label as an override, nor a disabled field's effective `false`
  flags.
- When the file is unreadable or invalid (only `fields.json`, in the EUDR report's
  editor), the page lists its problems, says to have it fixed on the share, and locks
  every control, «Agregar campo» included.
- A refused move shows the API's reason and reloads the list.
- A fixed note says that changes apply to whoever opens or reloads Monbo: a public
  tab already open keeps the previous fields until it is reloaded, because the web
  fetches a country's reports once per tab (see [Report types](#report-types)).

### Deleting a field

A country's admin can delete a **custom** field a report no longer needs, from that
report's editor. A builtin field (`productionDate`, `productionDateEnd`, `production`,
`cropType`, `region`, `association`) is not deleted but taken out of the report, and
can be added back (see [Managing fields in the admin](#managing-fields-in-the-admin));
a core field (`documents` included) only moves.

- **The entry becomes a tombstone** in the report's own list, in place: in
  `fields.json` for the EUDR report, in the report's `fields` in `reports.json` for any
  other. `{"id": "certificac", "deleted": true}` replaces the whole field, label, type
  and example included. No other report changes: each has its own fields. Nothing else
  of the field is kept, and no route undoes it: to have the data again, create a new
  field. Until late December 2026 the tombstone went to `fields.json`, the shared
  catalogue, and the key was removed from every report.
- **Deleting a report deletes its fields.** Its tombstone keeps their keys in
  `field_keys` (see [Managing report types in the admin](#managing-report-types-in-the-admin)),
  so they stay reserved like a field tombstone's.
- **The key stays reserved forever.** Keys come from the Spanish label, so a deletion
  that left no trace would give the same key to the next field with the same label,
  and a file that carries the old field by its key (a GeoJSON export) would read as
  the new field. With the tombstone,
  "Certificación RFA" after deleting `certificac` gets `certific_2`. The reservation
  holds in the whole country, not only in the report that deleted it: "Cert org" in
  the EUDR report after `organico` deleted `cert_org` gets `cert_org_2`. The admin
  doesn't list reserved keys.
- **The labels are free again.** A new field may take the deleted one's names. An
  Excel downloaded before the deletion then reads that column as the new field, which
  is accepted: the same label means the same data, and the new field's type check
  still applies.
- **It frees a place** under the report's 10 custom fields: tombstones don't count.
- **Readers never see it.** `GET /fields`, `GET /reports`, every
  `GET /admin/reports/{report}/fields` and the field lookups of every admin route leave
  it out (an edit, toggle or delete of a deleted key is a
  404), so the template, the examples, the readers, the manual form, the farm details,
  the report and the exports drop the field on their next load of the country's
  fields. `POST /farms/parse` drops a deleted key's values instead of answering 400
  (see [Validating uploaded farms](#validating-uploaded-farms)), so a tab opened
  before the deletion still uploads; the field just doesn't reach the report.
- **A reseed forgets the reservations.** The tombstones live only on the share, the
  repository's files never have one, and `tools/layers-ops/layers-ops.sh <env> seed`
  empties the share first. A seed is an environment reset, not an edit, so that is
  accepted.

**Categories, report types and layers follow the same convention.** A deleted category
becomes `{"id": "<its id>", "deleted": true}` in `categories.json` (see
[Deleting a category](#deleting-a-category)), a deleted report type the same object in
`reports.json`, plus its `field_keys` (see [Managing report types in the admin](#managing-report-types-in-the-admin)),
and a deleted layer the same object with its integer id in `index.json` (see
[Deleting a layer](#deleting-a-layer)). The same rules hold in the four files: an entry is a tombstone if and only if it has a
`deleted` key, `deleted` is strictly `true`, other keys on a tombstone are ignored, an
id appears once per file whether live or deleted, the validated read leaves tombstones
out of every public route, admin listing and lookup by id (a deleted layer id resolves
like an unknown one), every id the API assigns counts them as taken (the next layer id
is computed over tombstones too), every write keeps them, and no route undoes them. The `admin-deletion` spec (`openspec/specs/admin-deletion/spec.md`)
states it once for the four files.

## Managing layers in the admin

Log in at `/admin` with your country's admin passkey (see [Countries](#countries)).
The admin shows and changes only that country's layers. Then:

- **Create a layer**: choose its category and fill in the layer fields and the
  metadata in both languages. It belongs to your country, and starts unpublished and
  without a raster. The category must be enabled. A temporal category needs both
  years; any other takes none.
- **Each datum is asked once.** The years are "Año de línea base del bosque" /
  "Forest baseline year" (`baseline`: the reference forest, 2020 for the EUDR, so only
  later loss counts) and "Último año de pérdida" / "Last loss year"
  (`compared_against`), each with that explanation under it; the period the app shows
  comes from the period start and end, not from them. The texts per language are
  name, alias, coverage, source, resolution ("Resolución" / "Resolution", optional:
  when empty the app shows the pixel size) and update frequency, plus the
  considerations: no content date (the period) and no publication date (the dataset
  release date). The alias field carries no help text; it refuses a year before
  saving ("Escribe solo la sigla: los años salen del período"), as the API does (see
  [The index](#the-index)), and the texts example says the alias is the acronym
  without years. "Consideraciones (Markdown)" and its "Vista previa" always share a
  row of their own, the editor on the left and the preview on the right (stacked on
  narrow screens), in the create and the edit pages.
- **Upload its raster**, in the Raster section of the layer's page: choose the file,
  then "Upload and validate". The section shows each phase (uploading, validating
  pixels, converting) and can cancel it. The layer keeps its current raster until
  the new one has been fully processed. See the requirements below.
- **Publish or hide it**: a layer can only be published once it has a raster and while
  its category is enabled and valid. An
  unpublished layer's Raster section ends with a "Publish layer" step; the layers
  list also publishes and hides layers.
- **Delete it**: once hidden, from the layers list, with its rasters and texts (see
  [Deleting a layer](#deleting-a-layer)).
- **Edit it**: the editor is titled with the layer's name in the admin's language
  ("Editar Global Forest Watch" / "Edit Global Forest Watch", falling back to the other
  language, then to the id), with "ID de la capa: 0" / "Layer ID: 0" under it; while
  the layer loads, or when it isn't found, it reads "Editar capa" / "Edit layer". Fields
  and metadata can be changed at any time, and the change is live
  immediately. Changing `pixel_size` is rejected if it disagrees with the current
  raster. A published layer can't move to another category: hide it first. The id,
  raster, version and published state are not edited there. The admin shows a
  layer whose category doesn't resolve (`category_issue`) so you can move it or
  repair the category.
- **Coverage and dataset**: a section of the layer form, between the layer data and
  the texts per language, edits the period start and end, the dataset version and
  its release date. All four are optional; leave a field empty when the source
  doesn't publish it, and it is saved as `null`. For a layer with years, an empty
  period field is filled from them at the next release
  ([Filling coverage periods from the years](#filling-coverage-periods-from-the-years)).
  The form checks the dates (a real
  date, years 1900 to 2100) and that the start isn't after the end before saving;
  the API applies the same rules and answers 422 to anything else, writing nothing.
  Every save sends the four fields, and an edit replaces them like any other field.
- **Replacing the raster doesn't touch them.** An upload only changes the layer's
  raster file and version. When the new raster is a new dataset version (a new GFW
  year, say), update the period end, the dataset version and the release date in
  the form too, or the report keeps citing the old dataset. The form's help text
  says so. The release's coverage periods command doesn't help here: it never
  changes a period already set.
- **A layer with `invalid_fields`** is listed with the field it can't read shown
  empty: `pixel_size` and `version` as `null` (the list shows "—" as the version, and
  the form starts with an empty pixel size), `references` as `[]`, `raster_filename`
  as `null`, and the attributes or considerations of a bad file name as `null`. It
  can't be published (400). Its `version` and file names are fixed on the share, by
  the operations team, not from the admin. An operation that needs one of its
  invalid fields answers 400 naming the layer and the field, writes nothing, and the
  admin UI shows that reason:
  - **editing it** needs `attributes_filename`, `considerations_filename` and
    `raster_filename`. A missing or invalid `pixel_size` or `references` doesn't
    block it: the edit overwrites them, so the form is the way to repair them;
  - **uploading its raster** needs `version`, `pixel_size` and `raster_filename`,
    checked before the file is received. The job checks them again before
    converting and before activating: if a hand edit broke one meanwhile, the job
    fails with the code `invalid_fields` (not `unexpected`), which names the field,
    and the layer keeps its raster and version.
- **An entry whose `id` isn't an integer** (missing, `"3"`, a list, a boolean) can't
  be addressed by any admin route: it is left out of the admin listing and of the
  categories' layer counts, and logged. The other layers of the country keep working.
  **Creating a layer answers 400** while any such entry exists, naming its position
  in the index and its value, because the new layer's id could clash with it once it
  is repaired (`"3"` becoming `3`). Fix the entry in `index.json` first.

A country appears on the app's start page once it has at least one layer that
`GET /maps` offers: published, with an enabled and valid category, years that fit it,
index fields of valid types and values (including the coverage and dataset fields),
and its raster.

GFW and TMF were migrated as one copy per country. The copies are independent: when a
new GFW year comes out, each country's admin uploads it to their own copy, and
editing one country's metadata doesn't change the others.

### Deleting a layer

A country's admin can delete a layer it no longer needs, a test layer or an abandoned
one, once it is **hidden**. Each row of the layers list has a pencil icon, which opens
the layer editor, and a trash icon, which deletes the layer after a confirmation
(`ConfirmDeleteModal`): "Delete the layer GFW 2023?", saying that the layer, its
raster and its texts are deleted, that no new layer will use its id again, and that it
can't be undone. Only "Delete" calls the API. The trash icon is off while the layer is
published, and while its publish switch or another deletion is running. For a
published layer the trash says why in its tooltip, with the layer's alias ("Hide GFW
2023 to be able to delete it."), and that reason is also the button's accessible
description, so a screen reader announces it although a disabled button takes no
focus; its accessible name stays "Delete GFW 2023", and the row shows no text under
the icons. A trash that is off only because a switch or a deletion is running keeps
its "Delete …" tooltip. The layer editor has no delete.

`DELETE /admin/layers/{id}` deletes it and returns the country's layers, in the same
shape as `GET /admin/layers`. It refuses:

| Status | When |
|---|---|
| 409 | The layer is published: "Layer 4 is published: hide it before deleting it". |
| 409 | A raster is being uploaded for that layer, from the moment its body starts streaming until the job ends: "A raster is being uploaded for layer 4; wait for it to end". An upload for another layer doesn't block it. |
| 404 | The id is unknown, belongs to another country or is already deleted. |

What a deletion does:

- **The entry becomes a tombstone**, in place: `{"id": 4, "deleted": true}` replaces
  the whole entry. No route undoes it: to have the layer again, create a new one and
  upload its raster.
- **The id stays reserved forever.** Analyses, tiles, report images and reports refer
  to a layer by its country and id, so a new layer gets the highest id plus one,
  deleted ones included. The admin doesn't list reserved ids.
- **Its files are removed** from the country's folder, after the index is written:
  - every raster version of its stem, `<stem>-v<N>.tif` (see
    [What happens to an upload](#what-happens-to-an-upload)), not only the current
    one. When another layer of the country has the same stem (possible after the
    per-country migration), only the layer's own `raster_filename` goes;
  - its attributes and considerations files, in `es` and `en`;
  - never a file that another layer of the country names.

  A file the share refuses to remove (a tile being served can hold a raster open on
  SMB) stays behind, and the deletion still succeeds. The API logs an error naming the
  layer, the country and the files (`Layer 4 of CO was deleted, but these files are
  left on the share: layer-4-v2.tif`); nothing points at them, and the operations team
  removes them by hand. Every deletion logs `Admin deleted layer 4 in CO`.
- **Readers never see it.** `GET /maps`, `GET /countries`, `GET /admin/layers`, every
  lookup by id (analyses, tiles, report images and the admin routes), the categories'
  layer counts and `countries list` leave it out. Its category loses one layer, so a
  category whose last layer is deleted can be deleted in turn
  ([Deleting a category](#deleting-a-category)).
- **Writes keep it.** Every writer of `index.json` (creating, editing, publishing,
  activating a raster, `countries add`, the [coverage periods
  command](#filling-coverage-periods-from-the-years)) starts from the stored entries,
  tombstones included. The store refuses a write that would drop one, and the admin
  route answers 500 without writing anything: that is a bug in the writer, never user
  input. `countries add` treats an index holding only tombstones as data, not as an
  empty folder.

**What a tab opened before the deletion sees.** Nothing about it is stored on the
server, and downloaded reports and exports don't change. The tab keeps its results;
the layer's tiles and report images answer 404 (the PDF leaves out a missing image),
and a new analysis that names the layer answers 400 (`Unknown layers for CO: [4]`)
for the whole request, rather than a partial result that would hide the problem.
Reloading the page drops the layer.

**A reseed forgets the reservations**, as for fields and categories: the tombstones
live only on the share, and `tools/layers-ops/layers-ops.sh <env> seed` rebuilds it
from Git, which has none. A layer deleted by mistake, with its files, only comes back
from a share snapshot.

**Rolling back over a tombstone.** The release before layer deletion reads a tombstone
as a layer whose index fields are invalid (`invalid_fields`: it has no `pixel_size`).
It stays hidden from `GET /maps`; the admin lists it, but editing, publishing it and
uploading its raster answer 400; an analysis that names it gives each farm `null`; and
creating a layer still counts its id. Nothing answers 500, and the other layers keep
working.

## Countries

Countries are managed from the command line, in `apps/api` (in Azure, through
`tools/layers-ops/layers-ops.sh <env> countries`, see
[suggested_deployment.md](suggested_deployment.md#countries-and-admin-passkeys)):

```sh
uv run python -m app.modules.admin.countries list
uv run python -m app.modules.admin.countries add PE      # prints PE's admin passkey once
uv run python -m app.modules.admin.countries rotate PE   # new passkey; the old one stops working
uv run python -m app.modules.admin.countries disable PE  # hidden and admin locked out; data kept
uv run python -m app.modules.admin.countries enable PE
```

`--root <dir>` works on another root than `MAPS_ROOT`. The running API applies the
change on its next request: no restart. The exception is the first `add` on an empty
root: the admin routes are only registered at startup, so restart the API after it.
A new country starts with an empty folder and doesn't appear on the landing page
until its admin publishes a layer. Give each passkey only to that country's admin,
through a password manager.

## Raster requirements

Upload rasters already processed; the admin checks them but doesn't transform the
values. A raster must be:

- a GeoTIFF with **exactly one band** of **integer** values and a **coordinate
  reference system**;
- **binary**: only `0` (outside the layer), `1` (inside the layer) and, optionally, a
  nodata value. Every pixel is checked. Nodata cannot be `1`, because the analysis
  counts the `1` pixels as the layer. Paint `1` where the layer's subject is, whatever
  the category's polarity, and mind the gaps: nodata and the area the raster doesn't
  cover count as `0`, which hides findings under `avoid` and creates them under
  `required` (see [Categories](#categories)). The check doesn't catch either.
- have a pixel area consistent with the layer's `pixel_size` (within 5% at every
  latitude of the raster).
- no larger than `ADMIN_MAX_UPLOAD_MB` (500 MB by default);
- no more than **50,000,000,000 pixels** (width × height). That leaves room for a 10 m
  layer of a large country; the largest real layer, GFW, has about 6.7 billion
  (93,601 × 72,001). A larger raster is refused with `too_many_pixels`, which names its
  size and the maximum, before any pixel is read: crop it to the layer's area. The
  maximum is `RasterLimits.MAX_PIXELS` in `app/config/constants.py`.

If the file doesn't declare its nodata value, enter it in the upload form.

The upload is rejected with an explanation when a check fails. In a layer of a
temporal category (one with a baseline, like `deforestation`), when the other values
all look like years (1980–2100) the raster has the year of each change instead of a
binary mask, and the error (`loss_years`) says to binarize it first (see below). In
any other layer, or one whose category doesn't resolve, the same raster is rejected
as not binary (`not_binary`). An upload with no `1` pixels is accepted, with the
warning `no_positive_pixels`.

### What happens to an upload

1. The whole raster is scanned to confirm it is binary, and its pixel size is
   compared with the layer before and after conversion.
2. It is converted to a Cloud Optimized GeoTIFF: DEFLATE compression, 512×512
   tiles and overviews resampled with `nearest`. Bit-packed samples are stored as
   8-bit.
3. The converted raster is compared with the upload pixel by pixel. Any difference
   aborts the upload.
4. It is saved as `<stem>-v<version>.tif`, and the index points the layer at it.
   Only `raster_filename` and `version` change: the coverage period and dataset
   fields stay as they were (see [Managing layers in the admin](#managing-layers-in-the-admin)).
   `<stem>` is `layer-<id>` for layers created in the admin, and the original name
   for the seeded ones (e.g. `gfw`). A new layer's first raster is `v1`, because the
   layer is created at version 0.

The upload is only ever read as a GeoTIFF: every open of the staged file and of its
converted COG (validation, setting nodata, conversion and verification) names GDAL's
`GTiff` driver instead of letting GDAL pick a format, and the conversion reads from
that opened dataset.

Rasters are never overwritten: previous versions stay on the share until the layer
is deleted, which removes them all (see [Deleting a layer](#deleting-a-layer)). The
admin has no rollback button; to go back, point the layer's `raster_filename` in `index.json` at
the older file, or restore it from a share snapshot.

Only one upload is processed at a time. A large raster takes about a minute
(57601×69601 pixels: 51 s on the Azure API).

Cancelling (`DELETE /admin/jobs/{jobId}`) stops the job within one window while it
validates or verifies, or when the conversion returns, and the layer keeps its
raster. Once the new raster is being put in place, it is too late to cancel (409).

The overviews make low-zoom tiles fast. Tiles and report images read the coarsest
overview whose pixel is still no larger than an output pixel, so at low zoom (zoom 11
and below for a 30 m layer; a report image of a farm more than about 10 km across) they
draw a downsampled version of the raster. Analyses always read the full resolution.

## Preparing public layers

**Global Forest Watch (GFW)** and **Tropical Moist Forests (TMF)** publish the year
each pixel lost its forest, not a binary mask. They have to be turned into one
before uploading: loss years later than the baseline become `1`, everything else
`0`.

The scripts in `tools/update-gfw-tmf` do this with the Google Earth Engine API:

- They read `loss_year` (GFW) or `DeforestationYear` (TMF).
- They clip the countries of interest (currently Ecuador, Colombia and Costa Rica).
- They download large areas in sections, then merge and compress the result. Each
  section is retried up to 3 times; if one still fails, the job stops with an error naming
  it instead of merging an incomplete raster.

### Forest-masked GFW and TMF (GFC2020)

GFW and TMF measure tree-cover loss, while the EUDR counts the conversion of
**forest**. The same job has two more targets (`EXECUTE_FOR` = `GFW_GFC2020` or
`TMF_GFC2020`) that keep a loss pixel only where the JRC Global Forest Cover 2020 map
(GFC2020 V4, Earth Engine asset `JRC/GFC2020/V4`) was forest in 2020:

- **Same loss.** The loss dataset and the baseline are the ones of the `GFW` and
  `TMF` targets, so a masked raster differs from its sibling only by the mask.
- **Any part of the pixel is forest.** The 10 m forest map is brought to the loss
  dataset's native grid with the `max` reducer: a loss pixel stays when any part of it
  was forest in 2020. When the rule is wrong it keeps loss rather than dropping it, so
  it over-flags, never under-flags.
- **Same grid as the unmasked raster.** The output has the CRS, pixel size, origin
  and size of `gfw.tif` or `tmf.tif`, so each pixel lines up with one pixel of the
  layer it masks.
- **Checked before it is kept.** The job writes a provisional file and keeps it only
  if it is on that grid, binary, and each of its `1` pixels is also `1` in the
  unmasked raster. A failed check deletes it and names the check and the first
  offending pixel. A subset failure usually means the unmasked raster came from
  another loss version than the one configured: regenerate one of the two, don't
  relax the check.

**Monbo doesn't publish these rasters.** Generating and uploading them is up to each
country's admin, and the Git-tracked layers stay GFW and TMF. An admin who wants one
creates it as a **new** layer in the `deforestation` category (see
[Managing layers in the admin](#managing-layers-in-the-admin)), never by uploading it
over GFW or TMF, because a layer `id` and its results must keep meaning the same
dataset. Give it the coverage period of its loss dataset before the next release (left
empty, the release fills it from 1 January of the baseline year, a year too early: see
[Filling coverage periods from the years](#filling-coverage-periods-from-the-years)), a `dataset_version` that names
both datasets (e.g. `GFC-2023-v1.11, masked with JRC GFC2020 V4`), and considerations
that cite the JRC map: GFC2020 V4 is free to use with attribution.

Running these targets needs an Earth Engine project with access to `JRC/GFC2020/V4`.
The tool's tests stub Earth Engine and run only locally (`uv run pytest` in
`tools/update-gfw-tmf`), not in CI. The configuration keys, the citation and the
details are in [`tools/update-gfw-tmf/README.md`](../tools/update-gfw-tmf/README.md#forest-masked-targets).

## Seeding a new share

`uv run python -m app.modules.layers.seed --target <dir>` (in `apps/api`) turns the
Git-tracked layers into a layers root ready to upload: every raster goes through the
same checks and conversion as an admin upload and becomes `<stem>-v1.tif`, and every
layer is published at version 1. The result has the flat layout.

`uv run python -m app.modules.layers.migrate_countries --source <flat> --target <empty dir>`
then builds the per-country layout from it:

- each layer goes to every country it lists, so GFW and TMF get one copy per country;
- each country numbers its layers from 0, in the order of their original ids (today:
  GFW is 0 and TMF is 1 everywhere; then Ecuador's two layers are 2 and 3, IDEAM is
  2 in Colombia and MOCUPP is 2 in Costa Rica);
- `--mapping-out <file>` writes each country's old id → new id, for the parity check;
- rasters are copied whole, never clipped, because a farm can cross a border;
- each country gets a `categories.json` with the `deforestation` category, the one
  every migrated layer belongs to, so the Categories page shows it as stored;
- every country is registered with a new passkey, printed once.

The source is left untouched. In Azure, `tools/layers-ops/layers-ops.sh <env> seed` runs both
commands and uploads the result to the share (see
[suggested_deployment.md](suggested_deployment.md#creating-an-environment-from-nothing)).
