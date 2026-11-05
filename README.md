# PDE Desk Core

Portable current PDE v3 Desk decisions, reused by Browser, Node.js and mobile applications.

**Target State:** resolve Desk runtime components through their package-owned TeqFW DI namespace and inject dependencies with export-scoped `__deps__`. The current package manifest still exposes a runtime component entrypoint; consumers and tests must move to DI. Named ESM exports selected by DI and type-only package exports remain valid.

The signing identity includes a persistent Desk UUID as `deskId`. Runtime owns key custody, storage and transport. Core owns attachments, enrollment, copied initial Policies, current local authorization, replay rejection and execution evidence. The host protects setup and administrative methods; they are not remote request handlers. Resource adapters receive only arguments and an Invocation ID.

`npm test`, `npm run typecheck`, `teqfw-platform .` and `teqfw-esm-validator src` verify current contracts. Development dependencies use coordinated sibling checkouts; no sibling source imports are public interfaces. No legacy protocol compatibility applies.
