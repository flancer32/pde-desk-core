# Implementation Boundary

- Path: `ctx/docs/architecture/overview.md`
- Changed: `20261021`

lib/session.mjs owns ./session and its private static Code-to-executor Map. Identity/key, Security/Rules, clock, ResourceAdapter[] and explicit initialGrants are injected. Separate approveMount() approves the selected Grant snapshot. revokeOperation(code) immediately removes current execution authority. A complete versioned Snapshot exports only implemented-and-granted Operations in ascending ASCII order with complete Definitions and optional timeoutMs. Core passes unchanged arguments and only invocationId to the executor; no private authority capabilities are exposed. No Gate Core, DOM, HTTP or key generation imports.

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
