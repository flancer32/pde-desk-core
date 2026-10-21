# @flancer32/pde-desk-core

Platform-neutral Desk authority. Private, unpublished Apache-2.0 development package.

Bounded one-operation development Session, explicit Trust/Mount approval, Snapshot publication, Grant enforcement, Admission and replay reservation.

lib/session.mjs owns ./session. Identity/key, Security/Rules, clock and synchronous Resource execute/Definition are injected. Core owns current authority and replay; the Resource receives only arguments. No Gate Core, DOM, HTTP or key generation imports.

Install locked dependencies explicitly with npm ci (private GitHub access may be required). Run npm run verify for complete repository-local verification; no sibling checkout or remote-main freshness is needed after installation. App group commands have separate documented scopes.

Deferred: Generic multi-adapter registration, async Resource effects/Person confirmation, Grant changes during admitted processing, durable state and complete lifecycle.

The canonical [package architecture](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/implementation/package-architecture.md) and [verification strategy](https://github.com/flancer32/pde-skill/blob/main/skills/pde-skill/references/implementation/verification-and-compatibility.md) own first-party allocation. Local [context](ctx/docs/ai-intro.md) records concrete commands and limitations. PackageInfo is identity evidence only; no production readiness or complete PDE conformance is claimed.
