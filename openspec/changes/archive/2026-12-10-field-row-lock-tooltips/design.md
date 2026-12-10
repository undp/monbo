## Context

`FieldRow.tsx:49-56` gathers the row's lock reasons (`locks.enabled`, `required`, `inReport`, `edit`, without the file lock) and prints each as a `FormHelperText` under the row (`:169-173`). The locks come from `fieldLocks` (`fieldRules.ts:18-46`): a core field locks its three switches and its pencil with `admin:fields:locks:core`; a disabled builtin or custom field locks `required` and `inReport` with `admin:fields:locks:enableFirst`; `documents` locks its pencil with `admin:fields:locks:documents`; an unwritable file locks everything with `FILE_LOCK`, which the page shows once in its alert.

The switches are built by `switchControl` (`FieldRow.tsx:58-76`): a `FormControlLabel` around a MUI `Switch`, disabled by `!!lock || busy`, named through `slotProps.input["aria-label"]`. The pencil is `EditIconButton` (`:163`), which since #272 accepts `disabledReason` (`AdminIconButtons.tsx`): when off with a reason, the tooltip says it and the button gets `aria-describedby` to a `hidden` span.

The kind chips are at `FieldRow.tsx:119-138`; the built-in label is `admin:fields:row:kind:builtin` («Incluido» / «Built-in», `locales/es/admin.json` and `locales/en/admin.json`).

## Goals / Non-Goals

**Goals:** no visible lock text in rows; every lock reason reachable by pointer (tooltip) and by screen reader (description); a disabled field visible at a glance; a clearer built-in chip.

**Non-Goals:** categories' visible locks; lock rules; the file alert.

## Decisions

1. **The pencil uses `disabledReason`.** `EditIconButton` gets `disabledReason={locks.edit ? t(locks.edit) : undefined}`. It acts only while the button is off, and a pencil that is off only because of `busy` has no lock, so it gets no reason.
2. **A switch with a lock gets the same treatment, inline in `FieldRow.tsx`.** `switchControl` becomes a small component in the same file (`FieldSwitch`) so it can call `useId()`. When `lock` is set, it wraps the `FormControlLabel` in a MUI `Tooltip` titled with `t(lock)` (through a `<span>`, since a disabled control fires no pointer events), sets `slotProps.input["aria-describedby"]` to the id of a `<span id hidden>{t(lock)}</span>` rendered beside it, and keeps its `aria-label`. Without a lock (free, or only `busy`), it renders exactly as today.
   - *Rejected — extending `AdminIconButtons.tsx` to switches:* it is the icon buttons' component; a switch has a label and a different input.
   - *Rejected — a tooltip only:* a disabled switch takes no focus, so keyboard and screen reader users would lose the reason.
3. **The row drops the `reasons` block** (`:49-56`, `:169-173`) entirely. The file lock still shows once in the page's alert, and its controls also get it as tooltip and description through the same paths; that is harmless and consistent.
4. **«No activo» chip.** When `!field.enabled`, the row shows, after the kind chips, `<Chip size="small" icon={<WarningAmberRoundedIcon />} label={t("admin:fields:row:disabled")} />` styled with `FLOW_COLORS.bad` text and icon on `FLOW_COLORS.badBackground` (`flowStyles.ts:42-43`). New keys: `admin:fields:row:disabled` = «No activo» / «Not active».
5. **Chip rename.** `admin:fields:row:kind:builtin` becomes «Predefinido» / «Predefined». The key stays.

Data shape, API contract, cross-stack wiring: N/A — web-only presentation change.

Signal tracing: N/A — no signal between stages.

## Hazards (Step 2b)

- `apps/web/src/components/page/admin/FieldRow.tsx` — the switches' names are what tests and users target (`AdminFieldsPageContent.test.tsx:116,121-123,192`); the names must not change. The tooltip wrapper must not swallow clicks on an enabled switch: wrap only when locked. Evidence: #253, #268.
- `apps/web/src/components/page/admin/AdminFieldsPageContent.test.tsx` — `:96-106` and `:108-124` assert the visible reasons; they must be rewritten to the description, not deleted. `getByText` finds `hidden` spans, so visible absence is asserted with `{ ignore: "script, style, [hidden]" }`. Evidence: #272 used the same pattern.
- `apps/web/src/locales/{es,en}/admin.json` — parity test (`locales.test.ts`). Also touched by PR #273 (`fields.form.fixed`), a different line.
- `apps/web/src/components/page/admin/AdminIconButtons.tsx` — not changed; used as is.

## Risks / Trade-offs

- [Reasons are no longer visible without pointing] → Accepted by the user; the chips («Núcleo» with its lock, «No activo») show the state at a glance, and the description keeps screen readers informed.
- [A red chip for a state the admin chose on purpose may look like an error] → The user chose red with a warning icon.
