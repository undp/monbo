## Context

- The stage 2 page sends every loaded farm to the analysis: `performAnalysis(farmsData, …)`
  (`apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx:342-352`),
  which calls `analyzeLayers(data, maps, selectedCountry!)` (`:269`). The subset only filters what
  is shown afterwards (`apps/web/src/hooks/useVisibleDataForAnalysisPage.tsx:21-33`, comment:
  "analysis was done for all farms under the hood").
- `polygonsSubset` is `"all" | "valid"` (`apps/web/src/context/DataContext.tsx:46-48,58-61`),
  default `"valid"` (`:166-170`). The page counts the not-valid farms from
  `polygonsValidationResults` (`TerritorialAnalysisLayersPageContent.tsx:196-213`) and hands them
  to `SubsetBanner` (`:407-420`, `SubsetBanner.tsx:17-29`).
- A direct entry to stage 2 has no validation results: the banner only informs
  (`openspec/specs/territorial-analysis/spec.md`, "Direct entry without polygons"). Bad geometries
  are not detected there.
- `farmValidationViews` (`apps/web/src/utils/validationResults.ts:53-76`) already classifies each
  farm as `geometryError`, `validatedManually`, `overlap` or `ready`; any non-overlap inconsistency
  is a geometry error. `flag-farms-with-holes` makes `polygon_with_holes` one of them; EUDR-10's
  `point_area_over_limit` will be one too, with no change here.
- `validatePolygons(data, country)` (`apps/web/src/api/polygonValidation.ts:8-31`) sends
  `usageHeaders(country)`; `usageHeaders` accepts a module (`apps/web/src/utils/usageSession.ts:75-82`,
  `UsageModule` at `:38`).
- The flow state lives in module memory, not in storage (`DataContext.tsx:218-233`, `useKeptState`
  at `:257-268`): a new field in `territorialAnalysisParams` has no stale stored shape to migrate.

## Goals / Non-Goals

**Goals:**
- A farm with a geometry error never reaches `/layer_analysis/analyze`, in any subset or entry.
- The analysis records its excluded farms and their reason, for the report.
- The banner tells the user, before analysing, which farms will be left out.

**Non-Goals:**
- The report section listing them: `list-excluded-farms-in-report`.
- A notice on the stage 2 results page about excluded farms (possible follow-up).
- Changing the API's analysis (`None` for unmeasurable farms stays, as a defence).
- Showing overlaps on a direct entry, or turning the direct-entry validation into stage 1 results.

## Decisions

1. **`utils/analysisExclusions.ts` decides who is left out.**
   ```ts
   export type ExclusionReason =
     | { kind: "geometry"; inconsistency: GeometryInconsistency }
     | { kind: "overlap" };
   export interface ExcludedFarm { farmId: string; reason: ExclusionReason }
   export const analysisExclusions = (
     farms: FarmData[],
     validation: ValidateFarmsResponse | null,
     subset: PolygonsSubset
   ): ExcludedFarm[]
   ```
   Built on `farmValidationViews`, in upload order: `view.kind === "geometryError"` → geometry
   (always); `subset === "valid" && view.kind === "overlap"` → overlap. `null` validation → `[]`.
   One rule, used by the request, the banner counts and the report. Rejected: filtering inline in
   the page and again in the hook (two rules that drift).
2. **The exclusion is decided when the analysis runs and stored with its results.**
   `territorialAnalysisParams` gains `excludedFarms: ExcludedFarm[]` (initial `[]`), set in the
   same `setTerritorialAnalysisParams` call as the subset and layers
   (`TerritorialAnalysisLayersPageContent.tsx:275`). `useVisibleDataForAnalysisPage` hides exactly
   those farms instead of re-deriving the subset from the current statuses. Rejected: keep
   recomputing from `polygonsValidationResults` — a manual validation toggled after the analysis
   would then show a farm that has no results.
