## Context

First of the four changes of EUDR-3 (undp/monbo#195, absorbs undp/monbo#188), in batch order:

1. `validate-production-period-api` (this one): API rule and contract.
2. `read-production-date-uploads`: the web reads the date and the new end-date column from Excel and geo files.
3. `production-end-date-manual-entry`: the manual farm form gets the end date.
4. `show-production-period-report-exports`: report and exports show and write the period.

Current state (opened 2026-11-27 on `origin/dev` e305a83):

- `apps/api/app/models/farms.py:63` `FarmData.productionDate: str`, `:78` `InputFarmData.productionDate: str`, `:97` `PreProcessedFarmData.productionDate: str`.
- `apps/api/app/modules/farms/validations.py:130-136` `validate_production_date` returns its input; `:283` it is called in `parse_farms_validation`, after `ensure_farm_ids` (`:268-271`), so every farm has an ID there.
- `apps/api/app/utils/farms.py:249` `FarmData(... productionDate=farm.productionDate ...)`.
- Invalid input already becomes `HTTPException(status_code=400, detail=<str>)` in the sibling validators (`validations.py:140-152`, `validate_production_quantity`).
- `/farms/parse` takes a `locale` (`router.py:61`); it is NOT used for dates (user decision below).

User decisions (2026-11-27, relayed by the orchestrator as the user's answers):

- Text dates: accept `yyyy-mm-dd` and `dd/mm/yyyy`, always day first (option b of the planner's question 1).
- Range: a separate optional "end date" column/field; without it, the farm has a single date (question 2, option b).
- Contract: `FarmData.productionPeriod: {start, end}` replaces `productionDate` (question 3, option a).
- Manual form: an optional "Production date (end)" field (question 4, option a).

## Goals / Non-Goals

**Goals:** one validated rule for production dates in the API; a typed period in `FarmData` that EUDR-4 can compare with layer coverage; 400 with the farm's ID, never 500.

**Non-Goals:** reading the web's inputs (change 2), the form (change 3), display and exports (change 4); comparing with coverage (EUDR-4); rejecting future dates or dates before 2021 (a valid date is accepted; the cutoff comparison belongs to the report).

## Decisions

1. **Model.** Add `class ProductionPeriod(BaseModel): start: date; end: date` in `app/models/farms.py` (Pydantic serializes `date` as `yyyy-mm-dd`, OpenAPI `format: date`). `FarmData.productionPeriod: ProductionPeriod` replaces `productionDate`. `PreProcessedFarmData.productionPeriod: ProductionPeriod` replaces its `productionDate`. `InputFarmData` keeps `productionDate: str` and adds `productionDateEnd: Optional[str] = None`.
   - Rejected: typing `InputFarmData.productionDate` as `date`. Pydantic would answer 422, not the 400 CLAUDE.md asks for, and it wouldn't accept `dd/mm/yyyy`.
   - Rejected: keeping a canonical `str` (`a/b` interval). EUDR-4 would have to parse it again.
2. **Parser** in `app/modules/farms/validations.py` (domain checks live there per CLAUDE.md):
   - `ISO_DAY = re.compile(r"^(\d{4})-(\d{2})-(\d{2})$")` and `DAY_FIRST = re.compile(r"^(\d{1,2})/(\d{1,2})/(\d{4})$")`.
   - `parse_production_day(text: str) -> date` strips, matches either; for `DAY_FIRST` unpacks `day, month, year = match.groups()`; builds `date(int(year), int(month), int(day))`; a `ValueError` from `date()` or no match raises `ValueError`.
   - `validate_production_period(farm_id: str, start: str, end: str | None) -> ProductionPeriod` replaces `validate_production_date`. It raises `HTTPException(400, detail=...) from exc` on an invalid date, and `if end < start:` raises 400. A blank or None end means `end = start`.
   - Message (English, like the sibling validators): `Farm {id}: invalid production date '{value}'. Use yyyy-mm-dd or dd/mm/yyyy.` / `Farm {id}: invalid production end date ...` / `Farm {id}: the production end date {end} is before the start date {start}.` The echoed value is cut to 40 characters: the body is hostile (CLAUDE.md, Security).
3. **No locale.** `dd/mm/yyyy` is day first in every language (user decision): the same file never gives two dates.
4. **Contract regeneration** with `pnpm contracts`; `openapi.json` and `schema.d.ts` go in the same commit as the model (CLAUDE.md, "A contract change commits the model, openapi.json and schema.d.ts together").

API contract: `POST /farms/parse`, body `list[InputFarmData]` + `productionDateEnd?: string|null`; 200 → `list[FarmData]` with `productionPeriod: {start: "yyyy-mm-dd", end: "yyyy-mm-dd"}` (both required); 400 → `{"detail": "<message naming the farm>"}`.
Data shape: no storage (no database by design). Cross-stack wiring: the web reads `productionPeriod` in change 4.

## Hazards (Step 2b)

- `apps/api/app/models/farms.py`: a defaulted field in a response must be marked required (`json_schema_serialization_defaults_required`, checked by `tests/test_openapi.py`); `ProductionPeriod` has no defaults, so no config is needed. A stale `openapi.json` fails CI in both jobs (CLAUDE.md, Code conventions).
- `apps/api/app/modules/farms/validations.py`: errors must be 400 chained `from exc`, never 500 (CLAUDE.md). No other known hazard; history is #97/#147 (no date logic).
- `apps/api/app/utils/farms.py`: no known hazard for this field (only copies it, `:249`).
- `apps/api/openapi.json` / `apps/web/src/api/schema.d.ts`: generated; never hand-edited (CLAUDE.md).
- `apps/api/tests/modules/farms/test_upload_examples.py` and `apps/api/tests/regression/pipeline.py:91-92`: they turn Excel date cells into `datetime.isoformat()` (`2025-04-25T00:00:00`, checked 2026-11-27 on the example files), which the new rule rejects with 400; they must send the day, as the web will.
- Existing API tests send `productionDate` `2024-01-01`/`2025-01-15` (`tests/modules/farms/test_parse_origin.py:17`, `tests/modules/layer_analysis/test_router.py:147`, `tests/regression/test_regression.py:83`): all valid ISO, so they keep passing; any test that reads `productionDate` from a `FarmData` response must move to `productionPeriod`.

## Signal tracing

No pipeline signal is introduced. The new 400 is an API error: Emitter `validate_production_period`; Consumer the web's upload error handling (unchanged; the web validates first in change 2, so a user rarely sees it); State change none; External record N/A (no logs of farm data).

## Risks / Trade-offs

- [The web and the API deploy together but not atomically] → a stale web could send an ISO timestamp for a few minutes after the API deploys and get a 400. Accepted: the session is in the browser and a refresh loads the new web.
- [Breaking contract] → the only client is the web, regenerated in this batch.
