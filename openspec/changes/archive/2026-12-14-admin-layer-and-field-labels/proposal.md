## Why

Three findings of the design review in `/admin`:

- **AD9.** In the layers table, the category pill breaks inside a word ("Deforestació / n"), in
  every row, at 1440 px and 375 px. The category cell has no wrapping rule
  (`AdminLayersPageContent.tsx:282-284`).
- **AD10.** The layer editor is titled with the internal ID, "Editar capa 0"
  (`AdminLayerEditorPageContent.tsx:180-182`, `locales/es/admin.json:356`); for an administrator
  the layer's name says more.
- **AD12 (names only).** The fields page labels each field's kind "Núcleo", "Predefinido" or "Nuevo"
  (`locales/es/admin.json:279-284`, `FieldRow.tsx:136-150`), with no legend saying what each one
  allows.

## What Changes

- The layers table keeps the category pill on one line (`white-space: nowrap` on that column's
  cells only; the shared `CategoryChip` is untouched).
- The layer editor's title is "Editar <name of the layer>" / "Edit <layer name>", in the admin's
  language, with "ID de la capa: N" / "Layer ID: N" as its subtitle. While the layer loads, or when
  it isn't found, the title is "Editar capa" / "Edit layer".
- Field kinds are renamed: "Fijo", "Sugerido", "Propio" (en "Fixed", "Suggested", "Custom"). The
  limit message says "campos propios" / "custom fields".
- A legend under the fields page's note explains the three kinds:
  - "Fijo: la app lo necesita; sólo puedes cambiar su posición."
  - "Sugerido: viene con Monbo; puedes activarlo, hacerlo obligatorio, incluirlo en el reporte y,
    salvo Documentos, cambiar su nombre."
  - "Propio: lo creó tu país; puedes editarlo, desactivarlo o eliminarlo."

## Non-goals

- The rest of AD12 (moving the pencil next to the name, column headers, text instead of locked
  switches): only the names and the legend, as the user decided.
- Hiding the layers table's ID column.
- Any API or field rule change: what each kind allows stays as `fieldRules.ts` says.
- `docs/`.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `layer-administration`: the category column doesn't wrap; the editor's title names the layer.
- `upload-fields`: the field kinds' names and their legend.

## Impact

- Web: `src/components/page/admin/{AdminLayersPageContent,AdminLayerEditorPageContent,AdminFieldsPageContent}.tsx`,
  `locales/{es,en}/admin.json`, and tests.
- No API or contract change.
