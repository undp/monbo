## Why

Farms are uploaded for one report type, so `POST /farms/parse` must validate them against that report's fields, not only against the country's single configuration. And since `fields.json` is now the EUDR report, the EUDR minimum (production date, production and crop type: enabled, required, in the report) must hold even for a hand-edited file. Draft PR #315 had made those three fields optional per country, which is what the other report types need, but EUDR due diligence can't do without them.

## What Changes

- `POST /farms/parse` takes an optional `report` query parameter, a report id, defaulting to `eudr`. Each farm is validated against that report's effective fields in its own country. A report the country doesn't publish answers 400 with the new coded refusal `unknown_report`.
- `fields.json`, read as the EUDR report, always gives `productionDate`, `production` and `cropType` enabled, required and in the report. Stored flags that relax them are ignored, without making the file invalid, as the stored flags of `documents` already are.
- The web translates `unknown_report` («El tipo de informe «organico» ya no está disponible en CO. Recarga la página y elige otro.») because the generated type of refusal codes requires every code to have a message.
- Contract: `ParseRefusalCode` gains `unknown_report`, and `/farms/parse` gains the `report` parameter (`openapi.json`, `schema.d.ts`).
- The parse tests that relied on relaxing the three fields in `fields.json` move to a non-EUDR report.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `upload-fields`: the EUDR minimum on read; the parse route validates against the chosen report; the `unknown_report` code.
- `report-types`: uploads are validated against the chosen report; other capabilities' "country's fields" means the chosen report's.

## Impact

- API: `app/modules/layers/fields.py`, `app/modules/layers/store.py`, `app/modules/farms/router.py`, `app/modules/farms/validations.py`, `app/models/farms.py`.
- Contract: `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts`.
- Web: `src/utils/parseRefusalMessage.ts`, `src/locales/{es,en}/common.json` (one key each).
- No change to the analysis, the ratio or the regression and EUDR acceptance results: the default configuration already had the three fields required.
