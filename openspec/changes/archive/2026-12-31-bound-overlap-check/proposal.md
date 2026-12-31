## Why

The overlap check of `POST /polygons_validation/validate` compares every pair of farms
whose bounding boxes touch (`detect_overlaps`,
`apps/api/app/modules/polygons_validation/helpers.py:17-54`). It remembers the pairs it
has seen in a list (`:35`, `:39`, `:45`), so each new pair scans every earlier one:
the check grows faster than the number of pairs. Measured locally, 200 farms on top of
each other (19,900 pairs) take about 2 s and 400 (79,800 pairs) about 30 s. Nothing
bounds the number of pairs either: a dense upload of farms stacked on one spot keeps
the single replica busy for everyone.

`AnalyzeBody.maps` (`apps/api/app/modules/layer_analysis/models.py`) has no length
bound, and `/analyze` scans it once per layer of the country
(`apps/api/app/modules/layer_analysis/router.py:54`).

## What Changes

- The overlap check visits each candidate pair once, from its lower index, with no
  list scan. The overlaps it finds and their order are unchanged.
- A request whose farms have more than **50,000** candidate pairs (farms whose bounding
  boxes touch) is refused by `/validate` with 400 and the coded refusal
  `too_many_overlaps` (`max`), before any overlap is measured. A dense real grid of
  5,000 neighbouring farms has about 19,000 pairs, and an upload of the same 5,000
  farms twice has 5,000, so neither is refused.
- `AnalyzeBody.maps` takes at most **100** layer ids (422 over it), and `/analyze`
  checks membership against a set.
- Contract: the `/validate` 400 is documented as a coded refusal or a text detail;
  `openapi.json` and `schema.d.ts` are regenerated.

## Non-goals

- The web text for the refusal: the next change, `overlap-refusal-copy`.
- Rate limiting: left out of this batch by decision.
- Any change to which overlaps are reported, their percentages or the threshold.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `polygon-validation`: the overlap check bounds its candidate pairs and refuses an
  upload over them with `too_many_overlaps`.
- `deforestation-analysis`: `/analyze` bounds the number of layers it is asked for.

## Impact

- API: `app/config/constants.py`, `app/modules/polygons_validation/helpers.py`,
  `app/modules/polygons_validation/models.py`, `app/modules/polygons_validation/router.py`,
  `app/modules/layer_analysis/models.py`, `app/modules/layer_analysis/router.py`, and
  their tests.
- Contract: `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts`.
