# Package Purpose

- Path: `ctx/docs/product/overview.md`
- Changed: `20261021`

Platform-neutral Desk authority. This repository owns exactly `@flancer32/pde-desk-core`.

Current implemented scope: Static multi-adapter Operation Catalog, Code/duplicate validation, explicit initial Mount Grants, authorized initial Snapshot publication, generic dispatch, Admission and replay reservation with explicit ExecutionResult handling.

Excluded responsibilities retained from initialization: Gate Core, browser-only APIs and concrete Resource operation implementations. Scaffold identity is engineering evidence only.

The canonical [desk component](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/components/desk.md) owns PDE meaning. This context owns package facts only; planned behavior is not implementation evidence.


Phase II.4.3 adds optional detached established `relationship` facts and
`validateRelationship()` using injected Wire thumbprint, Authorization and Snapshot
validation. `existing` verifies retained pins/account/Desk/priorAuthorization,
creates a fresh Challenge/Confirm Session and fresh sequence/replay state, then
publishes the unchanged revision-0 Snapshot at Desk sequence 0. It performs no
new key approval, Mount approval, authorization nonce or Trust Acceptance.
`relationship()` exports only approved relationship facts after publication;
no Session/transcript/replay state is exported. Core never accesses IndexedDB.
Browser composition supplies awaited `onRevoke`: current execution authority
is removed immediately and the Session invalidated, then reconnect is durably
disabled before success. Grant changes cannot reconnect in this revision-0-only
profile. Without a persistence callback the historical Node fixture remains
volatile. A local record does not prove Gate acceptance; remote continuity must
still succeed. No `continue`, retries, Gate persistence or multi-tab ownership.
