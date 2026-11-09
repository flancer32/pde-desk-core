# Development and Runtime

- Path: `ctx/docs/environment/overview.md`
- Template Version: `20260605`
- Changed: `20261109`

Node 24+, npm, installed adsm-ctx, teqfw-platform and teqfw-esm-validator. `npm install` resolves the declared GitHub dependencies and may require repository access. Once installed, ordinary tests use the installed modules directly; they do not perform an artifact installation or require sibling checkouts.

Desk Core is portable and does not host browser or Node delivery; runtime capabilities are supplied by its consuming application. Packed artifacts exclude ctx/, .agents/ and tests. Production deployment, persistence and clock drift remain unqualified.
