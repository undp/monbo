## Context

Below 600 px, stage 2's results are cards (`LayerResultCard`, built on `FlowResultCard`). The card
ends with the table's own justification cell:
`<ResultCommentCell farmId={farm.id} comment={comment} onEdit={onEditComment} />`
(`apps/web/src/components/page/territorialAnalysis/LayerResultCard.tsx:88`). That cell is centred
(`ResultCommentCell.tsx:22-26`). Without a comment it renders a small text button with
`territorialAnalysis:results.comment.add`, "+ Agregar" (`ResultCommentCell.tsx:31-41`,
`locales/es/territorialAnalysis.json:90`). With one, it renders an icon button whose tooltip holds the
text (`ResultCommentCell.tsx:43-63`). In the table, the column header "Justificación" explains
the button, and the row height must stay one line (`ResultCommentCell.tsx:17-20`). A card has
neither the header nor the height limit.

The map legend's fold state is `const [legendOpen, setLegendOpen] = useState(true);`
(`MapView.tsx:48`). Its body renders only when open (`MapView.tsx:176-177`). `MapView` is mounted
once by `LayerResultsSection.tsx:87`, with no `key`, so a layer change keeps its state.

## Goals / Non-Goals

**Goals:**
- A card's justification says what it is, shows the text when there is one, and works by touch.
- The legend starts folded on every screen size.

**Non-Goals:**
- Any change to the table cell, the modal, or how justifications are stored (`resultComments` in
  `DataContext`).
- Persisting the legend state beyond the mounted `MapView`.

## Decisions

### D1. A card-only section component

Add `components/page/territorialAnalysis/ResultCommentCardSection.tsx`, used by `LayerResultCard`
in place of `ResultCommentCell`. Props: `farmId`, `comment`, `onEdit`, the same as the cell's.

- **Without a comment:** `<Button variant="outlined" fullWidth startIcon={<ChatBubbleOutlineRoundedIcon />}>`
  with the new key `results.comment.addCard` ("Agregar justificación" / "Add justification"). Its
  `aria-label` keeps `results.comment.addLabel` with the farm ID, so the existing card test's
  accessible name ("Agregar justificación al polígono E1-001", `LayerResultCard.test.tsx:56`)
  stays.
- **With a comment:** a header row with the label `results.comment.column` ("Justificación") and a
  text `Button` with the new key `results.comment.edit` ("Editar" / "Edit") and `aria-label`
  `results.comment.editLabel`. Under it, the text in a `Box` with `whiteSpace: "pre-line"` and a
  two-line clamp (`display: -webkit-box`, `WebkitLineClamp: 2`, `WebkitBoxOrient: vertical`,
  `overflow: hidden`). The clamp only hides overflow visually: the whole text stays in the DOM for
  screen readers.
- Sizes come from `FONT_SIZE` (`config/typeScale.ts:3`): text `sm`, label `xs` in uppercase muted
  like the table headers. Colours come from `FLOW_COLORS`. No `outline` (the theme's focus ring
  applies).
- A light top divider (`borderTop: 1px solid FLOW_COLORS.line`, with padding) separates it from the
  layers.

Alternatives rejected:
- *A contained blue "+ Justificación" button.* The flow keeps one primary (contained) button per
  screen, the `StepFooter`'s "Ir al reporte". Ten contained buttons in a list would compete with
  it. An outlined button stays blue ("blue operates") and secondary.
- *A `variant` prop on `ResultCommentCell`.* The cell's contract is "one line high, centred, tooltip".
  The card needs the opposite. Two small components read better than one with two layouts.

### D2. The legend starts folded

`useState(true)` → `useState(false)` in `MapView.tsx:48`, at every width (the user's decision). No
media query is involved, so there is no first-render mismatch. `useMediaQuery` would have answered
`false` first.

## Risks / Trade-offs

- [Existing `MapView` tests read the legend's body without unfolding it] → those tests open the
  legend first through a shared helper. The affected tests: the coverage period (`MapView.test.tsx:160`),
  the swatch tests (`:298`, `:306`, `:314`), the opacity tests (`:364`, `:376`) and the fold test
  (`:348`, whose start state flips). Any other test that reads the legend's body fails loudly,
  so none can pass silently.
- [Users who relied on the open legend for the opacity slider need one more tap] → accepted by the
  user. The button is in the legend's header.
- [A long justification cut to two lines hides its end] → "Editar" opens the modal with the whole
  text.

## Hazards (Step 2b)

- `components/page/territorialAnalysis/LayerResultCard.tsx`: created in 499b9266 (#316), adjusted
  in fa9088b0. Text sizes must stay within `typeScale`: `config/typeScale.test.ts` fails on any
  other size. Evidence: CLAUDE.md "Text uses only the six sizes".
- `components/page/territorialAnalysis/ResultCommentCardSection.tsx` (new): a component that writes an
  `outline` fails `config/focusRing.test.tsx`. Evidence: CLAUDE.md, Web conventions.
- `components/page/territorialAnalysis/MapView.tsx`: heavily covered by phone-layout tests from
  #313/#316 (`MapView.test.tsx:416-523`). Only the initial `legendOpen` changes. Known failure
  mode: tests that assume an open legend (listed above).
- `locales/es/territorialAnalysis.json`, `locales/en/territorialAnalysis.json`: parity is enforced
  by `src/locales/locales.test.ts`. A key in one file only fails CI.
- `components/page/territorialAnalysis/LayerResultCard.test.tsx`, `MapView.test.tsx`: no known
  hazard beyond the above.

## API contract / data / cross-stack

N/A: web-only presentation change. No route, model, env var or persisted data is touched.

## Signal tracing

N/A: the change introduces no signal.
