# Repository and Group Verification

- Path: `ctx/docs/verification/architecture/scaffold.md`
- Changed: `20261021`

Primary target: [implementation boundary](../../architecture/overview.md). Secondary targets: [code](../../code/overview.md), [environment](../../environment/overview.md).

`npm run verify` orchestrates applicable local tests, type checking, namespace topology, ESM module/type-map checking, ADSM validation, package packing and source boundaries. The public factory/capability tests and packed consumers cover actual implementation: Static multi-adapter Operation Catalog, Code/duplicate validation, explicit initial Mount Grants, authorized initial Snapshot publication, generic dispatch, Admission and replay reservation with explicit ExecutionResult handling.

Prerequisites: explicit locked install and the installed validator CLIs. src/ TeqFW topology/form and ordinary lib/ source syntax/platform checks have separate scopes. Installed consumers use tarballs, not copied production source or sibling imports. Type-only API checks do not require invented runtime components.

Passing PackageInfo tests proves identity only. Local mocked collaborator tests do not prove cryptography; genuine signed cross-package exchanges belong to the designated App group, Wire cryptography to Wire. Browser-specific field qualification requires real browser evidence. Deferred: Dynamic Catalog changes, Grant expansion, advanced async effect/authorization coordination, durable identity/execution state and production Resource execution remain deferred. Revocation blocks new executor invocations immediately; supported persisted reductions can be published on the established Session. Promise-returning harmless executors are supported; delayed external effects or Person confirmation after an internal await are excluded until current-authority coordination is implemented.

Select fast, targeted owner, direct-consumer and group checks from the canonical scope/risk policy. Context-only edits require documentation validation, not runtime L1; L3 requires an explicit cross-boundary risk or audit. Inspect actual packed allowlists and git diff --check before authorized commits. Never package environment secrets or private context.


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
