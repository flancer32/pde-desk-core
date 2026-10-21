# @flancer32/pde-desk-core

Platform-neutral Desk authority. Private, unpublished Apache-2.0 development package.

Static multi-adapter Operation Catalog, Code/duplicate validation, explicit initial Mount Grants, authorized initial Snapshot publication, generic dispatch, Admission and replay reservation with explicit ExecutionResult handling.

lib/session.mjs owns ./session and its private static Code-to-executor Map. Identity/key, Security/Rules, clock, ResourceAdapter[] and explicit initialGrants are injected. Separate approveMount() approves the selected Grant snapshot. revokeOperation(code) immediately removes current execution authority. Snapshot revision 0 exports only implemented-and-granted Operations in ascending ASCII order with complete Definitions and optional timeoutMs. Core passes unchanged arguments and only invocationId to the executor; no private authority capabilities are exposed. No Gate Core, DOM, HTTP or key generation imports.

Install locked dependencies explicitly with npm ci (private GitHub access may be required). Run npm run verify for complete repository-local verification; no sibling checkout or remote-main freshness is needed after installation. App group commands have separate documented scopes.

Deferred: Dynamic Catalog changes, full Mount Grant lifecycle, subsequent Snapshot revision publication, advanced async effect/authorization coordination, durable identity/execution state and production Resource execution remain deferred. Revocation blocks new executor invocations immediately but is not synchronized to Gate by a subsequent Snapshot in this development profile. Promise-returning harmless executors are supported; delayed external effects or Person confirmation after an internal await are excluded until current-authority coordination is implemented.

The canonical [package architecture](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/implementation/package-architecture.md) and [verification strategy](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/implementation/verification-and-compatibility.md) own first-party allocation. Local [context](ctx/docs/ai-intro.md) records concrete commands and limitations. PackageInfo is identity evidence only; no production readiness or complete PDE conformance is claimed.

Supply `adapters` and an explicit `initialGrants` Code array to `deskHandshake`; an empty array grants nothing. Executors return the approved Desk API result union. Exceptions/rejections or contradictory results become secret-filtered Desk `unknown-outcome` evidence, never confirmed nonexecution. Wire remains authoritative for complete result/JSON validation; an unencodable result fails explicitly rather than being signed as valid. `executionCount` counts executor invocations, including adapter refusals and failures.

Initialization validates every captured Operation Definition, including ungranted entries, through the injected Wire Snapshot validator before returning a Desk. Invalid configuration reports the Operation Code. Session applicability is rechecked after asynchronous result hashing before returning signed evidence.
