# Desk Core Architecture

- Path: `ctx/docs/architecture/overview.md`
- Changed: `20261030`

`src/Desk.mjs` is the single authored behavior owner. `createDesk` accepts injected Wire, persistent identity, ResourceAdapters, initial Default Exposition, committed state/save capability and optional local argument predicate. The default TeqFW factory selects the same behavior through the host's Options contract. No DOM, IndexedDB, Node transport, mobile lifecycle or clock implementation enters Core. Identity has independent `deskId` UUID and signing key identity.

One Office attachment owns its route, label and Default Exposition independently of Gate connections. Each Gate/account/access/Office enrollment copies that attachment's Default Exposition into its initial Policy. Later changes do not silently widen existing Policies. Desk-local edits/removal need no Gate call. Persistent records and ephemeral channels are separate.
