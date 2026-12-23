# How the deforestation percentage is calculated

For each farm and layer, `POST /layer_analysis/analyze` returns a **ratio from 0 to 1** (the web shows it as a percentage): the share of the farm's area that lies on the layer's loss pixels. It is not an area in hectares.

The code is `get_loss_area_fraction` in `apps/api/app/modules/layer_analysis/helpers.py`, called once per farm and layer by the router.

The user-facing explanation is the web's methodology page (`/documentation#calculation`). Its text is in `apps/web/src/content/documentation/{es,en}/calculation.md`, with how categories read the percentage in `categories.md`: update them whenever this calculation changes.

The web rounds each percentage, and writes some with a sign instead of the figure so the text never contradicts the farm's classification: "< X%" (at or below the category's threshold X), "> X%" (above it but rounding to it), "< 0.1%" (above a threshold of 0 but rounding to 0) and "> 99.9%" (below 100% but rounding to it). The part inside a `required` layer (see "From the ratio to a result" below) follows the same idea with X = 100% minus the threshold, the least the category asks for (`formatInsideShare`). The code is `apps/web/src/utils/numbers.ts`. The methodology page explains these texts to users in the "More detail" block of `calculation.md`: update it whenever the formatting changes.

## The formula

```
ratio = Σ area(loss pixel ∩ farm polygon) / area(farm polygon)
```

Each loss pixel counts only by the part of it that lies inside the farm. If the polygon covers a third of a pixel, that pixel adds a third of its area, not the whole pixel.

## Step by step

1. **Reproject the farm to the raster's CRS.** The farm comes in latitude and longitude (EPSG:4326) and is reprojected to the layer's CRS. GFW and TMF are already in EPSG:4326; the MAATE layers are in UTM 17S, in metres. A farm given as a point is analysed as the circle of its declared area. A point with no area (missing, blank or zero) gets 4 ha, the area TRACES assigns to it, and the report's farm sheet says the area was assumed (see `docs/polygon_area_calculation.md`, "Points").

2. **Read the pixels the farm touches.** `rasterio.mask(..., crop=True, all_touched=True)` crops the raster to the farm and includes every pixel the polygon touches, even barely. Pixels outside the polygon are filled as nodata, so they never count as loss.

3. **Keep the loss pixels**, the ones whose value is exactly `1`. If there are none, the ratio is 0.

4. **Draw each loss pixel as a square.** The raster carries an affine transform: the position of its corner and the size of each pixel. It turns each pixel's row and column into the coordinates of its four corners, which make the square (`shapely.polygons`, vectorized). The pixel's size comes from the raster itself, not from the `pixel_size` declared in the layers index. Building the corners through the transform also handles rasters that aren't north-up.

