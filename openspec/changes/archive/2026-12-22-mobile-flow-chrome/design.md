## Context

All paths below are under `apps/web/src/`.

- **Stepper.** `components/page/flow/FlowStepper.tsx:126-141` lays the stages out with `gridTemplateColumns: { xs: "1fr", md: "auto 1fr auto 1fr auto" }`, so below 900 px they stack. Each stage shows a 38 px dot (`FlowStepper.tsx:34-35`), its name in 14 px and a state line in 12 px (`FlowStepper.tsx:146-170`). The progress bars are already hidden below `md` (`FlowStepper.tsx:78`). Done and skipped stages are `ButtonBase` (`FlowStepper.tsx:205-215`); current and locked stages are plain boxes (`FlowStepper.tsx:197-203`). The flow header renders on the server (spec `analysis-flow-stages`, "The flow header comes from the server"), so its layout must not need JS.
- **Step footer.** `components/page/flow/StepFooter.tsx:131-140` prints the counters and then the reason in one wrapping row; the actions box takes the full width below `sm` (`StepFooter.tsx:141-149`) and each action grows with `flex: { xs: 1, sm: "none" }` (`StepFooter.tsx:97`). At 375 px that makes three rows. The footer publishes its own height to `--monbo-step-footer-height` (`StepFooter.tsx:64-83`), which the snackbars and the sticky table footer read, so a shorter footer moves them down by itself. The report passes "Actualizar vista previa" as the outlined action (`components/page/reportGeneration/ReportActions.tsx:68-73`, `locales/es/reportGeneration.json:19`).
- **Methods.** `components/page/uploadData/FarmsUploadStep.tsx:476-480` lays the methods out with `xs: "1fr"`, `sm: 2 columns`, `lg: 4 columns`. `FarmsUploadStep.tsx:185` already reads `isPhone` with `useMediaQuery(theme.breakpoints.down("sm"))`. In `MethodButton.tsx:100-106` the description is a 12 px span inside the radio, so it is part of the radio's name today; the loaded pill is absolute at the top right (`MethodButton.tsx:107-125`).
- **Validation tabs.** `components/page/polygonsValidation/ValidationResultsTable.tsx:465-489` renders MUI `Tabs` without a `variant`, so they are `standard` and overflow.
- **Type scale.** Only 12, 14, 16, 20, 28 and 42 px are allowed (`config/typeScale.ts:2-3`, enforced by `config/typeScale.test.ts`).

## Goals / Non-Goals

**Goals:**
- At 375×812 the first method card shows within the first screen of the upload page.
- The step footer is at most two rows on a phone, and no label wraps.
- Nothing changes from 600 px up.

**Non-Goals:**
- No change to the page head ("Etapa 1 de 3 · Valida tus polígonos"), to the testing-environment notice or to the "Gratis" line.
- No change to the snackbars: they already sit above the footer (`context/SnackbarContext.tsx:132-135`).
- The 12 px state lines of the desktop stepper stay as they are (item A5 is covered on the phone by hiding them).

## Decisions

1. **Stepper, CSS only.** Below `sm`: the `ol` becomes `display: flex` with the stages in a row and `justifyContent: "space-between"`; each stage's text span gets the visually-hidden style unless the stage is current; the current stage's state line is visually hidden too. From `sm` to `md` the stacked list stays as it is. The visually-hidden style is a new export `VISUALLY_HIDDEN` in `components/page/flow/flowStyles.ts`, the same declarations as `components/page/landing/StepCard.tsx:204-212`, and `StepCard` imports it instead of its local copy. Done/skipped stages keep their `ButtonBase` with 4 px/8 px padding around the 38 px dot (`FlowStepper.tsx:178`), at least 46×46 px. Alternative rejected: hiding the stepper on phones and keeping only "Etapa 1 de 3" (the user chose the row).
2. **Footer, with `useMediaQuery`.** `StepFooter` is a client component rendered by the page bodies, which already wait for `GET /config` on the client, so a media-query hook causes no server mismatch. Below `sm`: if `reason` is set, the counters are not rendered; the actions get `whiteSpace: "nowrap"`. `StepFooterAction` gains an optional `shortLabel`, rendered instead of `label` below `sm`. Alternative rejected: CSS `display` breakpoints for the counters. They work, but the reason's `id` must stay single, and the hook makes the rule testable in jsdom.
3. **Report short label.** `ReportActions` passes `shortLabel: t("reportGeneration:actions.updatePreviewShort")`: "Actualizar" / "Update". The filled "Descargar reporte" keeps its label.
4. **Methods grid.** `gridTemplateColumns.xs` becomes `"repeat(2, minmax(0, 1fr))"`. `MethodButton` gets a `compact` prop, passed `isPhone`: the description span gets `VISUALLY_HIDDEN` and the pill becomes `position: static` under the title. Alternative rejected: removing the description from the DOM, which would change the radio's name on phones.
5. **Tabs.** `variant="scrollable"`, `scrollButtons="auto"`, `allowScrollButtonsMobile`. MUI scrolls the selected tab into view.

API contract: N/A, web only. Data shape: N/A. Cross-stack wiring: N/A.

## Risks / Trade-offs

- [A long Spanish stage name in the stepper row] → The row holds three 46 px buttons and one name: "Análisis territorial" at 14 px is about 140 px; 375 − 32 padding leaves room.
- [Hiding the counters when the button is off removes context] → That's the user's decision (22 Dec 2026): the reason is what blocks the user; the counters return as soon as the button turns on.
- [`useMediaQuery` returns `false` on the first client render] → The footer renders the desktop layout for one frame on a phone. Accepted: it is below the fold and the published height updates through the existing `ResizeObserver`.

## Hazards (Step 2b)

- `components/page/flow/FlowStepper.tsx`: server rendering and the 400 ms CSS entrance (#280, spec "The stepper shows progress with a staggered entrance"); a JS-driven layout would flash or break the server HTML check.
- `components/page/flow/flowStyles.ts`: shared by every flow page; only an export is added.
- `components/page/landing/StepCard.tsx`: its visually-hidden helper names the card's link for screen readers (`StepCard.tsx:126`, `:193`); moving it must keep both uses.
- `components/page/flow/StepFooter.tsx`: the published height feeds the snackbars and the sticky table footer (`StepFooter.tsx:64-83`); the reason's `id` is the filled button's `aria-describedby` (`StepFooter.tsx:88`), and the reason must keep that id when the counters are dropped.
- `components/page/reportGeneration/ReportActions.tsx`: no known hazard beyond the label.
- `components/page/uploadData/FarmsUploadStep.tsx`: the method order on phones (drawing first) and the arrow-key radio group (`FarmsUploadStep.tsx:471-472`, spec "The upload methods are a radio group"); the grid change must keep both.
- `components/page/uploadData/MethodButton.tsx`: the selected check over the icon (#280, A6) and the rejected pill colour (`MethodButton.tsx:121-124`).
- `components/page/polygonsValidation/ValidationResultsTable.tsx`: the tab is kept in the URL (`hooks/useValidationTab.ts`, #280); only the `Tabs` props change.
- `locales/{es,en}/reportGeneration.json`: parity test (`locales/locales.test.ts`).

## Signal tracing

N/A: the change introduces no signal between stages.
