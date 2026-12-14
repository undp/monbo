## Context

Fourth of five changes. It follows `layer-texts-contract` (the API accepts only name, alias,
coverage, source and update frequency, and refuses an alias with a year) and
`layer-label-from-period` (`layerLabel` composes "<alias> <years>", and `coveragePeriod` /
`coveragePeriodText` have no content kind). User decisions:

- 4: the years stay, renamed and explained.
- 6: reject an alias with a year in the form too, with "Escribe solo la sigla: los años salen del
  período".
- 7(a): the labels and help texts below.
- 7(b): the list shows the public period and the composed alias.

Code as it is today:

- `LayerForm.tsx`:
  - `LanguageFields` (`:118-139`) renders `name`, `alias` and `OPTIONAL_ATTRIBUTE_KEYS`, labelled
    from the tab's own locale (`TAB_LABELS`, `:57-61`); only name and alias are required (`:128`);
  - the years (`:294-316`) use `t("admin:form:baseline")` / `comparedAgainst`;
  - `FormTextField` shows `helperText` unless there is an error (`:113`).
- `layerFormState.ts`: `emptyAttributes` (`:29-38`), `toFormValues` (`:40-66`), `toLayerInput`
  (`:73-105`, which copies only `OPTIONAL_ATTRIBUTE_KEYS`) and `validators` (`:160-186`, whose
  messages are translation keys).
- `AdminLayer.ts:12-21`: `OPTIONAL_ATTRIBUTE_KEYS` lists six keys. `LayerTextsExampleModal.tsx:12-14,
  45-56` renders one row per `["name", "alias", ...OPTIONAL_ATTRIBUTE_KEYS]` from
  `admin:form:example:hints|values`.
- Layers list:
  - `PeriodText` (`AdminLayersPageContent.tsx:69-79`) prints "baseline → compared", "Current" or
    "—" from `layerPeriod`;
  - `layerPeriod` is defined at `layerPeriod.ts:9-28`;
  - the alias under the name is `layerText(layer, "alias", language)` (`:281`), also used for the
    switch label, the toasts and the trash (`:169`, `:202`, `:307-358`, `:382`).
- `adminLayerText` (`adminLayerText.ts:10-17`) returns the raw attribute, with a fallback to the
  other language and then `#id`.
- Locales (`admin.json`, es and en):
  - `form.baseline` / `form.comparedAgainst` (`:378-379`);
  - `form.attributes` (`:387-396`) with `resolution`, `contentDate` and `publishDate`;
  - `form.example.hints` (`:406-416`) and `form.example.values` (`:417-427`), whose alias is
    "IDEAM 2020-2023";
  - `form.errors` (`:435-448`).
- Tests:
  - `AdminLayerPages.test.tsx:97-137` expects "IDEAM deforestationIDEAM 2020-2023" and "2020 →
    2023";
  - `:294-314` looks for `/Baseline year/`;
  - `layerPeriod.test.ts:14-40` expects `{kind: "years"}`;
  - `adminLayerText.test.ts` covers only the category helpers.

## Goals / Non-Goals

**Goals:** one field per datum in the form, years that say what they are, and a list that names
and dates layers like the public app.

**Non-Goals:** changing the years' role or validation; the editor's raster section; the API.

## Decisions

### 1. The form's text fields

`AdminLayer.ts`:
`export const OPTIONAL_ATTRIBUTE_KEYS: OptionalAttributeKey[] = ["coverage", "source", "updateFrequency"];`
(exact). `emptyAttributes` keeps the same five keys. `LanguageFields` and the example modal follow
on their own.

### 2. The alias rule in the form

In `layerFormState.ts`:

```ts
// The API's rule (`alias_year_problem`): the years come from the coverage period.
const ALIAS_YEAR = /(?<!\d)(?:19\d{2}|20\d{2}|2100)(?!\d)/;
```

(the `const` line is exact), and in `validators`:

```ts
alias: (value: string) => {
  const required = validators.required(value);
  if (required !== true) return required;
  return !ALIAS_YEAR.test(value) || "admin:form:errors:aliasYear";
},
```

`LanguageFields` uses `validators.alias` for `alias` (and `validators.required` for `name`), and
gives the alias field `helperText={labels.attributeHelp.alias}` in the tab's language.
**Rejected:** silently stripping the years on save. The admin would never learn the rule, and the
API refuses them anyway.

### 3. Years renamed and explained

The keys `form.baseline` and `form.comparedAgainst` are relabelled, and the new keys
`form.baselineHelp` and `form.comparedAgainstHelp` are added. Each year field gets `helperText`
with its help.

