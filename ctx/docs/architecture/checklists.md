# Architecture Review

- Path: `ctx/docs/architecture/checklists.md`
- Changed: `20261021`

Check intended ownership (Desk identity, trust, Mount Grants, Operation Catalog, Snapshot, replay handling, admission and execution coordination) and exclusions (Gate Core, browser-only APIs and concrete Resource operation implementations) before adding behavior.

Require approved public contracts, correct dependency direction, explicit host composition and [scaffold verification](../verification/architecture/scaffold.md). Package checks do not qualify PDE or platform behavior.
