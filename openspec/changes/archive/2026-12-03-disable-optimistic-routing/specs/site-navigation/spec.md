## ADDED Requirements

### Requirement: Prefetching stays bounded after a language change

Changing the language SHALL NOT make the browser repeat a prefetch request without end. After a
language change, each link on the page SHALL be prefetched a bounded number of times, as on a
fresh load of the same page.

#### Scenario: English to Spanish on the start page

- **WHEN** the user opens `/en`, switches to "Español" and stays on the start page for 3 seconds
  in a production build
- **THEN** the browser sends no more than a few dozen RSC requests in total, and none for
  `/documentation` repeats endlessly
