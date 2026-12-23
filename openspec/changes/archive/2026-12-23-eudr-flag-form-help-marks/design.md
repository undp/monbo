## Context

**Manual form.** `formLayout(fields, point)` places `FormItem`s in two sections by their `required` (`apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts:140-192`). A `FormItem` is `core` (a form field name), `builtin` (`region`/`association`), `documents` or `custom` (`ManualFarmModalForm.ts:69-73`). `coreItem` builds the ID, producer and area items (`ManualFarmModalForm.ts:128-132`); the production fields become `core` items inside the loop (`ManualFarmModalForm.ts:162-181`). Without fields the form uses `DEFAULT_FORM_FIELDS` (`ManualFarmModalForm.ts:95-107`), which carry `eudr` since `eudr-flag-web-types`. `ManualFarmFields` renders each item through `textField` (label from `fieldLabel`, `ManualFarmFields.tsx:67-88`), a special `Autocomplete` for the crop type (`ManualFarmFields.tsx:225-249`) and `renderCustom` (`ManualFarmFields.tsx:252-275`); the two sections are at `ManualFarmFields.tsx:291-305`. `fieldLabel` returns a string used by the footer's "missing data" line too (`ManualFarmModalForm.ts:218-235`), so it must stay a string.

**Geo help.** `GeoFileFieldsHelp` lists `geoAttributeColumns(fields)` as rows `{ key, name, required, geoFile, shapefile }` and stars the required ones (`apps/web/src/components/page/uploadData/GeoFileFieldsHelp.tsx:31-37`, `:54-68`, `:95-98`); its notes are under the table (`GeoFileFieldsHelp.tsx:106-116`). `geoAttributeColumns` builds every column with its id at hand: the core `producerName`/`area` (`apps/web/src/utils/geoAttributes.ts:142`, `:216-218`), the production columns with their field id (`geoAttributes.ts:144-150`, `:220-225`), `region`/`association` (`geoAttributes.ts:226-235`), the documents (`:236`) and the custom fields (`:238-247`). `GeoColumn` is at `geoAttributes.ts:161-172`.

**Helper.** `eudrFieldIds(fields)` (`apps/web/src/utils/uploadFields.ts`, from `eudr-flag-web-types`) gives the marked ids, or the default ones while the fields are `null`.

## Goals / Non-Goals

**Goals:** the same "EUDR" mark as the template in the manual form and the geo help, computed from `eudrFieldIds`.

**Non-Goals:** any change to what is required, read or sent.

## Decisions

### D1. One mark component

`components/reusable/EudrMark.tsx` renders `t("common:eudrMark")` ("EUDR" in both locales) in a `Box component="span"`: `fontSize: FONT_SIZE.xs`, `fontWeight: 700`, `color: MONBO_COLORS.onLeafLight`, `backgroundColor: MONBO_COLORS.leafLight`, small horizontal padding and margin, rounded corners, `verticalAlign: "middle"`. No focus, no outline, no tooltip: it is text.

- *Rejected:* an MUI `Chip`. Inside an input label it adds a role-less button-like box and its own font size.
- *Rejected:* the word in `helperText`. The helper text shows the field's error.

### D2. `FormItem` carries `eudr`

Every `FormItem` variant gains `eudr: boolean`, computed in `formLayout` from `const eudrIds = eudrFieldIds(fields);`:

| Item | `eudr` |
|---|---|
| `id`, `area`, `documents` | `false` |
| `producerName` | `eudrIds.has("producer")` |
| `productionDate` / `productionDateEnd` | `eudrIds.has("productionDate")` / `eudrIds.has("productionDateEnd")` |
| `productionQuantity`, `productionQuantityUnit` | `eudrIds.has("production")` |
| `cropType`, `region`, `association`, custom | `eudrIds.has(<field id>)` |

`ManualFarmFields` gets a local `labelWithMark(text, eudr)` that returns `<>{text}<EudrMark /></>` when `eudr`, else the text, and uses it for every label it renders (text fields, the crop type's `Autocomplete`, custom fields). `fieldLabel` stays a string. Under the two sections, a `Box component="p"` shows `manualFarm:fields:eudrNote` with the form's note style.

- *Rejected:* computing the mark in the component from the fields. `formLayout` is the tested place that knows which item is which field.

### D3. `GeoColumn` carries `eudr`

`GeoColumn` gains `eudr: boolean`, set in `geoAttributeColumns` from `const eudrIds = eudrFieldIds(fields);`: `producerName` → `eudrIds.has("producer")`; `area` and the documents → `false`; each production column → `eudrIds.has(id)` with its field id; `region`/`association` → `eudrIds.has(id)`; a custom field → `field.eudr`. `GeoFileFieldsHelp` adds `eudr` to `HelpRow` (`false` for the ID and country rows) and renders `{row.eudr && <EudrMark />}` after the star, plus a note `common:geoFile:help:eudr` after the `mandatory` note.

### Copy (proposal for the user's review, i18n only)

| Key | es | en |
|---|---|---|
| `common:eudrMark` | EUDR | EUDR |
| `common:geoFile:help:eudr` | EUDR: dato necesario para la debida diligencia EUDR; no es obligatorio para cargar el archivo. | EUDR: data needed for the EUDR due diligence; not required to upload the file. |
| `manualFarm:fields:eudrNote` | EUDR: dato necesario para la debida diligencia EUDR. Puedes agregar la parcela sin él. | EUDR: data needed for the EUDR due diligence. You can add the farm without it. |

### Data shape, API contract, cross-stack wiring

N/A: no route, type or variable; the change consumes `eudr` and `eudrFieldIds`.

## Hazards (Step 2b), one entry per touched file

| File | Failure mode | Evidence |
|---|---|---|
| `components/reusable/EudrMark.tsx` (new) | A font size outside the six or an `outline` fails `typeScale.test.ts` / `focusRing.test.tsx`; a hard-coded color breaks "colors defined once". | CLAUDE.md, "Text uses only the six sizes", "Shared colors are defined once" |
| `manualFarm/ManualFarmModalForm.ts` | Reference rows were once parsed with the form's number rule; the form once accepted infinity. `fieldLabel` feeds the footer's missing line, so it must stay a string. | PR #304 (3fce9e11); PR #305; `ManualFarmModalForm.ts:218-235` |
| `manualFarm/ManualFarmFields.tsx` | Labels sit above their fields (`shrink`), and tests find inputs by label prefix (`ManualFarmModal.test.tsx:66-75`, `:826-832`): the mark goes after the label text, never before. Phones: the form fills a 375 px dialog. | PR #285 (ee8a8b55); PR #313 |
| `utils/geoAttributes.ts` | A fixed name always wins over a custom key, so names are claimed in order: don't reorder the construction. A language default of `"es"` once hid English labels. | PR #258 (e00c1fd1); `geoAttributes.ts:190-213` |
| `uploadData/GeoFileFieldsHelp.tsx` | Its tests compare whole cell texts (`GeoFileFieldsHelp.test.tsx:26-28`); they change with the behaviour. | cited lines |
| `locales/es/*.json`, `locales/en/*.json` | Translation parity fails on a key in one locale only. | `src/locales/locales.test.ts` |

## Risks / Trade-offs

- [The accessible name of a marked field ends with "EUDR".] → Intended: a screen reader hears the mark. Tests query by prefix, so they keep working.
- [The crop type's label is always rendered with `required` today (`ManualFarmFields.tsx:231`), even when the field is optional.] → Pre-existing, out of scope; left as is and reported.

## Signal tracing

N/A: no signal between pipeline stages.
