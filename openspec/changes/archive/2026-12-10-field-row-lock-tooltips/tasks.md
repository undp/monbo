Groups 1 and 2 write disjoint files.

## 1. Field row: reasons in tooltips, «No activo» chip, chip rename

Files: apps/web/src/components/page/admin/FieldRow.tsx, apps/web/src/locales/es/admin.json, apps/web/src/locales/en/admin.json

- [x] 1.1 Locales: `admin:fields:row:kind:builtin` = «Predefinido» / «Predefined»; new `admin:fields:row:disabled` = «No activo» / «Not active».
- [x] 1.2 Turn `switchControl` into a `FieldSwitch` component in `FieldRow.tsx`. With a lock: Tooltip titled `t(lock)` around a `<span>` that wraps the `FormControlLabel`, `aria-describedby` on the switch input pointing to a `useId()` `<span hidden>{t(lock)}</span>`; `aria-label` unchanged. Without a lock: unchanged markup.
- [x] 1.3 Pass `disabledReason={locks.edit ? t(locks.edit) : undefined}` to `EditIconButton`.
- [x] 1.4 Remove the `reasons` array and its `FormHelperText` block.
- [x] 1.5 Add the «No activo» chip (warning icon, `FLOW_COLORS.bad` on `FLOW_COLORS.badBackground`) when `!field.enabled`.

## 2. Tests

Files: apps/web/src/components/page/admin/AdminFieldsPageContent.test.tsx

- [x] 2.1 Rewrite «locks producer, crop type and production with the core reason»: for each core row, every switch and the pencil (named as today) have the description «The app needs this field: you can only change its position.» (`getByRole(..., { name, description })`), and `queryByText` of that reason with `{ ignore: "script, style, [hidden]" }` is null. **Fix tripwire** (red pre-change: no description). Mutant: `--find 'aria-describedby": reasonId' --replace 'aria-describedby": undefined'` (adjust to the exact literal 1.2 writes) → red.
- [x] 2.2 Rewrite «disables a field and then asks to enable it…»: after disabling Cooperative, the row shows «Not active», its required and report switches are disabled and have the description «Enable the field to change this.», and the reason is not visible text. **Fix tripwire.** Mutant: `--find '{!field.enabled && (' --replace '{false && ('` → red.
- [x] 2.3 New test: the pencil «Edit Documents» is disabled with the description «Its column names are fixed: it can't be edited.», and no visible text says it. **Fix tripwire.** Mutant: `--find 'disabledReason={locks.edit ? t(locks.edit) : undefined}' --replace 'disabledReason={undefined}'` → red.
- [x] 2.4 New test: Region, Cooperative and Documents rows show the chip «Predefined», no row shows «Built-in», and an enabled custom field's switches have no description. **Regression guard** (the description part); the chip text part is a fix tripwire. Mutant: in `FieldSwitch`, `--find 'lock ? (' --replace 'true ? ('` (adjust to the literal 1.2 writes) → red on the no-description assertion.

## 3. Close

- [x] 3.1 From `apps/web`: `pnpm exec vitest run src/components/page/admin src/locales`, `pnpm exec tsc --noEmit`, `pnpm run lint`.
