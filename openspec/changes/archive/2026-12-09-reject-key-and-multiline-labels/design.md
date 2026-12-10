## Context

`_check_label_free` (`apps/api/app/modules/admin/fields.py`) already rejects a label equal to another field's label or to another field's fixed reader header, with `_normalized` = the reader's rule (change `reject-reader-header-labels`). The reader claims, in order, the fixed headers, the builtin labels, then for each custom field its key, `label.es` and `label.en` (`headerMatcher` in `apps/web/src/utils/templateHeaders.ts`).

## Decisions

1. In `_check_label_free`, for every other field of kind `custom`, compare the wanted labels with `_normalized(other["id"])`; a match is a 400 "The label is the key of field '<id>'". The field being saved may use its own key.
2. A label whose `es` or `en` contains `\n` or `\r` is a 400 ("A label can't have a line break"), checked first, in the same function, so create and edit both get it.

## API contract

Same routes and status codes; two more 400 reasons. No model change.

## Data shape / Cross-stack wiring / Signal tracing

N/A.

## Hazards (Step 2b)

- `apps/api/app/modules/admin/fields.py`: the default-label restore also passes through `_check_label_free`; default labels have no line breaks and aren't custom keys, so it keeps working. A new field gets its key after the label check, so the label is never compared with its own future key.

## Risks / Trade-offs

- [A country already has such a label] → not rejected retroactively; the admin sees the 400 only when editing that label.
