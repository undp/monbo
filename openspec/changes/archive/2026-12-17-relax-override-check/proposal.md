## Why

`security-alerts-2026-12` required every override to have a test, or a recorded check, of the calls its parent makes. That rule was written for the `exceljs>unzipper` override, which `drop-unzipper-override` removed. The only override left in `apps/web`, `exceljs>uuid`, has neither, so the repository would break its own rule.

## What Changes

- Remove that sentence from "Overrides only for transitive fixes". An override still needs its README entry, and must still pass the frozen install, lint and build.

## Non-goals

- A test for the `uuid` override. The README already states why it is safe and when to remove it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `frontend-dependency-toolchain`: the per-override test or recorded check is no longer required.

## Impact

Specs only. Nothing at runtime.
