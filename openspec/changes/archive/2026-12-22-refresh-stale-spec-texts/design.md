## Context

The current texts, checked in this run:
- the validation notice is `polygonValidation:validationDone.allReady` / `someToReview`
  (`apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx:105-118`),
  "Validación lista: {{ready}}" (`apps/web/src/locales/es/polygonValidation.json:23-24`);
  "Datos analizados correctamente" (`apps/web/src/locales/es/common.json:77`) is still used, but
  only after the stage 2 analysis
  (`apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx:343`);
- the stage 2 upload page's button is `territorialAnalysis:uploadDataPage:chooseLayers`
  (`apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.tsx:179`),
  "Elegir capas" (`apps/web/src/locales/es/territorialAnalysis.json:12`);
- a skipped stage reads "Sin realizar · recomendado" (`apps/web/src/locales/es/flow.json:17`), and
  the spec already says so elsewhere (`openspec/specs/analysis-flow-stages/spec.md:76-78`).

## Goals / Non-Goals

**Goals:** the three texts match the app; `openspec validate --strict` and `openspec archive`
pass without `--skip-specs`.

**Non-Goals:** behaviour changes.

## Decisions

1. **`interface-style` and `analysis-flow-stages`: `MODIFIED`** with the whole requirement copied
   and only the stale words changed. The scenario "A notice after the validation" now says the
   validation finishes with every polygon ready, so "Validación lista: …" is the success notice
   whose green check the scenario describes.
2. **`results-data-table`: `REMOVED` + `ADDED`** under a new requirement name. OpenSpec 1.6.0
   refuses a `MODIFIED` block that drops an existing scenario ("current spec contains scenario(s)
   not present in the modified block: \"Sorting from the menu\""), so a scenario can't be renamed
   in place. Removing the requirement and adding it as "Column menus filter like a spreadsheet",
   with "No sorting in the menu", validates and archives (both tried on a scratch copy of
   `openspec/` on 2026-12-22). The new name also fixes the requirement's own name, which said the
   menus sort. Trade-off: the requirement moves to the end of the spec file.
   *Rejected:* `RENAMED` — it renames requirements only, not scenarios.
3. **The issue's acceptance criterion is narrowed**: "Datos analizados correctamente" remains a
   real notice (after the analysis), so the criterion is that no spec describes it as the
   **validation** notice.

## Risks / Trade-offs

- [The archive reorders `results-data-table`] → cosmetic; no other spec refers to the old name
  (checked with grep).

## Hazards (per touched file)

- `openspec/changes/refresh-stale-spec-texts/specs/*/spec.md` — a `MODIFIED` block missing any
  scenario of the live requirement aborts the archive (Decision 2); the blocks are copies of the
  whole live requirement. Evidence: issue #209, point 3; the scratch run above.
- No other known hazard.

## Data shape / API contract

N/A — specs only.

## Signal tracing

N/A — no signal introduced.
