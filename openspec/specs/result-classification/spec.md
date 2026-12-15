# result-classification Specification

## Purpose
TBD - created by archiving change single-result-classification. Update Purpose after archive.
## Requirements
### Requirement: One classification of a layer result

The web SHALL classify a farm's result for a layer as `ok`, `flagged` or `unknown` with one function, from the result's `value` and a rule made of a polarity (`avoid` or `required`) and a threshold in percent. The finding SHALL be `value` for `avoid` and `1 − value` for `required`; for `required`, a `value` within 1e-10 of 1 SHALL have a finding of 0, since the API adds up a fully covered farm's pixels with that rounding error. A result SHALL be `flagged` when 100 × finding is strictly greater than the threshold, and `ok` otherwise. A finding SHALL count as above the threshold only when it exceeds it by more than floating-point rounding error, so a result exactly on the threshold is never flagged, whatever the size of the threshold. A `value` of `null`, or a farm with no result for that layer, SHALL be `unknown`, whatever the rule.

#### Scenario: Avoid polarity above the threshold

- **WHEN** a result of `0.05` is classified with polarity `avoid` and a threshold of 2
- **THEN** it is `flagged`

#### Scenario: Avoid polarity below the threshold

- **WHEN** a result of `0.005` is classified with polarity `avoid` and a threshold of 2
- **THEN** it is `ok`

#### Scenario: Required polarity

- **WHEN** a result of `0.9` is classified with polarity `required` and a threshold of 5
- **THEN** its finding is `0.1` and it is `flagged`
- **AND** a result of `1` with the same rule is `ok`

#### Scenario: A value exactly on the threshold

- **WHEN** a result of `0.07` is classified with polarity `avoid` and a threshold of 7, or a result of `0.58` with polarity `required` and a threshold of 42
- **THEN** both are `ok`, although `100 × 0.07` and `100 × (1 − 0.58)` are a hair above the threshold in floating point

#### Scenario: A tiny threshold

- **WHEN** the threshold is 0.0000001 and polarity is `avoid`
- **THEN** a result of `0.000000001` is `ok` and a result of `0.0000000015` is `flagged`

#### Scenario: Threshold of zero

- **WHEN** the threshold is 0 and polarity is `avoid`
- **THEN** a result of `0` is `ok` and a result of `0.000001` is `flagged`

#### Scenario: No data

- **WHEN** a result's `value` is `null`, or the farm has no result for the layer
- **THEN** it is `unknown` for both polarities and any threshold

#### Scenario: Fully covered but for rounding

- **WHEN** a result of `0.999999999995` is classified with polarity `required` and a threshold of 0
- **THEN** its finding is `0` and it is `ok`
- **AND** a result of `0.999999999` with the same rule is `flagged`
- **AND** a result of `0.000000000005` with polarity `avoid` and a threshold of 0 is `flagged`

### Requirement: Every view uses the classification

The deforestation results table (cell text and colour), the per-layer free counter, the map's farm groups, its popup, the farm list colours, the percentage formatting and the PDF report (farm page text and colour, appendix colours) SHALL take the class of each result from the one classification function. No view SHALL decide "free" or "deforested" from `value` with its own comparison. A result SHALL be shown as deforestation-free only when its class is `ok`, and as having a finding only when it is `flagged`.

#### Scenario: Counters agree

- **WHEN** a layer has results `0`, `0.005`, `0.02`, `0.05` and `null`, and the threshold is 2
- **THEN** the free counter shows 3, the map's free group holds 3 farms, the table shows the deforestation-free label in 3 cells, and the PDF labels 3 farm pages as deforestation-free

#### Scenario: Below the threshold is free

- **WHEN** a result is `0.005` and the threshold is 2
- **THEN** the table cell, the map popup and the PDF farm page all show it as deforestation-free, and the free counter includes it

#### Scenario: A layer with no data at all

- **WHEN** every result of a layer is `null`
- **THEN** the free counter for that layer shows "N/A", not 0

### Requirement: Farms with no data are their own group on the map

The map view SHALL put each farm whose result for the selected layer is `unknown` in a "No data" group, separate from the deforestation-free and deforested groups, and SHALL NOT count it as deforestation-free. The "No data" group SHALL be shown only when it holds at least one farm.

#### Scenario: A farm outside the layer's coverage

- **WHEN** an analysis returns `null` for one farm (for example, a point outside the layer's raster) and `0` for the others
- **THEN** the map view lists that farm under "No data", the deforestation-free group does not include it, and its popup shows "N/A"

#### Scenario: Every farm has data

- **WHEN** every farm has a numeric result for the selected layer
- **THEN** the map view shows only the deforested and deforestation-free groups

#### Scenario: Switching layers from the "No data" group

- **WHEN** the "No data" group is open and the user selects a layer where every farm has a result
- **THEN** the map view shows the deforested group, without an error

### Requirement: Each layer's rule comes from its category

In the stage 2 views (results table, per-layer counter, map groups, map popup, farm list), in the
PDF report and in the exports, the web SHALL classify a layer's results with the rule of the
layer's category: its polarity and its `thresholdPercentage` from `GET /categories`. When the
layer's `categoryId` is not among the country's categories, every result of that layer SHALL be
`unknown`; the web SHALL NOT fall back to another rule. How the report and the exports write each
class is in `category-report` and `results-export`.

#### Scenario: Required category

- **WHEN** a layer's category is `required` with a threshold of 5, and a result is `0.9`
- **THEN** the result is `flagged` in every stage 2 view, the PDF report and the exports

#### Scenario: Category threshold

- **WHEN** a layer's category is `avoid` with a threshold of 10, the global deforestation
  threshold is 2, and a result is `0.05`
- **THEN** the result is `ok` in every stage 2 view, the PDF report and the exports

#### Scenario: Category no longer listed

- **WHEN** an analysed layer's category is disabled after the analysis, so it is no longer in
  `GET /categories`
- **THEN** every result of that layer shows "Sin dato" and none counts as `ok` or `flagged`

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

### Requirement: A farm's class in a category

Where a view gives a farm one class in a category from the classes of the category's layers (the
PDF report's category card and the report page's farm list), a farm SHALL be `flagged` in the
category when any of the category's layers classifies it `flagged`; otherwise `ok` when at least
one of them classifies it `ok`; otherwise `unknown`. A layer without a result for the farm, or
whose pixel is larger than the farm (not assessable), SHALL NOT turn an `ok` from another layer of
the category into `unknown`. A category with no layer for the farm SHALL be `unknown`.

#### Scenario: A finding in one of two layers

- **WHEN** a farm is `ok` in GFW and `flagged` in TMF, both in Deforestación
- **THEN** it is `flagged` in Deforestación

#### Scenario: No data next to an ok layer

- **WHEN** a farm is `ok` in GFW and `unknown` in TMF
- **THEN** it is `ok` in Deforestación

#### Scenario: A finding next to no data

- **WHEN** a farm is `unknown` in GFW and `flagged` in TMF
- **THEN** it is `flagged` in Deforestación

#### Scenario: No data does not count as ok

- **WHEN** a farm is `unknown` in GFW and in TMF
- **THEN** it is `unknown` in Deforestación

#### Scenario: Every layer ok

- **WHEN** a farm is `ok` in GFW and in TMF
- **THEN** it is `ok` in Deforestación

