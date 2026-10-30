# Current Desk Decisions

- Path: `ctx/docs/architecture/decisions.md`
- Changed: `20261030`

The multi-runtime restructuring task of 2026-10-30 replaces Gate-specific Mount Grants, session handshakes and Snapshot synchronization. Keep Core separate from Web because independent Node/mobile implementations reuse its decisions. Keep Desk API separate for external Resource authors. Enrollment duplicates must preserve the same request content; conflicting requests fail. Invocation replay state is bounded and never evicts used IDs to accept a duplicate. Exhaustion fails rather than queues or replays. One request failure preserves unrelated channels and relationships.
