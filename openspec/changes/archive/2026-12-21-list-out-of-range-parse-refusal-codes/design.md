## Context

The live requirement "Coded refusals of the parse route" (`openspec/specs/upload-fields/spec.md:745`) lists every code `POST /farms/parse` can answer. The codes added by `refuse-out-of-range-farm-numbers` (`apps/api/app/models/farms.py`, `ParseRefusalCode`) are missing from it. Archived changes are immutable and CLAUDE.md forbids editing `openspec/specs/` by hand, so the correction is this delta.

## Goals / Non-Goals

**Goals:** the spec's closed list matches `ParseRefusalCode`.

**Non-Goals:** any code or behaviour change.

## Decisions

A MODIFIED delta of the whole requirement, adding one bullet and replacing the "exactly what it refused before" sentence. Rejected: editing the live spec by hand (CLAUDE.md, Workflow).

API contract, data shape, cross-stack wiring: N/A, spec text only.

## Risks / Trade-offs

None.

Signal tracing: N/A, no signal.
