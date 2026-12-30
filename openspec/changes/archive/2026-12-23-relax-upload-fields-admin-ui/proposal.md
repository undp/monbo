## Why

After `relax-upload-fields-api`, `productionDate`, `productionDateEnd`, `production` and `cropType` are builtin fields and `documents` is core. The admin «Campos» page still assumes the old kinds:

- `fieldRules.ts` locks `documents`' pencil with its own reason (`apps/web/src/components/page/admin/fieldRules.ts:16`, `:44`) and offers labels to every builtin but `documents` (`fieldRules.ts:59-61`);
- the legend says «salvo Documentos, cambiar su nombre» (`apps/web/src/locales/es/admin.json`, `fields.legend.builtin`);
- the page updates only the toggled row after an enable switch (`apps/web/src/components/page/admin/AdminFieldsPageContent.tsx:113-117`, `replace` at `:62-70`), so the end date's row would stay stale when the start date is turned off.

## What Changes

- The four production fields show the enable, required and report switches like `region` and `association`, with their pencil locked as «Su nombre es fijo: no se puede editar.» / «Its name is fixed: it can't be edited.».
- `productionDateEnd`'s enable switch is locked with «Activa primero la fecha de producción.» / «Enable the production date first.» while `productionDate` is disabled.
- Turning `productionDate` on or off reloads the list, so the end date's row shows its effective state.
- `documents` shows as «Fijo» like the other core fields («Siempre activo · Opcional · En el reporte»). The `documents` lock reason is removed.
- The legend and the core lock reason no longer say «la app lo necesita»:
  - core lock: «Este campo es fijo: sólo puedes cambiar su posición.» / «This field is fixed: you can only change its position.»;
  - legend, core: «Fijo: siempre está en la plantilla; sólo puedes cambiar su posición.» / «Fixed: it's always in the template; you can only change its position.»;
  - legend, builtin: «Sugerido: viene con Monbo; puedes activarlo, hacerlo obligatorio e incluirlo en el reporte. Sólo Región y Asociación pueden cambiar de nombre.» / «Suggested: it comes with Monbo; you can enable it, make it required and include it in the report. Only Region and Cooperative can be renamed.».

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `upload-fields`: requirement "Fields administration UI" (legend, locks and chips for the new kinds, the end date's dependency, the reload after toggling the start date).

## Impact

- Web admin: `components/page/admin/fieldRules.ts`, `components/page/admin/AdminFieldsPageContent.tsx`, `locales/es/admin.json`, `locales/en/admin.json`, and their tests.
- No API change: the routes are `relax-upload-fields-api`'s.

## Non-goals

- Renaming the production fields.
- A coded refusal for enabling the end date (the UI prevents it, and the API's 400 string is shown as any other refusal).
- Any public upload, report or export behaviour.
