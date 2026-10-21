# Repository and Group Verification

- Path: `ctx/docs/verification/architecture/scaffold.md`
- Changed: `20261021`

Primary target: [implementation boundary](../../architecture/overview.md). Secondary targets: [code](../../code/overview.md), [environment](../../environment/overview.md).

`npm run verify` orchestrates applicable local tests, type checking, namespace topology, ESM module/type-map checking, ADSM validation, package packing and source boundaries. The public factory/capability tests and packed consumers cover actual implementation: Static multi-adapter Operation Catalog, Code/duplicate validation, explicit initial Mount Grants, authorized initial Snapshot publication, generic dispatch, Admission and replay reservation with explicit ExecutionResult handling.

Prerequisites: explicit locked install and the installed validator CLIs. src/ TeqFW topology/form and ordinary lib/ source syntax/platform checks have separate scopes. Installed consumers use tarballs, not copied production source or sibling imports. Type-only API checks do not require invented runtime components.

Passing PackageInfo tests proves identity only. Local mocked collaborator tests do not prove cryptography; genuine signed cross-package exchanges belong to the designated App group, Wire cryptography to Wire. Browser-specific field qualification requires real browser evidence. Deferred: Dynamic Catalog changes, full Mount Grant lifecycle, subsequent Snapshot revision publication, advanced async effect/authorization coordination, durable identity/execution state and production Resource execution remain deferred. Revocation blocks new executor invocations immediately but is not synchronized to Gate by a subsequent Snapshot in this development profile. Promise-returning harmless executors are supported; delayed external effects or Person confirmation after an internal await are excluded until current-authority coordination is implemented.

Re-run L1 for changes to owned behavior, exports, dependencies or context; Group Full for changed cross-package contracts. Inspect actual packed allowlists and git diff --check before authorized commits. Never package environment secrets or private context.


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
