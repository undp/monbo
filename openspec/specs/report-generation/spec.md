# report-generation Specification

## Purpose
How the web builds the deforestation report PDF and the API draws its images: each image is fetched once per selection and shared by the preview and both downloads, each farm's satellite background costs one Google call, the images are JPEG, the PDF renders off the main thread with local fonts, and the complete report is ready before the download click. A large report (more than 1000 farm pages) is delivered as a ZIP with one PDF per farm, built farm by farm with its progress shown.
## Requirements
### Requirement: Report images are fetched once per selection

For a given selection of farms, maps and country whose report is not large, the web SHALL request each (farm, map) image from `POST /layer_analysis/generate-image` at most once. The preview, the complete-report download and the separated-reports download SHALL all use those images. For a large report, the images SHALL be fetched farm by farm while its ZIP is built, and released as each farm is done (see "A large report's ZIP is built farm by farm"); the one-farm preview SHALL fetch only that farm's images. Changing the selection SHALL fetch the images for the new selection. The web SHALL release the images it no longer uses, and every object URL created for them, both when the selection changes and when the report page unmounts.

#### Scenario: Download after preview

- **WHEN** the preview has finished loading for 10 farms × 2 maps, and the user downloads the complete report and then the separated reports
- **THEN** no further requests are made to `/generate-image`, and both files contain the same images as the preview

#### Scenario: Selection changes

- **WHEN** the user goes back, adds a map to the selection and returns to the preview
- **THEN** the images for the new selection are fetched, and the previous selection's images and object URLs are released

#### Scenario: Layer changed during download

- **WHEN** a selected layer received a new raster after the analysis, and the images are being fetched
- **THEN** the web invalidates the analysis as it does today (`MapLayerChangedError`), instead of producing a report that mixes rasters

#### Scenario: Large report holds no image set

- **WHEN** the preview of a large report has been shown
- **THEN** only the first farm's images have been fetched, and none of the other farms' images are held in memory

### Requirement: One satellite background per farm

When `/generate-image` is called with `include_satelital_background=true` for the same geometry and different maps, the API SHALL fetch the satellite image from Google Static Maps once and reuse it for every map. This SHALL hold even when the requests arrive concurrently. The cache SHALL be bounded in size, and an entry SHALL be reused only for the same center, zoom and output size.

#### Scenario: Same farm, three maps

- **WHEN** the web requests images for 1 farm × 3 maps with the satellite background
- **THEN** the API makes exactly 1 request to Google Static Maps

#### Scenario: Concurrent requests

- **WHEN** 3 requests for the same farm and different maps arrive at the same time, before any satellite image is cached
- **THEN** the API makes exactly 1 request to Google Static Maps, and all 3 responses include the background

#### Scenario: A report larger than the cache

- **WHEN** the web requests images for 300 farms × 3 maps with the satellite background, more farms than the cache holds
- **THEN** the API still makes one request to Google Static Maps per farm

#### Scenario: Failed fetch is not cached

- **WHEN** Google Static Maps fails for a farm
- **THEN** that request fails as it does today, and a later request for the same farm tries Google again

### Requirement: The satellite limit counts farms

The web SHALL decide whether to include the satellite background by comparing the number of distinct farms that have images against `MAX_REQUESTS_FOR_SATELLITE_BACKGROUND_AT_DEFORESTATION_IMAGE_GENERATION`, not the number of (farm, map) pairs. When the limit is unset, the background SHALL always be included. When the report is above the limit, its preview SHALL say so, with the limit, in the user's language.

#### Scenario: Under the limit by farms

- **WHEN** the limit is 100 and the report has 60 farms × 3 maps (180 images)
- **THEN** every image includes the satellite background

#### Scenario: Over the limit

- **WHEN** the limit is 100 and the report has 120 farms
- **THEN** every image uses the solid background, as today
- **AND** the preview shows "This report has more than 100 farms: the maps are generated without the satellite background image."

### Requirement: Report images are JPEG

`POST /layer_analysis/generate-image` SHALL respond with `Content-Type: image/jpeg` and a 640×420 JPEG image, the aspect ratio of the map box on the report's farm page. The polygon or point outline and the deforestation pixels SHALL remain distinguishable from the background in the image.

#### Scenario: Content type

- **WHEN** a valid request is made to `/generate-image`
- **THEN** the response is 200 with `Content-Type: image/jpeg`, and the body decodes as a 640×420 JPEG

#### Scenario: Version check unchanged

- **WHEN** the request's `version` is older than the layer's
- **THEN** the response is still 409, and no image is generated

### Requirement: Report images use the raster currently on disk

The API MAY keep rasters open between requests, but an image SHALL always be drawn from the file currently at the layer's raster path. When that file is replaced while the API runs (for example, when the layers share is seeded again), the next image SHALL be drawn from the new file, as `/layer_analysis/analyze` does.

#### Scenario: Raster replaced at the same path

- **WHEN** an image was generated for a layer, and then the file at its raster path is replaced with a different raster
- **THEN** the next image for that layer is drawn from the new raster

### Requirement: Image generation does not block the API

While images are being generated, the API SHALL keep serving other requests: CPU-bound image work (overlay drawing, compositing, encoding) and raster I/O SHALL run outside the event loop.

#### Scenario: Liveness during a report

- **WHEN** a report with 200 images is being generated
- **THEN** `GET /health/live` keeps responding without waiting for the image requests to finish

### Requirement: Rendering the PDF does not freeze the page

The web SHALL render the report PDF (the preview, the complete download and each separated report) off the main thread. While a PDF renders, the page SHALL stay responsive: the progress indicator animates and the navigation works.

#### Scenario: Large report

- **WHEN** the user opens the preview of a report with 100 farms × 3 maps
- **THEN** the loading indicator keeps animating, and the user can navigate back while the PDF is rendering

#### Scenario: Same content

- **WHEN** a report is downloaded
- **THEN** it has the same pages, texts (in the selected language), numbers and links as a report rendered on the main thread

### Requirement: The complete report is ready before the download click

