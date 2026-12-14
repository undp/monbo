## Why

The design review of 10 Dec 2026 (stage 1 upload, findings C6 and C9) found two more problems. Dropping a file barely changes the screen: the drop zone looks the same and the list is below the fold. And with several files listed, "Quitar todos" deletes them all at once, with no confirmation and no undo. This is the last of three changes. It relies on change 2 (`upload-file-blocks-and-errors-panel`) for the file blocks it scrolls to.

## What Changes

- **The drop zone shows the last upload.** When the files dropped on a method have been read, that method's drop zone shows a short line under its call to action:
  - one file: "03_….xlsx · 5 parcelas ✓";
  - several files: "3 archivos · 12 parcelas ✓";
  - a file that can't be uploaded: "03_….xlsx · 0 de 5 válidas", in the warning colour.

  The line goes away when those files leave the list. Method 3 shows it under its two drop zones.
- **The page scrolls to the new file.** Once a drop is read, the page scrolls smoothly to the block of the first file it listed. Under reduced motion it jumps there without the animation. The block stays clear of the sticky header.
- **"Quitar todos" asks first when the list has more than one source** (files or drawn farms). The dialog has the same warning look as `DropAnalysisModal`: "Cancelar" keeps everything, and "Quitar todos", in the error colour, empties the list. With a single source it still removes it at once.
- `useUploadSources`' add functions return the keys of the sources they listed.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `farm-upload`: adds "A drop shows what it added" and "Removing several sources asks first".

## Impact

- Web only:
  - `components/page/uploadData/FarmsUploadStep.tsx`, `useUploadSources.ts` and `SourceBlock.tsx` (scroll margin);
  - `components/reusable/DropZone.tsx` (a summary slot);
  - new `utils/scroll.ts`;
  - `locales/{es,en}/common.json`;
  - their tests.
- No API, contract or PDF change. Both upload pages get it.
