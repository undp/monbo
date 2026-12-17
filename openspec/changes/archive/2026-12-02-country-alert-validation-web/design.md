## Context

- `validatePolygons` sends `{id, type, details}` per farm; the country goes only into the usage headers (`apps/web/src/api/polygonValidation.ts:8-25`). Its callers: the validation page and the direct-entry analysis (`apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx:291`).
- `FarmData.country` is the declared country of each farm (generated type, `apps/api/app/models/farms.py:74`).
- A row's status comes from `farmValidationViews` (`apps/web/src/utils/validationResults.ts:53-77`) and is drawn by `StatusCell` (`apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx:117-175`): a coloured chip with `statusText` and one action.
- `withoutFarm` rebuilds the response without a removed farm (`validationResults.ts:96-114`); `withFarmStatus` and `reconcileManualValidations` spread the response (`validationResults.ts:84-88, 193-229`), so they keep any new field.
- After `pnpm contracts` in `validate-farm-country-api`, `ValidateFarmsResponse` (`apps/web/src/interfaces/PolygonValidation.ts:5`) has a required `countryAlerts`, so every object literal of that type needs it (`apps/web/src/test/factories.ts:148-156` and the tests that build responses inline).
- The documentation's Spanish text is capped at 1,400 words counted with every details block closed (`apps/web/src/utils/documentation.test.ts:134-142`), so the new text goes inside `:::details[Más detalle: estados y nuevas cargas]` (`apps/web/src/content/documentation/es/validation.md:15-24`).

## Goals / Non-Goals

**Goals:** send the declared country; show each alert on its farm's row, with the approximate-border caveat; keep every status rule as it is.

**Non-Goals:** see the proposal.

## Decisions

### 1. Sending the country

`validatePolygons` maps `(farm) => ({ id: farm.id, type: farm.polygon.type, details: farm.polygon.details, country: farm.country })`; the tests pin the literal `country: farm.country`. `FarmData.country` is always set (the parse requires it), so no fallback to `selectedCountry`: a farm's declared country is its own.

### 2. One text helper, shared with the report

New `src/utils/countryAlerts.ts`:

- `export type CountryAlert = ValidateFarmsResponse["countryAlerts"][number]` (also re-exported from `interfaces/PolygonValidation.ts`).
- `countryAlertOf(alerts, farmId): CountryAlert | null`.
- `countryAlertText(alert, t)`: `outside_declared_country` with a code → `polygonValidation:countryAlert:outside` (`{{country}}`); with `null` → `polygonValidation:countryAlert:outsideNone`; `crosses_border` → `polygonValidation:countryAlert:crosses` with `countries` = `[alert.declaredCountry, ...alert.otherCountries].join(", ")` (literal pinned by the tests). Interpolated with `AS_TEXT` (`apps/web/src/utils/asText.ts:6`).
- `countryAlertNote(t)` → `polygonValidation:countryAlert:approximate`.

Codes, not country names: the acceptance criterion reads "fuera del país declarado (PE)", and codes keep the row short. The report (`country-alert-report`) reuses both functions.

Texts:

| key | es | en |
|---|---|---|
| `countryAlert.outside` | Fuera del país declarado ({{country}}) | Outside the declared country ({{country}}) |
| `countryAlert.outsideNone` | Fuera del país declarado (ningún país) | Outside the declared country (no country) |
| `countryAlert.crosses` | Cruza la frontera ({{countries}}) | Crosses the border ({{countries}}) |
| `countryAlert.approximate` | Límite aproximado (Natural Earth 1:50m) | Approximate border (Natural Earth 1:50m) |

### 3. The view and the row