For a report that is not large, once a requested preview has rendered, the web SHALL render the
complete report (with links) in the background, without delaying the preview. "Download" SHALL
save that blob without rendering again when it is for the current choice. If the user clicks
before the background render finishes, the download SHALL wait for that render instead of
starting another. A download of a choice that has no pre-rendered report, such as one changed
after the preview, SHALL render the complete report of the current choice then, and SHALL never
save a blob of another choice. A large report SHALL NOT be pre-rendered.

#### Scenario: Instant download

- **WHEN** the preview of the reference report has been ready for a few seconds and the user
  downloads the complete report
- **THEN** the file is saved without a new render, and it contains the document links that the
  preview hides

#### Scenario: Click before the pre-render finishes

- **WHEN** the user clicks "Download" while the background render is still running
- **THEN** the download completes when that render finishes, and only one render with links was
  made

#### Scenario: Choice changed after the preview

- **WHEN** the user changes the choice after the preview and downloads the complete report
- **THEN** the downloaded report matches the current choice, never the previewed one

#### Scenario: Large report

- **WHEN** the preview of a large report has been shown
- **THEN** no complete report is rendered in the background

### Requirement: A failed preview can be retried

When the preview can't be generated (the images can't be fetched, or the render fails), the web SHALL stop the loading indicator and show an error in the user's language with a way to retry. Retrying SHALL fetch or render again for the same selection. A layer that changed after the analysis SHALL still invalidate the analysis instead (`MapLayerChangedError`).

#### Scenario: Preview fails

- **WHEN** fetching the report's images fails
- **THEN** the preview shows an error with a "Retry" button instead of a spinner that never ends

#### Scenario: Retry

- **WHEN** the user clicks "Retry" and the API answers this time
- **THEN** the preview is generated for the same selection

### Requirement: No third-party requests to render the PDF

Rendering the PDF SHALL NOT request resources from third-party hosts. The fonts and images embedded in the report SHALL be served by the web itself.

#### Scenario: Fonts are local

- **WHEN** a report is generated
- **THEN** no request is made to `fonts.gstatic.com` or any other third-party host, and the PDF uses Roboto

### Requirement: The report renders every text style it uses

The report SHALL have a font face for every weight and style its texts use, including the italic and bold italic of the layers' considerations (markdown `_italic_` and `**_bold italic_**`).

#### Scenario: Considerations with italics

