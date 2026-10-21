# Implementation Boundary

- Path: `ctx/docs/architecture/overview.md`
- Changed: `20261021`

lib/session.mjs owns ./session and its private static Code-to-executor Map. Identity/key, Security/Rules, clock, ResourceAdapter[] and explicit initialGrants are injected. Separate approveMount() approves the selected Grant snapshot. revokeOperation(code) immediately removes current execution authority. Snapshot revision 0 exports only implemented-and-granted Operations in ascending ASCII order with complete Definitions and optional timeoutMs. Core passes unchanged arguments and only invocationId to the executor; no private authority capabilities are exposed. No Gate Core, DOM, HTTP or key generation imports.

Native ESM; application Composition Roots select capabilities explicitly. DI is not an isolation boundary. Public ./lib exports are ordinary ESM factory/capability boundaries, deliberately outside the namespace-addressed src/ component tree. Node delivery entries are separate public subpaths; never import them into a browser.

[Integration](integration.md) owns dependency policy; [decisions](decisions.md) owns limits.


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
