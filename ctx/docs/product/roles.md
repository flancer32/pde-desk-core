# Consumers and Authority

- Path: `ctx/docs/product/roles.md`
- Changed: `20261021`

Intended consumers: Desk RT and App packages. Intended responsibility: Desk identity, trust, Mount Grants, Operation Catalog, Snapshot, replay handling, admission and execution coordination.

Human maintainers approve public contracts. No new operator, trust or permission authority is introduced by package discovery or DI. Excluded responsibility: Gate Core, browser-only APIs and concrete Resource operation implementations.
