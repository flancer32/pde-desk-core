# Verification Scope

- Path: `ctx/docs/code/testing.md`
- Template Version: `20261104`
- Changed: `20261125`

Run `npm test`, `teqfw-platform .`, `teqfw-esm-validator src` and `npm pack --dry-run --ignore-scripts` for current implementation changes. Current tests cover explicit enrollment and preservation of edited Policy, live Discovery after enrollment, exact scoped deletion, Consumer and Account scoping, execution evidence and trust checks. Replace enrollment prerequisites test-first with first valid Discovery and Invocation initialization, preserving existing and empty Policies under concurrency and validating rejection before initialization. They also cover trust revocation and reapproval without Policy restoration. Tests must validate current trust and context without requiring historical replay rejection or exactly-once execution. Desk App, Echo, Telegram and Office relay integration remains downstream work and is not proved by these package checks.

`test/unit/Desk.test.mjs` and `PackageInfo.test.mjs` map to source components. `test/integration/desk.test.mjs` uses actual installed Wire cryptography. The integration test uses the installed dependency graph selected by the manifest. Context-only changes use structural validation and diff checks.

`npm run typecheck` is available separately for manual investigation and is not an ordinary CI gate. Its current diagnostics include project code and source contracts from installed dependencies; resolve them at their owning package boundaries.

## Verification Target Boundary

Keep executable test organization, framework conventions, fixtures, and isolation at the code level. A durable specification under `ctx/docs/verification/` states its primary declared target, observable expectation, applicability, interpretation limits, and blind spots. Distinguish project health checks from product verification; use the project-specific scope and limits above and the `adsm-ctx` testing and verification guidance.
