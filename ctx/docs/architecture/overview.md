# Implementation Boundary

- Path: `ctx/docs/architecture/overview.md`
- Changed: `20261029`

lib/session.mjs owns ./session and its private static Code-to-executor Map. Identity/key, Security/Rules, a local clock for legacy v1 handshake checks, ResourceAdapter[] and explicit initialGrants are injected. Core does not compare Invocation age or enforce Gate's timeout. Separate approveMount() approves the selected Grant snapshot. revokeOperation(code) immediately removes current execution authority. A complete versioned Snapshot exports only implemented-and-granted Operations in ascending ASCII order with complete Definitions and optional timeoutMs. Core passes unchanged arguments and only invocationId to the executor; no private authority capabilities are exposed. No Gate Core, DOM, HTTP or key generation imports.

Native ESM; application Composition Roots select capabilities explicitly. DI is not an isolation boundary. Public ./lib exports are ordinary ESM factory/capability boundaries, deliberately outside the namespace-addressed src/ component tree. Node delivery entries are separate public subpaths; never import them into a browser.

[Integration](integration.md) owns dependency policy; [decisions](decisions.md) owns limits.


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

## Session and Invocation containment

The canonical [Mount lifecycle](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/contracts/desk-mount-lifecycle.md), [establishment/reconnection interaction](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/interactions/mount-establishment-reconnection.md), and [Invocation contract](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/contracts/invocation-execution.md) distinguish persistent relationship evidence, temporary authenticated Session and one execution attempt. Core consumes explicit security/time/authority capabilities; it must never infer Session authority from browser transport readiness or initiate authentication on SSE restoration.

Current `invocation()` verifies signed context, reserves replay state and checks current Grants before invoking the Resource without evaluating Invocation age. Executor exceptions become signed Unknown Outcome evidence; they do not invalidate the Session. Preserve this boundary. Invalid Session, an invalid local handshake attempt, or exhausted security state can independently terminate the affected Session, while retained approval/Grants remain separately owned. Missing/inconsistent retained records fail before authentication; no fallback to new trust or reconstructed authority is permitted.

The application currently promotes some rejected Invocation promises into channel and Session invalidation. That is a consumer integration gap, not a Core requirement. Separate operation failure reporting from Session invalidation without introducing transport knowledge into Core. A fresh Session uses a genuinely fresh authenticated transcript and directional state only when an explicit interaction requires it; it never resets a used Session's windows.
