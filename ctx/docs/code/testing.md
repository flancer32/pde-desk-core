# Test Layout

- Path: `ctx/docs/code/testing.md`
- Changed: `20261021`

Run `npm run verify` after installing the committed dependency graph. test/unit mirrors namespace-addressed src components. test/integration owns factory/capability behavior with controlled collaborators; test/package owns manifest/packing/installed-consumer guarantees. All use node:test.

Group commands, where present, have bounded scopes recorded in the verification specification.

[Verification specification](../verification/architecture/scaffold.md) owns the expected corridor and evidence limits; current run reports are separate evidence.

Controlled session tests cover multiple adapters/Operations, invalid configuration, duplicate Codes, authorized sorted/empty Snapshots, current Grant revocation, unknown/ungranted Operations, untouched JSON arguments, invocation-only context, adapter validation, all four outcomes, exceptions/rejections and harmless Promise replay reservation. App groups verify genuine Wire signatures.

Regression cases cover caller mutation during initialization, revocation/invalidation during signature verification and invalidation during result hashing. Installed Desk App Group Full additionally verifies complete Definition rejection and all signed outcome/data invariants against genuine Wire.
