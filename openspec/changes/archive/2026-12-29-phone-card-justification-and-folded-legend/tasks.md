Groups 1 and 2 write disjoint files, and so do groups 3 and 4. Group 2 writes the tests of group 1's
files, and group 4 the tests of group 3's files. Falsify pairs run with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <path> --find <literal> --replace <literal> --test <test path> [--expect red|green]`
from `apps/web`.

## 1. Card justification section

Files: apps/web/src/components/page/territorialAnalysis/ResultCommentCardSection.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultCard.tsx, apps/web/src/locales/es/territorialAnalysis.json, apps/web/src/locales/en/territorialAnalysis.json

- [x] 1.1 Add the keys `results.comment.addCard` ("Agregar justificación" / "Add justification") and `results.comment.edit` ("Editar" / "Edit") to both `territorialAnalysis` locales. Done when `src/locales/locales.test.ts` passes.
- [x] 1.2 Create `ResultCommentCardSection.tsx` per design D1. Without a comment: an outlined, full-width button with the text `t("territorialAnalysis:results.comment.addCard")` and `aria-label` `results.comment.addLabel` with the farm ID and `AS_TEXT`. With a comment: the label `results.comment.column`, a text button with the text `t("territorialAnalysis:results.comment.edit")` and `aria-label` `results.comment.editLabel`, and the comment in a two-line clamp with `whiteSpace: "pre-line"`. Sizes only through `FONT_SIZE`, colours through `FLOW_COLORS`, and no `outline`.
- [x] 1.3 In `LayerResultCard.tsx`, render `ResultCommentCardSection` in place of `ResultCommentCell`, with the same props. Leave `ResultCommentCell.tsx` and its table use untouched.

## 2. Card tests

Files: apps/web/src/components/page/territorialAnalysis/LayerResultCard.test.tsx

- [x] 2.1 **Fix tripwire.** Test "names the justification on a card without one": the card shows a button whose visible text is "Agregar justificación" and whose accessible name is "Agregar justificación al polígono E1-001", and pressing it calls `onEditComment`. Red before group 1 (the visible text is "+ Agregar"). Mutant on the post-change tree: `--file src/components/page/territorialAnalysis/ResultCommentCardSection.tsx --find 'results.comment.addCard"' --replace 'results.comment.add"' --test src/components/page/territorialAnalysis/LayerResultCard.test.tsx --expect red`.
- [x] 2.2 **Fix tripwire.** Test "shows the justification's text and an edit button on a card": render with `comment="Cultivo previo a 2020"`. The card shows "Justificación", the text "Cultivo previo a 2020", and a button named "Editar justificación del polígono E1-001" whose visible text is "Editar". Pressing it calls `onEditComment`. Red before group 1 (only an icon, the text in a tooltip). Mutant: `--file src/components/page/territorialAnalysis/ResultCommentCardSection.tsx --find 'results.comment.edit")' --replace 'results.comment.column")' --test src/components/page/territorialAnalysis/LayerResultCard.test.tsx --expect red`.
- [x] 2.3 Keep the existing "opens the justification through its callback" test green. It asserts the accessible name, which does not change.

## 3. Legend starts folded

Files: apps/web/src/components/page/territorialAnalysis/MapView.tsx

- [x] 3.1 Change the legend's initial state to folded: `const [legendOpen, setLegendOpen] = useState(false);`. Nothing else in `MapView.tsx` changes.

## 4. Map tests

Files: apps/web/src/components/page/territorialAnalysis/MapView.test.tsx

- [x] 4.1 Add a helper `openLegend()` that presses "Mostrar leyenda". Call it at the start of each test that reads the legend's body: the coverage period, the category/swatch tests and the opacity tests (today at `MapView.test.tsx:160`, `:169`, `:298`, `:306`, `:314`, `:364`, `:376`). Done when every existing `MapView` test passes after group 3.
- [x] 4.2 **Fix tripwire.** Rewrite "folds the legend and says whether it is expanded" as "starts with the legend folded, and unfolds and folds it". At first, the button "Mostrar leyenda" has `aria-expanded="false"` and the imagery disclaimer is absent. After pressing it, "Ocultar leyenda" has `aria-expanded="true"` and the disclaimer shows. After pressing again, it is gone. Red before group 3. Mutant: `--file src/components/page/territorialAnalysis/MapView.tsx --find 'const [legendOpen, setLegendOpen] = useState(false);' --replace 'const [legendOpen, setLegendOpen] = useState(true);' --test src/components/page/territorialAnalysis/MapView.test.tsx --expect red`.
- [x] 4.3 **Regression guard.** Test "starts with the legend folded on a phone": with `stubViewportWidth(375)`, the legend shows "Mostrar leyenda" and no "Opacidad de la capa". Green on the post-change tree. The same mutant as 4.2 turns it red.

## 5. Checks

Files: none (commands only)

- [x] 5.1 From `apps/web`: `pnpm exec vitest run src/components/page/territorialAnalysis src/locales src/config`, then `pnpm exec tsc --noEmit` and `pnpm run lint`. Done when all pass.
