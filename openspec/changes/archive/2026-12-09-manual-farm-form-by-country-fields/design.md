## Context

- `ManualFarmValues` (`apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts:14-29`)
  holds the core fields, `region`, `association`, `area` and `documents`; `FieldName`/`FieldError`
  at `:31-37`; `MANDATORY_FIELDS` at `:41-47`; `missingFields(values, point)` at `:50-56`;
  `rowToValues(row, language)` at `:106-129` (drops `attributes`); `validateManualFarm` at
  `:154-227` builds the `FarmRow` (no `attributes`) and runs `validateData` with
  `EXCEL_MANDATORY_HEADERS` (`:215-220`).
- `useManualFarmForm(initial)` (`useManualFarmForm.ts:17-80`) keeps values and errors;
  `validate(drawing)` at `:58-68`.
- `ManualFarmFields` (`ManualFarmFields.tsx:33-247`) renders two sections, "mandatoryTitle"
  (`:91-164`) and "optionalTitle" (`:166-237`), with labels from `manualFarm:fields:<name>`
  (`:67`) and `required` from `MANDATORY_FIELDS` (`:70`).
- `ManualFarmModal` (`ManualFarmModal.tsx`) builds the initial values (`:132-139`), the form
  (`:142`), the footer's missing list from `missingFields` (`:182-185`) labelled with
  `manualFarm:fields:<field>` (`:350-357`), and calls `form.validate` on submit (`:188-191`).
  The modal is mounted from `FarmsUploadStep.tsx:417-428` with `initialRow` and `onSave`.
- The selected country's fields come from `useUploadFields()` (`apps/web/src/hooks/useUploadFields.ts:10-23`,
  `fields` null while loading or after a failure). The default fields' labels equal today's
  form labels (`apps/api/app/modules/layers/fields.py:131-136`; `locales/es/manualFarm.json`
  `fields.region` "Región", `association` "Asociación", `documents` "Documentos").
- `FarmRow.attributes?: Record<string, string | number | null> | null`
  (`apps/web/src/interfaces/FarmRow.ts:30-31`).
- After the first change, `readCustomValue` lives in `apps/web/src/utils/fieldValues.ts`
  (moved from `apps/web/src/utils/excel.ts:906-944`).

## Goals / Non-Goals

**Goals:** the form shows, requires and validates the country's configurable fields, sends
custom values in `attributes`, keeps them on edit, and is unchanged with the default config.

**Non-Goals:** see the proposal.

## Decisions

### 1. The layout is computed from the fields

New in `ManualFarmModalForm.ts`:

```ts
export type FormItem =
  | { kind: "core"; name: CoreFormField }        // producerName, productionDate, … id, area
  | { kind: "builtin"; field: BuiltinUploadField } // region | association
  | { kind: "documents"; required: boolean }
  | { kind: "custom"; field: CustomUploadField };
export const formLayout = (fields: readonly UploadField[] | null, point: boolean):
  { mandatory: FormItem[]; optional: FormItem[] };
```

Rules: walk the fields in order (`fields ?? DEFAULT_FORM_FIELDS`, a local list reproducing the
default order and flags: id, producer, productionDate, productionDateEnd, production, region,
coordinates, area, cropType, association, documents, builtins enabled and optional).
- `producer` → `producerName`; `productionDate` → `productionDate` then `productionDateEnd`
  (the end stays right under the start, whatever the config says about `productionDateEnd`'s
  position); `production` → `productionQuantity`, `productionQuantityUnit`; `cropType`;
  `coordinates`, `productionDateEnd` (already placed) and `area` produce nothing in place.
- `id` → optional.
- `region`/`association`: skipped when disabled; mandatory section when `required`.
- `documents`: skipped when disabled; always the **last** item of the optional section (or of
  the mandatory one when required), so the add button keeps its place.
- custom: skipped when disabled; section by `required`.
- `area` is appended last to the mandatory section when `point`.

With the default fields this yields today's order exactly: mandatory = producerName,
productionDate, productionDateEnd, productionQuantity, productionQuantityUnit, cropType
(+ area); optional = id, region, association, documents (`ManualFarmFields.tsx:95-172`).

### 2. Values and errors

- `ManualFarmValues.attributes: Record<string, string>` (form text by custom key);
  `emptyValues()` gives `{}`.
- `FieldName` adds `` `attr.${string}` `` and `"documents"`; `FieldError` adds `"tooLong"`.
- `missingFields(values, point, fields)` returns `FieldName[]` in layout order: the empty
  mandatory core fields (as today), the required builtins and customs left empty, and
  `"documents"` when documents are required and no document has a link.
