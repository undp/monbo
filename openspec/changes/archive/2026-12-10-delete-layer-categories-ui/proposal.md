## Why

D18 (undp/monbo#236) asks for the admin's categories page to delete a category with a trash
icon and a confirmation modal, and to turn «Editar» into a pencil, as CAMPOS-12 did for
fields. A category with layers can't be deleted, and the admin must see which layers use
it. The API route comes from `delete-layer-categories`.

## What Changes

- `deleteAdminCategory(token, id)` in `apps/web/src/api/adminCategories.ts`.
- Category cards: «Editar» becomes `EditIconButton`; every category except
  `deforestation` gets `DeleteIconButton`.
- A new `delete` lock in `categoryRules.ts`: a category with any layer has its trash icon
  off-limits, and the card says which layers use it (by alias) and what to do.
- The categories page opens the shared `ConfirmDeleteModal`, calls the API on confirm,
  shows the list the API returns and a snackbar; a 404 reloads the list; any other refusal
  shows the API's reason.
- New `es`/`en` texts under `admin:categories`.

## Non-goals

- The API (`delete-layer-categories`).
- The layers page and its delete flow (CAMPOS-14).
- The category editor page (`/admin/categories/{id}`): it keeps its form; deleting happens
  from the list.
- `docs/`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `layer-administration`: "Category administration UI" adds the pencil, the trash icon
  with its modal, the delete lock that names the layers, and no trash on `deforestation`.

## Impact

- Web: `api/adminCategories.ts`, `components/page/admin/AdminCategoriesPageContent.tsx`,
  `CategoryCard.tsx`, `categoryRules.ts`, `locales/{es,en}/admin.json`, and their tests.
- Shared with CAMPOS-14: `locales/*/admin.json` (different keys; a merge may need a manual
  resolution of adjacent lines).
