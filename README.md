# PDE Desk Core

Portable current PDE v3 Desk decisions, reused by Browser, Node.js and mobile applications.

Desk Core exposes type declarations at the package root. Resolve runtime components through the `Pde_Desk_Core_` TeqFW DI namespace; `Pde_Desk_Core_Desk__createDesk` returns the Desk factory, which then creates an instance from runtime options. Component dependencies use export-scoped `__deps__`; named ESM exports selected by DI are not package runtime entrypoints.

The signing identity includes a persistent Desk UUID as `deskId`. Runtime owns key custody, storage and transport. Core owns attachments, enrollment, copied initial Policies, current Operation authorization, replay rejection and execution evidence. The host protects setup and administrative methods; they are not remote request handlers. Resource adapters receive invocation arguments and a frozen execution context containing the Invocation ID and verified Gate, Account and Consumer Access identifiers. That identity is authority context, not credentials; Resource adapters own argument and target authorization for reads and writes.

`npm test`, `npm run typecheck`, `teqfw-platform .` and `teqfw-esm-validator src` verify current contracts. Development dependencies use coordinated sibling checkouts; no sibling source imports are public interfaces. No legacy protocol compatibility applies.