- **WHEN** the report includes a layer whose considerations contain `_italic_` text (like Colombia's IDEAM)
- **THEN** the PDF is generated, and that text is set in Roboto Italic

#### Scenario: Bold italic

- **WHEN** a layer's considerations contain `**_bold italic_**` text
- **THEN** the PDF is generated, and that text is set in Roboto Bold Italic

### Requirement: The farm is drawn above the deforestation

In each report image, the API SHALL draw the farm (its polygon or point, fill and outline) above the deforestation pixels, which SHALL be drawn above the satellite image or the solid background. Where deforestation crosses the farm's edge, the outline SHALL remain visible. A farm's holes SHALL be drawn as empty areas with the same outline as the exterior, and every part of the farm SHALL be drawn.

#### Scenario: Loss crossing the farm's edge

- **WHEN** an image is generated for a polygon whose edge crosses deforestation pixels
- **THEN** the pixels on the polygon's outline have the outline's yellow, not the deforestation's red

#### Scenario: Point farm

- **WHEN** an image is generated for a point farm over deforestation pixels
- **THEN** the point's circle outline is visible over the red

#### Scenario: Farm with a hole

- **WHEN** an image is generated for a farm with a hole
- **THEN** the hole's outline is drawn in the outline's yellow, and the hole is not filled

### Requirement: The whole farm is visible in the report

Each report image SHALL contain the whole farm with its padding, whatever the farm's shape, and the report PDF SHALL show the whole image without cropping it. A farm with several parts SHALL get one image that contains all of its parts, even when they are far apart and look small in it.

#### Scenario: Tall, narrow farm

- **WHEN** an image is generated for a polygon whose north–south extent is several times its east–west extent
- **THEN** every vertex of the polygon falls inside the image, at least the padding away from the top and bottom edges

#### Scenario: Wide farm

- **WHEN** an image is generated for a polygon whose east–west extent is several times its north–south extent
- **THEN** every vertex of the polygon falls inside the image, at least the padding away from the left and right edges

#### Scenario: Image in the PDF

- **WHEN** the report is rendered with a farm's image
- **THEN** the map box on the farm page has the image's aspect ratio, and the image is shown entirely (not cropped)

#### Scenario: Farm with two parts far apart

- **WHEN** an image is generated for a farm whose two parts are 5 km apart
- **THEN** one image is generated, and every vertex of both parts falls inside it, at least the padding away from its edges

### Requirement: Large reports are a ZIP with one PDF per farm

A report SHALL be large when its farm pages exceed 1000. Its farm pages are the pages the complete PDF has about its farms: one sheet per selected farm, also when none of its results could be computed, plus one map page per selected (farm, layer) pair that has a result. A large report SHALL be downloadable only as a ZIP with one PDF per farm: the web SHALL NOT offer the single complete PDF for it, and SHALL say why. A report of 1000 farm pages or fewer SHALL keep offering both downloads.

#### Scenario: Large report download

- **WHEN** the user generates the report for 1000 farms × 4 layers (about 5000 farm pages)
- **THEN** the only download offered is the ZIP with one PDF per farm, and the page explains that large reports are delivered that way

#### Scenario: Small report download

- **WHEN** the user generates the report for 200 farms × 4 layers (1000 farm pages: 200 sheets and 800 maps)
- **THEN** both the complete PDF and the ZIP are offered

#### Scenario: Pages count only farms with a result

- **WHEN** 300 farms × 4 layers are selected, and 60 of those (farm, layer) pairs have no result
- **THEN** the report has 1440 farm pages (300 sheets and 1140 maps), and it is large

#### Scenario: Farms without results still have their sheet

- **WHEN** 2600 farms × 1 layer are selected and only 1000 of them have a result
- **THEN** the report has 3600 farm pages (2600 sheets and 1000 maps), and it is large

### Requirement: A large report's preview shows one farm

For a large report, the requested preview SHALL show only the first selected farm's PDF, exactly as
it appears in the ZIP but without links. It SHALL come with a notice saying that the download is a
ZIP with one PDF per farm, and how many PDFs it holds. The web SHALL NOT render a complete PDF of a
large report, neither for the preview nor ahead of the download.

#### Scenario: Preview of a large report

- **WHEN** the user generates the preview of a report with 1000 farms × 5 layers
- **THEN** the preview shows the first farm's PDF within the time of one farm's render, together
  with the notice "1000 PDFs, one per farm"

#### Scenario: No complete render

- **WHEN** the preview of a large report is shown
- **THEN** no request is made to the worker for a complete PDF of the selection

### Requirement: A large report's ZIP is built farm by farm

The web SHALL build a large report's ZIP one farm at a time: fetch that farm's images, render its PDF off the main thread, add it to the ZIP, and release that farm's images and object URLs before moving on. Once every farm is in, it SHALL add the summary file (see `category-report`, "The ZIP of one PDF per polygon carries the summary"), from a summary the page computes once and sends with the job's start; a cancelled job SHALL NOT render it. It MAY fetch the images of a bounded number of upcoming farms ahead, but the images held in memory SHALL NOT grow with the number of farms. While the ZIP is built, the page SHALL show progress as farms done out of the total, and SHALL stay responsive. Leaving the page or changing the selection SHALL cancel the job. A transient failure of one image request SHALL be retried before the job fails. A layer that changed after the analysis SHALL still invalidate the analysis (`MapLayerChangedError`).

#### Scenario: 1000 farms × 5 layers

- **WHEN** the user downloads the ZIP of a report with 1000 farms × 5 layers
- **THEN** the ZIP is saved with 1000 farm PDFs and `00-resumen.pdf`, the tab doesn't crash, and the progress went from 0 to 1000

#### Scenario: Progress

- **WHEN** the ZIP of a large report is being built
- **THEN** a card centered on the page shows the percentage and "N of M farms", with N increasing as each farm's PDF is added, and a "Cancel" button
- **AND** the user can still scroll and navigate

#### Scenario: Leaving cancels

- **WHEN** the user leaves the report page while the ZIP is being built
- **THEN** no more image requests are made for that job, and the worker stops

#### Scenario: Transient image failure

- **WHEN** one `/generate-image` request fails once with a network error or a 5xx response during the job
- **THEN** that request is retried, and the ZIP completes

### Requirement: Selecting farms for the report stays responsive

With 1000 farms in the report page's polygon list, ticking or unticking one farm, or all of them
with "Seleccionar todos", SHALL update the list and its category icons without blocking the main
thread for more than 100 ms. The list SHALL render only the rows in view (virtualized) inside a
box of bounded height that scrolls on its own. Typing in its search box SHALL stay as responsive as
today.

#### Scenario: Check one farm among 1000

- **WHEN** 1000 farms are listed and the user unticks one
- **THEN** the checkbox updates, and no main-thread task longer than 100 ms is recorded

#### Scenario: Only the rows in view

- **WHEN** 1000 farms are listed
- **THEN** fewer than 100 polygon rows are in the document, and scrolling the list shows the
  others

### Requirement: Report images draw loss pixels where they are

In each report image, the API SHALL paint the deforestation from the value of the source pixel under each image pixel's centre, resampled once, from the raster (or one of its overviews) onto the image's own grid in EPSG:3857, the satellite image's grid. A loss pixel's edges SHALL be drawn where the raster puts them, within one image pixel.

#### Scenario: A farm's image

- **WHEN** the image of a farm is generated over a raster in EPSG:4326 or in a UTM CRS
- **THEN** every image pixel shows the value of the source pixel under its centre

#### Scenario: Outside the raster

- **WHEN** the image's bounds don't overlap the raster
- **THEN** the API answers 404, as before

### Requirement: The report is one page with its choices and its preview

`/report-generation` SHALL show "Etapa 3 de 3", a page head, a sidebar, a preview panel and a
footer:
- **"Polígonos":**
  - a search by ID or producer;
  - "Seleccionar todos";
  - one row per polygon of the analysis, with a checkbox, its ID and its producer.
- **"Capas del reporte":** the analysis's layers, grouped by category, in one column, each with
  a checkbox.
- **The preview panel:** the PDF, or the state that stands in for it. Its bottom edge SHALL NOT be
  hidden behind the footer.
- **The footer, "Acciones del reporte":** the flow's step footer, fixed at the bottom of the
  viewport, with how many polygons and layers are ticked and, when a button is off, why, at its
  left; "Actualizar vista previa" and "Descargar reporte" at its right. "Descargar reporte" SHALL
  always be the filled button, in the rightmost place, whatever the state of the preview, and
  "Actualizar vista previa" SHALL always be the outlined one beside it. A large report's ZIP
  progress SHALL show over the page as before.

On a narrow screen the sidebar SHALL come before the preview panel, and the footer SHALL put
the counts and the reason above its two buttons. Only the layers of the current analysis SHALL be offered: a
layer that wasn't analysed has no results to report.

"Seleccionar todos" SHALL act on the polygons the search lists: with no search, all of them. It
SHALL show as ticked when every listed polygon is ticked, as indeterminate when only some are,
and as unticked when none is.

#### Scenario: The page's parts

- **WHEN** the user opens `/report-generation` with analysis results
- **THEN** the page shows "Etapa 3 de 3", the "Polígonos" and "Capas del reporte" sections, the
  preview panel, and a footer with "Actualizar vista previa" and "Descargar reporte"

#### Scenario: The actions stay in view

- **WHEN** the report lists 500 polygons and the user scrolls the page to the middle of the list
- **THEN** "Actualizar vista previa" and "Descargar reporte" are still on screen, in the footer

#### Scenario: Why the preview is off

- **WHEN** the user unticks every polygon
- **THEN** the footer says "Elige al menos un polígono." at its left, and "Actualizar vista
  previa" and "Descargar reporte" are off

#### Scenario: Select all within a search

- **WHEN** every polygon is ticked, the user searches "P-01" and unticks "Seleccionar todos"
- **THEN** only the polygons the search lists are unticked, and the others stay ticked

#### Scenario: Only analysed layers

- **WHEN** the analysis ran with two of the country's five layers
- **THEN** "Capas del reporte" lists those two layers only

#### Scenario: Download is the filled action once the preview is shown

- **WHEN** the preview of the current choice is shown
- **THEN** "Descargar reporte" is the filled button and "Actualizar vista previa" is outlined and
  off, with "La vista previa está al día." at the footer's left

#### Scenario: Download is always the filled action

- **WHEN** the preview of the current choice is rendering, is shown, or is stale
- **THEN** "Descargar reporte" is the filled button at the right, on, and "Actualizar vista
  previa" is the outlined one: off while the current choice renders, off with "La vista previa
  está al día." at the footer's left once it is shown, and on when it is stale

### Requirement: The report starts with every polygon and every layer

The first time the report page opens for an analysis, it SHALL tick every polygon of the analysis
and every analysed layer. After that, the user's choice SHALL be kept when the user leaves and
comes back, including an empty one. A new analysis, an invalidated analysis, new farms or starting
over SHALL drop the choice, and the page SHALL set the defaults again on its next visit.

#### Scenario: First visit

- **WHEN** the analysis covered 12 polygons and 3 layers, and the user opens the report page for
  the first time
- **THEN** the 12 polygons and the 3 layers are ticked, and "Seleccionar todos" is ticked

#### Scenario: Back to the report

- **WHEN** the user unticked 2 polygons, went to the stage 2 results and came back to the report
- **THEN** those 2 polygons are still unticked

#### Scenario: A new analysis

- **WHEN** the user chose some polygons for the report, then ran the analysis again and opened the
  report
- **THEN** every polygon and every layer of the new analysis are ticked

### Requirement: Polygon rows summarise their results by category

Each polygon row SHALL show one icon per category that has a ticked report layer. The icon SHALL
take the colour of the category's result for that polygon among its ticked layers (see
`result-classification`, "A farm's class in a category"):
- flagged when any layer is flagged;
- ok when none is flagged and any layer is ok;
- no data otherwise.

