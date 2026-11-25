# Source and Contracts

- Path: `ctx/docs/code/overview.md`
- Template Version: `20260605`
- Changed: `20261125`

`src/Desk.mjs` owns portable behavior and default/named factory exports; `src/PackageInfo.mjs` reports package identity. `types.d.ts` owns public and ambient type aliases. Source is authored under `src/`. Runtime dependencies are only public Wire and Desk API packages. The manifest selects these dependencies from GitHub; imports remain package-facing.

The current implementation verifies the trusted Gate signature, exact attachment context, enrollment, current Policy and arguments, reserves replay state and rechecks current local authority. It binds verification to the immutable state snapshot captured before asynchronous signature verification; a committed state change rejects the request. The invocation path also waits for prior persistence and rechecks the same snapshot, live channel, Gate trust and local Policy immediately before calling the executor. No asynchronous gap separates that final decision from executor invocation. Gate timeout is not enforced here. Adapter evidence maps to current Wire outcomes; invalid final evidence produces Unknown Outcome without copying exception text or invalidating the attachment.

Desk state v4 scopes Consumer Policy by trusted Gate, Gate Account UUID, Consumer UUID and Office attachment/Desk route. Enrollment initializes Default Exposition only once; Policy edits return signed complete Wire v4 snapshots, including empty exposure. Desk App transport hooks supply reconnect inventory and retained Consumer snapshots, relay enrollment snapshots, and forward Gate's post-consent Policy refresh request. Only a correlated complete inventory cleans up the eligible Consumer set captured before its request; missing Gate Permission and partial inventory do not remove Policy. Current runtime retains deleted Consumer identities as local tombstones; the accepted target does not require these replay defenses. Gate trust removal and Desk detachment invalidate affected local Policy and cannot transfer authority to a new trust or attachment. The host authenticates setup calls and opens channels only after authenticated attachment establishment.

## Test Boundary

See [testing](testing.md) for the implementation checks, their scope, and limitations.
