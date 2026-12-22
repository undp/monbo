## Context

All paths below are under `apps/web/src/`.

**This change replaces a decision of the archived change `mobile-result-cards`.** Its `design.md`
(line 18, Non-Goals) says: "The upload page's list (`FarmRowsTable`) stays a table (user's
decision, 22 Dec 2026)". The user reversed it on 22 Dec 2026: below `sm` the upload list is cards
too. The archived artifacts are not edited; this design is the record.

Today:

- `components/page/uploadData/FarmRowsTable.tsx` renders one `Table` per block. `SourceBlock.tsx:76-81`
  uses it for the drawn farms (label `common:farmsUpload:table:drawnLabel`) and `SourceBlock.tsx:112-118`
  for a file (label `common:farmsUpload:table:label` with the file name).
- Rows are `sources.flatMap(sourceListedRows)` with each row's own `index` in its source
  (`FarmRowsTable.tsx:98-100`; `utils/uploadSources.ts:417`).
- The frame is `FLOW_TABLE_FRAME` with `maxHeight: 520` (`FarmRowsTable.tsx:70`, `:131`;
  `components/page/flow/flowTable.ts:7-12`). `useVirtualizer` scrolls that frame, enabled from more
  than `VIRTUALIZE_FROM` (100) rows, estimate 53 px, overscan 8, `initialRect` of the frame's full
  height (`FarmRowsTable.tsx:72-74`, `:101-111`), with spacer rows and `aria-rowcount`/`aria-rowindex`
  (`:122-127`, `:136`, `:175`).
- Per row (`FarmRowsTable.tsx:157-164`): `id`, `name` (id, else producer, else
  `common:farmsUpload:manualFarm`), `mark = rowMark(source, index)`, `state = rowState(source, index)`,
  `tint` (`ROW_TINT`, `:61-64`) only when `state === "error"`, and `stateColor`
  (`FLOW_COLORS[tone]` or `STATE_COLOR`, `:67`). An excluded row uses `EXCLUDED_ROW`, the muted
  colour forced with `!important` (`:65-66`).
- The ID cell (`:177-218`): when `mark`, an icon (`WarningAmberRoundedIcon` for `warn`, else
  `ErrorOutlineRoundedIcon`) in a `role="img"`, `tabIndex={0}` span named by
  `common:farmsUpload:table:rowProblems`, inside a `Tooltip` listing `mark.messages`; then the ID in
  `FLOW_TABLE_ID` with ink colour, or "—" (`EMPTY_CELL`, `:46`).
- Crop and production are hidden below `sm` (`WIDE_ONLY`, `:58-59`); production is
  `productionText` (`:37-44`). Type is `FarmTypeLabel` (`components/page/flow/FarmTypeLabel.tsx:10`).
  State text is `common:farmsUpload:table:states:<state>` (`:233`).
- Actions (`:243-268`): edit only when `source.kind === "manual"` (aria-label
  `common:farmsUpload:table:editRow`, calls `onEdit(source)`), and delete (aria-label
  `common:farmsUpload:table:removeRow`, calls `onRemoveRow(source, index)`), both `IconButton
  size="small"` inside a `Tooltip`.
- `components/page/flow/FlowResultCard.tsx:4-10` takes `title`, `subtitle`, `onOpen`, `children`;
  its root is a white bordered box, 12 px radius (`:19-29`), and only the title can be a button
  (`:40-54`). It is used by `ValidationResultsTable.tsx:508-522` and
  `territorialAnalysis/LayerResultCard.tsx:39`.
- `FlowDataTable.tsx:99` detects a phone with `useMediaQuery(theme.breakpoints.down("sm"))`, and
  its card list is a `ul` named like the table with one `li` per row, measured by the virtualizer,
  spacing `paddingBottom: 1.5`, spacers as `paddingTop`/`paddingBottom` on the `ul`
  (`FlowDataTable.tsx:164-200`). `FarmsUploadStep.tsx:185` uses the same media query.
- The step footer is fixed to the viewport's bottom at every width (`components/page/flow/StepFooter.tsx:51`,
  `:113-116`).
- Strings: `locales/es/common.json` `farmsUpload.table` already has every label the card needs
  (`id`, `producer`, `states.*`, `label`, `drawnLabel`, `removeRow`, `rowProblems`, `editRow`).

## Goals / Non-Goals

**Goals:**

- Below `sm`, every listed farm shows its ID, producer, type, state, crop, production and problems
  without hovering, and its actions, with no horizontal scroll.
- The card keeps the row's meaning: same state, same tint, same muted excluded look, same
  accessible names on the buttons.
- Long files stay responsive on phones (virtualization from 100 farms).

**Non-Goals:**

- No change from 600 px up.
- No change to `FlowDataTable` (the upload list has no sort, filter or search, so it does not move
  onto it).
