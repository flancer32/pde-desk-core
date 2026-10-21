# Code and Public Consumption

- Path: `ctx/docs/code/overview.md`
- Changed: `20261021`

lib/session.mjs owns ./session and its private static Code-to-executor Map. Identity/key, Security/Rules, clock, ResourceAdapter[] and explicit initialGrants are injected. Separate approveMount() approves the selected Grant snapshot. revokeOperation(code) immediately removes current execution authority. Snapshot revision 0 exports only implemented-and-granted Operations in ascending ASCII order with complete Definitions and optional timeoutMs. Core passes unchanged arguments and only invocationId to the executor; no private authority capabilities are exposed. No Gate Core, DOM, HTTP or key generation imports.

src/PackageInfo.mjs, where present, remains identity-only and follows the canonical TeqFW type map. lib/ and web/ are ordinary ESM boundaries with their own exported contracts and behavior tests; they are not fictitious DI components. Keep dependencies injected in Core, select implementations in App.

See [test layout](testing.md).

Initialization reuses injected Security.snapshotDigest on each captured Operation to validate complete Definitions and I-JSON before returning a Desk, including ungranted entries. Catalog and Grant configuration is detached before the first await. Result delivery rechecks live Session/applicability after compactHash.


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