- New `fieldLabel(name, fields, t, language)`: core → `manualFarm:fields:<name>`;
  region/association → the field's label (falls back to the i18n key when `fields` is null);
  `documents` → `manualFarm:fields:documents`; `attr.<key>` → the custom label in the page
  language. Used by the footer and the inputs.

### 3. Validation and the row

`validateManualFarm({ values, drawing, t, language, fields })` keeps every current check and adds:
- required region/association empty → `"required"`; disabled region/association → sent as
  `null`, whatever the values hold;
- required documents with no link → `fieldErrors.documents = "required"`; disabled documents →
  `documents: []`;
- each enabled custom field: `readCustomValue(text, type, language)`; `empty` and required →
  `"required"`; `invalid` → `"number"` / `"url"` / `"date"` by type (`"date"` can't happen from a
  date input but keeps the mapping total); `tooLong` → `"tooLong"`; `value` →
  `attributes[key]` = for `number`, `parseLocaleNumber(text, language)` (a number, as the
  quantity is sent, `ManualFarmModalForm.ts:172-182`), else the value.
- The row gets `attributes` only when non-empty; `validateData` still runs with
  `EXCEL_MANDATORY_HEADERS` (core).

`rowToValues(row, language, …)` maps `row.attributes` back to text: numbers with
`formatLocaleNumber` (`:99-100`), the rest with `String`. Every key is kept, so saving an
edited farm sends again the values of the fields still enabled (decision: a disabled custom
field's old value is dropped on save, as the API drops it, `upload-fields` spec "Disabled
fields are dropped from the farm").

### 4. Hook and components

- `useManualFarmForm(initial, fields)` adds `setAttribute(key, value)` (clears
  `attr.<key>`'s error) and clears `"documents"` on `setDocument`/`addDocument`; `validate`
  passes `fields`.
- `ManualFarmModal` reads `useUploadFields()` and passes `fields` to the hook,
  `ManualFarmFields` and `missingFields`; footer labels through `fieldLabel`.
- `ManualFarmFields` renders `formLayout(fields, showArea)`: core items with today's JSX
  (unit select, crop autocomplete, decimal quantity); builtin with `textField` and the
  config label; custom: `text` → plain, `number` → `inputMode: "decimal"` (no character
  filtering, so a wrong value is reported, not swallowed), `date` → `type: "date"`, `link` →
  `inputMode: "url"`; `required` from the item's section; documents block as today plus an
  error line (`manualFarm:fieldErrors:documentsRequired`) when `fieldErrors.documents`.
  Font sizes only from the type scale.

### i18n (`manualFarm.json`, es and en)

`fieldErrors.tooLong` ("Máximo {{max}} caracteres"), `fieldErrors.date` ("Escribe una fecha
válida"), `fieldErrors.documentsRequired` ("Agrega al menos un documento con su enlace"). Tú.

### Data shape / API contract / cross-stack wiring

N/A: the row already has `attributes`; `POST /farms/parse` validates it (CAMPOS-2). No route or
model changes.

### Signal tracing

N/A: no new signal; `fieldErrors` keys are local UI state of the modal.

## Risks / Trade-offs

- [Fields arrive while the modal is open] → the layout re-renders from the hook; values typed in
  core fields are kept, new custom inputs start empty. Acceptable.
- [A language switch between saving and editing a custom number] → numbers are stored as
  numbers and formatted in the current language on edit, as the quantity.
- [`productionDateEnd` moved by the admin] → ignored in the form: it stays under the start date
  (spec). The template follows the admin's position.

## Hazards (Step 2b)

| File | Known failure mode | Evidence |
|---|---|---|
| `ManualFarmModalForm.ts` | Dates must be the picked days in any time zone; an ISO instant loads as its local day | PR #211, `ManualFarmModalForm.test.ts:38-90` |
| `ManualFarmModalForm.ts` | `isHttpUrl` must stay as strict as the API | PR #254, `ManualFarmModalForm.ts:5` |
| `ManualFarmFields.tsx` | Text sizes limited to the six of `config/typeScale.ts`; labels above fields | `config/typeScale.test.ts`, PR #208 |
| `ManualFarmModal.tsx` | Footer copy pinned by the spec's scenario ("Faltan datos: …") | `manual-farm-entry` spec, `ManualFarmModal.test.tsx` |
| `useManualFarmForm.ts` | Removing a document must clear the documents' errors (indexes move) | `useManualFarmForm.ts:44-55` |
| `locales/*/manualFarm.json` | Key in only one locale fails parity | `src/locales/locales.test.ts` |