- No new strings and no change to `rowMark`, `rowState`, `sourceListedRows` or the delete/edit
  flows.

## Decisions

Each decision is marked **[Puerta 1]** when it is a default the user should confirm.

1. **[Puerta 1] Card content.** Title: the ID in ink (`FLOW_COLORS.ink`) or "—", with the problem
   icon before it. Subtitle: the producer (omitted when empty). Then a line "type · state", with
   `FarmTypeLabel` and the state text in `stateColor`. Then, when the farm has problems, the
   problems (decision 2). Then a detail line "crop · production" in `FLOW_COLORS.ink2`, built from
   the non-empty parts only and omitted when both are empty. Buttons: decision 5.

   *Deviation from the proposed default ("ID or the fallback name as title"):* the title is the ID
   or "—", not `name`. Two reasons in the code: the fallback chain ends in
   `common:farmsUpload:manualFarm` ("Parcela agregada manualmente") for **any** row without ID and
   producer (`FarmRowsTable.tsx:159`), so an Excel row would be titled as a drawn farm; and a
   producer-as-title would repeat in the subtitle. The spec already says "A farm without an ID
   SHALL show '—'" (`openspec/specs/farm-upload/spec.md:48`). `name` keeps feeding the buttons'
   accessible names, as today.

2. **[Puerta 1] Problems as visible text, the icon decorative.** Below the "type · state" line,
   when `mark` is set, a `ul` (no bullets' indent beyond `pl: 2`, `fontSize: 14`, ink colour) lists
   `mark.messages` in `rowMark`'s order (`utils/uploadSources.ts:467`), the same list the
   tooltip shows (`FarmRowsTable.tsx:186-188`). The icon beside the ID keeps its tone colour but is
   `aria-hidden`, with no `Tooltip`, no `role="img"` and no `tabIndex`: there is nothing to open and
   the text is already read in the list item. Alternative rejected: keeping the focusable icon and
   its tooltip, which a tap does not open (only a long press, MUI's default) and which would
   read the problems twice.

3. **[Puerta 1] Inner scroll and virtualization kept.** The card list stays inside a frame with
   `maxHeight: "min(520px, 60svh)"` and `overflowY: "auto"`, so a file of thousands of farms does
   not push the next blocks (and the drawn farms) thousands of pixels down. The frame has no border
   and no background on phones, since each card has its own (`FlowResultCard.tsx:21-23`). The same
   `useVirtualizer` (same `scrollRef`, `enabled: virtualize`, overscan 8) measures each `li`
   (`measureElement`, `data-index`) with `estimateSize` of `ESTIMATED_CARD_HEIGHT = 120` when
   showing cards and 53 otherwise; the spacers are `paddingTop`/`paddingBottom` on the `ul`, as in
   `FlowDataTable.tsx:179-180`. When virtualized, each `li` carries `aria-setsize={rows.length}` and
   `aria-posinset={position + 1}`, the list's equivalent of the table's `aria-rowcount`.
   `60svh` keeps the frame shorter than the visible area between the header and the fixed step
   footer, so a swipe outside the frame still scrolls the page.
   Alternative to weigh at Puerta 1: cards flow with the page and virtualize with the window
   (`useWindowVirtualizer`, as `FlowDataTable`). Simpler to scroll with a thumb, but a long file
   buries the blocks below it; the spec's current reason for the inner scroll ("so the step's
   button stays reachable") no longer holds since the footer is fixed (`StepFooter.tsx:113-116`),
   so the remaining reason is the other blocks.

4. **[Puerta 1] Reuse `FlowResultCard`, extended with two optional props.**
   - `actions?: React.ReactNode`: rendered at the end of the header row, outside the title (never
     inside the title button). The header becomes a flex row: the existing title/subtitle box
     (`flex: 1`, `minWidth: 0`) and then `actions` (`flexShrink: 0`, `marginLeft: "auto"`).
   - `sx?: SxProps<Theme>`: merged after the card's own style on the root
     (`sx={[CARD_SX, ...(Array.isArray(sx) ? sx : [sx])]}`), used for the tint and the excluded
     muted colour.
   Without these props the validation and stage 2 cards render as today. Alternatives rejected: a
   parallel upload card component (two card looks for one flow), and explicit `tint`/`muted` props
   (the excluded look is a descendant colour override, which `EXCLUDED_ROW` already expresses as a
   selector; `sx` carries it without a second vocabulary).

5. **[Puerta 1] Card buttons.** The same two buttons with the same aria-labels and handlers, built
   once by a local `renderActions(source, index, name, inCard)` in `FarmRowsTable.tsx` and used by
   both the table cell (`size="small"`, as today) and the card (`size="medium"`, a 40 px touch
   target). The `Tooltip` around each button stays on the table only; on the card the aria-label
   is the name (a tooltip on a tap is noise).

6. **Tint and excluded look on the card.** `FarmRowCard` passes to `FlowResultCard`
   `sx={{ backgroundColor: tint, ...(excluded ? EXCLUDED_CARD : {}) }}` with
   `EXCLUDED_CARD = { "&, & *": { color: \`${FLOW_COLORS.muted} !important\` } }`, the card version of
   `EXCLUDED_ROW` (`FarmRowsTable.tsx:65-66`): muted colour, never opacity (AA).

7. **Where the code goes.**
   - `FarmRowsTable.tsx` keeps the row derivation (`id`, `name`, `mark`, `state`, `tint`,
     `stateColor`, production text) and adds `const isPhone =
     useMediaQuery(theme.breakpoints.down("sm"))`. When `isPhone`, it renders the frame (decision 3)
     with a `ul` named `label` and one `li` per shown row holding a `FarmRowCard`; otherwise the
     table, unchanged.
   - New `components/page/uploadData/FarmRowCard.tsx`: presentational, receives the derived
     values plus `actions` and renders `FlowResultCard`. It never calls `rowMark`/`rowState`
     itself, so a deleted row's problems can't land on another card.
   The upload step already reads the same media query (`FarmsUploadStep.tsx:185`), so the hook
   adds no new server/client mismatch.

8. **Text sizes and focus.** Only `FONT_SIZE`-scale sizes (14 for card text, as
   `FlowResultCard.tsx:46`, `:56`, `:61`); no `outline` anywhere (`config/focusRing.test.tsx`).

API contract: N/A, web only. Data shape: N/A, no new state. Cross-stack wiring: N/A, no API,
env or infra. i18n: N/A, no new keys (all reused from `common:farmsUpload:table:*`,
`common:polygon`, `common:point`).

## Risks / Trade-offs

- [Resizing across 600 px swaps rows for cards with sizes measured for the other shape] →
  `measureElement` re-measures every element once drawn; `estimateSize` switches with `isPhone`.
  Only a window resized across the breakpoint sees a brief jump.
- [A nested scroll area on a touch screen can trap the swipe] → The frame is capped at `60svh`
  (decision 3), and the browser chains the scroll to the page at the frame's ends.
- [`FlowResultCard` changes touch two other screens] → Both new props are optional and the
  default render is unchanged; `FlowResultCard.test.tsx` keeps its "only the title is a button"
  test, and `ValidationResultsTable`/`LayerResultsTable` card tests stay green.
- [useMediaQuery's first render is `false`] → On a phone the table flashes for one frame before
  the cards, as on the results pages (`FlowDataTable.tsx:99`). Accepted.

## Hazards (Step 2b)

- `components/page/uploadData/FarmRowsTable.tsx`: (a) virtualization inside its own frame,
  introduced by #282 (`b918ef8a`), pinned by `FarmsUploadStep.test.tsx:1031-1049`
  (mocks `clientHeight` 520 and `offsetHeight` 53, expects fewer than 100 rows and
  `aria-rowcount` 2001); the card list must use the same `enabled: virtualize` flag and must not
  break the table path. (b) Row marks follow the row's own index in its source, fixed by #187
  (`8cf336da`, spec "A deleted row's problems SHALL never be shown on another row"); cards must
  use the same `index` from `sourceListedRows`. (c) The excluded colour keeps AA by colour, not
  opacity (`FarmRowsTable.tsx:65`). (d) The ID is ink, not link blue (spec "The upload table's ID
  is plain text").
- `components/page/uploadData/FarmRowCard.tsx`: new file, no known hazard; bound by
  `config/typeScale.test.ts` and `config/focusRing.test.tsx`.
- `components/page/flow/FlowResultCard.tsx`: shared by `ValidationResultsTable.tsx:508-522` and
  `LayerResultCard.tsx:39`; `FlowResultCard.test.tsx:6-20` pins that only the title is a button
  and the card itself is not clickable. `actions` must sit outside the title button.
- `components/page/uploadData/FarmRowsTable.test.tsx`, `FarmsUploadStep.test.tsx`,
  `components/page/flow/FlowResultCard.test.tsx`: existing tests run without `matchMedia`, so
  `useMediaQuery` is `false` and the table renders; phone tests use `stubViewportWidth`
  (`test/viewport.ts:10`) and must undo it with `vi.unstubAllGlobals()` in `afterEach`, as
  `FlowDataTable.test.tsx:120`.

## Signal tracing

N/A: the change introduces no signal between stages.

## Open questions (Puerta 1)

1. Title "ID or —" instead of the fallback name (decision 1)?
2. Problems as visible text with a decorative icon (decision 2)?
3. Inner scroll capped at `min(520px, 60svh)` with no frame border, or cards flowing with the page
   (decision 3)?
4. Extend `FlowResultCard` with `actions` and `sx` (decision 4)?
5. 40 px buttons on the card, without tooltips (decision 5)?
