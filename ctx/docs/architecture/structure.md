# Package Structure

- Path: `ctx/docs/architecture/structure.md`
- Changed: `20261021`

One private repository owns one npm artifact, `@flancer32/pde-desk-core`. The package is a platform-neutral library.

`Pde_Desk_Core_` maps to `./src` with `.mjs`. The sole token `Pde_Desk_Core_PackageInfo$` reports package identity only.

Consumers select implementations at explicit runtime-specific Composition Roots; a namespace declaration is not application activation. No shared monorepo, server assembly or universal registry is introduced.
