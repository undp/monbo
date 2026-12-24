## Context

The Fields page renders one `FieldRow` per field (`apps/web/src/components/page/admin/AdminFieldsPageContent.tsx:225-242`). Each row gets its locks from `fieldLocks(field, editable, fields)` (`apps/web/src/components/page/admin/fieldRules.ts:22-65`), whose `FieldLocks` has one i18n reason per control (`fieldRules.ts:4-11`): `FILE_LOCK` for every control when the file can't be written (`fieldRules.ts:27-36`), `CORE_LOCK` for a core field (`fieldRules.ts:37-46`) and `ENABLE_FIRST_LOCK` for the required and report switches of a disabled field (`fieldRules.ts:47`, `:59-60`).

`FieldRow` prints a core field's state as text (`apps/web/src/components/page/admin/FieldRow.tsx:171-180`) and renders `FieldSwitch`es for the others (`FieldRow.tsx:182-207`); a switch with a lock shows its reason as tooltip and accessible description (`FieldRow.tsx:43-78`). The page's `toggleFlag` sends one flag with `updateAdminField` and replaces only the returned field (`AdminFieldsPageContent.tsx:127-138`). The legend of field kinds is a paragraph and a list (`AdminFieldsPageContent.tsx:192-203`).

## Goals / Non-Goals

**Goals:** a fourth switch that edits `eudr` with the same rules as the report switch, the core rows' text and a legend line.

**Non-Goals:** the create/edit dialog; any API change.

## Decisions

### D1. `eudr` is a lock like `inReport`

`FieldLocks` gains `eudr: string | null`: `FILE_LOCK` when not editable, `CORE_LOCK` for core, and, written exactly, `eudr: enableFirst,` for builtin and custom fields. No date-pair lock: the API gives the end date `eudr: false` while the start date is disabled, and the end date's own disabled state already locks it.

### D2. The switch reuses `toggleFlag`

`toggleFlag`'s `flag` type becomes `"required" | "inReport" | "eudr"`. `FieldRow` gains `onToggleEudr` and a fourth `FieldSwitch` (`checked={field.eudr}`, `lock={locks.eudr}`, label `admin:fields:row:eudr`, accessible name `admin:fields:row:eudrLabel`). The page passes `onToggleEudr={(value) => toggleFlag(field, "eudr", value)}`. On a phone the row already wraps its switches (`FieldRow.tsx:110`).

- *Rejected:* a chip that opens a menu. The other three flags are switches; a fourth keeps one pattern.

### D3. Core text and legend

The core row's text list adds `field.eudr ? t("admin:fields:row:eudr") : null` last. The legend adds a `Box component="p"` after the list with `admin:fields:legend:eudr`, in the list's text style.

### Copy (proposal for the user's review, i18n only)

| Key | es | en |
|---|---|---|
| `admin:fields:row:eudr` | EUDR | EUDR |
| `admin:fields:row:eudrLabel` | Marcar el campo {{name}} como necesario para la EUDR | Mark the field {{name}} as needed for the EUDR |
| `admin:fields:legend:eudr` | EUDR: marca los datos que pide la debida diligencia EUDR. No los hace obligatorios: la plantilla los destaca y la carga avisa cuántas parcelas no los tienen. El productor y las coordenadas siempre lo son. | EUDR: marks the data the EUDR due diligence asks for. It doesn't make them required: the template highlights them and the upload says how many farms lack them. The producer and the coordinates always are. |

### Data shape, API contract, cross-stack wiring

N/A: the page uses `updateAdminField` (`apps/web/src/api/adminFields.ts:24-29`) and the `FieldUpdate` type `eudr-flag-api` generated.

## Hazards (Step 2b), one entry per touched file

| File | Failure mode | Evidence |
|---|---|---|
| `components/page/admin/fieldRules.ts` | A switch that sends effective values back wipes stored flags; each switch sends only its own flag. | PR #253 (`toggleFlag` at `AdminFieldsPageContent.tsx:127-138`) |
| `components/page/admin/FieldRow.tsx` | Lock reasons must be tooltip and accessible description, never row text; a switch without a lock renders without the tooltip wrapper. | PR #291 (6965665d); PR #274 (1eb17182); `FieldRow.tsx:43-78` |
| `components/page/admin/AdminFieldsPageContent.tsx` | The page-to-row wiring was untested once, so a refusal named a field by its key. A row-only update must not leave another row stale (no other field's `eudr` depends on this one). | PR #274; `AdminFieldsPageContent.tsx:113-117` |
| `locales/es/admin.json`, `locales/en/admin.json` | Translation parity fails on a key in one locale only. | `src/locales/locales.test.ts` |
| `fieldRules.test.ts`, `AdminFieldsPageContent.test.tsx` | They pin the locks object and the core text; they change with the behaviour. | `fieldRules.test.ts`; `AdminFieldsPageContent.test.tsx` |

## Risks / Trade-offs

- [Four switches crowd a narrow row.] → The row already wraps (`flexWrap: "wrap"`); no new layout.

## Signal tracing

N/A: no signal between pipeline stages.