5. **Clip each square with the farm and measure it.** Shapely (GEOS) computes each square's intersection with the polygon (`shapely.intersection`).
   - The result is another polygon: the piece of the pixel inside the farm. Its vertices are the pixel's corners that are inside the farm, the farm's vertices that fall inside the pixel, and the points where the edges cross.
   - Its area comes from the **shoelace formula** (Gauss's area formula) over its vertices:

     ```
     A = ½ · | Σ (xᵢ · yᵢ₊₁ − xᵢ₊₁ · yᵢ) |
     ```

   - The pieces of every loss pixel are added up. The farm's area is computed with the same formula, in the same CRS, and the sum is divided by it.
   - The methodology page explains the formula to users in one "More detail" block ("how the area of each piece is measured"), and works it out on the 300 m² piece of the example below, with corners (0, 0), (30, 0), (30, 5) and (0, 15). The farm's hectares are not computed with it (see `docs/polygon_area_calculation.md`).

6. **Keep it in range.** The ratio is clamped to [0, 1], only to absorb floating-point error at the pixels' edges. A pixel can't add more than its part inside the farm, so the ratio can't exceed 1 otherwise.

## Example

A farm of 1 ha (10,000 m²) on a 30 m UTM layer (900 m² per pixel):

- it covers 2 loss pixels in full: 2 × 900 = 1,800 m²;
- its edge crosses a third loss pixel and leaves a 300 m² trapezoid inside.

| Method | Calculation | Result |
|---|---|---|
| Before October 2026 (whole pixels) | 3 × 900 / 10,000 | 27% |
| Now (area inside the farm) | (1,800 + 300) / 10,000 | 21% |

The methodology page shows the same farm, as a sum (900 + 900 + 300 = 2,100 m² of 10,000) next to a drawing to scale, `farm_percentage_example.svg` in `apps/web/public/images/documentation/`. The 300 m² piece in that drawing is the one `loss_pixel_partial.svg` and `gauss_area_formula.svg` measure in the "More detail" block. If the example's numbers change, change them here, in both languages of `calculation.md` and in the three drawings. `apps/web/src/utils/documentation.test.ts` checks the sum and measures the first drawing's shapes, but not the other two.

## Which farms are analysed

Only farms without a geometry error reach this calculation. Stage 1's validation marks as a geometry error an invalid geometry (a self-intersecting polygon, for example), an empty polygon, a polygon with at least one hole (TRACES rejects holes) and a point over 4 ha (the EUDR asks for a polygon above 4 ha). The web never sends such a farm to `POST /layer_analysis/analyze`, whatever subset the user analyses (`utils/analysisExclusions.ts`): it has no ratio and no farm sheet, and neither the results table nor the PDF lists it. It is not "no data": it was never measured. The API still answers `null` for a polygon it can't measure (see "The farm's geodesic area" below), as a defence for any other caller.

## From the ratio to a result

The API returns the ratio; the web decides what it means (`classifyResult` in `apps/web/src/utils/layerResults.ts`), with the rule of the layer's category:

- **Threshold.** A ratio above the category's threshold is a finding ("Requiere verificación" / "Requires verification"); at or below it, "Sin pérdida detectada" / "No loss detected". A category without its own threshold uses the global one, `DEFORESTATION_THRESHOLD_PERCENTAGE`, which the web reads from `GET /config`. Dev and prod set it to **0 %** (`deforestation_threshold_percentage` in `infra/terraform/apps/envs/*.tfvars`), so any loss inside a farm, even the sliver of one pixel, is a finding. A ratio above 0 that rounds to 0 is written "< 0.1%".
- **What is allowed.** The threshold applies to the *finding*, which depends on the category's polarity (see "Categories" in `docs/maps.md`): the ratio itself for `avoid`, and 1 − ratio, the part outside the layer, for `required` (an agricultural frontier). A `required` ratio within 1e-10 of 1 has a finding of 0 (`NEAR_FULL_TOLERANCE` in `layerResults.ts`): adding up the pieces of a fully covered farm can leave the ratio a few 1e-12 below 1, and with a threshold of 0 that would put the farm outside. On a 1,000 ha farm, 1e-10 is 10 cm². An `avoid` ratio has no such tolerance: a tiny loss stays a finding.
- **Which part is shown.** The percentage shown is always the part of the farm inside the layer, whatever the result: the polarity decides only its name (`layerResult` in `apps/web/src/utils/layerCategories.ts`). For an `avoid` layer that part is the finding. For a `required` layer it is the part that complies, and it is always named: a farm with 18% outside reads "82% dentro" / "82% inside" on the screens and "Dentro de la capa 82%" in the PDF, although its finding, the figure compared with the threshold, is 18%. The Excel and GeoJSON downloads carry the same part (see "In the exports" in `docs/maps.md`).
- **No ratio.** A `null` ratio is "Sin dato" / "No data", never 0 %. So is a farm smaller than one pixel of the layer, whatever its ratio (see "Farms smaller than one pixel" below).
- **The category's result.** Each category card on the PDF's farm sheet combines the farm's results on that category's layers (`classifyFarmInCategory` in `utils/layerResults.ts`): flagged if any layer flags it, even when the layers disagree; otherwise the category's label without findings if at least one layer has a result without findings; otherwise "Sin dato". A layer without a result (or a not-assessable one) never hides the others' result: the card reads "Sin dato" only when no layer of the category has a result, and that layer's own row on the sheet still reads "Sin dato". The report page's category icons use the same rule. The PDF has no plot verdict across categories (see `docs/onboarding.md` §2.3). A result states what the layers detected: concluding that the plot's risk is negligible belongs to the operator, as the methodology's "Hallazgo y umbral" section says (§2.4 of the onboarding guide).
- **The coverage period.** GFW and TMF mark the loss of 2021 to 2023 (loss year after the 2020 baseline, up to 2023; `period_start` 2021-01-01 and `period_end` 2023-12-31 in `apps/api/app/maps/index.json`). The national layers cover 1 January of their baseline year to 31 December of their comparison year (IDEAM: 2020-01-01 to 2023-12-31), an approximation from their years that a country's admin can replace. Every release fills a period missing on a share with the same rule and never overwrites one already set (see "Filling coverage periods from the years" in `docs/maps.md`). Every layer is labelled with its coverage period, "2021–2023", never with its `baseline`–`compared_against` years; a layer with years and no period (one created in the admin since the last release, say) reads "período no informado por la fuente" / "period not reported by the source". When a farm's production ends after a layer's `period_end`, the report says "Cobertura incompleta" / "Incomplete coverage" once per category on the farm's sheet and once on the summary page of a report with two or more polygons: loss after that date can't be in that layer. A farm without a production date (the production fields are configurable per country) gets no coverage notice, because a missing date is never compared. The notice changes no result.

## Units

Both areas are measured in the units of the raster's CRS:

- **In a projected CRS (UTM)** they are square metres, and exact.
- **In EPSG:4326** they are "square degrees". A degree of longitude shrinks with the latitude, but at a farm's scale (hundreds of metres) that distortion affects the numerator and the denominator equally, so it cancels in the division.

This was checked against an equal-area projection (EPSG:6933, the union of the loss pixels intersected with the farm) on real farms of the regression suite: equal to four decimals.

## The farm's geodesic area

`GeometryCalculator.calculate_polygon_area` (`apps/api/app/helpers/GeometryCalculator.py`) measures the farm's area on the WGS84 ellipsoid, with no map projection (`pyproj.Geod.geometry_area_perimeter`): holes are subtracted and parts added. It is the area the web shows and the one overlaps are measured with. It replaced Albers equal-area projections, which gave the same areas to the square centimetre on farms but were undefined for a farm larger than about 20 ha whose latitudes are opposite about the equator. It doesn't enter the ratio. It only decides whether the farm can be measured: an empty, invalid or zero-area polygon gets no ratio (`null`), and so does a farm outside the raster or one whose layer can't be read. The web doesn't send the invalid or empty ones (see "Which farms are analysed"). The farm's area also decides whether it is smaller than one pixel (below).

The deforested area in hectares, if it is ever shown, would be the ratio × the farm's geodesic area.

## Before October 2026

Every loss pixel the farm touched counted as a whole pixel:

```
ratio = min(1, loss pixels touched × pixel_size² / geodesic area of the farm)
```

A pixel the farm only grazed added 900 m², which over-estimated small farms and those with loss along their edge. Farm F0041 of the 500-farm reference upload (2.73 ha) showed 100% in GFW while 66.7% of its area lies on loss. In that upload, 3 to 6 farms per layer were flagged above the 2% threshold only because a loss pixel grazed their edge. In that upload (GFW, TMF and both MAATE layers) every percentage stayed equal or went down.

A percentage can also go up. The old formula used the layer's declared `pixel_size`, and the new one measures the raster's real cells. Where they are larger than declared, a farm fully on loss used to fall short of 100%: IDEAM's cells are 929.6 m², not 900, so such a farm went from 97% to 100%.

The details are in the archived OpenSpec change `openspec/changes/archive/2026-10-16-area-weighted-deforestation/`.

## Checking it on the map

The map and the report's images draw each loss pixel where the raster puts it, within
one image or tile pixel (see `docs/architecture.md`, "Map tiles"). So, at a zoom where
the raster's pixels are drawn at full resolution, the share of a farm painted with the
layer's color is its ratio: red for most layers, green for one of a `required`
category. The farm `F-VALIDACION` of the tests (a rectangle along the centres of a 5 × 4
block of real GFW pixels in Orellana) reads 25%, and on the map its edges cut two loss
pixels in four and one in half. Before October 2026 the drawing was off by up to a
pixel, so a check by eye could disagree with a correct ratio.

The check only holds at those zooms. The ratio is always computed from the raster's
native pixels, but the map and the report's images read one of the raster's overviews
when an output pixel is at least twice the raster's: on the map, zoom 11 and below
for a 30 m layer; in a report image, a farm more than about 10 km across (zoom 11
or lower). An overview keeps one source pixel out of 2, 4, 8… per axis, so the painted
share it shows is an approximation of the ratio, and the smaller the farm looks, the
coarser it is.

## The limit of the method

The precision stops at the pixel. When a layer marks a pixel as loss, the whole pixel (30 × 30 m, or 10 × 10 m in Costa Rica) is taken as lost forest. The calculation splits each pixel exactly between the farm and its surroundings, but it can't know where the loss was inside the pixel. That depends on each layer's resolution, not on the calculation.

## Farms smaller than one pixel

A farm smaller than one pixel of a layer is **not assessable** on that layer: the layer
can't say where inside the pixel the loss is, so its ratio can't support a conclusion
either way (Reg. (EU) 2023/1115, art. 9(1)(g), asks for information that is "adequately
conclusive and verifiable"). The rule lives in the web, not in the API: the API still
returns the ratio, computed as above, and nothing in this page's formula changes.

- **When.** The farm's geodesic area, in m², is strictly smaller than `pixel_size²` of
  the layer: under 900 m² on a 30 m layer, under 100 m² on Costa Rica's 10 m layer.
  It uses the layer's declared `pixel_size` (`MapData.pixelSize`), not the raster's
  measured cells. A farm with an unknown area (`null`, the `-1` sentinel or 0) is never
  marked by it, and a farm of exactly one pixel is assessable.
- **What it does.** The result's class is `unknown`, whatever its ratio and the
  category's threshold: never `ok`, never `flagged`. It is labelled "No evaluable a N m" /
  "Not assessable at N m" with the layer's pixel size, and it counts as missing data
  wherever `unknown` is counted. The code is `notAssessableAt` and `classifyResult` in
  `apps/web/src/utils/layerResults.ts`; every view that classifies passes the farm's area
  and the layer's pixel size (`resultScale`).
- **Where it shows.** Stage 2's results table, farm list and map popup show the label
  with the "no data" colour, and the map's "No data" group and the per-layer counter count it
  as missing data. The Excel and GeoJSON exports write the
  label in both of that layer's columns. In the PDF, the layer's chip on the farm sheet
  and on its map page reads the label and the sheet adds a note to verify the plot with
  higher-resolution imagery. When no layer of a category has a result and every one of them
  is not assessable, the category card's chip reads "No evaluable" / "Not assessable"
  instead of "Sin dato". A flagged layer still makes it the category's flagged label
  ("Requiere verificación" for deforestation), and an `ok` layer with a finer pixel makes
  it the category's label without findings, since a not-assessable layer is `unknown`
  like any layer without a result. The farm sheet prints the area in m² up to 5,000 m², so a 40 m² farm
  reads "40 m²", not "0,00 ha".

The methodology page of the PDF and the "More detail" block of `calculation.md` explain
the rule to users. The details are in the archived OpenSpec changes
`openspec/changes/archive/2026-12-02-subpixel-not-assessable-*`, and the move of the
"No evaluable" reading from the plot verdict to the category chip in
`openspec/changes/archive/2026-12-03-drop-plot-verdict/`.
