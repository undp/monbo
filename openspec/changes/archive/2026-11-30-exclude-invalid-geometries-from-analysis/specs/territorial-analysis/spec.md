## ADDED Requirements

### Requirement: A farm with a geometry error is never analysed

A farm with a geometry error SHALL NOT be sent to `POST /layer_analysis/analyze`, whatever subset
the user chose. A geometry error is any validation inconsistency of the farm other than `overlap`.
When the farms were not validated (direct entry to stage 2), "Analizar" SHALL first send them to
`POST /polygons_validation/validate` and exclude the farms with a geometry error, ignoring overlaps;
that validation SHALL NOT replace or create the stage 1 results, and its usage headers SHALL name
the `deforestation-analysis` module. If that validation fails, no analysis SHALL be requested and
the page SHALL show the analysis error, as when the analysis fails.

Each analysis SHALL keep, with its results, the farms it left out and why: a geometry error (with
the inconsistency), or an overlap left out by the valid subset. The results page and the report
SHALL show only the farms that were analysed. If every farm would be left out, no analysis SHALL be
requested, and the page SHALL say that no polygon can be analysed.

#### Scenario: All polygons with a self-intersection

- **WHEN** 10 polygons were validated, F10 crosses itself, and the user chooses all polygons and
  presses "Analizar"
- **THEN** the analysis request has 9 farms, without F10, and the analysis keeps F10 as left out
  for its geometry error

#### Scenario: Valid polygons with an overlap

- **WHEN** 10 polygons were validated, F03 overlaps F04 without a manual validation, F10 crosses
  itself, and the user analyses the valid polygons
- **THEN** the request has F01, F02 and F05 to F09, and the analysis keeps F03 and F04 as left out
  for their overlap and F10 for its geometry error

#### Scenario: A polygon validated manually

- **WHEN** F03 was validated manually over its overlap and the user analyses the valid polygons
- **THEN** F03 is in the request and is not left out

#### Scenario: Direct entry with a self-intersection

- **WHEN** the user uploaded 6 polygons on stage 2 without validating them, P06 crosses itself, and
  the user presses "Analizar"
- **THEN** the web validates the 6 polygons first, the analysis request has 5 farms without P06,
  the analysis keeps P06 as left out for its geometry error, and "Ver polígonos" still goes to
  `/territorial-analysis/upload-data`

#### Scenario: Direct entry with an overlap

- **WHEN** the user uploaded 2 overlapping polygons on stage 2 without validating them and presses
  "Analizar"
- **THEN** both are in the analysis request and none is left out

#### Scenario: The validation fails on a direct entry

- **WHEN** the validation request before a direct-entry analysis fails
- **THEN** no analysis is requested, the analysis error is shown, and "Analizar" retries

#### Scenario: Nothing can be analysed

- **WHEN** every loaded polygon has a geometry error and the user presses "Analizar"
- **THEN** no analysis is requested and the page says that no polygon can be analysed

#### Scenario: Results after the analysis

- **WHEN** F10 was left out of an analysis for its geometry error
- **THEN** the results table, the map and the report's farm list don't show F10

## MODIFIED Requirements

### Requirement: The polygon subset is chosen on the page

The stage 2 selection page SHALL show, above the layers, a banner with how many polygons the
analysis will use and a "Ver polígonos" link:
- When validation results exist, the banner SHALL let the user choose between the valid polygons
  and all of them, with the valid ones selected by default. "All" SHALL mean every polygon that can
  be analysed: every polygon except the ones with a geometry error. The banner SHALL name the
  polygons left out (up to three IDs, then how many more): with the valid ones, every polygon that
  is not valid; with all of them, the polygons with a geometry error. "Ver polígonos" SHALL go to
  `/polygons-validation`.
- Without validation results, the banner SHALL only inform: the analysis uses every loaded
  polygon, they were not validated, and the ones with a geometry error will be left out when the
  analysis starts. "Ver polígonos" SHALL go to `/territorial-analysis/upload-data`, with the list as
  the user left it.

The analysis SHALL use the subset shown on the page when it starts.

#### Scenario: After a validation

- **WHEN** 5 polygons were validated and CO-0005 is not valid because it overlaps another polygon
- **THEN** the banner says the analysis will use the 4 valid polygons, that CO-0005 is left out,
  and offers all (5) instead

#### Scenario: All polygons with a geometry error

- **WHEN** 5 polygons were validated, CO-0005 crosses itself, and the user chooses all polygons
- **THEN** the banner offers all (4), says the analysis will use 4 polygons and that CO-0005 is
  left out for its geometry

#### Scenario: Choosing all polygons

- **WHEN** 5 polygons were validated without geometry errors, and the user chooses all polygons and
  presses "Analizar"
- **THEN** the results show the 5 polygons

#### Scenario: Without a validation

- **WHEN** the user uploaded 6 polygons on stage 2 without validating them
- **THEN** the banner says the analysis will use the 6 polygons, that they were not validated and
  that polygons with a geometry error will be left out, and offers no choice

#### Scenario: Seeing the polygons after a validation

- **WHEN** the polygons were validated and the user presses "Ver polígonos"
- **THEN** the browser goes to `/polygons-validation`

#### Scenario: Seeing the polygons uploaded on stage 2

- **WHEN** the polygons were uploaded on stage 2 and the user presses "Ver polígonos"
- **THEN** the browser goes to `/territorial-analysis/upload-data`, which lists them
