## Context

**AD9.** `AdminLayersPageContent.tsx:81-111`: `LayerCategoryCell` renders the shared
`CategoryChip` (`components/reusable/CategoryChip.tsx:14-51`, an inline-flex span used also by the
stage 2 table, the methodology and the categories page). `:282-284`: its `TableCell` has no `sx`;
the period cell next to it already has `sx={{ whiteSpace: "nowrap" }}` (`:285`). Test:
`AdminLayerPages.test.tsx:89-93` ("shows each layer's category").

**AD10.** `AdminLayerEditorPageContent.tsx:180-182`: `title = isNew ? t("admin:form:createTitle") :
t("admin:form:editTitle", { id: layerId })`, used by the not-found (`:186-191`), loading
(`:195-201`) and loaded (`:206`) states. `layer` is the saved layer from the API (`:50`).
`AdminPageContainer` takes an optional `subtitle` (`AdminPageContainer.tsx:16-35, 93-94`).
`adminLayerText(layer, "name", language)` falls back to the other language, then `#id`
(`adminLayerText.ts:9-17`); `adminLanguage(i18n.language)` (`:20-21`). The editor imports
`AS_TEXT` already (`:20`) and only `categoryName, layerCategoryFor` from `./adminLayerText` (`:29`).
Keys: `admin.json:354-356` (es "Editar capa {{id}}", en "Edit layer {{id}}"). Test:
`AdminLayerPages.test.tsx:314-328` expects the heading "Edit layer 6"; the factory's layer is named
"IDEAM deforestation" / "Deforestación IDEAM" (`test/factories.ts:248-262`). The "admin texts
with ' and &" tests (`AdminLayerPages.test.tsx:438-520`) pin unescaped names.

**AD12.** `admin.json:279-284` (`fields.row.kind`: es "Núcleo"/"Predefinido"/"Nuevo", en
"Core"/"Predefined"/"New"); `:268` and `:276` (`fields.capReached`, `fields.errors.custom_fields_cap`:
"campos nuevos" / "new fields"). `FieldRow.tsx:136-150` shows the chips (core with a lock icon).
`AdminFieldsPageContent.tsx:171-187`: the page container and the info `Alert` `openTabsNote`
(`:186`); `:203-205` the cap message. What each kind allows: `fieldRules.ts:29-44` (core: only
move; documents: no edit) and `:58-62` (custom: label and example; builtin except documents: label).
Test: `AdminFieldsPageContent.test.tsx:154-168` ("labels the built-in fields Predefined").

## Goals / Non-Goals

**Goals:** a category that never breaks inside a word; an editor titled by name; field kinds named
by what they mean, with a legend.

**Non-Goals:** the rest of AD12's layout proposal; the ID column; any rule change.

## Decisions

### 1. `nowrap` on the admin's category cells only

`AdminLayersPageContent.tsx` gets the module constant
`const CATEGORY_CELL_SX = { whiteSpace: "nowrap" } as const;` (exactly) and the category
`TableCell` uses `sx={CATEGORY_CELL_SX}`. **Rejected:** `nowrap` inside `CategoryChip` (shared; the
methodology's titles wrap on purpose on phones); an icon-only chip with a tooltip (hides the name).

### 2. The editor's title

```ts
const language = adminLanguage(i18n.language);
const title = isNew
  ? t("admin:form:createTitle")
  : layer
    ? t("admin:form:editTitle", { name: layerText(layer, "name", language), ...AS_TEXT })
    : t("admin:form:editLayer");
const subtitle = isNew ? undefined : t("admin:form:layerId", { id: layerId });
```

(the `editTitle` call on one line), passed as `title` and `subtitle` to all three
`AdminPageContainer`s. Import `adminLanguage, adminLayerText as layerText`. Keys (top-level
`form`): `editTitle` es "Editar {{name}}" / en "Edit {{name}}"; new `editLayer` es "Editar capa" /
en "Edit layer"; new `layerId` es "ID de la capa: {{id}}" / en "Layer ID: {{id}}". The title follows
the saved name, not the form's unsaved edits.

### 3. Kind names and legend

`fields.row.kind`: es core "Fijo", builtin "Sugerido", custom "Propio"; en "Fixed", "Suggested",
"Custom". `fields.capReached` and `fields.errors.custom_fields_cap`: es "…{{max}} campos propios…",
en "…{{max}} custom fields…" (the rest of each sentence unchanged).

Legend keys `fields.legend`:

| key | es | en |
|---|---|---|
| `label` | `Tipos de campo` | `Field kinds` |
| `core` | `Fijo: la app lo necesita; sólo puedes cambiar su posición.` | `Fixed: the app needs it; you can only change its position.` |
| `builtin` | `Sugerido: viene con Monbo; puedes activarlo, hacerlo obligatorio, incluirlo en el reporte y, salvo Documentos, cambiar su nombre.` | `Suggested: it comes with Monbo; you can enable it, make it required, include it in the report and, except Documents, rename it.` |
| `custom` | `Propio: lo creó tu país; puedes editarlo, desactivarlo o eliminarlo.` | `Custom: your country created it; you can edit, disable or delete it.` |

`AdminFieldsPageContent.tsx`, right after the `openTabsNote` `Alert`: a `Box component="p"` with an
id (`useId`) and the label (14 px, weight 600), then a `Box component="ul"` with
`aria-labelledby` that id, one `li` per kind (14 px, `FLOW_COLORS.ink2`, imported from `@/components/page/flow/flowStyles`), from the module constant
`const FIELD_KINDS = ["core", "builtin", "custom"] as const;` (exactly). **Rejected:** tooltips on
the chips only (the review asked for a legend; tooltips aren't discoverable on touch).

## Data shape / API contract / cross-stack wiring

N/A: admin texts and one CSS rule; `kind` values in the API are unchanged.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `src/components/page/admin/AdminLayersPageContent.tsx` | A category that doesn't resolve shows its raw id or an issue text in the same chip; `nowrap` must not overflow the table on phones (the frame scrolls sideways) | `:87-102`; `FLOW_TABLE_FRAME`; #272, #270 |
| `src/components/page/admin/AdminLayerEditorPageContent.tsx` | Names with `'` or `&` must not be escaped twice | `AdminLayerPages.test.tsx:438-520` |
| `src/components/page/admin/AdminFieldsPageContent.tsx` | The page's alerts (`readable`, errors, cap) keep their order and conditions | `:186-210`; #274, #268 |
| `src/locales/{es,en}/admin.json` | Parity; Spanish says "parcela", never "finca"; `form.editTitle` exists under three parents (categories, fields, layers): edit only the top-level `form` | `admin.json:132, 321, 356` |

## Risks / Trade-offs

- [A very long layer name makes a long title] → the page head wraps it; the ID moves to the
  subtitle.

## Signal tracing

N/A: no signal is introduced.
