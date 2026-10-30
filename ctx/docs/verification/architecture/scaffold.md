# Desk Boundary Verification

- Path: `ctx/docs/verification/architecture/scaffold.md`
- Changed: `20261030`

Check public imports and DI contracts, not package names alone. Trace one signed enrollment, one consumer-initiated Discovery and one Invocation through actual Core. Verify that Resource execution requires Desk-local enrollment/Policy/parameter decisions and never Gate revalidation. Forgery, wrong attachment and replay must fail before effects. A failed attempt must leave unrelated attachment/channel authority intact. Inspect source for platform APIs entering Core, obsolete Mount/Snapshot machinery and new coordination round-trips. Actual assembled runtime evidence remains separate from this specification.
