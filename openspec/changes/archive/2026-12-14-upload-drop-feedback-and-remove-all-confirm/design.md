## Context

This is change 3 of 3. It assumes changes 1 and 2 are already in the tree:

- change 1, `upload-file-state-and-error-summary`, adds `rowCounts` and the `validOfLoaded` text;
- change 2, `upload-file-blocks-and-errors-panel`, adds `SourceBlock` and `sourceBlockId`.

Today (paths under `apps/web/src/`):

- `components/reusable/DropZone.tsx` has no state and no slot for feedback. In the `flow` look (`:79-135`) it shows only the call to action, the browse text and the extensions. It is used only by `FarmsUploadStep.tsx:230-257` and `PairDropZone.tsx` (checked with `grep`).
- The drop zones call `upload.addExcelFiles` and `upload.addGeoFiles` (`FarmsUploadStep.tsx:235, 249`). Method 3 calls `addGeoFileWithExcel` once it has both files (`:171-182`). `addSources` (`useUploadSources.ts:96-117`) returns nothing.
- Nothing in the upload scrolls. The app header is sticky and `APP_HEADER_HEIGHT` is 64 (`components/page/flow/flowLayoutSizes.ts:3`). The step footer is fixed (`StepFooter.tsx:107`). The landing reacts to reduced motion in CSS only (`landing/entrance.ts:19`). No code in `src/` reads `matchMedia`.
- "Quitar todos" (`FarmsUploadStep.tsx:378-383`) calls `upload.removeAll` (`useUploadSources.ts:210`, `setSources([])`) at once.
- `DropAnalysisModal` (`components/reusable/Modals/DropAnalysisModal.tsx:14-46`) is a warning `ActionModal` (`ActionModal.tsx:6-45`) with "Cancelar" outlined and the destructive answer in `color: "error"`. The `interface-style` spec, "Removing has one look, and a destructive answer is not blue", requires the destructive answer in the error colour.
- `MethodologyDocument.test.tsx:178-193` mocks `Element.prototype.scrollIntoView` to test scrolling.

User decisions:

- After a file is read, scroll smoothly to its block, and respect reduced motion.
- The drop zone shows a short summary of the last upload.
- "Quitar todos" asks first when there is more than one file, using the `DropAnalysisModal`-style dialog.
- Accepted defaults:
  - the scroll happens once per drop, to its first listed file;
  - the summary belongs to the method that got the drop and goes away with its files;
  - the confirmation counts sources, files or drawn farms.

## Goals / Non-Goals

**Goals:**
- A summary line in the drop zone, and a scroll to the dropped file's block.
- A confirmation for "Quitar todos" with more than one source.

**Non-Goals:**
- An undo for "Quitar todos". The confirmation is the decision.
- Scrolling after an Excel is attached to a listed geo file. That button already lives in the file's block.
- Mobile and tablet layout.
- Any change to what "Quitar todos" drops beyond the list. It still drops nothing else (spec "Confirming the list keeps the results that still describe it").

## Decisions

### 1. The add functions return what they listed

