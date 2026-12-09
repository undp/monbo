## MODIFIED Requirements

### Requirement: A farm smaller than one pixel is not assessable

The classification SHALL take, besides a result's `value` and its rule, the farm's area (m², as the API sends it) and the layer's nominal `pixelSize` (meters). When the farm's area is known (a finite number greater than 0) and strictly smaller than `pixelSize²`, the result SHALL be **not assessable** on that layer: its class SHALL be `unknown`, whatever its `value` and rule, and its reading SHALL be "No evaluable a N m" / "Not assessable at N m", where N is the layer's `pixelSize`. An unknown area (`null`, the `-1` sentinel or `0`) SHALL NOT make a result not assessable: it is classified from its value as before. The ratio the API computes SHALL NOT change. Every aggregate built on the classification (a farm's class in a category, the per-layer counters) SHALL count a not-assessable result as `unknown`, never as `ok` or `flagged`.

#### Scenario: Smaller than a 30 m pixel

- **WHEN** a farm of 40 m² has a result of `0` on a layer with `pixelSize` 30, under an `avoid` rule with threshold 0
- **THEN** its class is `unknown` and its reading is "No evaluable a 30 m"

#### Scenario: A sub-pixel farm on loss

- **WHEN** a farm of 40 m² has a result of `1` on a layer with `pixelSize` 30
- **THEN** its class is `unknown`, not `flagged`

#### Scenario: Assessable on a finer layer

- **WHEN** a farm of 400 m² has results of `0` on a layer with `pixelSize` 30 and on one with `pixelSize` 10
- **THEN** it is not assessable on the 30 m layer and `ok` on the 10 m layer (400 m² ≥ 100 m²)

#### Scenario: Exactly one pixel

- **WHEN** a farm of 900 m² has a result of `0` on a layer with `pixelSize` 30
- **THEN** it is `ok`

#### Scenario: Unknown area

- **WHEN** a farm's area is `null` or `-1`, and its result on a 30 m layer is `0`
- **THEN** it is `ok`, classified from its value

#### Scenario: The category treats it as missing data

- **WHEN** a 40 m² farm has results of `0` on GFW and TMF (both 30 m, of one category), with threshold 0
- **THEN** its class in that category is `unknown`, never `ok`

#### Scenario: Loss on another layer still wins

- **WHEN** a 400 m² farm has `0` on a 30 m layer and `0.2` on a 10 m layer of the same category, with threshold 0
- **THEN** its class in that category is `flagged`

### Requirement: Stage 2 shows a not-assessable result

In stage 2, the results table cell, the map popup and the farm list SHALL show a not-assessable result (see "A farm smaller than one pixel is not assessable") as "No evaluable a N m" / "Not assessable at N m", with the colours of a result without data and no finding. The map SHALL list the farm in the "No data" group, and the per-layer counter SHALL count it as without data, never as without observations. The report's farm list takes a farm's class in a category from "A farm's class in a category".

#### Scenario: Results table and popup

- **WHEN** a 40 m² farm has a result of `0` on a 30 m layer
- **THEN** its cell and its map popup read "No evaluable a 30 m", and the layer's counter does not count it as without observations

#### Scenario: Map groups

- **WHEN** the same farm is shown on the map for that layer
- **THEN** it is in the "No data" group, not in the group without observations

#### Scenario: A finer layer

- **WHEN** a 400 m² farm has a result of `0` on a 10 m layer
- **THEN** its cell for that layer shows the category's `ok` label
