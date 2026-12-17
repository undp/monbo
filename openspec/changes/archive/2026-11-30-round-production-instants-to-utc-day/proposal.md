## Why

A production date written as an instant with a zone (`…Z`, `±hh:mm`) is read as the
calendar day of the browser of whoever uploads the file, so the same file gives
different days in different places: an export made in Madrid (`2024-11-24T23:00:00.000Z`
for 25 November) uploaded in Bogotá reads 24 November, with no warning. See the review
finding at https://github.com/undp/monbo/pull/211#discussion_r4744731291.

## What Changes

- A date-time with a zone reads as the UTC day of its nearest UTC midnight (instant
  plus 12 hours), so a local-midnight instant exported anywhere between UTC-11 and
  UTC+11 gives the exporter's day in every browser time zone.
- A date-time without a zone keeps giving its date part.
- The same change makes the four upload templates keep the production date columns
  as text from row 4, so a spreadsheet in a month-first locale doesn't turn
  `05/03/2024` into 3 May before Monbo reads it (finding
  https://github.com/undp/monbo/pull/211#discussion_r4744731277).

## Capabilities

### Modified Capabilities

- `production-period`: how an upload source reads a date-time with a zone.

## Impact

- `apps/web/src/utils/productionDate.ts` and its tests.
- `apps/web/public/files/m1-upload-file-template{,-geo}-{es,en}.xlsx` and
  `excelTemplates.test.ts`.
