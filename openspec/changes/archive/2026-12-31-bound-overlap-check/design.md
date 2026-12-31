## Context

Settled with the user: refuse an upload over the pair limit with a coded refusal the
web translates; rate limiting stays out. This is the first of three changes in one
PR: `bound-overlap-check` → `overlap-refusal-copy` → `document-request-limits`.

- `detect_overlaps` (`app/modules/polygons_validation/helpers.py:17-54`) builds an
  `STRtree` (`:32`), queries it for every polygon (`:38`), skips `idx == i` or a pair
  already in the list `polygons_intersections_index` (`:39`), and appends `f"{i}-{idx}"`
  (`:45`). `get_overlap_inconsistencies` (`:97-141`) measures each overlap.
- `/validate` calls `get_overlap_inconsistencies(farms_polygons)`
  (`app/modules/polygons_validation/router.py:135`). Its other 400s carry a text
  `detail` (for example the point radius check, `router.py:33-46`).
- `RequestLimits` lives in `app/config/constants.py:15-26`.
- `/analyze` filters the country's layers with `layer_id_of(map) in body.maps`
  (`app/modules/layer_analysis/router.py:54`).

Measured locally with the set-based loop: 317 stacked farms (50,086 pairs) take about
1.1 s to detect and measure; a 71×71 grid of adjacent farms (5,041 farms, 19,182
pairs) about 0.2 s.

## Decisions

### D1. One visit per pair

In `detect_overlaps`, skip `idx <= i` instead of keeping the list: the tree's query is
symmetric, so every pair is still found once, from its lower index, in the same order
as today. The list `polygons_intersections_index` goes away.

### D2. A candidate-pair limit

Add `MAX_OVERLAP_CANDIDATE_PAIRS = 50_000` to `RequestLimits`. `detect_overlaps` first
counts the candidate pairs (`idx > i` over every query) and, when the count is over the
limit, raises `TooManyOverlapsError` (a new exception in `helpers.py`) before measuring
any pair. The condition is written literally as
`candidates > RequestLimits.MAX_OVERLAP_CANDIDATE_PAIRS` (the mutant in `tasks.md`
looks for it). The count is a bound on the work, not a result. Invalid polygons are
skipped as today, after counting.

### D3. The coded refusal

In `app/modules/polygons_validation/models.py`:

```python
ValidationRefusalCode = Literal["too_many_overlaps"]

class ValidationRefusal(BaseModel):
    """Why `/polygons_validation/validate` refused the farms. The web translates it
    by `code` (with `params`); `message` is the English fallback."""
    model_config = ConfigDict(json_schema_serialization_defaults_required=True)
    code: ValidationRefusalCode
    message: str
    params: dict[str, int] = Field(default_factory=dict)

class ValidationRefusalResponse(BaseModel):
    """Body of a refused validation: a coded refusal, or the reason as text."""
    detail: ValidationRefusal | str
```

The router catches `TooManyOverlapsError` and raises
`HTTPException(400, detail=ValidationRefusal(code="too_many_overlaps", message=…,
params={"max": 50000}).model_dump())` `from exc`, and declares
`responses={400: {"model": ValidationRefusalResponse}}`.

### D4. Layers per request

Add `MAX_LAYERS_PER_REQUEST = 100` to `RequestLimits` and
`maps: list[int] = Field(max_length=RequestLimits.MAX_LAYERS_PER_REQUEST)` to
`AnalyzeBody`. In `/analyze`, build `requested_ids = set(body.maps)` once and use it in
the filter and in the `unknown` difference. The results are unchanged.

### Alternatives rejected

- **Reporting the first N overlaps and a "more" flag.** It changes the results screen
  and the contract for a case no real upload reaches.
- **A cap on intersecting pairs only.** The cost is in the candidates: bounding boxes
  can touch without the farms touching.
- **20,000 pairs.** A dense real grid of 5,000 neighbours is close to it.

## API contract

- `POST /polygons_validation/validate`: 400 documented as `ValidationRefusalResponse`
  (`detail`: `ValidationRefusal` or a string); new code `too_many_overlaps` (`max`).
- `POST /layer_analysis/analyze`: `maps` gains `maxItems: 100` (422 over it).

## Data shape / cross-stack wiring

No stored data. The web reads the new refusal in `overlap-refusal-copy`.

## Hazards

| File | Failure mode | Evidence |
|---|---|---|
| `app/modules/polygons_validation/helpers.py` | Changing the visit order changes which farm is `polygon1` and the order of the inconsistencies, so the results diff. `idx > i` keeps today's order. | `helpers.py:37-52` |
| `app/modules/polygons_validation/router.py` | The refusal raised without `from exc` breaks the repo rule. | CLAUDE.md, Code conventions |
| `app/modules/polygons_validation/models.py` | A response field with a default but not marked required fails `tests/test_openapi.py`. | CLAUDE.md, Code conventions |
| `app/modules/layer_analysis/models.py` | None known. | — |
| `app/modules/layer_analysis/router.py` | None known; the set keeps the same membership. | `router.py:54-57` |
| `app/config/constants.py` | None known. | — |
| `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` | Stale generated files fail both CI jobs. | CLAUDE.md |

## Signal tracing

`too_many_overlaps`:

- **Emitter**: `/polygons_validation/validate` (`router.py`).
- **Consumer**: the web's `validatePolygons` callers, which show the translated text
  (`overlap-refusal-copy`).
- **State change**: the validation does not run and the flow does not move forward.
- **External record**: the `validation` usage event, recorded as `invalid_input` by the
  existing middleware.

## Risks / Trade-offs

- A real upload over 50,000 candidate pairs is refused. One constant raises it.

## Migration

None.
