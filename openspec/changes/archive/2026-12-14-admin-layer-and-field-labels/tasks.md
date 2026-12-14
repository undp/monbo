Groups 1, 2 and 3 write disjoint files except the two locale files, which groups 2 and 3 both edit (different keys); group 4 writes only test files. All paths under `apps/web/`. Run commands from `apps/web`.

## 1. Category on one line (AD9)

Files: apps/web/src/components/page/admin/AdminLayersPageContent.tsx

- [x] 1.1 Add `const CATEGORY_CELL_SX = { whiteSpace: "nowrap" } as const;` (exactly) and use it as the category `TableCell`'s `sx` (`:282-284`).

## 2. Editor title (AD10)

Files: apps/web/src/components/page/admin/AdminLayerEditorPageContent.tsx, apps/web/src/locales/es/admin.json, apps/web/src/locales/en/admin.json

- [x] 2.1 Top-level `form` in both `admin.json` (`:354-356`): `editTitle` es "Editar {{name}}" / en "Edit {{name}}"; add `editLayer` ("Editar capa" / "Edit layer") and `layerId` ("ID de la capa: {{id}}" / "Layer ID: {{id}}"). Don't touch `categories.form` or `fields.form`.
- [x] 2.2 `AdminLayerEditorPageContent.tsx:180-182`: the `title` and `subtitle` of design Decision 2 (the `editTitle` call on one line, exactly `t("admin:form:editTitle", { name: layerText(layer, "name", language), ...AS_TEXT })`, and exactly `t("admin:form:layerId", { id: layerId })`); pass `subtitle` to the three `AdminPageContainer`s; import `adminLanguage, adminLayerText as layerText`.

## 3. Field kinds and legend (AD12)

Files: apps/web/src/components/page/admin/AdminFieldsPageContent.tsx, apps/web/src/locales/es/admin.json, apps/web/src/locales/en/admin.json

- [x] 3.1 Both `admin.json`: `fields.row.kind` → es "Fijo" / "Sugerido" / "Propio", en "Fixed" / "Suggested" / "Custom"; `fields.capReached` and `fields.errors.custom_fields_cap` say "campos propios" / "custom fields"; add `fields.legend.{label,core,builtin,custom}` with the texts of design Decision 3.
- [x] 3.2 `AdminFieldsPageContent.tsx`: the legend of design Decision 3 right after the `openTabsNote` `Alert` (`:186`), from `const FIELD_KINDS = ["core", "builtin", "custom"] as const;` (exactly). Text sizes only from the type scale (14 px).

## 4. Tests

Files: apps/web/src/components/page/admin/AdminLayerPages.test.tsx, apps/web/src/components/page/admin/AdminFieldsPageContent.test.tsx

- [x] 4.1 **Fix tripwire** (`AdminLayerPages.test.tsx`, extend "shows each layer's category" `:89-93`): `getComputedStyle((await screen.findByText("Deforestation")).closest("td")!).whiteSpace` is `"nowrap"`. Red before 1.1.
  Mutant: `falsify.mjs --file apps/web/src/components/page/admin/AdminLayersPageContent.tsx --find 'const CATEGORY_CELL_SX = { whiteSpace: "nowrap" } as const;' --replace 'const CATEGORY_CELL_SX = {} as const;' --test apps/web/src/components/page/admin/AdminLayerPages.test.tsx`
- [x] 4.2 **Fix tripwire** (`AdminLayerPages.test.tsx:314-318`): the level-1 heading is "Edit IDEAM deforestation". Red before 2.1/2.2.
  Mutant: `--file apps/web/src/components/page/admin/AdminLayerEditorPageContent.tsx --find 'name: layerText(layer, "name", language), ...AS_TEXT' --replace 'name: String(layerId), ...AS_TEXT'`
- [x] 4.3 **Fix tripwire** (same test): the head shows "Layer ID: 6". Red before 2.2.
  Mutant: `--file apps/web/src/components/page/admin/AdminLayerEditorPageContent.tsx --find 't("admin:form:layerId", { id: layerId })' --replace 'undefined'`
- [x] 4.4 **Fix tripwire** (`AdminLayerPages.test.tsx`, "admin texts with ' and &" block): a layer named `Bosque & 'Selva'` gives the heading `Edit Bosque & 'Selva'`, not escaped. Red before 2.2.
  Mutant: `--file apps/web/src/components/page/admin/AdminLayerEditorPageContent.tsx --find 'name: layerText(layer, "name", language), ...AS_TEXT' --replace 'name: layerText(layer, "name", language)'`
- [x] 4.5 **Fix tripwire** (`AdminFieldsPageContent.test.tsx:154-168`, renamed "labels the kinds Fixed, Suggested and Custom"): Region, Cooperative and Documents show "Suggested", the core rows "Fixed", the custom row "Custom"; no row shows "Predefined", "Core" or "New". Red before 3.1.
  Mutant: `--file apps/web/src/locales/en/admin.json --find '"builtin": "Suggested"' --replace '"builtin": "Predefined"'`
- [x] 4.6 **Fix tripwire** (`AdminFieldsPageContent.test.tsx`, "explains the field kinds"): the list labelled "Field kinds" has three items with the exact English texts of design Decision 3. Red before 3.2.
  Mutant: `--file apps/web/src/components/page/admin/AdminFieldsPageContent.tsx --find 'const FIELD_KINDS = ["core", "builtin", "custom"] as const;' --replace 'const FIELD_KINDS = [] as const;'`
- [x] 4.7 **Fix tripwire** (`AdminFieldsPageContent.test.tsx`, the cap test or a new one): with 10 custom fields the page says "You've reached the limit of 10 custom fields, counting disabled ones.". Red before 3.1.
  Mutant: `--file apps/web/src/locales/en/admin.json --find '"capReached": "You'"'"'ve reached the limit of {{max}} custom fields, counting disabled ones."' --replace '"capReached": "You'"'"'ve reached the limit of {{max}} new fields, counting disabled ones."'`
- [x] 4.8 Run `pnpm exec vitest run src/components/page/admin src/locales src/config/typeScale.test.ts`, then `pnpm exec tsc --noEmit` and `pnpm run lint`.

## Must not

- Change `CategoryChip`, `fieldRules.ts`, the API's `kind` values or any field rule.
- Move the pencil, add column headers or replace locked switches (the rest of AD12 is out of scope).
- Touch `docs/`.
