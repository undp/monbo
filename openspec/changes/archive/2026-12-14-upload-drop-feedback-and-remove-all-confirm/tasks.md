All paths are under `apps/web/`. Run commands from `apps/web`.

This is change 3 of 3. It starts from changes 1 and 2: `rowCounts`, the `validOfLoaded` text, `SourceBlock` and `sourceBlockId`.

Groups 1, 2 and 3 write disjoint files. Group 4 writes only test files, disjoint from all three.

Each **fix tripwire** must be seen red on the tree as it is before its implementation task; a missing file, export or text counts as red. Each **regression guard** is green before and after, and its mutant must make it fail on the post-change tree: `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>`.

## 1. What a drop listed, and the scroll helper

Files: apps/web/src/components/page/uploadData/useUploadSources.ts, apps/web/src/utils/scroll.ts, apps/web/src/components/page/uploadData/SourceBlock.tsx

- [x] 1.1 `useUploadSources.ts`: `addSources` collects and returns the listed keys, as design Decision 1 says. The line `added.push(source.key);` must be written exactly. `addExcelFiles`, `addGeoFiles` and `addGeoFileWithExcel` return `Promise<string[]>`.
- [x] 1.2 New `utils/scroll.ts` with `revealElement`, written exactly as in design Decision 2.
- [x] 1.3 `SourceBlock.tsx`: give the root `scrollMarginTop: \`${APP_HEADER_HEIGHT + 16}px\`` (import from `components/page/flow/flowLayoutSizes`).

## 2. Drop feedback and the confirmation

Files: apps/web/src/components/page/uploadData/FarmsUploadStep.tsx, apps/web/src/components/reusable/DropZone.tsx

- [x] 2.1 `DropZone.tsx`: add the optional `summary?: React.ReactNode` prop, drawn under the extensions in the `flow` look only.
- [x] 2.2 `FarmsUploadStep.tsx`: add `lastDrop`, `remember`, the scroll effect, `dropSummary` and the module-local `DropSummary`, as design Decision 3 says. These two lines must be written exactly:
  - `if (lastDrop?.method !== key) return null;`
  - `if (block) revealElement(block);`

  Wire methods 1 and 2 (`summary` and `onDrop`) and method 3 (`choosePairFile`, and the line under its grid).
- [x] 2.3 `FarmsUploadStep.tsx`: add `confirmRemoveAll`, `askRemoveAll` and the `ActionModal` of design Decision 4. The expression `sources.length > 1 ? setConfirmRemoveAll(true) : upload.removeAll()` must be written exactly, and `RemoveButton` calls `askRemoveAll`.

## 3. Texts

Files: apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 3.1 Add the keys of design Decision 5 to both locales.

## 4. Tests

Files: apps/web/src/utils/scroll.test.ts, apps/web/src/components/page/uploadData/useUploadSources.test.tsx, apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx, apps/web/src/components/page/uploadData/SourceBlock.test.tsx

- [x] 4.1 `FarmsUploadStep.test.tsx` `uploadState` (`:85-98`): `addExcelFiles`, `addGeoFiles` and `addGeoFileWithExcel` become `vi.fn().mockResolvedValue([])`.
- [x] 4.2 **Fix tripwire** (new `scroll.test.ts`).
  - Without `window.matchMedia`, `revealElement` calls the element's `scrollIntoView` with `{ behavior: "smooth", block: "start" }`.
  - With `matchMedia` stubbed to `matches: true` for `(prefers-reduced-motion: reduce)`, it calls it with `{ behavior: "auto", block: "start" }`.
  - Restore the stubs afterwards.

  Mutant: `--file apps/web/src/utils/scroll.ts --find 'behavior: reduce ? "auto" : "smooth"' --replace 'behavior: "smooth"' --test apps/web/src/utils/scroll.test.ts`
- [x] 4.3 **Fix tripwire** (`useUploadSources.test.tsx`). `addExcelFiles` gets two files:
  - a valid template Excel, built like `farmOnRowThreeExcel` (`:152-166`) or `invalidThenValidExcel` (`:129-147`) with its malformed row fixed;
  - an Excel without coordinates.

  It resolves to exactly `[result.current.sources[0].key]`. A read dropped by a new flow generation (`:505-524` pattern) resolves to `[]`.

  Mutant: `--file apps/web/src/components/page/uploadData/useUploadSources.ts --find 'added.push(source.key);' --replace '' --test apps/web/src/components/page/uploadData/useUploadSources.test.tsx`
