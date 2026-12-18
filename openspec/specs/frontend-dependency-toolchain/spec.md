# Frontend Dependency Toolchain

## Purpose

Govern how `monbo-front` declares, locks and installs its JavaScript dependencies, the Node and
pnpm versions it runs on, and the build/lint behaviour expected from the Next.js and MUI lines
it targets.
## Requirements
### Requirement: pnpm-managed frontend with pinned toolchain

The `monbo-front` package, in `apps/web`, SHALL continue to use pnpm with a committed `pnpm-lock.yaml`. It SHALL declare an `engines` field and an exact `packageManager` field pinning the supported Node and pnpm versions. CI and both frontend Dockerfiles SHALL use that pnpm version through Corepack and SHALL install reproducibly with `pnpm install --frozen-lockfile`; Dockerfiles SHALL NOT install a mutable global pnpm.

#### Scenario: Frozen install from committed lockfile

- **WHEN** the frontend is installed in CI or Docker
- **THEN** `pnpm install --frozen-lockfile` succeeds without modifying `pnpm-lock.yaml`

#### Scenario: Docker uses the pinned pnpm toolchain

- **WHEN** either frontend Dockerfile installs JavaScript dependencies
- **THEN** Corepack activates the exact pnpm version declared by `packageManager`
- **AND** no unversioned or mutable global pnpm installation is performed

#### Scenario: Node and pnpm versions pinned

- **WHEN** `apps/web/package.json` is inspected
- **THEN** `engines` and `packageManager` declare the supported Node 24 and pnpm versions

### Requirement: Node 24 LTS runtime baseline

The frontend SHALL target Node 24 LTS — the active LTS line, whose maintenance window runs to 2028-04-30. Both frontend Dockerfiles SHALL use `node:24-alpine`, replacing the end-of-life Node 20 base image. The frontend CI workflow SHALL pin `actions/setup-node` to the same major, so the runtime the application is validated on is the runtime it ships on. Node 22 SHALL NOT be the final target: it left active LTS on 2025-10-21 and reaches end of life on 2027-04-30, within a year of this change completing. The `engines.node` floor of `apps/web/package.json` SHALL be at least the newest Node 24 release that any direct dependency requires in its own `engines.node`, and every direct dependency SHALL admit Node 24.

#### Scenario: Docker images run on Node 24

- **WHEN** either frontend image is built
- **THEN** the base image is `node:24-alpine`

#### Scenario: CI validates on the shipping runtime

- **WHEN** the frontend workflow runs after the runtime baseline is established
- **THEN** `actions/setup-node` selects the same Node major as the Dockerfiles and the `engines` floor

#### Scenario: A dependency needs a newer Node 24

- **WHEN** a direct dependency's `engines.node` admits Node 24 only from a release above the web's `engines.node` floor
- **THEN** the web suite fails and names that dependency and the Node 24 release it needs

### Requirement: Next 16 build and lint behavior

The frontend SHALL build on Next 16. Because `next lint` is removed in Next 16, the lint script SHALL invoke `eslint .` directly. The dev script SHALL NOT pass the removed `--turbo` flag (Turbopack is the default), and a webpack fallback (`next build --webpack`) SHALL remain available. Standalone output and MUI server-side style rendering SHALL keep working.

#### Scenario: Lint runs via eslint directly

- **WHEN** the frontend lint script is executed
- **THEN** it runs `eslint .` and does not invoke the removed `next lint` command

#### Scenario: Standalone build serves correctly

- **WHEN** the frontend is built with `output: "standalone"` and started via `start:standalone`
- **THEN** the app serves pages with MUI styles correctly applied during SSR

#### Scenario: Dev server uses default Turbopack

- **WHEN** the dev script starts the Next server
- **THEN** it starts without the removed `--turbo` flag

### Requirement: Current frontend dependency set with satisfied peers

