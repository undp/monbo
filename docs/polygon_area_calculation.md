# How a farm's area is calculated

A farm's area is the one the web shows (in hectares) and the one overlaps are measured against. For a polygon it is computed from its coordinates. For a point it is the area declared in the upload template.

The user-facing explanation is the web's documentation page (`/documentation#area`). Its text is in `apps/web/src/content/documentation/{es,en}/area.md`: update it whenever this calculation changes.

## Polygons

`GeometryCalculator.calculate_polygon_area` (`apps/api/app/helpers/GeometryCalculator.py`) measures the polygon's **geodesic area on the WGS84 ellipsoid** with `pyproj.Geod.geometry_area_perimeter`, in square metres rounded to 2 decimals. It uses no map projection.

1. **Orient the rings.** pyproj adds each ring's signed area, positive when it winds counter-clockwise. So each part is oriented with `shapely.geometry.polygon.orient(part, sign=1.0)`: exterior counter-clockwise, holes clockwise. The area doesn't depend on how the input rings were written.
2. **Add the parts, subtract the holes.** Every part goes into one `MultiPolygon`. With the rings oriented, pyproj's sum is the parts' area minus their holes'.
3. **Special values.**
   - An invalid polygon (self-intersection, fewer than 3 distinct vertices, a hole outside its exterior, parts that overlap) gets **−1**.
   - So does one whose area isn't a finite number, such as a polygon beyond the poles.
   - An empty polygon gets **0**.

   The polygon validation and the deforestation analysis rely on these values. A farm with an area of −1 or 0 gets no deforestation ratio (`null`).

`POST /farms/parse` computes it for each polygon farm (`apps/api/app/utils/farms.py`). The area column of the template is ignored for polygons.

### Example

A farm with a 10 ha exterior, a 1 ha hole and a second 5 ha part measures 14 ha. The same farm with a clockwise exterior and a counter-clockwise hole gets the same, positive area.

### Why the ellipsoid

The area used to come from Albers equal-area projections, chosen by the farm's size and latitude. On farms they agree with the geodesic area to within 0.001%, most of them to the square centimetre. But Albers is undefined when its two standard parallels are opposite about the equator (`n = (sin φ1 + sin φ2) / 2 = 0`), so a farm of more than about 20 ha whose latitudes were symmetric about it couldn't be measured. Ecuador and Colombia straddle the equator. The geodesic area has no projection to choose and nothing that can be degenerate. The details are in the archived OpenSpec change `openspec/changes/archive/2026-10-27-fix-equator-farm-area/`.

## Overlaps

An overlap's area is the geodesic area, by the same function, of the polygonal part of the two farms' intersection. Shared edges and vertices have no area and make no overlap. The overlap's percentage divides it by the smaller farm's area (`get_overlap_ratio`, `apps/api/app/modules/polygons_validation/helpers.py`).

## Points

A farm given as a point has no boundary. Its area is the **area declared** in the template, in hectares. If the template leaves it blank, or declares 0, it is `FarmDefaults.DEFAULT_POINT_AREA_HECTARES` (4 ha, `apps/api/app/config/constants.py`): the area TRACES assigns to a point without one. `validate_area` (`apps/api/app/modules/farms/validations.py`) returns `None` for a missing, blank or zero area, and `POST /farms/parse` then applies the default and marks the point's summary with `areaEstimated: true` (`PointSummary` in `apps/api/app/models/farms.py`; `false` for a declared area). The web shows such an area as "4 ha (estimado)" in the validation table, with a tooltip saying the file had no area for that point, and the report's farm sheet adds "Área supuesta: 4 ha, no declarada" under the area. The exports leave that point's area out (see below), so an assumed area is never written back as a declared one.

`get_point_area_and_radius` (`apps/api/app/utils/polygons.py`) turns the area into a radius, `r = √(A / π)`, rounded to 2 decimals. A 4 ha point has a radius of 112.84 m; a 1 ha point, 56.42 m. For overlaps and for the deforestation analysis, the point is the circle of that radius around it (`generate_polygon`):

- The circle is built in degrees: the radius is converted with the length of a degree of latitude.
- A degree of longitude is shorter by cos(latitude), so the circle is slightly narrower east-west on the ground.
- It narrows by 1 − cos(latitude): 1.5% at 10°, the latitude of Costa Rica, and 13% at 30°.

The report's image of a point draws the same circle: the web sends the farm's radius as `pointRadiusMeters` to `POST /layer_analysis/generate-image`, which requires it for a point (400 without it) and accepts more than 0 and up to 10,000 m (422 otherwise).

The area shown for the point is the declared one, not the circle's.

The exports write a farm's area in hectares, not rounded, so a small point keeps its exact area when the file is uploaded again. The GeoJSON download writes it as the EUDR `Area` property, a number, and leaves it out when the area couldn't be computed or was assumed for a point (`areaHectares` in `apps/web/src/utils/download.ts`): see [architecture.md](architecture.md#a-farms-geometry). An assumed point then comes back from an upload with the 4 ha default and `areaEstimated: true` again, and TRACES gives it the same 4 ha.

### Points over 4 ha

The EUDR lets a plot be geolocated with a single point only up to 4 ha (Regulation (EU) 2023/1115, art. 2(28)); a larger one must be declared as a polygon. `POST /polygons_validation/validate` reports a point over `FarmDefaults.MAX_POINT_AREA_HECTARES` (4 ha) as a `point_area_over_limit` inconsistency, and the farm is `NOT_VALID`:

- The area is judged from the radius the web sends back, against the radius of a 4 ha circle as the API rounds it (112.84 m). A point declared as exactly 4 ha, or given the 4 ha default, is not flagged.
- `data.areaHectares` is π·r² in hectares, rounded up to the hundredth so a flagged point never shows 4 (`_ceil_hectares` in `apps/api/app/modules/polygons_validation/helpers.py`). It is first rounded to 3 decimals, because the radius is only known to 2: a point declared as 5 ha (radius 126.16 m, 5.0003 ha) reports 5. `data.maxAreaHectares` is 4.
- A flagged point up to a radius of 10,000 m still takes part in the overlap and geometry checks.
- A radius over 10,000 m (`MAX_POINT_RADIUS_METERS` in `apps/api/app/modules/polygons_validation/router.py`, a declared area of more than about 31,416 ha) is flagged the same way, but its circle is never built: the farm is left out of the overlap and geometry checks, and the rest of the batch is validated normally.
- A radius that is not a finite number, is 0 or less, or whose area overflows, makes the request a 400.
- `/farms/parse` refuses a point declared over 10,000 ha (`area_over_limit`), and `POST /layer_analysis/analyze` refuses a point whose radius is over 5,641.9 m, the radius the parse gives a point of exactly 10,000 ha. These are request limits, not EUDR rules: see [architecture.md](architecture.md#the-limits-of-a-public-request).

The web shows the flag as a geometry error, "Punto de N ha: más de 4 ha se declara como polígono", with no manual validation.
