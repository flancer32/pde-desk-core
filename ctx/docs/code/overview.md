# Source and Contracts

- Path: `ctx/docs/code/overview.md`
- Template Version: `20260605`
- Changed: `20261203`

`src/Desk.mjs` owns portable behavior and default/named factory exports; `src/PackageInfo.mjs` reports package identity. `types.d.ts` owns public and ambient type aliases. Source is authored under `src/`. Runtime dependencies are only public Wire and Desk API packages. The manifest selects these dependencies from GitHub; imports remain package-facing.

The current implementation verifies the trusted Gate signature, exact attachment context, enrollment, current Policy and arguments, then rechecks current local authority. It binds verification to the immutable state snapshot captured before asynchronous signature verification; a committed state change rejects the request. The invocation path also waits for prior persistence and rechecks the same snapshot, live channel, Gate trust and local Policy immediately before calling the executor. No asynchronous gap separates that final decision from executor invocation. Processed messages and Invocation IDs are not retained for historical deduplication; a valid request received again is processed against current authority and may invoke its Resource again. Gate timeout is not enforced here. Adapter evidence maps to current Wire outcomes; invalid final evidence produces Unknown Outcome without copying exception text or invalidating the attachment.

Desk state v4 scopes Consumer Policy by trusted Gate, Gate Account UUID, Consumer UUID and Office attachment/Desk route. The current enrollment handshake initializes Default Exposition only once. The target instead initializes atomically on the first valid signed Discovery or Invocation and preserves any existing Policy. The target returns current permitted Operations through live Discovery; it does not emit Policy snapshots or perform reconnect roster synchronization. Gate-signed deletion removes only the exact scoped relationship; unavailable Desk cleanup is manual. The current implementation still requires the enrollment handshake until the coordinated implementation change. Gate trust removal and Desk detachment invalidate affected local Policy and cannot transfer authority to a new trust or attachment. The host authenticates setup calls and opens channels only after authenticated attachment establishment.

## Test Boundary

See [testing](testing.md) for the implementation checks, their scope, and limitations.

## Diagnostic applicability

Emit safe source-bound evidence for request admission, verified provenance, Policy decisions, dispatch, Resource outcome and response; distinguish unknown execution and do not assume storage. Verify focused boundaries with the host-injected logger.

Follow the [first-party diagnostic strategy](https://github.com/flancer32/pde-skill/blob/main/ctx/docs/code/teqfw.md#diagnostic-logging) and [diagnostic acceptance](https://github.com/flancer32/pde-skill/blob/main/ctx/docs/code/verification-and-compatibility.md#distributed-diagnostic-acceptance); these define accepted targets, not proof of implementation.