Frontend dependencies SHALL be upgraded to their target versions with all peer-dependency constraints satisfied. Coupled upgrades SHALL be applied together in a single commit: React and its `@types/react`(-dom), and i18next 27 with react-i18next 18 (which requires i18next >= 27.0.1). TypeScript SHALL be raised to 6.0.3 — the head of the v6 line — and eslint to 10 (requiring Node 20.19 / 22.13 / 24+). TypeScript SHALL NOT be raised to 7.x while `typescript-eslint`, on which `eslint-config-next` depends, caps its `typescript` peer below 6.1, since that would break the blocking lint step. `@types/node` SHALL be aligned to the real Node 24 runtime, not a higher major.

#### Scenario: TypeScript stays within the lintable range

- **WHEN** the TypeScript version is selected for the toolchain upgrade
- **THEN** it satisfies the `typescript` peer range declared by the `typescript-eslint` version that `eslint-config-next` depends on
- **AND** `eslint .` runs without an unsupported-TypeScript-version failure

#### Scenario: Coupled type/runtime upgrades stay consistent

- **WHEN** React or i18next is upgraded
- **THEN** its matching `@types/*` and peer packages are upgraded in the same commit so type-checking and peer resolution succeed

#### Scenario: Type-check passes on upgraded toolchain

- **WHEN** `tsc --noEmit` runs after the TypeScript 6.0.3 / eslint 10 upgrade
- **THEN** it completes with no type errors, including the i18next `TFunction`-typed files

#### Scenario: A helper around t() with optional values

- **WHEN** a helper wraps `t()` and its interpolation values are optional
- **THEN** it passes an object (empty when there are none), never `undefined`, so the type-check passes under i18next 27

### Requirement: MUI 7 migration

Material UI SHALL be upgraded from v6 to the head of the v7 line using the official codemod. `Grid2` usages SHALL be migrated to `Grid`, and the App Router integration import SHALL move from `@mui/material-nextjs/v15-appRouter` to the v16 path. A visual review checklist SHALL be completed. (MUI v8 does not exist; v9 is explicitly deferred.)

#### Scenario: Grid and App Router imports migrated

- **WHEN** the MUI 7 upgrade is applied
- **THEN** `Grid2` is replaced by `Grid` in the affected pages and the `@mui/material-nextjs` import uses the v16 App Router path

#### Scenario: Visual review completed

- **WHEN** the MUI 7 upgrade is proposed for merge
- **THEN** the visual review checklist has been completed against the affected screens

### Requirement: Registry-external dependencies are pinned tarballs

A JavaScript dependency SHALL come from outside the npm registry only when the registry has no patched version. It SHALL then be declared as the vendor's own versioned HTTPS tarball URL, never a moving "latest" URL. pnpm records no integrity hash for a remote tarball, so the content is trusted to the vendor's host. The package's README SHALL state that limit, and SHALL name vendoring the tarball (`file:`, which pnpm verifies) as the fallback.

#### Scenario: SheetJS from its CDN

- **WHEN** `apps/web/package.json` is inspected
- **THEN** `xlsx` is declared as `https://cdn.sheetjs.com/xlsx-<version>/xlsx-<version>.tgz` with a fixed version of at least 0.20.2
- **AND** `apps/web/README.md` states that its content isn't verified by an integrity hash, and how to vendor it instead

#### Scenario: Excel upload and downloads keep working

- **WHEN** the regression farms file is uploaded, and the validation and deforestation results are downloaded as Excel
- **THEN** the parsed farms match the previous version's, and both downloads open with their headers and wrapped text

### Requirement: Overrides only for transitive fixes

A pnpm project (`apps/web` or the repository root) SHALL use `pnpm.overrides` only to raise a transitive dependency to a patched version that its parent's declared range excludes, scoped to that parent where pnpm allows it. A fix available within the parent's range SHALL be applied by updating the lockfile, not by an override. This includes a peer that pnpm installs automatically. Each override SHALL be listed in its package's README with the reason and the condition to remove it. An override that breaks the production build SHALL NOT be kept: its alert is dismissed under the policy in `automated-dependency-updates` when the vulnerable code isn't reached.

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

