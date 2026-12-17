## Why

The validation results show, for each polygon, the file it came from. The team finds the column noise: it takes at least 160 px, repeats the same name on every row of a one-file upload, and squeezes the status, which is what the user reads there.

## What Changes

- The "Origen" column leaves the validation results table, with its sorting and its filter.

## Non-goals

- The upload list, which keeps naming each file over its own farms. That is where a user with several files sees which one to correct.
- Removing `origin` from the API contract. Nothing on screen reads it after this change, but taking it out of `POST /farms/parse` is a contract change of its own.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `validation-results`: the table's columns.
- `farm-upload`: the farm's origin is no longer shown in the results.

## Impact

Web only: `ValidationResultsTable.tsx`, its test and `locales/{es,en}/polygonValidation.json`.
