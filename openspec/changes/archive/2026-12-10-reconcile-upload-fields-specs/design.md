## Context

A read-only audit on 2026-12-10 over `feat/upload-fields` (`339326c3`) compared the 61 requirements of the 33 delta files of the project's archived changes with `openspec/specs/`: all landed. It found the contradictions and stale statements listed in `proposal.md`, each checked against the code cited there.

## Decisions

- Each fix takes the side of the code, because the code is what the units reviewed, tested and merged; no fix changes behaviour.
- Each delta copies the whole requirement block from `openspec/specs/<cap>/spec.md` and changes only the sentences named in `proposal.md`, so the archive replaces the block without losing scenarios.
- The order rule names what each output does instead of one rule for all, because the report and the GeoJSON keep the core data in fixed places by D14.

## Hazards (Step 2b)

- Every `openspec/specs/*/spec.md` touched: a MODIFIED block that is not a full copy drops scenarios at archive time. Mitigated by building each delta from the live block and checking the scenario count before and after the archive.
- `layer-administration/spec.md` "Admin UI" is 109 lines long; the change touches four sentences in it.

## Data shape / API contract / cross-stack wiring

N/A — specs only.

## Signal tracing

N/A — no signal.

## Risks / Trade-offs

- [A wording fix could over-specify] → each new sentence restates what an existing requirement of another capability already says.
