## Context

Review finding on #296: the rule asks for something that the only remaining override doesn't have.

## Decisions

1. **Remove the rule**, as the user chose.
   - Rejected: a test for `uuid`. It would guard an override whose parent only calls `v4()`.

**Data shape, API contract, cross-stack wiring and signal tracing:** N/A, specs only.

## Risks / Trade-offs

- [An incompatible override could go unnoticed] → The build, the lint and the tests run on every pull request. They caught `unzipper` 0.12.5.
