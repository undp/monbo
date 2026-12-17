Requires `design-tokens` applied (it removes `FIELD` from the login). Groups 1 and 2 write disjoint
files. FT = fix tripwire (observe it red before the fix), RG = regression guard (falsify it on the
final tree with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <f> --find <a> --replace <b> --test <t>`).
Run the tests from `apps/web` with `pnpm exec vitest run <path>`. The before/after screenshots are
the orchestrator's, not a task.

## 1. "Back to home" in the admin's header

Files: apps/web/src/components/reusable/Header/MainNavigation.tsx, apps/web/src/components/reusable/Header/MainNavigation.test.tsx, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 1.1 FT in `MainNavigation.test.tsx`: rewrite the case at `:120-127` so that on `/en/admin/layers` and on `/en/admin` (the login, no session) the bar's links are exactly "Back to home" (`/en`) and "Methodology" (`/en/documentation`), in that order, neither with `aria-current`; and on `/admin` in Spanish "Volver al inicio" goes to `/`. In the case at `:145-190`, the menu's items become "Capas", "Categorías", "Campos", "Uso", "Volver al inicio", "Metodología", "Cerrar sesión". Red before the fix.
- [x] 1.2 RG in the same file: on `/` and `/documentation` the bar's links are still "Inicio", "Análisis" and "Metodología", without "Volver al inicio".
- [x] 1.3 Implement design D1 and add `header.admin.backHome` to both `common.json`. 1.1 and 1.2 green. Mutant: `--file apps/web/src/components/reusable/Header/MainNavigation.tsx --find 'label: t("common:header:admin:backHome"),' --replace 'label: t("common:header:home"),' --test apps/web/src/components/reusable/Header/MainNavigation.test.tsx` → red.

## 2. The login

Files: apps/web/src/components/page/admin/AdminLoginPageContent.tsx, apps/web/src/components/page/admin/AdminLoginPageContent.test.tsx, apps/web/src/locales/es/admin.json, apps/web/src/locales/en/admin.json

- [x] 2.1 FT, new `AdminLoginPageContent.test.tsx`: render in Spanish with `I18nextProvider` and an `AdminSessionContext.Provider` whose `login` is a `vi.fn()` (no API module, no `fetch`). "Mostrar clave" turns the field's `type` from `password` to `text`, is then named "Ocultar clave", calls `login` never and keeps the value; pressing it again hides it; sending the form while shown calls `login` with the exact value typed and leaves the `type` as `password`. The field has `spellcheck="false"`. Red before the fix.
- [x] 2.2 FT in the same file, the field's errors: with nothing typed, and with only spaces, "Ingresar" is enabled, and sending shows "Ingresa la clave.", calls `login` never, sets `aria-invalid="true"`, has the message's element among the field's `aria-describedby`, and leaves the focus on the field. `login` rejecting with `new AdminApiError(401, "x")`, and with 422, shows "La clave no es correcta." the same way and keeps the value; typing then removes it and `aria-invalid`. Red before the fix.
- [x] 2.3 RG in the same file, the other errors: `it.each` over 429 with `retryAfterSeconds` 600 ("…en 10 minutos."), 404, 403 and a plain `Error` (the network text): the message is in a `role="alert"`, `aria-invalid` is not `"true"`, and "Ingresar" is enabled again. RG: falsify it with 2.5's third mutant.
- [x] 2.4 In the same file: with `login` pending, "Ingresar" is disabled and a second `submit` of the form doesn't call it again; once it resolves, the field is empty; with a `session` in the context, the router replaces to `/admin/layers`; and, spying on `console.log`, `info`, `warn` and `error`, after a success and after a 401 no call contains the passkey, nor does `sessionStorage`, `localStorage` or any element outside the field. The second `submit` is FT, the rest RG.
- [x] 2.5 Implement design D2 and D3, with `login.show`, `login.hide` and `login.errors.required` in both `admin.json`. 2.1 to 2.4 green. Mutants (`--file apps/web/src/components/page/admin/AdminLoginPageContent.tsx --test apps/web/src/components/page/admin/AdminLoginPageContent.test.tsx`): `--find 'if (!passkey.trim()) return failField("required");' --replace ''` → red; `--find 'if (status === 401 || status === 422) failField("invalid");' --replace 'if (status === 401) failField("invalid");'` → red; the same `--find` with `--replace 'if (status >= 400) failField("invalid");'` → red; `--find 'if (submitting) return;' --replace ''` → red; `--find 'setPasskey("");' --replace ''` → red.

## 3. Whole-app checks

Files: apps/web/src/locales/es/admin.json, apps/web/src/locales/en/admin.json

- [ ] 3.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` (with `src/locales/locales.test.ts`) and `pnpm run build` pass.
