# Source and Contracts

- Path: `ctx/docs/code/overview.md`
- Template Version: `20260605`
- Changed: `20261105`

`src/Desk.mjs` owns portable behavior and default/named factory exports; `src/PackageInfo.mjs` reports package identity. `types.d.ts` owns public and ambient type aliases. Source is authored under `src/`. Runtime dependencies are only public Wire and Desk API packages. Private development uses coordinated sibling checkouts through `file:../` manifest dependencies; imports remain package-facing. Future releases replace development paths with published versions.

Before Resource initiation Core verifies the trusted Gate signature, exact attachment context, enrollment, current Policy and arguments, reserves replay state and rechecks current local authority. It binds verification to the immutable state snapshot captured before asynchronous signature verification; a committed state change rejects the request. The invocation path also waits for prior persistence and rechecks the same snapshot, live channel, Gate trust and local Policy immediately before calling the executor. No asynchronous gap separates that final decision from executor invocation. Gate timeout is not enforced here. Adapter evidence maps to current Wire outcomes; invalid final evidence produces Unknown Outcome without copying exception text or invalidating the attachment.

`removeGate` marks matching access rows removed in the same serialized commit that removes the trusted key. `removeAccess` and `detach` likewise preserve removed identities as tombstones; detached access tombstones are valid persisted state without a current attachment. A same-key trust approval, exact replay of an older enrollment request, or attachment recreation cannot reactivate the old row or report its cached success. The host remains responsible for authenticating setup calls and for opening channels only after the browser attachment proof flow succeeds.

## Test Boundary

See [testing](testing.md) for the implementation checks, their scope, and limitations.
