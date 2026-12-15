## Why

The admin's fields page repeats a reason under almost every row: the 8 core fields each say «La app necesita este campo: sólo puedes cambiar su posición.», a disabled field says «Activa el campo para cambiar esto.», and `documents` says «Los nombres de sus columnas son fijos: no se puede editar.». The page reads like a list of errors. The chip «Incluido» on `region`, `association` and `documents` also confuses admins: it doesn't say that the field comes with the app and can be turned off or renamed. The layers list already moved its delete reason into the trash's tooltip (#272); the fields page should follow.

## What Changes

- A row no longer shows lock reasons as visible text. Each off-limits switch and pencil says its reason in its tooltip, and the reason is its accessible description (its accessible name doesn't change).
- A disabled field shows a red warning chip «No activo» / «Not active» next to its label.
- The built-in chip reads «Predefinido» / «Predefined» instead of «Incluido» / «Built-in».
- The fields file lock keeps its single page alert.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `upload-fields`: «Fields administration UI» — reasons move from visible text to tooltips and accessible descriptions; disabled fields get the «No activo» chip; the built-in chip is renamed.
- `admin-deletion`: «Delete and edit actions in the admin» — the visible-reason rule gets a second exception, an upload field's pencil.

## Impact

- Web only: `apps/web/src/components/page/admin/FieldRow.tsx`, `apps/web/src/locales/{es,en}/admin.json`, `apps/web/src/components/page/admin/AdminFieldsPageContent.test.tsx`.
- No API, contract or generated file change.

## Non-goals

- Categories keep their visible lock texts (`CategoryCard.tsx`).
- No change to when a control is locked (`fieldRules.ts`).
- The page alert for an unwritable fields file stays as it is.
- The texts of the refusals the API sends are the next change of this batch (`field-refusal-codes`).
