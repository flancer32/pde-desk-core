# Source and Contracts

- Path: `ctx/docs/code/overview.md`
- Changed: `20261030`

`src/Desk.mjs` owns portable behavior and default/named factory exports; `src/PackageInfo.mjs` reports package identity. `types.d.ts` owns public and ambient type aliases. Source is authored under `src/`. Runtime dependencies are only public Wire and Desk API packages. Private development uses coordinated sibling checkouts through `file:../` manifest dependencies; imports remain package-facing. Future releases replace development paths with published versions.

Before Resource initiation Core verifies the trusted Gate signature, exact attachment context, enrollment, current Policy and arguments, reserves replay state and rechecks current local authority. No asynchronous gap separates the final decision from executor invocation. Gate timeout is not enforced here. Adapter evidence maps to current Wire outcomes; invalid final evidence produces Unknown Outcome without copying exception text or invalidating the attachment.
