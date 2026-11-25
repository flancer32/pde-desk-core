# Portable Desk Authority

- Path: `ctx/docs/product/overview.md`
- Template Version: `20260702`
- Changed: `20261105`

`@flancer32/pde-desk-core` implements portable Desk identity and trust records, Office attachments, Consumer relationships, individual local Policies, live Discovery and Resource execution coordination. Browser, Node.js and mobile applications supply runtime capabilities. The [Desk component](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/components/desk.md) and current Wire own PDE meaning. No legacy Mount protocol is supported; Wire Discovery returns current Desk-owned exposure on demand.

The canonical contracts require authenticated Office attachment and on-demand Consumer initialization. Core supplies local state and decision mechanisms; it does not implement the complete Gate activation workflow or Person-facing approval UI. See [architecture](../architecture/overview.md) for implemented boundaries and gaps.

## Product Lifecycle and Documentation Map

The host supplies runtime capabilities and local setup; the Desk maintains its identity, attachments and Consumer relationships, applies its own Policy, and coordinates permitted Resource execution. Gate, Office and the host retain their documented responsibilities. A saved relationship is distinct from an active communication or authorization.

This overview defines product scope and exclusions. [Architecture](../architecture/overview.md) refines the engineering boundary; [environment](../environment/overview.md) and [code](../code/overview.md) describe runtime and implementation constraints. Canonical PDE semantics remain with their linked upstream owners.
