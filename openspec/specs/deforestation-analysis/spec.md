# deforestation-analysis Specification

## Purpose
How `POST /layer_analysis/analyze` turns a farm and a layer into a deforestation ratio, and when it returns no ratio instead of a misleading one.
## Requirements
### Requirement: Deforestation ratio per farm and layer

For each requested layer and each farm, `POST /layer_analysis/analyze` SHALL return the farm's deforestation ratio: the share of the farm polygon's area that lies on the layer's loss pixels. Each loss pixel SHALL count by the area of its intersection with the polygon, not in full. Both areas SHALL be measured in the raster's CRS. The layer's `pixel_size` SHALL NOT enter the ratio. The ratio SHALL be a number between 0 and 1, or `None` when no ratio can be computed. A farm that is a point SHALL be analysed as the circle built from its declared area.

#### Scenario: Loss inside a polygon

- **WHEN** a polygon covers 4 whole pixels of a layer, and 2 of them are loss pixels
- **THEN** its ratio for that layer is 0.5

#### Scenario: Partial coverage of a loss pixel

- **WHEN** a polygon covers 4 whole pixels with no loss, plus half of a loss pixel next to them
- **THEN** its ratio is 0.5 / 4.5 ≈ 0.111, not 1 / 4.5

#### Scenario: Loss pixel touching only the edge

- **WHEN** a polygon's edge crosses a corner of a loss pixel, so that 1% of that pixel lies inside the polygon, and no other pixel inside it is loss
- **THEN** its ratio is that sliver's area divided by the polygon's area, well under the deforestation threshold, and not the area of a whole pixel

#### Scenario: No loss

- **WHEN** a valid polygon touches no loss pixels
- **THEN** its ratio is 0

#### Scenario: Polygon smaller than a pixel, inside a loss pixel

- **WHEN** a polygon smaller than one pixel lies entirely inside a loss pixel
- **THEN** its ratio is 1

#### Scenario: Polygon smaller than a pixel, half on loss

- **WHEN** a polygon smaller than one pixel lies half on a loss pixel and half on a pixel without loss
- **THEN** its ratio is 0.5

#### Scenario: The farm reported by the user

- **WHEN** the GFW ratio of farm F0041 of the 500-farm reference upload is computed (2.73 ha, with 31 loss pixels touching it)
- **THEN** it is the share of its area on loss, about 0.667, and not 1

#### Scenario: The validation farm on real data

- **WHEN** the GFW ratio of farm `F-VALIDACION` is computed: a rectangle whose edges run along the centres of a 5 × 4 block of GFW pixels, where 2 loss pixels lie whole inside it, 1 is cut in half by its edge and 2 are corners cut in four
- **THEN** its ratio is (2 + 0.5 + 0.25 + 0.25) / 12 = 0.25

#### Scenario: Against an independent reference

- **WHEN** random polygons are analysed on random loss rasters, in EPSG:4326 and in a UTM CRS
- **THEN** each ratio equals, within 1e-6, the area of the union of the loss pixels intersected with the polygon divided by the polygon's area, both measured in an equal-area projection

### Requirement: No ratio for farms that can't be measured

The ratio SHALL be `None`, and never negative, when the farm's polygon is invalid (for example, it intersects itself or has fewer than 3 distinct vertices). It SHALL also be `None` when the polygon is empty or has no area, when the farm lies entirely outside the layer's raster, when its geometry can't be built, and when the layer's raster can't be opened. A farm that can't be measured SHALL NOT affect the other farms' results.

#### Scenario: Self-intersecting polygon touching loss pixels

- **WHEN** a "bow-tie" polygon touches 3 loss pixels
- **THEN** its ratio for that layer is `None`, and the web shows "N/A" instead of a deforestation-free chip

#### Scenario: Self-intersecting polygon touching no loss pixels

- **WHEN** a "bow-tie" polygon touches no loss pixels
- **THEN** its ratio is `None`, not `0` or `-0.0`

#### Scenario: Polygon with too few vertices

- **WHEN** a polygon farm has 1 or 2 vertices
- **THEN** its ratio is `None` for every layer, and the other farms in the request get their ratios

#### Scenario: Farm outside the raster

- **WHEN** a farm lies entirely outside a layer's raster extent
- **THEN** its ratio for that layer is `None`

#### Scenario: Area of zero

- **WHEN** the polygon's computed area is 0
- **THEN** its ratio is `None`

### Requirement: The ratio covers every part and excludes holes

For a farm with holes or several parts, the deforestation ratio SHALL be the loss area inside all its parts, outside its holes, divided by the total area of its parts minus its holes. Loss pixels inside a hole SHALL NOT count. A farm with several parts SHALL get one ratio per layer, not one per part.

