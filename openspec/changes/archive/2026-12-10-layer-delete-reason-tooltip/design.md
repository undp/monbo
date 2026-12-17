## Context

The admin's pencil and trash are one shared component, `ActionIconButton` in `apps/web/src/components/page/admin/AdminIconButtons.tsx:17-36`: a MUI `Tooltip` whose title is the label «Eliminar {{name}}» (`admin:actions:delete`), wrapping a `<span>` (so the tooltip still works on a disabled button) and an `IconButton` whose `aria-label` is the same label. `EditIconButton` and `DeleteIconButton` (`:39-46`) pass a `labelKey` and an icon.

The layers list renders the trash at `AdminLayersPageContent.tsx:320-324`, off when `layer.enabled || updating === layer.id || deleting`, and, when `layer.enabled`, a muted line of visible text under the buttons (`:326-333`) with `admin:layers:delete:publishedReason` («Ocúltala para poder eliminarla.», `locales/es/admin.json:81`; «Hide it to be able to delete it.», `locales/en/admin.json:81`). That key has no other consumer (`grep publishedReason` finds only `AdminLayersPageContent.tsx:331`).

Categories (`CategoryCard.tsx:224-238`) and fields (`FieldRow.tsx:163-174`) show their own reasons as `FormHelperText` and stay as they are.

## Goals / Non-Goals

**Goals:**

- A published layer's off trash says why in its tooltip, with the layer's alias.
- Screen readers still get the reason, through the button's accessible description.
- The row loses the repeated visible line.

**Non-Goals:**

- Categories and fields keep their visible reasons.
- No change to when the trash is off, to the pencil, or to the «not public» note row.

## Decisions

1. **An optional `disabledReason?: string` prop on the shared `Props` of `AdminIconButtons.tsx`.** When `disabled && disabledReason`, `ActionIconButton` uses the reason as the `Tooltip` title, and the `IconButton` gets `aria-describedby={reasonId}` pointing at a `<span id={reasonId} hidden>{disabledReason}</span>` rendered next to it inside the wrapper span; `reasonId` comes from React's `useId()`. Otherwise it behaves exactly as today (title = label, no `aria-describedby`, no hidden span). The `aria-label` stays the label in every case, so «Eliminar GFW 2020-2023» keeps being the button's name and the existing tests that find it by name keep working.
   - *Why a `hidden` span:* an element referenced by `aria-describedby` contributes its text even when hidden (accname computation), it takes no layout, and it needs no new dependency. `@mui/utils`' `visuallyHidden` is not a direct dependency of `apps/web` (`package.json:27-30`), and a visually hidden span would also be read in browse mode as stray text.
   - *Rejected — MUI `Tooltip describeChild`:* it sets `aria-describedby` only while the tooltip is open, and a disabled button never gets focus to open it.
   - *Rejected — reason as the accessible name:* it would change the name the spec pins («Eliminar …») and break every test that finds the trash by name.
   - *Rejected — reason only in the layers page (wrapping the trash in its own tooltip):* two nested tooltips on one button; the shared component is where the tooltip lives.
2. **The text names the layer.** `admin:layers:delete:publishedReason` becomes «Oculta {{name}} para poder eliminarla.» / «Hide {{name}} to be able to delete it.», interpolated with the alias (the same `layerText(layer, "alias", language)` the trash's `name` uses) and `AS_TEXT` (`utils/asText.ts:6`), as the other admin labels do.
3. **`AdminLayersPageContent.tsx` passes `disabledReason` only when `layer.enabled`** and deletes the visible `<Box component="span">` line. While the publish switch is pending (`updating === layer.id`) or a deletion is running, a hidden layer's trash is off without a reason, as today.

Data shape, API contract, cross-stack wiring: N/A — web-only presentation change; no route, model or generated file moves.

Signal tracing: N/A — the plan introduces no signal between stages.

## Hazards (Step 2b)

- `apps/web/src/components/page/admin/AdminIconButtons.tsx` — shared by fields, categories and layers (`FieldRow.tsx:165`, `CategoryCard.tsx:224`, `AdminLayersPageContent.tsx:320`); a change to the default path (no reason) would alter all three. Evidence: introduced in #268, reused in #269 and #270. Guard: the default path stays byte-for-byte in behaviour, pinned by the existing name-based tests in `AdminFieldsPageContent.test.tsx:264-266`.
- `apps/web/src/components/page/admin/AdminLayersPageContent.tsx` — the trash's off condition also covers `updating` and `deleting` (`:323`); the reason must follow `layer.enabled` only, or a pending hidden layer would claim it is published. Evidence: #270.
- `apps/web/src/components/page/admin/AdminLayerPages.test.tsx` — `:221-226` asserts the old visible text; it must be rewritten, not deleted. Evidence: #270.
- `apps/web/src/locales/{es,en}/admin.json` — translation parity (`locales.test.ts`) fails if the key changes in only one locale. No other known hazard.
- `apps/web/src/components/page/admin/AdminIconButtons.test.tsx` (new) — no known hazard. MUI's tooltip opens after `enterDelay` (100 ms), so the test waits with `findByRole("tooltip")`.

## Risks / Trade-offs

- [The reason is now invisible until the admin points at the trash] → Accepted by the user; the off trash plus the tooltip is the usual admin pattern, and screen readers get it from the description.
- [Keyboard users can't reach a disabled button's tooltip] → Covered for screen readers by the description; sighted keyboard users lose the visible line. Accepted by the user when choosing the tooltip.
- [`hidden` text still matches `getByText` in tests] → Tests assert visible absence with `queryByText(reason, { ignore: "script, style, [hidden]" })`.
