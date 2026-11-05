# Current Desk Decisions

- Path: `ctx/docs/architecture/decisions.md`
- Template Version: `20260605`
- Changed: `20261105`

The multi-runtime restructuring task of 2026-10-30 replaces Gate-specific Mount Grants, session handshakes and Snapshot synchronization. Keep Core separate from Web because independent Node/mobile implementations reuse its decisions. Keep Desk API separate for external Resource authors. Enrollment duplicates must preserve the same request content; conflicting requests fail. Invocation replay state is bounded and never evicts used IDs to accept a duplicate. Exhaustion fails rather than queues or replays. One request failure preserves unrelated channels and relationships.

Gate revocation is local and durable: it tombstones all matching Consumer Access records in the same commit as trust removal. Reapproval of the same Gate key never clears those tombstones. Office detachment retains removed access identities as tombstones even though the attachment itself is removed. During asynchronous request verification, any committed state change invalidates the captured trust view; enrollment also compares that view within its serialized commit. This may fail closed on unrelated concurrent state edits, but does not admit work across revocation or trust replacement.

## Decision Record Boundary

Record durable architectural decisions, their reasons, and relevant rejected alternatives here. Preserve the current decisions and their project-specific rationale; this document is not a changelog or backlog.
