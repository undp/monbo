# Tasks — upload-state-loaded-label

Run commands from `apps/web`. Group 1 is written first.

## 1. Fix tripwires (write first, observe red)
Files: apps/web/src/components/page/uploadData/FarmRowsTable.test.tsx, apps/web/src/components/page/uploadData/SourceBlock.test.tsx, apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx, apps/web/src/components/page/uploadData/MethodButton.test.tsx

- [x] 1.1 `FarmRowsTable.test.tsx`: **fix tripwire**: a row of an uploadable file reads «Cargada» (not «Válida») and its state cell's computed colour is `rgb(30, 122, 69)` (`FLOW_COLORS.ok`); in English it reads "Loaded".
- [x] 1.2 Change every other assertion on «Válida» / "Valid" (row state) and «V de N válidas» / "V of N valid" (summaries) to the new texts (`grep -rn "Válida\|válidas\|of [0-9]* valid" src --include=*.test.*`): `SourceBlock.test.tsx`, `FarmsUploadStep.test.tsx` (e.g. its Estado table rows and "0 de 5 válidas"), `MethodButton.test.tsx`. Observe them red before 2.1. Mutant (post-change tree): `--find '"valid": "Cargada"' --replace '"valid": "Válida"'` in `src/locales/es/common.json` → red.

## 2. Texts
Files: apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 2.1 Decision 1.

## 3. Verify
Files: (none written)

- [ ] 3.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` (the known local `i18n.test.ts` slash failure and `remark-gfm` are pre-existing). `grep -rn "Válida\b\|válidas" src/locales/es/common.json` shows no upload-list text left.
- [x] 3.2 Run the mutant of 1.2 with `falsify.mjs` and record it red.