#### Scenario: Loss inside a hole

- **WHEN** a farm's only loss pixels lie entirely inside its hole
- **THEN** its ratio for that layer is 0

#### Scenario: Loss in one of two parts

- **WHEN** a farm has two parts of 1 ha each, and 0.5 ha of loss lies inside one of them
- **THEN** its ratio for that layer is 0.25

#### Scenario: Part outside the raster

- **WHEN** one part of a farm lies inside a layer's raster and the other lies outside it
- **THEN** the ratio uses the loss of the part inside, over the area of both parts

### Requirement: The map draws loss pixels where they are

The API's deforestation tiles SHALL paint each tile pixel from the value of the source pixel under that tile pixel's centre, resampled once, from the raster (or one of its overviews) onto the tile's own grid in EPSG:3857. A loss pixel's edges SHALL be drawn where the raster puts them, within one tile pixel. At zooms where an overview's pixel is still finer than a tile pixel, the tile MAY be read from that overview.

#### Scenario: A high-zoom tile

- **WHEN** a tile is requested at a zoom where one source pixel spans several tile pixels, over a raster in EPSG:4326 or in a UTM CRS
- **THEN** every tile pixel shows the value of the source pixel under its centre

#### Scenario: The validation farm on the map

- **WHEN** the map shows farm `F-VALIDACION` over GFW
- **THEN** its edges cut the corner loss pixels in four and the edge loss pixel in half, as the ratio counts them

#### Scenario: A low-zoom tile of a raster with overviews

- **WHEN** a tile is requested at a zoom where the raster's overviews are finer than a tile pixel
- **THEN** it is read from the coarsest such overview, and it takes no longer than reading it through a Web Mercator VRT of the whole raster

#### Scenario: Outside the raster

- **WHEN** a tile doesn't overlap the raster
- **THEN** the API returns an empty, transparent tile

### Requirement: The analysis routes live under `/layer_analysis`

The analysis SHALL be served at `POST /layer_analysis/analyze`, `POST /layer_analysis/generate-image` and `GET /layer_analysis/tiles/{country}/{map_id}/dynamic/{z}/{x}/{y}.png`. The routes they replace under `/deforestation_analysis` SHALL NOT be served, not even as hidden aliases, and a request to any of them SHALL get 404.

#### Scenario: The old analysis route

- **WHEN** a client posts an analysis body to `/deforestation_analysis/analize`
- **THEN** the response is 404

#### Scenario: The old image route

- **WHEN** a client posts an image request to `/deforestation_analysis/generate-image`
- **THEN** the response is 404

#### Scenario: The old tile route

- **WHEN** a client requests `/deforestation_analysis/tiles/EC/1/dynamic/0/0/0.png`
- **THEN** the response is 404

#### Scenario: The regression tooling doesn't fall back to the old route

- **WHEN** `tests.regression.parity` posts an analysis to a deployed API whose
  `/layer_analysis/analyze` answers 404
- **THEN** the run fails with that error and posts nothing to `/deforestation_analysis/analize`

### Requirement: A point without an area is analysed as 4 ha

When `POST /farms/parse` receives a point farm whose `area` is missing, `null`, blank, or a number equal to zero (`0`, `"0"`, `"0,0"`), it SHALL give the point an area of 4 ha, the area TRACES assigns to a point without one, and SHALL build its circle from it: a radius of √(40,000 m² / π), rounded to 2 decimals (112.84 m). The point's `polygon` SHALL then carry `areaEstimated: true`. A point that declares a positive area SHALL keep it and SHALL carry `areaEstimated: false`. `areaEstimated` SHALL always be present in a point's `polygon`, and SHALL NOT exist in a polygon farm's. A polygon farm's area SHALL still be computed from its geometry, whatever its `area` field says.

#### Scenario: Point without an area

- **WHEN** a point farm is parsed with no `area`
- **THEN** its `polygon.area` is 40,000 m², its radius is 112.84 m and its `polygon.areaEstimated` is true

#### Scenario: Point with a zero area

- **WHEN** a point farm is parsed with `area` `0` or `"0"`
- **THEN** it gets the same 4 ha circle and `areaEstimated` true

#### Scenario: Point with a declared area

- **WHEN** a point farm is parsed with `area` `2.5`
- **THEN** its `polygon.area` is 25,000 m² and its `areaEstimated` is false

#### Scenario: The regression point without an area

- **WHEN** the regression suite runs F05 of `regression_farms.xlsx`, a point with no area
- **THEN** it is analysed as a 4 ha circle, and its expected results are the ones regenerated for that circle

### Requirement: The layer's color follows its category