- `FarmValidationView` gains `countryAlert: CountryAlert | null`, filled in `farmValidationViews`. `kind`, `status`, `geometryInconsistency` and `overlaps` are computed exactly as today: the alert is not an input to them.
- `withoutFarm` adds `countryAlerts: results.countryAlerts.filter((alert) => alert.farmId !== farmId),` (the tests pin `(alert) => alert.farmId !== farmId`).
- `StatusCell` renders, under the chip and its action, inside `{view.countryAlert && (` … `)}` (literal pinned by the tests): a line in `FLOW_COLORS.warn` with `WarningAmberRoundedIcon` (16 px) and `countryAlertText`, `fontSize` 12 (one of `config/typeScale.ts`'s sizes), wrapped in an MUI `Tooltip` whose title is `countryAlertNote`. The line has no action and doesn't stop the row's click.

Alternative rejected: a fifth `kind` ("country"). Kinds drive the tab, the sort, the filter and the single action; a farm can have an overlap and a country alert at once, and a kind would hide one of them.

### 4. Documentation

Inside the details block of "¿Cómo reviso los resultados?" (es and en), one bullet:

- es: "**Fuera del país declarado / Cruza la frontera:** la finca no está, o no está entera, en el país declarado, según límites aproximados (Natural Earth 1:50m). Es solo una alerta: no la deja no válida ni la saca del análisis, y sale en la ficha de la finca del reporte."
- en: "**Outside the declared country / Crosses the border:** the farm is not, or not entirely, in its declared country, by approximate borders (Natural Earth 1:50m). It is only an alert: the farm stays valid and in the analysis, and the alert appears on its sheet in the report."

The report sentence is true once `country-alert-report`, the next change of this batch, lands.

## API contract

N/A here: defined and generated in `validate-farm-country-api`. This change only sends `country` and reads `countryAlerts`.

## Data shape

N/A: no new state. The alerts live inside `polygonsValidationResults` (`DataContext`), which already holds the whole response.

## Signal tracing

Signal: the country alert.

- **Emitter:** the API's `countryAlerts` (`validate-farm-country-api`).
- **Consumer:** `farmValidationViews` → `StatusCell` shows it; nothing else changes behaviour.
- **State change:** none: status, tab, cards and analysis exclusions ignore it by design (answer 2(a)).
- **External record:** the row in module 1; the report in `country-alert-report`.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `src/api/polygonValidation.ts` | Tests must mock `@/api/*`, never `fetch`; the existing header test calls the real function with a stubbed fetch. | `CLAUDE.md`, "Testing"; `src/api/usageHeaders.test.ts:42` |
| `src/utils/validationResults.ts` | Several helpers assume "every non-overlap inconsistency is a geometry error"; mixing alerts into `inconsistencies` would exclude farms. This change keeps alerts in their own list. | `validationResults.ts:62-66, 198-201`; `analysisExclusions.ts:47-53` |
| `src/components/page/polygonsValidation/ValidationResultsTable.tsx` | Font sizes outside the six of `typeScale.ts` fail `config/typeScale.test.ts`; the row's click opens the detail, so a nested control must stop propagation. | `ValidationResultsTable.tsx:162-166`; `CLAUDE.md`, "Web" |
| `src/locales/{es,en}/polygonValidation.json` | A key in only one locale fails `locales.test.ts`. | `CLAUDE.md`, "Testing" |
| `src/content/documentation/{es,en}/validation.md` | The Spanish text is near the 1,400-word cap; text outside a details block counts. | `src/utils/documentation.test.ts:134-142` |
| `src/test/factories.ts` and inline fixtures | `tsc --noEmit` fails on any `ValidateFarmsResponse` literal without `countryAlerts`. | CI `pnpm exec tsc --noEmit` |
| `src/interfaces/PolygonValidation.ts`, `src/utils/countryAlerts.ts` | No known hazard. | — |

## Risks / Trade-offs

- [The approximate-border caveat only in a tooltip] → It is in the documentation and, in full, in the report; a visible second line on every alerted row would double their height.
- [Codes instead of names] → Matches the acceptance text; the report shows the declared country's name next to it.
