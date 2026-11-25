# Verification Scope

- Path: `ctx/docs/code/testing.md`
- Template Version: `20261104`
- Changed: `20261125`

Run `npm test`, `teqfw-platform .`, `teqfw-esm-validator src` and `npm pack --dry-run --ignore-scripts` for current implementation changes. Existing tests include superseded synchronization scenarios that must be replaced test-first; their current coverage includes Wire v4 repeat enrollment preserving edited Policy, signed initial and changed snapshots including empty exposure, post-consent Policy refresh, local denial despite prior exposure, exact Consumer deletion, complete inventory cleanup, failed/partial inventory retention, enrollment/inventory race isolation, Account and Consumer scoping, verified Consumer UUID propagation, Invocation and Resource evidence boundaries, repeated valid Invocation handling, sustained processing beyond former history limits and inventory correlation/retirement. They also cover trust revocation and reapproval without Policy restoration. Tests must validate current trust and context without requiring historical replay rejection or exactly-once execution. Desk App, Echo, Telegram and Office relay integration remains downstream work and is not proved by these package checks.

`test/unit/Desk.test.mjs` and `PackageInfo.test.mjs` map to source components. `test/integration/desk.test.mjs` uses actual installed Wire cryptography. The integration test uses the installed dependency graph selected by the manifest. Context-only changes use structural validation and diff checks.

`npm run typecheck` is available separately for manual investigation and is not an ordinary CI gate. Its current diagnostics include project code and source contracts from installed dependencies; resolve them at their owning package boundaries.

## Verification Target Boundary

Keep executable test organization, framework conventions, fixtures, and isolation at the code level. A durable specification under `ctx/docs/verification/` states its primary declared target, observable expectation, applicability, interpretation limits, and blind spots. Distinguish project health checks from product verification; use the project-specific scope and limits above and the `adsm-ctx` testing and verification guidance.
