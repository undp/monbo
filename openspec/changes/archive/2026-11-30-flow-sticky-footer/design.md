## Context

- **The white bar exists.** `FlowBottomBar` (`apps/web/src/components/page/flow/FlowBottomBar.tsx:18-43`)
  is `position: "sticky"`, `bottom: 0` (`:21-22`), breaks out to the viewport with
  `marginX: "calc(50% - 50vw)"` / `paddingX: "calc(50vw - 50%)"` (`:24-25`), hugs the page's edge
  with a negative `marginBottom` matching `FlowPage`'s bottom padding (`:27`, `FlowPage.tsx:16`),
  has `minHeight: 72` (`:28`), and lays out `children` at the left and `action` at the right
  (`:40-41`). It works because `FlowPage` clips with `overflowX: "clip"` instead of `hidden`
  (`FlowPage.tsx:17-20`). It is used by the upload step (`uploadData/FarmsUploadStep.tsx:450-488`)
  and the layers page (`territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx:469-505`).
- **The green card.** `NextStageCard` (`flow/NextStageCard.tsx:23-104`) is a `section` named
  "Siguiente etapa" (`:28-29`) on `nextStageBackground` (`:38`, `flowStyles.ts:68`), with the stage
  number in a dashed circle (`:44-60`), the eyebrow, an `h3` title, a description and a white
  "Continuar" (`:85-101`). It is rendered by `polygonsValidation/PageFooter.tsx:25-34` (→
  `/territorial-analysis/layers`) and `territorialAnalysis/PageFooter.tsx:14-21` (→
  `/report-generation`), each the last child of its page's `FlowPage`
  (`app/[locale]/polygons-validation/page.tsx:60`, `app/[locale]/territorial-analysis/page.tsx:48`).
- **Sizes.** `RESULTS_SECTION_HEIGHT` is `"max(420px, calc(100vh - 64px - 120px))"`
  (`flow/flowLayoutSizes.ts:9`); stage 1's section uses it as its `maxHeight`
  (`polygonsValidation/ValidationResultsTable.tsx:398`), and stage 2's as its table's `maxHeight`
  and its map's `md` height (`territorialAnalysis/LayerResultsSection.tsx:75`, `:84`). The app
  header is `position: "fixed"` (`reusable/Header/HeaderBar.tsx:19`), 64 px tall.
- **The report's actions.** `ReportActions` (`reportGeneration/ReportActions.tsx:54-98`) is a column
  inside the sidebar `aside` (`ReportPageContent.tsx:61-72`): the contained preview button
  (`:56-67`), the reason `#report-preview-reason` (`:68-76`), the outlined "Descargar" with text
  (`:77-85`), `ZipProgress` (`:86-92`) and `DownloadFormatModal` (`:93-97`). `ZipProgress` is a
  `position: "fixed"` card centred over the page with `zIndex: modal`
  (`ZipProgress.tsx:26-34`). The preview panel is sticky at `top: 80` with
  `height: PREVIEW_PANEL_HEIGHT = "calc(100vh - 96px)"` on `md` (`ReportPreviewPanel.tsx:23`,
  `:69-72`), so its bottom sits 16 px above the viewport's edge.

## Goals / Non-Goals

**Goals:**
- The stage 1 and 2 results end in a green bar that stays at the bottom of the viewport.
- The report's preview and download live in a white bar that stays at the bottom of the viewport.
- Nothing the user needs (a table's last rows, the preview's bottom) hides behind a bar.

**Non-Goals:**
- Changing the existing white bars, the actions' behaviour, or adding bars to other pages.

## Decisions

