## 1. Helper

Files: apps/web/src/utils/apiParams.ts, apps/web/src/utils/apiParams.test.ts

- [x] 1.1 Add `apiParamsOptions` (design.md, decision 1) with tests: params land in `replace`; `rename` renames keys; `count: "3"` adds `count: 3`; without `count` there is no `count` key; a param `lng` stays inside `replace`.

## 2. Call sites

Files: apps/web/src/utils/parseRefusalMessage.ts, apps/web/src/utils/geoFile.ts, apps/web/src/utils/geoFile.test.ts, apps/web/src/components/page/admin/fieldRefusals.ts, apps/web/src/components/page/admin/fieldRefusals.test.ts, apps/web/src/components/page/admin/RasterUploadSection.tsx, apps/web/src/components/page/admin/RasterUploadSection.test.tsx, apps/web/src/components/page/admin/AdminLayerEditorPageContent.tsx

- [x] 2.1 Fix tripwires first, red on the unchanged tree (each with the real i18next instance the tests already use, not a mocked `t`): `geoIssueText` with an issue whose params include `lng: -200` returns a string and does not throw; `fieldRefusalMessage` with params including `lng: 5` returns the translated sentence; `RasterUploadSection`'s issue text for an unknown code with `defaultValue: "x"` in params shows the API's `message`, not `x` (test through the component, as `RasterUploadSection.test.tsx` already does).
- [x] 2.2 Use `apiParamsOptions` in `parseRefusalMessage.ts` (with `PLACEHOLDER_NAME`), `geoFile.ts` (`geoIssueText`, with `feature` among the params), `fieldRefusals.ts`, `RasterUploadSection.tsx` (`issueText`, arrays joined first) and `AdminLayerEditorPageContent.tsx` (resolution issues).
- [x] 2.3 Search `apps/web/src` for any other `t(` call that spreads API params (`...issue.params`, `...detail.params`, `...params` of an API error) and convert it the same way; list what you found in the commit body.
- [x] 2.4 `AdminLayerEditorPageContent.tsx` has no focused test of its 409 path; if adding one costs more than a small render test, state in the deliverable that it is covered by the helper's test and the identical pattern, as the per-task escape hatch, with the manual check: upload a raster whose resolution doesn't match in `/admin` and read the snackbar.
- [x] 2.5 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test`.

Groups 1 and 2 write disjoint files.

Minimal mutants (post-change tree, each turns its test red):
- Helper: `--file apps/web/src/utils/apiParams.ts --find 'replace:' --replace '...renamed, replace:' --test src/utils/apiParams.test.ts` (adapt the name of the renamed-params variable; the mutant re-spreads the params as options).
- geo site: `--file apps/web/src/utils/geoFile.ts --find '...apiParamsOptions(' --replace '...issue.params, ...apiParamsOptions(' --test src/utils/geoFile.test.ts`.
