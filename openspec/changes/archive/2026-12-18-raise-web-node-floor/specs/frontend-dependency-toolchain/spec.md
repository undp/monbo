## MODIFIED Requirements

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
