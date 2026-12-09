## Why

Since CAMPOS-2 (#252), each farm carries the values of its country's custom upload fields in
`attributes`, and region, association and documents may be disabled per country. The farm
details panel on the results map (`FarmDetails.tsx:35-49`) still shows a fixed set of rows, so a
value the user uploaded for a configurable field is never visible in the app. D14 of the upload
fields orchestration (undp/monbo#236) keeps the tables fixed and makes the farm details the one
place in the app, outside the report and the exports, where those fields are seen.

## What Changes

- `FarmDetails` keeps its current rows (producer, ID, area, crop type, the selected layer's
  result) and adds, after the crop type and before the layer result, one row per configurable
  field (builtin `region`, `association`, `documents`, and custom fields) that is enabled in the
  selected country's upload fields and has a value on that farm, in the configuration's order,
  labelled with the country's label in the UI language.
- A value is formatted by its type: a number with the language's separators and every declared
  decimal, a date as the report writes dates, a link as a clickable link only when it is
  `http(s)`, and text as written. Documents show each document's name as a link.
- When the country's fields have not arrived or failed to load, the panel shows only today's rows.
- New reusable formatter `utils/fieldValues.ts` (type-aware value formatting and the `http(s)`
  check), meant to be shared with the PDF report (CAMPOS-7).
- No change to any table (upload list, validation, analysis) nor to the secondary text of the
  lists: they keep showing the producer as today.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `territorial-analysis`: the farm's detail in the side panel also shows the country's enabled
  configurable fields that have a value on the farm.

## Impact

- Web only: `apps/web/src/components/page/territorialAnalysis/FarmDetails.tsx`, two new utils
  (`utils/fieldValues.ts`, `utils/farmFieldRows.ts`) with their tests, and one new i18n key in
  `locales/es` and `locales/en` (`territorialAnalysis.json`).
- No API, contract, `schema.d.ts` or environment change. Uses `useUploadFields()` (CAMPOS-1) and
  `FarmData.attributes` (CAMPOS-2) as they are.

## Non-goals

- Configurable columns in any table (D14).
- The PDF report (CAMPOS-7) and the Excel/GeoJSON exports (CAMPOS-8).
- `inReport`: it governs the report and exports, not this panel.
