## 1. Comment state

Files: apps/web/src/config/constants.ts, apps/web/src/utils/resultComments.ts, apps/web/src/utils/resultComments.test.ts, apps/web/src/context/DataContext.tsx, apps/web/src/context/DataContext.test.tsx, apps/web/src/test/renderWithData.tsx, apps/web/src/hooks/useCountryChange.ts, apps/web/src/hooks/useCountryChange.test.tsx

- [x] 1.1 Add `export const RESULT_COMMENT_MAX_LENGTH = 500;` to `config/constants.ts`.
- [x] 1.2 Create `utils/resultComments.ts` with `ResultComments`, `withComment` and `withoutComment`
  as design D1 states (`const trimmed = text.trim().slice(0, RESULT_COMMENT_MAX_LENGTH);` then
  `if (!trimmed) return withoutComment(comments, farmId);`).
- [x] 1.3 Add `resultComments` / `setResultComments` to `DataContextValue`, the default context
  value, `KeptKey`, the provider (`useKeptState("resultComments", {})`) and its value memo; add
  `setResultComments({});` to `resetAnalysis`. Add both fields to `makeDataContext` in
  `test/renderWithData.tsx` (`resultComments: {}`, `setResultComments: vi.fn()`).
- [x] 1.4 In `useCountryChange`, the no-results path calls `setResultComments({});` next to
  `setFarmsData(...)`.
- [x] 1.5 Test `utils/resultComments.test.ts`: saving sets the trimmed text; surrounding
  whitespace is dropped; a whitespace-only text deletes; a 600-character text is capped at 500;
  deleting an absent ID returns the same object. Tripwires (fix, red pre-change because the module
  is new):
  - `falsify.mjs --file apps/web/src/utils/resultComments.ts --find "text.trim()" --replace "text" --test apps/web/src/utils/resultComments.test.ts`
  - `falsify.mjs --file apps/web/src/utils/resultComments.ts --find "if (!trimmed)" --replace "if (false)" --test apps/web/src/utils/resultComments.test.ts`
- [x] 1.6 Test in `context/DataContext.test.tsx`: a comment set through the real `DataProvider`
  survives unmounting and mounting it again (the language-change remount, as
  `useUploadSources.test.tsx:328` does), and `resetAnalysis` drops it. Tripwires (fix):
  - `falsify.mjs --file apps/web/src/context/DataContext.tsx --find "useKeptState(\"resultComments\", {})" --replace "useState<ResultComments>({})" --test apps/web/src/context/DataContext.test.tsx`
  - `falsify.mjs --file apps/web/src/context/DataContext.tsx --find "setResultComments({});" --replace "" --test apps/web/src/context/DataContext.test.tsx`
- [x] 1.7 Test in `hooks/useCountryChange.test.tsx`: changing the country without results calls
  `setResultComments` with `{}`. Tripwire (fix):
  - `falsify.mjs --file apps/web/src/hooks/useCountryChange.ts --find "setResultComments({});" --replace "" --test apps/web/src/hooks/useCountryChange.test.tsx`

## 2. Comment cell, modal and column

Files: apps/web/src/components/page/territorialAnalysis/ResultCommentCell.tsx, apps/web/src/components/page/territorialAnalysis/ResultCommentModal.tsx, apps/web/src/components/page/territorialAnalysis/ResultCommentModal.test.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultsTable.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultsTable.test.tsx, apps/web/src/locales/es/territorialAnalysis.json, apps/web/src/locales/en/territorialAnalysis.json

Group 2 is disjoint from group 1 except that it reads the state group 1 adds.

- [x] 2.1 Add the `territorialAnalysis:results.comment.*` keys of design D4 to both locales.
- [x] 2.2 Create `ResultCommentCell.tsx` (design D2): "+ Agregar" button without a comment; with
  one, an `IconButton` named by `results.comment.edit` inside a `Tooltip` showing the comment with
  its line breaks.
- [x] 2.3 Create `ResultCommentModal.tsx` (design D2) with props `open`, `farm`, `initial`,
  `categoryResults`, `onSave(text)`, `onDelete()`, `onClose()`. The delete button renders under
  `{!!initial && (`. The draft text resets to `initial` each time the modal opens.
- [x] 2.4 In `LayerResultsTable.tsx`: the `comment` column after `producer` (design D3), with the
  filter `value: (farm) => (resultComments[farm.id] ? "with" : "without")`, no `sortValue`;
  `const FARM_COLUMNS = 3;`; one `ResultCommentModal` for the farm being edited, saving through
  `setResultComments((prev) => withComment(prev, farm.id, text))` and deleting through
  `withoutComment`; `resultComments` in the `columns` memo's deps.
- [x] 2.5 Test `ResultCommentModal.test.tsx`: title, producer and category classes show; the
  counter reads "31 / 500" for "Renovación del cafetal en 2022."; the field's `maxlength` is 500;
  "Guardar" calls `onSave` with the typed text; "Eliminar comentario" is absent without `initial`
  and calls `onDelete` with it; "Cancelar" calls only `onClose`; reopening shows `initial` again
  after an unsaved edit. Tripwire (fix):
  - `falsify.mjs --file apps/web/src/components/page/territorialAnalysis/ResultCommentModal.tsx --find "{!!initial && (" --replace "{true && (" --test apps/web/src/components/page/territorialAnalysis/ResultCommentModal.test.tsx`
- [x] 2.6 Update the test "shows only the ID and the producer before the layers"
  (`LayerResultsTable.test.tsx:149`) to expect `["ID", "Productor", "Comentario", "GFW"]` and a
  group `colspan` of `"3"`, and rename it accordingly. Tripwire (fix):
  - `falsify.mjs --file apps/web/src/components/page/territorialAnalysis/LayerResultsTable.tsx --find "const FARM_COLUMNS = 3;" --replace "const FARM_COLUMNS = 2;" --test apps/web/src/components/page/territorialAnalysis/LayerResultsTable.test.tsx`
- [x] 2.7 Tests in `LayerResultsTable.test.tsx` with a stateful context (a wrapper holding
  `resultComments` in `useState`): a farm without a comment shows "+ Agregar"; adding one through
  the modal shows the "Editar comentario" button and no text in the cell; hovering or focusing it
  shows the tooltip text; deleting brings "+ Agregar" back; the Comentario menu lists "Con
  comentario" and "Sin comentario" with counts and keeping only "Sin comentario" hides the
  commented farm and the footer row; the Comentario header has no sort control. Tripwire (fix):
  - `falsify.mjs --file apps/web/src/components/page/territorialAnalysis/LayerResultsTable.tsx --find "resultComments[farm.id] ? \"with\" : \"without\"" --replace "\"without\"" --test apps/web/src/components/page/territorialAnalysis/LayerResultsTable.test.tsx`

## 3. Close

Files: openspec/changes/add-result-comments/**

- [x] 3.1 `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm exec vitest run` on the touched test
  files plus `src/locales/locales.test.ts` and `src/config/typeScale.test.ts`, from `apps/web`.
- [x] 3.2 Archive the change and commit it in one commit.
