## Context

- `utils/validationResults.ts:250-262`: `ValidationKpi = "ready" | "overlap" | "error"` and
  `countsInKpi(view, kpi)`: ready = not `NOT_VALID`; overlap = `NOT_VALID` with overlaps; error =
  `NOT_VALID` with a geometry inconsistency; a farm with both counts in both.
- `:264-293`: `ValidationTab = "valid" | "inconsistent"`, `VALIDATION_TABS`, `validationTabOf`
  (one tab per farm), `parseValidationTab`, `countByTab`, `defaultValidationTab`.
- `:296-317`: `countByKind` (ready / review / error, each farm once), uses
  `validationTabOf(view) === "valid"` (`:309`); consumed by the results footer
  (`PageFooter.tsx:24-31`).
- `ValidationKpis.tsx:32-65`: the three cards, in the order ready, overlap, error, counting with
  `countsInKpi`.
- `hooks/useValidationTab.ts:15-34`: the tab in `?status=`, default from the data.
- `ValidationResultsTable.tsx:57-58` (`TABS`, `tabId`), `:260-267` (filter by `validationTabOf`,
  `countByTab`), `:405-412` (row "Deshacer" notice `movedToInconsistent`), `:488-494` (empty text:
  `emptyValid` or `emptyInconsistent`), `:506-528` (MUI `Tabs`; labels
  `polygonValidation:results:tabs:${value}`), `:532` (`tabpanel` labelled by the tab id).
- `FarmOverlapsModal.tsx:87-91`: the modal's notices `movedToInconsistent` / `movedToValid`.
- `PolygonsValidationUploadDataPageContent.tsx:96-115`: the "Validación lista" notice from
  `countByTab(...)` (`counts.valid`, `counts.inconsistent`).
- `SubsetBanner.tsx:44-46, 92-103`: "Validarlos ahora" pushes `/polygons-validation?status=inconsistent`;
  `leftOut` are the `NOT_VALID` ids (overlap or error).
- Locales (`polygonValidation.json`, es and en mirror the same lines): `manualValidation` `:30-33`,
  `kpis` `:70-74`, `results.tabs` `:83-86`, `emptyValid`/`emptyInconsistent` `:87-88`,
  `export.validSheet`/`inconsistentSheet` `:18-21` (the Excel sheets; unchanged).
- Tests pinning the old names: `ValidationResultsTable.test.tsx:165-166, 202-204, 232, 402-414, 433,
  469, 512-522, 562`; `validationResults.test.ts:91, 139, 439-457, 491-502`;
  `SubsetBanner.test.tsx:41, 53`. `LanguageMenu.test.tsx:40` uses `?status=valid` only as a query
  it must keep: it stays.
- A farm with both an overlap and a geometry error offers no manual validation (it's a geometry
  error first, spec "The status says what the farm needs"; `reconcileManualValidations` refuses it,
  `:220-228`), so only overlap-only farms move between "Listos" and "Superpuestos".

## Goals / Non-Goals

**Goals:** the tabs read and count exactly like the cards; the notices and empty states use the
same words.

**Non-Goals:** Excel sheets, cards, statuses, footer, export.

## Decisions

### 1. The tabs are the cards

`ValidationTab` becomes an alias of `ValidationKpi` (`"ready" | "overlap" | "error"`);
`VALIDATION_TABS = ["ready", "overlap", "error"]`. `validationTabOf` is deleted (a farm can be in
two tabs); the table filters with `countsInKpi(view, tab)`. `countByTab` returns
`Record<ValidationTab, number>` with `countsInKpi`, so tab and card numbers can't drift.
`defaultValidationTab`: `"overlap"` if any farm counts in it, else `"error"` if any, else `"ready"`.
`parseValidationTab` accepts only the three values. `countByKind` swaps `validationTabOf(view) ===
"valid"` for `countsInKpi(view, "ready")` (same result). **Rejected:** keeping each farm in one tab
(a farm with both problems would vanish from one of the two lists its cards count it in); one
"Con problemas" tab (doesn't match the cards, the review's point).

