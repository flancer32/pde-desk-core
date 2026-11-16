# Desk Boundary Verification

- Path: `ctx/docs/verification/architecture/scaffold.md`
- Changed: `20261031`

Primary target: [Desk Core architecture](../../architecture/overview.md); secondary target: [public integration](../../architecture/integration.md). Apply selected local checks with project dependencies available; retain actual run evidence separately and reverify affected expectations after a correction.

Check public imports and DI contracts, not package names alone. Trace one signed enrollment, one consumer-initiated Discovery and one Invocation through actual Core. Verify that Resource execution requires Desk-local enrollment and Operation Policy and never Gate revalidation; the executor receives the verified immutable Consumer Access identity separately from arguments, while the Resource owns argument and target authorization. Forgery, wrong attachment and replay must fail before effects. A failed attempt must leave unrelated attachment/channel authority intact.

For trust revocation, remove a Gate after enrollment and verify that its Access row is durably tombstoned, its new Resource requests are refused, and re-trusting the same key cannot restore it. Verify an unrelated Gate/access still works and a different Consumer Access can enroll. Pause signature verification and a Resource invocation across removal to check that neither can cross the serialized state boundary. Detach and reattach the Office, then verify the old access identity remains denied. Inspect persisted state for retained removal evidence and for state-load compatibility.

Inspect source for platform APIs entering Core, obsolete Mount/Snapshot machinery and new coordination round-trips. Actual assembled runtime evidence remains separate from this specification.


## Target Gate origin association

Primary target: [Gate origin association](../../architecture/integration.md#target-gate-origin-association). Test loading old version-3 state without mappings, exact-origin validation, unique mappings and referenced Gate consistency, one-argument manual trust, atomic first origin/key approval and same mapping idempotence. A different Gate at a mapped origin must fail without changing state. A new origin for a trusted key requires separate host approval. On remove, clear its mappings and tombstone its Access in one commit; re-trust must not revive tombstones. Inject save failure and concurrent trust/removal to verify the serialized state and no partial publication; verify unrelated Gates remain intact.