- [x] 4.4 **Fix tripwire** (`FarmsUploadStep.test.tsx`, "summarizes a drop in its drop zone and scrolls to the file").
  - Setup: `Element.prototype.scrollIntoView` is a `vi.fn` and is restored afterwards. `uploadState([excel(...3 rows)])`, where `addExcelFiles` resolves to `["excel-1"]`.
  - Action: drop an `.xlsx` on method 1's zone with `fireEvent.change` on its `input[type=file]`, or `fireEvent.drop` with `dataTransfer.files`, inside `act`.
  - Assertions:
    - the zone shows "fincas.xlsx · 3 parcelas";
    - `scrollIntoView` was called once, on the element whose id is `upload-source-excel-1`, with `{ behavior: "smooth", block: "start" }`;
    - after choosing "Archivo geográfico" the line is not in its zone.
  - Second case: the same with an Excel whose row 2 has an error shows "fincas.xlsx · 0 de 3 válidas".

  Mutants (same test):
  - `--file apps/web/src/components/page/uploadData/FarmsUploadStep.tsx --find 'if (lastDrop?.method !== key) return null;' --replace 'return null;' --test apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx`
  - then `--find 'if (block) revealElement(block);' --replace ''`
- [x] 4.5 **Regression guard** (`FarmsUploadStep.test.tsx`, "doesn't scroll or summarize a list it opens with"): render with a listed Excel and no drop. `scrollIntoView` is not called and no "· 3 parcelas" line is in the drop zone.
  Mutant: `--file apps/web/src/components/page/uploadData/FarmsUploadStep.tsx --find 'if (!lastDrop) return;' --replace 'if (!lastDrop) { const first = document.querySelector("[id^=upload-source-]"); if (first) revealElement(first); return; }' --test apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx`
- [x] 4.6 **Fix tripwire** (`FarmsUploadStep.test.tsx:437-461`, "counts what each method loaded and submits every row"). The list has an Excel and a drawn farm.
  - Pressing "Quitar todos" opens a `dialog` named "¿Quitar todos?" whose text says "Se quitan las 2 fuentes", and `upload.removeAll` is not called.
  - "Cancelar" closes the dialog, and `upload.removeAll` is still not called.
  - Pressing "Quitar todos" again and then the dialog's "Quitar todos" calls `upload.removeAll` once.

  Mutant: `--file apps/web/src/components/page/uploadData/FarmsUploadStep.tsx --find 'sources.length > 1 ? setConfirmRemoveAll(true)' --replace 'false ? setConfirmRemoveAll(true)' --test apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx`
- [x] 4.7 **Regression guard** (`FarmsUploadStep.test.tsx:503-521`, the one-KMZ list). "Quitar todos" calls `upload.removeAll` once, and no dialog opens.
  Mutant: `--file apps/web/src/components/page/uploadData/FarmsUploadStep.tsx --find ': upload.removeAll()' --replace ': setConfirmRemoveAll(true)' --test apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx`
- [x] 4.8 **Fix tripwire** (`SourceBlock.test.tsx`). A file block's root `rulesOf(...)` (`test/injectedRules.ts`) contains `scroll-margin-top:80px`.
  Mutant: `--file apps/web/src/components/page/uploadData/SourceBlock.tsx --find 'scrollMarginTop: `${APP_HEADER_HEIGHT + 16}px`' --replace 'scrollMarginTop: 0' --test apps/web/src/components/page/uploadData/SourceBlock.test.tsx`
- [ ] 4.9 **Manual check** (`pnpm dev`, `/polygons-validation/upload-data`, Chrome, after `pnpm exec tsc --noEmit`). jsdom doesn't lay out or scroll, so the jsdom tests can't check where the page ends up.
  - Drop an Excel and see the page glide to its block, with the header clear of it.
  - Turn on "Reduce motion" in macOS and see it jump without animation.
- [x] 4.10 Run `pnpm exec vitest run src/utils/scroll.test.ts src/components/page/uploadData src/components/reusable src/locales src/config/typeScale.test.ts`, then `pnpm exec tsc --noEmit` and `pnpm run lint`.

## Must not

- Scroll on mount, on an Excel attached to a listed geo file, or on a re-read.
- Add an undo, or confirm when the list has one source.
- Use `DropAnalysisModal` itself: its title speaks of the analysis.
- Change `DropZone`'s `default` look.
- Touch `docs/`.
