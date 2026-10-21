# Repository and Group Verification

- Path: `ctx/docs/verification/architecture/scaffold.md`
- Changed: `20261021`

Primary target: [implementation boundary](../../architecture/overview.md). Secondary targets: [code](../../code/overview.md), [environment](../../environment/overview.md).

`npm run verify` orchestrates applicable local tests, type checking, namespace topology, ESM module/type-map checking, ADSM validation, package packing and source boundaries. The public factory/capability tests and packed consumers cover actual implementation: Bounded one-operation development Session, explicit Trust/Mount approval, Snapshot publication, Grant enforcement, Admission and replay reservation.

Prerequisites: explicit locked install and the installed validator CLIs. src/ TeqFW topology/form and ordinary lib/ source syntax/platform checks have separate scopes. Installed consumers use tarballs, not copied production source or sibling imports. Type-only API checks do not require invented runtime components.

Passing PackageInfo tests proves identity only. Local mocked collaborator tests do not prove cryptography; genuine signed cross-package exchanges belong to the designated App group, Wire cryptography to Wire. Browser-specific field qualification requires real browser evidence. Deferred: Generic multi-adapter registration, async Resource effects/Person confirmation, Grant changes during admitted processing, durable state and complete lifecycle.

Re-run L1 for changes to owned behavior, exports, dependencies or context; Group Full for changed cross-package contracts. Inspect actual packed allowlists and git diff --check before authorized commits. Never package environment secrets or private context.
