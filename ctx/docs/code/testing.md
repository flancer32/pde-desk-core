# Verification Scope

- Path: `ctx/docs/code/testing.md`
- Changed: `20261031`

Run `npm test`, `npm run typecheck`, `teqfw-platform .`, `teqfw-esm-validator src` and `npm pack --dry-run --ignore-scripts` for current implementation changes. Tests cover enrollment, live Discovery, signed execution, local Policy/argument denial, duplicate/forged/stale delivery, immutable initial Policy behavior and state restoration. F6 coverage must also prove that Gate removal blocks execution, same-key reapproval cannot restore a tombstoned enrollment, unrelated Gate authority remains usable, a fresh Consumer Access can enroll, and delayed verification/execution plus detach/reattach cannot bypass revocation. The assembled Browser vertical belongs to the Gate/application integration check; unit success alone does not prove it.

`test/unit/Desk.test.mjs` and `PackageInfo.test.mjs` map to source components. `test/integration/desk.test.mjs` uses actual installed Wire cryptography. Removed historical suites asserted obsolete protocols and are not compatibility obligations. Runtime dependency updates require a matching package lock; use the coordinated local checkout graph. Context-only changes use structural validation and diff checks.
