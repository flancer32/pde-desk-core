# @flancer32/pde-desk-core

Platform-neutral Desk authority and execution coordination. Scaffold only; PDE behavior is not implemented. Not published. Version 0.1.0 identifies the initial private development baseline.

## Role and boundaries

Target: **Platform-neutral library**. Intended responsibility: Desk identity, trust, Mount Grants, Operation Catalog, Snapshot, replay handling, admission and execution coordination.

Excluded: Gate Core, browser-only APIs and concrete Resource operation implementations. No protocol, authentication, transport, cryptography, admission, registration or serving behavior is implemented here. Applications have no operational entrypoint or start command.

`Pde_Desk_Core_` maps to `./src` with `.mjs`. The sole token `Pde_Desk_Core_PackageInfo$` reports package identity only.

Intended consumers: Desk RT and App packages. Future integrations: Wire, Desk API and injected platform capabilities. No sibling PDE dependencies are installed. The development-only DI dependency verifies discovery and resolution; it provides no production application assembly.

## Development

Use Node.js 24+ and `npm ci`. Native JavaScript ESM; declaration checking has no transpilation.

```sh
npm test
npm run typecheck
npm run check:context
npm run check:platform
npm run check:esm
npm run pack:check
```

Context and platform checks require the installed `adsm-ctx`, `teqfw-platform` and `teqfw-esm-validator` CLIs. `.env` is local and ignored; no configuration is consumed. The npm file allowlist excludes development contexts, tests and configuration. `private: true` prevents publication; npm availability is not claimed.

## Design status

Open: Authority consistency, admission coordination, persistence and adapter handoff interfaces. Node/Mobile Office and Desk communication profiles remain unapproved future work. Package checks establish scaffold integrity only, never PDE interoperability or browser security.

Canonical design ownership remains in pde-skill: [Package architecture](https://github.com/flancer32/pde-skill/blob/96400f5410eaf5d913e94bb7b02181ae8cc689da/skills/pde-skill/references/implementation/package-architecture.md), [TeqFW strategy](https://github.com/flancer32/pde-skill/blob/96400f5410eaf5d913e94bb7b02181ae8cc689da/skills/pde-skill/references/implementation/teqfw.md), [Desk component](https://github.com/flancer32/pde-skill/blob/96400f5410eaf5d913e94bb7b02181ae8cc689da/skills/pde-skill/references/components/desk.md), [Mount lifecycle](https://github.com/flancer32/pde-skill/blob/96400f5410eaf5d913e94bb7b02181ae8cc689da/skills/pde-skill/references/contracts/desk-mount-lifecycle.md), [Invocation contract](https://github.com/flancer32/pde-skill/blob/96400f5410eaf5d913e94bb7b02181ae8cc689da/skills/pde-skill/references/contracts/invocation-execution.md), [trust](https://github.com/flancer32/pde-skill/blob/96400f5410eaf5d913e94bb7b02181ae8cc689da/skills/pde-skill/references/contracts/trust-establishment.md). These are design-authoring references, not private-context prerequisites for consuming the scaffold. Apache-2.0; see LICENSE.
