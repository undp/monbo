## MODIFIED Requirements

### Requirement: Overrides only for transitive fixes

A pnpm project (`apps/web` or the repository root) SHALL use `pnpm.overrides` only to raise a transitive dependency to a patched version that its parent's declared range excludes, scoped to that parent where pnpm allows it. A fix available within the parent's range SHALL be applied by updating the lockfile, not by an override. This includes a peer that pnpm installs automatically. Each override SHALL be listed in its package's README with the reason and the condition to remove it, and the calls its parent makes to the overridden dependency SHALL be exercised by an automated test or by a check recorded in the change. An override that breaks the production build SHALL NOT be kept: its alert is dismissed under the policy in `automated-dependency-updates` when the vulnerable code isn't reached.

#### Scenario: Fix within the parent's range

- **WHEN** an alert's patched version satisfies the range its parent declares
- **THEN** the lockfile is updated to it and no override is added

#### Scenario: Parent pins a vulnerable version

- **WHEN** a parent pins a vulnerable version, as `concurrently` 10.0.5 pins `shell-quote` 1.9.0
- **THEN** an override raises it, and the frozen install, lint and build still succeed

#### Scenario: Automatically installed peer

- **WHEN** the vulnerable package is a peer that pnpm installs automatically, as `vite` is for `vitest`, and the patched version is in the peer range
- **THEN** the lockfile is updated to it, and `package.json` declares neither the peer nor an override

#### Scenario: Override outside the parent's range

- **WHEN** an override would break the production build, as `exceljs>unzipper` 0.12.5 does because it requires `@aws-sdk/client-s3`
- **THEN** the override isn't added, the README says why, and the alert is dismissed with a comment saying why the vulnerable code isn't reached
