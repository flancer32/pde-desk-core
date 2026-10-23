# Decisions and Deferred Contracts

- Path: `ctx/docs/architecture/decisions.md`
- Changed: `20261021`

2026-10-21 human Phase II.2 task accepts independent package ownership, L1–L4 checks and incremental extraction preserving the signed Echo vertical. Initialization remains private version 0.1.0, Apache-2.0, Node 24+ tooling and native ESM without transpilation.

Static multi-adapter Operation Catalog, Code/duplicate validation, explicit initial Mount Grants, authorized initial Snapshot publication, generic dispatch, Admission and replay reservation with explicit ExecutionResult handling.

Deferred: Dynamic Catalog changes, Grant expansion, advanced async effect/authorization coordination, durable identity/execution state and production Resource execution remain deferred. Phase II.5.1 adds bounded persistent Grant reduction and subsequent Snapshot publication through the injected onSnapshot durability capability. Promise-returning harmless executors are supported; delayed external effects or Person confirmation after an internal await are excluded until current-authority coordination is implemented. No new protocol, automatic retry, mandatory Resource package family, registry publication or release schedule is selected. The approved Desk API owns adapter contracts; ordinary Promise consumption does not settle async effect authorization. Source in Git history and historical working reports retain migration provenance; they do not remain competing production owners.

Configuration validation follows the canonical [rapid-evolution and fail-fast principle](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/concepts.md#intelligent-operation-and-rapid-evolution). Reuse injected Wire validation; introduce no independent Definition validator or runtime dependency.

## O2.1 Acceptance Without Snapshot

Desk Core can derive and retain the approved Gate/Account/Desk relationship and
initial Grants when signed Trust Acceptance is produced, before a Snapshot is
published. The injected `onAcceptance` commit must finish before the Compact is
returned for Office relay. The record keeps `snapshot: null`; validation retains
all approval/key checks and remains strict for an actual Snapshot. Execution and
ordinary reconnection with that null Snapshot are unavailable in O2.1. Desk RT
owns physical persistence; no Gate state or browser storage enters Core.
