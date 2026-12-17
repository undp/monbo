## Why

The EUDR report work (undp/monbo#192, units EUDR-1 to EUDR-12 and EUDR-14) was driven by ten
test farms, F01–F10, and a table of what the report must say about each one
(undp/monbo#205). Those ten farms are already the regression fixture
(`apps/api/tests/regression/regression_farms.xlsx`), but the regression suite only pins
numbers: nothing states, in words a reviewer can check, that F07 reads "No evaluable" or
that F10 is left out with its reason. Someone could regenerate `expected_results.json`
and change a case's meaning with the suite still green. The report itself (the verdict,
the not-assessable chip, the country alerts, the assumed area, the excluded farms) is
built in the browser, so the acceptance has to run through the web's report code too.

## What Changes

- An API acceptance test that states, per case, what the API must answer for the ten
  farms declared in Colombia: which farms have loss in GFW and TMF, which have none,
  which are smaller than a 30 m pixel, the 4 ha of the points (declared for F04,
  assumed for F05), each country alert, and F10's self-intersection.
- A web acceptance test that renders the whole PDF report (`ReportDocument`) for the ten
  farms with Colombia's layers (GFW, TMF, IDEAM) and the deforestation threshold at 0 %,
  and checks each farm sheet's verdict, verdict sentence, area and country alert, the
  excluded-farms list and the report-wide traceability lines.
- The web test reads the regression results from a copy committed under
  `apps/web/src/test/fixtures/`, which `tests.regression.generate` writes next to
  `expected_results.json`; an API test fails when the copy and the original differ.
- The "Casos" sheet of `regression_farms.xlsx` is rewritten with the reconciled
  "Esperado" column (it still says a point without an area is 1 ha and that F10 is
  analysed).

## Capabilities

### New Capabilities

- `eudr-acceptance`: the ten EUDR test farms and what the report must say about each one.

### Modified Capabilities

None. The behaviour under test already exists; this change pins it.

## Impact

- `apps/api/tests/regression/` (new test, `generate.py`, the Excel's "Casos" sheet).
- `apps/web/src/test/fixtures/` (new JSON copy) and a new test next to
  `apps/web/src/utils/report.tsx`.
- No production code, no contract, no numeric change: `expected_results.json` and the
  numeric baseline stay as they are.
