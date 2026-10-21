# Architecture Boundary

- Path: `ctx/docs/architecture/overview.md`
- Changed: `20261021`

Ownership: Desk identity, trust, Mount Grants, Operation Catalog, Snapshot, replay handling, admission and execution coordination. Excluded: Gate Core, browser-only APIs and concrete Resource operation implementations.

`Pde_Desk_Core_` maps to `./src` with `.mjs`. The sole token `Pde_Desk_Core_PackageInfo$` reports package identity only.

Future integrations: Wire, Desk API and injected platform capabilities. None are installed sibling dependencies. [Integration](integration.md) and [decisions](decisions.md) record the current boundary.

[Package architecture](https://github.com/flancer32/pde-skill/blob/96400f5410eaf5d913e94bb7b02181ae8cc689da/skills/pde-skill/references/implementation/package-architecture.md), [TeqFW strategy](https://github.com/flancer32/pde-skill/blob/96400f5410eaf5d913e94bb7b02181ae8cc689da/skills/pde-skill/references/implementation/teqfw.md), [Desk component](https://github.com/flancer32/pde-skill/blob/96400f5410eaf5d913e94bb7b02181ae8cc689da/skills/pde-skill/references/components/desk.md), [Mount lifecycle](https://github.com/flancer32/pde-skill/blob/96400f5410eaf5d913e94bb7b02181ae8cc689da/skills/pde-skill/references/contracts/desk-mount-lifecycle.md), [Invocation contract](https://github.com/flancer32/pde-skill/blob/96400f5410eaf5d913e94bb7b02181ae8cc689da/skills/pde-skill/references/contracts/invocation-execution.md), [trust](https://github.com/flancer32/pde-skill/blob/96400f5410eaf5d913e94bb7b02181ae8cc689da/skills/pde-skill/references/contracts/trust-establishment.md).