The icon's tooltip SHALL show the category's name as its heading and then one row per ticked layer
of the category, in two columns: the layer's short label and its finding, written as on the stage
2 results table: the percentage (for a `required` category the share inside the layer, "82% dentro"),
the ok label, or "Sin dato". For example, three rows "GFW |
3,42 %", "TMF | 1,18 %" and "IDEAM | Libre de deforestación". The classes SHALL come from the
category's rule (`classifyResult`), and the icon SHALL have an accessible name with the category,
its result and each layer's finding.

#### Scenario: One layer flagged

- **WHEN** a polygon is flagged on GFW and ok on TMF, both deforestation layers ticked
- **THEN** its deforestation icon has the flagged colour, and its tooltip has a row "GFW" with
  GFW's percentage and a row "TMF" with TMF's ok label

#### Scenario: A layer without a result

- **WHEN** a polygon is ok on GFW and has no result on TMF
- **THEN** its deforestation icon has the ok colour, and the tooltip's TMF row says "Sin dato"

#### Scenario: No layer with a result

- **WHEN** a polygon has no result on GFW nor on TMF
- **THEN** its deforestation icon has the no-data colour

#### Scenario: A layer that marks what is allowed

- **WHEN** a polygon has 82% of its area inside a `required` layer with a threshold of 5
- **THEN** that category's icon has the flagged colour, and its tooltip's row for the layer says
  "82% dentro"

#### Scenario: An unticked layer

- **WHEN** the user unticks the only flagged layer of a category
- **THEN** the icon is recomputed without it, and its tooltip has no row for that layer

### Requirement: A changed choice leaves the preview stale

After a preview was shown, a change to the ticked polygons or layers SHALL NOT render it again on
its own. The panel SHALL keep the shown PDF with a notice that it doesn't match the current choice,
and an "Actualizar vista previa" button that renders the preview of the current choice, as the
footer's "Actualizar vista previa" does. Both SHALL be off while no polygon or no layer is ticked,
with the notice saying which is missing, and pressing either SHALL send the `report_requested`
usage event. Going back to the
choice of the shown preview SHALL remove the notice.

#### Scenario: A layer unticked after the preview

- **WHEN** the preview is shown and the user unticks a layer
- **THEN** the earlier PDF stays with the stale notice, and no new render starts

#### Scenario: Update the preview

- **WHEN** the preview is stale and the user presses "Actualizar vista previa"
- **THEN** the preview of the current choice is rendered, and the notice goes away

#### Scenario: Nothing ticked after the preview

- **WHEN** the preview is shown and the user unticks every polygon, or every layer
- **THEN** the notice's "Actualizar vista previa" is off, and the notice says that at least one
  polygon, or one layer, is needed

#### Scenario: Back to the previewed choice

- **WHEN** the user unticks a polygon after the preview and ticks it again
- **THEN** the notice goes away, and nothing renders again

### Requirement: The download asks for the format

"Descargar reporte" SHALL be on whenever at least one polygon and one layer are ticked, with or
without a preview, and with a stale one, except while a large report's ZIP is being built: it SHALL
be off until that job ends or is cancelled. It SHALL always download the current choice. It SHALL
open a modal titled "Formato" with one list of radio cards, one per file the user can download, and
no other question. The list depends on the report:

- **several polygons, not large:** "Un PDF con todo" (one file with every polygon), "Un PDF por
  polígono" (a `.zip`) and "GeoJSON". The PDF card chosen the last time SHALL be chosen each time
  the modal opens, "Un PDF con todo" the first time;
- **one polygon:** "Un PDF", which names that polygon, and "GeoJSON", with "Un PDF" chosen each time
  the modal opens;
