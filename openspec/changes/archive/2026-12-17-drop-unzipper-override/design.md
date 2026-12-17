## Context

Pull request #296's required check failed at the build step with the override. Type-check, lint and tests passed, so only the build sees the problem.

## Goals / Non-Goals

**Goals:** a green build, with the `vite` and `cross-spawn` fixes kept.

**Non-Goals:** see the proposal.

## Decisions

1. **Drop the override and dismiss the alert.** The user chose this over the alternatives.
   - Rejected: a Turbopack `resolveAlias` from `exceljs` to `exceljs/dist/exceljs.min.js`. The build passes, but it changes how the server loads `exceljs`.
   - Rejected: `serverExternalPackages: ["exceljs"]`. The build passes, but `exceljs` and `unzipper` are then shipped in the image.
2. **Remove the override's test.** It guarded a value that no longer exists.
3. **Keep the lockfile's `libc:` fields.** Regenerating the lockfile with the local pnpm drops them, so they are restored and the diff holds only the two packages.

**Data shape, API contract, cross-stack wiring and signal tracing:** N/A, no application code changes.

## Hazards

- `apps/web/pnpm-lock.yaml`: a local `pnpm install` can drop the `libc:` fields that Dependabot's lockfiles carry. Compare the diff with `dev`.

## Risks / Trade-offs

- [The app could start to call `unzipper`'s `Extract`] → Nothing in the app imports `unzipper`, and the README records the limit.
