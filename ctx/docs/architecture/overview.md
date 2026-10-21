# Implementation Boundary

- Path: `ctx/docs/architecture/overview.md`
- Changed: `20261021`

lib/session.mjs owns ./session. Identity/key, Security/Rules, clock and synchronous Resource execute/Definition are injected. Core owns current authority and replay; the Resource receives only arguments. No Gate Core, DOM, HTTP or key generation imports.

Native ESM; application Composition Roots select capabilities explicitly. DI is not an isolation boundary. Public ./lib exports are ordinary ESM factory/capability boundaries, deliberately outside the namespace-addressed src/ component tree. Node delivery entries are separate public subpaths; never import them into a browser.

[Integration](integration.md) owns dependency policy; [decisions](decisions.md) owns limits.
