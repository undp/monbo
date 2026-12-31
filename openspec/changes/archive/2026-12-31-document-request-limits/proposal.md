## Why

The user help page does not mention the request limits that `/farms/parse` and the
validation now enforce. Its upload section lists only the file limits (20 MB, 200 MB
uncompressed; `apps/web/src/content/documentation/es/upload.md:53`, `en/upload.md:53`),
and the validation section does not say that an upload with too many stacked farms is
refused. `docs/architecture.md` asks that this page follow every change to the upload.

## What Changes

- The upload section's "More detail" **Límites** paragraph adds, in Spanish and in
  English: up to 5,000 farms per upload, and per farm at most 10,000 ha, 50,000 vertices
  and 50 km from side to side; a larger farm is refused and the notice says which one.
- The validation section's "More detail: estados y nuevas cargas" adds one sentence:
  when too many farms are stacked on the same place, the validation does not run and
  the notice asks to check for repeated farms.

## Non-goals

- Any code change: the limits come from `limit-farm-size` (already in `dev`) and the
  overlap limit from `bound-overlap-check`.
- The JSON body cap: a real upload under 5,000 farms does not reach it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `methodology-documentation`: the upload and validation sections state the request
  limits.

## Impact

- Web content: `apps/web/src/content/documentation/{es,en}/upload.md` and
  `{es,en}/validation.md`; test in `apps/web/src/utils/documentation.test.ts`.
