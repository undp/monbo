## Why

When the changes of PR #208 were archived, three texts of the live specs were left describing
what the app no longer does (issue #209). The behaviour is right and tested; only the spec
wording is stale, and specs are only changed through a change (`CLAUDE.md`, Workflow).

## What Changes

- `interface-style`, "Feedback and waits share the v2 look": the validation notice scenario says
  "Validación lista: …" instead of "Datos analizados correctamente" (the notice since
  `ux2-13-validation-feedback`).
- `analysis-flow-stages`, "Stage 2 is never blocked and stage 3 needs results": the stage 2 upload
  button is "Elegir capas" (since `ux2-03`), not "Continuar", and a skipped stage 1 reads
  "Sin realizar · recomendado" (since `ux2-18`), not "Sin realizar · opcional".
- `results-data-table`: the requirement "Column menus sort and filter like a spreadsheet" becomes
  "Column menus filter like a spreadsheet", and its scenario "Sorting from the menu" becomes
  "No sorting in the menu"; the content is unchanged.

## Capabilities

### New Capabilities

### Modified Capabilities
- `interface-style`: wording of the validation notice scenario.
- `analysis-flow-stages`: button and stage-state names in one requirement and its scenarios.
- `results-data-table`: name of the column menu requirement and of one scenario.

## Impact

Only `openspec/` files. No code, test or behaviour change.

## Non-goals

- Any change to the app or its texts: the app already behaves as the corrected specs say.
- Other spec drift not listed in #209.
