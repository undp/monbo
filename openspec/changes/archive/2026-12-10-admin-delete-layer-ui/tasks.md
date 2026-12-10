Web only; tests are Vitest beside the code. Run one file with
`pnpm exec vitest run <path>` from `apps/web`. Groups 1 and 2 are disjoint. Mutants run with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`.

## 1. Client and texts

Files: apps/web/src/api/adminLayers.ts, apps/web/src/locales/es/admin.json, apps/web/src/locales/en/admin.json

- [x] 1.1 Add `deleteAdminLayer(token, id)` with its doc comment (design, decision 1).
- [x] 1.2 Add the `admin:layers:delete:*`, `deletedDone` and `deleteError` keys in `es` and `en` (design, decision 4); remove `admin:layers:edit` only if nothing else reads it (`grep -rn "admin:layers:edit"`).

## 2. Layers page

Files: apps/web/src/components/page/admin/AdminLayersPageContent.tsx, apps/web/src/components/page/admin/AdminLayerPages.test.tsx

- [x] 2.1 Replace the «Editar» button by `EditIconButton` and add `DeleteIconButton`, the published reason and the `ConfirmDeleteModal` flow (design, decisions 2–3).
- [x] 2.2 Tests in `AdminLayerPages.test.tsx` (`describe("layers list")`), with `deleteAdminLayer` added to the `@/api/adminLayers` mock, one per scenario of «Delete a layer from the layers list»:
  - confirming deletes once with the id, renders the API's list and shows «Eliminaste la capa …» (fix tripwire: red pre-change, there is no trash);
  - a published layer's «Eliminar <alias>» is disabled and its row shows the reason (regression guard: mutant `--find "disabled={layer.enabled ||" --replace "disabled={false ||"` turns it red);
  - «Cancelar» closes the modal without calling the API;
  - a 409 keeps the row and shows the API's detail (regression guard: mutant that drops the reason, `--find "apiRefusalReason(e)" --replace "null"` in the delete handler, turns it red);
  - «Editar <alias>» navigates to `/admin/layers/<id>`, and no button has the text «Editar» alone.
- [x] 2.3 Run, from `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` (includes `locales.test.ts` and `typeScale.test.ts`).

Must not: change `ConfirmDeleteModal.tsx`, `AdminIconButtons.tsx`, the categories pages, or `schema.d.ts` by hand; write under `docs/`.
