# Portable Desk Authority

- Path: `ctx/docs/product/overview.md`
- Changed: `20261031`

`@flancer32/pde-desk-core` implements portable Desk identity and trust records, Office attachments, Consumer Access enrollment, individual local Policies, live Discovery and Resource execution coordination. Browser, Node.js and mobile applications supply runtime capabilities. The [Desk component](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/components/desk.md) and current Wire own PDE meaning. No legacy Mount or Snapshot protocol is supported.

The canonical contracts require authenticated Office attachment and explicit enrollment lifecycles. Core supplies local state and decision mechanisms; it does not implement the complete Gate activation workflow or Person-facing approval UI. See [architecture](../architecture/overview.md) for implemented boundaries and gaps.
