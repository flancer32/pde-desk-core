# Desk Boundary Verification

- Path: `ctx/docs/verification/architecture/scaffold.md`
- Changed: `20261125`

Primary target: [Desk Core architecture](../../architecture/overview.md); secondary target: [public integration](../../architecture/integration.md). Apply selected local checks with project dependencies available; retain actual run evidence separately and reverify affected expectations after a correction.

Check public imports and DI contracts, not package names alone. Trace first signed Discovery and first Invocation through actual Core, each initializing a missing relationship only after validation. Verify that Resource execution requires current Desk-local Operation Policy and never Gate revalidation; the executor receives the verified immutable Consumer identity separately from arguments, while the Resource owns argument and target authorization. Forgery and wrong attachment must fail before effects; do not require historical Invocation replay rejection. A failed attempt must leave unrelated attachment/channel authority intact.

Verify trust removal and detachment deny new execution without transferring unrelated authority on reconnection. Check unrelated Consumers remain isolated. Verify a signed deletion notification removes only the exact relationship; absent Gate Permission alone retains Policy. Verify unavailable Desk cleanup is manual and a later Consumer UUID cannot inherit a stale Policy. Verify Policy edits affect the next live Discovery and current Policy is checked before execution.

Inspect source for platform APIs entering Core, obsolete Mount authority and distributed Permission revisions and new coordination round-trips. Actual assembled runtime evidence remains separate from this specification.


## Target Gate origin association

Primary target: [Gate origin association](../../architecture/integration.md#target-gate-origin-association). Test loading old version-3 state without mappings, exact-origin validation, unique mappings and referenced Gate consistency, one-argument manual trust, atomic first origin/key approval and same mapping idempotence. A different Gate at a mapped origin must fail without changing state. A new origin for a trusted key requires separate host approval. On remove, clear its mappings and associated local Policies in one commit; re-trust must not inherit unrelated authority. Inject save failure and concurrent trust/removal to verify the serialized state and no partial publication; verify unrelated Gates remain intact.
