# Desk Core Issue 3 Implementation Report

Issue: [Luna: Remove speculative replay histories and Consumer tombstones](https://github.com/flancer32/pde-desk-core/issues/3)

## Scope decision

The issue belongs to this repository. Owner-approved threat governance supersedes the issue's earlier replay acceptance: historical hostile replay rejection is not a current requirement. This change is limited to Desk Core implementation, its tests, package usage guidance, and local context. It does not change Wire or other repositories.

## Plan

1. Remove processed-message and Invocation histories, cross-channel history checks, their size limits, and persistent deleted-Consumer tombstones.
2. Keep current signed Gate identity, delivery/channel, attachment, trust, enrollment, Policy, adapter authorization, outcome and failure-isolation checks. Keep exact Consumer deletion, independent local trust revocation and complete-inventory eligibility snapshots.
3. Keep pending inventory request/result correlation, retire each correlated result, and allow repeated valid enrollment without resetting Policy.
4. Replace history-oriented tests with repeat, sustained-processing and scoped lifecycle regressions; preserve checks for partial inventory, trust revocation and current authorization.
5. Update README usage guidance and accepted code/architecture context; record bounded verification evidence here.

## Verification checklist

- [x] No `seenByOffice`, per-channel `seen`, process-wide `invocations`, prior-channel history guard, or associated lifetime exhaustion remains in Desk Core.
- [x] New state omits `deletedConsumers`; legacy values are discarded on load and do not appear in snapshots or subsequent saved state.
- [x] Signed deletion remains scoped to Gate, Account, Consumer and attachment; a valid new enrollment can establish a new relationship.
- [x] Repeated valid enrollment preserves an edited Policy; Gate trust revocation and reapproval do not restore removed authority.
- [x] Complete inventory removes only eligible relationships captured before the request; failed/partial inventory retains Policies; completed correlation is retired.
- [x] Valid processing succeeds for 4100 Invocations; repeated valid Invocation processing and current communication validation are covered.
- [x] Public usage documentation explains that the Core does not provide historical replay rejection or exactly-once execution.
- [x] `npm test` — 19 tests passed; ESM validator passed.
- [x] `npm run typecheck` — passed.
- [x] `npm run check:context` — 0 errors, 1 warning: existing local link anchor in `ctx/docs/verification/architecture/scaffold.md` could not be validated.
- [x] `npm run check:platform` — valid, 0 violations.
- [x] `npm run pack:check` — passed with npm cache redirected to `/tmp` after the default cache path was read-only in the sandbox.
- [x] `git diff --check` — passed.

## Limits

Desk App, Echo, Telegram, Office relay and deployed integration are downstream of this repository and were not run or modified. The package checks establish Core behavior only. No new replay protection, retry policy, exactly-once promise, protocol field or persistent recovery mechanism was introduced.
