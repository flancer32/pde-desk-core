# @flancer32/pde-desk-core

Platform-neutral Desk authority. Private, unpublished Apache-2.0 development package.

Static multi-adapter Operation Catalog, Code/duplicate validation, explicit initial Mount Grants, authorized initial Snapshot publication, generic dispatch, Admission and replay reservation with explicit ExecutionResult handling.

lib/session.mjs owns ./session and its private static Code-to-executor Map. Identity/key, Security/Rules, a local clock for legacy v1 handshake checks, ResourceAdapter[] and explicit initialGrants are injected. Core does not compare Invocation age or enforce Gate's timeout. Separate approveMount() approves the selected Grant snapshot. revokeOperation(code) immediately removes current execution authority. A complete versioned Snapshot exports only implemented-and-granted Operations in ascending ASCII order with complete Definitions and optional timeoutMs. Core passes unchanged arguments and only invocationId to the executor; no private authority capabilities are exposed. No Gate Core, DOM, HTTP or key generation imports.

Install locked dependencies explicitly with npm ci (private GitHub access may be required). Run npm run verify for complete repository-local verification; no sibling checkout or remote-main freshness is needed after installation. App group commands have separate documented scopes.

Deferred: Dynamic Catalog changes, Grant expansion, advanced async effect/authorization coordination, durable identity/execution state and production Resource execution remain deferred. Revocation blocks new executor invocations immediately; supported persisted reductions can be published on the established Session. Promise-returning harmless executors are supported; delayed external effects or Person confirmation after an internal await are excluded until current-authority coordination is implemented.

The canonical [package architecture](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/implementation/package-architecture.md) and [verification strategy](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/implementation/verification-and-compatibility.md) own first-party allocation. Local [context](ctx/docs/ai-intro.md) records concrete commands and limitations. PackageInfo is identity evidence only; no production readiness or complete PDE conformance is claimed.

Supply `adapters` and an explicit `initialGrants` Code array to `deskHandshake`; an empty array grants nothing. Executors return the approved Desk API result union. Exceptions/rejections or contradictory results become secret-filtered Desk `unknown-outcome` evidence, never confirmed nonexecution. Wire remains authoritative for complete result/JSON validation; an unencodable result fails explicitly rather than being signed as valid. `executionCount` counts executor invocations, including adapter refusals and failures.

Initialization validates every captured Operation Definition, including ungranted entries, through the injected Wire Snapshot validator before returning a Desk. Invalid configuration reports the Operation Code. Session applicability is rechecked after asynchronous result hashing before returning signed evidence.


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

O2.1 permits a Person-approved, signed Trust Acceptance to commit a Desk-owned
relationship before any Snapshot exists. The optional `onAcceptance(record)`
capability receives a validated approval/Grant record with `snapshot: null` and
must complete durable storage before `acceptance()` returns its signed Wire
message for relay. A failed commit invalidates the attempt. This state exposes
no Operation; ordinary existing-mode reconnection with a null Snapshot is
deferred. A real accepted Snapshot still uses the prior strict digest and
revision validation.

### Selective verification

`npm run verify:fast` exercises real Desk lifecycle and one authorized dispatch with controlled crypto/clock collaborators. `npm run verify` remains full L1. Select integration and deep checks by the [canonical verification policy](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/implementation/verification-and-compatibility.md); see [local commands and limits](ctx/docs/code/testing.md). Standards follow the [modern-first strategy](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/implementation/teqfw.md#modern-first-external-standards).