- **a large report:** "Un PDF por polígono", with the reason it is the only PDF (see "Large reports
  are a ZIP with one PDF per farm"), and "GeoJSON", with the first one chosen each time the modal
  opens.

The modal SHALL have the action "Descargar", which downloads the chosen card: the PDF (for a large
report, it closes the modal and builds the ZIP farm by farm, with its progress), or the GeoJSON of
the ticked polygons, each with the finding and the result of every ticked layer, as the stage 2
GeoJSON export writes them; after the GeoJSON the modal closes. The cards SHALL be a single radio
group operable with the keyboard, with one Tab stop. On a touch screen, beside "Descargar", the modal SHALL also offer "Compartir" under the conditions of "A touch screen can share the report's PDF"; elsewhere "Descargar" SHALL be its only action.

#### Scenario: Several polygons

- **WHEN** 8 polygons are ticked and the user presses "Descargar reporte"
- **THEN** the "Formato" modal offers exactly "Un PDF con todo" (chosen), "Un PDF por polígono" and
  "GeoJSON", and one "Descargar" button

#### Scenario: GeoJSON

- **WHEN** the user chooses "GeoJSON" in the modal and presses "Descargar"
- **THEN** the GeoJSON is saved and the modal closes, without rendering a PDF

#### Scenario: One polygon

- **WHEN** only one polygon is ticked and the user presses "Descargar reporte"
- **THEN** the modal offers exactly "Un PDF" (chosen), which names that polygon, and "GeoJSON"

#### Scenario: A large report

- **WHEN** the ticked polygons and layers make a large report and the user presses "Descargar reporte"
- **THEN** the modal offers exactly "Un PDF por polígono" (chosen), which says why it is the only
  PDF, and "GeoJSON", and "Descargar" closes the modal and starts the ZIP with its progress

#### Scenario: Download without a preview

- **WHEN** the user presses "Descargar reporte" before the preview has rendered and downloads "Un PDF con todo"
- **THEN** the complete report of the current choice is rendered and saved

#### Scenario: Download with a stale preview

- **WHEN** the preview shows 5 polygons, the user unticks one and downloads the PDF
- **THEN** the downloaded PDF has 4 polygons

#### Scenario: GeoJSON of the choice

- **WHEN** 3 polygons and 1 layer are ticked, the user chooses "GeoJSON" and presses "Descargar"
- **THEN** a GeoJSON with those 3 polygons and that layer's finding and result is saved

#### Scenario: Keyboard

- **WHEN** the focus is on "Un PDF por polígono" and the user presses the down arrow
- **THEN** "GeoJSON" is chosen and focused

#### Scenario: Only "Descargar" on a computer

- **WHEN** 8 polygons are ticked on a screen with a mouse and the user opens the "Formato" modal
- **THEN** its only action is "Descargar"

### Requirement: The report's layer texts follow the UI language

The layers of the report's choice SHALL carry the texts of the current UI language: when the
analysed layers are refreshed for a new language, the report's chosen layers SHALL be replaced by
the refreshed layers with the same id, keeping the user's choice. A preview or a complete report
SHALL be reused only for the same layer texts: a PDF rendered with other texts SHALL NOT be
downloaded. A change of texts alone SHALL NOT fetch the report's images again.

#### Scenario: PDF after a language change

- **WHEN** the report's layers were chosen in Spanish, the user switches to English and downloads
  the report
- **THEN** the layer names, attributes and considerations in the PDF are the English texts, and no
  Spanish layer text appears

#### Scenario: Texts arrive after the preview was asked for

- **WHEN** the user asks for the preview right after switching the language, before the layer list
  of the new language arrived, and the list then arrives
- **THEN** the shown preview is marked as not matching the current choice, the download renders
  with the new texts, and no image is fetched again

### Requirement: Report downloads are named for Monbo

The complete report SHALL be saved as `monbo-report.pdf`. The separated reports and a large
report's ZIP SHALL be saved as `monbo-reports.zip`. The names SHALL be the same in every UI
language, and SHALL NOT name a single layer category.

#### Scenario: Complete report

- **WHEN** the user downloads "Un PDF con todo"
- **THEN** the file is saved as `monbo-report.pdf`

#### Scenario: Separated reports

- **WHEN** the user downloads "Un PDF por polígono"
- **THEN** the file is saved as `monbo-reports.zip`

#### Scenario: Large report

- **WHEN** the user downloads a large report's ZIP built farm by farm
- **THEN** the file is saved as `monbo-reports.zip`

#### Scenario: English UI

- **WHEN** the UI is in English and the user downloads the complete report
- **THEN** the file is saved as `monbo-report.pdf`

### Requirement: The farm sheet says when a point's area was assumed

On a farm's sheet of the report, "Superficie total (ha)" SHALL show the area the analysis used. When the farm is a point whose `polygon.areaEstimated` is true, the sheet SHALL add, below that value, "Área supuesta: 4 ha, no declarada" in Spanish and "Assumed area: 4 ha, not declared" in English, with the number taken from the farm's area. A point with a declared area, and a polygon farm, SHALL NOT show that line.

#### Scenario: Point without a declared area

- **WHEN** the report includes a point farm with `area` 40,000 m² and `areaEstimated` true, in Spanish
- **THEN** its sheet shows "4,00" under "Superficie total (ha)" and the line "Área supuesta: 4 ha, no declarada"

#### Scenario: Point with a declared area

- **WHEN** the report includes a point farm of 2.5 ha with `areaEstimated` false
- **THEN** its sheet shows "2,50" and no assumed-area line

#### Scenario: In English

- **WHEN** the same assumed point is in an English report
- **THEN** the line reads "Assumed area: 4 ha, not declared"

### Requirement: A point's image draws the circle that was analysed

`POST /layer_analysis/generate-image` SHALL accept `pointRadiusMeters`, a number of meters greater than 0 and at most 10,000. When the feature is a point, it SHALL draw the point as the circle of that radius, and SHALL answer 400 when `pointRadiusMeters` is missing. A value out of range SHALL be rejected with 422. For a polygon, `pointRadiusMeters` SHALL be ignored. The web SHALL send, for every image of a point farm, the farm's `polygon.details.radius`: the same radius the analysis measured.

#### Scenario: A point without a declared area

- **WHEN** the report asks for the image of a point farm analysed as 4 ha
- **THEN** the request carries `pointRadiusMeters` 112.84, and the image draws a circle of 112.84 m around the point

#### Scenario: A point without a radius

- **WHEN** `generate-image` receives a point feature without `pointRadiusMeters`
- **THEN** it answers 400 and generates no image

#### Scenario: A polygon

- **WHEN** `generate-image` receives a polygon feature, with or without `pointRadiusMeters`
- **THEN** it draws the polygon as today

### Requirement: A report belongs to one analysis run

Every PDF the report page renders (the preview, the complete report, each PDF of the separated
reports and of a large report's ZIP) SHALL be rendered for the analysis run of the results it
shows, and SHALL receive that run's ID and instant. Two PDFs rendered from the same run SHALL carry
the same ID, whatever farms or layers they include. A PDF rendered for one run SHALL NOT be reused
after a new analysis. The report ZIPs SHALL carry the run's ID in their ZIP comment; their file
names SHALL stay as "Report downloads are named for Monbo" states.

#### Scenario: Preview and download of the same run

- **WHEN** the user renders the preview, then downloads the complete report and the separated
  reports of the same analysis
- **THEN** every render request carries the same run ID

#### Scenario: A new analysis

- **WHEN** the user downloads the report, runs a new analysis on the same farms and layers, and
  downloads the report again
- **THEN** the second report is rendered again, with the new run's ID

#### Scenario: ZIP comment

- **WHEN** the user downloads the separated reports, or a large report's ZIP
- **THEN** the ZIP is still saved as `monbo-reports.zip`, and its comment holds the run's ID

### Requirement: Every page of the report names its analysis

Every page of every PDF of the report (the complete report, each PDF of the separated reports and
of a large report's ZIP, and the preview) SHALL show the analysis ID. The cover SHALL show it at the
top left of its navy block, as the line above the title ("ID DE ANÁLISIS <ID>" / "ANALYSIS ID
<ID>"), not over the photo. Every other page SHALL show it in its footer, under "Página X de Y" /
"Page X of Y", as "ID de análisis: <ID>" / "Analysis ID: <ID>" on one line; the footer SHALL show
nothing else (no "Análisis realizado por" and no logo).

#### Scenario: Complete report

- **WHEN** the user downloads the complete report of an analysis with ID `3f0c…`
- **THEN** the cover reads "ID DE ANÁLISIS 3f0c…" and every other page's footer reads "Página X de Y" and "ID de análisis: 3f0c…", and nothing else

#### Scenario: The cover's ID on the navy block

- **WHEN** the user opens the cover of any report
- **THEN** the ID line is below the photo, on the navy block, and above the title "Reporte de análisis territorial"

#### Scenario: Two PDFs of the same analysis

- **WHEN** the user downloads the complete report and then the separated reports of the same
  analysis
- **THEN** every page of both carries the same analysis ID

### Requirement: The PDF's properties name its analysis

Every PDF of the report SHALL set its document properties: the title "Reporte de análisis
territorial" / "Territorial analysis report", followed by " — " and the name of the report type the
farms were parsed with when it is known (see `category-report`, "The cover shows no results"), a subject with the analysis ID ("ID de análisis:
<ID>" / "Analysis ID: <ID>"), the analysis ID as keywords, and "Monbo <version>" as creator, with
the version that `GET /config` reported.

#### Scenario: Properties of the complete report

- **WHEN** the user opens the properties of `monbo-report.pdf` of an analysis with ID `3f0c…`
  generated with Monbo 2.1.0
- **THEN** its subject reads "ID de análisis: 3f0c…", its keywords hold `3f0c…`, and its creator
  is "Monbo 2.1.0"

#### Scenario: Title with the report type

- **WHEN** the farms were parsed with `organico` and the user opens the properties of the Spanish `monbo-report.pdf`
- **THEN** its title reads "Reporte de análisis territorial — Orgánico", and so does the title of a large report's summary PDF

### Requirement: The report labels each layer with its coverage period

The report SHALL label every layer with its coverage period, as the territorial-analysis requirement
"Every layer is labelled with its coverage period" defines it: under the layer's name in each farm
sheet's results, in the period column of the methodology's layers table, and in a "Período de
cobertura" row of the layer's scope page. It SHALL NOT print a layer's `baseline` and
`comparedAgainst` years as its period. Each layer SHALL be named with its labels as the
territorial-analysis requirement "A layer's short name carries its coverage years" defines them
("Global Forest Watch (GFW 2021–2023)"), so the years in a layer's name and in its period are the
same. A layer without a coverage period (no years and no coverage dates) SHALL have no period line
in the farm sheet, "—" in the layers table and no "Período de cobertura" row in its scope page,
never "N/D".

#### Scenario: GFW and TMF in Colombia

- **WHEN** a report is built for a farm in CO with GFW and TMF, both with `periodStart`
  "2021-01-01" and `periodEnd` "2023-12-31"
- **THEN** the farm sheet, the layers table and both scope pages label them "2021–2023", the farm
  sheet reads "Global Forest Watch (GFW 2021–2023)" above "2021–2023", and "2020" appears in no
  layer label or period of the report

#### Scenario: A layer without coverage dates

- **WHEN** the report includes IDEAM with `baseline` 2020, `comparedAgainst` 2023 and no coverage
  dates
- **THEN** its farm-sheet row reads "Período de cobertura: no informado por la fuente", its cell in
  the layers table and its scope-page row read "No informado por la fuente"

#### Scenario: English report

- **WHEN** the same report is built in English
- **THEN** the unknown period reads "Coverage period: not reported by the source"

#### Scenario: A layer of a non-temporal category

- **WHEN** the report includes Colombia's agricultural frontier layer, which has no years and no
  coverage dates
- **THEN** its farm-sheet row has no period line, its period cell in the layers table reads "—",
  its scope page has no "Período de cobertura" row, and "N/D" and "2026" appear nowhere for it

### Requirement: The farm sheet shows the farm's country alert

An analysis SHALL record the country alerts that its validation returned for the farms it analysed. On a farm's sheet of the report, "País / Región" SHALL add, below its value, the farm's alert followed by the approximate-border caveat: "Fuera del país declarado (detectado: PE). Límite aproximado (Natural Earth 1:50m).", "Fuera del país declarado (ningún país). Límite aproximado (Natural Earth 1:50m)." or "Cruza la frontera (CO, EC). Límite aproximado (Natural Earth 1:50m).", and in English "Outside the declared country (detected: PE). Approximate border (Natural Earth 1:50m)." and its counterparts. A farm without an alert SHALL show no such line. The full report, the per-farm reports and the large report's preview SHALL show the same alerts.

#### Scenario: A farm outside its declared country

- **WHEN** the analysis's validation had an `outside_declared_country` alert with `detectedCountry` `PE` for F09, in Spanish
- **THEN** F09's sheet shows, under "País / Región", "Fuera del país declarado (detectado: PE). Límite aproximado (Natural Earth 1:50m)."

#### Scenario: A farm across a border

- **WHEN** the analysis's validation had a `crosses_border` alert for F08 declared `CO` with `otherCountries` `["EC"]`, in English
- **THEN** F08's sheet shows "Crosses the border (CO, EC). Approximate border (Natural Earth 1:50m)."

#### Scenario: A farm without an alert

- **WHEN** a farm had no country alert
- **THEN** its sheet shows only its country and region

#### Scenario: A direct entry

- **WHEN** farms are analysed without stage 1 and the validation made for the analysis returns an alert for one of them
- **THEN** that farm's sheet shows the alert

#### Scenario: Per-farm reports

- **WHEN** the report is downloaded as one PDF per farm
- **THEN** each farm's PDF shows the same alert as its sheet in the full report

### Requirement: The report does not list the farms left out of the analysis

The report SHALL NOT have a section listing the farms the analysis left out. A farm the analysis left out SHALL have no farm sheet and no
map page, in the single PDF and in every PDF of the separated reports and of a large report's ZIP.

#### Scenario: A self-intersecting farm

- **WHEN** 10 farms were uploaded, F10 crosses itself and the analysis left it out
- **THEN** no page of the report mentions F10

#### Scenario: A large report's ZIP

- **WHEN** a large report is downloaded as a ZIP and the analysis left F10 out
- **THEN** no PDF of the ZIP mentions F10

### Requirement: Every PDF of a report uses the country's upload fields

Every PDF of a report SHALL be rendered with the selected country's upload fields from the flow state: the preview, the complete report, a large report's one-farm preview, and each PDF of the per-farm ZIP. While the fields are not loaded, the report SHALL stay available and SHALL be rendered as before per-country fields. A complete report pre-rendered for other fields SHALL NOT be downloaded: a change of fields SHALL render it again. The fields SHALL NOT change which layer images are fetched.

#### Scenario: ZIP of separated reports

- **WHEN** CO has a custom field in the report and the user downloads the per-farm ZIP
- **THEN** each PDF of the ZIP shows that field on its farm's sheet, as the complete report does

#### Scenario: Fields arrive after the pre-render

- **WHEN** the complete report was pre-rendered and the selected country's fields then change
- **THEN** the download renders the report again with the new fields, and the layer images are not fetched again

### Requirement: The report shows only what is known about a layer

A layer's scope page SHALL list, in this order, its coverage, source, resolution, coverage period,
update frequency, dataset version and dataset release date, then its references and its
considerations. The resolution SHALL be the admin's `resolution` text whole, or, only when it is
empty, the one built from `pixelSize` ("30 × 30 m", with the report language's decimal
separator). A coverage, source, update frequency or coverage period that is
unknown or blank SHALL be left out, with its label, instead of printing "N/D"; the references and
the considerations SHALL be left out, with their titles, when there are none. The dataset version
and release date SHALL keep reading "No informada por la fuente" when unknown, a statement of
traceability. The methodology's layers table SHALL print the resolution by the same rule and "—"
for an unknown source or period. No layer field of the report SHALL print "N/D". The report SHALL
NOT print a content date or a free-text publication date.

#### Scenario: Colombia's agricultural frontier

- **WHEN** the report includes a layer with coverage "Colombia", no source, no update frequency,
  no years, no coverage dates, no references, no considerations, an empty `resolution` and
  `pixelSize` 30
- **THEN** its scope page shows "Cobertura Colombia", "Resolución 30 × 30 m", "Versión del dataset
  No informada por la fuente" and "Fecha de publicación del dataset No informada por la fuente",
  and no "Fuente", "Período de cobertura", "Referencias", "Consideraciones" or "N/D"

#### Scenario: GFW with every field

- **WHEN** GFW has a source, the period 2021–2023, the version "GFC-2023-v1.11", two references,
  considerations, an empty `resolution` and `pixelSize` 30
- **THEN** its scope page shows each of them, with "Resolución 30 × 30 m" and "Período de
  cobertura 2021–2023"

### Requirement: The preview renders on entry

The report page SHALL render the preview of the current choice on its own when the user opens
it, once per visit, without a button press. When the page opens with no polygon or no layer
ticked, it SHALL render nothing and show an empty state saying that the preview is generated on
its own once at least one polygon and one layer are ticked, and SHALL render the preview as soon
as they are. After that first preview, a change of choice SHALL NOT render it again on its own
(see "A changed choice leaves the preview stale").

While the preview renders, the panel SHALL show its progress: while the map images are fetched,
a progress bar with the images done out of the total ("Preparando los mapas: 12 de 40"), then an
indicator while the PDF is assembled; then the PDF, or the error with "Reintentar" (see "A
failed preview can be retried").

Leaving the page SHALL drop the preview. Coming back SHALL render it again, with the choice kept.

#### Scenario: Rendered on entry

- **WHEN** the user opens the report page with 5 polygons and 2 layers ticked
- **THEN** the preview of those 5 polygons and 2 layers is rendered and shown, without pressing any button

#### Scenario: Progress of the maps

- **WHEN** the preview's map images are being fetched and 12 of 40 are done
- **THEN** the panel shows a progress bar at 30% and "Preparando los mapas: 12 de 40"

#### Scenario: Nothing ticked on entry

- **WHEN** the user opens the report page with no polygon ticked
- **THEN** no report images are requested, the panel shows the empty state, and when the user ticks a polygon the preview renders

#### Scenario: Only once per visit

- **WHEN** the preview rendered on entry and the user unticks a layer
- **THEN** no new render starts, and the preview shows the stale notice

#### Scenario: Coming back

- **WHEN** the user leaves the report page and opens it again
- **THEN** the preview of the kept choice renders again on its own

### Requirement: The map page names the layer's color

The caption under each map of the report SHALL name the color the layer's pixels have in that image:
green for a layer of a `required` category, red for any other, also one without a category. It SHALL
say the polygon is in yellow, in the report's language.

#### Scenario: Agricultural frontier

- **WHEN** a report in Spanish includes the map of a `required` layer
- **THEN** its caption reads "Los píxeles de la capa se muestran en verde y el polígono, en amarillo."

#### Scenario: Deforestation in English

- **WHEN** a report in English includes the map of an `avoid` layer
- **THEN** its caption reads "The layer's pixels are shown in red and the polygon in yellow."

### Requirement: A rendered report depends on the ticked polygons' justifications

The justifications of the ticked polygons SHALL be part of what identifies a rendered PDF: every render
request (the preview, the complete report, the separated reports and a large report's ZIP) SHALL
carry them, and a PDF rendered before one of them was added, edited or deleted SHALL NOT be reused.
After a preview was shown, such a change SHALL leave it stale, as "A changed choice leaves the
preview stale" states for the choice. A justification on a polygon that is not ticked SHALL NOT be sent
to the worker and SHALL NOT make the preview stale. Changing a justification SHALL NOT fetch the images
again.

#### Scenario: Sent with the report

- **WHEN** F01 is ticked and has the justification "Acta adjunta." and the complete report is rendered
- **THEN** the render request carries `{ F01: "Acta adjunta." }`

#### Scenario: Sent with the ZIP's start

- **WHEN** the report is large and its ZIP is built
- **THEN** the ZIP's start carries the ticked polygons' justifications

#### Scenario: Justification changed after the preview

- **WHEN** the preview is shown and the user adds a justification to a ticked polygon
- **THEN** the preview is stale, and the images are not fetched again

#### Scenario: Justification on an unticked polygon

- **WHEN** the preview is shown and the user adds a justification to a polygon that is not ticked
- **THEN** the preview is not stale and the render requests carry no justification for it

### Requirement: A touch screen can share the report's PDF

On a touch screen (no hover and a coarse pointer, as `useTouchScreen` answers), while the "Formato" modal is open with "Un PDF con todo" or "Un PDF" chosen, the web SHALL prepare the complete report of the current choice (the pre-rendered one when it exists, see "The complete report is ready before the download click") as a file named `monbo-report.pdf` of type `application/pdf`, and SHALL show a secondary button "Compartir" ("Share") beside "Descargar" when the browser says it can share that file (`navigator.canShare({ files })`). While the file is being prepared the button SHALL read "Preparando…" ("Preparing…") and SHALL be disabled. The button SHALL NOT be shown on a screen with a mouse, for "Un PDF por polígono", for a large report, for "GeoJSON", in a browser without `navigator.share` or `navigator.canShare`, or when the browser says it can't share the file.

Pressing "Compartir" SHALL open the system share sheet with that file, within the same tap (the browser refuses a share that starts after an asynchronous wait). When the share completes, the modal SHALL close and a `report_shared` event SHALL be sent (see `usage-tracking`). Closing the share sheet without choosing a target SHALL leave the modal open, with no message and no event. Any other failure SHALL show "No se pudo compartir el reporte" ("The report couldn't be shared") and send a `report_shared` event with outcome `error`. If preparing the file fails, the button SHALL be hidden and "Descargar" SHALL keep working, rendering again and showing its own errors. A layer that changed after the analysis SHALL send the user back to re-run it, as the download does. Leaving the page while preparing SHALL show nothing.

The shared PDF is the same file "Descargar" saves; sharing sends it only to the target the user picks on the device. No API request SHALL carry the file or the justifications.

#### Scenario: Share on a phone

- **WHEN** 3 polygons are ticked on a phone, the user opens the "Formato" modal with "Un PDF con todo" chosen and the browser can share PDF files
- **THEN** "Compartir" appears beside "Descargar", and pressing it opens the share sheet with `monbo-report.pdf`

#### Scenario: Preparing

- **WHEN** the modal opens on a phone before the complete report has finished rendering
- **THEN** the button reads "Preparando…" and is disabled until the file is ready

#### Scenario: Not offered for a ZIP or a GeoJSON

- **WHEN** the user chooses "Un PDF por polígono" or "GeoJSON" on a phone
- **THEN** "Compartir" is not shown

#### Scenario: Not offered on a computer

- **WHEN** the modal is open on a screen with a mouse
- **THEN** "Compartir" is not shown, even if the browser supports sharing files

#### Scenario: Browser can't share the file

- **WHEN** the browser has `navigator.share` but `navigator.canShare` answers false for the PDF
- **THEN** "Compartir" is not shown

#### Scenario: Shared

- **WHEN** the user presses "Compartir" for 3 polygons and picks a target
- **THEN** the modal closes and a `report_shared` event with outcome `ok` and `farms` 3 is sent

#### Scenario: Share sheet closed

- **WHEN** the user presses "Compartir" and closes the share sheet without picking a target
- **THEN** the modal stays open, no message is shown and no event is sent

#### Scenario: Share failed

- **WHEN** the share sheet fails with an error other than a cancellation
- **THEN** "No se pudo compartir el reporte" is shown and a `report_shared` event with outcome `error` is sent

