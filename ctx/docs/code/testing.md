# Test Layout

- Path: `ctx/docs/code/testing.md`
- Changed: `20261021`

When full L1 is selected, run `npm run verify` against the explicitly installed committed graph. test/unit mirrors namespace-addressed src components. test/integration owns factory/capability behavior with controlled collaborators; test/package owns manifest/packing/installed-consumer guarantees. All use node:test.

Group commands, where present, have bounded scopes recorded in the verification specification.

[Verification specification](../verification/architecture/scaffold.md) owns the expected corridor and evidence limits; current run reports are separate evidence.

Controlled session tests cover multiple adapters/Operations, invalid configuration, duplicate Codes, authorized sorted/empty Snapshots, current Grant revocation, unknown/ungranted Operations, untouched JSON arguments, invocation-only context, adapter validation, all four outcomes, exceptions/rejections and harmless Promise replay reservation. App groups verify genuine Wire signatures.

Regression cases cover caller mutation during initialization, revocation/invalidation during signature verification and invalidation during result hashing. Installed Desk App Group Full additionally verifies complete Definition rejection and all signed outcome/data invariants against genuine Wire.

## Local Fast and Scope Selection

Select checks using the [canonical verification policy](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/implementation/verification-and-compatibility.md); external standards follow the [modern-first strategy](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/implementation/teqfw.md#modern-first-external-standards). After explicit locked installation, routine L0 is `npm run verify:fast`:

```bash
node --test --test-name-pattern='^Local Fast: authorized ordinary Desk execution$' test/integration/session.test.mjs
```

Real Desk lifecycle and one authorized dispatch with controlled crypto/clock collaborators. This bounded check does not replace full L1 or cross-package qualification. Documentation-only edits use context/affected-reference validation and `git diff --check` without unrelated runtime suites. Deep behavior checks stay at their owner; signatures, authority, Grants, replay, durable state and uncertainty changes require their targeted negative/failure coverage.

`npm run verify` retains the complete L1 suite. This package owns no App group command; select the relevant consuming App smoke for integration changes and targeted L3 only for cross-boundary risk. Report exact commands/results and omitted levels.
