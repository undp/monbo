Groups 1, 2 and 3 write disjoint files.

## 1. Shared icon button: off-reason in the tooltip and the description

Files: apps/web/src/components/page/admin/AdminIconButtons.tsx, apps/web/src/components/page/admin/AdminIconButtons.test.tsx

- [x] 1.1 Add `disabledReason?: string` to `Props` in `AdminIconButtons.tsx`, documented in one line. In `ActionIconButton`, when `disabled && disabledReason`: the `Tooltip` title is the reason, the `IconButton` gets `aria-describedby={reasonId}` (`const reasonId = useId()`), and a `<span id={reasonId} hidden>{disabledReason}</span>` sits inside the wrapper span after the button. Otherwise nothing changes (title = label, no `aria-describedby`, no hidden span). `aria-label` stays the label in every case.
- [x] 1.2 New `AdminIconButtons.test.tsx` (Vitest + Testing Library, with the i18n setup the other admin tests use):
  - off with a reason: `getByRole("button", { name: "Delete GFW 2020-2023", description: "Hide GFW 2020-2023 to be able to delete it." })` exists and is disabled; hovering its wrapper (`fireEvent.mouseOver`) shows a `tooltip` role with the reason. **Fix tripwire** (red before 1.1: the prop doesn't exist). Mutant: `--find 'aria-describedby={reasonId}' --replace 'aria-describedby={undefined}'` → red.
  - on with a reason: the tooltip says «Delete Test areas» and the button's description is empty. **Regression guard.** Mutant: `--find 'disabled && disabledReason' --replace 'disabledReason'` → red.
  - off without a reason: the tooltip says the label. **Regression guard.** Mutant: `--find 'const title = disabled && disabledReason ? disabledReason : label;' --replace 'const title = disabledReason ?? "";'` → red (adjust the find literal to the exact line 1.1 writes, keeping the same mutation).

## 2. Layers list: pass the reason, drop the visible line

Files: apps/web/src/components/page/admin/AdminLayersPageContent.tsx, apps/web/src/locales/es/admin.json, apps/web/src/locales/en/admin.json

- [x] 2.1 `admin:layers:delete:publishedReason` becomes «Oculta {{name}} para poder eliminarla.» in `es` and «Hide {{name}} to be able to delete it.» in `en`.
- [x] 2.2 In `AdminLayersPageContent.tsx`, pass `disabledReason={layer.enabled ? t("admin:layers:delete:publishedReason", { name: <the alias the trash's name uses>, ...AS_TEXT }) : undefined}` to the trash, and delete the `{layer.enabled && (<Box component="span" …>{t("admin:layers:delete:publishedReason")}</Box>)}` block. Import `AS_TEXT` if the file doesn't already.

## 3. Layers list tests

Files: apps/web/src/components/page/admin/AdminLayerPages.test.tsx

- [x] 3.1 Rewrite «turns the trash off for a published layer and says why»: the button named «Delete IDEAM 2020-2023» is disabled and has the description «Hide IDEAM 2020-2023 to be able to delete it.» (`getByRole` with `description`); `queryByText` of that reason with `{ ignore: "script, style, [hidden]" }` is null; and the old «Hide it to be able to delete it.» is gone. **Fix tripwire** (red pre-change: no description). Mutant on the post-change tree: `--find 'disabledReason={layer.enabled ?' --replace 'disabledReason={false ?'` → red.
- [x] 3.2 Add «a hidden layer's trash has no reason»: with `hidden()` («Test areas»), the button named «Delete Test areas» is enabled and its description is empty. **Regression guard.** Mutant: `--find 'disabledReason={layer.enabled ?' --replace 'disabledReason={true ?'` → red (the shared button would still ignore it while enabled, so if this mutant stays green, assert instead that the trash's description is empty while its switch is pending — `updating` makes it off — and use that as the guard).

## 4. Close

- [x] 4.1 From `apps/web`: `pnpm exec vitest run src/components/page/admin src/locales`, `pnpm exec tsc --noEmit`, `pnpm run lint`. All green.
