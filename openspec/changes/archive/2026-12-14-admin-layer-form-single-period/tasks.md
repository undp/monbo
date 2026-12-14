All paths are under `apps/web/`, and the commands run from `apps/web`. Groups 1 and 2 are disjoint, and group 3 writes only tests.

## 1. Form

Files: apps/web/src/interfaces/AdminLayer.ts, apps/web/src/components/page/admin/layerFormState.ts, apps/web/src/components/page/admin/LayerForm.tsx, apps/web/src/locales/es/admin.json, apps/web/src/locales/en/admin.json

- [x] 1.1 `AdminLayer.ts:14-21`: the exact `OPTIONAL_ATTRIBUTE_KEYS` line of design Decision 1. `layerFormState.ts`: `emptyAttributes` with the five keys, and `ALIAS_YEAR` and `validators.alias` (Decision 2; exact `const` line).
- [x] 1.2 `LayerForm.tsx`: `alias` validated with `validators.alias` and given the tab's `attributeHelp.alias` as `helperText`; the years get `helperText={t("admin:form:baselineHelp")}` / `comparedAgainstHelp`.
- [x] 1.3 Both `admin.json` (top-level `form` only): the keys and deletions of design Decision 3, and the new `noYears` wording.

## 2. Layers list

Files: apps/web/src/components/page/admin/layerPeriod.ts, apps/web/src/components/page/admin/adminLayerText.ts, apps/web/src/components/page/admin/AdminLayersPageContent.tsx

- [x] 2.1 `layerPeriod.ts` per design Decision 4 (exact lines). `AdminLayersPageContent.tsx:69-79`: `PeriodText` prints `current` or `coveragePeriodText(period, t, "cell") ?? "—"`, and its doc comment says so.
- [x] 2.2 `adminLayerText.ts`: the composed alias of Decision 4 (exact `return` line).

## 3. Tests

Files: apps/web/src/test/factories.ts, apps/web/src/components/page/admin/layerFormState.test.ts, apps/web/src/components/page/admin/layerPeriod.test.ts, apps/web/src/components/page/admin/adminLayerText.test.ts, apps/web/src/components/page/admin/AdminLayerPages.test.tsx, apps/web/src/components/page/admin/AdminCategoriesPageContent.test.tsx, apps/web/src/components/page/admin/CategoryForm.test.tsx

- [x] 3.0 `factories.ts`: `makeAdminLayer`'s alias becomes `"IDEAM"` in both languages (`:251`, `:261`). The expectations that read "IDEAM 2020-2023" follow: "IDEAM" in `AdminLayerPages.test.tsx:147`, `:170`, `:225-229`, `:286`, `:472`, `AdminCategoriesPageContent.test.tsx:117`, `:143`, `:247` and `CategoryForm.test.tsx:145-146`, unless the layer has the period of 3.5 (then "IDEAM 2021–2023"). `:131` is rewritten by 3.5. No other assertion changes.

- [x] 3.1 **Fix tripwire** (`layerFormState.test.ts`): `validators.alias("GFW 2021-2023")`, `("GFW 2023")` and `(" IDEAM 2100 ")` give `"admin:form:errors:aliasYear"`; `"Sentinel-2"`, `"MapBiomas C9"` and `"GFW"` give `true`; `""` gives `"admin:form:errors:required"`. Red before 1.1.
  Mutant: `falsify.mjs --file apps/web/src/components/page/admin/layerFormState.ts --find 'const ALIAS_YEAR = /(?<!\d)(?:19\d{2}|20\d{2}|2100)(?!\d)/;' --replace 'const ALIAS_YEAR = /(?!x)x/;' --test apps/web/src/components/page/admin/layerFormState.test.ts`
