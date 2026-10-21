# Constraints

- Path: `ctx/docs/architecture/constraints.md`
- Changed: `20261021`

Target: Platform-neutral library. Excluded: Gate Core, browser-only APIs and concrete Resource operation implementations. Preserve independent Gate, Office and Desk ownership.

No speculative method signatures, mandatory Resource package family, automatic replay or DI security-isolation claim. The existing browser profile is not an approved Node/Mobile profile. Native ESM and explicit dependency injection remain implementation constraints.

[Package architecture](https://github.com/flancer32/pde-skill/blob/96400f5410eaf5d913e94bb7b02181ae8cc689da/skills/pde-skill/references/implementation/package-architecture.md), [TeqFW strategy](https://github.com/flancer32/pde-skill/blob/96400f5410eaf5d913e94bb7b02181ae8cc689da/skills/pde-skill/references/implementation/teqfw.md), [Desk component](https://github.com/flancer32/pde-skill/blob/96400f5410eaf5d913e94bb7b02181ae8cc689da/skills/pde-skill/references/components/desk.md), [Mount lifecycle](https://github.com/flancer32/pde-skill/blob/96400f5410eaf5d913e94bb7b02181ae8cc689da/skills/pde-skill/references/contracts/desk-mount-lifecycle.md), [Invocation contract](https://github.com/flancer32/pde-skill/blob/96400f5410eaf5d913e94bb7b02181ae8cc689da/skills/pde-skill/references/contracts/invocation-execution.md), [trust](https://github.com/flancer32/pde-skill/blob/96400f5410eaf5d913e94bb7b02181ae8cc689da/skills/pde-skill/references/contracts/trust-establishment.md).