### 2. The validation notice counts each farm once

`PolygonsValidationUploadDataPageContent` uses `countByKind`: `ready` for the ready count and
`review + error` for the "por revisar" count (each `NOT_VALID` farm once, as today). **Rejected:**
summing the tab counts (double-counts farms with both problems).

### 3. Texts

| key (`polygonValidation`) | es | en |
|---|---|---|
| `results.tabs.ready` | `Listos ({{amount}})` | `Ready ({{amount}})` |
| `results.tabs.overlap` | `Superpuestos ({{amount}})` | `Overlapping ({{amount}})` |
| `results.tabs.error` | `Con error de geometría ({{amount}})` | `With a geometry error ({{amount}})` |
| `results.empty.ready` | `No hay polígonos listos.` | `There are no ready polygons.` |
| `results.empty.overlap` | `No hay polígonos superpuestos.` | `There are no overlapping polygons.` |
| `results.empty.error` | `No hay polígonos con error de geometría.` | `There are no polygons with a geometry error.` |
| `manualValidation.movedToReady` | `{{id}} pasó a Listos` | `{{id}} moved to Ready` |
| `manualValidation.movedToOverlap` | `{{id}} volvió a Superpuestos` | `{{id}} moved back to Overlapping` |

The old keys `results.tabs.valid|inconsistent`, `results.emptyValid|emptyInconsistent`,
`manualValidation.movedToValid|movedToInconsistent` are deleted from both locales. `export.*` stays.

### 4. The subset banner opens the default tab

`SubsetBanner` pushes `localizedPath("/polygons-validation", i18n.language)`: no `status`, so the
default rule opens "Superpuestos" or "Con error de geometría". **Rejected:** `?status=overlap` (wrong
when every left-out polygon has a geometry error).

## Data shape / API contract / cross-stack wiring

N/A: web-only grouping of the validation response; no route or model changes. The URL's `status`
values change (`ready|overlap|error`); old values fall back to the default tab.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `src/utils/validationResults.ts` | `countByKind` feeds the footer's three numbers; changing its "ready" test must keep each farm counted once | `:296-317`; `PageFooter.tsx:24-31`; spec "The validation results page's footer counts the farms" |
| `src/hooks/useValidationTab.ts` | The tab and the search share the URL; switching tabs must keep `search` | `useValidationTab.ts:24-31`; `ValidationResultsTable.test.tsx:232` |
| `src/components/page/polygonsValidation/ValidationResultsTable.tsx` | Filters and sort must last across tabs; the tabpanel is labelled by the tab id | spec "The results table lists the selected tab's farms"; `:532`; last touched by #233, #225, #224 |
| `src/components/page/polygonsValidation/FarmOverlapsModal.tsx` | The modal stays open while the farm changes tab | spec "Reviewing a farm's overlaps" |
| `src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx` | Also edited by `confirm-before-dropping-analysis` (next change); this change only touches the notice's counts (`:96-115`) | — |
| `src/components/page/territorialAnalysis/SubsetBanner.tsx` | Its link was the only producer of `?status=inconsistent` | `SubsetBanner.tsx:100`; #212 |
| `src/locales/{es,en}/polygonValidation.json` | Deleting a key from one locale fails parity; Spanish says "polígonos"/"parcela", never "finca" | `locales/locales.test.ts:63-65` |
| `openspec/specs/site-navigation` | Its scenario uses `?status=valid` as an example query that the language switch keeps; still true, not modified | `site-navigation/spec.md:90-92` |

## Risks / Trade-offs

- [The three tab counts can add up to more than the farms] → intended: they repeat the cards, which
  already do; the notice and the footer still count each farm once.

## Signal tracing

N/A: no signal is introduced (the URL's `status` is page state, read only by the same page).