- [x] 3.2 **Fix tripwire** (`AdminLayerPages.test.tsx`, new): in the editor, typing "GFW 2021-2023" as the Spanish alias and pressing Save shows "Write only the acronym: the years come from the period" (page in English) and `updateAdminLayer` isn't called. Red before 1.1/1.2. Same mutant as 3.1, with `--test apps/web/src/components/page/admin/AdminLayerPages.test.tsx`.
- [x] 3.3 **Fix tripwire** (`AdminLayerPages.test.tsx`, new): the Spanish tab's panel has exactly 6 textboxes (Nombre, Alias, Cobertura, Fuente, Frecuencia de actualización, Consideraciones). No field is labelled Resolución, Fecha del contenido or Fecha de publicación. The alias field's description includes "Solo la sigla, sin años". Red before 1.1/1.3.
  Mutant: `--file apps/web/src/interfaces/AdminLayer.ts --find 'export const OPTIONAL_ATTRIBUTE_KEYS: OptionalAttributeKey[] = ["coverage", "source", "updateFrequency"];' --replace 'export const OPTIONAL_ATTRIBUTE_KEYS: OptionalAttributeKey[] = ["coverage", "source", "updateFrequency", "name"];'`
- [x] 3.4 **Fix tripwire** (`AdminLayerPages.test.tsx`, "shows the years only for a temporal category…" `:294-314` and a new case on a `deforestation` layer): `/Baseline year/` becomes `/Forest baseline year/`; a temporal layer shows "Forest baseline year" and "Last loss year", and the text "Reference forest. For the EUDR it is 2020: only later loss counts.". Red before 1.2/1.3.
  Mutant: `--file apps/web/src/locales/en/admin.json --find '"baseline": "Forest baseline year"' --replace '"baseline": "Baseline year"'`
- [x] 3.5 **Fix tripwire** (`AdminLayerPages.test.tsx:97-137`): give layer 1 `period_start: "2021-01-01"` and `period_end: "2023-12-31"`. Expect:
  - row 0's name cell is "IDEAM deforestationIDEAM 2021–2023" and its period "2021–2023";
  - layer 4 (non-temporal, no period) reads "Current";
  - layer 5 (temporal, no years, no period) reads "—";
  - a new layer 7 with years and no period reads "Not reported by the source";
  - "→" appears in no row.

  Red before 2.1/2.2.
  Mutant: `--file apps/web/src/components/page/admin/layerPeriod.ts --find 'periodStart: layer.period_start, periodEnd: layer.period_end,' --replace 'periodStart: null, periodEnd: null,'`
- [x] 3.6 **Fix tripwire** (`adminLayerText.test.ts`, new `describe("adminLayerText")`): the alias "GFW" with the period 2021–2023 reads "GFW 2021–2023"; without dates, "GFW"; the name is never composed; with no alias in either language, `#<id>`. Red before 2.2.
  Mutant: `--file apps/web/src/components/page/admin/adminLayerText.ts --find 'return key === "alias" ? layerLabel({ id: layer.id, name: null, alias: text, periodStart: layer.period_start, periodEnd: layer.period_end }, "short") : text;' --replace 'return text;'`
- [x] 3.7 **Regression guard** (`layerPeriod.test.ts`): rewrite `:14-40` for the new type. A layer with the period gives `{kind: "range", start: "2021", end: "2023"}`. A non-temporal layer without years or period gives `{kind: "current"}`. A layer whose category doesn't exist or is broken, without years or period, gives `{kind: "none"}`, never `current`.
  Mutant: `--file apps/web/src/components/page/admin/layerPeriod.ts --find 'if (category && !category.temporal) return { kind: "current" };' --replace 'if (!category || !category.temporal) return { kind: "current" };'`
- [x] 3.8 **Fix tripwire** (`AdminLayerPages.test.tsx`, new): the texts example modal shows "IDEAM" as the alias example and no "2020-2023", "Resolution", "Content date" or "Publish date". Red before 1.3.
  Mutant: `--file apps/web/src/locales/en/admin.json --find '"alias": "IDEAM",' --replace '"alias": "IDEAM 2020-2023",'`
- [x] 3.9 Run `pnpm exec vitest run src/components/page/admin src/locales src/config/typeScale.test.ts` and `pnpm run lint`.

## Must not

- Touch the API, `schema.d.ts`, the public views, `report/` or `docs/`.
- Strip or rewrite the alias the admin types.
- Change the editor's raster section or the categories and fields pages (their tests change only the alias text of 3.0).
