## Why

A geo file's farms (method 2) still read their data from a fixed list of attribute names with
fixed mandatory flags (`geoAttributeMappings`, `apps/web/src/utils/excel.ts:585`, applied at
`apps/web/src/utils/geoFile.ts:247-249`). Since CAMPOS-4 the Excel reader follows the selected
country's upload fields, so a country that requires a custom field (or `region`) gets it checked
in an Excel but not in a KMZ, and a custom field's value in a geo file never reaches
`attributes`. This is CAMPOS-5 of undp/monbo#236 (sub-issue undp/monbo#241).

## What Changes

- A new module `apps/web/src/utils/geoAttributes.ts` (no `xlsx`/`exceljs`) owns how a feature's
  attributes are recognized: the fixed names move there from `excel.ts` (which re-exports them),
  plus `geoAttributeColumns(fields)`, which builds, from the country's fields, the columns a
  feature is read into, their accepted names in priority order and whether each is required.
  The GeoJSON export of CAMPOS-8 (undp/monbo#244) uses the same names, so its file can be
  uploaded again.
- Core attributes keep today's names and mandatory flags (D14). `region` and `association` are
  also recognized by their current labels, are dropped when disabled and are required when the
  country requires them.
- Documents are read from `documentName1..3` / `documentUrl1..3`, the template's es/en headers
  and the Shapefile names `DOC1_NOM`/`DOC1_URL`…`DOC3_URL`; `documents` required means at least
  one document link.
- An enabled custom field is read by its `key` (Shapefile included: keys have at most 10
  characters) or its es/en labels, ignoring case; its value is checked with the same rules as
  the Excel reader (`readCustomValue`, moved from `excel.ts` to `utils/fieldValues.ts`) and goes
  to the row's `attributes`. A required one that is missing is a missing attribute (warning
  icon, "missing data" summary); an invalid one is an error of its feature.
- A fixed name always wins: a custom key or label equal to a fixed geo name (`cultivo`,
  `cantidad`…) never takes that attribute.
- The method 2 help panel ("Nombres de atributos aceptados") lists the selected country's
  fields: disabled builtins are hidden, required ones are starred, custom fields show their
  label, key and Shapefile name.

## Non-goals

- The Excel template and reader (CAMPOS-4), the manual form (`manual-farm-form-by-country-fields`),
  the exports (CAMPOS-8), the farm details and the report (CAMPOS-6, CAMPOS-7).
- Reserving the geo names in the admin's key and label rules (API, CAMPOS-3 territory): proposed
  as a follow-up; here the reader's "fixed name wins" rule covers it.
- The geo file example downloads of card 2 stay as they are.
- `POST /farms/import` (API) is unchanged: it already returns every attribute as is.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `farm-upload`: "A geo file's farms read their data from fixed attribute names" now follows
  the selected country's upload fields (custom fields, required builtins, documents, help panel).

## Impact

- Web only: `utils/geoAttributes.ts` (new), `utils/excel.ts`, `utils/fieldValues.ts`,
  `utils/geoFile.ts`, `utils/rowProblems.ts`, `utils/uploadSources.ts`,
  `components/page/uploadData/GeoFileFieldsHelp.tsx`, `locales/{es,en}/common.json`, tests.
- No API, contract, `openapi.json` or `schema.d.ts` change.
