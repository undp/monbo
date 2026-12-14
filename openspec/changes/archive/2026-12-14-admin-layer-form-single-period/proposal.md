## Why

AD4: the layer form asks for the period in four unsynced places (Año base / Año de comparación,
Inicio / Fin del período, the Alias and "Fecha del contenido"), for the resolution twice and for
the publication date twice. The years mean something else, the EUDR baseline (forest at 2020, loss
from 2021), but nothing says so. The admin's layers list shows "2020 → 2023" while the public app
shows "2021–2023". After `layer-texts-contract` the API refuses the removed fields and aliases with
years, so the form has to follow.

## What Changes

- The texts tab asks only for name, alias, coverage, source and update frequency (plus the
  considerations). Resolución, Fecha del contenido and Fecha de publicación go, from the form and
  from the texts example.
- The alias field explains that it holds only the acronym and that the app adds the period's years.
  An alias with a year is refused in the form ("Escribe solo la sigla: los años salen del período").
- The years are renamed "Año de línea base del bosque" and "Último año de pérdida", each with an
  explanation below it (user decision 7a).
- The layers list shows the same period as the public app ("2021–2023"), and the composed alias
  ("GFW 2021–2023") wherever it names a layer (user decision 7b).

## Non-goals

- The public views and the PDF (other changes of the batch).
- Changing what the years do (category `temporal`, validation).

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `layer-administration`:
  - the form asks for each datum once, with the alias rule;
  - the years are renamed and explained;
  - the list's period and alias follow the public app.

## Impact

- Web: `src/components/page/admin/{LayerForm.tsx,layerFormState.ts,layerPeriod.ts,adminLayerText.ts,AdminLayersPageContent.tsx}`,
  `src/interfaces/AdminLayer.ts`, `src/locales/{es,en}/admin.json`, and tests
  `layerFormState.test.ts`, `layerPeriod.test.ts`, `adminLayerText.test.ts`,
  `AdminLayerPages.test.tsx`, `AdminCategoriesPageContent.test.tsx`, `CategoryForm.test.tsx`, and
  `src/test/factories.ts` (`makeAdminLayer`'s alias becomes "IDEAM"). 15 files.
- No API change (done in `layer-texts-contract`).