3. **Direct entry validates inside `performAnalysis`.** `const validation =
   polygonsValidationResults ?? (await validatePolygons(data, selectedCountry, "deforestation-analysis"));`
   then `analysisExclusions(data, validation, polygonsValidationResults ? subset : "all")`. The
   response is not stored in `polygonsValidationResults`, so the banner and "Ver polígonos" keep
   their direct-entry behaviour. A failure goes to the existing catch: the analysis error snackbar
   and back to the form. The same `isCurrent()` check guards the validation response. Rejected:
   making `/layer_analysis/analyze` report geometry errors (a contract change for a rule the web
   already has); leaving direct entry out (F10 would come back as "Sin dato").
4. **`validatePolygons` takes an optional `module`**, passed to `usageHeaders(country, module)`, so
   the extra validation is told apart from a stage 1 validation in the usage data.
5. **Nothing to analyse → no request.** If `data` minus the excluded farms is empty, the page
   shows a snackbar (`territorialAnalysis:uploadDataPage:noFarmsToAnalyze`), stops loading and
   returns to the form, like a failed analysis.
6. **The request's dedupe key includes the validation statuses.** The `serializedData` key
   (`TerritorialAnalysisLayersPageContent.tsx:323-336`) adds
   `polygonsValidationResults?.farmResults.map(({ farmId, status }) => [farmId, status])`, so a
   manual validation changed since the last request re-runs it.
7. **Banner.** `SubsetBanner` gets `geometryErrorIds: string[]`. With "all": `allCount` and the
   count are `farms − geometry errors`, and the left-out line names `geometryErrorIds` with a new
   `leftOutGeometry` text. With "valid": unchanged (`notValidIds` already includes geometry
   errors). Without validation: the `unvalidated` text gains a sentence saying that polygons with a
   geometry error will be left out.

### API contract / data shape

N/A on the API: no route changes. Web state shape: `territorialAnalysisParams.excludedFarms`
(above), in memory only.

### Signal tracing — `excludedFarms`

- **Emitter:** `performAnalysis` in `TerritorialAnalysisLayersPageContent.tsx`, from
  `analysisExclusions`.
- **Consumer:** `useVisibleDataForAnalysisPage` (hides them from results, map and report farm
  list); `list-excluded-farms-in-report` (the report section).
- **State change:** the farms are absent from the analysis request and from
  `territorialAnalysisResults`.
- **External record:** the banner before the analysis; the report section (next change). The
  usage event of the analysis counts only the analysed farms (the request's size).

## Hazards (Step 2b)

- `TerritorialAnalysisLayersPageContent.tsx`: stale-response and recalculation races are guarded
  by `latestRequestRef`, `prevDataRef` and `isCurrent()` (`:253-299`, `:316-352`); the awaited
  validation adds a second await that must be guarded the same way. The draft/analysed split
  (spec "The page's choices are a draft until analysed") must hold: `excludedFarms` is written only
  on success.
- `TerritorialAnalysisLayersPageContent.test.tsx`: mocks only `@/api/layerAnalysis` (`:28`); the
  direct-entry tests need `@/api/polygonValidation` mocked too, or they would call `fetch`
  (`CLAUDE.md`, Testing: mock `@/api/*`, never `fetch`).
- `DataContext.tsx`: `territorialAnalysisParams` is reset on start-over (`:389`) and spread in the
  context value (`:697-700`); the new field must survive both. `src/test/renderWithData.tsx:19`
  builds the params for tests and needs the field.
- `useVisibleDataForAnalysisPage.tsx`: the report and the results page both read it
  (`ReportPageContent.tsx:30`, `ReportContext.tsx:215`); changing its filter changes both, which is
  intended.
- `SubsetBanner.tsx`: no known failure mode; keyboard handling of the radio group (`ARROWS`) must
  stay.
- `api/polygonValidation.ts`: no known hazard; the new argument is optional.
- `locales/{es,en}/territorialAnalysis.json`: parity test.
- `utils/analysisExclusions.ts`: new file, no history.

## Risks / Trade-offs

- [Direct entry pays one more request before the analysis] → It is small next to the analysis, and
  it is the only way to know the geometry errors without changing the API.
- [The usage dashboard counts a validation event on a direct entry] → Tagged with the
  `deforestation-analysis` module, so it can be told apart.
- [Users who analysed "all" to see "Sin dato" rows lose them] → The banner names the excluded
  farms before the analysis and the report lists them with the reason.

## Migration Plan

None: in-memory state only.
