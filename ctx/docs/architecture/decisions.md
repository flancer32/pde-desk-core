# Current Desk Decisions

- Path: `ctx/docs/architecture/decisions.md`
- Template Version: `20260605`
- Changed: `20261125`

The multi-runtime restructuring task of 2026-10-30 replaces Gate-specific Mount Grants, session handshakes and legacy Snapshot authority. Keep Core separate from Web because independent Node/mobile implementations reuse its decisions. Keep Desk API separate for external Resource authors. Historical processed-message and Invocation deduplication, Consumer tombstones and history-based lifetime caps are not part of the target; each request is evaluated against current authenticated context and authority. A valid message received again may be processed again. One request failure preserves unrelated channels and relationships.

Gate trust removal and Office detachment are local durable decisions: they prevent new local execution and clean up the affected Policies. Reapproval or reattachment cannot inherit unrelated authority. Consumer deletion uses an exact scoped signed notification when Desk is reachable; otherwise the Person cleans up manually. Gate Permission removal alone does not delete local Policy. During asynchronous request verification, any committed state change invalidates the captured trust view; initialization also compares that view within its serialized commit. This may fail closed on unrelated concurrent state edits, but does not admit work across revocation or trust replacement.

## Decision Record Boundary

Record durable architectural decisions, their reasons, and relevant rejected alternatives here. Preserve the current decisions and their project-specific rationale; this document is not a changelog or backlog.
