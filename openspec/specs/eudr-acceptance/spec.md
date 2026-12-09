# eudr-acceptance Specification

## Purpose
TBD - created by archiving change eudr-acceptance-cases. Update Purpose after archive.
## Requirements
### Requirement: The ten EUDR test farms keep their expected report

The regression farms F01–F10 of `apps/api/tests/regression/regression_farms.xlsx`, declared in Colombia, analysed with every polygon included and the deforestation threshold at 0 %, SHALL produce a report in which, with every Colombian layer (GFW, TMF and IDEAM, all of the Deforestación category) analysed, the Deforestación card of each farm sheet reads:

- "Requiere verificación" for F01, F02, F04 and F08;
- "Sin pérdida detectada" for F03, and for F05 and F06, because GFW and TMF find no loss and IDEAM's lack of data outside Colombia does not hide that;
- "Sin dato" for F07 and F09, because none of their layers has a result: F07's GFW and TMF rows read "No evaluable a 30 m" and IDEAM has no data, and F09 is outside every layer;

and in which:

- F05 shows "Área supuesta: 4 ha, no declarada", and F04 shows its declared 4 ha without that line;
- F01, F02 and F03 carry "Fuera del país declarado (detectado: EC)", F05, F06 and F07 "Fuera del país declarado (detectado: CR)", F09 "Fuera del país declarado (detectado: PE)", F08 "Cruza la frontera (CO, EC)", and F04 no country alert;
- F10 has no farm sheet and no page of the report mentions it;
- GFW and TMF state the period "2021–2023", and the report names its analysis ID and the Monbo version.

With GFW and TMF only, the same holds except that F07's Deforestación card reads "No evaluable", with its GFW and TMF rows reading "No evaluable a 30 m".

The API SHALL answer, for the same farms: a ratio above 0 in GFW and TMF for F01, F02, F04 and F08; 0 in GFW, TMF and IDEAM for F03; no ratio in any layer for F09; an area under 900 m² for F07; 40,000 m² for F04 (declared) and F05 (assumed, `areaEstimated`); the country alerts above; and an `invalid_geometry` self-intersection for F10.

The web test SHALL read the same regression results the API suite pins, and a test SHALL fail when its copy differs from `expected_results.json`.

#### Scenario: The report of the ten farms

- **WHEN** the web renders the report of the ten regression farms in Spanish with GFW, TMF and IDEAM and the threshold at 0 %
- **THEN** each farm sheet shows the Deforestación chip, area line and country alert listed above, and no page mentions F10

#### Scenario: A layer without data does not hide the others

- **WHEN** the same report is rendered with GFW, TMF and IDEAM
- **THEN** F05's and F06's Deforestación card reads "Sin pérdida detectada", and their IDEAM row reads "Sin dato"

#### Scenario: GFW and TMF only

- **WHEN** the same report is rendered with GFW and TMF only
- **THEN** F05's and F06's Deforestación card reads "Sin pérdida detectada" and F07's reads "No evaluable"

#### Scenario: A regenerated fixture changes a case's meaning

- **WHEN** `expected_results.json` is regenerated and F03's GFW ratio becomes greater than 0
- **THEN** the API acceptance test fails naming F03, even though `test_regression.py` passes against the regenerated file

#### Scenario: The web copy drifts

- **WHEN** `apps/web/src/test/fixtures/regressionResults.json` differs from the `results` of `expected_results.json`
- **THEN** an API test fails and says to run `uv run python -m tests.regression.generate`

#### Scenario: English

- **WHEN** the same report is rendered in English
- **THEN**, with GFW and TMF only, F07's Deforestation card reads "Not assessable" and F09 carries "Outside the declared country (detected: PE)"

