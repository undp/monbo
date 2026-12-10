The documentation content is runtime content (the app renders it), so this change has tests. The test of 2.1 is a **fix tripwire**: red on the current `upload.md`, green after group 1.

## 1. The upload help

Files: apps/web/src/content/documentation/es/upload.md, apps/web/src/content/documentation/en/upload.md

- [x] 1.1 Apply design decisions 1, 2 and 3 to the Spanish page, with Chilean-neutral tuteo as the page already uses.
- [x] 1.2 Apply the same to the English page, same structure and same details label.

## 2. The documentation test

Files: apps/web/src/utils/documentation.test.ts

- [x] 2.1 Extract `visibleText(markdown)` from `countVisibleWords` (same walk) and make `countVisibleWords` count its result. Add the test of design decision 4. Write it **before** group 1's edits and observe it red against the unchanged `upload.md`; then do group 1.
  - Mutant (regression guard on the visible claim): in `apps/web/src/content/documentation/es/upload.md`, `--find 'Los datos obligatorios dependen del país.' --replace ''` → the test is red.
- [ ] 2.2 From `apps/web`: `pnpm exec vitest run src/utils/documentation.test.ts` passes, including the 1,400-word cap; `pnpm exec tsc --noEmit` and `pnpm run lint` pass.

## 3. CLAUDE.md

Files: CLAUDE.md

- [x] 3.1 Apply design decision 5. Done when, reading `CLAUDE.md`: line 28's bullet names `categories.json` and `fields.json`; a bullet names `GET /fields` and `DEFAULT_FIELDS`; the templates bullet names the generated examples and `upload-examples/`; the map-layers section ends with the field key rule; the security bullet names `link` fields and `attributes`. Every path and symbol named exists (`ls`/`grep` each).

## 4. Archive

Files: openspec/specs/methodology-documentation/spec.md, openspec/changes/explain-upload-fields-per-country/**

- [x] 4.1 `openspec validate explain-upload-fields-per-country --strict`; `openspec archive explain-upload-fields-per-country --yes`; the main requirement "The upload section explains how farms come in" has the "Data by country" bullet, the details paragraph and the two new scenarios.
