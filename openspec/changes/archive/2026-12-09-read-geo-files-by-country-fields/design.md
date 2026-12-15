## Context

- `geoFeaturesToFarmRows(geoFile, t, language, selectedCountry)` (`apps/web/src/utils/geoFile.ts:216-302`)
  reads each feature's data through `DATA_KEYS` (`geoFile.ts:194-196`, every
  `geoAttributeMappings` key but `id` and `country`) and `geoAttributeAcceptedNames(key)`
  (`apps/web/src/utils/excel.ts:649-657`: geoFile name, Shapefile name, aliases, then the
  template's es/en headers, lowercased). The mandatory flags are fixed in
  `geoAttributeMappings` (`excel.ts:585-646`) and applied at `geoFile.ts:247-249`; the message
  is `common:geoFile:mandatoryAttributeMissing` with `"<geoFile> / <shapefile>"`
  (`geoFile.ts:281-287`).
- Each row's problems are a `RowProblems` (`apps/web/src/utils/rowProblems.ts:6-15`) whose
  `missing: GeoAttributeKey[]` drives the warning icon (`uploadSources.ts:362-364`, "missing
  only" when `errors.length === missing.length`) and the file's summary
  (`sourceMissing`, `uploadSources.ts:433-441`; `sourceProblem`, `uploadSources.ts:516-524`,
  which names each key with `common:geoFile:help:fields:<key>` lowercased).
- The source already carries the fields it was read with: `ReadContext.fields`
  (`uploadSources.ts:93-99`), `GeoSource.readWith` (`uploadSources.ts:66`), and
  `withAttributeRows` receives `fields` but doesn't pass them on (`uploadSources.ts:172-189`).
- CAMPOS-4's Excel reader (`excel.ts:1020-1236`) recognizes headers with `headerMatcher(fields)`
  (`apps/web/src/utils/templateHeaders.ts:45-79`, `normalizeHeader` at `:35-36`,
  `CUSTOM_PREFIX = "attr:"` at `:33`), drops disabled builtin columns (`disabledColumns`,
  `excel.ts:952-957`) and checks custom values with the private `readCustomValue`
  (`excel.ts:906-944`) plus `echoed` (`excel.ts:946-949`) and the constants at `excel.ts:888-899`.
- The help panel `GeoFileFieldsHelp` (`apps/web/src/components/page/uploadData/GeoFileFieldsHelp.tsx:20-66`)
  lists every `geoAttributeMappings` key with `common:geoFile:help:fields:<key>`, a star for
  `mandatory`, and the two names.
- Monbo's GeoJSON download writes `ProducerName`, `production`, `region`, `association`…
  (`apps/web/src/utils/download.ts:19-46`; documents are commented out at `:42-44`). CAMPOS-8
  (undp/monbo#244) will add the custom fields under their `key`.
- Upload fields: `UploadField` = core | builtin | custom (`apps/web/src/interfaces/UploadField.ts:5-11`);
  a builtin's `id` is `region | association | documents` and a custom's `id` is its key
  (`apps/web/src/api/schema.d.ts:1066`, `:1280`). The admin makes a key from the Spanish label,
  at most 10 lowercase characters, reserving only `id, area, country, croptype, documents,
  producer, production, region` (`apps/api/app/modules/layers/fields.py:39-50`) and the core and
  builtin ids (`apps/api/app/modules/admin/fields.py:52`, `:93-107`); so a key like `cultivo`
  or `cantidad` is possible.

## Goals / Non-Goals

**Goals:** the geo reader follows the selected country's fields as the Excel reader does
(required flags, disabled builtins, custom fields into `attributes`, same value checks), the
help panel shows them, and the recognition lives in one module CAMPOS-8 can use.

**Non-Goals:** see the proposal. No API change.

## Decisions

### 1. `utils/geoAttributes.ts` owns the recognition

Move `GeoAttributeKey`, `GeoAttributeNames`, `geoAttributeMappings` and
`geoAttributeAcceptedNames` from `excel.ts` to a new `apps/web/src/utils/geoAttributes.ts`
(imports only `templateHeaders.ts`, `lodash` and the `UploadField` types: no `xlsx`/`exceljs`,
so the export side can import it cheaply). `excel.ts` re-exports the four names
(`export { ... } from "@/utils/geoAttributes"`) so current imports keep compiling;
`geoFile.ts`, `rowProblems.ts` and `GeoFileFieldsHelp.tsx` import from the new module.

`GeoAttributeKey` gains `documentName1`, `documentUrl1`, … `documentUrl3`, with geoFile names
equal to the key, Shapefile names `DOC1_NOM`, `DOC1_URL`, `DOC2_NOM`, `DOC2_URL`, `DOC3_NOM`,
`DOC3_URL`, no aliases, `mandatory: false` (the template's es/en headers come through
`headerKeywordsMappings`, which already has these keys: `templateHeaders.ts:24-29`).

New:

```ts
export interface GeoColumn {
  /** A GeoAttributeKey, or `attr:<key>` for a custom field */
  column: string;
  /** Accepted attribute names, normalized (normalizeHeader), in priority order */
  names: string[];
  required: boolean;
  /** Names shown in the help panel and in the missing-attribute message */
  geoFile: string;
  shapefile: string;
  /** The field, for builtin and custom columns (label, type) */
  field: BuiltinUploadField | CustomUploadField | null;
}
export const geoAttributeColumns = (fields: readonly UploadField[] | null): GeoColumn[]
```

Rules, in this order:

- Core columns (`producerName`, `productionDate`, `productionDateEnd`, `productionQuantity`,
  `productionQuantityUnit`, `cropType`, `area`; not `id` nor `country`, read elsewhere) keep
  their names and `required = geoAttributeMappings[key].mandatory` (D14: fixed, equal to the
  default config).
- `region` / `association`: omitted when the builtin is disabled; `required` from the field;
  names = today's names + the field's current es/en labels.
- `documents`: the six document columns, omitted when disabled; `required` is carried by
  `documentUrl1` only and means "some document link" (as `mandatoryColumns` does,
  `excel.ts:691-705`).
- Each enabled custom field → `attr:<key>`, names `[key, label.es, label.en]`, `required` from
  the field, `geoFile = key`, `shapefile = key.toUpperCase()`. Disabled custom fields are
  skipped.
- **A fixed name wins:** a name already accepted by an earlier column (every core and builtin
  name, plus `id`'s and `country`'s) is removed from later columns' `names` — same rule as
  `headerMatcher` (first claim wins, `templateHeaders.ts:49-52`).
- `fields === null` → the default behavior: core + region + association + documents, none of
  the builtins required, no custom columns.

Rejected: reusing `headerMatcher` directly. It maps one header to one column, but the geo
reader's rule is "the first accepted name **with a value** wins" across several names of the
same column (`geoFile.ts:173-180`, spec "takes the first accepted name that has a value"); the
column list with ordered names keeps that rule and still shares `normalizeHeader` and
`CUSTOM_PREFIX`.

### 2. `readCustomValue` becomes shared

Move `readCustomValue`, its `CustomValue` type, `echoed` (renamed `echoFieldValue`) and the
constants `TEXT_MAX_LENGTH`, `VALUE_MAX_LENGTH`, `MAX_ECHOED`, `NUMBER_FORMATS` from `excel.ts`
to `apps/web/src/utils/fieldValues.ts` (already xlsx-free and home of `isHttpUrl`), exported.
`excel.ts` imports them; its behavior doesn't change. The manual form change uses them too.

### 3. `geoFeaturesToFarmRows` takes the fields

Signature: `geoFeaturesToFarmRows(geoFile, t, language, selectedCountry, fields = null)`.
`cleanProperties` keys by `normalizeHeader(name)` instead of `trim().toLowerCase()` (adds
inner-space collapsing, as the Excel reader). Per feature:

- Core/builtin columns: `readAttribute(properties, column.names)` as today; the date and
  number post-processing (`geoFile.ts:233-242`) is unchanged. A disabled builtin's columns are
  never set (the row has no `region` key at all, as the Excel reader leaves it out).
- Documents: after reading, consolidate `documentUrlN` (with its `documentNameN`, `""` when
  absent) into `row.documents` and delete the six keys, as `excel.ts:1179-1206` does.
- Custom columns: `raw = readAttribute(...)`; for `number`, `toNumberIfMachineFormatted(raw)`
  first (`geoFile.ts:158-160`: `"1200.5"` is a number in any locale, as for the quantity); then
  `readCustomValue(raw, field.type, language)`. `value` → `attributes[key]`; `empty` and
  required → missing; `tooLong` → `common:geoFile:fieldTooLong`; `invalid` →
  `common:geoFile:invalidFieldValue` (field label in the page language, `echoFieldValue(raw)`,
  feature label). The row gets `attributes` only when it has a value.
- Missing: every required column whose value is null (`documentUrl1`: no document at all),
  each with `mandatoryAttributeMissing` and `attribute: "<geoFile> / <shapefile>"` — for a
  custom field `cert_rfa / CERT_RFA`.

`DATA_KEYS` stays exported for compatibility but `geoFile.ts` no longer uses it.
`RowProblems.missing` becomes `string[]` (column ids, `attr:<key>` for custom).
`geoFeatureCountry` keeps reading `country` only.

### 4. Sources

- `withAttributeRows` passes `fields` (`uploadSources.ts:177-182`).
- `sourceMissing(source)` orders the missing columns by `geoAttributeColumns(source.readWith)`.
- `sourceProblem` names each missing column with a new `geoColumnName(column, fields, t, lang)`
  (in `geoAttributes.ts`, `t` passed in): core → `common:geoFile:help:fields:<key>`; region /
  association → the field's label; `documentUrl1` → `common:geoFile:help:fields:documents`;
  custom → its label in the page language. Lowercased as today.

### 5. Help panel

`GeoFileFieldsHelp` reads `useUploadFields()` and lists: `id`, then `geoAttributeColumns(fields)`
(documents collapsed into one row "Documentos (hasta 3)" with `documentName1…3 / documentUrl1…3`
and `DOC1_NOM, DOC1_URL…`), then `country`. Name: as `geoColumnName` but not lowercased; star
when `required`. When the country has a custom field, a note
(`common:geoFile:help:customNote`) says custom fields are also recognized by their Spanish or
English name.

### i18n (es and en, `common.json`)

`geoFile:invalidFieldValue` ("Valor inválido en «{{field}}» ({{value}}) en el {{feature}}"),
`geoFile:fieldTooLong` ("El valor de «{{field}}» supera los {{max}} caracteres en el {{feature}}"),
`geoFile:help:customNote`, `geoFile:help:fields:documents` ("Documentos (hasta 3)"). Spanish in tú.

### Data shape / API contract / cross-stack wiring

N/A: no API route, model or generated file changes; the rows already carry `attributes`
(`apps/web/src/interfaces/FarmRow.ts:30-31`) and `POST /farms/parse` already validates them
(CAMPOS-2).

### Signal tracing

`RowProblems.missing` now carries custom columns (`attr:<key>`):
- **Emitter:** `geoFeaturesToFarmRows`.
- **Consumer:** `rowMark` (warning vs error icon, `uploadSources.ts:362-364`), `sourceMissing`
  and `isMissingData`/`sourceProblem` (the file's "missing data" message).
- **State change:** the source is not uploadable while a listed row has one (unchanged rule).
- **External record:** N/A, it is shown in the upload list only; nothing leaves the browser.

## Size

The change has 22 tasks and 14 files, a little over one `coder` run's budget. The reader, its
sources and its help panel share `geoAttributeColumns` and land together so the help never
lists names the reader doesn't accept; the manual form, which only shares `readCustomValue`,
is its own change.

## Risks / Trade-offs

- [A custom key equal to a fixed geo name never reads from geo files] → documented and tested
  ("a fixed name wins"); follow-up proposed to reserve those names in the admin.
- [Collapsing inner spaces widens matching] → only for names with repeated spaces; same rule as
  the Excel reader.
- [Parallel CAMPOS-8 edits `excel.ts`/`download.ts`] → this change only moves the geo block out
  of `excel.ts` and keeps re-exports; no edit in `download.ts`/`resultsExport.ts`.

## Hazards (Step 2b)

| File | Known failure mode | Evidence |
|---|---|---|
| `utils/geoFile.ts` | Spanish locale reads `"1200.5"` as 12005 unless machine decimals become numbers; the area `"0"` of old exports must count as missing | `geoFile.ts:155-160`, `:241-242`, PR #187 |
| `utils/geoFile.ts` | Dates must stay `yyyy-mm-dd` days via `readProductionDay`, unreadable ones quoted | PR #211, `geoFile.ts:233-238` |
| `utils/rowProblems.ts`, `utils/uploadSources.ts` | A deleted row's problems must not survive or move to another row | commit `5a36d99b`, spec "Deleting a row drops its problems" |
| `utils/excel.ts` | Moving code out must not change the Excel reader (CAMPOS-4 tests pin it) | PR #256 |
| `utils/fieldValues.ts` | `isHttpUrl` must stay as strict as the API's `urlparse` | `fieldValues.ts:7-20`, PR #254/#256 |
| `GeoFileFieldsHelp.tsx` | Text sizes limited to the type scale | `config/typeScale.test.ts` (CLAUDE.md) |
| `locales/*/common.json` | Key in only one locale fails parity | `src/locales/locales.test.ts` |
| `utils/geoAttributes.ts` (new) | None known | — |
