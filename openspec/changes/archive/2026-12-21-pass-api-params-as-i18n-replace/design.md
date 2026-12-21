## Context

i18next reads its own options from the second argument of `t` (`lng`, `lngs`, `ns`, `context`, `count`, `defaultValue`, `returnObjects`, `interpolation`, ...). Values given under `replace` are used only for interpolation. `parseRefusalMessage` already does this, renaming `lng`/`lat` to `longitude`/`latitude` for its placeholders and passing `count` on (`apps/web/src/utils/parseRefusalMessage.ts:37-56`). The four other sites spread the params (`fieldRefusals.ts:43`, `geoFile.ts:112-117`, `RasterUploadSection.tsx:64-72`, `AdminLayerEditorPageContent.tsx:165`). None of the keys they reach (`common:geoFile:issues:*`, `admin:raster:issues:*`, `admin:fields:refusals:*`) uses a plural form or a reserved placeholder name today (checked in `locales/en/common.json` and `locales/en/admin.json`).

## Goals / Non-Goals

**Goals:** no API param can become an i18next option; one helper so the next site copies it.

**Non-Goals:** changing any text, key or placeholder; the parse refusal codes (`refuse-out-of-range-farm-numbers`).

## Decisions

1. `apiParamsOptions(params: Record<string, unknown>, rename: Record<string, string> = {})` returns `{ replace: Object.fromEntries(entries with keys renamed), ...("count" in params ? { count: Number(params.count) } : {}) }`. It does not add `AS_TEXT` or `defaultValue`: callers keep theirs.
2. `parseRefusalMessage` keeps `PLACEHOLDER_NAME` and passes it as `rename`; its try/catch fallback stays.
3. `geoIssueText` puts `feature` into the params it hands the helper (it is a placeholder), and keeps `defaultValue` as an option. `RasterUploadSection`'s `issueText` joins arrays before the helper. `AdminLayerEditorPageContent` uses the helper on `issue.params ?? {}`.
4. Rejected: a wrapper around `t` (hides the key from the literal-keys check of `interface-copy`) and an allow-list of param names (the API owns them).

API contract, data shape, cross-stack wiring: N/A, web only.

## Hazards

- `apps/web/src/utils/parseRefusalMessage.ts`: the `lng` bug of #304; its tests use numeric `lng`/`lat` and must stay green.
- `apps/web/src/utils/geoFile.ts`: `defaultValue` falls back to the API's English message for an unknown code; that must keep working with `replace`.
- `apps/web/src/components/page/admin/fieldRefusals.ts`: the other field is named by its label (`fieldRefusals.ts:38-42`) before interpolation; keep it.
- `RasterUploadSection.tsx` and `AdminLayerEditorPageContent.tsx`: no known hazard beyond keeping `AS_TEXT` (no HTML escaping of values).

## Risks / Trade-offs

None visible to users; the guard is defensive.

Signal tracing: N/A, no new signal.