The tiles and the report images SHALL paint a layer's 1-pixels green when the layer's category
resolves, is enabled and has polarity `required` (the layer marks what is allowed), and red in every
other case. The API SHALL take the polarity from the stored category, never from the request. The
color SHALL NOT change which pixels are painted nor the ratio.

#### Scenario: Agricultural frontier

- **WHEN** a tile or a report image is requested for a layer of an enabled `required` category
- **THEN** its 1-pixels are green

#### Scenario: Deforestation

- **WHEN** a tile or a report image is requested for a layer of an `avoid` category
- **THEN** its 1-pixels are red

#### Scenario: Category disabled after the analysis

- **WHEN** the layer's `required` category is disabled or can't be read
- **THEN** its 1-pixels are red, as the web no longer reads the layer as allowed

### Requirement: The analysis bounds what one request can ask for

`POST /layer_analysis/analyze` SHALL bound the work one request can demand, with the
limits of `POST /farms/parse` (see `farm-geometry`, "A parse request has an upper limit
on farms, area and vertices"), plus its extent limit, so a caller that skips the parse
is held to the same bound on the work of one request.

- A request with more than **5,000** farms SHALL be answered with 422 before any
  analysis, and the OpenAPI schema SHALL state the bound as `maxItems`.
- A farm with more than 50,000 vertices, a polygon whose bounding box is longer than
  50 km on either side (as `farm-geometry` measures it), a polygon whose geodesic
  area is over 10,000 ha, or a point whose radius is over the radius the parse gives a point of
  10,000 ha (5,641.9 m), SHALL make the request fail with 400 before any raster is
  opened. A point SHALL be compared by its radius, without building its circle.
- A farm whose geometry can't be built SHALL NOT fail the request: it keeps its
  `value: null`, as today.

Within the limits, every ratio SHALL be exactly what it is today.

#### Scenario: Too many farms

- **WHEN** `POST /layer_analysis/analyze` receives 5,001 farms
- **THEN** the response is 422 and no analysis runs

#### Scenario: An oversized polygon sent straight to the analysis

- **WHEN** a request sends a valid polygon farm of 50,000 ha to `/layer_analysis/analyze`
- **THEN** the response is 400 and no raster is opened

#### Scenario: A farm of two parts far apart sent straight to the analysis

- **WHEN** a request sends a MultiPolygon farm of two squares of 1 ha, 80 km apart, to
  `/layer_analysis/analyze`
- **THEN** the response is 400 and no raster is opened

#### Scenario: A polygon with too many vertices sent straight to the analysis

- **WHEN** a request sends a polygon farm with 50,001 vertices to
  `/layer_analysis/analyze`
- **THEN** the response is 400 and no raster is opened

#### Scenario: An oversized point sent straight to the analysis

- **WHEN** a request sends a point farm with a 6,000 m radius
- **THEN** the response is 400 and no raster is opened

#### Scenario: A point at the limit

- **WHEN** a point of exactly 10,000 ha, as the parse returns it, is analysed
- **THEN** it is analysed, not refused

#### Scenario: A normal analysis is unchanged

- **WHEN** the acceptance farms are analysed against their layers
- **THEN** the results match the numeric baseline and the EUDR acceptance expectations

### Requirement: The map image refuses an oversized polygon

`POST /layer_analysis/generate-image` SHALL answer 400, before drawing, when the
feature is a polygon with more than 50,000 vertices, a bounding box longer than 50 km
on either side, or a geodesic area over 10,000 ha, checked in that order. A point keeps
its existing radius bound.

#### Scenario: An oversized polygon image

- **WHEN** `/layer_analysis/generate-image` receives a polygon of 50,000 ha
- **THEN** the response is 400 and no image is drawn

#### Scenario: A MultiPolygon image over the area limit

- **WHEN** `/layer_analysis/generate-image` receives a MultiPolygon whose parts are
  each under 10,000 ha and together over it
- **THEN** the response is 400 and no image is drawn

#### Scenario: A polygon image with too many vertices

- **WHEN** `/layer_analysis/generate-image` receives a polygon with 50,001 vertices
- **THEN** the response is 400 and no image is drawn

#### Scenario: A farm of two parts far apart in the image

- **WHEN** `/layer_analysis/generate-image` receives a MultiPolygon of two squares of
  1 ha, 80 km apart
- **THEN** the response is 400 and no image is drawn

### Requirement: The analysis bounds the layers of one request

`POST /layer_analysis/analyze` SHALL accept at most **100** layer ids in `maps`, answering
422 over it with the bound stated as `maxItems` in the OpenAPI schema. Within it, the
layers analysed and their results SHALL be exactly what they are today.

#### Scenario: Too many layers

- **WHEN** `/layer_analysis/analyze` receives 101 layer ids
- **THEN** the response is 422 and no analysis runs

