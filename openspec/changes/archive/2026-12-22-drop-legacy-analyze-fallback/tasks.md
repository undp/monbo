## 1. Pin the absence of the fallback

Files: apps/api/tests/regression/test_parity.py

- [x] 1.1 In `test_parity.py`, drop the import of `LEGACY_ANALYZE_PATH`, delete
  `test_a_deployed_api_before_the_rename_gets_the_legacy_route` and
  `test_in_process_there_is_no_fallback`, and add
  `test_a_deployed_api_without_the_route_fails_without_a_fallback`:
  `client = _RouteClient(served="/deforestation_analysis/analize")`, then
  `with pytest.raises(AssertionError): post_analysis(client, {"maps": [0]})` and
  `assert client.calls == [ANALYZE_PATH]`.
  **Fix tripwire.** Observe it red on the pre-change tree (today the call falls back and
  succeeds, or fails on the missing `in_process` argument). Minimal mutant on the post-change tree:
  `--file apps/api/tests/regression/pipeline.py --find "response = client.post(ANALYZE_PATH, json=body)" --replace "response = client.post(ANALYZE_PATH, json=body); response = client.post(\"/deforestation_analysis/analize\", json=body) if response.status_code == 404 else response"`.
- [x] 1.2 Update `test_a_deployed_api_after_the_rename_gets_only_the_new_route` to call
  `post_analysis(client, {"maps": [0]})` (no `in_process`). **Regression guard**; minimal mutant:
  `--file apps/api/tests/regression/pipeline.py --find "response = client.post(ANALYZE_PATH, json=body)" --replace "response = client.post(ANALYZE_PATH + \"/\", json=body)"`.

## 2. Remove the fallback

Files: apps/api/tests/regression/pipeline.py

- [x] 2.1 Delete `LEGACY_ANALYZE_PATH` and its comment (`pipeline.py:44-47`; keep `ANALYZE_PATH` at line 43).
- [x] 2.2 Rewrite `post_analysis` as `post_analysis(client, body: dict[str, Any]) -> Any`: post to
  `ANALYZE_PATH`, `raise_for_status()`, return the JSON; docstring per `design.md`, Decision 1.
- [x] 2.3 In `run_pipeline`, call `post_analysis(client, analysis_body)`; keep `in_process` for the
  threshold pin.
- [x] 2.4 `grep -rn "LEGACY_ANALYZE_PATH\|deforestation_analysis/analize" apps/api/tests/regression`
  finds only the literal in the new test. From `apps/api`: `uv run pytest tests/regression`,
  `uv run ruff check .`, `uv run black --check .` and `uv run mypy app` pass, and both mutants of
  group 1 turn their test red with `falsify.mjs`.

Groups 1 and 2 are disjoint (test file vs. pipeline module).
