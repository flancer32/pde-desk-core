# Code and Public Consumption

- Path: `ctx/docs/code/overview.md`
- Changed: `20261021`

lib/session.mjs owns ./session. Identity/key, Security/Rules, clock and synchronous Resource execute/Definition are injected. Core owns current authority and replay; the Resource receives only arguments. No Gate Core, DOM, HTTP or key generation imports.

src/PackageInfo.mjs, where present, remains identity-only and follows the canonical TeqFW type map. lib/ and web/ are ordinary ESM boundaries with their own exported contracts and behavior tests; they are not fictitious DI components. Keep dependencies injected in Core, select implementations in App.

See [test layout](testing.md).
