## REMOVED Requirements

### Requirement: The summary cards explain "sin dato"

**Reason**: The category summary cards were removed from the stage 2 results, so there is no card to hold the "N sin dato" control or its hint.

**Migration**: The rule lives in `result-classification`, "A farm's class in a category": a farm is `flagged` in a category when any layer flags it, otherwise `ok` when at least one layer is `ok`, otherwise `unknown` ("sin dato").
