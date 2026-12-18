## MODIFIED Requirements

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