| key | es | en |
|---|---|---|
| `form.baseline` | Año de línea base del bosque | Forest baseline year |
| `form.baselineHelp` | Bosque de referencia. Para la EUDR es 2020: solo cuenta la pérdida posterior. | Reference forest. For the EUDR it is 2020: only later loss counts. |
| `form.comparedAgainst` | Último año de pérdida | Last loss year |
| `form.comparedAgainstHelp` | Último año con pérdida que incluye el raster. El período que muestra la app sale de Inicio y Fin del período. | Last year with loss in the raster. The period the app shows comes from the period start and end. |
| `form.attributeHelp.alias` | Solo la sigla, sin años (p. ej. GFW). La app agrega los años del período: GFW 2021–2023. | Only the acronym, without years (e.g. GFW). The app adds the period's years: GFW 2021–2023. |
| `form.errors.aliasYear` | Escribe solo la sigla: los años salen del período | Write only the acronym: the years come from the period |
| `form.example.hints.alias` | Sigla, sin años: la app agrega los años del período. | Acronym, without years: the app adds the period's years. |
| `form.example.values.alias` | IDEAM | IDEAM |

Delete `resolution`, `contentDate` and `publishDate` from `form.attributes`, `form.example.hints`
and `form.example.values` in both files. `noYears` (`:453`) says "año de línea base ni último año
de pérdida" / "forest baseline year or last loss year".

### 4. The list: public period and composed alias

`layerPeriod.ts`:

```ts
export type LayerPeriod = CoveragePeriod | { kind: "current" };

export const layerPeriod = (
  layer: Pick<AdminLayer, "baseline" | "compared_against" | "period_start" | "period_end" | "category_id" | "category_issue">,
  categories: AdminCategories | null
): LayerPeriod => {
  const period = coveragePeriod({ periodStart: layer.period_start, periodEnd: layer.period_end, baseline: layer.baseline, comparedAgainst: layer.compared_against });
  if (period.kind !== "none") return period;
  const category = layer.category_issue
    ? undefined
    : categories?.categories.find(({ id }) => id === layer.category_id);
  if (category && !category.temporal) return { kind: "current" };
  return period;
};
```

The `const period` line and the `if (category && !category.temporal)` line are exact.
`PeriodText` prints `t("admin:layers:period:current")` for `current`, else
`coveragePeriodText(period, t, "cell") ?? "—"`.

`adminLayerText`'s `layer` becomes `Pick<AdminLayer, "id" | "attributes" | "period_start" | "period_end">`.
It finds `text` as today (language, other language), returns `` `#${layer.id}` `` when there is
none, and otherwise:

```ts
return key === "alias" ? layerLabel({ id: layer.id, name: null, alias: text, periodStart: layer.period_start, periodEnd: layer.period_end }, "short") : text;
```

(exact). Every alias the list shows (row, switch, toasts, trash, delete modal) is composed. The form
reads the raw attribute through `toFormValues`, so the admin still edits "GFW".

## Data shape / API contract

N/A: no contract change here; the body the form sends loses three optional keys, matching
`layer-texts-contract`.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `src/components/page/admin/LayerForm.tsx` | Each tab labels its fields in its own language (`TAB_LABELS`); the alias help must come from the tab's locale, not `t` | `:57-61, 118-139`; layer-administration "Admin UI" |
| `src/components/page/admin/layerFormState.ts` | A `PUT` replaces the layer, so `toLayerInput` must keep sending every field it sends today | `:96-104`; #210 |
| `src/components/page/admin/layerPeriod.ts` | A layer whose category doesn't resolve must never read "Current" | `:21-27`; `layerPeriod.test.ts` |
| `src/components/page/admin/adminLayerText.ts` | Names with `'` or `&` are shown as typed (`AS_TEXT`); composing must not escape them | `AdminLayerPages.test.tsx:443-534`; #280 |
| `src/components/page/admin/AdminLayersPageContent.tsx` | Accessible names of the switch, pencil and trash embed the alias; tests find controls by them | `:307-358`; `AdminLayerPages.test.tsx:208-290` |
| `src/locales/{es,en}/admin.json` | Parity; `form` exists under three parents (layers, categories, fields): edit the top-level `form` only; Spanish says "parcela" | `locales.test.ts`; archived `admin-layer-and-field-labels` hazards |

## Risks / Trade-offs

- [Tests that find controls by "IDEAM 2020-2023"] → this change makes `makeAdminLayer`'s alias
  "IDEAM" (`factories.ts:251`, `:261`), a value the API now accepts, so with no period the composed
  alias is "IDEAM". The assertions that read it move with it: `AdminLayerPages.test.tsx:131`,
  `:147`, `:170`, `:225-229`, `:286`, `:472`, `AdminCategoriesPageContent.test.tsx:117`, `:143`,
  `:247` and `CategoryForm.test.tsx:145-146`.

## Signal tracing

N/A: no signal is introduced.
