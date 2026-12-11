## Context

The cover (`CoverPage`, `apps/web/src/utils/report/sections.tsx`) has, in order:

- the photo box, absolute over the top 46% (`styles.coverImageBox`, `styles.ts:24-30`), with
  a navy shade over its top 110 pt (`coverImageShade`, `:37-45`) and its caption;
- the top bar, absolute at `top: 28`, a row with `space-between` (`coverTopBar`,
  `styles.ts:55-63`), holding the logos (`coverBrand`) and the ID text
  (`sections.tsx:257-261`): `${t("reportGeneration:coverPage:analysisNumber").toUpperCase()} ${run.id}`,
  styled `coverAnalysisNumber` (8 pt, weight 400, letter spacing 1.2; `styles.ts:82-86`);
- the navy block, absolute from `top: "46%"` with `padding: 36` (`coverBlock`,
  `styles.ts:87-94`), opening with the title View (`sections.tsx:265-273`).

The footer of every other page prints
`${t("reportGeneration:traceability:analysisId")}: ${runId}` (`sections.tsx:118-128`), and the
PDF's subject uses the same key (`report.tsx:135`). The keys: `coverPage.analysisNumber`
("Análisis N°" / "Analysis No.", `reportGeneration.json:91`) and
`traceability.analysisId` ("ID del análisis" / "Analysis ID", `:152`).

Tests that pin today's wording or position: `report.test.tsx:164, 219, 331, 1244, 1342,
1352, 1362-1367, 1528`; `reportAcceptance.test.tsx:289`. Layout tests already measure
printed lines with `layoutPages` + `printedLines` (`src/test/pdfLayout.tsx:27, 65`), each
line with `page`, `text`, `top`, `bottom`.

The in-app documentation says "El ID del análisis" (`content/documentation/es/limits.md:17`).

The sample reports (`public/files/examples/{es,en}/`) are made by the app itself, through
the browser, following `public/files/examples/README.md` → "Regenerating the sample report"
(API without the Maps key, the web with a satellite limit below 5 and
`NEXT_PUBLIC_DOWNLOAD_GEOJSON_URL` pointing at production's API from the repository variable
`SAMPLE_REPORTS_API_URL`). `sampleReports.test.ts` checks their GeoJSON links against that
variable.

## Goals / Non-Goals

**Goals:** the cover's ID is readable, in the navy block's top left, labelled the same as
on every other page; the Spanish label is "ID de análisis" everywhere.

**Non-Goals:** the cover's photo, title, categories and details row; the footer's layout;
`docs/` (the documenter updates `docs/onboarding.md`, which describes the cover).

## Decisions

### 1. One label key: `traceability.analysisId`

The cover reuses the footer's key, upper-cased like the cover's other labels
("FECHA DEL ANÁLISIS", "VERSIÓN DE MONBO"), followed by a space and the ID, without the
footer's colon. `coverPage.analysisNumber` is deleted from both locales. **Rejected:** a
second key with the same words: two strings that must always agree.

### 2. The ID is the navy block's first child

A `Text` placed before the title View inside `coverBlock`, styled `coverAnalysisId`
(replacing `coverAnalysisNumber`): 9 pt, weight 500, letter spacing 1.2, white at 0.8
opacity, `marginBottom: 16`. It inherits the block's left padding (36 pt, aligned with the
title and the logos). The text sizes of `utils/report/` are exempt from the type scale
(`CLAUDE.md`, Code conventions → Web). **Rejected:** absolute positioning at the block's
corner. The flow position keeps it above the title however long the title gets.

### 3. Regenerate the samples in this change, by the documented browser procedure

The cover change makes both samples stale, and the README says to regenerate them
whenever the cover changes. They need a running API and web and a browser, so this task is
done by the orchestrator in its own thread, not by a coder subagent (the deviation is
declared in the PR's execution line). The batch's other changes don't alter the report's
text (`reportGeneration.json` has no "finca"), so the samples generated here are final for
the batch.

## Data shape / API contract / cross-stack wiring

N/A: a PDF rendered in the browser; no route or model changes.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `src/utils/report/sections.tsx` | The cover's other tests check its text and layout (associations clear of the title) | `report.test.tsx:161-215`; cover redesigned in #231 |
| `src/utils/report/styles.ts` | Moving the text into the block pushes the title down; long association lists must still fit on one page | `report.test.tsx:186-215` |
| `src/locales/{es,en}/reportGeneration.json` | Deleting `coverPage.analysisNumber` from one locale only fails the parity test | `src/locales/locales.test.ts` |
| `src/utils/report.test.tsx`, `src/utils/reportAcceptance.test.tsx` | Assert the old wording and "at the top right" | lines in Context |
| `src/content/documentation/es/limits.md` | Shared with `parcela-in-spanish-in-app-docs` (which leaves line 17 alone) | `limits.md:17` |
| `public/files/examples/{es,en}/*.pdf` | Regenerated with a local GeoJSON link or a satellite photo breaks `sampleReports.test.ts` or Google's terms | `public/files/examples/README.md` |

## Risks / Trade-offs

- [The regenerated sample differs in more than the cover: data, dates, Monbo version] →
  expected; it's the app's current output. Check the README's points 7 and 8.

## Signal tracing

N/A: no signal is introduced.
