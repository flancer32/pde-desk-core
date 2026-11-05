# Desk Boundary Verification

- Path: `ctx/docs/verification/architecture/scaffold.md`
- Changed: `20261031`

Primary target: [Desk Core architecture](../../architecture/overview.md); secondary target: [public integration](../../architecture/integration.md). Apply selected local checks with project dependencies available; retain actual run evidence separately and reverify affected expectations after a correction.

Check public imports and DI contracts, not package names alone. Trace one signed enrollment, one consumer-initiated Discovery and one Invocation through actual Core. Verify that Resource execution requires Desk-local enrollment/Policy/parameter decisions and never Gate revalidation. Forgery, wrong attachment and replay must fail before effects. A failed attempt must leave unrelated attachment/channel authority intact.

For trust revocation, remove a Gate after enrollment and verify that its Access row is durably tombstoned, its new Resource requests are refused, and re-trusting the same key cannot restore it. Verify an unrelated Gate/access still works and a different Consumer Access can enroll. Pause signature verification and a Resource invocation across removal to check that neither can cross the serialized state boundary. Detach and reattach the Office, then verify the old access identity remains denied. Inspect persisted state for retained removal evidence and for state-load compatibility.

Inspect source for platform APIs entering Core, obsolete Mount/Snapshot machinery and new coordination round-trips. Actual assembled runtime evidence remains separate from this specification.
