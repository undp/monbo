## Context

A farm's class in a category is `flagged` if any layer flags it, else `ok` if any layer is `ok`,
else `unknown` (`classifyFarmInCategory`). The living specs and two user-facing texts predate it.

## Decisions

- One corrective change, since the specs are not edited by hand: MODIFIED blocks copy the full
  requirement, REMOVED carries its Reason and Migration.
- The rule lives in `result-classification` ("A farm's class in a category"); the other specs
  point to it or restate only what their surface prints.
- The methodology sentence is one sentence in `noDataText`, in both languages, so the PDF explains
  its own verdict. The `/documentation` categories text replaces its farm-level "neither with nor
  without findings" with the same rule, keeping the Spanish text within its word cap.
- The stage 2 footer keeps its per-layer counters ("Total sin observaciones"); only the mentions
  of category summaries and footer counts of the removed cards go.

## Risks

- The documentation word cap (1 400): the edit replaces a sentence, so it stays within it.
