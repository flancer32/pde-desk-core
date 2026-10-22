# Package Purpose

- Path: `ctx/docs/product/overview.md`
- Changed: `20261021`

Platform-neutral Desk authority. This repository owns exactly `@flancer32/pde-desk-core`.

Current implemented scope: Static multi-adapter Operation Catalog, Code/duplicate validation, explicit initial Mount Grants, authorized initial Snapshot publication, generic dispatch, Admission and replay reservation with explicit ExecutionResult handling.

Excluded responsibilities retained from initialization: Gate Core, browser-only APIs and concrete Resource operation implementations. Scaffold identity is engineering evidence only.

The canonical [desk component](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/components/desk.md) owns PDE meaning. This context owns package facts only; planned behavior is not implementation evidence.


Phase II.5.1 supports established Grant reduction through `onSnapshot(record)`.
Core removes current execution authority synchronously, advances the canonical
uint64 Snapshot revision and awaits the injected coherent relationship commit.
Repeated revocation shares the same commit outcome without another revision.
Storage failure invalidates the Session; success preserves its Authorization,
immutable initial approval and reconnectability. `publication()` signs a changed
committed Snapshot on the established Session; signing/delivery is not Gate acceptance.
Existing-mode reconnection restores current Grants and revision, uses fresh replay
state and never derives Grants from `initialGrants`. No Session state is exported.
The legacy `onRevoke` callback remains a terminal fail-closed fallback when
`onSnapshot` is not supplied. Grant expansion, dynamic Catalog changes, multi-tab
ownership and automatic synchronization/retry remain unsupported.
