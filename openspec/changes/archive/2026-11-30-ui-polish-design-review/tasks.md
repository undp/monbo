Groups 1, 2 and 3 are mutually disjoint in files. Mutant commands run from the repository root
with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`;
each `--find` literal is the code design.md prescribes. If the final code spells it differently,
use the equivalent single-site edit and record it in your report.

## 1. Icon-only download on the results pages

Files: apps/web/src/components/reusable/DownloadButton.tsx, apps/web/src/components/reusable/DownloadButton.test.tsx

- [x] 1.1 Fix tripwire, written first and observed red: in `DownloadButton.test.tsx`, replace
      "is named by its text in %s" (`:23-29`) with an `it.each` over `es`/`en` ("Descargar",
      "Download"): the button found with `getByRole("button", { name: label })` has
      `textContent === ""` and contains an `svg`. Red pre-change (its text is "Descargar").
      Mutant (post-change):
      `--file apps/web/src/components/reusable/DownloadButton.tsx --find '<DownloadRoundedIcon />}' --replace '<DownloadRoundedIcon />}{label}' --test apps/web/src/components/reusable/DownloadButton.test.tsx`.
- [x] 1.2 Regression guard (same file): the name comes from the button itself, not from the
      tooltip's wrapper — `getByRole("button", { name: "Descargar" })` is the element with
      `aria-haspopup="true"`. Mutant:
      `--file apps/web/src/components/reusable/DownloadButton.tsx --find 'aria-label={label}' --replace '' --test apps/web/src/components/reusable/DownloadButton.test.tsx`.
- [x] 1.3 Regression guard (same file): hovering the button (`fireEvent.mouseOver`) shows a
      `tooltip` whose text is "Descargar". Mutant:
      `--file apps/web/src/components/reusable/DownloadButton.tsx --find 'title={label}' --replace 'title=""' --test apps/web/src/components/reusable/DownloadButton.test.tsx`.
- [x] 1.4 Implement design.md Decision 1 in `DownloadButton.tsx`. Keep "lists the formats and
      downloads the chosen one" (`:31-37`) green unchanged; update the component's doc comment.

## 2. White icon on the green counter chip

Files: apps/web/src/components/page/territorialAnalysis/NoObservationsCounterChip.tsx, apps/web/src/components/page/territorialAnalysis/NoObservationsCounterChip.test.tsx

- [x] 2.1 Fix tripwire, written first and observed red: in `NoObservationsCounterChip.test.tsx`,
      render inside `ThemeProvider theme={theme}` and `I18nextProvider` (es), in one `render`, two
      chips with `count={3}` and `category={makeCategory()}` (from `@/test/factories`), the second
      with `sx={{ marginLeft: 2 }}` as `ResultsMapSelector.tsx:84-90` passes it. Assert that the
      computed `color` of every `.MuiChip-icon` is `rgb(255, 255, 255)`. Planning measured
      `rgb(97, 97, 97)` for the second icon on the pre-change tree. Mutant (post-change):
      `--file apps/web/src/components/page/territorialAnalysis/NoObservationsCounterChip.tsx --find '"& .MuiChip-icon": { color: "inherit", fontSize: 14 },' --replace '"& .MuiChip-icon": { fontSize: 14 },' --test apps/web/src/components/page/territorialAnalysis/NoObservationsCounterChip.test.tsx`.
- [x] 2.2 Implement design.md Decision 2. The three no-data tests (`:23-38`) stay green unchanged.

## 3. Report tooltip, one row per layer

Files: apps/web/src/components/page/reportGeneration/ReportFarmList.tsx, apps/web/src/components/page/reportGeneration/ReportPageContent.test.tsx

- [x] 3.1 Fix tripwire, written first and observed red: in `ReportPageContent.test.tsx`, replace
      the tooltip assertion at `:187` with: the open `tooltip` contains the text "Deforestación";
      `within(tooltip).getAllByRole("term")` texts are `["GFW", "TMF"]`;
      `getAllByRole("definition")` texts match `/^5\s?%$/` and equal "Libre de deforestación";
      the tooltip's `textContent` has no "·". Keep `:188-189` (`aria-labelledby` null,
      `aria-describedby` set). Red pre-change (no `term` role). Mutant (post-change):
      `--file apps/web/src/components/page/reportGeneration/ReportFarmList.tsx --find 'component="dd"' --replace 'component="span"' --test apps/web/src/components/page/reportGeneration/ReportPageContent.test.tsx`.
- [x] 3.2 Regression guard: the icon's accessible names (`:176-182`, `:194-196`) stay as they are.
      Mutant:
      `--file apps/web/src/components/page/reportGeneration/ReportFarmList.tsx --find 'findings: findings.join(", ")' --replace 'findings: findings.join(" · ")' --test apps/web/src/components/page/reportGeneration/ReportPageContent.test.tsx`.
- [x] 3.3 Implement design.md Decision 3 in `CategoryResultIcon`; update its doc comment and the
      example comment at `:45`.

## 4. Check

- [ ] 4.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass.
- [x] 4.2 `openspec validate ui-polish-design-review` passes.
