Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <f> --find '<s>' --replace '<s>' --test <test> --expect red`, from `apps/web`. Where a `--find` names code this change writes, use the string given here; if the code ends up different, adapt it and say so in the report. Tests mock `@/api/*`, never `fetch`. Fix tripwires are red before their fix (no trash icon, no `delete` lock).

## 1. Client and rules

Files: apps/web/src/api/adminCategories.ts, apps/web/src/components/page/admin/categoryRules.ts, apps/web/src/components/page/admin/categoryRules.test.ts

- [x] 1.1 `api/adminCategories.ts`: `deleteAdminCategory(token, id)` → `request<AdminCategories>(`/categories/${encodeURIComponent(id)}`, { token, method: "DELETE" })`, with a comment listing 400/404/409 as `deleteAdminField` does.
- [x] 1.2 `categoryRules.ts`: export `BUILT_IN_CATEGORY_ID = "deforestation"` (comment: the API's `DEFAULT_CATEGORY_ID`); add `delete` to `CategoryLocks` and `categoryLocks` (design decision 1). Write it as `delete: category.layerCount > 0 ? { reason: "anyLayers", count: category.layerCount, layers: names(own) } : null`.
- [x] 1.3 Tests in `categoryRules.test.ts` (fix tripwires): a category with one hidden layer gets a `delete` lock naming its alias; an empty one gets `null`; unreadable gets `unreadable`; `describeLock(lock, "delete", t)` names the layers. Mutant: `--file src/components/page/admin/categoryRules.ts --find 'delete: category.layerCount > 0' --replace 'delete: category.layerCount > 1' --test src/components/page/admin/categoryRules.test.ts --expect red`.

## 2. Card, page and texts

Files: apps/web/src/components/page/admin/CategoryCard.tsx, apps/web/src/components/page/admin/AdminCategoriesPageContent.tsx, apps/web/src/components/page/admin/AdminCategoriesPageContent.test.tsx, apps/web/src/locales/es/admin.json, apps/web/src/locales/en/admin.json

- [x] 2.1 `CategoryCard.tsx`: props `onDelete` and `deleting`; the pencil (design decision 4); the trash icon unless `category.id === BUILT_IN_CATEGORY_ID`, off-limits when `!editable || !!locks.delete || updating || deleting`; the delete lock's `FormHelperText` (design decision 1). Update the component's doc comment.
- [x] 2.2 `AdminCategoriesPageContent.tsx`: the flow of design decision 3 with `ConfirmDeleteModal`.
- [x] 2.3 Locales (`es` and `en`, same keys): `admin:categories:delete:title`, `:delete:description`, `deletedDone`, `deleteError`, `locks:delete`; remove `admin:categories:edit` if `grep -rn "admin:categories:edit\"" src` finds no other reader. Spanish in tuteo, matching the fields texts (`admin:fields:delete:*`).
- [x] 2.4 Tests in `AdminCategoriesPageContent.test.tsx` (add `deleteAdminCategory: vi.fn()` to the mock): (a) fix tripwire: confirming the modal of `frontier` calls `deleteAdminCategory` once with `("token", "frontier")`, the card disappears (mock returns the list without it) and the snackbar says it was deleted; (b) «Cancel» closes the modal and doesn't call the API; (c) the `deforestation` card has «Edit Deforestation» and no «Delete Deforestation»; (d) a category with `layerCount: 1` and a hidden layer in the list has «Delete …» disabled and the card shows the layer's alias in the delete reason; (e) a 409 refusal shows `deleteError` with the API's detail; (f) a 404 reloads `listAdminCategories`; (g) unreadable file: no enabled delete button. Update the existing edit test (`:115-124`) to the pencil's name. Mutants: `--file src/components/page/admin/CategoryCard.tsx --find 'category.id !== BUILT_IN_CATEGORY_ID' --replace 'true' --test src/components/page/admin/AdminCategoriesPageContent.test.tsx --expect red`; `--find '!!locks.delete' --replace 'false'` same file and test.
- [x] 2.5 From `apps/web`: `pnpm exec vitest run src/components/page/admin src/locales src/config/typeScale.test.ts`, then `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test`.

Groups 1–2 write disjoint files (informative only; they run in order).