1. **One bar, two tones.** `FlowBottomBar` gets two optional props:
   - `tone?: "default" | "nextStage"` (default `"default"`). `"nextStage"` uses
     `background: nextStageBackground`, `color: FLOW_COLORS.white`, no top hairline, a darker
     upward shadow (`0 -10px 30px rgba(14, 59, 48, 0.25)`) and `flexWrap: "nowrap"`; `"default"`
     keeps today's look exactly.
   - `label?: string`. When set, the bar renders as `component="section"` with
     `aria-label={label}`; without it, it stays a plain `div` as today (the upload and layers
     pages pass none).

   Its `minHeight` becomes
   `tone === "nextStage" ? NEXT_STAGE_BAR_HEIGHT : FLOW_BOTTOM_BAR_HEIGHT` (constants below), and
   its `position: "sticky",` / `bottom: 0` stay. Both tones keep the viewport break-out and the
   negative `marginBottom`.
   - Rejected: a separate sticky component for the green bar. It would duplicate the break-out and
     edge-hugging maths that `FlowBottomBar` already got right (#148).
2. **`NextStageBar` replaces `NextStageCard`.** New `flow/NextStageBar.tsx`, same props
   (`stage`, `title`, `description`, `onContinue`), rendering
   `<FlowBottomBar tone="nextStage" label={t("flow:nextStage.eyebrow")} action={…}>`:
   - left: the stage number in the dashed circle (40 px, hidden below `md`), then a text block
     with `minWidth: 0`: the eyebrow ("Siguiente etapa", 11.5 px, `FLOW_COLORS.leaf`), the title as
     an `h3` (18 px, heading font, one line with ellipsis), and the description (13.5 px,
     `opacity: 0.8`, one line with ellipsis, hidden below `md`);
   - right: the white "Continuar" button of today (`NextStageCard.tsx:85-101`).

   No entrance animation: a bar that is always there shouldn't rise on every visit.
   `NextStageCard.tsx` is deleted; both `PageFooter`s render `NextStageBar` with the same props
   and routes as today.
   - Rejected: keeping the card and making it sticky. At 120–140 px with its padding it takes too
     much of a laptop's height for something that stays on screen.
3. **Sizes are named once** in `flow/flowLayoutSizes.ts` (plain values, importable from server
   components):
   - `APP_HEADER_HEIGHT = 64`, `FLOW_BOTTOM_BAR_HEIGHT = 72`, `NEXT_STAGE_BAR_HEIGHT = 88`,
     `BAR_GAP = 32`;
   - `` RESULTS_SECTION_HEIGHT = `max(420px, calc(100vh - ${APP_HEADER_HEIGHT}px - ${NEXT_STAGE_BAR_HEIGHT}px - ${BAR_GAP}px))` ``.

   Numerically it is today's `100vh - 184px`: the old 120 px reserve happened to fit an 88 px bar
   plus a 32 px gap. The point is that the height now follows the bar: a section whose top
   reaches the fixed header ends 32 px above the green bar. The comment above it says so. The map
   view keeps using it for its `md` height (no visible change).
4. **The report's actions become its bar.** `ReportActions` returns a fragment:
   - a `FlowBottomBar` with `label={t("reportGeneration:actions.barLabel")}` ("Acciones del
     reporte" / "Report actions"): as `children`, the reason paragraph (same `id`, text and
     `aria-describedby` wiring as today, left-aligned); as `action`, a row (`gap: 1.5`) with the
     preview button and then "Descargar", both `size="large"` and unchanged otherwise. Below `sm`
     the two buttons share the row (`flex: 1` each) and the reason wraps above them;
   - `ZipProgress` and `DownloadFormatModal`, as siblings **outside** the bar. The bar is sticky
     with `zIndex: 2`, which makes it a stacking context: a fixed `ZipProgress` inside it would be
     capped at the bar's level and could slide under the app header.

   `ReportPageContent` renders `<ReportActions />` after the grid, as the last child of
   `FlowPage` and still inside `ReportProvider`; the `aside` keeps `ReportFarmList` and
   `ReportLayerPicker` only.
5. **The preview's height follows the bar.** In `ReportPreviewPanel.tsx`, `top: { md: 80 }` reads a
   local `PREVIEW_PANEL_TOP = 80`, and
   `` PREVIEW_PANEL_HEIGHT = `calc(100vh - ${PREVIEW_PANEL_TOP}px - ${FLOW_BOTTOM_BAR_HEIGHT}px - 16px)` ``,
   so the sticky panel's bottom ends 16 px above the white bar instead of behind it.
6. **Texts.** One new key, `reportGeneration:actions.barLabel`, in `locales/es` and `locales/en`.
   The green bar reuses `flow:nextStage.*`.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `components/page/flow/FlowBottomBar.tsx` | The break-out (`marginX`/`paddingX` in `calc(50% - 50vw)`) and the sticky only work under `FlowPage`'s `overflowX: "clip"`; `hidden` would kill the sticky. Changing the default tone's look breaks the upload and layers pages. | `FlowBottomBar.tsx:21-27`; `FlowPage.tsx:17-20`; added in #148. |
| `components/page/flow/flowLayoutSizes.ts` | `RESULTS_SECTION_HEIGHT` also sizes the results map at `md` (`LayerResultsSection.tsx:84`); a smaller value shrinks the map; only the height below `md` was fixed apart (commit 44ad8c5). | `LayerResultsSection.tsx:75`, `:84`; commit 44ad8c5. |
| `components/page/flow/NextStageCard.tsx` (deleted) | Any other importer would break the build. | `grep` finds only the two `PageFooter`s (`polygonsValidation/PageFooter.tsx:9`, `territorialAnalysis/PageFooter.tsx:5`). |
| `components/page/flow/NextStageBar.tsx` (new) | A two-line title or description makes the bar taller than `NEXT_STAGE_BAR_HEIGHT`, and the table's bottom slides under it. | Decision 2 forces one line with ellipsis. |
| `components/page/polygonsValidation/PageFooter.tsx` | The bar must stay the last child of `FlowPage`, or `bottom: 0` sticks against the wrong edge. | `app/[locale]/polygons-validation/page.tsx:60`. Last changed in #148. |
| `components/page/territorialAnalysis/PageFooter.tsx` | Same as above. | `app/[locale]/territorial-analysis/page.tsx:48`. Last changed in #149. |
| `components/page/flow/NextStageCards.test.tsx` | It finds the card as `region` "Siguiente etapa" with an `h3`; the bar must keep both so the routes stay pinned. | `NextStageCards.test.tsx:22-44`. |
| `components/page/reportGeneration/ReportActions.tsx` | `ZipProgress` is `position: fixed`; inside the sticky bar's stacking context its `zIndex: modal` no longer beats the app header. The reason's `id` is referenced by `aria-describedby`. | `ZipProgress.tsx:26-34`; `ReportActions.tsx:62`, `:70`. Last changed in #158 and #149. |
| `components/page/reportGeneration/ReportPageContent.tsx` | `ReportActions` reads `ReportContext`; moved outside `ReportProvider` it would throw or read the default context. | `ReportPageContent.tsx:44-76`, `ReportActions.tsx:23`. |
| `components/page/reportGeneration/ReportPreviewPanel.tsx` | The panel is sticky at `top: 80`; with today's height its bottom 56 px would sit behind a 72 px bar. | `ReportPreviewPanel.tsx:23`, `:69-72`. |
| `components/page/reportGeneration/ReportPageContent.test.tsx` | Its tests find the buttons by name anywhere in the page; they keep passing but don't prove the move. | `ReportPageContent.test.tsx:111-121`, `:199-209`. |
| `locales/es/reportGeneration.json`, `locales/en/reportGeneration.json` | A key in one locale only fails `locales.test.ts`. | `CLAUDE.md` "Testing". |
| `components/page/flow/flowLayoutSizes.test.ts` (new) | None known. | — |

## Contracts and wiring

- API contract: N/A — no route, request or response changes.
- Data shape: N/A — no state or stored data changes.
- Cross-stack wiring: N/A — web layout only; no env var, no infra.
- Signal tracing: N/A — no marker, state or verdict for another stage.

## Risks / Trade-offs

- [The sticky bars take vertical room on a phone] → The green bar hides its number and its
  description below `md`, and the white bar wraps its reason above the buttons.
- [jsdom has no layout] → Tests read computed `position`, `bottom` and `min-height` (base rules,
  which jsdom resolves from emotion) and the landmark structure; the overlap with tables and the
  preview is covered by the constants' coupling test and a manual check.
- [The report sidebar gets shorter, the page longer] → The sticky bar keeps the actions on screen,
  which is the point of the change.