In `useUploadSources.ts`, `addSources` declares `const added: string[] = [];`. Right after the source is put in the list (change 1's `if (keep(source)) { setSources(...); ... }`), it runs exactly

```ts
          added.push(source.key);
```

and after the loop it returns `added`. Its type is `Promise<string[]>`. `addExcelFiles`, `addGeoFiles` and `addGeoFileWithExcel` return it. A file the generation check drops (`:107`) or `keep` rejects is not in `added`. `UploadSourcesState` picks up the new types. The test helper `uploadState` (`FarmsUploadStep.test.tsx:85-98`) returns `vi.fn().mockResolvedValue([])` for the three add functions.

*Alternative rejected:* storing the "last drop" in the hook. The hook doesn't know about methods, and a page that remounts with the list kept (`kept: true`) must not show an old summary or scroll.

### 2. `revealElement` in `utils/scroll.ts`

```ts
/** Scrolls the element into view: smoothly, unless the user asked for reduced motion. */
export const revealElement = (element: Element) => {
  const reduce =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  element.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
};
```

Reading `matchMedia` when it is called means no hook is needed. jsdom has no `matchMedia`, so in tests the default is smooth. `SourceBlock`'s root gets `scrollMarginTop: \`${APP_HEADER_HEIGHT + 16}px\``, so the block lands below the sticky header.

*Alternative rejected:* a CSS `scroll-behavior` with a reduced-motion media query on `html`. It would change every scroll in the app.

### 3. The last drop and its summary in `FarmsUploadStep`

State: `const [lastDrop, setLastDrop] = useState<{ method: Method; keys: string[] } | null>(null);`. A small helper:

```ts
  const remember = (key: Method) => (keys: string[]) => {
    if (keys.length > 0) setLastDrop({ method: key, keys });
  };
```

The drop handlers:

- method 1: `onDrop={(files) => void upload.addExcelFiles(files).then(remember("excel"))}`;
- method 2: the same with `addGeoFiles` and `"geoData"`;
- method 3: `choosePairFile` uses `void addGeoFileWithExcel(geo, excel).then(remember("geoExcel"))`.

The scroll runs in an effect, after the render that has the new blocks:

```ts
  useEffect(() => {
    if (!lastDrop) return;
    const block = document.getElementById(sourceBlockId(lastDrop.keys[0]));
    if (block) revealElement(block);
  }, [lastDrop]);
```

The summary, per method:

```ts
  const dropSummary = (key: Method): React.ReactNode => {
    if (lastDrop?.method !== key) return null;
    const dropped = sources.filter((source) => lastDrop.keys.includes(source.key));
    if (dropped.length === 0) return null;
    const { listed, valid } = rowCounts(dropped);
    ...
  };
```

The text is `[dropped.length === 1 ? sourceLabel(dropped[0], t) : t("common:farmsUpload:fileCount", { count: dropped.length }), valid === listed ? t("common:farmsUpload:farmCount", { count: listed }) : t("common:farmsUpload:validOfLoaded", { valid, count: listed })].join(" · ")`.

A module-local `DropSummary` component draws it: `role="status"`, `fontSize: 14`, `CheckCircleRoundedIcon` in `FLOW_COLORS.ok` when the files are valid, or `WarningAmberRoundedIcon` with the text in `FLOW_COLORS.warn` when they aren't. Long names are cut with `wordBreak: "break-word"`.

`DropZone` gets an optional `summary?: React.ReactNode`, drawn under the extensions in the `flow` look only. Methods 1 and 2 pass `summary={dropSummary("excel")}` and `summary={dropSummary("geoData")}`. Method 3 renders `dropSummary("geoExcel")` under its grid when no pair file is waiting, in the place of the "waiting" text (`:287-295`).

The summary is derived from `sources` on every render. Removing the file or its rows updates it, and removing the whole file hides it. Changing method keeps `lastDrop`, so going back shows the line again while its files are listed. `lastDrop` is local state, so a page opened with a kept list starts without a summary and without scrolling.

### 4. "Quitar todos" asks with more than one source

```ts
  const [confirmRemoveAll, setConfirmRemoveAll] = useState(false);
  const askRemoveAll = () =>
    sources.length > 1 ? setConfirmRemoveAll(true) : upload.removeAll();
```

The `RemoveButton` (`:380`) calls `askRemoveAll`. The dialog is added to the `hidden` fragment (`:444-471`), so both variants have it:

```tsx
      <ActionModal
        maxWidth="sm"
        icon={<WarningAmberRoundedIcon />}
        tone="warn"
        isOpen={confirmRemoveAll}
        handleClose={() => setConfirmRemoveAll(false)}
        title={t("common:farmsUpload:removeAllConfirm:title")}
        description={t("common:farmsUpload:removeAllConfirm:description", { count: sources.length })}
        actions={[
          { title: t("common:farmsUpload:removeAllConfirm:cancel"), handler: () => setConfirmRemoveAll(false), variant: "outlined" },
          { title: t("common:farmsUpload:removeAllConfirm:confirm"), handler: () => { setConfirmRemoveAll(false); upload.removeAll(); }, variant: "contained", color: "error" },
        ]}
      />
```

This is the same `ActionModal` pattern as `DropAnalysisModal`, with its own texts. `DropAnalysisModal`'s title, "Se borrará el análisis", would be false here.

### 5. Texts

In `locales/es/common.json` and `locales/en/common.json`, under `farmsUpload`:

| key | es | en |
|---|---|---|
| `fileCount_one` / `_other` | `{{count}} archivo` / `{{count}} archivos` | `{{count}} file` / `{{count}} files` |
| `removeAllConfirm.title` | `¿Quitar todos?` | `Remove all?` |
| `removeAllConfirm.description_one` / `_other` | `Se quita 1 fuente de la lista, con sus parcelas. No se puede deshacer.` / `Se quitan las {{count}} fuentes de la lista, con todas sus parcelas. No se puede deshacer.` | `1 source leaves the list, with its farms. This can't be undone.` / `The {{count}} sources leave the list, with all their farms. This can't be undone.` |
| `removeAllConfirm.cancel` | `Cancelar` | `Cancel` |
| `removeAllConfirm.confirm` | `Quitar todos` | `Remove all` |

### Data shape

The add functions now return `Promise<string[]>`, which is internal to the web. There is no stored state.

### API contract

N/A.

### Cross-stack wiring

N/A.

## Signal trace

- **`lastDrop`.**
  - Emitter: `FarmsUploadStep`'s drop handlers, from the keys returned by `useUploadSources`.
  - Consumer: the scroll effect, which scrolls to the block, and `dropSummary`, which draws the line.
  - State change: local `lastDrop`.
  - External record: N/A, browser only.
- **The "Quitar todos" confirmation.**
  - Emitter: `askRemoveAll`.
  - Consumer: the user, through `ActionModal`. "Quitar todos" calls `upload.removeAll`.
  - State change: local `confirmRemoveAll`, then the list emptied.
  - External record: N/A.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `components/page/uploadData/useUploadSources.ts` | A read that ends after the flow started over must not be listed, so it must not be returned either. A file `keep` rejects isn't listed. | `:102-108`, `:121-126`; #275 (991ec881) |
| `components/page/uploadData/FarmsUploadStep.tsx` | Shared by both stages' upload pages, and stage 2 relies on "Quitar todos" with one Excel emptying the list at once (scenario "The list emptied"). The method radio group must keep its keyboard handling. | `:309-322`, `:378-383`; spec `farm-upload` "Confirming the list…"; #280 (5062aefe) |
| `components/reusable/DropZone.tsx` | A reusable component: the `default` look must not change, and the new slot is optional. | `:13-33`, `:137-202`; #208 (0723bce3) |
| `components/page/uploadData/SourceBlock.tsx` | Created by change 2; adding the scroll margin must not change its layout. | change 2 design Decision 1 |
| `utils/scroll.ts` (new) | jsdom and older browsers have no `matchMedia`, so a direct call would throw. | `typeof window.matchMedia` guard; `landing/entrance.ts:19` precedent |
| `locales/{es,en}/common.json` | Parity between locales, and Spanish "parcela". | `locales/locales.test.ts`; #278 |

## Risks / Trade-offs

- [The scroll moves the page when the user didn't ask] → It runs once per drop, only after a file is listed, and moves to the file just added, which is what C6 asks.
- [A user who drops on method 1 and then switches to method 2 doesn't see the summary there] → On purpose: the line belongs to the zone that got the files.
- [`removeAll` with exactly one source has no confirmation] → Decided: one source is one click to undo by uploading it again. The design only asked for several files.

## Migration Plan

None. Rollback is a revert.

## Open Questions

None.
