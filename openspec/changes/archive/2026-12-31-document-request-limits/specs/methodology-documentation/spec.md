## ADDED Requirements

### Requirement: The help states the request limits

The upload section's "More detail" SHALL state, in Spanish and in English, that each
upload takes up to 5,000 farms and each farm up to 10,000 ha, 50,000 vertices and 50 km
from side to side, and that a larger farm is refused with a notice that names it. The
validation section's "More detail" on statuses SHALL state that when too many farms are
stacked on the same place the validation does not run, and the notice asks to check for
repeated farms. Both texts SHALL sit inside "More detail", so the page's word cap with
every block closed is unchanged.

#### Scenario: A user reads the upload limits

- **WHEN** a user opens the upload section's "More detail"
- **THEN** it states the 5,000-farm, 10,000 ha, 50,000-vertex and 50 km limits

#### Scenario: A user reads why a validation did not run

- **WHEN** a user opens the validation section's "More detail" on statuses
- **THEN** it says that too many stacked farms stop the validation and suggests
  checking for repeated farms
